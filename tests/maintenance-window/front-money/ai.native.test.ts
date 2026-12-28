import { afterEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { boundCurrentStepProjection } from "../../../packages/ai/src/plans/turn-projection";
import { runnerFundingRouteCandidateIsMaterializable } from "../../../packages/ai/src/plans/runner-funding-candidates";
import {
  hashState,
  validateGameState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS_BY_ID } from "../../../packages/engine/src/card-definitions";
import {
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type {
  AiDecisionInput,
  GameState,
  DeckDefinition,
} from "../../../packages/shared/src/index";
import {
  apply,
  fixture,
  sourceActions,
  strong,
  placeCorpRoot,
  finishEmptyArchivesRun,
  runnerDeck,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
export function inputFor(state: GameState, deck = runnerDeck) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "runner",
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
export function candidates(input: AiDecisionInput) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
function nonIncomeHand(state: GameState) {
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.grip = [];
  for (const id of [218, 218, 226, 226, 228]) moveRunnerCardToGrip(state, id);
}
function routeIsReal(
  input: AiDecisionInput,
  decision: ReturnType<typeof chooseRunnerAction>,
  owner: string,
) {
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    pf.selectedPlan?.moduleId,
    JSON.stringify({
      plan: pf.selectedPlan,
      step: pf.selectedStep,
      route: pf.route,
      leaf: pf.leafExecutorInstanceId,
      action: input.legalActions.find((a) => a.actionId === decision.actionId),
    }),
  ).toBe(owner);
  expect(pf.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  return input.legalActions.find((a) => a.actionId === decision.actionId)!;
}

it("uses ordinary two-credit income as the existing Rig owner's exact funding route while a real run lock blocks the burst", () => {
  const { state, source } = fixture(0);
  nonIncomeHand(state);
  state.runnerTurnFlags!.runLockActionsPending = 2;
  const input = inputFor(state),
    before = hashState(state);
  const decision = chooseRunnerAction(input);
  const action = routeIsReal(input, decision, "runner.rig_and_coverage");
  expect(action.source).toBe(source);
  expect(action.runnerPrepaidRunQuote).toBeUndefined();
  expect(hashState(state)).toBe(before);
  const next = apply(state, action);
  expect(next.runner.credits).toBe(2);
  expect(next.cardInstances[source]!.maintenance).toBeUndefined();
  expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(state, next.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("binds the exact burst as a current Run head, never as independent economy funding", () => {
  const { state, source } = fixture(0);
  nonIncomeHand(state);
  const input = inputFor(state);
  const offered = strong(state, source, "hq");
  const candidate = candidates(input).find(
    (c) => c.actionId === offered.actionId,
  )!;
  expect(candidate.semanticActionType).toBe("run.make_run");
  expect(runnerFundingRouteCandidateIsMaterializable(candidate)).toBe(false);
  expect(boundCurrentStepProjection(input, candidate)).toEqual({
    liquidCreditCost: 0,
    boundaryKind: "engine_continuation",
  });
  const decision = chooseRunnerAction(input);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  // Native scheduler must cover all exact source offers without a chooser shortcut.
  expect(selected).toBeDefined();
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    input.legalActions
      .filter((a) => a.source === source && a.runnerPrepaidRunQuote)
      .map((a) => a.runnerPrepaidRunQuote!.targetServerId)
      .sort(),
  ).toEqual(["archives", "hq", "rd"]);
});

it("executes the actual prepaid run through the existing Run owner, Step and Route", () => {
  const { state, source } = fixture(0);
  nonIncomeHand(state);
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    root: [],
    ice: [],
  });
  const agenda = Object.values(state.cardInstances).find(
    (c) => CARD_DEFINITIONS_BY_ID[c.definitionId]?.type === "agenda",
  )!;
  placeCorpRoot(state, agenda.definitionId, "r1");
  state.cardInstances[agenda.instanceId]!.rezzed = false;
  placeCorpRoot(state, 544, "hq");
  const input = inputFor(state),
    before = hashState(state);
  const decision = chooseRunnerAction(input);
  const action = routeIsReal(input, decision, "runner.pressure_central");
  expect(action.source).toBe(source);
  expect(action.runnerPrepaidRunQuote?.targetServerId).toBe("rd");
  expect(hashState(state)).toBe(before);
  const next = apply(state, action);
  expect(next.run?.attackedServerId).toBe("rd");
  expect(next.runner.credits).toBe(3);
  expect(next.runner.clicks).toBe(state.runner.clicks - 1);
  expect(next.cardInstances[source]!.maintenance).toBe(true);
  expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    next.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
});

it("restores real reusable income through Economy, paying repair before the next fresh activation", () => {
  // Closed synthetic income fixture: duplicate unique sources have no install
  // purpose, so this bounded check isolates restoration from unrelated rig needs.
  const incomeDeck: DeckDefinition = {
    ...runnerDeck,
    cards: [{ id: 651, quantity: 8 }],
  };
  let { state, source } = fixture(6, incomeDeck);
  for (const id of state.runner.stack) {
    state.runner.heap.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    state.cardInstances[id]!.faceup = true;
  }
  state.runner.stack = [];
  state = finishEmptyArchivesRun(apply(state, strong(state, source)));
  state.runnerTurnFlags!.runLockActionsPending = 1;
  const input = inputFor(state, incomeDeck),
    before = hashState(state);
  const decision = chooseRunnerAction(input);
  const action = routeIsReal(input, decision, "runner.economy");
  expect(action.type).toBe("repair_card");
  expect(action.source).toBe(source);
  expect(action.maintenanceIncomeRepairQuote).toMatchObject({
    currentCost: { clicks: 1, credits: 3 },
    currentIncomePerAction: 1,
    restoredIncome: { actionCost: 1, creditedGain: 2 },
    futureActivations: "require_fresh_engine_offer",
  });
  expect(hashState(state)).toBe(before);
  const next = apply(state, action);
  expect(next.runner.credits).toBe(state.runner.credits - 3);
  expect(next.runner.clicks).toBe(state.runner.clicks - 1);
  expect(next.cardInstances[source]!.maintenance).toBeUndefined();
  expect(
    sourceActions(next, source).find((a) => a.payload?.gainCreditsAmount === 2),
  ).toBeDefined();
  expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(state, next.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("uses the normal payment continuation without reactivating its maintained source or repeating the gain", () => {
  const deck: DeckDefinition = {
    ...runnerDeck,
    cards: [...runnerDeck.cards, { id: 191, quantity: 1 }],
  };
  let { state, source } = fixture(6, deck);
  const bank = moveRunnerCardToGrip(state, 191);
  state = apply(
    state,
    sourceActions(state, bank).find((a) => a.type === "install_card")!,
  );
  state.runner.credits = 0;
  state.runner.clicks = 4;
  placeCorpRoot(state, 544, "hq");
  nonIncomeHand(state);
  const before = state,
    initialInput = inputFor(state, deck);
  const initialDecision = chooseRunnerAction(initialInput);
  const initialAction = routeIsReal(
    initialInput,
    initialDecision,
    "runner.pressure_central",
  );
  expect(initialAction.runnerPrepaidRunQuote?.stage).toBe("activation");
  const rootId =
    initialDecision.decisionDebug!.planFirstDecision!.selectedPlan!.instanceId;
  const target = initialAction.runnerPrepaidRunQuote!.targetServerId;
  state = apply(state, initialAction);
  let bankUsed = false,
    continued = false;
  for (let n = 0; state.runnerCostPenaltySupportWindow && n < 3; n++) {
    const input = inputFor(state, deck),
      currentHash = hashState(state);
    const decision = chooseRunnerAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const pf = decision.decisionDebug!.planFirstDecision!;
    expect(pf.route?.actionId ?? pf.engineWindowAction?.actionId).toBe(
      decision.actionId,
    );
    expect(pf.executionOrigin.rootPlanInstanceId).toBe(rootId);
    const selected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    if (selected.source === bank) bankUsed = true;
    else {
      expect(selected.runnerPrepaidRunQuote?.stage).toBe(
        "run_payment_continuation",
      );
      continued = true;
    }
    expect(hashState(state)).toBe(currentHash);
    state = apply(state, selected);
  }
  expect(continued).toBe(true);
  expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
  expect(state.runner.credits).toBe(3 + (bankUsed ? 3 : 0));
  expect(state.runner.clicks).toBe(3);
  expect(state.run?.attackedServerId).toBe(target);
  expect(state.cardInstances[source]!.maintenance).toBe(true);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
