import type { AiDecisionInput } from "@netgrid/shared";
import { immediatePunishOrder } from "../corp/punish/punish-selected-route";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import type { EngineWindowResolution } from "../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { corpInstalledHardwareTrashOperationProfile } from "./corp-canonical-card-facts";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";

/** Translate the campaign's ordered public slots to the current Engine
 * options. The executor has no authority to replace any of the targets. */
export function resolveCorpHardwareTrashWindow(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  const { pendingChoice: choice, stateVersion, timingPoint } = input.playerView;
  if (
    input.side !== "corp" ||
    choice?.source !== "card_implementation.runner_installed_multi_trash" ||
    !corpInstalledHardwareTrashOperationProfile(choice.sourceCardDefinitionId)
  )
    return;

  const order = immediatePunishOrder(previous, stateVersion);
  const hardware = order?.head.hardware;
  const action = exactCurrentChoiceAction(input, choice);
  const offered = new Map(
    choice.options.flatMap((option) =>
      option.selectable !== false &&
      typeof option.value === "string" &&
      option.id === `target_${option.value}`
        ? [[option.value, option.id] as const]
        : [],
    ),
  );
  if (
    !action ||
    !order ||
    order.head.kind !== "hardware_trash" ||
    order.head.sourceCardInstanceId !== choice.sourceCardInstanceId ||
    order.head.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "public" ||
    choice.selectionOrdering !== "ordered" ||
    !hardware?.selected ||
    hardware.count < 1 ||
    choice.minSelections !== hardware.count ||
    choice.maxSelections !== hardware.count ||
    hardware.eligible.length !== offered.size ||
    offered.size !== choice.options.length ||
    !hardware.eligible.every((id) => offered.has(id)) ||
    hardware.selected.length !== hardware.count ||
    new Set(hardware.selected).size !== hardware.count ||
    !hardware.selected.every((id) => offered.has(id))
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion,
      timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "continuation",
      ...(action && { unresolvedActionIds: [action.actionId] }),
      removalCondition:
        "Bind the immediate hardware choice to the paid Punish order, exact public options and ordered targets.",
    });
  }
  return {
    actionId: action.actionId,
    reasonCode: "corp_punish_hardware_trash_continuation",
    boundChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: hardware.selected.map((id) => offered.get(id)!),
    },
    origin: {
      side: "corp",
      rootPlanInstanceId: order.root.instanceId,
      leafPlanInstanceId: order.leaf.instanceId,
      windowKind: "mandatory_choice",
      windowId: choice.choiceId,
      stateVersion,
      timingPoint,
    },
  };
}
