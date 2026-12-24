import { spacedMarkupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { findRoanokeRoll, selectRoanokeInstall, startRoanoke } from "../../../tests/cards/roanoke/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Wähle eine Karte zur Installation", "würfelt eine 1", "erhielt einen Entwicklungsmarker", "Region wurde getrasht"],
  ["en", en, "Choose a card to install", "rolls 1", "added one advancement counter", "region was trashed"],
  ["fr", fr, "Choisissez une carte à installer", "fait 1", "reçu un marqueur avancement", "région a été détruite"],
] as const)("shows Roanoke's resolved die and public outcomes without naming the secret card in %s", (locale, messages, prompt, roll, advancement, trash) => {
  const f = findRoanokeRoll([1]);
  const six = findRoanokeRoll([6], "ice");
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  const opened = startRoanoke(f);
  expect(choicePromptPresentationLabel(getPlayerView(opened, "corp").pendingChoice!, locale, catalog)).toContain(prompt);
  expect(getPlayerView(opened, "runner").pendingChoice?.options ?? []).toHaveLength(0);
  const installed = selectRoanokeInstall(f, opened, "agenda");
  const advanced = applyChoice(installed, "corp", "advance");
  const trashed = selectRoanokeInstall(six, startRoanoke(six), "ice");
  expect(installed.cardInstances[f.agenda]?.advancementCounters).toBe(0);
  expect(advanced.cardInstances[f.agenda]?.advancementCounters).toBe(1);
  expect(advanced.corp.servers.find(s => s.id === "r1")?.root).toContain(f.agenda);
  expect(trashed.corp.archives).toContain(six.source);
  expect(trashed.corp.servers.find(s => s.id === "r1")?.ice).toContain(six.ice);
  for (const side of ["corp", "runner"] as const) {
    for (const [actual, prefix] of [[installed, roll], [advanced, advancement], [trashed, trash]] as const) {
      const events = getPlayerView(actual, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some((effect) => effect.reason?.startsWith("local_install_then_die_")),
      );
      expect(events.length).toBeGreaterThan(0);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel events={events} side={side} cardDetailsById={{}}
            cardPresentationsById={catalog} displayMode="text-card" detailMode="full"
            cardLanguage={locale} onFocusCard={() => {}} />
        </IntlProvider>,
      );
      expect(spacedMarkupText(html)).toContain(prefix);
      if (side === "runner") {
        expect(html).not.toContain(f.agenda);
        expect(html).not.toMatch(/\/api\/card-images\/588(?:[?"'/]|$)/u);
        expect(html).not.toContain(catalog[588]!.localizations?.[locale]?.title ?? catalog[588]!.title);
      }
    }
  }
});
