import { createTranslator } from "use-intl/core";
import { accessibleCreditText } from "../../test-utils/markup";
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
    expect(f.after.runner.credits - f.runner.runner.credits).toBe(12);
    const events = getPlayerView(f.after, side).publicEvents;
    const event = events.find(
      (e) => e.publicPayload.runnerLastCorpScorePayout === true,
    )!;
    expect(event.publicPayload).toMatchObject({
      cardDefinitionId: 1067,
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
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const text = normalize(accessibleCreditText(html));
    const details = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const source = locale === "de" ? "Insiderhandel" : "Insider Trading";
    expect(text).toContain(
      normalize(
        details("runnerLastCorpScorePayout", { source, points: 4, gained: 12 }),
      ),
    );
  },
);
