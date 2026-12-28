import { afterEach, expect, it } from "vitest";
import { cardSpec as underTheCounter } from "../../../packages/cards/src/specs/maintenance-window/mw_r26_data-delivery.card-spec";
import { cardSpec as city } from "../../../packages/cards/src/specs/maintenance-window/mw_r18_night-desk.card-spec";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { runnerExactFundingRouteContract } from "../../../packages/ai/src/runtime/runner-exact-funding-routes";
import {
  runnerFundingRouteCandidateIsMaterializable,
  runnerTurnLiquidityCandidateIsMaterializable,
} from "../../../packages/ai/src/plans/runner-funding-candidates";
import { hashState } from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  actionFor,
  apply,
  fixture,
  installDesk,
  protectCentrals,
  putCitySurveillanceInPlay,
  runnerDeck,
} from "./fixture";

const eventDraw = underTheCounter.engine.abilities[0]!.effects.find(
  (e) => e.kind === "draw_cards",
)!.amount;
const eventCost = underTheCounter.engine.characteristics.playCost.credits;
afterEach(resetResidentPlanPortfolioMemory);

function input(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}

function candidates(i: ReturnType<typeof input>) {
  return buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "runner",
    stateVersion: i.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}

it("derives the seven-credit upfront cost and five-credit general profit from the current native offer", () => {
  const state = fixture(632, 7),
    i = input(state),
    action = actionFor(state, 632, "play_event")!;
  const candidate = candidates(i).find(
    (entry) => entry.actionId === action.actionId,
  )!;
  expect(candidate.economyProjection).toMatchObject({
    source: "legal_action_payload",
    reliability: "guaranteed",
    grossLiquidCreditGain: 12,
    netLiquidCreditGain: 5,
    creditCost: 7,
    creditRestriction: "general",
  });
  expect(candidate.costProfile).toMatchObject({ creditCost: 7, clickCost: 1 });
  expect(AI_HINTS_BY_CARD.get(632)?.effects).toContainEqual(
    expect.objectContaining({ kind: "economy", amount: 12 }),
  );
  const before = hashState(state),
    decision = chooseRunnerAction(i);
  expect(hashState(state)).toBe(before);
  expect(runnerFundingRouteCandidateIsMaterializable(candidate)).toBe(true);
  expect(runnerTurnLiquidityCandidateIsMaterializable(candidate)).toBe(false);
  const route = runnerExactFundingRouteContract(i, candidates(i), {
    demandId: "prototype-bound-reserve",
    sourcePlanId: "runner.economy:prototype-bound-reserve",
    purpose: "phase_reserve",
    priority: "phase_reserve",
    hardness: "soft",
    deadline: "end_of_current_turn",
    targetCredits: 12,
    remainingClicks: 1,
    requiredEndTurnHandBuffer: 0,
  });
  expect(route.routeActionIds).toContain(action.actionId);
  expect(route.routeAssessment).toMatchObject({
    stateVersion: state.stateVersion,
    firstStepActionId: action.actionId,
    projectedGap: 0,
    totalClickCost: 1,
  });
  expect(decision.actionId).not.toBe(action.actionId);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.pressure_central");
  expect(decision.decisionDebug?.planFirstDecision?.selectedStep).toBeDefined();
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(apply(state, action).runner.credits).toBe(12);
});

it.each([0, 6])(
  "does not create a For Services Rendered route from its future payout at %s credits",
  (credits) => {
    const i = input(fixture(632, credits));
    expect(
      candidates(i).some((candidate) => candidate.sourceDefinitionId === 632),
    ).toBe(false);
    const decision = chooseRunnerAction(i);
    expect(
      i.legalActions.some((action) => action.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
  },
);

it.each([633, 634])(
  "uses actual draw, hand delta and action cost for %s through the normal plan owner",
  (definitionId) => {
    let state = fixture(definitionId, 10);
    if (definitionId === 634) state = installDesk(state);
    protectCentrals(state);
    const i = input(state),
      action = actionFor(
        state,
        definitionId,
        definitionId === 633 ? "play_event" : "activated_card_ability",
      )!;
    const candidate = candidates(i).find(
      (entry) => entry.actionId === action.actionId,
    )!;
    const amount =
      definitionId === 633
        ? eventDraw
        : city.engine.abilities[0]!.effects[0]!.amount;
    expect(candidate.economyProjection).toMatchObject({
      source: "legal_action_payload",
      cardsDrawn: amount,
      netHandDelta: definitionId === 633 ? amount - 1 : amount,
      netDrawPileDelta: -amount,
      creditCost: definitionId === 633 ? eventCost : 0,
    });
    expect(candidate.costProfile).toMatchObject({
      creditCost: definitionId === 633 ? eventCost : 0,
      clickCost: 1,
    });
    expect(AI_HINTS_BY_CARD.get(definitionId)?.effects).toContainEqual(
      expect.objectContaining({ kind: "draw", amount }),
    );
    // Isolate the offered event from the equally efficient basic draw.
    // The full competition for this grip is covered separately below.
    if (definitionId === 633)
      i.legalActions = i.legalActions.filter((a) => a.type !== "draw_card");
    const decision = chooseRunnerAction(i);
    expect(decision.actionId).toBe(action.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.defense_and_recovery");
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedStep.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stepId: plan.selectedStep.stepId,
      planInstanceId: plan.leafExecutorInstanceId,
      stateVersion: state.stateVersion,
    });
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const after = apply(state, action, decision.selectedChoices);
    expect([...after.runner.grip].sort()).toEqual(
      state.runner.stack.slice(0, amount).sort(),
    );
    expect(after.runner.credits).toBe(
      state.runner.credits - (definitionId === 633 ? eventCost : 0),
    );
    if (definitionId === 633)
      expect(after.runner.heap).toContain(action.source);
  },
);

it("keeps the event when a basic draw gives the same immediate hand gain", () => {
  const state = fixture(633, 10);
  protectCentrals(state);
  const i = input(state);
  const event = actionFor(state, 633, "play_event")!;
  const basic = i.legalActions.find(
    (a) => a.type === "draw_card" && a.source === "basic_action",
  )!;
  const decision = chooseRunnerAction(i);
  expect(decision).toMatchObject({
    actionId: basic.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
  expect(plan.route).toMatchObject({
    actionId: basic.actionId,
    stateVersion: state.stateVersion,
    stepId: plan.selectedStep.stepId,
  });
  const drawn = apply(state, basic, decision.selectedChoices);
  const played = apply(state, event);
  expect(drawn.runner.grip).toHaveLength(state.runner.grip.length + 1);
  expect(drawn.runner.grip).toHaveLength(played.runner.grip.length);
  expect(drawn.runner.grip).toContain(event.source);
  expect(drawn.runner.stack).toHaveLength(state.runner.stack.length - 1);
  expect(played.runner.stack).toHaveLength(
    state.runner.stack.length - eventDraw,
  );
});

it("keeps per-card public draw taxes in the current native quote and chooses a legal route", () => {
  const state = fixture(633, 1);
  putCitySurveillanceInPlay(state);
  const i = input(state),
    action = actionFor(state, 633, "play_event")!;
  expect(action.payload).toMatchObject({ projectedGrossDrawCount: eventDraw });
  const candidate = candidates(i).find(
    (entry) => entry.actionId === action.actionId,
  )!;
  expect(candidate.costProfile.creditCost).toBe(eventCost);
  const decision = chooseRunnerAction(i);
  expect(
    i.legalActions.some((legal) => legal.actionId === decision.actionId),
  ).toBe(true);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.actionId).not.toBe(action.actionId);
});

it("serializes only the true side-safe view and exact offers into the actor DTO", () => {
  const i = input(fixture(633, 4)),
    dto = buildAiDecisionInputDto(i);
  expect(dto.playerView.opponent).not.toHaveProperty("gripOrHq");
  expect(dto).not.toHaveProperty("cardInstances");
  expect(dto).not.toHaveProperty("fullGameState");
  expect(dto.legalActions).toEqual(i.legalActions);
  expect(i.ownDeckSnapshot?.cards).toEqual(
    runnerDeck.cards.map((card) => ({
      cardId: card.id,
      quantity: card.quantity,
    })),
  );
});
