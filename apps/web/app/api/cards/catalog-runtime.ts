import {
  assertCatalogPayloadSafe,
  catalogCardIsUnique,
  searchCatalog,
} from "@netgrid/catalog";
import {
  TEST_CARD_SET_ID,
  testCardsEnabledFromEnvironment,
} from "@netgrid/shared";

import type {
  CatalogBrowseCard,
  CatalogBrowseList,
  CatalogBrowseSearch,
  CatalogCardList,
  CatalogDeckCard,
  CatalogPresentationCard,
} from "../../../features/catalog/catalog-types";
import { createRuntimeCardPool } from "../card-pool-runtime";

const catalogRuntimes = new Map<
  boolean,
  ReturnType<typeof createRuntimeCardPool>
>();

export function createCatalogRuntime() {
  const testCardsEnabled = testCardsEnabledFromEnvironment(process.env);
  let runtime = catalogRuntimes.get(testCardsEnabled);
  if (!runtime) {
    runtime = createRuntimeCardPool({
      excludedSetIds: testCardsEnabled ? [] : [TEST_CARD_SET_ID],
    });
    catalogRuntimes.set(testCardsEnabled, runtime);
  }
  return runtime;
}

export function catalogBrowseResponse(query: string) {
  const { snapshot, validation, catalogIndex } = createCatalogRuntime();
  if (!validation.ok) return invalidCatalog();

  if (query) {
    return safeCatalogPayload({
      cards: searchCatalog(catalogIndex, { q: query }).map(
        ({ catalogCardId }) => ({
          catalogCardId,
        }),
      ),
    } satisfies CatalogBrowseSearch);
  }

  return safeCatalogPayload({
    cards: snapshot.cards
      .filter((card) => card.type !== "identity")
      .map((card): CatalogBrowseCard => {
        const localizedTitles = Object.fromEntries(
          Object.entries(card.localizations ?? {})
            .filter(([, text]) => text.title !== card.title)
            .map(([locale, text]) => [locale, text.title]),
        );
        return {
          catalogCardId: card.catalogCardId,
          title: card.title,
          side: card.side,
          type: card.type,
          subtypes: card.subtypes,
          setId: card.setId,
          ...(catalogCardIsUnique(card.catalogCardId) ? { unique: true } : {}),
          ...(Object.keys(localizedTitles).length ? { localizedTitles } : {}),
          ...(card.rarity ? { rarity: { code: card.rarity.code } } : {}),
        };
      }),
    filters: {
      sides: catalogIndex.filters.sides,
      types: catalogIndex.filters.types,
    },
  } satisfies CatalogBrowseList);
}

export function catalogPresentationResponse() {
  const { snapshot, validation } = createCatalogRuntime();
  if (!validation.ok) return invalidCatalog();
  return safeCatalogPayload({
    cards: snapshot.cards.map(
      ({ catalogCardId, title, type, setId, localizations }) => ({
        catalogCardId,
        title,
        type,
        setId,
        ...(localizations ? { localizations } : {}),
      }),
    ),
  } satisfies CatalogCardList<CatalogPresentationCard>);
}

export function catalogDeckCardsResponse() {
  const { snapshot, validation } = createCatalogRuntime();
  if (!validation.ok) return invalidCatalog();
  const cards = snapshot.cards.map(
    (card): CatalogDeckCard => ({
      catalogCardId: card.catalogCardId,
      title: card.title,
      side: card.side,
      type: card.type,
      subtypes: card.subtypes,
      unique: catalogCardIsUnique(card.catalogCardId),
      faction: card.faction,
      setId: card.setId,
      setName: card.setName,
      collectorNumber: card.collectorNumber,
      ...(card.rarity ? { rarity: card.rarity } : {}),
      text: card.text,
      numeric: card.numeric,
      statuses: {
        catalog_ready: card.statuses.catalog_ready,
        playable: card.statuses.playable,
        deck_legal: card.statuses.deck_legal,
      },
    }),
  );
  return safeCatalogPayload({ cards });
}

export function invalidCatalog() {
  return safeCatalogError(
    500,
    "catalog_invalid",
    "Katalogdaten sind ungültig.",
  );
}

export function safeCatalogPayload(payload: unknown) {
  const safety = assertCatalogPayloadSafe(payload);
  if (!safety.ok)
    return safeCatalogError(
      500,
      "catalog_payload_unsafe",
      "Katalogantwort wurde aus Sicherheitsgründen blockiert.",
    );
  return { status: 200, body: payload };
}

export function safeCatalogError(
  status: number,
  code: string,
  message: string,
) {
  return { status, body: { error: { code, message } } };
}
