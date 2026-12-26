import type { GameState, ImminentEvent, LegalAction, ResolvedGameEffect } from "@netgrid/shared";
import { definitionFor, type DamageSummary } from "./damage-runtime-context";

const receipts = new WeakMap<GameState, ResolvedGameEffect[]>();

export function recordRunnerOwnDepartureDamageReceipt(
  state: GameState, event: ImminentEvent, summary: DamageSummary,
): void {
  if (event.runnerDepartureDamage !== true) return;
  if (!event.source.instanceId || !event.source.definitionId)
    throw Error("runner_own_departure_damage_receipt_unbound");
  const effects = receipts.get(state) ?? [];
  effects.push({
    // Multiple packets can resolve without a pause within one transition.
    effectId: `${event.eventId}.runner_own_departure_damage.${effects.length}`,
    kind: "damage",
    reason: "runner_own_departure_damage",
    visibility: "public",
    side: "runner",
    sourceDefinitionId: event.source.definitionId,
    sourceTitle: definitionFor(state, event.source.instanceId).title,
    damageType: summary.damageType,
    amount: summary.amount,
    cardsTrashed: summary.cardsTrashed,
    flatline: summary.flatline,
    preventable: true,
  });
  receipts.set(state, effects);
}

export function appendRunnerOwnDepartureDamageReceipts(state: GameState, action: LegalAction) {
  const effects = receipts.get(state);
  if (!effects) return;
  receipts.delete(state);
  action.resolvedEffects = [...(action.resolvedEffects ?? []), ...effects];
}
