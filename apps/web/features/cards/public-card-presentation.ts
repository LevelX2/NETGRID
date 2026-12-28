import { type CardDefinitionId } from "@netgrid/shared";
import type { CardTextLocalizations } from "../../i18n/card-rule-translations";
import type { CardLanguage } from "../settings/settings-model";
import { localizedCardTitle } from "./card-image-manifest";
export type PublicCardPresentation = {
  title: string;
  /** Title already resolved in the selected card language for this view. */
  displayTitle?: string;
  type?: string;
  setId?: string;
  /** Public rarity of this exact catalog edition, if provided. */
  rarityCode?: string;
  localizations?: CardTextLocalizations;
};

export type PublicCardPresentationsById = Readonly<
  Record<string, PublicCardPresentation>
>;

/**
 * Browser-safe lookup from the sanitized catalog DTO and, for a selected
 * language, registered display assets. Never consults a full card registry.
 */
export function publicCardTitle(
  definitionId: CardDefinitionId | undefined,
  presentationsById?: PublicCardPresentationsById,
  language?: CardLanguage,
  localizedTitle?: string,
): string | undefined {
  if (definitionId === undefined) return undefined;
  const presentation = presentationsById?.[definitionId];
  return (
    presentation?.displayTitle ??
    (language
      ? (presentation?.localizations?.[language]?.title ??
        localizedTitle ??
        localizedCardTitle(definitionId, language))
      : undefined) ??
    presentation?.title
  );
}

export function requirePublicCardTitle(
  definitionId: CardDefinitionId | undefined,
  presentationsById?: PublicCardPresentationsById,
  language?: CardLanguage,
): string {
  const title = publicCardTitle(definitionId, presentationsById, language);
  if (!title) throw new Error("choice_card_title_missing: " + definitionId);
  return title;
}

export function publicCardPresentation(
  definitionId: CardDefinitionId | undefined,
  presentationsById?: PublicCardPresentationsById,
): PublicCardPresentation | undefined {
  return definitionId === undefined
    ? undefined
    : presentationsById?.[definitionId];
}
