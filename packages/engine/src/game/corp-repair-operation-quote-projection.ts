import { actionClickCost, actionCreditCost } from "../mechanics/action-cost";
import { CORP_MAINTENANCE_PAIR_STRAIN_REPAIR } from "./play/corp-maintenance-pair-strain-repair";
import { corpOperationOrigin } from "../mechanics/corp-operation-origin";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { cloneGameStateForAction } from "./apply-action-state";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { onPlayAbilityBindingForDefinition } from "../ability-engine/card-capability-binding";
import { onPlayCardImplementationClickCost } from "../ability-engine/card-implementation-runtime-shared";
import { quoteMaintenanceRepairTargets } from "../mechanics/maintenance-repair";
import { fixedPlayCostCredits } from "./payment/play-cost";
import {
  maintenanceRepairOperationEffects,
  maintenanceRepairOperationTargetIds,
} from "./play/corp-maintenance-repair";

/** Exact canonical operation shared by its restored-function quotes. */
export function currentCorpRepairOperationBinding(
  state: GameState,
  action: LegalAction,
) {
  const source = state.cardInstances[action.source];
  const targetId = action.payload?.targetCardId;
  const target =
    typeof targetId === "string" ? state.cardInstances[targetId] : undefined;
  if (
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    action.payload?.cardImplementationEffectKind !==
      "repair_maintained_cards" ||
    !source ||
    !target ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run ||
    state.pendingChoice ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload.cardId !== source.instanceId
  )
    throw Error("corp_repair_operation_action_binding_invalid");
  const definition = CARD_DEFINITIONS_BY_ID[source.definitionId]!;
  const binding = onPlayAbilityBindingForDefinition(definition);
  const ability = binding?.ability;
  const sequence = maintenanceRepairOperationEffects(definition);
  const effect = sequence?.repair;
  const selection =
    effect?.kind === "repair_maintained_cards"
      ? quoteMaintenanceRepairTargets(
          state,
          "corp",
          source.instanceId,
          effect,
          maintenanceRepairOperationTargetIds(action),
        )
      : undefined;
  const cost = {
    clicks: actionClickCost(action),
    credits: actionCreditCost(action),
  };
  if (
    definition.type !== "operation" ||
    !corpOperationOrigin(state,source.instanceId) ||
    !binding ||
    !ability ||
    ability.costs !== "printed" ||
    ability.condition ||
    effect?.kind !== "repair_maintained_cards" ||
    !selection ||
    action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
    action.abilityRef?.sourceAbilityId !== binding.sourceAbilityId ||
    action.payload.cardImplementationAbilityId !== binding.sourceAbilityId ||
    action.payload.cardImplementationAbilityKey !== binding.capabilityKey ||
    action.payload.cardImplementationCapabilityBindingKind !== binding.kind ||
    action.payload.maintenanceRepairCredits !== selection.creditCost ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => k !== "clicks" && k !== "credits"),
    ) ||
    cost.clicks !== onPlayCardImplementationClickCost(ability) ||
    cost.credits !== fixedPlayCostCredits(definition) + selection.creditCost
  )
    throw Error("corp_repair_operation_capability_binding_invalid");
  return { source, target, cost, selection, draw: sequence?.draw, optionalIceRepairAfterTwo: effect.optionalIceRepairAfterTwo, sourceAbilityId: binding.sourceAbilityId };
}

type CurrentActionExecutor = (
  state: GameState,
  action: LegalAction,
  submission: PlayerAction,
) => void;
let executeCurrentAction: CurrentActionExecutor | undefined;

/** Bound by the ordinary apply-action owner, including its test reset. */
export function configureCorpRepairOperationQuoteExecutor(
  execute: CurrentActionExecutor | undefined,
): void {
  executeCurrentAction = execute;
}

/** Execute an already bound deterministic repair operation on an isolated clone.
 * The quote validates its single canonical repair capability before calling.
 * Real payment, effect and source disposition share the live execution owner;
 * action enumeration and event emission are not recursively invoked. */
export function projectCurrentCorpRepairOperationForQuote(
  state: GameState,
  action: LegalAction,
): GameState {
  if (
    !executeCurrentAction ||
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    !["repair_maintained_cards", "repair_ice_counters"].includes(
      String(action.payload?.cardImplementationEffectKind),
    ) ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    throw Error("corp_repair_operation_projection_unbound");
  const projected = cloneGameStateForAction(state);
  executeCurrentAction(projected, structuredClone(action), {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  return projected;
}

/** A quote ends at the deliberate choice; it never assumes the extra repair. */
export function expectedCorpRepairProjectionChoice(
  projected: GameState,
  binding: ReturnType<typeof currentCorpRepairOperationBinding> | undefined,
): boolean {
  const choice = projected.pendingChoice;
  if (!choice) return true;
  if (binding?.draw) return choice.maintenancePairStrainRepair === undefined;
  const receipt = choice.maintenancePairStrainRepair;
  return binding?.optionalIceRepairAfterTwo === true &&
    binding.selection.targets.length === 2 &&
    choice.source === CORP_MAINTENANCE_PAIR_STRAIN_REPAIR &&
    choice.side === "corp" && choice.visibility === "private_to_side" &&
    choice.sourceCardInstanceId === binding.source.instanceId &&
    choice.stateVersion === projected.stateVersion + 1 &&
    receipt?.sourceAbilityId === binding.sourceAbilityId &&
    receipt.restoredIds.length === 2 &&
    receipt.restoredIds.every((id, i) => binding.selection.targets[i]?.cardInstanceId === id);
}
