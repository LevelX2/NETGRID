import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { earned } from "../../../../tests/chrysalid-matrix/diagnostic-agent/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1039: {
    title: "Diagnostic Agent",
    type: "program",
    localizations: { de: { title: "Diagnoseagent", rulesText: "" } },
  },
};
const { after } = earned();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the actual hardware-only dice receipt to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(after, side).publicEvents;
    const roll = events.find(
      (e) =>
        e.publicPayload.runnerHardwareReserveRollSourceDefinitionId === 1039,
    )!.publicPayload;
    const amount = Number(roll.runnerHardwareReserveCreditsLoaded);
    expect(amount).toBeGreaterThanOrEqual(2);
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
    expect(text).toContain(
      locale === "de" ? "Diagnoseagent" : "Diagnostic Agent",
    );
    expect(text).toContain(
      {
        de: `${amount} reservierte Hardware-Credits`,
        en: `${amount} hardware credits`,
        fr: `Crédits réservés au matériel : ${amount}`,
      }[locale],
    );
  },
);
