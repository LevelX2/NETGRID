import type { CardDefinitionId } from "@netgrid/shared";

import { publicCardTitle, type PublicCardPresentationsById } from "../../app/public-card-presentation";
import { cardRulesText } from "../../i18n/card-rule-translations";
import type { CardLanguage } from "../settings/settings-model";

/** Only resolve identities already visible to the player. */
export function resolveCardDisplayText(
  cardId: CardDefinitionId | undefined | null,
  englishTitle: string,
  englishRulesText: string,
  language: CardLanguage,
  presentations: PublicCardPresentationsById,
): { title: string; rulesText: string } {
  const presentation = cardId ? presentations[cardId] : undefined;
  const localizations = presentation?.localizations;
  return {
    title:
      publicCardTitle(cardId ?? undefined, presentations, language) ??
      englishTitle,
    rulesText: cardRulesText({
      definitionId: cardId,
      englishRulesText,
      locale: language,
      ...(localizations ? { localizations } : {}),
    }),
  };
}

export function matchesCardTextSearch(
  query: string,
  ...texts: string[]
): boolean {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replaceAll("ß", "ss")
      // Subtypes are stored as "black-ops" and "black_ops".
      .replace(/[-_\s]+/g, " ");
  const terms = normalize(query).split(" ").filter(Boolean);
  const haystack = normalize(texts.join(" "));
  return terms.every((term) => haystack.includes(term));
}
