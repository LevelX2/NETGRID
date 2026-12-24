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
const metricRows = (markup: string) =>
  [...markup.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/g)]
    .map(([, row]) => row!);
const plain = (markup: string) => markup.replace(/<[^>]+>/g, "");
function rowFor(markup: string, label: string) {
  const row = metricRows(markup).find((row) => plain(row.split("</summary>")[0]!).includes(label));
  if (!row) throw new Error("Missing metric " + label);
  return row;
}
it.each(["de", "en", "fr"] as const)(
  "shows five localized metrics and their coverage in %s",
  (locale) => {
    const text = render(locale, [profile]);
    const labels = messages[locale].Decks.performance;
    expect(metricRows(text)).toHaveLength(5);
    for (const [key, number] of [
      ["economy", 2.36], ["throughput", 1.28], ["tempo", 4],
      ["flow", 78], ["effectiveness", 4.9],
    ] as const) {
      const row = rowFor(text, labels[key].name);
      const [summary, detail] = row.split("</summary>");
      const value = new Intl.NumberFormat(locale).format(number);
      const reading = key === "tempo" ? labels.turn.replace("{value}", value)
        : key === "flow" ? labels.result.percent.replace("{value}", value) : value;
      expect(summary?.match(/role="img"/g)).toHaveLength(1);
      expect(summary).toContain(`aria-label="${labels.result.average} · ${reading}"`);
      expect(plain(detail!)).toContain(labels.result.average);
      expect(plain(detail!)).toContain(reading);
    }
    expect(plain(text)).not.toContain(labels.result.thisGame);
    expect(plain(rowFor(text, labels.economy.name))).toContain(
      labels.coverage.replace("{valid}", "18").replace("{total}", "20"),
    );
    expect(plain(rowFor(text, labels.tempo.name))).toContain(labels.result.shorterEarlier);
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
  expect(plain(rowFor(text, de.Decks.performance.economy.name))).toContain(de.Decks.performance.result.noComparableValue);
  expect(plain(rowFor(text, de.Decks.performance.tempo.name))).toContain(de.Decks.performance.result.noMedian);
  expect(rowFor(text, de.Decks.performance.flow.name)).toContain('aria-label="Durchschnitt · 0 %"');
  expect(rowFor(text, de.Decks.performance.flow.name)).not.toContain(de.Decks.performance.result.noComparableValue);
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
