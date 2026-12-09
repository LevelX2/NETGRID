import {
  assertDeckValidationIssues,
  type DeckValidationIssueCode,
  type DeckValidationResult,
} from "@netgrid/decks";
import { cardSetDisplayName } from "@netgrid/shared";
import {
  requirePublicCardTitle,
  type PublicCardPresentationsById,
} from "../app/public-card-presentation";
import type { CardLanguage } from "../features/settings/settings-model";

export type DeckValidationTranslator = (
  code: DeckValidationIssueCode,
  values: Record<string, string | number>,
) => string;

export function localizedDeckValidationIssues(
  validation: DeckValidationResult,
  translate: DeckValidationTranslator,
  cardPresentation?: {
    cards: PublicCardPresentationsById;
    cardLanguage: CardLanguage;
  },
): string[] {
  assertDeckValidationIssues(validation);
  return validation.issues.map((issue) => {
    const id = issue.params.cardId;
    if (typeof id !== "number" || !cardPresentation) {
      return translate(issue.code, issue.params);
    }
    const { cards, cardLanguage } = cardPresentation;
    const card = cards[id];
    if (!card) return translate(issue.code, issue.params);
    if (!card.setId) throw new Error(`deck_validation_card_set_missing:${id}`);
    const title = requirePublicCardTitle(id, cards, cardLanguage);
    const setName = cardSetDisplayName(card.setId, cardLanguage);
    return translate(issue.code, {
      ...issue.params,
      cardId: `${title} (${setName})`,
    });
  });
}
