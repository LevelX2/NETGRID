import type { CardType } from "@netgrid/shared";
import type { ReactElement } from "react";
import { expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import en from "../messages/en.json";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { CardView } from "../features/cards/CardView";
import { DeckCardThumb } from "../features/decks/DeckCardThumb";
export function expectPrintedCardFaces(
  entry: {
    cardId: number;
    title: { en: string };
    sourceSetId: string;
    subtypes?: string[];
    frame?: { subtype?: string; id: string };
    en: { sha256: string };
  },
  cardLanguage: "de" | "en" | "fr",
  kind: CardType,
) {
  const renderFace = (face: ReactElement) =>
    renderToStaticMarkup(
      <IntlProvider locale="en" messages={en} timeZone="UTC">
        <CardImagePreferenceContext.Provider
          value={{
            cardLanguage,
            cardImageSourcePreference: "netgrid",
            showSetBadges: true,
          }}
        >
          {face}
        </CardImagePreferenceContext.Provider>
      </IntlProvider>,
    );
  const deck = renderFace(
    <DeckCardThumb
      setId={entry.sourceSetId}
      cardId={entry.cardId}
      title={entry.title.en}
      cardType={kind}
      subtypes={entry.subtypes}
      rulesText="Already printed"
    />,
  );
  const game = renderFace(
    <CardView
      card={{
        instanceId: "visible",
        definitionId: entry.cardId,
        title: entry.title.en,
        type: kind,
        ...(entry.subtypes ? { subtypes: entry.subtypes } : {}),
        known: true,
        setId: entry.sourceSetId,
        rulesText: "Already printed",
      }}
      displayMode="placeholder"
    />,
  );
  for (const markup of [deck, game]) {
    const sources = Array.from(
      markup.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g),
      (m) => m[1]!.replaceAll("&amp;", "&"),
    ).filter((src) => src.startsWith("/api/card-images/"));
    expect(sources).toHaveLength(1);
    if (entry.cardId === 115) expect(markup).toContain('data-short-art="true"');
    const url = new URL(sources[0]!, "http://netgrid.local");
    expect(url.pathname).toBe("/api/card-images/" + entry.cardId);
    expect(url.searchParams.get(cardLanguage === "en" ? "v" : "skin")).toBe(
      cardLanguage === "en" ? entry.en.sha256 : cardLanguage,
    );
  }
  const html = deck + game;
  expectDeckAndGameSetSymbols(html, entry.sourceSetId);
  if (entry.frame?.subtype) {
    for (const markup of [deck, game]) {
      expect(markup.includes('data-split-ice="true"')).toBe(
        entry.frame.subtype === "wall" || entry.frame.subtype === "code_gate",
      );
    }
  }
  expect(html).not.toContain('class="cardTitle"');
  expect(html).not.toContain('class="cardRulesPreview"');
}

export function expectDeckAndGameSetSymbols(html: string, setId: string) {
  const symbol = `data-set-symbol="${setId}"`;
  expect(html.match(/data-set-symbol="[^"]+"/g)).toEqual([symbol, symbol]);
}
