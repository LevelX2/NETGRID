import {
  iceCounterTargetPayload,
  removeInstalledIceCounters,
} from "../../ability-engine/installed-ice-counters";
import { openMaintenancePairStrainRepair } from "./corp-maintenance-pair-strain-repair";
import { definitionFor } from "../state/card-server-lookup";
import type { RepairMaintainedCardsEffectImplementation } from "../../ability-engine/definition-types";
import type { CardDefinition, GameState, LegalAction } from "@netgrid/shared";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import {
  quoteMaintenanceRepairTargets,
  resolveMaintenanceRepairSelection,
} from "../../mechanics/maintenance-repair";

/** Closed sequence: restore the bound installations, then optionally draw. */
export function maintenanceRepairOperationEffects(definition: CardDefinition) {
  const effects =
    onPlayAbilityBindingForDefinition(definition)?.ability.effects;
  if (!effects?.some((e) => e.kind === "repair_maintained_cards")) return;
  const repair = effects[0],
    draw = effects[1];
  if (
    repair?.kind !== "repair_maintained_cards" ||
    effects.length > 2 ||
    (repair.optionalIceRepairAfterTwo === true &&
      (repair.maxTargets !== 2 || draw !== undefined)) ||
    (draw !== undefined &&
      (draw.kind !== "draw_cards" ||
        !["controller", "corp"].includes(draw.recipient) ||
        !Number.isSafeInteger(draw.amount) ||
        draw.amount < 0))
  )
    throw Error("operation_repair_effect_sequence_unsupported");
  return { repair, draw };
}

export function maintenanceRepairOperationTargetIds(
  action: LegalAction,
): string[] {
  const first = action.payload?.targetCardId;
  const second = action.payload?.maintenanceRepairSecondTargetId;
  if (
    typeof first !== "string" ||
    (second !== undefined && typeof second !== "string")
  )
    throw Error("operation_repair_target_binding_invalid");
  return [first, ...(typeof second === "string" ? [second] : [])];
}

export function resolveMaintenanceRepairOperation(
  state: GameState,
  definition: CardDefinition,
  action: LegalAction,
  drawCorpCards: (amount: number) => void,
): boolean {
  const sequence = maintenanceRepairOperationEffects(definition);
  if (!sequence) return false;
  if (action.payload?.cardImplementationEffectKind === "repair_ice_counters") {
    const { id, amount, counterType } = boundOperationIceRepair(
      state,
      action,
      sequence.repair,
    );
    const target = state.cardInstances[id]!;
    const mutation = removeInstalledIceCounters(state, id, counterType, amount);
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: definition.id + ".operation.repair",
        kind: "counter_change",
        visibility: "public",
        side: "corp",
        reason: "card_resolver",
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
        ...(target.rezzed
          ? {
              cardDefinitionId: target.definitionId,
              cardTitle: definitionFor(state, id).title,
            }
          : {}),
        counterMutation: mutation,
      },
    ];
    return true;
  }
  const selection = quoteMaintenanceRepairTargets(
    state,
    "corp",
    action.source,
    sequence.repair,
    maintenanceRepairOperationTargetIds(action),
  );
  if (
    !selection ||
    action.payload?.maintenanceRepairCredits !== selection.creditCost
  )
    throw Error("operation_repair_target_unavailable");
  resolveMaintenanceRepairSelection(state, sequence.repair, selection);
  const targets = selection.targets.map(({ cardInstanceId }) => {
    const card = state.cardInstances[cardInstanceId]!;
    const fort = state.corp.servers.find(
      (s) => s.ice.includes(cardInstanceId) || s.root.includes(cardInstanceId),
    );
    if (!fort) throw Error("operation_repair_result_target_missing");
    const ice = fort.ice.indexOf(cardInstanceId);
    return {
      serverId: fort.id,
      zone: ice >= 0 ? "ice" : "root",
      position: (ice >= 0 ? ice : fort.root.indexOf(cardInstanceId)) + 1,
      ...(card.rezzed || card.faceup
        ? { definitionId: card.definitionId }
        : {}),
    };
  });
  action.payload = {
    ...action.payload,
    repairedCardCount: targets.length,
    paidRepairCredits: selection.creditCost,
    maintenanceRepairTargetPublic: targets[0]!.definitionId !== undefined,
    ...(targets[0]!.definitionId !== undefined
      ? { targetCardDefinitionId: targets[0]!.definitionId }
      : {}),
    maintenanceRepairTargets: JSON.stringify(targets),
    maintenanceRepairTargetDefinitionIds: targets
      .flatMap((target) =>
        target.definitionId === undefined ? [] : [target.definitionId],
      )
      .join(","),
  };
  if (sequence.repair.optionalIceRepairAfterTwo === true && selection.targets.length === 2) {
    openMaintenancePairStrainRepair(state, definition, action, [
      selection.targets[0]!.cardInstanceId,
      selection.targets[1]!.cardInstanceId,
    ]);
  }
  if (sequence.draw) {
    const before = state.corp.rd.length;
    drawCorpCards(sequence.draw.amount);
    action.payload.maintenanceRepairDrawPending = Boolean(
      state.pendingCorpDraw,
    );
    action.payload.maintenanceRepairDrawnCards = state.pendingCorpDraw
      ? 0
      : before - state.corp.rd.length;
  }
  return true;
}

export function operationIceRepairs(
  state: GameState,
  effect: RepairMaintainedCardsEffectImplementation,
) {
  const mode = effect.alternativeIceRepair;
  if (!mode) return [];
  if (
    !Number.isSafeInteger(mode.maxCounters) ||
    mode.maxCounters < 1 ||
    mode.counterType !== "strain"
  )
    throw Error("operation_ice_repair_parameter_invalid");
  return state.corp.servers.flatMap((server) =>
    server.ice.flatMap((id) => {
      const t = state.cardInstances[id];
      if (
        !t ||
        t.controller !== "corp" ||
        t.zone.side !== "corp" ||
        t.zone.zone !== "serverIce" ||
        t.zone.serverId !== server.id
      )
        return [];
      const limit = Math.min(
        mode.maxCounters,
        t.counters?.[mode.counterType] ?? 0,
      );
      return Array.from({ length: limit }, (_, i) => ({
        id,
        amount: i + 1,
        counterType: mode.counterType,
        payload: {
          ...iceCounterTargetPayload(state, [id]),
          iceRepairAmount: i + 1,
          cardImplementationEffectKind: "repair_ice_counters",
        },
      }));
    }),
  );
}
export function boundOperationIceRepair(
  state: GameState,
  action: LegalAction,
  effect: RepairMaintainedCardsEffectImplementation,
) {
  const match = operationIceRepairs(state, effect).find((q) =>
    Object.entries(q.payload).every(([k, v]) => action.payload?.[k] === v),
  );
  if (
    !match ||
    action.payload?.iceCounterSecondTargetId !== undefined ||
    action.payload?.maintenanceRepairSecondTargetId !== undefined
  )
    throw Error("operation_ice_repair_target_changed");
  return match;
}
