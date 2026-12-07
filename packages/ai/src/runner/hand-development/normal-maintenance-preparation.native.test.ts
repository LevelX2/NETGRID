import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../../../engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import {
  currentNormalMaintenanceDrawPreparation,
  validateRunnerNormalMaintenancePreparationQuote,
} from "../../actions/runner-normal-maintenance-preparation-facts";
import { normalMaintenanceDrawDevelopments } from "./normal-maintenance-draw";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);

it("declines the original hand setup when the complete declared deck has no maintenance consumer", () => {
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 694, quantity: 3 }],
  };
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [...ONR_V1_1_2K_CORP_DECK.cards, { id: 449, quantity: 1 }],
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "card-generics-r16-694",
      corpDeck,
      runnerDeck,
    }),
  );
  for (const id of state.runner.grip.splice(0)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const source = moveRunnerCardCopyToGrip(state, 694);
  moveRunnerCardCopyToGrip(state, 357);
  moveRunnerCardCopyToGrip(state, 595);
  for (const [serverId, definitionId] of [
    ["hq", 449],
    ["rd", 491],
  ] as const) {
    const id = putCorpIceOnServer(state, serverId, definitionId);
    state.cardInstances[id]!.faceup = true;
    state.cardInstances[id]!.rezzed = true;
  }
  state.runner.credits = 6;
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "no-maintenance-consumer",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const install = input.legalActions.find(
    (a) => a.source === source && a.type === "install_card",
  )!;
  expect(install.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: true,
    options: [],
  });
  expect(
    evaluateRunnerHandDevelopment({ input }).find(
      (e) => e.cardInstanceId === source,
    )?.persistentInstallEvaluation?.newFunctionalCoverage,
  ).not.toContain("search_support");
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(decision.actionId).not.toBe(install.actionId);
});

function fixture(crash = false) {
  const f = normalMaintenanceRewardFixture(0, false, crash);
  const source = moveRunnerCardCopyToGrip(f.state, 694);
  for (const id of f.state.runner.grip.slice())
    if (id !== source) {
      f.state.runner.grip.splice(f.state.runner.grip.indexOf(id), 1);
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
  for (const [serverId, definitionId] of [
    ["hq", 490],
    ["rd", 491],
  ] as const) {
    const ice = putCorpIceOnServer(f.state, serverId, definitionId);
    f.state.cardInstances[ice]!.faceup = true;
    f.state.cardInstances[ice]!.rezzed = true;
  }
  f.state.runner.credits = 12;
  f.state.runner.clicks = 4;
  return { ...f, source };
}
function inputFor(f: ReturnType<typeof fixture>, state = f.state) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "maintenance-preparation",
      side: "runner",
      cards: f.runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}

it("executes installation, actual normal repair and its draw through bound Development heads", () => {
  const f = fixture();
  moveRunnerCardCopyToGrip(f.state, 357);
  moveRunnerCardCopyToGrip(f.state, 595);
  const before = structuredClone(f.state);
  let state = f.state;
  for (const type of [
    "install_card",
    "repair_card",
    "resolve_choice",
  ] as const) {
    const input = inputFor(f, state);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(type);
    if (type === "install_card") expect(action.source).toBe(f.source);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
    if (type === "resolve_choice")
      expect(decision.selectedChoices?.selectedOptionIds).toEqual(["draw"]);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  expect(state.runner.grip).toHaveLength(4);
  expect(state.runner.rig.resources).toContain(f.source);
  expect(state.runner.clicks).toBe(2);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});

it.each([
  "no_consumer",
  "first_used",
  "unfunded_repair",
  "no_repair_click",
  "empty_stack",
  "unfunded_tax",
  "full_hand",
] as const)(
  "defers conditional setup without its complete funded witness: %s",
  (mode) => {
    const f = fixture();
    if (mode === "no_consumer")
      for (const id of f.targets) delete f.state.cardInstances[id]!.maintenance;
    if (mode === "first_used")
      f.state = apply(f.state, "runner", (a) => a.type === "repair_card");
    if (mode === "unfunded_repair") f.state.runner.credits = 2;
    if (mode === "no_repair_click") f.state.runner.clicks = 1;
    if (mode === "empty_stack")
      for (const id of f.state.runner.stack.splice(0)) {
        f.state.runner.heap.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      }
    if (mode === "unfunded_tax") {
      const city = putCorpRootInRemote(f.state, 525);
      f.state.cardInstances[city]!.faceup = true;
      f.state.cardInstances[city]!.rezzed = true;
      f.state.runner.credits = 4;
    }
    if (mode === "full_hand")
      while (f.state.runner.grip.length < 6) {
        const id = f.state.runner.stack.shift()!;
        f.state.runner.grip.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      }
    const input = inputFor(f);
    const evaluation = evaluateRunnerHandDevelopment({ input }).find(
      (e) => e.cardInstanceId === f.source,
    )!;
    expect(evaluation.currentNeed).toBe("none");
    expect(evaluation.deferReason).toBe("no_current_need");
    const install = input.legalActions.find(
      (a) => a.source === f.source && a.type === "install_card",
    )!;
    expect(
      currentNormalMaintenanceDrawPreparation(input, install),
    ).toBeUndefined();
    expect(chooseAiAction(input).actionId).not.toBe(install.actionId);
  },
);

it.each([false, true])(
  "quotes replacement-aware post-repair capacity, without leaking private preparation (replacement=%s)",
  (crash) => {
    const f = fixture(crash);
    const input = inputFor(f);
    const action = input.legalActions.find(
      (a) => a.source === f.source && a.type === "install_card",
    )!;
    const q = validateRunnerNormalMaintenancePreparationQuote(action)!;
    expect(q.complete).toBe(true);
    if (!q.complete) throw Error("Missing complete preparation");
    expect(q.options[0]).toMatchObject({
      amount: 2,
      repairCost: { clicks: 1, credits: 2 },
      handLimitAfterRepair: 6,
      draw: {
        projectedGrossDrawCount: crash ? 3 : 2,
        projectedPostDrawDispositionCount: crash ? 1 : 0,
        projectedNetHandDelta: 2,
      },
    });
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "runner"))),
    ).not.toContain("runnerNormalMaintenancePreparationQuote");
    expect(() =>
      validateRunnerNormalMaintenancePreparationQuote({
        ...action,
        actionId: "stale",
      }),
    ).toThrow();
    const missingQuote = structuredClone(input);
    for (const offered of [
      ...missingQuote.legalActions,
      ...missingQuote.playerView.legalActions,
    ])
      if (offered.actionId === action.actionId)
        delete offered.runnerNormalMaintenancePreparationQuote;
    expect(() =>
      evaluateRunnerHandDevelopment({ input: missingQuote }),
    ).toThrow(PlanResolutionFailure);
    const unbound = structuredClone(input);
    unbound.playerView.own.rig = unbound.playerView.own.rig!.filter(
      (c) => c.instanceId !== q.options[0]!.targetCardId,
    );
    expect(() =>
      currentNormalMaintenanceDrawPreparation(unbound, action),
    ).toThrow(PlanResolutionFailure);
    const privateQuote = {
      ...action,
      runnerNormalMaintenancePreparationQuote: {
        ...q,
        privateUnlistedCard: "must-not-cross-dto",
      },
    };
    expect(
      JSON.stringify(
        validateRunnerNormalMaintenancePreparationQuote(privateQuote),
      ),
    ).not.toContain("must-not-cross-dto");
    expect(
      normalMaintenanceDrawDevelopments({ ...input, legalActions: [] }, []),
    ).toEqual([]);
  },
);
