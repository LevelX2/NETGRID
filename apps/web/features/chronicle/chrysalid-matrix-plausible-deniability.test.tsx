import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  impending,
} from "../../../../tests/chrysalid-matrix/plausible-deniability/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1014: {
    title: "Department of Plausible Deniability",
    type: "asset",
    localizations: {
      de: { title: "Abteilung für glaubhafte Dementis", rulesText: "" },
    },
  },
  564: { title: "Chester Mix", type: "upgrade" },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows paid rez, exact sacrificed Sysop and prevented point in $locale to $side",
  ({ locale, side }) => {
    const f = impending(2);
    const rez = choose(f.after, "rez:" + f.source);
    const state = choose(rez, "prevent:" + f.source + ":" + f.sysop);
    const events = getPlayerView(state, side).publicEvents;
    expect(
      events.some((e) => e.publicPayload.badPublicityResponseRezCredits === 1),
    ).toBe(true);
    expect(
      events.some((e) => e.publicPayload.badPublicityPreventedByResponse === 1),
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
    expect(html).toContain("Chester Mix");
    expect(html).toContain(
      locale === "de"
        ? "Abteilung für glaubhafte Dementis"
        : "Department of Plausible Deniability",
    );
    expect(html).toContain(
      {
        de: "verhindert 1 schlechte Publicity",
        en: "prevents 1 bad publicity",
        fr: "prévient 1 mauvaise publicité",
      }[locale],
    );
  },
);
