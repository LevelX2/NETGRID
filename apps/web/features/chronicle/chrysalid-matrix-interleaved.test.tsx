import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl/core";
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
    expect(f.s.runner.credits - paid.runner.credits).toBe(2);
    expect(paid.corp.archives).toContain(f.source);
    const events = getPlayerView(paid, side).publicEvents;
    const receipt = events.find(
      (e) =>
        e.publicPayload.actionType === "trash_accessed_card" &&
        e.publicPayload.accessTrashTotalCost === 2,
    );
    expect(receipt?.publicPayload).toMatchObject({
      accessTrashTotalCost: 2,
      accessTrashCostModifier: 2,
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
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const text = normalize(accessibleCreditText(html));
    const details = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    expect(text).toContain(
      locale === "de"
        ? "Verzahnte Datensicherung"
        : "Interleaved Data Integrity",
    );
    expect(text).toContain(
      normalize(details("fortTrashPrice", { amount: 2, modifier: 2 })).replace(
        /\.$/u,
        "",
      ),
    );
  },
);
