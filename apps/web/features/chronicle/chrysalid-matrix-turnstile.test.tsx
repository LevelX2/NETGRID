import { getPlayerView } from "../../../../packages/engine/src/index";
import { brokenPass } from "../../../../tests/chrysalid-matrix/turnstile/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1022: {
    title: "Turnstile",
    type: "ice",
    localizations: { de: { title: "Drehkreuz", rulesText: "" } },
  },
};
const { passed } = brokenPass();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the CM-C022 credit after the fully broken passage to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(passed, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.fullyBrokenIcePassCreditsGained === 1,
    );
    expect(
      receipt?.publicPayload.fullyBrokenIcePassCreditSourceDefinitionId,
    ).toBe(1022);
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
    expect(html).toContain(locale === "de" ? "Drehkreuz" : "Turnstile");
    expect(html).toContain(
      {
        de: "Nach dem vollständigen Brechen und Passieren",
        en: "After it was fully broken and passed",
        fr: "une fois toutes ses routines neutralisées",
      }[locale],
    );
  },
);
