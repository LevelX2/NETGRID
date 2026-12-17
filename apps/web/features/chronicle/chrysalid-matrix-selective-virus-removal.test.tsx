import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  mediaWipe,
  mediaWipeFixture,
  remove,
  wipe,
} from "../../../../tests/chrysalid-matrix/selective-virus-removal/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  [mediaWipe]: {
    title: "Quick and Dirty Media Wipe",
    type: "operation",
    localizations: {
      de: { title: "Medienbereinigung auf die Schnelle", rulesText: "" },
    },
  },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the six-credit no-click route and exact removal outcome in $locale for $side",
  ({ locale, side }) => {
    const f = mediaWipeFixture();
    const opened = wipe(f.state, f.source);
    const choice = opened.pendingChoice!;
    const selected = choice.options
      .filter((o) => o.metadata?.optionKind === "skivviss")
      .map((o) => o.id);
    const after = remove(opened, ...selected);
    const events = getPlayerView(after, side).publicEvents;
    expect(events.at(-1)?.publicPayload).toMatchObject({
      selectiveVirusRemovalPaid: 6,
      selectiveVirusRemovalCount: 2,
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
    expect(html).toContain(
      {
        de: "vor dem Pflichtzug ohne Aktion gespielt",
        en: "without using an action",
        fr: "avant la pioche obligatoire, sans action",
      }[locale],
    );
    expect(html).toContain(
      {
        de: "2 Virusmarker entfernt",
        en: "removed 2 Virus counters",
        fr: "2 marqueurs Virus retirés",
      }[locale],
    );
    expect(html).toContain('data-credit-amount="6"');
  },
);
