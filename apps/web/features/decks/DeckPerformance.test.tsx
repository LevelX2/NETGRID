import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import type { DeckPerformanceProfile } from "@netgrid/shared";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { DeckPerformanceReadings } from "./DeckPerformance";

const profile: DeckPerformanceProfile = {
  controller: "ai",
  games: 20,
  opponents: 4,
  economy: 2.361,
  throughput: 1.28,
  tempo: 4,
  flow: 78,
  effectiveness: 4.9,
  missingEconomy: 2,
  missingFlow: 0,
  neverStarted: 2,
};
const messages = { de, en, fr };
function render(
  locale: keyof typeof messages,
  profiles: DeckPerformanceProfile[],
) {
  return renderToStaticMarkup(
    <IntlProvider
      timeZone="Europe/Berlin"
      locale={locale}
      messages={messages[locale]}
    >
      <DeckPerformanceReadings profiles={profiles} />
    </IntlProvider>,
  );
}
it.each(["de", "en", "fr"] as const)(
  "shows five localized metrics and their coverage in %s",
  (locale) => {
    const text = render(locale, [profile]);
    expect(text).toContain("18");
    const rows = text.split('<details class="resultBarRow">').slice(1);
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      const [summary, detail] = row.split("</summary>");
      expect(summary?.match(/class="resultBarTrack"/g)).toHaveLength(1);
      expect(summary).toContain("resultBarHistory");
      expect(detail).toContain(
        messages[locale].Decks.performance.result.average,
      );
    }
    expect(text).not.toContain("resultBarGame");
    expect(text).toContain(
      messages[locale].Decks.performance.result.shorterEarlier,
    );
    const value = new Intl.NumberFormat(locale).format(2.36);
    expect(rows[0]?.split("</summary>")[1]).toContain("<b>" + value + "</b>");
    expect(text).toContain(messages[locale].Decks.performance.tempo.name);
    expect(render(locale, [])).toContain(
      messages[locale].Decks.performance.empty,
    );
  },
);
it("shows only the active controller and distinguishes missing measurements from zero", () => {
  const text = render("de", [
    {
      ...profile,
      economy: null,
      missingEconomy: 20,
      tempo: null,
      neverStarted: 20,
      flow: 0,
    },
    { ...profile, controller: "human", games: 8 },
  ]);
  expect(text).toContain("20 Partien");
  expect(text).toContain("4 Gegnerdecks");
  expect(text).toContain("0 von 20");
  expect(text).toContain("20 ohne Start");
  expect(text.match(/class="resultBarMissing"/g)).toHaveLength(2);
  expect(text).toContain("Kein bestimmbarer Median");
  expect(text).toContain('aria-label="Durchschnitt · 0 %"');
  expect(text.match(/class="resultBarZero"/g)).toHaveLength(1);
  expect(text).not.toContain("8 Partien");
  expect(text).not.toContain("<select");
  expect(text).not.toContain("Messfassung");
});

it.each(["de", "en", "fr"] as const)(
  "indicates small samples only when one to four games are available in %s",
  (locale) => {
    const hint = messages[locale].Decks.performance.smallSample;
    const show = (games: number) =>
      render(locale, [{ ...profile, games, opponents: 1, missingEconomy: 0 }]);
    expect(show(1)).toContain(hint);
    expect(show(4)).toContain(hint);
    expect(show(5)).not.toContain(hint);
    expect(render(locale, [])).not.toContain(hint);
  },
);
