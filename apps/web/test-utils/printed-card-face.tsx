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
    en: { sha256: string };
  },
  cardLanguage: "de" | "en",
  kind:
    | "asset"
    | "operation"
    | "ice"
    | "agenda"
    | "upgrade"
    | "hardware"
    | "program"
    | "event",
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
      cardId={entry.cardId}
      title={entry.title.en}
      cardType={kind}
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
        known: true,
        setShortLabel: entry.sourceSetId,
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
    const url = new URL(sources[0]!, "http://netgrid.local");
    expect(url.pathname).toBe("/api/card-images/" + entry.cardId);
    expect(url.searchParams.get(cardLanguage === "en" ? "v" : "skin")).toBe(
      cardLanguage === "en" ? entry.en.sha256 : "de",
    );
  }
  const html = deck + game;
  expect(html).not.toContain('class="cardImageSetBadge"');
  expect(html).not.toContain('class="cardTitle"');
  expect(html).not.toContain('class="cardRulesPreview"');
}
