import { SELECTABLE_CARD_SETS } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardSetSymbol } from "../cards/CardSetSymbol";
import { CardImageSkinSettings } from "./OptionsPanel";
import { normalizeCardImageSourcePreference } from "./settings-model";

describe("preferred card image source", () => {
  it("defaults an unset preference to NETGRID and preserves an explicit personal choice", () => {
    for (const value of [undefined, null, false, "unknown", "netgrid"])
      expect(normalizeCardImageSourcePreference(value)).toBe("netgrid");
    expect(normalizeCardImageSourcePreference("personal")).toBe("personal");
  });

  it("gives each selectable set a distinct drawing without relying on color", () => {
    const drawings = SELECTABLE_CARD_SETS.map(({ setId }) => {
      const icon = renderToStaticMarkup(<CardSetSymbol setId={setId} />);
      expect(icon).toContain("<path");
      return icon.match(/<path[^>]+>/g)?.join("");
    });
    expect(new Set(drawings).size).toBe(SELECTABLE_CARD_SETS.length);
  });

  for (const locale of ["de", "en", "fr"] as const) {
    const messages = { de, en, fr }[locale];
    it.each(["netgrid", "personal"] as const)(
      `offers both image sources in ${locale} and displays the saved %s selection`,
      (cardImageSourcePreference) => {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <CardImageSkinSettings
              cardLanguage="fr"
              cardImageSourcePreference={cardImageSourcePreference}
              showSetBadges
              onCardLanguage={() => {}}
              onCardImageSourcePreference={() => {}}
              onShowSetBadges={() => {}}
            />
          </IntlProvider>,
        );
        for (const set of SELECTABLE_CARD_SETS) {
          expect(html).toContain(`data-set-symbol="${set.setId}"`);
          expect(html).toContain(set.displayNames[locale]);
        }
        expect(html).toContain(messages.Settings.cardImages.preferredSource);
        expect(html).toContain(messages.Settings.cardImages.preferNetgrid);
        expect(html).toContain(messages.Settings.cardImages.preferPersonal);
        expect(html).toContain(
          cardImageSourcePreference === "personal"
            ? messages.Settings.cardImages.sourceHelp
            : messages.Settings.cardImages.netgridHelp,
        );
        expect(html).toContain(
          `<option value="${cardImageSourcePreference}" selected="">`,
        );
        expect(html).toContain('<option value="fr" selected="">');
      },
    );
  }
});
