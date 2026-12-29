import { publicCardReferences } from "../view/public-card-references";
import { corpOperationOriginPayload } from "../../mechanics/corp-operation-origin";
import { actionAmountParameterKey } from "@netgrid/shared";
import type {
  AbilityPayloadDiscriminatorField,
  ActionType,
  EncounterActionTargets,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  abilityPayloadDiscriminatorEntries,
  publicAbilityMetadata,
} from "../../mechanics/public-payload-schema";

export type LegalActionMetadata = EncounterActionTargets &
  Partial<
    Pick<
      LegalAction,
      | "abilityRef"
      | "effectRef"
      | "choiceRequirements"
      | "targetRequirements"
      | "executionParameters"
    >
  >;

// Only current execution discriminators that contribute to Action IDs belong
// here. The order is deterministic because replay and stale-action validation
// compare generated IDs inside the current build.
const ACTION_ID_ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS = [
  "v1917AssetAbility",
  "v1918UpgradeAbility",
  "v1919OperationAbility",
  "v1919RunnerProgramAbility",
  "v1919RunnerEventAbility",
  "v1920AssetAbility",
  "v1921AssetAbility",
  "v1921UpgradeAbility",
  "v1921RunnerProgramAbility",
  "v1921RunnerResourceAbility",
  "resourceAbility",
  "runnerAbility",
  "delayedInstallAbility",
  "obligationDebtAbility",
  "agendaAbility",
] as const satisfies readonly AbilityPayloadDiscriminatorField[];

// Fixed codes, ordered by the existing action-family ordering. Append new
// codes explicitly so future declarations cannot reassign an action family's identity.
const actionTypeCode = {
  set_hosted_credit_reservation: "B",
  enter_maintenance: "y",
  decline_maintenance: "z",
  repair_card: "A",
  access_card: "0",
  activated_card_ability: "1",
  advance_card: "2",
  break_subroutine: "3",
  change_card_control: "4",
  continue_run: "5",
  decline_rez: "6",
  decline_trash: "7",
  draw_card: "8",
  end_turn: "9",
  forgo_action: "a",
  gain_credit: "b",
  install_card: "c",
  jack_out: "d",
  mandatory_draw: "e",
  move_to_removed_from_game: "f",
  move_to_set_aside: "g",
  play_event: "h",
  play_operation: "i",
  pump_breaker: "j",
  purge_runner_virus_counters: "k",
  purge_virus_counters: "l",
  remove_tag: "m",
  resolve_choice: "n",
  return_from_set_aside: "o",
  rez_card: "p",
  rez_ice: "q",
  score_agenda: "r",
  start_run: "s",
  steal_agenda: "t",
  stop_restricted_action_sequence: "u",
  trash_accessed_card: "v",
  trash_resource: "w",
  trigger_ability: "x",
} as const satisfies Record<ActionType, string>;

export function buildLegalAction(
  state: GameState,
  side: Side,
  type: ActionType,
  label: string,
  source: LegalAction["source"],
  costs: LegalAction["costs"] = [],
  payload?: LegalAction["payload"],
  metadata: LegalActionMetadata = {},
): LegalAction {
  const visibility =
    type === "set_hosted_credit_reservation" ||
    type === "enter_maintenance" ||
    type === "decline_maintenance" ||
    type === "repair_card" ||
    type.startsWith("rez") ||
    type === "score_agenda" ||
    type === "trash_resource" ||
    payload?.corpAbility ||
    payload?.v1917AssetAbility ||
    payload?.cardImplementationAbility ||
    payload?.resourceAbility ||
    payload?.runnerAbility ||
    payload?.delayedInstallAbility ||
    payload?.obligationDebtAbility ||
    (side === "runner" && type === "install_card")
      ? "public"
      : "private_to_actor";
  if (type === "play_operation" && side === "corp")
    payload = { ...payload, ...corpOperationOriginPayload(state,source) };
  const payloadFields: Pick<LegalAction, "payload"> | Record<string, never> =
    payload
      ? { payload: stableLegalActionPayload(type, payload) }
      : {};
  const amountKey = actionAmountParameterKey(type, payload);
  const executionParameters = { ...metadata.executionParameters };
  if (amountKey) {
    const amount = payload?.[amountKey];
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      (amountKey in executionParameters &&
        executionParameters[amountKey] !== amount)
    )
      throw Object.assign(new Error("Invalid action amount selector"), {
        code: "invalid_action_amount",
        owner: "buildLegalAction",
        type,
        amountKey,
      });
    executionParameters[amountKey] = amount;
  }
  return {
    actionId: makeActionId(type, side, payload, source, metadata, state),
    side,
    type,
    label,
    source,
    timingPoint: state.timingPoint,
    costs,
    targetRequirements: metadata.targetRequirements ?? [],
    visibility,
    expiresAtStateVersion: state.stateVersion,
    ...(metadata.encounterSubroutineIds
      ? { encounterSubroutineIds: metadata.encounterSubroutineIds }
      : {}),
    ...(metadata.encounterRemainingSubroutineIds
      ? {
          encounterRemainingSubroutineIds:
            metadata.encounterRemainingSubroutineIds,
        }
      : {}),
    ...(metadata.subroutineIndexes
      ? { subroutineIndexes: metadata.subroutineIndexes }
      : {}),
    ...(metadata.payOrEndRunSubroutineIndexes
      ? { payOrEndRunSubroutineIndexes: metadata.payOrEndRunSubroutineIndexes }
      : {}),
    ...(metadata.payOrTrashProgramSubroutineIndexes
      ? {
          payOrTrashProgramSubroutineIndexes:
            metadata.payOrTrashProgramSubroutineIndexes,
        }
      : {}),
    ...(metadata.choiceRequirements
      ? { choiceRequirements: metadata.choiceRequirements }
      : {}),
    ...(metadata.abilityRef ? { abilityRef: metadata.abilityRef } : {}),
    ...(metadata.effectRef ? { effectRef: metadata.effectRef } : {}),
    ...(amountKey || metadata.executionParameters
      ? { executionParameters }
      : {}),
    ...payloadFields,
  };
}

export function stableLegalActionPayload(
  actionType: ActionType,
  payload: NonNullable<LegalAction["payload"]>,
): NonNullable<LegalAction["payload"]> {
  // The event projector owns public amounts, targets and visibility.
  // Only the three stable metadata fields are added to the offered payload.
  const { abilityFamily, abilityId, effectKind } = publicAbilityMetadata(
    actionType,
    payload,
  );
  if (!abilityFamily && !abilityId && !effectKind) return payload;
  return {
    ...payload,
    ...(abilityFamily ? { abilityFamily } : {}),
    ...(abilityId ? { abilityId } : {}),
    ...(effectKind ? { effectKind } : {}),
  };
}

export function makeActionId(
  type: ActionType,
  side: Side,
  payload: LegalAction["payload"] | undefined,
  source: LegalAction["source"],
  targets: EncounterActionTargets = {},
  state?: GameState,
): string {
  const parts = [
    `${side === "corp" ? "c" : "r"}${actionTypeCode[type]}`,
    source === "basic_action" || source === "game_rule" ? "" : source,
  ];
  if (payload?.preEncounterInstallSourceId)
    parts.push(
      "pre_encounter_install",
      String(payload.preEncounterInstallSourceId),
      String(payload.preEncounterInstallCapabilityId),
    );
  if (payload?.serverId) parts.push(String(payload.serverId));
  if (type === "install_card" && payload?.iceInstallIndex !== undefined)
    parts.push("position", String(payload.iceInstallIndex));
  if (type === "install_card" && payload?.replacedRootCardId)
    parts.push(String(payload.replacedRootCardId));
  if (payload?.cyberpunkBreachTrashSource !== undefined)
    parts.push("cyberpunk_access", String(payload.cyberpunkBreachTrashSource));
  if (
    type === "trash_accessed_card" &&
    payload?.hiddenResourceCurrentAccessTrash === true
  ) {
    const sourceId = payload.hiddenResourceSourceCardId;
    if (typeof sourceId !== "string" || !sourceId.trim())
      throw Object.assign(new Error("Missing access trash resource"), {
        code: "missing_access_trash_resource",
        owner: "makeActionId",
        type,
      });
    parts.push("hidden_resource_access", sourceId);
  }
  if (payload?.agendaTrashProgramId !== undefined)
    parts.push("agenda_trash_program", String(payload.agendaTrashProgramId));
  if (payload?.accessProtectionId)
    parts.push(String(payload.accessProtectionId));
  if (payload?.bonusRunSource)
    parts.push("bonus_run", String(payload.bonusRunSource));
  if (payload?.selectedServerId) parts.push(String(payload.selectedServerId));
  if (payload?.targetServerId) parts.push(String(payload.targetServerId));
  if (payload?.onPlayTrashCardId)
    parts.push("trash_cost", String(payload.onPlayTrashCardId));
  if (payload?.selectedCardId) parts.push(String(payload.selectedCardId));
  if (payload?.selectedSubtype) parts.push(String(payload.selectedSubtype));
  if (payload?.cardId) parts.push(String(payload.cardId));
  if (
    type === "activated_card_ability" &&
    payload?.cardImplementationEffectKind ===
      "expose_concealed_runner_resource" &&
    typeof payload.hiddenResourceSlotId === "string"
  )
    parts.push("concealed_resource", payload.hiddenResourceSlotId);

  if (payload?.normalAdvanceSelectedSourceIds !== undefined)
    parts.push(
      "advance_rewards",
      String(payload.normalAdvanceSelectedSourceIds) || "none",
    );
  if (payload?.counterType) parts.push(String(payload.counterType));
  if (payload?.hostOnCardId) parts.push(String(payload.hostOnCardId));
  if (payload?.targetCardId) parts.push(String(payload.targetCardId));
  if (payload?.traceSuccessTargetCardId)
    parts.push("trace_target", String(payload.traceSuccessTargetCardId));
  if (payload?.heapInstallActionId)
    parts.push("heap_install", String(payload.heapInstallActionId));
  if (payload?.iceRepairAmount !== undefined)
    parts.push("ice_repair", String(payload.iceRepairAmount));
  if (payload?.iceCounterSecondTargetId)
    parts.push("ice_counter_second", String(payload.iceCounterSecondTargetId));
  if (type === "play_operation" && payload?.maintenanceRepairSecondTargetId)
    parts.push(
      "maintenance_repair_second",
      String(payload.maintenanceRepairSecondTargetId),
    );
  if (payload?.maintenanceRepairTargetId)
    parts.push(
      "maintenance_repair",
      String(payload.maintenanceRepairTargetId),
      String(payload.maintenanceRepairSecondTargetId ?? "single"),
    );
  if (payload?.maintenanceReserveId)
    parts.push("reserve", String(payload.maintenanceReserveId));
  if (payload?.maintenancePaymentSourceIds !== undefined)
    parts.push(
      "maintenance_payment",
      String(payload.maintenancePaymentSourceIds),
      String(payload.maintenancePaymentSourceAmounts),
    );
  if (payload?.runnerProgramTrashBeforeInstall)
    parts.push("runner_program_trash_before_install");
  if (payload?.runnerInstallPaymentSourceIds !== undefined)
    parts.push(String(payload.runnerInstallPaymentSourceIds));
  if (payload?.runnerInstallPaymentSourceAmounts !== undefined)
    parts.push(String(payload.runnerInstallPaymentSourceAmounts));
  if (payload?.runnerInstallPaymentHostedCredits !== undefined)
    parts.push(String(payload.runnerInstallPaymentHostedCredits));
  if (payload?.breakerId) parts.push(String(payload.breakerId));
  // A look at a concealed ICE is offered before its identity is known.
  if (payload?.approachedIceInstallation)
    parts.push(String(payload.approachedIceInstallation));
  else if (payload?.iceId) parts.push(String(payload.iceId));
  if (payload?.subroutineIndex !== undefined)
    parts.push(String(payload.subroutineIndex));
  if (payload?.subroutineId !== undefined)
    parts.push(String(payload.subroutineId));
  if (targets.subroutineIndexes !== undefined)
    parts.push(targets.subroutineIndexes.join(","));
  if (payload?.sourceIceIndex !== undefined)
    parts.push(String(payload.sourceIceIndex));
  if (payload?.targetIceIndex !== undefined)
    parts.push(String(payload.targetIceIndex));
  if (payload?.pumpAmount !== undefined) parts.push(String(payload.pumpAmount));
  if (payload?.variableRezKind !== undefined)
    parts.push(String(payload.variableRezKind));
  if (payload?.variableRezAdditionalCost !== undefined)
    parts.push(String(payload.variableRezAdditionalCost));
  if (payload?.variableRezValue !== undefined)
    parts.push(String(payload.variableRezValue));
  if (typeof payload?.runnerIcebreakerCounterAmountBefore === "number")
    parts.push(
      "breaker_counter",
      String(payload.runnerIcebreakerCounterAmountBefore),
    );
  if (typeof payload?.singleVirusCounterTargetKey === "string")
    parts.push(
      "single_virus_counter",
      encodeURIComponent(payload.singleVirusCounterTargetKey),
      String(payload.singleVirusCounterTargetCount),
    );
  if (payload?.removeTagAmount !== undefined)
    parts.push(String(payload.removeTagAmount));
  if (payload?.cardImplementationAbility)
    parts.push(String(payload.cardImplementationAbility));
  if (
    payload?.cardImplementationCapabilityBindingKind ===
      "card_spec_capability_key" &&
    payload.cardImplementationAbilityId !== undefined
  )
    parts.push(String(payload.cardImplementationAbilityId));
  if (payload?.cardImplementationLifecycleAction)
    parts.push(String(payload.cardImplementationLifecycleAction));
  if (payload?.runnerEndTurnActionsForgone !== undefined)
    parts.push("begin_end_turn", String(payload.runnerEndTurnActionsForgone));
  if (payload?.actionEconomyAbility)
    parts.push(String(payload.actionEconomyAbility));
  if (payload?.iceInstallTotalCost !== undefined)
    parts.push(String(payload.iceInstallTotalCost));
  if (payload?.xValue !== undefined) parts.push(String(payload.xValue));
  if (payload?.hostedCreditTakeMode === "chosen_up_to_amount")
    parts.push(`take${payload.hostedCreditTakeAmount}`);
  if (payload?.iceInstallReductionSourceDefinitionIds)
    parts.push(String(payload.iceInstallReductionSourceDefinitionIds));
  if (payload?.accessTrashTotalCost !== undefined)
    parts.push(String(payload.accessTrashTotalCost));
  if (payload?.accessTrashCostSourceDefinitionIds)
    parts.push(String(payload.accessTrashCostSourceDefinitionIds));
  if (targets.encounterSubroutineIds !== undefined)
    parts.push(targets.encounterSubroutineIds.join(","));
  if (targets.payOrEndRunSubroutineIndexes !== undefined)
    parts.push(targets.payOrEndRunSubroutineIndexes.join(","));
  if (payload?.payOrEndRunSubroutinePayment !== undefined)
    parts.push(String(payload.payOrEndRunSubroutinePayment));
  if (payload?.decision) parts.push(String(payload.decision));
  if (payload?.virusHandMode) parts.push(String(payload.virusHandMode));
  for (const entry of abilityPayloadDiscriminatorEntries(
    payload,
    ACTION_ID_ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS,
  )) {
    parts.push(entry.abilityId);
  }
  if (payload?.stealCost !== undefined) parts.push(String(payload.stealCost));
  if (payload?.stealCostSourceDefinitionIds)
    parts.push(String(payload.stealCostSourceDefinitionIds));
  if (payload?.stealCostPersistedForCurrentAccess !== undefined)
    parts.push(String(payload.stealCostPersistedForCurrentAccess));
  if (payload?.discountedRezSourceCardId)
    parts.push(String(payload.discountedRezSourceCardId));
  if (payload?.iceRezDerezSourceCardId)
    parts.push(
      "derez_discount",
      String(payload.iceRezDerezSourceCardId),
      String(payload.iceRezDerezDonorIceId),
    );
  if (payload?.targetCardId) parts.push(String(payload.targetCardId));
  if (payload?.secondTargetCardId)
    parts.push(String(payload.secondTargetCardId));
  if (payload?.hardwareTrashByCounterTrashCount)
    parts.push(String(payload.hardwareTrashByCounterTrashCount));
  if (payload?.drawTaxDecision) parts.push(String(payload.drawTaxDecision));
  if (payload?.approachIceExposeDecision)
    parts.push(String(payload.approachIceExposeDecision));
  if (payload?.approachIceExposeViewDecision)
    parts.push(String(payload.approachIceExposeViewDecision));
  if (payload?.approachIceExposeJackOut)
    parts.push(String(payload.approachIceExposeJackOut));
  const run = state?.run;
  // Bind the unique current target before serializing the action key.
  if (
    side === "runner" &&
    (run?.accessedCardId || run?.approachIceExposeViewingIceId)
  ) {
    for (let i = 1; i < parts.length; i++) {
      if (parts[i] === run.accessedCardId) parts[i] = "current-access";
      else if (parts[i] === run.approachIceExposeViewingIceId)
        parts[i] = "approached-ice";
    }
  }
  if (state) {
    let references: Map<string, string> | undefined;
    for (let i = 1; i < parts.length; i++) {
      const part = parts[i]!;
      const card = state.cardInstances[part];
      if (!card || card.owner === side) continue;
      if (card.owner === "corp" && card.publicInstallation) {
        parts[i] = card.publicInstallation;
        continue;
      }
      references ??= publicCardReferences(state, side);
      const ref = references.get(part);
      if (ref) parts[i] = ref;
    }
  }
  return parts.filter(Boolean).join(".");
}

/** State-free identity check for the ordinary own-grip Runner install offered
 * again by the cost-support window. This checks identity, not legality. */
export function runnerDirectInstallActionIdMatches(
  action: LegalAction,
): boolean {
  const payload = action.payload;
  return (
    action.side === "runner" &&
    action.type === "install_card" &&
    action.timingPoint === "runner_action.main" &&
    typeof action.source === "string" &&
    action.source !== "basic_action" &&
    action.source !== "game_rule" &&
    payload?.cardId === action.source &&
    payload.effectKind === "install_card" &&
    payload.runnerCostPenaltySupportContinuation === true &&
    Object.keys(payload).every(
      (key) =>
        key === "cardId" ||
        key === "effectKind" ||
        key === "runnerCostPenaltySupportContinuation" ||
        key === "runnerCostPenaltySupportWindowId",
    ) &&
    action.targetRequirements.length === 0 &&
    (action.choiceRequirements?.length ?? 0) === 0 &&
    action.encounterSubroutineIds === undefined &&
    action.encounterRemainingSubroutineIds === undefined &&
    action.subroutineIndexes === undefined &&
    action.payOrEndRunSubroutineIndexes === undefined &&
    action.payOrTrashProgramSubroutineIndexes === undefined &&
    action.actionId ===
      makeActionId("install_card", "runner", payload, action.source)
  );
}
