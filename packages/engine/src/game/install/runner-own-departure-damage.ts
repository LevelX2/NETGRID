import { nextDepartureEffect, type ResolveDeparturePayment } from "./runner-departure-order";
import { runnerSaleProceeds } from "./runner-sale";
import { recordRunnerSaleReceipt } from "../damage/runner-own-departure-damage-receipts";
import { credits } from "../state/economy-mutation";
import type { GameState, LegalAction } from "@netgrid/shared";
import { captureDamageForQuote } from "../action-quote-projection";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { openDamageResolutionWindow } from "../damage/damage-core";
import {
  createDamageImminentEvent,
  damageResolutionId,
  resolveDamageImminentEvent,
  setDamagePayload,
} from "../damage/damage-event-resolution";
import { runnerInstallationType } from "./runner-departure-journal";

/** Open each printed packet independently. The next one must not overtake any
 * prevention, replacement, post-damage reaction, or first-packet flatline. */
export function resumeRunnerOwnDepartureDamage(state: GameState, action: LegalAction, pay?: ResolveDeparturePayment) {
  const rows = state.pendingRunnerOwnDepartureDamage;
  if (!rows && !state.pendingRunnerSale && !state.pendingRunnerDeparturePayments) return;
  while (rows?.length || state.pendingRunnerDeparturePayments) {
    if (state.winner) {
      delete state.pendingRunnerDeparturePayments;
      break;
    }
    if (state.pendingChoice || state.eventModificationWindow ||
      state.imminentEvent || state.pendingFirstDamageRewards)
      return;
    const next = nextDepartureEffect(state, action, pay);
    if (next === "wait") return;
    if (next === "payment") continue;
    if (!rows?.length) throw Error("runner_departure_damage_missing");
    const row = rows[0]!;
    if (runnerInstallationType(state, row.sourceCardId)) {
      // Rehosting/composition changed zones without actually leaving the rig.
      if (row.nextPacket !== 0) throw Error("runner_departure_damage_source_returned_during_packets");
      rows.shift();
      continue;
    }
    if (state.cardInstances[row.sourceCardId]?.definitionId !== row.sourceDefinitionId)
      throw Error("runner_departure_damage_source_unbound");
    const rule = cardImplementationForDefinitionId(row.sourceDefinitionId)
      ?.lifecycle?.on_own_runner_installation_departure_damage;
    const packet = rule?.packets[row.nextPacket];
    if (!rule || !packet || rule.visibility !== "public")
      throw Error("runner_departure_damage_packet_unbound");
    const packetIndex = row.nextPacket++;
    if (row.nextPacket === rule.packets.length) rows.shift();
    const event = createDamageImminentEvent(state, {
      damageId: damageResolutionId(state, row.sourceCardId, `departure_${packetIndex}`),
      damageType: packet.damageType,
      amount: packet.amount,
      source: `runner_departure:${row.sourceDefinitionId}:${row.sourceCardId}`,
      randomSource: ["c", row.sourceDefinitionId, row.sourceCardId],
    });
    event.source = {
      kind: "card",
      instanceId: row.sourceCardId,
      definitionId: row.sourceDefinitionId,
    };
    event.controller = "runner";
    event.runnerDepartureDamage = true;
    if (captureDamageForQuote(state, event) || openDamageResolutionWindow(state, event, action))
      break;
    setDamagePayload(action, resolveDamageImminentEvent(state, event));
  }
  if (state.winner || !rows?.length)
    delete state.pendingRunnerOwnDepartureDamage;
  // Even the final packet may have yielded after consuming its queue row.
  const sale = state.pendingRunnerSale;
  if (sale && !state.winner && !state.pendingRunnerOwnDepartureDamage &&
      !state.pendingChoice && !state.eventModificationWindow &&
      !state.imminentEvent && !state.pendingFirstDamageRewards) {
    const proceeds = runnerSaleProceeds(state);
    if (!proceeds) throw Error("runner_sale_binding_invalid");
    const result = credits(state, "runner", proceeds);
    recordRunnerSaleReceipt(state, sale.sourceCardId, result.creditedAmount);
    delete state.pendingRunnerSale;
  }
}
