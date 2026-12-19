import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import type { DeckPerformanceProfile } from "@netgrid/shared";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { DeckPerformanceReadings } from "./DeckPerformance";

const profile: DeckPerformanceProfile = {
  version: 3,
  revision: "a123456789",
  format: "revised_constructed",
  target: 7,
  controller: "ai",
  difficulty: "normal",
  opponentController: "ai",
  opponentDifficulty: "hard",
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
    expect(text).toContain(new Intl.NumberFormat(locale).format(2.36));
    expect(text).toContain("18");
    expect(text.match(/aria-expanded="false"/g)).toHaveLength(5);
    expect(text).toContain(messages[locale].Decks.performance.tempo.name);
    expect(render(locale, [])).toContain(
      messages[locale].Decks.performance.empty,
    );
  },
);
it("separates groups, missed starts and genuinely absent values from zero", () => {
  const text = render("de", [
    {
      ...profile,
      economy: null,
      missingEconomy: 20,
      tempo: null,
      neverStarted: 20,
      flow: 0,
    },
    { ...profile, revision: "b123456789", games: 8 },
  ]);
  expect(text).toContain("20 Partien");
  expect(text).toContain("4 Gegnerdecks");
  expect(text).toContain("0 von 20");
  expect(text).toContain("20 ohne Start");
  expect(text).toContain("0 %");
  expect(text).toContain("b123456789");
  expect(text).toContain("20 von 28 Partien");
});
