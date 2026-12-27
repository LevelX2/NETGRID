import {
  printedGain,
  printedPlay,
} from "../test-fixtures/printed-card.test-support";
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
import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  moveCorpCardToHq,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
// Free liquid gain without the optional trace. No ICE has wear here.
const OPERATION = 728;
const income = printedGain(OPERATION);
const price = printedPlay(OPERATION);
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: OPERATION, quantity: 1 }],
};
function incomePosition() {
  let state = createGameAfterSetup({
    seed: "liquid-gain-redirect",
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = moveCorpCardToHq(state, OPERATION);
  for (const id of state.corp.hq.filter((id) => id !== source)) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.hq = [source];
  state.corp.credits = price;
  state.runner.credits = 5;
  return state;
}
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
      deckSnapshotId: "liquid-gain",
      side: "corp",
      cards: corpDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
    eventTail: state.eventLog,
  });
}

describe("native liquid-gain economy decision", () => {
  it("resolves the Investment Firm window under the original Economy route without repeating the credit gain", () => {
    const before = incomePosition();
    before.corp.clicks = 1;
    addRezzedCorpRootForTest(before, 541, "r1", "liquid-gain_firm");
    const input = inputFor(before);
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("play_operation");
    expect(before.cardInstances[action.source]!.definitionId).toBe(OPERATION);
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
      sourceDefinitionId: OPERATION,
      rootPlanInstanceId: original.rootForegroundInstanceId,
      executorInstanceId: original.executorInstanceId,
      routeKey: original.turnPlanExecutionLease!.routeKey,
      grossCredits: income,
    });
    const played = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: before.stateVersion,
    });
    if (!played.ok) throw new Error(played.error.message);
    const pending = played.state;
    expect(pending.pendingChoice).toMatchObject({
      source: `investment_firm.credit_gain:${pending.stateVersion}`,
      resolutionKind: "corp_credit_gain_allocation",
    });
    expect([pending.corp.credits, pending.runner.credits]).toEqual([
      before.corp.credits - price,
      before.runner.credits,
    ]);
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
    ]).toEqual([before.corp.credits - price + income, before.runner.credits]);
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
    const state = incomePosition();
    state.corp.clicks = 1;
    const before = structuredClone(state);
    const offer = getLegalActions(state, "corp").find(
      (a) => a.type === "play_operation",
    )!;
    const input = inputFor(state);
    const decision = chooseAiAction(input);
    if (!decision.actionId) throw new Error(decision.reasonCode);
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(chosen.type).toBe("play_operation");
    expect(state.cardInstances[chosen.source]!.definitionId).toBe(OPERATION);
    expect(chosen.actionId).toBe(offer.actionId);
    expect(chosen.payload?.gainCreditsAmount).toBe(income);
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
      before.corp.credits - price + income,
      before.runner.credits,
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
