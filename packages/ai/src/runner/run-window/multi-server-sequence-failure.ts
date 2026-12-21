import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { EngineWindowResolution } from "../../plans/plan-scheduler";

const sequenceFailure = "multi_server_success_sequence_failed";

/** The Engine, not a strategic plan, terminates a sequence that cannot start its next run. */
export function failedMultiServerSequenceWindow(
  input: AiDecisionInput,
): EngineWindowResolution | undefined {
  const view = input.playerView;
  const [action] = input.legalActions;
  const payload = action?.payload;
  const definitionId = payload?.sourceDefinitionId;
  if (
    input.side !== "runner" ||
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.run ||
    view.pendingChoice ||
    input.legalActions.length !== 1 ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "trigger_ability" ||
    action.source !== "game_rule" ||
    action.costs.length !== 0 ||
    (action.choiceRequirements?.length ?? 0) !== 0 ||
    (action.targetRequirements?.length ?? 0) !== 0 ||
    payload?.runnerAbility !== sequenceFailure ||
    (payload.abilityId !== undefined &&
      payload.abilityId !== sequenceFailure) ||
    payload.actionDebtAdded !== 1 ||
    typeof definitionId !== "number" ||
    !Number.isSafeInteger(definitionId) ||
    definitionId <= 0
  )
    return undefined;
  return {
    actionId: action.actionId,
    reasonCode: "runner_mandatory_multi_server_sequence_failure",
    origin: {
      rootPlanInstanceId: "rules",
      leafPlanInstanceId: "rules.window_resolution",
      side: "runner",
      windowKind: "automatic_resolution",
      windowId: `${view.timingPoint}:${view.stateVersion}`,
      stateVersion: view.stateVersion,
      timingPoint: view.timingPoint,
    },
  };
}
