import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  DEMO_DECKS,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  scoreCorpAgendaForTest,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";

afterEach(resetResidentPlanPortfolioMemory);
const capture = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-human-1bb4-runner-d62.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const runnerDeck: DeckDefinition = {
  id: "human-1bb4-native-runner",
  name: "Captured Runner deck in a declared native counterpart",
  side: "runner",
  identity: capture.input.ownDeckSnapshot.identityCardId,
  cards: capture.input.ownDeckSnapshot.cards.map(
    (card: { cardId: number; quantity: number }) => ({
      id: card.cardId,
      quantity: card.quantity,
    }),
  ),
};

function execute(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.code);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
  return result.state;
}

function offered(state: GameState, side: Side, type: LegalAction["type"]) {
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.type === type,
  );
  if (!action) throw new Error(`Missing native ${side} ${type}`);
  return action;
}

function fixture(
  credits: number,
  options: {
    income?: boolean;
    unknownHq?: boolean;
    missingCoverage?: boolean;
  } = {},
) {
  // This is a declared native model, not an invented historical GameState.
  // Only the Runner deck comes from the API capture; Corp uses a public test deck.
  const corpCards = new Map(
    DEMO_DECKS.demo_corp_001.cards.map((card) => [card.id, card.quantity]),
  );
  for (const id of [706, 703, 482, 656, 702]) corpCards.set(id, 1);
  const corpDeck: DeckDefinition = {
    ...DEMO_DECKS.demo_corp_001,
    id: "human-1bb4-native-corp",
    cards: [...corpCards].map(([id, quantity]) => ({ id, quantity })),
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `human-1bb4:${credits}:${JSON.stringify(options)}`,
      runnerDeck,
      corpDeck,
      traceRulesProfile: "modern_open",
    }),
  );
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(3);
  // Reach midgame through native events; the opening reserve already differs.
  for (let count = 0; count < 3; count++) {
    state = execute(state, offered(state, "runner", "gain_credit"));
  }
  state = execute(state, offered(state, "runner", "end_turn"));
  state = execute(state, offered(state, "corp", "mandatory_draw"));
  state = execute(state, offered(state, "corp", "gain_credit"));
  state = execute(state, offered(state, "corp", "end_turn"));
  expect(state.stateVersion).toBeGreaterThan(8);
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCredits(credits)
    .withCorpCredits(12)
    .withRezzedCorpIceOnServer("hq", 703)
    .withRezzedCorpIceOnServer("rd", 482);
  for (const id of [167, 175, 51, 58]) builder.withRunnerCardInGrip(id);
  if (!options.missingCoverage) builder.withRunnerProgramInstalled(233);
  state.runner.memoryUsed = options.missingCoverage ? 0 : 1;
  if (options.income) {
    builder.withCorpRemoteRoot("r1", 706, 0, { faceup: true, rezzed: true });
  }
  if (options.unknownHq) {
    const ice = state.corp.servers.find((server) => server.id === "hq")!
      .ice[0]!;
    state.cardInstances[ice]!.faceup = false;
    state.cardInstances[ice]!.rezzed = false;
  }
  return state;
}

function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "normal",
    decisionId: `human-1bb4-native:${state.matchId}:${state.stateVersion}`,
    ownDeckSnapshot: {
      ...capture.input.ownDeckSnapshot,
      deckSnapshotId: runnerDeck.id,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  expect(decision.decisionDebug!.planFirstDecision!.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  return { input, action, plan: decision.decisionDebug!.planFirstDecision! };
}

it.each([
  { credits: 3, defense: "decline", cost: 1 },
  { credits: 10, defense: "decline", cost: 1 },
  { credits: 10, defense: "use", cost: 4 },
])(
  "continues controlled HQ at $credits credits with defense=$defense and fresh native payment",
  ({ credits, defense, cost }) => {
    let state = fixture(credits);
    const start = getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!;
    // This regression isolates the native encounter/payment branches. Unknown
    // HQ admission competes with hand development in a separate planning test.
    state = execute(state, start);
    // The actual human match declined this optional boost. The other branch
    // proves that the following Runner head consumes a fresh encounter quote.
    expect(state.pendingChoice?.source).toBe(
      "ice_encounter.optional_strength_counter",
    );
    state = execute(state, offered(state, "corp", "resolve_choice"), {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [defense],
    });
    let broke = false;
    for (let step = 0; step < 6 && !broke; step++) {
      const next = decide(state);
      expect(next.plan.selectedPlan!.moduleId).toBe(
        "runner.convert_run_window",
      );
      state = execute(state, next.action);
      broke = next.action.type === "break_subroutine";
    }
    expect(broke).toBe(true);
    expect(state.runner.credits).toBe(credits - cost);
  },
);

it("keeps the repeated draw exception for a native terminal Remote Coverage need", () => {
  let state = fixture(20, { missingCoverage: true });
  scoreCorpAgendaForTest(state, 656);
  scoreCorpAgendaForTest(state, 702);
  RealEngineFixtureBuilder.forState(state)
    .withCorpRemoteAgenda("r1", 3, { faceup: true, rezzed: true })
    .withRezzedCorpIceOnServer("r1", 703);
  expect(getPlayerView(state, "runner").opponent.agendaPoints).toBe(5);
  const nextDraw = state.runner.stack.find(
    (id) => state.cardInstances[id]!.definitionId === 309,
  )!;
  expect(nextDraw).toBeDefined();
  state.runner.stack = [
    nextDraw,
    ...state.runner.stack.filter((id) => id !== nextDraw),
  ];
  state = execute(state, offered(state, "runner", "draw_card"));
  expect(state.runner.grip).toContain(nextDraw);
  const next = decide(state);
  expect(
    next.action.type,
    JSON.stringify({
      action: next.action.actionId,
      plan: next.plan.selectedPlan,
      priority: next.plan.priority,
      heads: next.plan.turnPlanning?.heads.map((head) => ({
        action: head.actionId,
        owner: head.moduleId,
        priority: head.assessment?.effectivePriorityClass,
      })),
    }),
  ).toBe("draw_card");
  expect(next.plan.selectedPlan!.moduleId).toBe("runner.rig_and_coverage");
  expect(next.plan.priority!.effectiveClass).toBe("P2");
  execute(state, next.action);
});

it.each(["minimum_liquidity", "unknown_path"] as const)(
  "keeps the actual %s constraint on central pressure",
  (variant) => {
    const state = fixture(variant === "minimum_liquidity" ? 2 : 3, {
      unknownHq: variant === "unknown_path",
    });
    const { input, action } = decide(state);
    const target = evaluateRunnerRunTargets({
      input,
      deckCapabilities: input.ownDeckCapabilities!,
    }).find((candidate) => candidate.targetServerId === "hq")!;
    expect(["run_now", "run_if_free"]).not.toContain(target.recommendation);
    expect(action.actionId).not.toBe(currentOffer(input, "start_run", "hq").actionId);
  },
);

it("runs on and trashes renewable income for three credits with the original Remote parent and native replay", () => {
  let state = fixture(5, { income: true });
  const source = state.corp.servers.find((server) => server.id === "r1")!
    .root[0]!;
  const first = decide(state);
  expect(first.action).toMatchObject({
    type: "start_run",
    payload: { serverId: "r1" },
  });
  expect(first.plan.selectedPlan!.moduleId).toBe("runner.contest_remote");
  const parent = first.plan.selectedPlan!.instanceId;
  state = execute(state, first.action);
  let trashed = false;
  for (let step = 0; step < 6 && !trashed; step++) {
    const next = decide(state);
    expect(next.plan.selectedPlan).toMatchObject({
      moduleId: "runner.convert_run_window",
      parentInstanceId: parent,
    });
    state = execute(state, next.action);
    trashed = next.action.type === "trash_accessed_card";
  }
  expect(trashed).toBe(true);
  expect(state.corp.archives).toContain(source);
  expect(state.runner.credits).toBe(2);
});
