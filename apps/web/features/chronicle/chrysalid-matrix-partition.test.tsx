import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  partition,
  partitionFixture,
} from "../../../../tests/chrysalid-matrix/isolated-partition-scheme/fixture";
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
  1033: {
    title: "Isolated Partition Scheme",
    type: "operation",
    localizations: { de: { title: "Isolierte Partitionen", rulesText: "" } },
  },
};
const f = partitionFixture();
const paid = apply(f.s, partition(f.s, f.ops[0]!, f.asset, 2));

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows target and paid C033 markers to $side in $locale",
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
    expect(html).toContain(
      locale === "de" ? "Isolierte Partitionen" : "Isolated Partition Scheme",
    );
    expect(html).toContain(
      {
        de: "Partitionsmarker",
        en: "Partition counters",
        fr: "pions Partition",
      }[locale],
    );
  },
);
