"use client";

import type { DeckValidationResult } from "@netgrid/decks";
import { useTranslations } from "use-intl/react";
import { localizedDeckValidationIssues } from "../../i18n/deck-validation";
import { useCardImagePreference } from "../cards/card-display-settings";
import { useCatalogCardPresentations } from "../catalog/catalog-card-presentations";

export function useDeckValidationIssues() {
  const translate = useTranslations("Decks.issues");
  const cards = useCatalogCardPresentations();
  const { cardLanguage } = useCardImagePreference();
  return (validation: DeckValidationResult) =>
    localizedDeckValidationIssues(validation, translate, {
      cards,
      cardLanguage,
    });
}
