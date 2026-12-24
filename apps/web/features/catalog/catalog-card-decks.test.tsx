import names from "../../i18n/standard-deck-names.json";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import {
  catalogDeckLibrary,
  catalogDecksWithCard,
  type CatalogUsageDeck,
} from "./catalog-card-decks";
import { CatalogCardDecksDialog } from "./CatalogCardDecksDialog";
import type { EditableDeck } from "../decks/deck-table-model";
import type { StandardDeck } from "../account/account-deck-client";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const own: EditableDeck = {
  deckId: "own",
  deckVersion: "1",
  name: "Eigenes Deck",
  side: "runner",
  identityCardId: 587,
  cardPoolSnapshotId: "test",
  formatProfileId: "unlimited",
  cards: [{ cardId: 630, quantity: 3 }],
  createdAt: "2026-12-09",
  updatedAt: "2026-12-09",
};
const standard: StandardDeck = {
  standardDeckId: "standard_runner_umweg_uebers_archiv",
  version: "1",
  status: "active",
  name: "Standarddeck",
  side: "runner",
  identityCardId: 587,
  cardPoolSnapshotId: "test",
  formatProfileId: "unlimited",
  cards: [{ cardId: 630, quantity: 2 }],
  guideStatus: "missing",
};
const messages = { de, en, fr };
it("uses both libraries, keeps their identities and counts actual copies without changing them", () => {
  const source = structuredClone({ own, standard });
  const decks = catalogDeckLibrary([own], [standard], "de");
  expect(catalogDecksWithCard(630, decks, "de").map(({ id, name, kind, quantity }) => ({ id, name, kind, quantity }))).toEqual([
    { id: "own", name: "Eigenes Deck", kind: "own", quantity: 3 },
    {
      id: standard.standardDeckId,
      name: "Umweg übers Archiv",
      kind: "standard",
      quantity: 2,
    },
  ]);
  expect(catalogDecksWithCard(999999, decks, "de")).toEqual([]);
  expect(catalogDecksWithCard(587, decks, "de").map((d) => d.quantity)).toEqual(
    [1, 1],
  );
  expect({ own, standard }).toEqual(source);
});
it("keeps equally named decks distinct and sums duplicate card entries", () => {
  const decks: CatalogUsageDeck[] = [
    {
      id: "same",
      name: "Gleich",
      kind: "own",
      identityCardId: 587,
      cards: [
        { cardId: 630, quantity: 1 },
        { cardId: 630, quantity: 2 },
      ],
    },
    {
      id: "same",
      name: "Gleich",
      kind: "standard",
      identityCardId: 587,
      cards: [{ cardId: 630, quantity: 2 }],
    },
  ];
  expect(
    catalogDecksWithCard(630, decks, "de").map((d) => [d.kind, d.quantity]),
  ).toEqual([
    ["own", 3],
    ["standard", 2],
  ]);
});
it.each(["de", "en", "fr"] as const)(
  "renders deck names, quantities and explicit loading, failure and empty states in %s",
  (locale) => {
    const render = (status: "ready" | "loading" | "error", empty = false) =>
      renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
          onError={(e) => {
            throw e;
          }}
        >
          <CatalogCardDecksDialog
            cardTitle="Keil"
            status={status}
            decks={
              empty
                ? []
                : catalogDecksWithCard(
                    630,
                    catalogDeckLibrary([own], [standard], locale),
                    locale,
                  )
            }
            onDismiss={() => {}}
          />
        </IntlProvider>,
      );
    const html = render("ready");
    const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)]
      .map(([, row]) => [...row!.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)]
        .map(([, cell]) => cell!.replace(/<[^>]+>/g, "").trim()))
      .filter((cells) => cells.length > 0);
    expect(rows).toHaveLength(2);
    expect(rows.find((cells) => cells.includes("Eigenes Deck"))).toContain("3");
    expect(rows.find((cells) => cells.includes(names.standard_runner_umweg_uebers_archiv[locale]))).toContain("2");
    expect(html).toContain("aria-labelledby=");
    expect(html).toContain("Keil");
    expect(render("loading")).toContain('role="status"');
    expect(render("loading")).not.toContain("<table");
    expect(render("error")).toContain('role="alert"');
    expect(render("error")).not.toContain("Eigenes Deck");
    expect(render("ready", true)).toContain(
      messages[locale].Catalog.deckUsage.empty,
    );
  },
);
