import { markupText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  beginRun,
  fixture,
  select,
} from "../../../tests/maintenance-window/reactive-trace/fixture";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r16_phantom-transmitter.card-spec";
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

const id = 644;
const url = "http://netgrid.local/api/cards/catalog/presentation";
const messages = { de, en, fr };
const title = cardSpec.identity.title;

let presentation:
  | Promise<Awaited<ReturnType<typeof loadPresentation>>>
  | undefined;
function getPresentation() {
  return (presentation ??= loadPresentation());
}

async function loadPresentation() {
  const response = GET(new Request(url));
  expect(response.status).toBe(200);
  const { cards } = (await response.json()) as {
    cards: CatalogPresentationCard[];
  };
  const entry = cards.find((card) => card.catalogCardId === id);
  expect(entry).toMatchObject({
    catalogCardId: id,
    title,
    setId: "maintenance-window",
  });
  const french = entry!.localizations?.fr;
  expect(french?.title).toBeTruthy();
  expect(french?.title).not.toBe(title);
  expect(french?.rulesText).toBeTruthy();
  expect(french?.rulesText).not.toBe(cardSpec.text.rulesText);
  expect(french?.rulesText).toMatch(
    /même si «\s*Piaule de secours\s*» est active/,
  );
  expect(french?.rulesText).not.toContain("Crash Space");
  return {
    french: french!,
    presentations: catalogCardPresentationsFor(
      cards.filter(
        (card) => card.catalogCardId === id || card.catalogCardId === 461,
      ),
    ),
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

describe("Maintenance Window French localization", () => {
  it("publishes explicit French text for all 166 pinned printings with distinct titles", async () => {
    const response = GET(new Request(url));
    expect(response.status).toBe(200);
    const { cards } = (await response.json()) as {
      cards: CatalogPresentationCard[];
    };
    const set = cards.filter((card) => card.setId === "maintenance-window");
    const range = (start: number, end: number) =>
      Array.from({ length: end - start + 1 }, (_, index) => start + index);
    expect(set.map((card) => card.catalogCardId).sort((a, b) => a - b)).toEqual(
      [622, ...range(624, 734), ...range(1216, 1257), ...range(1316, 1327)],
    );
    const normalize = (title: string) =>
      title
        .normalize("NFD")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
    for (const card of set) {
      const french = card.localizations?.fr;
      expect(french?.title?.trim(), String(card.catalogCardId)).toBeTruthy();
      expect(
        french?.rulesText?.trim(),
        String(card.catalogCardId),
      ).toBeTruthy();
      const others = cards.filter(
        (other) =>
          other.catalogCardId !== card.catalogCardId &&
          normalize(other.localizations?.fr?.title ?? other.title) ===
            normalize(french!.title!),
      );
      expect(
        others.map((other) => other.catalogCardId),
        french?.title,
      ).toEqual([]);
    }
  });

  it("finds #644 by its French title in the real catalog search", async () => {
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
      type: "hardware" as const,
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
    const tooltip = html.match(/<output>(.*?)<\/output>/s)?.[1];
    expect(visible).toContain(escapeText(french.title));
    expect(visible).toMatch(/Piaule de secours/i);
    expect(hidden).not.toContain(escapeText(french.title));
    expect(hidden).not.toContain(title);
    expect(tooltip).toBe(escapeText(title + ": " + cardSpec.text.rulesText));
  });

  it.each([
    { locale: "de", cardLanguage: "fr", stop: /Aufspürversuch.*erfolglos/i },
    { locale: "en", cardLanguage: "de", stop: /unsuccessfully/i },
    { locale: "fr", cardLanguage: "en", stop: /sans succès/i },
  ] as const)(
    "uses $cardLanguage card names with $locale native chronicle copy for both players",
    async ({ locale, cardLanguage, stop }) => {
      const { french, presentations } = await getPresentation();
      const f = fixture(461, true);
      const trace = beginRun(f);
      const option = trace.pendingChoice!.options.find(
        (choice) => choice.value === f.transmitter,
      );
      expect(option).toBeDefined();
      const state = select(trace, option!.id);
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
        expect(markupText(html)).toMatch(stop);
        const privateIds =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const hidden of privateIds)
          expect(html).not.toContain('"' + hidden + '"');
        if (cardLanguage !== "fr") {
          expect(html).not.toContain(escapeText(french.title));
        }
      }
    },
  );
});
