import { markupText } from "../../test-utils/markup";
import { getLegalActions, getPlayerView } from "../../../../packages/engine/src/index";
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
const f = findRoll(4);
const { encounter } = f;
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the C020 roll and resulting Wall to $side in $locale",
  ({ locale, side }) => {
    expect(f.s.cardInstances[f.ice]?.encounterRolledIceSubtype).toBeUndefined();
    expect(encounter.cardInstances[f.ice]?.encounterRolledIceSubtype).toBe("wall");
    expect(getLegalActions(encounter, "runner").filter(a => a.type === "break_subroutine").map(a => a.source)).toEqual([f.breakers.wall]);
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
          events={[receipt!]}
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
    expect(markupText(html)).toContain(locale === "de" ? "Hekate" : "Hecate");
    expect(markupText(html)).toContain(
      {
        de: "Das ICE ist jetzt Wall",
        en: "The ICE is now Wall",
        fr: "L’ICE devient Wall",
      }[locale],
    );
  },
);
