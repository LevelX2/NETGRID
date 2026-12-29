import { afterEach, expect, it } from "vitest";
import { cardSpec as coverYourTracks } from "../../../packages/cards/src/specs/maintenance-window/mw_r27_cover-your-tracks.card-spec";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { currentRunnerTagReduction } from "../../../packages/ai/src/actions/tag-effect-semantics";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { hashState } from "../../../packages/engine/src/index";
import { runnerStart, runnerDeck, apply, offer } from "./fixture";

const eventCost = coverYourTracks.engine.characteristics.playCost.credits;
afterEach(resetResidentPlanPortfolioMemory);
function nativeInput(state: ReturnType<typeof runnerStart>) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
function input(tags = 3) {
  const state = runnerStart(tags, 5);
  return { state, value: nativeInput(state) };
}
function candidates(value: ReturnType<typeof input>["value"]) {
  return buildActionSemanticCandidates({
    legalActions: value.legalActions,
    observerSide: "runner",
    stateVersion: value.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      value.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
it("projects each actual selected removal amount, including a known zero", () => {
  const { value } = input();
  const options = candidates(value).filter((c) => c.sourceDefinitionId === 643);
  const byAmount = new Map(
    options.map((c) => [currentRunnerTagReduction(c, 3), c]),
  );
  expect([...byAmount.keys()].sort()).toEqual([0, 1, 2]);
  for (const [amount, candidate] of byAmount) {
    const offeredAmount = value.legalActions.find(
      (action) => action.actionId === candidate.actionId,
    )?.payload?.cardImplementationTagAmount;
    expect({ amount, profile: candidate.tagEffectProfile }).toMatchObject({
      amount: offeredAmount,
      profile: {
        mode: "up_to_amount",
        amount: offeredAmount,
        currentTagReduction: offeredAmount,
        source: "legal_action_payload",
      },
    });
    expect(candidate.semanticActionType).toBe("tag.remove");
    expect(candidate.costProfile).toMatchObject({
      creditCost: eventCost,
      clickCost: 1,
    });
  }
});
it("uses exact current tag relief within the existing native recovery sequence", () => {
  let { state } = input();
  let used = false;
  for (let step = 0; step < 4; step++) {
    const value = nativeInput(state);
    const before = hashState(state);
    const decision = chooseRunnerAction(value);
    expect(hashState(state)).toBe(before);
    const selected = value.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(selected).toBeDefined();
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedStep).toBeDefined();
    expect(debug.route).toMatchObject({
      actionId: selected.actionId,
      stateVersion: state.stateVersion,
    });
    expect(debug.selectedStep?.planInstanceId).toBe(
      debug.leafExecutorInstanceId,
    );
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const after = apply(state, selected, decision.selectedChoices);
    if (state.cardInstances[selected.source]?.definitionId === 643) {
      const amount = Math.min(2, state.runner.tags);
      expect(selected.payload?.cardImplementationTagAmount).toBe(amount);
      expect(debug.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
      expect(after.runner.tags).toBe(state.runner.tags - amount);
      expect(after.runner.credits).toBe(state.runner.credits - eventCost);
      used = true;
      break;
    }
    state = after;
  }
  expect(used).toBe(true);
});

it("chooses the genuine two-tag offer with one remaining click and one credit", () => {
  let state = runnerStart(5, 7);
  for (let step = 0; step < 3; step++)
    state = apply(state, offer(state, "runner", "remove_tag"));
  expect(state.runner).toMatchObject({ tags: 2, credits: 1, clicks: 1 });
  const value = nativeInput(state);
  const decision = chooseRunnerAction(value);
  const selected = value.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(state.cardInstances[selected.source]?.definitionId).toBe(643);
  expect(selected.payload?.cardImplementationTagAmount).toBe(2);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.defense_and_recovery");
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: state.stateVersion,
  });
  expect(decision.fallbackUsed).toBe(false);
  const after = apply(state, selected, decision.selectedChoices);
  expect(after.runner).toMatchObject({
    tags: 0,
    credits: state.runner.credits - eventCost,
    clicks: 0,
  });
});
it("keeps zero-tag play explicit without pretending a positive cleanup or losing action coverage", () => {
  const { value } = input(0);
  const options = candidates(value).filter((c) => c.sourceDefinitionId === 643);
  expect(options.length).toBeGreaterThan(0);
  expect(options.every((c) => currentRunnerTagReduction(c, 0) === 0)).toBe(
    true,
  );
  const decision = chooseRunnerAction(value);
  expect(value.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  expect(decision.fallbackUsed).toBe(false);
});
it("preserves canonical pay-two ICE hints and the selected amount in the side-safe actor DTO", () => {
  expect(AI_HINTS_BY_CARD.get(642)?.effects).toEqual(
    expect.arrayContaining([expect.objectContaining({ kind: "etr" })]),
  );
  const { value } = input();
  const dto = buildAiDecisionInputDto(value);
  const serialized = JSON.stringify(dto);
  expect(serialized).toContain('"cardImplementationTagAmount":0');
  expect(serialized).toContain('"cardImplementationTagAmount":2');
});
