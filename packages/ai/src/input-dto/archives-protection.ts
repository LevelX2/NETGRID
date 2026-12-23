import {
  type Side,
  type VisibleChoiceRequest,
  isChoiceSourceOf,
} from "@netgrid/shared";
import { isNonNegativeSafeInteger } from "./values";
import { sanitizeVisibleCard } from "./visible-card";

export function sanitizeAgendaPurgeArchivesProtectionQuote(
  choice: VisibleChoiceRequest,
  stateVersion: number,
  side: Side,
): VisibleChoiceRequest["agendaPurgeArchivesProtectionQuote"] {
  const quote = choice.agendaPurgeArchivesProtectionQuote;
  if (!quote) return undefined;
  if (
    side !== "corp" ||
    choice.side !== "corp" ||
    !isChoiceSourceOf(
      choice.source,
      "card_implementation.agenda_purge_install_targets",
    ) ||
    quote.choiceId !== choice.choiceId ||
    quote.stateVersion !== stateVersion ||
    quote.stateVersion !== choice.stateVersion ||
    quote.packages.length !== 3 ||
    !choice.options.some(
      (option) =>
        option.selectable === false &&
        option.card?.known &&
        option.card.type === "agenda" &&
        option.card.instanceId === quote.revealedAgendaId,
    )
  )
    throw new Error("invalid_agenda_purge_archives_protection_binding");
  const optionById = new Map(
    choice.options.map((option) => [option.id, option]),
  );
  const seen = new Set<string>();
  const packages = quote.packages.map((entry) => {
    const options = entry.optionIds.flatMap((id) => {
      const option = optionById.get(id);
      const card = option?.card;
      if (
        !option ||
        option.selectable === false ||
        !card?.known ||
        card.type !== "ice"
      )
        return [];
      for (const serverId of ["archives", "rd"] as const) {
        if (
          option.id === `agenda_purge_${card.instanceId}_${serverId}_fixed` &&
          option.value === `${card.instanceId}|${serverId}|fixed`
        )
          return [{ card, serverId }];
      }
      return [];
    });
    const archives = options.filter((option) => option.serverId === "archives");
    const identity = [...entry.optionIds].sort().join("|");
    if (
      entry.optionIds.length !== 2 ||
      options.length !== 2 ||
      seen.has(identity) ||
      archives.length === 0 ||
      options[0]?.card.instanceId === options[1]?.card.instanceId ||
      !isNonNegativeSafeInteger(entry.corpCreditsAfter) ||
      !isNonNegativeSafeInteger(entry.corpAgendaPointsAfter) ||
      !isNonNegativeSafeInteger(entry.corpClicksAfter) ||
      entry.archivesIce.length !== archives.length ||
      new Set(entry.archivesIce.map((card) => card.instanceId)).size !==
        archives.length ||
      entry.archivesIce.some(
        (card) =>
          !card.known ||
          card.type !== "ice" ||
          card.rezzed !== true ||
          card.effectiveRunQuote?.iceInstanceId !== card.instanceId ||
          card.effectiveRunQuote.iceDefinitionId !== card.definitionId ||
          !archives.some(
            (option) =>
              option.card.instanceId === card.instanceId &&
              option.card.definitionId === card.definitionId,
          ),
      )
    )
      throw new Error("invalid_agenda_purge_archives_protection_package");
    seen.add(identity);
    return {
      optionIds: [...entry.optionIds],
      archivesIce: entry.archivesIce.map(sanitizeVisibleCard),
      corpCreditsAfter: entry.corpCreditsAfter,
      corpAgendaPointsAfter: entry.corpAgendaPointsAfter,
      corpClicksAfter: entry.corpClicksAfter,
    };
  });
  return {
    choiceId: quote.choiceId,
    stateVersion,
    revealedAgendaId: quote.revealedAgendaId,
    packages,
  };
}
