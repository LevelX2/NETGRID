import { getPlayerView } from "../../../../packages/engine/src/index";
import { convertedWall } from "../../../../tests/chrysalid-matrix/muzzle-to-puzzle/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1042: {
    title: "Muzzle-to-Puzzle",
    type: "program",
    localizations: { de: { title: "Vom Maulkorb zum Rätsel", rulesText: "" } },
  },
  449: {
    title: "Data Wall",
    type: "ice",
    localizations: { de: { title: "Datenwall", rulesText: "" } },
  },
};
const { converted } = convertedWall();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the real CM-R005 conversion and paid source trash to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(converted, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.convertedIceSubtypeApplied === true,
    );
    expect(receipt?.publicPayload.convertedIceSubtypeSourceDefinitionId).toBe(
      1042,
    );
    expect(receipt?.publicPayload.convertedIceSubtypeTargetDefinitionId).toBe(
      449,
    );
    expect(receipt?.publicPayload.convertedIceSubtypeFrom).toBe("wall");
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
      locale === "de" ? "Vom Maulkorb zum Rätsel" : "Muzzle-to-Puzzle",
    );
    expect(html).toContain(
      {
        de: "hat jetzt Code Gate statt Wall",
        en: "now has Code Gate instead of Wall",
        fr: "Code Gate remplace Wall",
      }[locale],
    );
  },
);
