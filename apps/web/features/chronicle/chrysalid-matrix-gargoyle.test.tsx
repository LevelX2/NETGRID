import { getPlayerView } from "../../../../packages/engine/src/index";
import { moved } from "../../../../tests/chrysalid-matrix/gargoyle/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1028: {
    title: "Gargoyle",
    type: "ice",
    localizations: { de: { title: "Wasserspeier", rulesText: "" } },
  },
};
const f = moved();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the actual CM-C028 move and reveal without a rez to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(f.after, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.runStartSelfIceMoved === true,
    );
    expect(receipt?.publicPayload.runStartSelfIceRevealed).toBe(true);
    expect(receipt?.publicPayload.runStartSelfIceSourceDefinitionId).toBe(1028);
    expect(receipt?.publicPayload.runStartSelfIceToFort).toBe("rd");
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
    expect(html).toContain(locale === "de" ? "Wasserspeier" : "Gargoyle");
    expect(html).toContain(
      {
        de: "bleibt aber ungerezzt",
        en: "remains unrezzed",
        fr: "reste non activé",
      }[locale],
    );
  },
);
