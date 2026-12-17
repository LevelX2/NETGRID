import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  approach,
  offer,
  taxFixture,
} from "../../../../tests/chrysalid-matrix/interleaved-data-integrity/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1009: {
    title: "Interleaved Data Integrity",
    type: "asset",
    localizations: { de: { title: "Verzahnte Datensicherung", rulesText: "" } },
  },
};
const f = approach(taxFixture(2, true), "own", 2);
const paid = apply(
  f.s,
  offer(f.s, "runner", (a) => a.type === "trash_accessed_card"),
);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows a real C009 trash surcharge to $side in $locale",
  ({ locale, side }) => {
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={getPlayerView(paid, side).publicEvents}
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
      locale === "de"
        ? "Verzahnte Datensicherung"
        : "Interleaved Data Integrity",
    );
    const coins = html.replace(
      /<span[^>]*data-credit-amount="(\d+)"[^>]*><svg[\s\S]*?<\/svg><\/span>/g,
      "$1",
    );
    expect(coins).toMatch(
      locale === "de"
        ? /Trashkosten: 2, einschließlich 2 Zuschlag/
        : locale === "en"
          ? /Trash cost: 2, including a 2(?:-credit)? surcharge/
          : /Coût d.effacement : 2, dont 2 supplémentaires/,
    );
  },
);
