import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  worldSatBreak,
  worldSatEncounter,
  worldSatFinish,
  worldSatFixture,
} from "../../../tests/cards/worldsat-license/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "WorldSat-Lizenz",
    "Alle Subroutinen brechen",
    "4 Subroutinen",
    "Aktionsverzichte hinzu",
    "1 Aktion verloren",
    "2 Aktionen verloren",
  ],
  [
    "en",
    en,
    "WorldSat License",
    "Break all subroutines",
    "4 subroutines",
    "adds 2 forfeited actions",
    "Lost 1 action",
    "Lost 2 actions",
  ],
  [
    "fr",
    fr,
    "WorldSat License",
    "Briser toutes les sous-routines",
    "4 sous-routines",
    "ajoute 2 actions à abandonner",
    "1 action perdue",
    "2 actions perdues",
  ],
] as const)(
  "shows actual break count, deferred obligation and later action loss in %s",
  (locale, messages, title, menu, broken, corp, paid1, paid2) => {
    const f = worldSatFixture("worldsat-multilingual");
    f.state.runner.clicks = 1;
    f.state.runner.tags = 1;
    const enc = worldSatEncounter(f.state, f.target);
    const a = worldSatBreak(enc, f.source)!;
    const catalog = Object.fromEntries(
      listPublicCardViews().map((v) => [
        v.cardDefinitionId,
        { ...v, title: v.localizations?.[locale]?.title ?? v.title },
      ]),
    );
    const own = getPlayerView(enc, "runner");
    for (const offers of [
      own.legalActions,
      buildMatchPlayerOffer(own).legalActions,
    ]) {
      const option = offers.find(
        (o) =>
          o.source === f.source &&
          o.payload?.runnerAbility === "license_break_encounter",
      )!;
      expect(option.costs).toEqual([]);
      expect(actionButtonLabel(option, catalog, locale)).toContain(menu);
    }
    const after = apply(enc, "runner", (o) => o.actionId === a.actionId);
    expect(after.run?.brokenSubroutineIndexes).toEqual([0, 1, 2, 3]);
    expect(after.runner.clicks).toBe(enc.runner.clicks);
    expect(after.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
    expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({ licenseEncounterBrokenCount: 4, licenseActionDebtAdded: 1 });
    const finished = worldSatFinish(after);
    expect(finished.runner.clicks).toBe(0);
    expect(finished.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
    const c = toCorpTurnFromRunnerMain(finished);
    c.corp.credits = 7;
    const trashed = apply(
      c,
      "corp",
      (o) => o.type === "trash_resource" && o.payload?.resourceId === f.source,
    );
    expect(trashed.runner.heap).toContain(f.source);
    expect(trashed.eventLog.at(-1)?.publicPayload.trashCostPaid).toBe(2);
    expect(trashed.runnerTurnFlags?.forgoNextActionsPending).toBe(3);
    expect(trashed.eventLog.at(-1)?.publicPayload).toMatchObject({ licenseActionDebtAdded: 2, licenseActionDebtPending: 3 });
    const next = toRunnerTurnFromCorpMain(trashed);
    expect(next.runner.clicks).toBe(1);
    expect(next.runnerTurnFlags?.forgoNextActionsPending).toBe(0);
    for (const side of ["runner", "corp"] as const) {
      const shown = (s: GameState) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(s, side).publicEvents.slice(-9)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={catalog}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
      for (const phrase of [title, broken])
        expect(shown(after)).toContain(phrase);
      expect(shown(trashed)).toContain(corp);
      expect(shown(next)).toContain(paid1);
      expect(shown(next)).toContain(paid2);
    }
  },
);
