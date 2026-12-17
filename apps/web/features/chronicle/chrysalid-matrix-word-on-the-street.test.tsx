import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  install,
  wordRunner,
} from "../../../../tests/chrysalid-matrix/word-on-the-street/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1013: {
    title: "Word on the Street",
    type: "asset",
    localizations: { de: { title: "Stadtgespräch", rulesText: "" } },
  },
  678: {
    title: "Alibi Contact",
    type: "resource",
    localizations: { de: { title: "Alibi-Kontakt", rulesText: "" } },
  },
};
const f = wordRunner(true, 1, 4);
const paid = apply(f.s, install(f.s, f.resource));

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the C013 payment surcharge to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(paid, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.runnerResourceInstallSurchargeAmount === 2,
    );
    expect(
      receipt?.publicPayload.runnerResourceInstallSurchargeSourceDefinitionIds,
    ).toBe("1013");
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
    expect(html).toContain(
      locale === "de" ? "Stadtgespräch" : "Word on the Street",
    );
    expect(html).toContain(
      {
        de: "Aufschlag für die Ressourceninstallation",
        en: "to the resource installation",
        fr: "à l’installation de la ressource",
      }[locale],
    );
  },
);
