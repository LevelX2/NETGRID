import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { paid } from "../../../../tests/chrysalid-matrix/insider-trading/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
const messages = { de, en, fr };
const presentations = {
  1067: {
    title: "Insider Trading",
    type: "event",
    localizations: { de: { title: "Insiderhandel", rulesText: "" } },
  },
};
const f = paid();
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows original scoring and actual credits despite later point payment to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) => e.publicPayload.runnerLastCorpScorePayout === true,
    )!;
    expect(event.publicPayload).toMatchObject({
      runnerLastCorpScorePayoutCredits: 12,
      runnerLastCorpScoredPoints: 4,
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
    const text = markupText(html).replace(/\s+/gu, " ");
    expect(text).toContain(
      locale === "de" ? "Insiderhandel" : "Insider Trading",
    );
    expect(text).toContain(
      {
        de: "Im letzten Korp-Zug erzielte Agendapunkte: 4. Erhaltene Credits: 12",
        en: "Agenda points scored last Corp turn: 4. Credits gained: 12",
        fr: "points d’Agenda marqués au dernier tour de la Corpo : 4. Crédits gagnés : 12",
      }[locale],
    );
  },
);
