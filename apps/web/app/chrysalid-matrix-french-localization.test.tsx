import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  accessSource,
  fixture,
} from "../../../tests/chrysalid-matrix/remote-retinal-scan/fixture";
import { cardSpec } from "../../../packages/cards/src/specs/chrysalid-matrix/chrysalid_matrix_cm-c017_remote-retinal-scan.card-spec";
import { CardView } from "../features/cards/CardView";
import {
  CardImagePreferenceContext,
  CardTooltipSettingsContext,
  useCardDisplayText,
  useCardTooltipSettings,
} from "../features/cards/card-display-settings";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  CatalogCardPresentationsProvider,
  catalogCardPresentationsFor,
} from "../features/catalog/catalog-card-presentations";
import type { CatalogPresentationCard } from "../features/catalog/catalog-types";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { GET } from "./api/cards/catalog/presentation/route";

const id = 1017;
const url = "http://netgrid.local/api/cards/catalog/presentation";
const messages = { de, en, fr };
const title = cardSpec.identity.title;

async function getPresentation() {
  const response = GET(new Request(url));
  expect(response.status).toBe(200);
  const { cards } = (await response.json()) as {
    cards: CatalogPresentationCard[];
  };
  const entry = cards.find((card) => card.catalogCardId === id);
  expect(entry).toMatchObject({
    catalogCardId: id,
    title,
    setId: "chrysalid-matrix",
  });
  const french = entry!.localizations?.fr;
  expect(french?.title).toBeTruthy();
  expect(french?.title).not.toBe(title);
  expect(french?.rulesText).toBeTruthy();
  expect(french?.rulesText).not.toBe(cardSpec.text.rulesText);
  expect(french?.rulesText).toContain(french?.title);
  return {
    french: french!,
    presentations: catalogCardPresentationsFor([entry!]),
  };
}

function TooltipProbe() {
  const { language } = useCardTooltipSettings();
  const text = useCardDisplayText(id, title, cardSpec.text.rulesText, language);
  return (
    <output>
      {text.title}: {text.rulesText}
    </output>
  );
}

function escapeText(value: string) {
  return renderToStaticMarkup(<span>{value}</span>).slice(6, -7);
}

describe("Chrysalid Matrix French localization", () => {
  it("finds #1017 by its French title in the real catalog search", async () => {
    const { french } = await getPresentation();
    const response = GET(
      new Request(url + "?view=browse&q=" + encodeURIComponent(french.title)),
    );
    expect(response.status).toBe(200);
    const { cards } = await response.json();
    expect(cards).toContainEqual(expect.objectContaining({ catalogCardId: id }));
  });

  it("uses French text on a visible card independently of the tooltip and UI language", async () => {
    const { french, presentations } = await getPresentation();
    const known = {
      instanceId: "visible",
      definitionId: id,
      known: true,
      title,
      rulesText: cardSpec.text.rulesText,
      type: "upgrade" as const,
    };
    const html = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <CatalogCardPresentationsProvider value={presentations}>
          <CardImagePreferenceContext.Provider
            value={{
              cardLanguage: "fr",
              cardImageSourcePreference: "netgrid",
              showSetBadges: false,
            }}
          >
            <CardTooltipSettingsContext.Provider
              value={{ language: "en", mode: "simple", hoverOpenDelayMs: 1000 }}
            >
              <section data-visible>
                <CardView card={known} displayMode="text-card" />
              </section>
              <section data-hidden>
                <CardView
                  card={{ ...known, known: false }}
                  displayMode="text-card"
                />
              </section>
              <TooltipProbe />
            </CardTooltipSettingsContext.Provider>
          </CardImagePreferenceContext.Provider>
        </CatalogCardPresentationsProvider>
      </IntlProvider>,
    );
    const visible = html.split("</section>")[0]!;
    const hidden = html.split("</section>")[1]!;
    const tooltip = html.match(/<output>(.*?)<\/output>/)?.[1];
    expect(visible).toContain(escapeText(french.title));
    expect(visible).toMatch(/piratage|pirater/i);
    expect(hidden).not.toContain(escapeText(french.title));
    expect(hidden).not.toContain(title);
    expect(tooltip).toBe(escapeText(title + ": " + cardSpec.text.rulesText));
  });

  it.each([
    { locale: "de", cardLanguage: "fr", stop: /Zugende/ },
    { locale: "en", cardLanguage: "de", stop: /end of this turn/ },
    { locale: "fr", cardLanguage: "en", stop: /fin du tour/ },
  ] as const)(
    "uses $cardLanguage card names with $locale native chronicle copy for both players",
    async ({ locale, cardLanguage, stop }) => {
      const { french, presentations } = await getPresentation();
      const f = fixture("hq", "hq");
      const state = accessSource(f);
      const selectedTitle = {
        de: cardSpec.text.localizations.de.title,
        en: title,
        fr: french.title,
      }[cardLanguage];
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={cardLanguage}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(escapeText(selectedTitle));
        expect(html).toMatch(stop);
        expect(html).not.toContain(f.source);
        if (cardLanguage !== "fr") {
          expect(html).not.toContain(escapeText(french.title));
        }
      }
    },
  );
});
