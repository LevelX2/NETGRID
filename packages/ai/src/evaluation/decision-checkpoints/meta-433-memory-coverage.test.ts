import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import storedCheckpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-433-g1-d208.json";
import storedBoundChoice from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-433-g1-d209.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { visibleBreakerRoles } from "../../runtime/runner-visible-breaker-coverage";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { currentStoredAiInputs } from "./stored-ai-input.test-support";

const checkpoint = currentStoredAiInputs(storedCheckpoint);
const boundChoice = currentStoredAiInputs(storedBoundChoice);

function fixture(capture: unknown) {
  const { input, runtime } = structuredClone(capture) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}

it("SP-366 distinguishes canonical Wall and Code-Gate functions before binding the MU sacrifice", () => {
  const input = fixture(checkpoint);
  const rig = input.playerView.own.rig!;
  expect(visibleBreakerRoles(rig.find((x) => x.definitionId === 153)!)).toEqual(
    ["decoder"],
  );
  const breaker = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 137,
  )!;
  const sacrifice = rig.find((c) => c.definitionId === 158)!;
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    input,
    chooseAiAction(input),
    {
      root: "runner.rig_and_coverage",
      target: { kind: "capability", id: "breaker_sentry" },
    },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(plan.route).toMatchObject({ capabilityId: "install_breaker_sentry" });
  expect(action).toMatchObject({
    type: "install_card",
    source: breaker.instanceId,
    costs: [{ clicks: 1, credits: 2 }],
    payload: {
      cardId: breaker.instanceId,
      runnerProgramTrashBeforeInstall: true,
    },
  });
  expect(
    residentPlanPortfolioSnapshot(input)?.selectedActionOrigin,
  ).toMatchObject({
    rootPlanInstanceId: root.instanceId,
    executorInstanceId: executor.instanceId,
    sourceCardInstanceId: breaker.instanceId,
    selectedActionId: action.actionId,
    selectedAtStateVersion: input.playerView.stateVersion,
    requiredMemoryToFree: 1,
    selectedCards: [
      {
        cardInstanceId: sacrifice.instanceId,
        memoryCost: 1,
      },
    ],
  });
});

it("does not reopen an already bound historical memory choice", () => {
  const input = fixture(boundChoice);
  const choice = input.playerView.pendingChoice!;
  const origin = residentPlanPortfolioSnapshot(input)!.selectedActionOrigin!;
  const decoder = input.playerView.own.rig!.find(
    (c) => c.definitionId === 153,
  )!;
  expect(origin).toMatchObject({
    immediateChoicePolicy: "resolve_runner_program_trash_before_install",
    selectedCards: [{ cardInstanceId: decoder.instanceId, memoryCost: 1 }],
  });
  expect(choice.continuation).toMatchObject({
    family: "runner_program_trash_before_install",
    sourceCardDefinitionId: 137,
    originActionId: origin.selectedActionId,
  });
  const option = choice.options.find((o) => o.value === decoder.instanceId)!;
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({
    type: "resolve_choice",
    source: "game_rule",
    costs: [],
    expiresAtStateVersion: input.playerView.stateVersion,
    choiceRequirements: [
      {
        choiceId: choice.choiceId,
        optionIds: expect.arrayContaining([option.id]),
      },
    ],
  });
  expect(decision).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    },
  });
  expect(decision.decisionDebug!.planFirstDecision).toMatchObject({
    rootPlanInstanceId: origin.rootPlanInstanceId,
    leafExecutorInstanceId: origin.executorInstanceId,
    selectedStep: {
      planInstanceId: origin.executorInstanceId,
      stepId: choice.choiceId,
    },
    executionOrigin: {
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
    },
  });
});
