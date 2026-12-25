import { listPublicCardViews } from "@netgrid/cards/server";
import {
  createGameAfterSetup,
  getPlayerView,
  getLegalActions,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import {
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
  enterEncounterFromMovementWindow,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  enterJuniper,
  juniperSetup,
} from "../../../packages/engine/src/test-fixtures/juniper-samurai-fixture";
import { mirrorsFixture } from "../../../tests/cards/house-of-mirrors/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { breakSubroutineActionTooltip } from "./action-board/subroutines";
import { RunTimelineOverlay } from "../features/game-board/RunTimelineOverlay";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardTooltipSettingsContext } from "../features/cards/card-display-settings";
import type { PlayerView } from "../lib/presented-player-view";
import type { AppLocale } from "../i18n/locale";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const cards = listPublicCardViews();
const iceCards = cards.filter((card) => card.cardType === "ice");
const presentations = Object.fromEntries(
  cards.map((card) => [card.cardDefinitionId, card]),
);
const locales = ["de", "en", "fr"] as const;
const base = createGameAfterSetup({
  seed: "all-ice-tooltips",
  corpDeck: DEMO_DECKS.demo_corp_001,
  runnerDeck: DEMO_DECKS.demo_runner_001,
});
const noop = () => {};
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());

function renderRun(view: PlayerView, locale: AppLocale) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={{ de, en, fr }[locale]}
      timeZone="Europe/Berlin"
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <CardTooltipSettingsContext.Provider
          value={{ language: locale, mode: "simple", hoverOpenDelayMs: 500 }}
        >
          <RunTimelineOverlay
            portal={false}
            view={view}
            legalActions={view.legalActions}
            runActions={view.legalActions}
            cardDetailsById={{}}
            actionDisabled={false}
            corpRunAutoPassActive={false}
            onAction={noop}
            onChoiceOption={noop}
            onCorpRunAutoPassEnabled={noop}
          />
        </CardTooltipSettingsContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("all-set ICE subroutine tooltips", () => {
  it.each(iceCards)(
    "maps every public routine of $title ($cardDefinitionId) in DE/EN/FR",
    (card) => {
      const state = structuredClone(base);
      const id = addRezzedCorpIceForTest(
        state,
        card.cardDefinitionId,
        "hq",
        "catalog",
      );
      const before = hashState(state);
      const iceRef = publicInstallationOf(state, id);
      const ice = getPlayerView(state, "runner")
        .servers.find((server) => server.id === "hq")!.ice
        .find((candidate) => candidate.instanceId === iceRef)!;
      expect(ice).toMatchObject({ known: true, definitionId: card.cardDefinitionId });
      expect(iceRef).not.toBe(id);
      expect(ice.effectiveRunQuote).toBeDefined();
      const routines = ice.effectiveRunQuote!.subroutines;
      for (const locale of locales) {
        for (const [index, routine] of routines.entries()) {
          const action = {
            actionId: "display-probe",
            type: "break_subroutine" as const,
            side: "runner" as const,
            label: "Break",
            source: "basic_action" as const,
            timingPoint: "run.encounter_ice" as const,
            costs: [],
            targetRequirements: [],
            visibility: "public" as const,
            expiresAtStateVersion: state.stateVersion,
            payload: {
              iceId: iceRef,
              subroutineIndex: index,
              subroutineId: routine.id,
            },
          };
          const text = breakSubroutineActionTooltip(
            action,
            ice,
            locale,
            presentations,
          );
          expect(text).toEqual(expect.any(String));
          expect(text!.length).toBeGreaterThan(0);
          expect(text).not.toMatch(
            /\[Subroutine\]|Maintenance:|Wartung:|Repair:|On rez,|After the encounter,|Runner, 1 action/,
          );
        }
      }
      expect(hashState(state)).toBe(before);
    },
  );

  it.each([85, 486, 699, 1024, 1028, 1114, 1125, 1250, 1311, 1316, 1319])(
    "excludes unrelated paragraphs and keeps quoted markers for %s",
    (id) => {
      const state = structuredClone(base);
      const source = addRezzedCorpIceForTest(state, id, "hq", "boundary");
      const iceRef = publicInstallationOf(state, source);
      const ice = getPlayerView(state, "runner")
        .servers.find((s) => s.id === "hq")!.ice
        .find((c) => c.instanceId === iceRef)!;
      expect(ice).toMatchObject({ known: true, definitionId: id });
      expect(iceRef).not.toBe(source);
      for (const locale of locales)
        for (const [index, s] of ice.effectiveRunQuote!.subroutines.entries()) {
          const text = breakSubroutineActionTooltip(
            {
              actionId: "display",
              type: "break_subroutine",
              side: "runner",
              label: "Break",
              source: "basic_action",
              timingPoint: "run.encounter_ice",
              costs: [],
              targetRequirements: [],
              visibility: "public",
              expiresAtStateVersion: state.stateVersion,
              payload: {
                iceId: iceRef,
                subroutineIndex: index,
                subroutineId: s.id,
              },
            },
            ice,
            locale,
            presentations,
          )!;
          expect(text).not.toMatch(
            /Verschleißmarker entfernen|Überlastungsmarker entfernen|On rez,|Nach der Begegnung|After the encounter|Après la rencontre|Maintenance|Wartung|Repair:|When Runner encounters Arena|When Scrap Eater ceases/,
          );
          if (id === 486) expect(text).toMatch(/«|„|"|\*/);
        }
    },
  );
});

function nativeSetup(id: number, paid = 4) {
  let state = toRunnerTurn(structuredClone(base));
  state.corp.credits = 100;
  state.runner.credits = 100;
  const source = addRezzedCorpIceForTest(state, id, "hq", "dynamic");
  const breaker = addInstalledRunnerProgramForTest(state, 35, "breaker");
  if ([80, 82, 94].includes(id))
    Object.assign(state.cardInstances[source]!, {
      rezzed: false,
      faceup: false,
    });
  if ([84, 89].includes(id)) {
    const outer = addRezzedCorpIceForTest(state, 82, "hq", "outer");
    state.cardInstances[outer]!.variableIceState = {
      family: "paid_end_the_run_subroutines",
      additionalCostPaid: 0,
      value: 0,
      subroutineCount: 0,
    };
  }
  const before = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  if ([80, 82, 94].includes(id))
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "rez_ice" &&
        a.source === source &&
        a.payload?.variableRezAdditionalCost === paid,
    );
  for (
    let step = 0;
    state.run?.encounteredIceId !== source && step < 12;
    step++
  )
    state = apply(state, "runner", (a) => a.type === "continue_run");
  expect(state.run?.encounteredIceId).toBe(source);
  if (id === 92)
    for (let count = 0; count < 2; count++)
      state = apply(
        state,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === source,
      );
  if (id === 92) state = apply(state, "corp", (a) => a.type === "continue_run");
  expect(
    getPlayerView(state, "runner").run!.encounteredIce!.effectiveRunQuote!
      .subroutines,
  ).toHaveLength([80, 82, 94].includes(id) ? paid / 2 : id === 92 ? 2 : 1);
  return { state, source, breaker, before };
}

function checkNativeBreak(f: {
  state: GameState;
  source: string;
  breaker: string;
  before: GameState;
}) {
  let state = f.state;
  for (
    let pump = 0;
    pump < 40 &&
    !getLegalActions(state, "runner").some(
      (a) => a.type === "break_subroutine" && a.payload?.iceId === f.source,
    );
    pump++
  )
    if (!getLegalActions(state, "runner").length) {
      state = apply(state, "corp", (a) => a.type === "continue_run");
    } else {
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.payload?.breakerId === f.breaker,
      );
    }
  // These native fixtures encounter installed ICE. Temporarily moved ICE
  // has a different scope and must not be assigned an installation reference.
  expect(state.run?.encounteredIceId).toBe(f.source);
  expect(state.corp.servers.find((s) => s.id === state.run?.attackedServerId)?.ice).toContain(f.source);
  const iceRef = publicInstallationOf(state, f.source);
  expect(iceRef).not.toBe(f.source);
  const nativeBreaks = getLegalActions(state, "runner").filter(
    (a) => a.type === "break_subroutine" && a.payload?.iceId === f.source,
  );
  expect(nativeBreaks.length).toBeGreaterThan(0);
  const native = getPlayerView(state, "runner");
  const routines = native.run!.encounteredIce!.effectiveRunQuote!.subroutines;
  expect(routines.length).toBeGreaterThan(0);
  const snapshot = structuredClone(native);
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    expect(view.run?.encounteredIce).toMatchObject({ instanceId: iceRef, definitionId: state.cardInstances[f.source]!.definitionId, known: true });
    const breaks = view.legalActions.filter(
      (a) => a.type === "break_subroutine" && a.payload?.iceId === iceRef,
    );
    expect(breaks.map((a) => [a.payload?.subroutineIndex, a.payload?.subroutineId, a.subroutineIndexes])).toEqual(
      nativeBreaks.map((a) => [a.payload?.subroutineIndex, a.payload?.subroutineId, a.subroutineIndexes]),
    );
    expect(view.legalActions.some((a) => a.type === "break_subroutine" && a.payload?.iceId === f.source)).toBe(false);
    for (const locale of locales) {
      const markup = renderRun(view, locale);
      for (const action of breaks) {
        const text = breakSubroutineActionTooltip(
          action,
          view.run!.encounteredIce!,
          locale,
          presentations,
        )!;
        expect(text.length).toBeGreaterThan(0);
        // HTML attribute quoting is escaped by React, so compare its text form.
        expect(markup).toContain(
          `data-tooltip="${text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}"`,
        );
      }
    }
  }
  expect(native).toEqual(snapshot);
  const next = apply(
    state,
    "runner",
    (a) => a.type === "break_subroutine" && a.payload?.iceId === f.source,
  );
  expect(validateGameState(next).ok).toBe(true);
  const replay = replayEvents(
    f.before,
    next.eventLog.slice(f.before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(next));
}

describe("native dynamic ICE tooltip offers", () => {
  it.each([80, 82, 84, 89, 92, 94])(
    "renders paid, relative or granted routines of %s through real break offers",
    (id) => checkNativeBreak(nativeSetup(id)),
  );
  it("renders Juniper Samurai's encounter snapshot", () => {
    const f = enterJuniper(juniperSetup(6));
    checkNativeBreak({
      state: f.state,
      source: f.ice,
      breaker: f.rig[0]!,
      before: f.before,
    });
  });
  it("uses the copied printed origin for House of Mirrors", () => {
    let breaker = "";
    let target = "";
    const f = mirrorsFixture(false, 30, (state) => {
      breaker = addInstalledRunnerProgramForTest(state, 35, "copy-breaker");
      target = addRezzedCorpIceForTest(state, 486, "archives", "copied-tutor");
      return state;
    });
    const option = f.offered.pendingChoice!.options.find(
      (o) => o.value === target,
    )!;
    const state = applyChoice(f.offered, "corp", option.id);
    const quote = getPlayerView(state, "runner").run!.encounteredIce!
      .effectiveRunQuote!;
    expect(
      quote.subroutines.some((s) => s.textSource?.definitionId === 486),
    ).toBe(true);
    checkNativeBreak({ state, source: f.source, breaker, before: f.state });
  });
  it.each([80, 82, 94])(
    "offers no invented routines when %s is rezzed without extra payment",
    (id) => {
      const f = nativeSetup(id, 0);
      expect(
        getLegalActions(f.state, "runner").filter(
          (a) => a.type === "break_subroutine",
        ),
      ).toEqual([]);
      for (const locale of locales)
        expect(
          renderRun(getPlayerView(f.state, "runner"), locale),
        ).not.toContain('data-action-type="break_subroutine"');
    },
  );
  it("keeps repeated printed origins independent of their effective indexes", () => {
    let state = toRunnerTurn(structuredClone(base));
    state.runner.credits = 100;
    const source = addRezzedCorpIceForTest(state, 486, "hq", "repeated-tutor");
    state.cardInstances[source]!.counters = { mark: 1 };
    const breaker = addInstalledRunnerProgramForTest(
      state,
      35,
      "repeat-breaker",
    );
    const before = structuredClone(state);
    state = enterEncounterFromMovementWindow(
      apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    const quote = getPlayerView(state, "runner").run!.encounteredIce!
      .effectiveRunQuote!;
    expect(quote.subroutines.map((s) => s.textSource)).toEqual([
      { definitionId: 486, printedIndex: 0 },
      { definitionId: 486, printedIndex: 0 },
    ]);
    checkNativeBreak({ state, source, breaker, before });
  });
});
