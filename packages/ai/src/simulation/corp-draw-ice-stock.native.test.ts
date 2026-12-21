import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpFundedScoreProtectionNeed } from "../corp/score/score-protection-needs";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildCorpIceDensityProfile } from "../runtime/corp-economy/corp-ice-density";
import { corpScoreDefenseEffectSuitableIceDensity } from "../runtime/corp-economy/corp-score-defense-draw-density";
import { drawChances, inspectIceSupply } from "./corp-ice-supply";

const WALL = 444;
const NON_STOPPER = 470;
const AGENDA = 415;
const BREAKER = 259;

function play(
  s: GameState,
  type: LegalAction["type"],
  side: Side = "corp",
  source?: string,
  fort?: string,
) {
  const available = getLegalActions(s, side).filter(
    (a) =>
      a.type === type &&
      (source === undefined || a.source === source) &&
      (fort === undefined || a.payload?.serverId === fort),
  );
  expect(available, `${side} ${type} at ${s.timingPoint}`).toHaveLength(1);
  const a = available[0]!;
  expect(a.expiresAtStateVersion).toBe(s.stateVersion);
  const r = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!r.ok) throw Error(r.error.message);
  expect(r.state.stateVersion).toBe(s.stateVersion + 1);
  expect(validateGameState(r.state).ok).toBe(true);
  expect(r.state.eventLog.at(-1)?.stateHashAfter).toBe(hashState(r.state));
  return r.state;
}

function position({
  walls = 0,
  outside = 0,
  nonStoppers = 0,
  credits = 7,
  breaker = false,
} = {}) {
  const base = ORIGINALSET_DEFAULT_DECKS.corp;
  const corpDeck = {
    ...base,
    cards: [
      ...base.cards.filter(
        (c) =>
          planningCardFactsByDefinitionId(c.id)?.type !== "ice" &&
          ![AGENDA, 493].includes(c.id),
      ),
      { id: AGENDA, quantity: 1 },
      { id: 493, quantity: 6 - walls - nonStoppers + outside },
      ...(walls ? [{ id: WALL, quantity: walls }] : []),
      ...(nonStoppers ? [{ id: NON_STOPPER, quantity: nonStoppers }] : []),
    ],
  };
  const runner = ORIGINALSET_DEFAULT_DECKS.runner;
  const s = play(
    createGameAfterSetup({
      seed: "corp-draw-ice-stock",
      corpDeck,
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter((c) => c.id !== BREAKER),
          { id: BREAKER, quantity: 1 },
        ],
      },
    }),
    "mandatory_draw",
  );
  const fixture = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", AGENDA, 1)
    .withCorpCredits(credits)
    .withRunnerCredits(20);
  if (outside === 2) fixture.withRezzedCorpIceOnServer("hq", WALL);
  if (outside > 0) {
    const index = s.corp.rd.findIndex(
      (id) => s.cardInstances[id]?.definitionId === WALL,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const id = s.corp.rd.splice(index, 1)[0]!;
    s.corp.hq.push(id);
    s.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  if (breaker) fixture.withRunnerProgramInstalled(BREAKER);
  expect(validateGameState(s).ok).toBe(true);
  return {
    s,
    snapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp" as const,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  };
}

function examine(p: ReturnType<typeof position>, s = p.s) {
  const input = buildAiDecisionInput(s, "corp", {
    ownDeckSnapshot: p.snapshot,
  });
  const agenda = input.playerView.servers.find((x) => x.id === "r1")!.root[0]!;
  const legalActions = input.legalActions.filter(
    (a) => a.type === "advance_card" && a.source === agenda.instanceId,
  );
  expect(legalActions).toHaveLength(1);
  const [candidate] = buildActionSemanticCandidates({ legalActions });
  const need = corpFundedScoreProtectionNeed(
    input,
    candidate!,
    agenda,
    "ice-stock:r1",
    "r1",
    false,
    false,
  );
  expect(need.baseline).toMatchObject({
    knowledge: "known",
    fundedProtection: false,
  });
  return {
    input,
    need,
    stock: buildCorpIceDensityProfile(input),
    target: corpScoreDefenseEffectSuitableIceDensity(input, need),
  };
}

it.each([
  [{}, 0, 0, 0, 0, 0],
  [{ walls: 2, outside: 2 }, 2, 1, 1, 0, 0],
  [{ walls: 2, outside: 2, nonStoppers: 2 }, 4, 1, 1, 2, 0],
  [{ walls: 3, outside: 2, nonStoppers: 2 }, 5, 1, 1, 3, 1],
  [{ walls: 4, outside: 2, nonStoppers: 2 }, 6, 1, 1, 4, 2],
  [{ walls: 4, outside: 2, nonStoppers: 2, breaker: true }, 6, 1, 1, 4, 0],
] as const)(
  "separates total stock and target-specific stop probability: %j",
  (options, initial, hand, installed, ice, suitable) => {
    const p = position(options);
    const { stock, target, input, need } = examine(p);
    const n = p.s.corp.rd.length;
    const observed = inspectIceSupply(input, [
      {
        protectionNeed: need,
        serverId: "r1",
        projectId: need.parentProjectId,
        agendaPoints: 1,
      },
    ]);
    expect(observed.anyIce).toMatchObject({ copies: ice, next: ice / n });
    expect(observed.effects[0]!.improvesAccessRisk).toMatchObject({
      copies: suitable,
      next: suitable / n,
    });
    expect(stock).toMatchObject({
      confidence: "deck_snapshot",
      initialIceCount: initial,
      iceInHq: hand,
      installedIce: installed,
      remainingDeckCount: n,
      remainingIceCount: ice,
      remainingIceDensity: ice / n,
    });
    expect(target).toMatchObject({
      confidence: "deck_snapshot",
      remainingDeckCount: n,
      remainingSuitableIceCount: suitable,
      remainingSuitableIceDensity: suitable / n,
      suitableDefinitionIds: suitable ? [WALL] : [],
    });
  },
);

it("is invariant to hidden R&D order and leaves unknown stock unknown", () => {
  const p = position({ walls: 4, outside: 2, nonStoppers: 2 });
  const a = examine(p);
  const permuted = structuredClone(p.s);
  permuted.corp.rd.reverse();
  expect(validateGameState(permuted).ok).toBe(true);
  const b = examine(p, permuted);
  expect(b.input.playerView).toEqual(a.input.playerView);
  expect(b.stock).toEqual(a.stock);
  expect(b.target).toEqual(a.target);
  expect(inspectIceSupply(b.input, [])).toEqual(inspectIceSupply(a.input, []));
  const { ownDeckSnapshot, ...withoutSnapshot } = a.input;
  const incomplete = {
    ...a.input,
    ownDeckSnapshot: {
      ...ownDeckSnapshot,
      cards: [{ cardId: 0, quantity: 1 }],
    },
  };
  for (const cards of [
    [{ cardId: AGENDA, quantity: 1 }],
    p.snapshot.cards.map((c) =>
      c.cardId === WALL
        ? { ...c, quantity: 1 }
        : c.cardId === 493
          ? { ...c, quantity: c.quantity + 3 }
          : c,
    ),
  ]) {
    const truncated = { ...a.input, ownDeckSnapshot: { ...p.snapshot, cards } };
    const measured = inspectIceSupply(truncated, [
      {
        protectionNeed: a.need,
        serverId: "r1",
        projectId: a.need.parentProjectId,
        agendaPoints: 1,
      },
    ]);
    expect(measured.anyIce).toBeNull();
    expect(measured.effects[0]!.improvesAccessRisk).toBeNull();
  }
  for (const input of [withoutSnapshot, incomplete]) {
    expect(buildCorpIceDensityProfile(input).remainingIceCount).toBeUndefined();
    expect(
      corpScoreDefenseEffectSuitableIceDensity(input, a.need)
        .remainingSuitableIceCount,
    ).toBeUndefined();
  }

  const deck = p.s.corp.rd.map((id) => p.s.cardInstances[id]!.definitionId);
  let successfulPairs = 0;
  for (let i = 0; i < deck.length; i++)
    for (let j = i + 1; j < deck.length; j++)
      if (deck[i] === WALL || deck[j] === WALL) successfulPairs++;
  const n = deck.length;
  expect(a.target.remainingSuitableIceDensity).toBe(2 / n);
  expect(successfulPairs).toBe(2 * (n - 2) + 1);
  expect(drawChances(n, 2).withinTwo).toBeCloseTo(
    successfulPairs / ((n * (n - 1)) / 2),
  );
  expect(successfulPairs / ((n * (n - 1)) / 2)).toBeCloseTo(
    1 - ((n - 2) / n) * ((n - 3) / (n - 1)),
  );
});

it("distinguishes no draw from no suitable ICE", () => {
  expect(drawChances(0, 0)).toEqual({ copies: 0, next: null, withinTwo: null });
  expect(drawChances(1, 0)).toEqual({ copies: 0, next: 0, withinTwo: null });
  expect(drawChances(2, 2)).toEqual({ copies: 2, next: 1, withinTwo: 1 });
  expect(() => drawChances(1, 2)).toThrow("corp_supply:invalid_counts");
});

it.each([3, 7])(
  "checks actual rez with %i credits, separately from the stock proxy",
  (credits) => {
    const p = position({ walls: 4, outside: 2, nonStoppers: 2, credits });
    const a = examine(p);
    expect(a.target.confidence).toBe("deck_snapshot");
    const drawnAt = p.s.corp.rd.findIndex(
      (id) => p.s.cardInstances[id]!.definitionId === WALL,
    );
    const wall = p.s.corp.rd.splice(drawnAt, 1)[0]!;
    p.s.corp.rd.unshift(wall);
    let line = play(p.s, "draw_card");
    expect(line.corp.hq).toContain(wall);
    line = play(line, "install_card", "corp", wall, "r1");
    line = play(line, "end_turn");
    line = play(line, "start_run", "runner", undefined, "r1");
    const rez = getLegalActions(line, "corp").some(
      (x) => x.type === "rez_ice" && x.source === wall,
    );
    expect(rez).toBe(credits >= 4);
    if (rez) {
      line = play(line, "rez_ice", "corp", wall);
      expect(line.corp.credits).toBe(credits - 4);
    }
    const check = replayEvents(
      p.s,
      line.eventLog.filter((e) => e.stateVersionAfter > p.s.stateVersion),
    );
    expect(check.errors).toEqual([]);
    expect(check.ok).toBe(true);
    expect(check.actualFinalStateHash).toBe(hashState(line));
  },
);
