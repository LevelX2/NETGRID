import { isRulesFormatId, type CardDefinitionId } from "@netgrid/shared";
import {
  agendaPointBounds,
  classicFormatProfile,
  type DeckFormatProfile,
} from "@netgrid/decks";
import {
  deckFormatProfiles08Data,
  deckFormatProfiles130Data,
} from "@netgrid/runtime-data/deck-format-profiles";
export type DeckEditorSide = "runner" | "corp";

export type DeckEditorCardEntry = {
  cardId: CardDefinitionId;
  quantity: number;
};

export type DeckEditorDeckForAgenda = {
  side: DeckEditorSide;
  formatProfileId: string;
  cards: DeckEditorCardEntry[];
};

export type DeckEditorCardDetailForAgenda = {
  type: string;
  numeric: Record<string, number | null>;
};

export type DeckAgendaStatus = {
  agendaPoints: number | null;
  minimumAgendaPoints: number | null;
  missingAgendaPoints: number | null;
  totalCards: number;
  effectiveCardsForMinimum: number;
  detailsComplete: boolean;
};

export function deckAgendaStatusForEditor(
  deck: DeckEditorDeckForAgenda | null,
  detailsById: Record<string, DeckEditorCardDetailForAgenda | undefined>,
  cardLookup: ReadonlyMap<CardDefinitionId, { type: string }> = new Map(),
): DeckAgendaStatus | null {
  if (!deck || deck.side !== "corp") return null;
  const profile = isRulesFormatId(deck.formatProfileId)
    ? classicFormatProfile(deck.formatProfileId)
    : (
        [
          ...deckFormatProfiles08Data.profiles,
          ...deckFormatProfiles130Data.profiles,
        ] as DeckFormatProfile[]
      ).find((candidate) => candidate.profileId === deck.formatProfileId);
  const totalCards = deck.cards.reduce(
    (sum, entry) => sum + safeQuantity(entry.quantity),
    0,
  );
  const detailsComplete = deck.cards.every((entry) => {
    const detail = detailsById[entry.cardId];
    const type = detail?.type ?? cardLookup.get(entry.cardId)?.type;
    return (
      type !== undefined &&
      (type !== "agenda" ||
        (typeof detail?.numeric.agendaPoints === "number" &&
          Number.isFinite(detail.numeric.agendaPoints)))
    );
  });
  const agendaPoints = deck.cards.reduce((sum, entry) => {
    const detail = detailsById[entry.cardId];
    const type = detail?.type ?? cardLookup.get(entry.cardId)?.type;
    if (type !== "agenda") return sum;
    if (!detail) return sum;
    return (
      sum + (detail.numeric.agendaPoints ?? 0) * safeQuantity(entry.quantity)
    );
  }, 0);
  const effectiveCardsForMinimum = profile
    ? Math.max(totalCards, profile.minimumDeckCards.corp)
    : totalCards;
  const minimumAgendaPoints = profile
    ? agendaPointBounds(effectiveCardsForMinimum, profile).minimum
    : null;
  return {
    agendaPoints: detailsComplete ? agendaPoints : null,
    minimumAgendaPoints,
    missingAgendaPoints:
      detailsComplete && minimumAgendaPoints !== null
        ? Math.max(0, minimumAgendaPoints - agendaPoints)
        : null,
    totalCards,
    effectiveCardsForMinimum,
    detailsComplete,
  };
}

function safeQuantity(quantity: number): number {
  return Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 0;
}
