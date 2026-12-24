import { spacedMarkupText, markupAttributes } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  attemptWithCyberPsychosis,
  findCyberPsychosisRoll,
  cyberPsychosis,
} from "../../../tests/cards/cyber-psychosis/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { RunnerCyberPsychosisBadge } from "../features/game-board/RunnerCyberPsychosisBadge";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Cyberpsychosemarker: 1",
    "bricht den Run vor jeder Begegnung und jedem Zugriff ab",
    "entfernt einen Marker",
  ],
  [
    "en",
    en,
    "Cyber-Psychosis counters: 1",
    "jacks out before any encounter or access",
    "removed one counter",
  ],
  [
    "fr",
    fr,
    "Marqueurs Cyber-psychose : 1",
    "se déconnecte avant tout accès ou toute rencontre",
    "retire un marqueur",
  ],
] as const)(
  "shows the exact abort and paid removal on both %s boards",
  (locale, messages, badge, jackOut, removal) => {
    const f = findCyberPsychosisRoll(3);
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
    );
    const aborted = attemptWithCyberPsychosis(f.runner);
    const paid = apply(
      f.runner,
      "runner",
      (a) =>
        a.payload?.runnerAbility === "remove_runner_cyber_psychosis" &&
        a.source === f.cyber,
    );
    expect(f.runner.runnerCyberPsychosis?.markers).toBe(1);
    expect(aborted.run).toBeUndefined();
    expect(aborted.runner.clicks).toBe(f.runner.runner.clicks - 1);
    expect(aborted.runnerTurnFlags?.successfulRunThisTurn).toBeFalsy();
    expect(
      aborted.eventLog
        .slice(f.runner.eventLog.length)
        .some((e) => e.type === "access_card"),
    ).toBe(false);
    expect(paid.runner.clicks).toBe(f.runner.runner.clicks - 1);
    expect(paid.runner.credits).toBe(f.runner.runner.credits);
    expect(paid.runner.heap).toContain(f.cyber);
    expect(paid.runner.rig.hardware).not.toContain(f.cyber);
    expect(paid.runnerCyberPsychosis).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(f.runner, side);
      const markers =
        side === "runner"
          ? view.own.runnerCyberPsychosis?.markers
          : view.opponent.runnerCyberPsychosis?.markers;
      const renderedBadge = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <RunnerCyberPsychosisBadge markers={markers} />
        </IntlProvider>,
      );
      expect(markers).toBe(1);
      expect(markupAttributes(renderedBadge, "span", "aria-label")).toContain(
        badge,
      );
      expect(spacedMarkupText(renderedBadge)).toContain(String(markers));
      for (const [actual, result] of [
        [aborted, jackOut],
        [paid, removal],
      ] as const) {
        const events = getPlayerView(actual, side).publicEvents.filter((e) =>
          e.publicPayload.resolvedEffects?.some((effect) =>
            effect.reason?.startsWith("cyber_psychosis_"),
          ),
        );
        const effects = events.flatMap(
          (e) => e.publicPayload.resolvedEffects ?? [],
        );
        if (actual === aborted)
          expect(effects).toContainEqual(
            expect.objectContaining({
              reason: "cyber_psychosis_run_die",
              dieRoll: 3,
              randomEffectOutcome: "jack_out",
            }),
          );
        else
          expect(effects).toContainEqual(
            expect.objectContaining({
              reason: "cyber_psychosis_removed",
              sourceDefinitionId: cyberPsychosis,
              targetCardDefinitionId:
                f.runner.cardInstances[f.cyber!]!.definitionId,
              amount: 1,
              remainingCounters: 0,
            }),
          );
        const html = spacedMarkupText(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={catalog}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
        expect(html).toContain(result);
        expect(html).not.toContain(f.cyber);
      }
    }
  },
);
