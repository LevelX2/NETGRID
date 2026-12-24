import { getPlayerView } from "../../../../packages/engine/src/index";
import { brokenPass } from "../../../../tests/chrysalid-matrix/turnstile/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1022: {
    title: "Turnstile",
    type: "ice",
    localizations: { de: { title: "Drehkreuz", rulesText: "" } },
  },
};
const { encounter, broken, passed } = brokenPass();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the CM-C022 credit after the fully broken passage to $side in $locale",
  ({ locale, side }) => {
    expect(broken.corp.credits).toBe(encounter.corp.credits);
    expect(passed.corp.credits).toBe(broken.corp.credits + 1);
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
    const visible = accessibleCreditText(html)
      .replace(/\s+/gu, " ")
      .replace(/\s+([.,;:])/gu, "$1");
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    expect(visible).toContain(
      t("fullyBrokenIcePassCredits", {
        source: locale === "de" ? "Drehkreuz" : "Turnstile",
        credits: 1,
      })
        .replace(/\s+([.,;:])/gu, "$1")
        .replace(/\.$/u, ""),
    );
    expect(visible).toContain(
      {
        de: "Nach dem vollständigen Brechen und Passieren",
        en: "After it was fully broken and passed",
        fr: "une fois toutes ses routines neutralisées",
      }[locale],
    );
  },
);
