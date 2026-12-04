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
