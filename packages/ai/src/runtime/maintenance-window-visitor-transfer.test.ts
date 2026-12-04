import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import type { EconomyState } from "../corp/economy/economy-types";
import { afterEach, describe, expect, it } from "vitest";
import {
  afterRunnerTurn,
  operation,
  VISITOR_TRANSFER,
  visitorCorpDeck,
  visitorFixture,
} from "../../../../tests/maintenance-window/visitor-transfer/fixture";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "visitor-transfer",
      side: "corp",
      cards: visitorCorpDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
    eventTail: state.eventLog,
  });
}

describe("native visitor transfer economy decision", () => {
  it("resolves the Investment Firm window under the original Economy route without repeating the loss", () => {
    const before = afterRunnerTurn(visitorFixture());
    before.corp.clicks = 1;
    addRezzedCorpRootForTest(before, 541, "r1", "visitor_transfer_firm");
    const input = inputFor(before);
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("play_operation");
    expect(before.cardInstances[action.source]!.definitionId).toBe(
      VISITOR_TRANSFER,
    );
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const original = residentPlanPortfolioSnapshot(input)!;
    const executor = original.instances.find(
      (p) => p.instanceId === original.executorInstanceId,
    )!;
    expect(executor.moduleId).toBe("corp.economy");
    const binding = (executor.moduleState as EconomyState)
      .liquidGainContinuation!;
    expect(binding).toMatchObject({
      sourceActionId: action.actionId,
      sourceCardInstanceId: action.source,
      sourceDefinitionId: VISITOR_TRANSFER,
      rootPlanInstanceId: original.rootForegroundInstanceId,
      executorInstanceId: original.executorInstanceId,
      routeKey: original.turnPlanExecutionLease!.routeKey,
      grossCredits: 2,
    });
    const played = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: before.stateVersion,
    });
    if (!played.ok) throw new Error(played.error.message);
    const pending = played.state;
    expect(pending.pendingChoice?.presentationKey).toBe(
      "investment_firm_redirect",
    );
    expect([pending.corp.credits, pending.runner.credits]).toEqual([0, 3]);
    const nextInput = inputFor(pending);
    const choice = nextInput.legalActions.find(
      (a) => a.type === "resolve_choice",
    )!;
    const next = chooseAiAction(nextInput);
    expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
    expect(next.actionId).toBe(choice.actionId);
    expect(next.selectedChoices).toEqual({
      choiceId: pending.pendingChoice!.choiceId,
      selectedOptionIds: ["redirect_0"],
    });
    const continued = residentPlanPortfolioSnapshot(nextInput)!;
    expect(continued.executorInstanceId).toBe(original.executorInstanceId);
    expect(continued.rootForegroundInstanceId).toBe(
      original.rootForegroundInstanceId,
    );
    const continuedBinding = (
      continued.instances.find(
        (p) => p.instanceId === continued.executorInstanceId,
      )!.moduleState as EconomyState
    ).liquidGainContinuation!;
    expect(continuedBinding.stepId).toBe(binding.stepId);
    expect(continuedBinding.routeKey).toBe(binding.routeKey);
    const requirement = choice.choiceRequirements?.[0];
    const selectedOptionIds = next.selectedChoices?.selectedOptionIds;
    if (
      !requirement ||
      typeof requirement !== "object" ||
      !("optionIds" in requirement) ||
      !Array.isArray(requirement.optionIds) ||
      !Array.isArray(selectedOptionIds)
    )
      throw new Error("Die gebundene Auswahl benötigt konkrete Options-IDs.");
    expect(requirement.optionIds).toContain(selectedOptionIds[0]);
    const resolved = applyAction(pending, {
      matchId: pending.matchId,
      side: "corp",
      actionId: next.actionId!,
      clientKnownStateVersion: pending.stateVersion,
      selectedChoices: next.selectedChoices!,
    });
    if (!resolved.ok) throw new Error(resolved.error.message);
    expect(resolved.state.pendingChoice).toBeUndefined();
    expect([
      resolved.state.corp.credits,
      resolved.state.runner.credits,
    ]).toEqual([2, 3]);
    expect(resolved.state.corp.clicks).toBe(0);
    expect(validateGameState(resolved.state)).toEqual({ ok: true, errors: [] });
    expect(
      replayEvents(
        before,
        resolved.state.eventLog.slice(before.eventLog.length),
      ),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(resolved.state),
    });
  });
  it("selects and applies the current operation through corp.economy", () => {
    const state = afterRunnerTurn(visitorFixture());
    state.corp.clicks = 1;
    const before = structuredClone(state);
    const offer = operation(state)!;
    const input = inputFor(state);
    const decision = chooseAiAction(input);
    if (!decision.actionId) throw new Error(decision.reasonCode);
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(chosen.type).toBe("play_operation");
    expect(state.cardInstances[chosen.source]!.definitionId).toBe(
      VISITOR_TRANSFER,
    );
    expect(chosen.payload?.gainCreditsAmount).toBe(
      offer.payload?.gainCreditsAmount,
    );
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(
      plan?.portfolio.find((p) => p.instanceId === plan.leafExecutorInstanceId)
        ?.moduleId,
    ).toBe("corp.economy");
    expect(plan?.route).toMatchObject({
      actionId: chosen.actionId,
      stateVersion: state.stateVersion,
    });
    expect(plan?.selectedStep).toMatchObject({
      planInstanceId: plan?.leafExecutorInstanceId,
    });
    expect(plan?.selectedStep.stepId).toBeTruthy();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw new Error(result.error.message);
    expect([result.state.corp.credits, result.state.runner.credits]).toEqual([
      2, 3,
    ]);
    expect(result.state.corp.clicks).toBe(0);
    expect(
      replayEvents(before, result.state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
  });
});
