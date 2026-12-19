import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { attemptWithCyberPsychosis, findCyberPsychosisRoll } from "../../../tests/cards/cyber-psychosis/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { RunnerCyberPsychosisBadge } from "../features/game-board/RunnerCyberPsychosisBadge";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Cyberpsychosemarker: 1", "bricht den Run vor jeder Begegnung und jedem Zugriff ab", "entfernt einen Marker"],
  ["en", en, "Cyber-Psychosis counters: 1", "jacks out before any encounter or access", "removed one counter"],
  ["fr", fr, "Marqueurs Cyber-psychose : 1", "se déconnecte avant tout accès ou toute rencontre", "retire un marqueur"],
] as const)("shows the exact abort and paid removal on both %s boards", (locale, messages, badge, jackOut, removal) => {
  const f = findCyberPsychosisRoll(3);
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  const aborted = attemptWithCyberPsychosis(f.runner);
  const paid = apply(f.runner, "runner", (a) => a.payload?.runnerAbility === "remove_runner_cyber_psychosis" && a.source === f.cyber);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(f.runner, side);
    const markers = side === "runner" ? view.own.runnerCyberPsychosis?.markers : view.opponent.runnerCyberPsychosis?.markers;
    const renderedBadge = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages} timeZone="UTC"><RunnerCyberPsychosisBadge markers={markers} /></IntlProvider>,
    );
    expect(renderedBadge).toContain(badge);
    for (const [actual, result] of [[aborted, jackOut], [paid, removal]] as const) {
      const events = getPlayerView(actual, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
        (effect) => effect.reason?.startsWith("cyber_psychosis_"),
      ));
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
            displayMode="text-card" detailMode="full" cardLanguage={locale === "de" ? "de" : "en"} onFocusCard={() => {}} />
        </IntlProvider>,
      ).replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ").replace(/&amp;/gu, "&").replace(/&#x27;/gu, "'");
      expect(html).toContain(result);
      expect(html).not.toContain(f.cyber);
    }
  }
});
