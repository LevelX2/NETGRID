import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type AiDecisionInput,
  type ChoiceOption,
  type CorpIceRezPaymentSource,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { LEASING } from "../../../../engine/src/test-fixtures/north-quay-leasing-fixture";
import { enterEncounterFromMovementWindow } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  choose,
  offer,
  openModes,
} from "../../../../../tests/maintenance-window/modal-ice/fixture";
import { chooseCorpAction } from "../../index";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { sanitizePrintedModeFollowupQuote } from "../../actions/printed-mode-followup-facts";
import { printedModeFollowupMatchesView } from "../../actions/printed-mode-followup-binding";
import { validateCorpIceRezPaymentQuote } from "../../actions/corp-ice-rez-payment-facts";
import { sanitizeSubroutineModeQuote } from "../../actions/printed-subroutine-choice-facts";

afterEach(resetResidentPlanPortfolioMemory);
type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
const cases = [
  { ice: 658, reserve: 656 },
  { ice: 658, reserve: 657 },
  { ice: 705, reserve: 656 },
  { ice: 705, reserve: 657 },
] as const;

function nativeInput(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (
      card.owner === "corp" &&
      CARD_DEFINITIONS.find((d) => d.id === card.definitionId)?.type !==
        "identity"
    )
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "modal-rez-reserve-native",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

function fixture(
  ice: 658 | 705,
  reserveDefinition: 656 | 657,
  options: { exhaust?: boolean; inner?: boolean; leasing?: boolean } = {},
) {
  let state = createGameAfterSetup({
    seed: `modal-reserve-${ice}-${reserveDefinition}`,
    traceRulesProfile: "modern_open",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) => ![ice, reserveDefinition, 659].includes(c.id),
        ),
        { id: ice, quantity: 1 },
        { id: reserveDefinition, quantity: 1 },
        { id: 659, quantity: 1 },
        ...(options.leasing ? [{ id: LEASING, quantity: 1 }] : []),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  // Controlled setup budget; installation, advancement, scoring, lifecycle,
  // rez payment and all choices below are actual Engine transitions.
  state.corp.credits = 30;
  state.corp.clicks = 12;
  let leasing: string | undefined;
  if (options.leasing) {
    leasing = moveCorpCardToHq(state, LEASING);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (a) => a.source === leasing && a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", "rez_card", (a) => a.source === leasing),
    );
  }
  const reserve = moveCorpCardToHq(state, reserveDefinition);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === reserve && a.payload?.serverId === "new_remote",
    ),
  );
  if (reserveDefinition === 656) {
    for (let n = 0; n < 4; n++)
      state = apply(
        state,
        offer(state, "corp", "advance_card", (a) => a.source === reserve),
      );
    state = apply(
      state,
      offer(state, "corp", "score_agenda", (a) => a.source === reserve),
    );
    expect(state.cardInstances[reserve]!.scoredAtStateVersion).toBeGreaterThan(
      0,
    );
  } else {
    state = apply(
      state,
      offer(state, "corp", "rez_card", (a) => a.source === reserve),
    );
  }
  const startingBalance = reserveDefinition === 656 ? 5 : 3;
  expect(state.cardInstances[reserve]!.counters?.bit).toBe(startingBalance);
  let inner: string | undefined;
  if (options.inner) {
    inner = moveCorpCardToHq(state, 659);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (a) => a.source === inner && a.payload?.serverId === "hq",
      ),
    );
  }
  const source = moveCorpCardToHq(state, ice);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === source && a.payload?.serverId === "hq",
    ),
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 2;
  state.corp.credits = 0;
  const cost = CARD_DEFINITIONS.find((d) => d.id === ice)!.rezCost!;
  // Control the pre-run balance independently of the printed initial
  // deposit. Both the exact amount and a surviving pool are exercised
  // even when the current printed ICE costs the full deposit or more.
  const balance = options.exhaust ? cost : Math.max(cost + 1, startingBalance);
  state.cardInstances[reserve]!.counters!.bit = balance;
  const before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  const rez = offer(state, "corp", "rez_ice", (a) => a.source === source);
  state = apply(state, rez);
  if (reserveDefinition === 657) {
    expect(state.pendingChoice?.source).toBe("corp.ice_rez_payment");
    state = apply(state, offer(state, "corp", "resolve_choice"), {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [`ice_rez_credit:${reserve}`],
      selectedOptionAmounts: [cost],
    });
  }
  state = openModes(enterEncounterFromMovementWindow(state));
  return { before, state, source, reserve, rez, cost, inner, leasing, balance };
}

function mode(input: AiDecisionInput, id = "normal"): ModeQuote {
  const q = input.playerView.pendingChoice?.options.find(
    (o) => o.id === id,
  )?.subroutineModeQuote;
  if (!q) throw Error("Current native mode quote required");
  return q;
}
function sources(q: ModeQuote) {
  const f = q.outcomeQuote!.corpFollowupQuote;
  if (f?.status !== "known") throw Error("Known native followup required");
  return f.routes.flatMap((r) => r.remainingRestrictedSources);
}
function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
}
function nativeStep(
  state: GameState,
  expectedType: LegalAction["type"],
  expectedMode?: string,
) {
  const input = nativeInput(state),
    before = hashState(state);
  const decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(action?.type).toBe(expectedType);
  if (!action) throw Error("Current native LegalAction required");
  const debug = decision.decisionDebug!.planFirstDecision!;
  if (
    state.pendingChoice?.source === "printed_subroutine.mode" ||
    expectedType === "rez_ice"
  ) {
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(debug.selectedStep?.planInstanceId).toBe(
      debug.selectedPlan?.instanceId,
    );
    expect(debug.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
  }
  if (expectedMode)
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([expectedMode]);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const after = apply(state, action, decision.selectedChoices);
  assertReplay(state, after);
  return {
    state: after,
    decision,
    debug,
    executor: portfolio.executorInstanceId,
  };
}

it.each(cases)(
  "preserves the full rez source through native $ice modes with reserve $reserve",
  ({ ice, reserve }) => {
    const f = fixture(ice, reserve),
      input = nativeInput(f.state);
    expect(validateCorpIceRezPaymentQuote(f.rez)?.sources[0]).toMatchObject({
      availability: reserve === 656 ? "corp_scored" : "corp_rezzed_root",
      onEmpty: reserve === 656 ? "retain" : "trash_source",
      available: f.balance,
    });
    for (const option of input.playerView.pendingChoice!.options) {
      const raw = getPlayerView(f.state, "corp").pendingChoice!.options.find(
        (o) => o.id === option.id,
      )!;
      expect(option.subroutineModeQuote).toEqual(raw.subroutineModeQuote);
      const q = mode(input, option.id);
      expect(sanitizeSubroutineModeQuote(q)).toEqual(q);
      expect(printedModeFollowupMatchesView(input, q)).toBe(true);
      expect(sources(q).length).toBeGreaterThan(0);
      for (const source of sources(q))
        expect(source).toEqual({
          sourceCardInstanceId: f.reserve,
          sourceDefinitionId: reserve,
          available: f.balance - f.cost,
          availability: reserve === 656 ? "corp_scored" : "corp_rezzed_root",
          onEmpty: reserve === 656 ? "retain" : "trash_source",
          ...(reserve === 656 ? { automaticAmount: f.balance - f.cost } : {}),
        });
    }
    const picked = nativeStep(
      f.state,
      "resolve_choice",
      ice === 658 ? "normal" : "maintenance",
    );
    const after = picked.state;
    if (ice === 658) expect(after.runner.credits).toBe(1);
    else {
      expect(after.run).toBeUndefined();
      expect(after.runnerTurnFlags?.successfulRunThisTurn ?? false).toBe(false);
    }
    expect(after.cardInstances[f.source]!.maintenance === true).toBe(
      ice === 705,
    );
    expect(after.cardInstances[f.reserve]!.counters?.bit).toBe(f.balance - f.cost);
    expect(after.corp.credits).toBe(0);
    assertReplay(f.before, after);
    const runnerView = getPlayerView(f.state, "runner");
    expect(runnerView.pendingChoice).toBeUndefined();
    expect(JSON.stringify(runnerView)).not.toContain("corpFollowupQuote");
  },
);

it.each(cases)(
  "handles actual exhaustion before $ice modes with reserve $reserve",
  ({ ice, reserve }) => {
    const f = fixture(ice, reserve, { exhaust: true }),
      input = nativeInput(f.state);
    for (const option of input.playerView.pendingChoice!.options) {
      const q = mode(input, option.id);
      expect(sources(q)).toEqual([]);
      expect(printedModeFollowupMatchesView(input, q)).toBe(true);
    }
    expect(f.state.cardInstances[f.reserve]!.counters?.bit ?? 0).toBe(0);
    expect(f.state.corp.scoreArea.includes(f.reserve)).toBe(reserve === 656);
    expect(f.state.corp.archives.includes(f.reserve)).toBe(reserve === 657);
    const result = nativeStep(
      f.state,
      "resolve_choice",
      ice === 658 ? "normal" : "maintenance",
    );
    assertReplay(f.before, result.state);
  },
);

it("keeps withdraw-only funds out of the Hourglass rez ledger", () => {
  const f = fixture(705, 657, { leasing: true });
  const input = nativeInput(f.state);
  const balance = f.state.cardInstances[f.leasing!]!.counters!.bit;
  expect(balance).toBeGreaterThan(0);
  const remaining = sources(mode(input));
  expect(remaining.length).toBeGreaterThan(0);
  for (const pool of remaining)
    expect(pool.sourceCardInstanceId).toBe(f.reserve);
  const picked = nativeStep(f.state, "resolve_choice", "maintenance");
  expect(picked.state.run).toBeUndefined();
  expect(picked.state.runnerTurnFlags?.successfulRunThisTurn ?? false).toBe(false);
  expect(picked.state.cardInstances[f.leasing!]!.counters!.bit).toBe(balance);
  assertReplay(f.before, picked.state);

  const forged = structuredClone(input);
  const quote = mode(forged);
  for (const pool of sources(quote)) {
    pool.sourceCardInstanceId = f.leasing!;
    pool.sourceDefinitionId = LEASING;
  }
  expect(printedModeFollowupMatchesView(forged, quote)).toBe(false);
});

const sourceMutations: Array<[string, (s: CorpIceRezPaymentSource) => void]> = [
  [
    "other source instance",
    (s) => {
      s.sourceCardInstanceId += ":other";
    },
  ],
  [
    "other allowed availability",
    (s) => {
      s.availability =
        s.availability === "corp_scored" ? "corp_rezzed_root" : "corp_scored";
    },
  ],
  [
    "other definition",
    (s) => {
      s.sourceDefinitionId = s.sourceDefinitionId === 656 ? 657 : 656;
    },
  ],
  [
    "other empty policy",
    (s) => {
      s.onEmpty = s.onEmpty === "retain" ? "trash_source" : "retain";
    },
  ],
  [
    "other automatic policy",
    (s) => {
      if (s.automaticAmount === undefined) s.automaticAmount = s.available;
      else delete s.automaticAmount;
    },
  ],
  [
    "other balance",
    (s) => {
      s.available++;
      if (s.automaticAmount !== undefined) s.automaticAmount++;
    },
  ],
];
it.each(cases)(
  "rejects forged source relations for $ice with reserve $reserve",
  ({ ice, reserve }) => {
    const f = fixture(ice, reserve),
      original = nativeInput(f.state);
    expect(printedModeFollowupMatchesView(original, mode(original))).toBe(true);
    for (const [label, mutate] of sourceMutations) {
      const input = structuredClone(original),
        q = mode(input);
      for (const s of sources(q)) mutate(s);
      expect(
        sanitizePrintedModeFollowupQuote(q.outcomeQuote!.corpFollowupQuote),
        label,
      ).toBeDefined();
      expect(printedModeFollowupMatchesView(input, q), label).toBe(false);
      expect(() => chooseCorpAction(input), label).toThrow(
        /window_origin_missing/,
      );
    }
  },
);

it.each(cases)(
  "binds $ice reserve $reserve to its actual current zone and activation",
  ({ ice, reserve }) => {
    const f = fixture(ice, reserve),
      original = nativeInput(f.state);
    expect(printedModeFollowupMatchesView(original, mode(original))).toBe(true);
    for (const change of ["zone", "inactive", "version"] as const) {
      const input = structuredClone(original),
        q = mode(input);
      if (change === "version")
        q.outcomeQuote!.corpFollowupQuote!.stateVersion++;
      else {
        const scored = input.playerView.own.scoreArea;
        const root = input.playerView.servers.find((s) =>
          s.root.some((c) => c.instanceId === f.reserve),
        )?.root;
        const collection = reserve === 656 ? scored : root!;
        const card = collection.find((c) => c.instanceId === f.reserve)!;
        if (change === "inactive") {
          if (reserve === 656) card.maintenance = true;
          else card.rezzed = false;
        } else {
          collection.splice(collection.indexOf(card), 1);
          // Keep the forged card rezzed: a root source in scoreArea must still fail.
          card.rezzed = true;
          (reserve === 656 ? input.playerView.servers[0]!.root : scored).push(
            card,
          );
        }
      }
      expect(printedModeFollowupMatchesView(input, q), change).toBe(false);
    }
  },
);

it("keeps the native Argus trace and the reserve-funded following Iris in the same Defense execution", () => {
  const f = fixture(658, 656, { inner: true });
  const picked = nativeStep(f.state, "resolve_choice", "maintenance");
  const bid = nativeStep(picked.state, "resolve_choice");
  expect(bid.debug.executionOrigin).toMatchObject({
    rootPlanInstanceId: picked.debug.executionOrigin!.rootPlanInstanceId,
    leafPlanInstanceId: picked.executor,
    windowKind: "trace",
  });
  let state = choose(
    bid.state,
    bid.state.pendingChoice!.options.find((o) => o.value === 0)!.id,
  );
  for (let guard = 0; guard < 8; guard++) {
    if (
      getLegalActions(state, "corp").some(
        (a) => a.type === "rez_ice" && a.source === f.inner,
      )
    )
      break;
    state = apply(state, offer(state, "runner", "continue_run"));
  }
  const rez = nativeStep(state, "rez_ice");
  expect(rez.state.cardInstances[f.inner!]!.rezzed).toBe(true);
  expect(rez.state.cardInstances[f.reserve]!.counters?.bit).toBe(2);
  state = openModes(enterEncounterFromMovementWindow(rez.state));
  state = nativeStep(state, "resolve_choice", "normal").state;
  expect(state.pendingChoice?.source).toBe("printed_subroutine.payment");
  expect(
    state.pendingChoice!.options.find((o) => o.id === "pay")!.selectable,
  ).toBe(false);
  state = choose(state, "end_run");
  expect(state.run).toBeUndefined();
  expect(state.runnerTurnFlags?.successfulRunThisTurn ?? false).toBe(false);
  expect(state.runner.tags).toBe(1);
  expect(state.runner.credits).toBe(0);
  assertReplay(f.before, state);
});
