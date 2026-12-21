import { getPlayerView } from "../../../../packages/engine/src/index";
import { findRoll } from "../../../../tests/chrysalid-matrix/hecate/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1020: {
    title: "Hecate",
    type: "ice",
    localizations: { de: { title: "Hekate", rulesText: "" } },
  },
};
const { encounter } = findRoll(4);
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the C020 roll and resulting Wall to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(encounter, side).publicEvents;
    const receipt = events.find(
      (e) => e.publicPayload.iceEncounterSubtypeRolled === "wall",
    );
    expect(receipt?.publicPayload.iceEncounterSubtypeDie).toBe(4);
    expect(receipt?.publicPayload.iceEncounterSubtypeSourceDefinitionId).toBe(
      1020,
    );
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
    expect(html).toContain(locale === "de" ? "Hekate" : "Hecate");
    expect(html).toContain(
      {
        de: "Das ICE ist jetzt Wall",
        en: "The ICE is now Wall",
        fr: "L’ICE devient Wall",
      }[locale],
    );
  },
);
