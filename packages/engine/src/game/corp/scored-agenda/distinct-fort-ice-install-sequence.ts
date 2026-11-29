import {
  type CardInstanceId,
  type ChoiceOption,
  type ChoiceRequest,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../../choices/choice-validation";
import type {
  CorpInstallRezSequenceHandlerHost,
  CorpInstallRezSequenceHandlerResult,
} from "./scored-agenda-sequence-host";

const source = "card_implementation.score_install_hq_ice_on_distinct_forts";
export const isDistinctFortIceInstallChoice = (value: string) =>
  value.startsWith(source + ":");

function optionsFor(
  host: CorpInstallRezSequenceHandlerHost,
  used: readonly string[],
): ChoiceOption[] {
  const quote = host.callbacks.quoteHqIceInstallCost;
  if (!quote) throw Error("score_ice_install_quote_owner_missing");
  const options: ChoiceOption[] = [];
  for (const cardId of [...host.state.corp.hq].sort()) {
    if (host.cards.definitionFor(cardId).type !== "ice") continue;
    for (const serverId of [
      ...host.state.corp.servers
        .filter(
          (s) => s.kind !== "remote" || s.ice.length > 0 || s.root.length > 0,
        )
        .map((s) => s.id),
      "new_remote" as const,
    ]) {
      if (used.includes(serverId)) continue;
      const cost = quote(cardId, serverId);
      if (cost === undefined) continue;
      if (!Number.isSafeInteger(cost) || cost < 0)
        throw Error("score_ice_install_cost_invalid");
      const label =
        serverId === "new_remote"
          ? "neues Datenfort"
          : host.servers.mustServer(serverId).label;
      options.push({
        id: `install_${options.length}`,
        value: cardId,
        label: `${host.cards.definitionFor(cardId).title} → ${label} (${cost} Credits)`,
        publicLabel: "ICE installieren",
        metadata: {
          cardTitle: host.cards.definitionFor(cardId).title,
          creditCost: cost,
          targetServerId: serverId,
        },
      });
    }
  }
  return options;
}

export function startDistinctFortIceInstall(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
  remaining?: number,
  usedServerIds: NonNullable<
    ChoiceRequest["corpScoredIceInstall"]
  >["usedServerIds"] = [],
): CorpInstallRezSequenceHandlerResult {
  const definition = host.cards.scoredAgendaForCard(agendaId);
  if (
    definition?.kind !== "score_install_hq_ice_on_distinct_forts" ||
    !host.state.corp.scoreArea.includes(agendaId)
  )
    throw Error("score_ice_install_source_invalid");
  const left = remaining === undefined ? definition.maxCards : remaining;
  if (
    !Number.isSafeInteger(left) ||
    left < 0 ||
    left > definition.maxCards ||
    usedServerIds.length + left !== definition.maxCards
  )
    throw Error("score_ice_install_receipt_invalid");
  const options = left > 0 ? optionsFor(host, usedServerIds) : [];
  if (!options.length) {
    delete host.state.pendingChoice;
    return { handled: true, deletePendingChoice: true };
  }
  host.state.pendingChoice = {
    choiceId: `score_ice_install_${host.state.stateVersion + 1}_${left}`,
    side: "corp",
    source: `${source}:${agendaId}`,
    sourceCardInstanceId: agendaId,
    sourceCardDefinitionId: host.cards.definitionFor(agendaId).id,
    presentationKey: "corp_scored_ice_install",
    prompt:
      "Optional: ein ICE aus HQ auf einem weiteren Datenfort installieren.",
    kind: "select_option",
    minSelections: 0,
    maxSelections: 1,
    options,
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
    corpScoredIceInstall: {
      remaining: left,
      usedServerIds: [...usedServerIds],
    },
  };
  return { handled: true, stateChanged: true };
}

export function resolveDistinctFortIceInstall(
  host: CorpInstallRezSequenceHandlerHost,
): CorpInstallRezSequenceHandlerResult {
  const choice = host.state.pendingChoice,
    receipt = choice?.corpScoredIceInstall,
    agendaId = choice?.sourceCardInstanceId;
  if (
    !choice ||
    !receipt ||
    !agendaId ||
    !isDistinctFortIceInstallChoice(choice.source)
  )
    throw Error("score_ice_install_choice_invalid");
  const definition = host.cards.scoredAgendaForCard(agendaId);
  if (
    definition?.kind !== "score_install_hq_ice_on_distinct_forts" ||
    !host.state.corp.scoreArea.includes(agendaId) ||
    receipt.remaining < 1 ||
    receipt.usedServerIds.length + receipt.remaining !== definition.maxCards
  )
    throw Error("score_ice_install_source_drift");
  const selected = selectedChoiceIds(host.playerAction?.selectedChoices);
  if (!selected.length) {
    delete host.state.pendingChoice;
    return { handled: true, stateChanged: true, deletePendingChoice: true };
  }
  if (selected.length !== 1) throw Error("score_ice_install_selection_invalid");
  const option = choice.options.find((o) => o.id === selected[0]),
    cardId = option?.value,
    serverId = option?.metadata?.targetServerId;
  if (
    typeof cardId !== "string" ||
    !serverId ||
    !(
      serverId === "new_remote" ||
      host.state.corp.servers.some((s) => s.id === serverId)
    ) ||
    !host.state.corp.hq.includes(cardId) ||
    receipt.usedServerIds.includes(
      serverId as Exclude<typeof serverId, "new_remote">,
    )
  )
    throw Error("score_ice_install_target_drift");
  const quote = host.callbacks.quoteHqIceInstallCost;
  if (!quote) throw Error("score_ice_install_quote_owner_missing");
  const cost = quote(cardId, serverId);
  if (cost === undefined || cost !== option.metadata?.creditCost)
    throw Error("score_ice_install_price_drift");
  const server =
    serverId === "new_remote"
      ? host.servers.createRemote()
      : host.servers.mustServer(serverId);
  const payment = host.callbacks.payHqInstallCost(cardId, server, 0);
  if (payment.corpCreditsSpent !== cost || payment.temporaryCreditsSpent !== 0)
    throw Error("score_ice_install_payment_drift");
  host.callbacks.finalizeCorpInstallAfterExternalPayment(cardId, server);
  host.callbacks.recordSuccessfulCorpInstall();
  host.legalAction.payload = {
    ...host.legalAction.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "scored_ice_install",
    installedCount: 1,
    ...(serverId === "new_remote" ? { createdServerId: server.id } : {}),
  };
  const next = startDistinctFortIceInstall(
    host,
    agendaId,
    receipt.remaining - 1,
    [...receipt.usedServerIds, server.id],
  );
  return {
    ...next,
    handled: true,
    stateChanged: true,
    installedCardIds: [cardId],
  };
}
