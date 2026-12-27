import { classicFormatProfile } from "@netgrid/decks";
import type { RulesFormatId } from "@netgrid/shared";
import type { EditableDeck } from "./deck-table-model";
import {
  deckAgendaStatusForEditor,
  type DeckEditorCardDetailForAgenda,
} from "./deck-editor-model";

/** Immediate own-deck feedback; the persisted server validator remains authoritative. */
export function sealedRegistrationDeficits(
  deck: EditableDeck | null,
  details: Record<string, DeckEditorCardDetailForAgenda>,
  format: RulesFormatId,
) {
  if (!deck) return { missingCards: 0, missingAgenda: 0 };
  const cardTotal = deck.cards.reduce((sum, entry) => sum + entry.quantity, 0);
  const minimum = classicFormatProfile(format).minimumDeckCards[deck.side];
  const agenda = deckAgendaStatusForEditor(
    { ...deck, formatProfileId: format },
    details,
  );
  return {
    missingCards: Math.max(0, minimum - cardTotal),
    missingAgenda: agenda?.missingAgendaPoints ?? 0,
  };
}
