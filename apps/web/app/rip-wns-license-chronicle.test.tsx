import { spacedMarkupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  removeEverywhere,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  runnerNegotiationFixture,
  wnsLicense,
} from "../../../tests/cards/negotiated-exchange/fixture";
import { ScoreAreaStat } from "../features/game-board/ResourceStrip";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Solange die Lizenz aktiv ist",
    "Neue schlechte Publicity für die Korp: 1",
    "entfernte schlechte Publicity: 3; verbleibend: 2",
  ],
  [
    "en",
    en,
    "The Runner cannot win by agenda points",
    "Corp Bad Publicity gained: 1",
    "Bad Publicity removed: 3; remaining: 2",
  ],
  [
    "fr",
    fr,
    "le Runner ne peut pas gagner par points de projet",
    "Mauvaise publicité reçue par le Corps : 1",
    "mauvaise publicité retirée : 3 ; restante : 2",
  ],
] as const)(
  "shows the license lock to both sides and exact publicity changes in %s",
  (locale, messages, lockText, added, removed) => {
    const f = runnerNegotiationFixture(wnsLicense);
    f.start.runner.credits = 12;
    f.start.corp.badPublicity = 4;
    removeEverywhere(f.start, f.agenda);
    f.start.corp.rd.unshift(f.agenda);
    f.start.cardInstances[f.agenda]!.zone = { side: "corp", zone: "rd" };
    const installed = apply(
      f.start,
      "runner",
      (a) => a.type === "install_card" && a.source === f.source,
    );
    const run = apply(
      installed,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const accessed = apply(run, "runner", (a) => a.type === "access_card");
    const scored = apply(accessed, "runner", (a) => a.type === "steal_agenda");
    expect(accessed.corp.badPublicity).toBe(4);
    expect(scored.runner.scoreArea).toContain(f.agenda);
    expect(scored.corp.badPublicity).toBe(accessed.corp.badPublicity + 1);
    scored.runner.tags = 1;
    const turn = toCorpTurnFromRunnerMain(scored);
    const main = getLegalActions(turn, "corp").some(
      (a) => a.type === "mandatory_draw",
    )
      ? apply(turn, "corp", (a) => a.type === "mandatory_draw")
      : turn;
    const trashed = apply(
      main,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.cardId === f.source,
    );
    expect(trashed.corp.badPublicity).toBe(main.corp.badPublicity - 3);
    expect(trashed.runner.heap).toContain(f.source);
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const side of ["corp", "runner"] as const) {
      for (const [state, present] of [
        [installed, true],
        [trashed, false],
      ] as const) {
        const view = getPlayerView(state, side);
        expect(view.runnerAgendaWinBlocked ?? false).toBe(present);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ScoreAreaStat
              points={view.own.agendaPoints}
              target={view.agendaPointsToWin}
              winBlocked={view.runnerAgendaWinBlocked === true}
              open={false}
              highlighted={false}
              interactive={false}
              onToggle={() => undefined}
            />
          </IntlProvider>,
        );
        if (present) expect(html).toContain(lockText);
        else expect(html).not.toContain(lockText);
      }
      for (const [state, expected] of [
        [scored, added],
        [trashed, removed],
      ] as const) {
        const view = getPlayerView(state, side);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={view.publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
       );
        expect(spacedMarkupText(html)).toContain(expected);
      }
    }
  },
);
