"use client";

import {
  createContext,
  createElement,
  useContext,
  type ReactNode,
} from "react";

import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import type { CatalogPresentationCard } from "./catalog-types";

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
  cards: readonly CatalogPresentationCard[],
): PublicCardPresentationsById {
  return Object.fromEntries(
    cards.map((card) => [
      card.catalogCardId,
      {
        title: card.title,
        type: card.type,
        setId: card.setId,
        ...(card.rarity ? { rarityCode: card.rarity.code } : {}),
        ...(card.localizations ? { localizations: card.localizations } : {}),
      },
    ]),
  );
}
