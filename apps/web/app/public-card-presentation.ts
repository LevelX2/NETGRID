import { type CardDefinitionId } from "@netgrid/shared";
import type { CardTextLocalizations } from "../i18n/card-rule-translations";
export type PublicCardPresentation = {
  title: string;
  type?: string;
  localizations?: CardTextLocalizations;
};

export type PublicCardPresentationsById = Readonly<
  Record<string, PublicCardPresentation>
>;

/**
 * Browser-safe presentation lookup. Values must come from the sanitized
 * catalog DTO; missing presentation data stays missing instead of consulting
 * a full card-definition registry.
 */
export function publicCardTitle(
  definitionId: CardDefinitionId | undefined,
  presentationsById?: PublicCardPresentationsById,
): string | undefined {
  return definitionId === undefined
    ? undefined
    : presentationsById?.[definitionId]?.title;
}

export function publicCardPresentation(
  definitionId: CardDefinitionId | undefined,
  presentationsById?: PublicCardPresentationsById,
): PublicCardPresentation | undefined {
  return definitionId === undefined
    ? undefined
    : presentationsById?.[definitionId];
}
