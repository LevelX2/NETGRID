import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { APP_LOCALES } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import {
  normalizeCardLanguage,
  type CardLanguage,
} from "../settings/settings-model";
import { CardImage } from "./card-image-service";
import { CardView } from "./CardView";
import { DeckCardThumb } from "../decks/DeckCardThumb";
import {
  CardImagePreferenceContext,
  CardTooltipSettingsContext,
  useCardTooltipSettings,
  useCardDisplayText,
  usePreferredCardImageSource,
} from "./card-display-settings";

const messages = { de, en, fr };
const ruleExcerpt = {
  de: "Deine maximale Handgröße",
  en: "Your maximum hand size",
  fr: "taille maximale de votre main",
};
const presentation = {
  title: "Hot-Plug Bay",
  localizations: {
    de: {
      title: "Wechselschacht",
      rulesText: "Deine maximale Handgröße ist um 1 erhöht.",
    },
    fr: {
      title: "Baie de branchement à chaud",
      rulesText: "+1 à la taille maximale de votre main.",
    },
  },
};

function TooltipProbe() {
  const { language } = useCardTooltipSettings();
  const { src } = usePreferredCardImageSource(650, language);
  const { title, rulesText } = useCardDisplayText(
    650,
    presentation.title,
    "Your maximum hand size is increased by 1.",
    language,
  );
  return (
    <output data-tooltip-src={src}>
      <CardImage src={src} />
      {title}: {rulesText}
    </output>
  );
}

describe("independent interface, card and tooltip languages", () => {
  it.each(["netgrid", "personal"] as const)(
    "keeps %s preference but requests only NETGRID images without a local pack",
    (cardImageSourcePreference) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale="fr" messages={fr} timeZone="UTC">
          <CardImagePreferenceContext.Provider
            value={{
              cardLanguage: "de",
              cardImageSourcePreference,
              showSetBadges: true,
            }}
          >
            <CardTooltipSettingsContext.Provider
              value={{ language: "en", mode: "image", hoverOpenDelayMs: 1000 }}
            >
              <CardView
                card={{
                  instanceId: "visible",
                  definitionId: 650,
                  known: true,
                  title: "Hot-Plug Bay",
                  type: "hardware",
                }}
                displayMode="placeholder"
              />
              <DeckCardThumb
                cardId={650}
                title="Hot-Plug Bay"
                cardType="hardware"
              />
              <TooltipProbe />
            </CardTooltipSettingsContext.Provider>
          </CardImagePreferenceContext.Provider>
        </IntlProvider>,
      );
      // The tooltip first selects a source. CardImage resolves it for this device.
      const requested = html.match(/data-tooltip-src="([^"]+)"/)?.[1];
      expect(requested).toBeDefined();
      expect(
        new URL(requested!.replaceAll("&amp;", "&"), "http://netgrid.local")
          .searchParams.get("source"),
      ).toBe(cardImageSourcePreference);
      const urls = Array.from(
        html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g),
        (match) =>
          new URL(match[1]!.replaceAll("&amp;", "&"), "http://netgrid.local"),
      );
      const cardUrls = urls.filter(url => url.pathname.startsWith("/api/card-images/"));
      expect(cardUrls).toHaveLength(3);
      for (const url of cardUrls) {
        expect(url.pathname).toBe("/api/card-images/650");
        expect(url.searchParams.get("source")).toBe("netgrid");
      }
      expect(cardUrls.map((url) => url.searchParams.get("skin"))).toEqual([
        "de",
        "de",
        null,
      ]);
    },
  );

  for (const interfaceLanguage of APP_LOCALES) {
    for (const cardLanguage of APP_LOCALES) {
      it.each(APP_LOCALES)(
        `keeps ${interfaceLanguage} UI, ${cardLanguage} cards and %s tooltips independent`,
        (tooltipLanguage) => {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={interfaceLanguage}
              messages={messages[interfaceLanguage]}
              timeZone="UTC"
            >
              <CatalogCardPresentationsProvider value={{ 650: presentation }}>
                <CardImagePreferenceContext.Provider
                  value={{
                    cardImageSourcePreference: "netgrid",
                    cardLanguage,
                    showSetBadges: true,
                  }}
                >
                  <CardTooltipSettingsContext.Provider
                    value={{
                      language: tooltipLanguage,
                      mode: "image",
                      hoverOpenDelayMs: 1000,
                    }}
                  >
                    <CardView
                      card={{
                        instanceId: "visible",
                        definitionId: 650,
                        title: presentation.title,
                        rulesText: "Your maximum hand size is increased by 1.",
                        known: true,
                        type: "hardware",
                      }}
                      displayMode="text-card"
                    />
                    <TooltipProbe />
                  </CardTooltipSettingsContext.Provider>
                </CardImagePreferenceContext.Provider>
              </CatalogCardPresentationsProvider>
            </IntlProvider>,
          );
          const [cardHtml, tooltipHtml] = html.split("<output");
          expect(cardHtml).toContain(ruleExcerpt[cardLanguage]);
          expect(cardHtml).toContain(
            {
              de: "Wechselschacht",
              en: "Hot-Plug Bay",
              fr: "Baie de branchement à chaud",
            }[cardLanguage],
          );
          expect(tooltipHtml).toContain(ruleExcerpt[tooltipLanguage]);
          expect(tooltipHtml).toContain(
            {
              de: "Wechselschacht",
              en: "Hot-Plug Bay",
              fr: "Baie de branchement à chaud",
            }[tooltipLanguage],
          );
          const src = tooltipHtml!.match(/data-tooltip-src="([^"]+)"/)![1]!;
          expect(
            new URL(src, "http://netgrid.local").searchParams.get("skin"),
          ).toBe(tooltipLanguage === "en" ? null : tooltipLanguage);
        },
      );
    }
  }

  it("keeps missing preferences English and accepts all three explicit choices", () => {
    for (const value of [undefined, null, false, true, "unknown"])
      expect(normalizeCardLanguage(value)).toBe("en");
    for (const value of APP_LOCALES)
      expect(normalizeCardLanguage(value)).toBe(value);
  });

  it.each(APP_LOCALES)(
    "does not reveal a hidden card through %s text or images",
    (language: CardLanguage) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale="en" messages={en} timeZone="UTC">
          <CatalogCardPresentationsProvider value={{ 650: presentation }}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: language,
                showSetBadges: true,
              }}
            >
              <CardView
                card={{ instanceId: "hidden", definitionId: 650, known: false }}
                displayMode="text-card"
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).not.toContain("Wechselschacht");
      expect(html).not.toContain("Hot-Plug Bay");
      expect(html).not.toContain("/api/card-images/650");
      expect(html).not.toContain("maximale Handgröße");
    },
  );
});
