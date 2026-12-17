import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CardInstanceId, LegalAction } from "@netgrid/shared";
import { isActionQuoteTransition } from "../action-quote-projection";
import { placeCorpIce } from "../install/corp-ice-placement";
import { recordCorpRezState } from "../rez/corp-rez-state";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import type { EncounterEntryHost } from "./encounter-entry-host";

/** Work at the encounter entry owner; physical placement never re-enters it or charges a second tax. */
export function resolveEncounterRdExchange(
  host: EncounterEntryHost, initialId: CardInstanceId, action?: LegalAction,
): CardInstanceId {
  const { state } = host;
  const run = state.run;
  if (!run) return initialId;
  let sourceId = initialId;
  for (;;) {
    const source = host.cards.cardInstanceFor(sourceId);
    if (!engineCardByDefinitionId(source.definitionId)?.engine.corpEncounterRdExchange) return sourceId;
    if (isActionQuoteTransition(state)) {
      // The public route quote must never inspect the face-down top card, even to test its type.
      run.encounterRdExchangeQuoteBoundary = true;
      if (action) action.payload = { ...action.payload, hiddenZoneBarrier: true };
      return sourceId;
    }
    const server = host.servers.mustServer(run.attackedServerId);
    const index = source.zone.side === "corp" && source.zone.zone === "serverIce" &&
      source.zone.serverId === server.id ? server.ice.indexOf(sourceId) : -1;
    const topId = state.corp.rd[0];
    const top = topId === undefined ? undefined : host.cards.definitionFor(topId);
    const exchange = topId !== undefined && top?.type === "ice" && index >= 0;
    if (action) {
      action.payload = {
        ...(action.payload ?? {}),
        hiddenZoneBarrier: true,
        hiddenZoneAction: "ice_encounter_reveal_rd_top",
        ...(top ? { publicRevealKind: "reveal", publicRevealDefinitionId: top.id } : {}),
      };
      (action.resolvedEffects ??= []).push({
        effectId: `${action.actionId}.encounter_rd_exchange.${sourceId}`,
        kind: exchange ? "rez_card" : "counter_change",
        visibility: "public",
        side: "corp",
        reason: "corp_encounter_rd_exchange",
        runId: run.runId,
        serverId: server.id,
        sourceDefinitionId: source.definitionId,
        ...(top ? { targetCardDefinitionId: top.id } : {}),
        ...(index >= 0 ? { icePosition: index + 1 } : {}),
        ...(exchange ? { sourceTrashed: true, paidCredits: 0 } : {}),
      });
    }
    if (!topId || !top) return sourceId;
    if (!exchange) {
      host.cards.cardInstanceFor(topId).faceup = true;
      return sourceId;
    }
    if (!host.callbacks.trashIceForRdExchange) throw Error("encounter_rd_exchange_missing_trash_owner");
    host.callbacks.trashIceForRdExchange(sourceId);
    placeCorpIce(state, server, topId, index);
    const replacement = host.cards.cardInstanceFor(topId);
    replacement.rezzed = true;
    replacement.faceup = true;
    // The card enters rezzed for free; no paid-rez counter or discount is consumed.
    recordCorpRezState(state, topId, top, () => ensureRunnerTurnFlags(state), action, { freePlacement: true });
    run.approachedIceId = topId;
    run.position = { kind: "ice", serverId: server.id, iceIndex: index };
    sourceId = topId;
    // A replacement Arena is itself the new encountered ICE. Each iteration
    // consumes one actual R&D entry, so consecutive replacements are bounded.
  }
}
