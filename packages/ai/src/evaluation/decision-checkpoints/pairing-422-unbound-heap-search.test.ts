import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerCandidateIsOneShotSearch } from "../../runtime/runner-development-action-facts";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

const checkpointJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-unbound-heap-search-d296.json",
    import.meta.url,
  ),
);

function capture() {
  return structuredClone(checkpointJson);
}
function candidates() {
  const { input } = capture();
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
it("classifies an unbound canonical heap search without inventing a recovery target", () => {
  const { input, runtime } = capture();
  expect(input.playerView.stateVersion).toBe(295);
  expect(
    input.playerView.own.rig!.filter(
      (card) => card.definitionId === 35,
    ),
  ).toHaveLength(2);
  const recovery = input.legalActions.find(
    (action) =>
      action.payload?.cardImplementationEffectKind === "search_trash_to_grip",
  )!;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  // The current information-route quote requires H4. Defense first prepares
  // that exact need; it still must not invent a target for the heap search.
  expect(input.playerView.own.gripOrHq).toHaveLength(3);
  expect(decision.actionId).toBe(currentOffer(input, "draw_card").actionId);
  expect(
    input.legalActions.some((action) => action.actionId === decision.actionId),
  ).toBe(true);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.dispositions).toContainEqual(expect.objectContaining({
    actionId: recovery.actionId,
    ownerModuleId: "runner.develop_board_and_hand",
    disposition: "explicitly_nonproductive",
    evidenceCode: "runner_one_shot_search_has_no_bound_target_plan",
  }));
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(portfolio.executorInstanceId).toBe(portfolio.rootForegroundInstanceId);
  expect(
    portfolio.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    )?.moduleId,
  ).toBe("runner.defense_and_recovery");
  expect(debug.selectedStep?.stepId).toBe(
    `${portfolio.executorInstanceId}:build_hand_buffer`,
  );
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: portfolio.executorInstanceId,
  });
});
it("recognizes the current canonical search effect without auxiliary search hints", () => {
  const candidate = candidates().find(
    (entry) => entry.effectKind === "search_trash_to_grip",
  )!;
  expect(candidate.effectTargets).toHaveLength(2);
  expect(new Set(candidate.effectTargets)).toEqual(new Set(["search_trash_to_grip", "program"]));
  expect(runnerCandidateIsOneShotSearch(candidate)).toBe(true);
  expect(
    runnerCandidateIsOneShotSearch({
      ...candidate,
      effectKind: "search_stack_to_grip",
    }),
  ).toBe(true);
  const { sourceDefinitionId: _sourceDefinitionId, ...withoutSourceHints } =
    candidate;
  expect(
    runnerCandidateIsOneShotSearch({
      ...withoutSourceHints,
      effectKind: "gain_credits",
      effectTargets: [],
    }),
  ).toBe(false);
  expect(
    runnerCandidateIsOneShotSearch({
      ...candidate,
      actionType: "activated_card_ability",
    }),
  ).toBe(false);
  expect(
    runnerCandidateIsOneShotSearch({
      ...candidate,
      sourceKind: "basic_action",
    }),
  ).toBe(false);
});
