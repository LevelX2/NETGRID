import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  approach,
  deusExMachina,
  nextEncounter,
  offer,
  settleEncounter,
} from "../../../../tests/chrysalid-matrix/deus-ex-machina/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1019: {
    title: "Deus Ex Machina",
    type: "ice",
    localizations: { de: { title: "Deus ex Machina", rulesText: "" } },
  },
};

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows paid reserve rolls, spent markers, and exhaustion to $side in $locale",
  ({ locale, side }) => {
    const f = deusExMachina({ credits: 2, seed: "cm-c019-main-v2-0" });
    const ready = approach(f.state, f.ice);
    let state = settleEncounter(
      apply(
        ready,
        offer(ready, "corp", (a) => a.type === "rez_ice"),
      ),
    );
    state = settleEncounter(nextEncounter(state, f.ice));
    state = settleEncounter(nextEncounter(state, f.ice));
    const events = getPlayerView(state, side).publicEvents;
    expect(
      events.some(
        (e) =>
          e.publicPayload.counterReserveDiceResults === "6,2" &&
          e.publicPayload.counterReserveDiceEndedRun === true,
      ),
    ).toBe(true);
    expect(
      events.some((e) => e.publicPayload.counterReserveDecayRemoved === 1),
    ).toBe(true);
    expect(
      events.some((e) => e.publicPayload.counterReserveDecayTrashed === true),
    ).toBe(true);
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
      locale === "de" ? "Deus ex Machina" : "Deus Ex Machina",
    );
    expect(html).toContain("6,2");
    expect(html).toContain(
      {
        de: "1 Deus-Marker entfernt",
        en: "Removed 1 Deus counter",
        fr: "1 marqueur Deus retiré",
      }[locale],
    );
    expect(html).toContain(
      {
        de: "unverhinderbar getrasht",
        en: "cannot be saved",
        fr: "sans prévention possible",
      }[locale],
    );
  },
);
