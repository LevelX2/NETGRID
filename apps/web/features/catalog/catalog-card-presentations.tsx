"use client";

import { type CardDefinitionId } from "@netgrid/shared";
import {
  createContext,
  createElement,
  useContext,
  type ReactNode,
} from "react";

import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import type { CardTextLocalizations } from "../../i18n/card-rule-translations";

const EMPTY_CARD_PRESENTATIONS: PublicCardPresentationsById = {};

const CatalogCardPresentationsContext =
  createContext<PublicCardPresentationsById>(EMPTY_CARD_PRESENTATIONS);

export function CatalogCardPresentationsProvider({
  value,
  children,
}: {
  value: PublicCardPresentationsById;
  children: ReactNode;
}) {
  return createElement(CatalogCardPresentationsContext.Provider, {
    value,
    children,
  });
}

export function useCatalogCardPresentations(): PublicCardPresentationsById {
  return useContext(CatalogCardPresentationsContext);
}

export function catalogCardPresentationsFor(
  cards: readonly {
    catalogCardId: CardDefinitionId;
    title: string;
    type: string;
    localizations?: CardTextLocalizations;
  }[],
): PublicCardPresentationsById {
  return Object.fromEntries(
    cards.map((card) => [
      card.catalogCardId,
      {
        title: card.title,
        type: card.type,
        ...(card.localizations ? { localizations: card.localizations } : {}),
      },
    ]),
  );
}
