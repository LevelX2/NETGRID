import {
  type CardInstanceId,
  type ChoiceOption,
  type ChoiceRequest,
  bindChoiceSource,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../../choices/choice-validation";
import type {
  CorpInstallRezSequenceHandlerHost,
  CorpInstallRezSequenceHandlerResult,
} from "./scored-agenda-sequence-host";

const source = "card_implementation.score_install_hq_ice_on_distinct_forts";
export const isDistinctFortIceInstallChoice = (value: string) =>
  value.startsWith(source + ":");
type Receipt = NonNullable<ChoiceRequest["corpScoredIceInstall"]>;

function profile(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
) {
  const definition = host.cards.scoredAgendaForCard(agendaId);
  if (
    definition?.kind !== "score_install_hq_ice_on_distinct_forts" ||
    !host.state.corp.scoreArea.includes(agendaId) ||
    !Number.isSafeInteger(definition.maxCards) ||
    definition.maxCards < 1 ||
    (definition.anyPositionIfPreviouslyScoredSubtype !== undefined &&
      !definition.anyPositionIfPreviouslyScoredSubtype.trim())
  )
    throw Error("score_ice_install_source_invalid");
  return definition;
}

function optionsFor(
  host: CorpInstallRezSequenceHandlerHost,
  receipt: Receipt,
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
      if (receipt.usedServerIds.some((used) => used === serverId)) continue;
      const cost = quote(cardId, serverId);
      if (cost === undefined) continue;
      if (!Number.isSafeInteger(cost) || cost < 0)
        throw Error("score_ice_install_cost_invalid");
      const server =
        serverId === "new_remote"
          ? undefined
          : host.servers.mustServer(serverId);
      const count = server?.ice.length ?? 0;
      const indexes = receipt.allowAnyPosition
        ? Array.from({ length: count + 1 }, (_, index) => index)
        : [count];
      for (const index of indexes) {
        options.push({
          id: `install:${cardId}:${serverId}:${index}`,
          value: cardId,
          label: `${host.cards.definitionFor(cardId).title} → ${server?.label ?? "neues Datenfort"} · ICE ${index + 1} (${cost} Credits)`,
          publicLabel: "ICE installieren",
          metadata: {
            cardTitle: host.cards.definitionFor(cardId).title,
            creditCost: cost,
            targetServerId: serverId,
            iceInstallIndex: index,
          },
        });
      }
    }
  }
  return options;
}

function publish(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
  status: "choice" | "unavailable" | "declined" | "installed",
) {
  host.legalAction.payload = {
    ...host.legalAction.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "scored_ice_install",
    scoreBuildSourceDefinitionId: host.cards.definitionFor(agendaId).id,
    scoreBuildStatus: status,
  };
}

function openChoice(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
  receipt: Receipt,
): CorpInstallRezSequenceHandlerResult {
  const definition = profile(host, agendaId);
  if (
    !Number.isSafeInteger(receipt.remaining) ||
    receipt.remaining < 0 ||
    receipt.usedServerIds.length + receipt.remaining !== definition.maxCards ||
    new Set(receipt.usedServerIds).size !== receipt.usedServerIds.length ||
    typeof receipt.allowAnyPosition !== "boolean" ||
    (receipt.allowAnyPosition &&
      !definition.anyPositionIfPreviouslyScoredSubtype)
  )
    throw Error("score_ice_install_receipt_invalid");
  const options = receipt.remaining > 0 ? optionsFor(host, receipt) : [];
  if (!options.length) {
    delete host.state.pendingChoice;
    return { handled: true, deletePendingChoice: true };
  }
  host.state.pendingChoice = {
    choiceId: `score_ice_install_${host.state.stateVersion + 1}_${receipt.remaining}`,
    side: "corp",
    source: bindChoiceSource(source, { sourceCardId: agendaId }),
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
    corpScoredIceInstall: receipt,
  };
  return { handled: true, stateChanged: true };
}

export function startDistinctFortIceInstall(
  host: CorpInstallRezSequenceHandlerHost,
  agendaId: CardInstanceId,
  scoredAgendaSubtypesBefore: readonly string[],
): CorpInstallRezSequenceHandlerResult {
  const definition = profile(host, agendaId);
  if (host.state.pendingChoice)
    throw Error("score_ice_install_window_occupied");
  const result = openChoice(host, agendaId, {
    remaining: definition.maxCards,
    usedServerIds: [],
    allowAnyPosition:
      definition.anyPositionIfPreviouslyScoredSubtype !== undefined &&
      scoredAgendaSubtypesBefore.includes(
        definition.anyPositionIfPreviouslyScoredSubtype,
      ),
  });
  publish(host, agendaId, host.state.pendingChoice ? "choice" : "unavailable");
  return result;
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
    choice.source !== bindChoiceSource(source, { sourceCardId: agendaId }) ||
    choice.side !== "corp" ||
    host.legalAction.side !== "corp" ||
    choice.stateVersion !== host.state.stateVersion ||
    choice.sourceCardDefinitionId !== host.cards.definitionFor(agendaId).id
  )
    throw Error("score_ice_install_choice_invalid");
  const definition = profile(host, agendaId);
  if (
    receipt.remaining < 1 ||
    !Number.isSafeInteger(receipt.remaining) ||
    receipt.usedServerIds.length + receipt.remaining !== definition.maxCards ||
    typeof receipt.allowAnyPosition !== "boolean" ||
    (receipt.allowAnyPosition &&
      !definition.anyPositionIfPreviouslyScoredSubtype)
  )
    throw Error("score_ice_install_source_drift");
  const selected = selectedChoiceIds(host.playerAction?.selectedChoices);
  if (!selected.length) {
    delete host.state.pendingChoice;
    publish(host, agendaId, "declined");
    return { handled: true, stateChanged: true, deletePendingChoice: true };
  }
  if (selected.length !== 1) throw Error("score_ice_install_selection_invalid");
  const option = choice.options.find((o) => o.id === selected[0]);
  const fresh = optionsFor(host, receipt).find((o) => o.id === selected[0]);
  if (!option || !fresh || JSON.stringify(option) !== JSON.stringify(fresh))
    throw Error("score_ice_install_offer_drift");
  const cardId = String(option.value);
  const serverId = option.metadata!.targetServerId!;
  const cost = option.metadata!.creditCost!;
  const index = option.metadata!.iceInstallIndex!;
  const server =
    serverId === "new_remote"
      ? host.servers.createRemote()
      : host.servers.mustServer(serverId);
  const payment = host.callbacks.payHqInstallCost(cardId, server, 0);
  if (payment.corpCreditsSpent !== cost || payment.temporaryCreditsSpent !== 0)
    throw Error("score_ice_install_payment_drift");
  delete host.state.pendingChoice;
  host.callbacks.finalizeCorpInstallAfterExternalPayment(cardId, server, index);
  host.callbacks.recordSuccessfulCorpInstall();
  publish(host, agendaId, "installed");
  host.legalAction.payload = {
    ...host.legalAction.payload,
    installedCount: 1,
    scoreBuildCreditsPaid: cost,
    scoreBuildServerId: server.id,
    scoreBuildIcePosition: index + 1,
    scoreBuildPlacement: "ice",
    ...(serverId === "new_remote" ? { createdServerId: server.id } : {}),
  };
  const next = openChoice(host, agendaId, {
    ...receipt,
    remaining: receipt.remaining - 1,
    usedServerIds: [...receipt.usedServerIds, server.id],
  });
  return {
    ...next,
    handled: true,
    stateChanged: true,
    installedCardIds: [cardId],
  };
}
