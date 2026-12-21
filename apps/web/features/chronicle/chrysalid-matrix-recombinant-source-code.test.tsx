import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { paid } from "../../../../tests/chrysalid-matrix/recombinant-source-code/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
const messages = { de, en, fr };
const presentations = {
  268: { title: "Replicator" },
  1068: {
    title: "Recombinant Source Code",
    type: "event",
    localizations: { de: { title: "Rekombinanter Quellcode", rulesText: "" } },
  },
};
const f = paid();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the bound reserve actually spent on the installed program to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) => e.publicPayload.runnerRecombinedInstallResolved === true,
    )!;
    expect(event.publicPayload).toMatchObject({
      runnerRecombinedReserveSpent: 2,
      runnerRecombinedReserveReturned: 0,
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
    expect(text).toContain(
      locale === "de" ? "Rekombinanter Quellcode" : "Recombinant Source Code",
    );
    expect(text).toContain(
      {
        de: "Reservierte Credits genutzt: 2. Zurück an die Bank: 0",
        en: "Reserved credits used: 2. Returned to the bank: 0",
        fr: "Crédits réservés utilisés : 2. Rendus à la banque : 0",
      }[locale],
    );
  },
);
