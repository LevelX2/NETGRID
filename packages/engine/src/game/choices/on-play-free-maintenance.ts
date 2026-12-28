import { reportFreeMaintenance } from "../../mechanics/chronicle-flow-cursor";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import {
  ON_PLAY_FREE_MAINTENANCE_CHOICE,
  runnerOnPlayBinding,
} from "../../ability-engine/runner-onplay-continuation-state";
import {
  endInstalledMaintenance,
  maintenanceRepairSelections,
} from "../../mechanics/maintenance-repair";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { selectedChoiceIds } from "./choice-validation";

function currentFreeMaintenance(state: GameState) {
  const { pending, ability } = runnerOnPlayBinding(state);
  if (
    pending.stage !== "free_maintenance_choice" ||
    pending.nextEffectIndex !== ability.effects.length - 1 ||
    ability.effects[pending.nextEffectIndex]?.kind !== "optional_free_maintenance"
  )
    throw Error("on_play_free_maintenance_effect_invalid");
  // The target quote shares the normal engine primitive, but the normal
  // maintenance action itself is neither offered nor completed.
  const { pendingChoice: _choice, ...unblocked } = state;
  const eligible = maintenanceRepairSelections(unblocked, "runner", pending.sourceCardId, {
    kind: "repair_maintained_cards",
    minTargets: 1,
    maxTargets: 1,
    excludeSource: true,
    payment: { kind: "fixed_per_target", credits: 0, modifiers: "ignore" },
    visibility: "public",
  }).map((selection) => selection.targets[0]!);
  return { pending, eligible };
}

export function openFreeMaintenanceChoice(state: GameState, action: LegalAction): boolean {
  const { pending, eligible } = currentFreeMaintenance(state);
  if (!eligible.length) return false;
  state.pendingChoice = {
    choiceId: `on_play_free_maintenance_${pending.sourceCardId}_${state.stateVersion + 1}`,
    source: ON_PLAY_FREE_MAINTENANCE_CHOICE,
    sourceCardInstanceId: pending.sourceCardId,
    sourceCardDefinitionId: pending.sourceDefinitionId,
    presentationKey: "on_play_free_maintenance",
    side: "runner",
    kind: "select_cards",
    prompt: "Eigene überlastete Karte kostenlos warten?",
    minSelections: 1,
    maxSelections: 1,
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
    options: [
      ...eligible.map(({ cardInstanceId, definitionId }) => ({
        id: cardInstanceId,
        metadata: { targetCardInstanceId: cardInstanceId, targetDefinitionId: definitionId },
        value: cardInstanceId,
        label: CARD_DEFINITIONS_BY_ID[definitionId]!.title,
      })),
      { id: "decline", label: "Verzichten", value: "decline" },
    ],
  };
  reportFreeMaintenance(state, action, pending.freeMaintenanceChronicle, pending.sourceDefinitionId, "offered");
  action.payload = {
    ...action.payload,
    freeMaintenanceOpened: true,
    freeMaintenanceSourceDefinitionId: pending.sourceDefinitionId,
  };
  return true;
}

export function assertFreeMaintenanceChoice(state: GameState): void {
  const { pending, eligible } = currentFreeMaintenance(state);
  const choice = state.pendingChoice;
  if (
    !eligible.length ||
    choice?.source !== ON_PLAY_FREE_MAINTENANCE_CHOICE ||
    choice.sourceCardInstanceId !== pending.sourceCardId ||
    choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
    choice.side !== "runner" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.options.length !== eligible.length + 1 ||
    choice.options.slice(0, -1).some(
      (option, i) =>
        option.id !== eligible[i]!.cardInstanceId ||
        option.metadata?.targetCardInstanceId !== eligible[i]!.cardInstanceId ||
        option.metadata.targetDefinitionId !== eligible[i]!.definitionId ||
        option.value !== eligible[i]!.cardInstanceId,
    ) ||
    choice.options.at(-1)?.id !== "decline"
  )
    throw Error("on_play_free_maintenance_choice_invalid");
}

export function resolveFreeMaintenanceChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  assertFreeMaintenanceChoice(state);
  const { pending } = runnerOnPlayBinding(state);
  const choice = state.pendingChoice!;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    action.side !== "runner" ||
    player.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    selected.length !== 1 ||
    !choice.options.some((option) => option.id === selected[0] && option.selectable !== false)
  )
    throw Error("on_play_free_maintenance_selection_invalid");
  const targetId = selected[0]!;
  if (targetId !== "decline") endInstalledMaintenance(state, "runner", targetId);
  delete state.pendingChoice;
  delete state.pendingRunnerOnPlay;
  reportFreeMaintenance(state, action, pending.freeMaintenanceChronicle, pending.sourceDefinitionId, targetId === "decline" ? "declined" : "repaired");
  const target = targetId === "decline" ? undefined : state.cardInstances[targetId];
  action.payload = {
    ...action.payload,
    freeMaintenanceSourceDefinitionId: pending.sourceDefinitionId,
    freeMaintenanceResolved: targetId !== "decline",
    ...(target?.faceup ? { freeMaintenanceTargetDefinitionId: target.definitionId } : {}),
  };
}
