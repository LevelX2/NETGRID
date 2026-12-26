import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, hashState, validateGameState } from "@netgrid/engine";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import type { GameState } from "@netgrid/shared";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  readCorpAgendaInstallScoreHorizon,
  readCorpAgendaInstallTiming,
} from "../actions/corp-agenda-install-score-horizon";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import type { CorpProtectionOrderTrial } from "../plans/corp-protection-order";
import {
  prepareCorpDeck,
  simulateAiGame,
  type CorpStrategyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { createCorpOrderTrial } from "./corp-strategy-recorder";
import { projectCorpPosition } from "./corp-position-features";
import { observeAllocationValues } from "./corp-allocation-shadow";
function deck(id: string) {
  const d = standardSnapshot(id),
    profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.sourceDeckId,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}

const seed = "fff37abb05dbfd228fb5c943084c4864";
const setup = {
  seed,
  simulationRngSeed: seed + ":sim-rng",
  matchId: "corp-order",
  maxActions: 5,
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  rulesFormatId: "unlimited",
  deckSnapshots: {
    corp: deck("standard_corp_universal_fast_advance"),
    runner: deck("standard_runner_ice_destruction_runner"),
  },
} as const;
const preparation = prepareCorpDeck(
  setup.deckSnapshots.corp,
  setup.rulesFormatId,
);
let initial: GameState;
beforeAll(() => {
  const r = simulateAiGame({
    replayPolicy: "always",
    ...setup,
    testOnlyDecisionCheckpointCapture: {
      actionIndices: [3],
      capture: (f) => {
        initial = structuredClone(f.state);
      },
    },
  });
  expect(r.replayOk).toBe(true);
});

type Case =
  | "both"
  | "short"
  | "last"
  | "one"
  | "low"
  | "medium"
  | "mediumReversed"
  | "urgent"
  | "swap"
  | "two"
  | "opening";
function swap(s: GameState, a: string[], i: number, b: string[], j: number) {
  expect(i).toBeGreaterThanOrEqual(0);
  expect(j).toBeGreaterThanOrEqual(0);
  const left = s.cardInstances[a[i]!]!,
    right = s.cardInstances[b[j]!]!;
  [a[i], b[j]] = [right.instanceId, left.instanceId];
  [left.zone, right.zone] = [right.zone, left.zone];
}

// A constructed later turn, not an additional pilot game. The two paid
// Data Walls are separate cards. Only fixture setup touches hidden zones.
function fixture(variant: Case) {
  const s = structuredClone(initial),
    c = s.corp;
  s.turnSerial = variant === "opening" ? 0 : 8;
  c.credits = variant === "short" ? 4 : 5;
  c.clicks = variant === "last" ? 1 : variant === "two" ? 2 : 3;
  const find = (id: number) =>
    c.rd.findIndex((x) => s.cardInstances[x]!.definitionId === id);
  swap(s, c.hq, 0, c.rd, find(449));
  swap(s, c.hq, 1, c.rd, find(413));
  if (variant !== "urgent") {
    const ice = c.rd.splice(find(449), 1)[0]!;
    c.servers.find((x) => x.id === "archives")!.ice.push(ice);
    Object.assign(s.cardInstances[ice]!, {
      zone: { side: "corp", zone: "serverIce", serverId: "archives" },
      faceup: true,
      rezzed: true,
    });
  }
  const selected = (id: string) =>
    [406, 408].includes(s.cardInstances[id]!.definitionId!);
  const agenda = (id: string) =>
    RUNTIME_CARDS[s.cardInstances[id]!.definitionId!]!.type === "agenda";
  c.rd.sort((a, b) => Number(selected(b)) - Number(selected(a)));
  while (c.rd.length > 6) {
    const card = c.rd.pop()!;
    c.archives.push(card);
    s.cardInstances[card]!.zone = { side: "corp", zone: "archives" };
  }
  if (variant === "one")
    swap(
      s,
      c.hq,
      0,
      c.archives,
      c.archives.findIndex((x) => !agenda(x)),
    );
  if (
    variant === "low" ||
    variant === "medium" ||
    variant === "mediumReversed"
  ) {
    const count = variant === "low" ? 2 : 3;
    for (let i = count; i < 6; i++)
      swap(
        s,
        c.rd,
        i,
        c.archives,
        c.archives.findIndex((x) => !agenda(x)),
      );
    expect(c.rd.filter(agenda)).toHaveLength(count);
    if (variant === "mediumReversed") c.rd.reverse();
  }
  if (variant === "swap") swap(s, s.runner.grip, 0, s.runner.stack, 0);
  beginCorpDevelopmentTurn(s);
  expect(validateGameState(s).ok).toBe(true);
  return s;
}

function run(
  variant: Case,
  mode: "reference" | "deadline" | "off",
  end = 3,
  modify?: (t: CorpProtectionOrderTrial) => void,
) {
  let state = fixture(variant);
  const scope = "order-" + variant;
  releaseAiMatchRuntime(scope);
  function step(index: number) {
    const side = selectAiDecisionSideForState(state).side!,
      rank: CorpRankingProbe = {};
    const input = buildAiDecisionInput(state, side, {
      difficulty: "hard",
      decisionId: scope + ":" + index + ":" + side,
      actionNumber: index,
      ownDeckSnapshot: setup.deckSnapshots[side],
      ...(side === "corp" ? { corpRankingProbe: rank } : {}),
    });
    const probe: CorpAgendaProbe = { strategy: {} };
    const trial =
      index === 3 && mode !== "off"
        ? createCorpOrderTrial(
            input,
            rank.before!,
            projectCorpPosition(input),
            preparation,
            mode,
          )
        : undefined;
    if (trial) modify?.(trial);
    const decision = chooseAiAction(input, {
      ...simulationEngineRuntimeOptions(state, "corp"),
      ...(trial ? { corpProtectionOrder: trial } : {}),
      ...(side === "corp" && state.timingPoint === "corp_action.main"
        ? { corpAgendaProbe: probe }
        : {}),
    });
    expect(decision.selectionKind).toBe("direct");
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const applied = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
    const domain = probe.strategy!,
      resolution = probe.resolution;
    const head = domain.search?.heads.find(
      (h) =>
        resolution?.kind === "plan" && h.candidate === resolution.candidateId,
    );
    return {
      id: action.actionId,
      type: action.type,
      source: action.source,
      fort: action.payload?.serverId,
      credits: state.corp.credits,
      hash: hashState(state),
      decision: domain.band?.decision,
      head,
      resolution,
    };
  }
  try {
    const rows = [];
    for (
      let i = 3;
      i <= end &&
      !state.winner &&
      state.turnSerial !== undefined &&
      state.turnSerial <= 10;
      i++
    )
      rows.push(step(i));
    expect(validateGameState(state).ok).toBe(true);
    return { rows, first: rows[0]!, state };
  } finally {
    releaseAiMatchRuntime(scope);
  }
}
describe("controlled order of equally urgent Corp projects", () => {
  it("binds a different first plan, pays both distinct stops, rechecks new Runner tools and scores on time", () => {
    const a = run("both", "reference", 40),
      b = run("both", "deadline", 40);
    expect(a.rows.map((x) => x.hash)).toEqual(
      run("both", "off", 40).rows.map((x) => x.hash),
    );
    expect(b.rows.map((x) => x.hash)).toEqual(
      run("both", "deadline", 40).rows.map((x) => x.hash),
    );
    expect(a.first.head).toMatchObject({
      module: "corp.score_agenda",
      priority: "P3",
    });
    expect(a.first.source).toBe(a.first.decision!.deadline!.agenda);
    expect(b.first.head).toMatchObject({
      module: "corp.defend_servers",
      priority: "P3",
      actionId: b.first.id,
    });
    expect(b.first.decision).toMatchObject({
      reason: "protected_order",
      order: { preference: "central", centralFirst: true },
    });
    expect(a.first.decision!.order!.values).toEqual(
      b.first.decision!.order!.values,
    );
    for (const { rows, first, state } of [a, b]) {
      const order = first.decision!.order!;
      expect(order.budget).toEqual({
        creditsAfterRez: 3,
        reserve: 3,
        clicksAfterAgenda: 0,
        advancesDueNow: 0,
        advancesNext: 3,
      });
      expect(first.resolution).toMatchObject({
        kind: "plan",
        continuation: false,
        candidateId: first.head!.candidate,
        actionId: first.id,
      });
      const cards = rows.slice(0, 3).map((r) => r.source);
      expect(cards.sort()).toEqual(
        [order.ice, order.secondIce, first.decision!.deadline!.agenda].sort(),
      );
      expect(rows.slice(0, 3).map((r) => r.fort)).toEqual(
        first === a.first
          ? ["new_remote", "r1", "rd"]
          : ["rd", "new_remote", "r1"],
      );
      const rez = rows.filter((s) => s.type === "rez_ice");
      expect(rez.map((s) => s.source)).toEqual(
        first === a.first
          ? [order.ice, order.secondIce]
          : [order.secondIce, order.ice],
      );
      expect(rez.map((s) => s.credits)).toEqual([4, 3]);
      expect(
        rows.filter((s) => s.type === "advance_card").map((s) => s.credits),
      ).toEqual([2, 1, 0]);
      expect(rows.find((s) => s.type === "score_agenda")?.source).toBe(
        first.decision!.deadline!.agenda,
      );
      expect(state.corp.scoreArea).toContain(first.decision!.deadline!.agenda);
    }
  }, 20_000);
  it("keeps the scoring preference when exposure is lower and ignores hidden Runner cards", () => {
    const low = run("low", "deadline").first;
    expect(low.decision?.order).toMatchObject({
      preference: "score",
      centralFirst: false,
    });
    expect(low.id).toBe(run("low", "reference").first.id);
    expect(low.decision!.order!.values.central).toBeCloseTo(5 / 6 - 2);
    const other = run("swap", "deadline").first,
      base = run("both", "deadline").first;
    expect(other.decision?.order).toEqual(base.decision?.order);
    expect(other.id).toBe(base.id);
  });
  it("uses the exposed agenda points without reading the hidden order of R&D", () => {
    const normal = run("medium", "deadline", 5);
    const reversed = run("mediumReversed", "deadline", 5);
    const order = normal.first.decision!.order!;
    expect(order.values.central).toBeCloseTo(8 / 6 - 2);
    expect(order.centralFirst).toBe(true);
    expect(reversed.first.decision?.order).toEqual(order);
    expect(reversed.rows.map((x) => x.id)).toEqual(
      normal.rows.map((x) => x.id),
    );
  });
  it.each(["short", "one", "last", "two", "urgent", "opening"] as const)(
    "does not change %s",
    (variant) => {
      const c = run(variant, "deadline").first;
      expect(c.decision?.order).toBeUndefined();
      expect(c.id).toBe(run(variant, "off").first.id);
    },
  );
  it("rejects stale experiments or missing values", () => {
    expect(() =>
      run("both", "deadline", 3, (t) => {
        t.version++;
      }),
    ).toThrow("trial_binding");
    expect(() =>
      run("both", "deadline", 3, (t) => {
        const assess = t.assess;
        t.assess = (x) =>
          assess(x).map((q) => ({
            ...q,
            binding: { ...q.binding, ice: "stale" },
          }));
      }),
    ).toThrow("offer_binding");
    expect(() =>
      run("both", "deadline", 3, (t) => {
        const assess = t.assess;
        t.assess = (x) => assess(x).map((q) => ({ ...q, values: null }));
      }),
    ).toThrow("missing_evaluation");
  });
});

it("distinguishes an Engine-certified missed deadline from stale or missing timing facts", () => {
  const state = fixture("last");
  const { hq, archives } = state.corp;
  swap(
    state,
    hq,
    1,
    archives,
    archives.findIndex((id) => state.cardInstances[id]!.definitionId === 65),
  );
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: "order-missed:3:corp",
    actionNumber: 3,
    ownDeckSnapshot: setup.deckSnapshots.corp,
  });
  const action = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === hq[1] &&
      a.payload?.serverId === "new_remote",
  )!;
  expect(action.payload?.agendaInstallScoreHorizonQuoteComplete).toBe(false);
  expect(readCorpAgendaInstallTiming(input, action)).toEqual({
    advancementRequirement: 4,
    maximumCurrentTurnAdvances: 0,
    nextCorpTurnFlexibleClicks: 3,
  });
  expect(readCorpAgendaInstallScoreHorizon(input, action)).toBeUndefined();
  expect(
    readCorpAgendaInstallTiming(input, {
      ...action,
      expiresAtStateVersion: state.stateVersion - 1,
    }),
  ).toBeUndefined();
  expect(
    readCorpAgendaInstallTiming(input, {
      ...action,
      payload: {
        ...action.payload,
        agendaInstallScoreHorizonQuoteReason: "unavailable",
      },
    }),
  ).toBeUndefined();
  releaseAiMatchRuntime("order-missed");
});

it("charges agenda placement once, respects the certified horizon and does not invent a missing quote", () => {
  const captures: CorpStrategyBatch[] = [];
  const r = simulateAiGame({
    replayPolicy: "always",
    ...setup,
    corpOrderTrial: { mode: "deadline", actionIndex: 3 },
    corpStrategyCapture: (b) => captures.push(b),
  });
  expect(r.replayOk).toBe(true);
  expect(r.actionSequence).toEqual(simulateAiGame({ ...setup, replayPolicy: "always" }).actionSequence);
  const frame = captures[0]!.windows[0]!;
  expect(frame.domain!.band.decision?.reason).toBe("funded_opening");
  expect(frame.domain!.band.decision?.order).toBeUndefined();
  const input = frame.allocationRequests.find(
    (x) => x.input.central.fort === "rd",
  )!.input;
  const score = input.score,
    t = score.timing!;
  expect(t).toEqual({
    agendaClicks: 1,
    agendaCredits: 0,
    maximumNow: 2,
    guaranteedNext: 3,
    advancesRequired: 3,
  });
  const value = observeAllocationValues(input);
  expect(value.window).toMatchObject({
    status: "next_turn",
    missing: 0,
    now: 1,
    next: 3,
  });
  expect(value.proposed!.score).toBeCloseTo(-8 / 9);
  expect(value.preference).toBe("score");
  const compare = (delta: Partial<typeof score>) =>
    observeAllocationValues({ ...input, score: { ...score, ...delta } });
  const now = compare({ clicksLeft: 4, timing: { ...t, maximumNow: 3 } });
  expect(now.window?.status).toBe("current_turn");
  expect(now.contributions?.window.score).toBe(2);
  const late = compare({ timing: { ...t, guaranteedNext: 1 } });
  expect(late.window).toMatchObject({ status: "late", missing: 1 });
  expect(late.contributions!.time.score).toBe(-2);
  expect(compare({ reserveClicks: 3 }).window?.status).toBe("shortfall");
  expect(compare({ reserveCredits: 5 }).window?.status).toBe("shortfall");
  expect(compare({ timing: null })).toMatchObject({
    preference: "unknown",
    proposed: null,
  });
  expect(() => compare({ timing: { ...t, guaranteedNext: -1 } })).toThrow(
    "timing",
  );
  expect(() => compare({ timing: { ...t, advancesRequired: 5 } })).toThrow(
    "timing",
  );
  expect(() =>
    simulateAiGame({
      replayPolicy: "always",
      ...setup,
      corpOrderTrial: { mode: "deadline", actionIndex: 3 },
    }),
  ).toThrow("corp_order:config");
});
