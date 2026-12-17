import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  perpetual,
  resolve,
  start,
} from "../../../../tests/chrysalid-matrix/perpetual-motion/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1030: {
    title: "Perpetual Motion Machine",
    type: "ice",
    localizations: { de: { title: "Perpetuum mobile", rulesText: "" } },
  },
  1001: {
    title: "Project Metaframe",
    type: "agenda",
    localizations: { de: { title: "Projekt Metaframe", rulesText: "" } },
  },
};
const f = perpetual();
const paid = resolve(start(f.s), f.target);
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the real CM-C030 payment without disclosing the face-down target to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(paid, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.printedFortAdvanceResolved === true,
    );
    expect(receipt?.publicPayload.printedFortAdvanceSourceDefinitionId).toBe(
      1030,
    );
    expect(receipt?.publicPayload.targetCardDefinitionId).toBeUndefined();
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
      locale === "de" ? "Perpetuum mobile" : "Perpetual Motion Machine",
    );
    expect(html).toContain(
      {
        de: "legt einen Entwicklungsmarker in diesem Fort",
        en: "places one advancement counter in this fort",
        fr: "place un marqueur d’avancement dans ce fort",
      }[locale],
    );
  },
);
