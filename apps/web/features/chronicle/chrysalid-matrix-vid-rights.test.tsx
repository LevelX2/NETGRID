import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { paid } from "../../../../tests/chrysalid-matrix/vid-rights/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
const messages = { de, en, fr };
const presentations = {
  1069: {
    title: "Vid Rights",
    type: "event",
    localizations: { de: { title: "Videorechte", rulesText: "" } },
  },
};
const f = paid();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows two removed Bad Publicity and six awarded credits to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) => e.publicPayload.badPublicityTradeResolved === true,
    )!;
    expect(event.publicPayload).toMatchObject({
      badPublicityTradeCreditsGained: 6,
      badPublicityTradeRemoved: 2,
    });
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    const text = markupText(html).replace(/\s+/gu, " ");
    expect(text).toContain(locale === "de" ? "Videorechte" : "Vid Rights");
    expect(text).toContain(
      {
        de: "Schlechte Publicity entfernt: 2. Erhaltene Credits: 6",
        en: "Bad Publicity removed: 2. Credits gained: 6",
        fr: "mauvaise publicité retirée : 2. Crédits gagnés : 6",
      }[locale],
    );
  },
);
