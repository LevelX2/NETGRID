import type {
  ActivatedCardAbilityImplementation,
  RepairMaintainedCardsEffectImplementation,
} from "./definition-types";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  quoteMaintenanceRepairTargets,
  type MaintenanceRepairSelection,
} from "../mechanics/maintenance-repair";

export function maintenanceRepairEffect(
  ability: ActivatedCardAbilityImplementation,
): RepairMaintainedCardsEffectImplementation | undefined {
  const effect = ability.effects.find(
    (e) => e.kind === "repair_maintained_cards",
  );
  if (!effect) return;
  if (
    ability.effects.length !== 1 ||
    ability.limit ||
    !["runner_main", "corp_main"].includes(ability.timing)
  )
    throw Error("maintenance_repair_activation_contract_invalid");
  return effect;
}
export function maintenanceRepairPayload(
  selection: MaintenanceRepairSelection,
) {
  return {
    maintenanceRepairTargetId: selection.targets[0]!.cardInstanceId,
    maintenanceRepairTargetDefinitionId: selection.targets[0]!.definitionId,
    ...(selection.targets[1]
      ? {
          maintenanceRepairSecondTargetId: selection.targets[1].cardInstanceId,
          maintenanceRepairSecondTargetDefinitionId:
            selection.targets[1].definitionId,
        }
      : {}),
    maintenanceRepairCredits: selection.creditCost,
    cardImplementationEffectKind: "repair_maintained_cards",
  };
}
export function maintenanceRepairAbilityWithPayment(
  ability: ActivatedCardAbilityImplementation,
  selection: MaintenanceRepairSelection,
): ActivatedCardAbilityImplementation {
  return {
    ...ability,
    costs: [...ability.costs, { kind: "credit", amount: selection.creditCost }],
  };
}
export function maintenanceRepairSelectionForAction(
  state: GameState,
  ability: ActivatedCardAbilityImplementation,
  action: LegalAction,
) {
  const effect = maintenanceRepairEffect(ability);
  if (!effect) return;
  const first = action.payload?.maintenanceRepairTargetId,
    second = action.payload?.maintenanceRepairSecondTargetId;
  if (
    typeof first !== "string" ||
    (second !== undefined && typeof second !== "string")
  )
    throw Error("maintenance_repair_targets_missing");
  const selection = quoteMaintenanceRepairTargets(
    state,
    action.side,
    action.source,
    effect,
    [first, ...(typeof second === "string" ? [second] : [])],
  );
  if (
    !selection ||
    selection.creditCost !== action.payload?.maintenanceRepairCredits ||
    selection.targets[0]?.definitionId !==
      action.payload?.maintenanceRepairTargetDefinitionId ||
    selection.targets[1]?.definitionId !==
      action.payload?.maintenanceRepairSecondTargetDefinitionId
  )
    throw Error("maintenance_repair_action_changed");
  return selection;
}
