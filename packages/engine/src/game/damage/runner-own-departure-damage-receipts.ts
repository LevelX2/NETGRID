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
    ...(summary.coreDamageAfter !== undefined ? { coreDamageAfter: summary.coreDamageAfter } : {}),
    ...(summary.runnerMaxHandSizeAfter !== undefined ? { runnerMaxHandSizeAfter: summary.runnerMaxHandSizeAfter } : {}),
    ...(summary.runnerGripBefore !== undefined ? { runnerGripBefore: summary.runnerGripBefore } : {}),
    ...(summary.runnerGripAfter !== undefined ? { runnerGripAfter: summary.runnerGripAfter } : {}),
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

export function recordRunnerSaleReceipt(state: GameState, sourceCardId: string, amount: number) {
  const effects = receipts.get(state) ?? [];
  const source = definitionFor(state, sourceCardId);
  effects.push({
    effectId: `runner_sale_${state.stateVersion + 1}`,
    kind: "gain_credits",
    reason: "runner_installation_sale",
    visibility: "public",
    side: "runner",
    sourceDefinitionId: source.id,
    sourceTitle: source.title,
    amount,
  });
  receipts.set(state, effects);
}
