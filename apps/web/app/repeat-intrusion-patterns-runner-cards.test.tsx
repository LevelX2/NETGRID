import { markupText, markupAttributes } from "../test-utils/markup";
import { expectDeckAndGameSetSymbols } from "../test-utils/printed-card-face";
import { getPublicCardView } from "@netgrid/cards/server";
import { repeatIntrusionPatternsCardImageData } from "@netgrid/runtime-data/display-assets";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { CardView } from "../features/cards/CardView";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { DeckCardThumb } from "../features/decks/DeckCardThumb";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { cardImageLanguage, fullCardImageAsset } from "./card-image-manifest";

const messages = { de, en, fr };

describe("Repeat Intrusion Patterns Runner card faces", () => {
  it.each([
    { cardId: 1198, number: "r021", type: "event" as const },
    { cardId: 1199, number: "r022", type: "event" as const },
    { cardId: 1167, number: "c067", type: "asset" as const },
    { cardId: 1173, number: "c073", type: "upgrade" as const },
    { cardId: 1211, number: "r034", type: "event" as const },
    { cardId: 1258, number: "r054", type: "resource" as const },
  ])(
    "binds $cardId to its published deck and game images in DE/EN/FR",
    ({ cardId, number, type }) => {
      const entry = repeatIntrusionPatternsCardImageData.cards.find(
        (card) => card.cardId === cardId,
      );
      expect(entry).toBeDefined();
      expect(entry!.printingId).toBe(`repeat_intrusion_patterns_rip-${number}`);
      for (const locale of ["de", "en", "fr"] as const) {
        const language = cardImageLanguage(cardId, locale);
        expect(language).toBe(locale);
        const asset = fullCardImageAsset(cardId, language);
        expect(asset).toMatchObject({
          printingId: entry!.printingId,
          file: entry![locale].file,
          sha256: entry![locale].sha256,
        });
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(error) => {
              throw error;
            }}
          >
            <CardImagePreferenceContext.Provider
              value={{
                cardLanguage: locale,
                cardImageSourcePreference: "netgrid",
                showSetBadges: true,
              }}
            >
              <DeckCardThumb
                setId="repeat-intrusion-patterns"
                cardId={cardId}
                title={entry!.title.en}
                cardType={type}
                rulesText="Already printed in the complete face"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: cardId,
                  title: entry!.title.en,
                  type,
                  known: true,
                  setId: "repeat-intrusion-patterns",
                  rulesText: "Already printed in the complete face",
                }}
                displayMode="placeholder"
              />
            </CardImagePreferenceContext.Provider>
          </IntlProvider>,
        );
        const sources = markupAttributes(html, "img", "src").filter((source) =>
          source.startsWith("/api/card-images/"),
        );
        expect(sources).toHaveLength(2);
        for (const source of sources) {
          const url = new URL(source, "http://netgrid.local");
          expect(url.pathname).toBe(`/api/card-images/${cardId}`);
          expect(url.searchParams.get("v")).toBe(asset!.sha256);
          expect(url.searchParams.get("skin")).toBe(
            locale === "en" ? null : locale,
          );
        }
        expectDeckAndGameSetSymbols(html, "repeat-intrusion-patterns");
        expect(markupText(html)).not.toContain(
          "Already printed in the complete face",
        );
      }
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "presents Derek's canonical resource subtypes in %s",
    (locale) => {
      const card = getPublicCardView(1258);
      if (!card) throw Error("Missing active Derek card");
      expect([...card.subtypes].sort()).toEqual(["cyberpunk", "solo"]);
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Cards.classification",
        onError: (error) => {
          throw error;
        },
      });
      const line = formatCardTypeLine(
        { type: card.cardType, subtypes: card.subtypes },
        translate,
        locale,
      );
      for (const word of [
        locale === "en" ? "Resource" : "Ressource",
        "Cyberpunk",
        "Solo",
      ])
        expect(line).toMatch(new RegExp(`\\b${word}\\b`, "i"));
    },
  );
});
