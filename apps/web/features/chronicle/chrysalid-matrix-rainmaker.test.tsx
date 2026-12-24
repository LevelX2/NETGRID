import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { selectedKiller } from "../../../../tests/chrysalid-matrix/rainmaker/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1043: {
    title: "Rainmaker",
    type: "program",
    localizations: { de: { title: "Regenmacher", rulesText: "" } },
  },
  435: {
    title: "Banpei",
    type: "ice",
    localizations: { de: { title: "Banpei", rulesText: "" } },
  },
};
const { selected, encounter, source } = selectedKiller();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the real CM-R006 choice and its selected keyword to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(selected, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.selectedIceKeywordApplied === true,
    );
    expect(selected.cardInstances[source]!.selectedSubtype).toBe("killer");
    expect(selected.runner.credits).toBe(encounter.runner.credits);
    expect(getPlayerView(encounter, side).publicEvents.some(e => e.publicPayload.selectedIceKeywordApplied === true)).toBe(false);
    expect(receipt?.publicPayload.selectedIceKeywordSourceDefinitionId).toBe(
      1043,
    );
    expect(receipt?.publicPayload.selectedIceKeywordTargetDefinitionId).toBe(
      435,
    );
    expect(receipt?.publicPayload.selectedIceKeyword).toBe("killer");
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
    expect(markupText(html).replace(/\s+/gu, " ")).toContain(locale === "de" ? "Regenmacher" : "Rainmaker");
    expect(markupText(html).replace(/\s+/gu, " ")).toContain(
      {
        de: "wählt das Schlüsselwort Killer",
        en: "chooses the keyword Killer",
        fr: "choisit le mot-clé Killer",
      }[locale],
    );
  },
);
