import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  access,
  corpDeck,
  fixture,
} from "../../../../tests/maintenance-window/sealed-shipment/fixture";

beforeEach(resetResidentPlanPortfolioMemory);

it.each([false, true])(
  "resolves the native installed access payment under the ambush owner (rezzed=%s)",
  (rezzed) => {
    const state = access(fixture({ rezzed }).state);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: `sealed-shipment-${state.stateVersion}`,
      profileId: "sealed-shipment",
      ownDeckSnapshot: {
        deckSnapshotId: "sealed-shipment",
        side: "corp",
        cards: corpDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const before = JSON.stringify(input);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).not.toBe(true);
    expect(JSON.stringify(input)).toBe(before);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("resolve_choice");
    expect(action.expiresAtStateVersion).toBe(state.stateVersion);
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["pay"],
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
    expect(plan.stateVersion).toBe(state.stateVersion);
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
      true,
    );
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.corp.credits).toBe(0);
    expect(result.state.runner.grip).toHaveLength(state.runner.grip.length - 3);
    expect(result.state.pendingChoice).toBeUndefined();
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  },
);
