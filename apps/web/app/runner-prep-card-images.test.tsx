import { expectDeckAndGameSetSymbols } from "../test-utils/printed-card-face";
import { validateFullCardImage } from "@netgrid/card-images/full-card-encoding";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import type { PublicGameEvent } from "@netgrid/shared";
import { runnerPrepCardImageData } from "@netgrid/runtime-data/display-assets";
import {
  cardImageLanguage,
  fullCardImageAsset,
  localizedCardTitle,
} from "./card-image-manifest";
import { localCardImageUrl } from "../features/cards/card-image-service";
import { CardView } from "../features/cards/CardView";
import { DeckCardThumb } from "../features/decks/DeckCardThumb";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { lookupCardImage } from "./api/card-images/card-image-lookup";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { chronicleContextByEventId } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const cards = createRuntimeCardsById();
const messages = { de, en, fr };
describe("old-set Preps are complete bilingual NETGRID faces", () => {
  it("covers exactly the 80 registered Preps and serves both actual image editions", async () => {
    const expected = Object.values(cards).filter(
      (c) =>
        ["originalset-v1", "proteus", "classic"].includes(c.setId) &&
        c.type === "event",
    );
    expect(
      runnerPrepCardImageData.cards.map((c) => c.cardId).sort((a, b) => a - b),
    ).toEqual(expected.map((c) => c.catalogCardId).sort((a, b) => a - b));
    expect(expected).toHaveLength(80);
    for (const entry of runnerPrepCardImageData.cards) {
      const card = cards[entry.cardId]!;
      expect(entry.printingId).toBe(card.printingId);
      expect(entry.title).toEqual({
        en: card.title,
        de: card.localizations!.de!.title,
        fr: card.localizations?.fr?.title ?? card.title,
      });
      const artwork = readFileSync(
        new URL(
          `../../../data/card-assets/runner-preps/${entry.artwork.file}`,
          import.meta.url,
        ),
      );
      expect(createHash("sha256").update(artwork).digest("hex")).toBe(
        entry.artwork.sha256,
      );
      for (const language of ["de", "en"] as const) {
        const face = entry[language];
        expect(cardImageLanguage(entry.cardId, language)).toBe(language);
        expect(fullCardImageAsset(entry.cardId, language)).toMatchObject({
          printingId: entry.printingId,
          file: face.file,
          sha256: face.sha256,
        });
        const url = localCardImageUrl(entry.cardId, { language })!;
        const result = await lookupCardImage(
          String(entry.cardId),
          new URL(url, "http://netgrid.local").href,
        );
        expect(result).toMatchObject({
          kind: "generated",
          printingId: entry.printingId,
          relativePath: face.file,
          contentHash: face.sha256,
          versioned: true,
        });
        const bytes = readFileSync(result!.absolutePath);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(
          face.sha256,
        );
        await validateFullCardImage(bytes);
        expect(face.layout.ruleFont).toBeGreaterThanOrEqual(28);
        expect(face.layout.bottom).toBeLessThanOrEqual(face.layout.limit);
      }
      expect(cardImageLanguage(entry.cardId, "fr")).toBe("fr");
      expect(localizedCardTitle(entry.cardId, "de")).toBe(entry.title.de);
    }
  }, 30_000);
  it("shows one set symbol per face without duplicating printed frames or names", () => {
    for (const entry of runnerPrepCardImageData.cards)
      for (const cardLanguage of ["de", "en"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale="de" messages={de} timeZone="UTC">
            <CardImagePreferenceContext.Provider
              value={{
                cardLanguage,
                cardImageSourcePreference: "netgrid",
                showSetBadges: true,
              }}
            >
              <DeckCardThumb
                setId={entry.sourceSetId}
                cardId={entry.cardId}
                title={entry.title.en}
                cardType="event"
                rulesText="Already printed"
              />
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: entry.cardId,
                  title: entry.title.en,
                  type: "event",
                  known: true,
                  setId: entry.sourceSetId,
                  rulesText: "Already printed",
                }}
                displayMode="placeholder"
              />
            </CardImagePreferenceContext.Provider>
          </IntlProvider>,
        );
        const images = html.match(/<img\b[^>]*>/g) ?? [];
        expect(images).toHaveLength(2);
        for (const image of images) {
          expect(image).toContain(`/api/card-images/${entry.cardId}?`);
          expect(image).toContain(`v=${entry[cardLanguage].sha256}`);
        }
        expectDeckAndGameSetSymbols(html, entry.sourceSetId);
        expect(html).not.toContain('class="cardTitle"');
        expect(html).not.toContain('class="cardRulesPreview"');
      }
  });
  it("uses the displayed card name in the visible chronicle in every UI language and both player views", () => {
    for (const entry of runnerPrepCardImageData.cards)
      for (const locale of ["de", "en", "fr"] as const)
        for (const cardLanguage of ["de", "en"] as const)
          for (const viewer of ["runner", "corp"] as const) {
            const event: PublicGameEvent = {
              eventId: 1,
              type: "play_event",
              stateVersionBefore: 1,
              stateVersionAfter: 2,
              stateHashAfter: "fnv1a:presentation",
              publicPayload: {
                actor: "runner",
                actionType: "play_event",
                cardDefinitionId: entry.cardId,
                title: entry.title.en,
              },
            };
            const translate = createTranslator({
              locale,
              messages: messages[locale],
              namespace: "Chronicle",
            }) as unknown as ChronicleTranslate;
            const localizations = cards[entry.cardId]?.localizations;
            if (!localizations?.de)
              throw Error(
                `Missing canonical Prep translation: ${entry.cardId}`,
              );
            const context = chronicleContextByEventId(
              [event],
              {},
              {
                cardLanguage,
                cardPresentationsById: {
                  [entry.cardId]: {
                    title: entry.title.en,
                    type: "event",
                    localizations,
                  },
                },
                translate,
              },
            )[1]!;
            const result = formatChronicleEvent(event, viewer, {
              ...context,
              translate,
            });
            expect(result.cardTitle).toBe(entry.title[cardLanguage]);
            expect(result.title).toContain(entry.title[cardLanguage]);
          }
  });
});
