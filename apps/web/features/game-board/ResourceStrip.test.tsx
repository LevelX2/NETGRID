import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import {
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
  type GameState,
  type Side,
} from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { markupElementTexts, markupAttributes, markupText } from "../../test-utils/markup";
import {
  apply,
  applyChoice,
  MECHANIC_SMOKE_DECKS,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { TurnActionSummary } from "../actions/LegalActionsPanel";
import { OpponentPanel, PlayerPanel } from "./SideStatusPanels";
import {
  actionSlotSideForView,
  currentTurnNumberForView,
} from "./board-view-helpers";
import { BoardLayoutContext } from "./BoardLayout";
import {
  ActiveMatchResourceStrip,
  CreditBadge,
  ScoreAreaStat,
} from "./ResourceStrip";

it.each([
  { points: 0, target: 7, interactive: false },
  { points: 3, target: 7, interactive: true },
  { points: 7, target: 7, interactive: true },
  { points: 8, target: 7, interactive: true },
  { points: 2, target: 5, interactive: false },
])(
  "shows $points points on a $target-box player bar (has cards: $interactive)",
  ({ points, target, interactive }) => {
    const html = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <BoardLayoutContext.Provider
          value={{
            columns: true,
            phone: false,
            preferColumns: true,
            handInfo: true,
            playerBars: true,
          }}
        >
          <CreditBadge credits={12} />
          <ScoreAreaStat
            points={points}
            target={target}
            interactive={interactive}
            open={false}
            highlighted={false}
            onToggle={() => undefined}
          />
        </BoardLayoutContext.Provider>
      </IntlProvider>,
    );
    expect(markupAttributes(html, "span", "data-filled")).toEqual(
      Array.from({ length: target }, (_, i) => String(i < points)),
    );
    expect(markupElementTexts(html, "span", {name: "class", value: "agendaProgress"})).toEqual([String(points)]);
    expect(html).toContain(`aria-label="${points} / ${target}`);
    expect(markupText(html)).not.toContain(`${points} / ${target}`);
    expect(html.match(/data-testid="agenda-points-stat"/g)).toHaveLength(1);
    expect(html.match(/data-resource="credits"/g)).toHaveLength(1);
    expect(html.match(/data-resource="agenda"/g)).toHaveLength(1);
    expect(html.includes("<button")).toBe(interactive);
    if (interactive) expect(html).toContain('aria-expanded="false"');
  },
);

it("keeps the numeric score outside player bars", () => {
  const html = renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <ScoreAreaStat
        points={3}
        target={7}
        interactive
        open={false}
        highlighted={false}
        onToggle={() => undefined}
      />
    </IntlProvider>,
  );
  expect(markupText(html)).toContain("3 / 7");
  expect(html).not.toContain("agendaBoxes");
});

function renderStrip(state: GameState, side: Side) {
  const view = getPlayerView(state, side);
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <ActiveMatchResourceStrip
        view={view}
        actionCapacities={{ corp: 3, runner: 4 }}
        agendaPointsToWin={view.agendaPointsToWin}
        ariaHidden={false}
      />
    </IntlProvider>,
  );
}

function renderTurn(
  state: GameState,
  side: Side,
  playerBars = true,
  locale: "de" | "en" | "fr" = "de",
  disconnected = false,
) {
  const view = buildMatchPlayerOffer(
    getPlayerView(state, side, {
      publicEventLimit: SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
    }),
  );
  const props = {
    view,
    agendaPointsToWin: view.agendaPointsToWin,
    scoreAreaCards: [],
    scoreAreaOpen: false,
    scoreAreaHighlighted: false,
    onToggleScoreArea: () => {},
  };
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={{ de, en, fr }[locale]}
      timeZone="UTC"
    >
      <BoardLayoutContext.Provider
        value={{
          columns: true,
          phone: false,
          preferColumns: true,
          handInfo: playerBars,
          playerBars,
        }}
      >
        <OpponentPanel {...props} disconnected={disconnected} />
        <PlayerPanel {...props} title="Du" />
        <TurnActionSummary
          view={view}
          actionCapacities={{ corp: 3, runner: 4 }}
        />
      </BoardLayoutContext.Provider>
    </IntlProvider>,
  );
}

it.each([
  ["de", "3 Aktionen"],
  ["en", "3 actions"],
  ["fr", "3 actions"],
] as const)("localizes the action meter for observers in %s", (locale, label) => {
  const state = createGameAfterSetup({ seed: "observer-action-count" });
  const html = renderTurn(state, "runner", false, locale);
  expect(markupText(html)).toContain(label);
  if (locale !== "de") expect(html).not.toContain("Aktionen");
});

it.each(["corp", "runner"] as const)(
  "shows the assigned %s deck and hides human opponents' names and motifs",
  (side) => {
    const state = createGameAfterSetup({ seed: "deck-icons" });
    const view = buildMatchPlayerOffer(getPlayerView(state, side));
    const metadata = view.deckMetadata!;
    const personalName = "Mein Deck " + "Ä".repeat(110);
    metadata.own.deckName = personalName;
    metadata.opponent.deckName = "Aufgelöstes Zufallsdeck";
    const renderIcons = (aiControlled: boolean) => {
      const props = {
        view,
        deckIconId: "Power" as const,
        agendaPointsToWin: view.agendaPointsToWin,
        scoreAreaCards: [],
        scoreAreaOpen: false,
        scoreAreaHighlighted: false,
        onToggleScoreArea: () => {},
      };
      return renderToStaticMarkup(
        <IntlProvider locale="de" messages={de} timeZone="UTC">
          <PlayerPanel {...props} title="Du" />
          <OpponentPanel {...props} aiControlled={aiControlled} />
        </IntlProvider>,
      );
    };
    const human = renderIcons(false);
    expect(human).toContain(`aria-label="${personalName}"`);
    expect(human.match(/data-deck-icon=/g)).toHaveLength(1);
    expect(human).not.toContain(metadata.opponent.deckName);
    expect(renderIcons(true)).toContain(
      `aria-label="${metadata.opponent.deckName}"`,
    );
    delete view.deckMetadata;
    const anonymous = renderIcons(true);
    expect(anonymous.match(/data-deck-icon=/g)).toHaveLength(2);
    expect(anonymous).not.toContain("matchDeckIcon");
  },
);

it.each(["corp", "runner"] as const)(
  "marks the Runner tag count in the %s view until the last tag is removed",
  (side) => {
    const state = createGameAfterSetup({ seed: "bar-runner-tags" });
    for (const tags of [0, 1, 3, 0]) {
      state.runner.tags = tags;
      const html = renderTurn(state, side);
      expect(html.match(/data-resource="tags"/g)).toHaveLength(1);
      expect(html).toContain(
        `data-resource="tags" data-tagged="${tags !== 0}"`,
      );
    }
  },
);

describe("turn number in player bars and the standalone action panel", () => {
  it("counts each side once across a truncated live event history", () => {
    let state = createGameAfterSetup({ seed: "bar-turn-27" });
    expect(renderTurn(state, "corp")).toContain("Zug 1");
    for (let round = 0; round < 13; round++) {
      state = toRunnerTurn(state);
      for (let click = 0; click < 4; click++)
        state = apply(state, "runner", (a) => a.type === "gain_credit");
      state = apply(state, "runner", (a) => a.type === "end_turn");
    }
    expect(state.eventLog.length).toBeGreaterThan(
      SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
    );
    for (const side of ["corp", "runner"] as const) {
      const html = renderTurn(state, side);
      expect(html.match(/Zug 27/g)).toHaveLength(1);
      expect(markupText(html)).toContain("Zug 27");
      expect(html).toContain("Wartet");
      expect(html).toContain("Noch 3 Aktionen");
      expect(renderTurn(state, side, false)).toContain("Zug: 27");
    }
    const runner = toRunnerTurn(state);
    for (const side of ["corp", "runner"] as const) {
      expect(renderTurn(runner, side)).toContain("Zug 28");
      expect(renderTurn(runner, side)).toContain("Noch 4 Aktionen");
    }
    expect(renderTurn(runner, "runner", true, "en")).toContain("Turn 28");
    expect(renderTurn(runner, "runner", true, "fr")).toContain("Tour 28");
  });

  it("keeps the number during discard and switches after the choice", () => {
    let state = createGameAfterSetup({ seed: "bar-turn-discard" });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = apply(state, "corp", (a) => a.type === "gain_credit");
    state = apply(state, "corp", (a) => a.type === "gain_credit");
    expect(markupText(renderTurn(state, "corp"))).toContain("Noch 1 Aktion");
    state = apply(state, "corp", (a) => a.type === "end_turn");
    expect(state.phase).toBe("corp_discard_phase");
    expect(renderTurn(state, "corp")).toContain("Zug 1 · Entscheidet");
    expect(renderTurn(state, "runner")).toContain("Zug 1");
    const runner = applyChoice(
      state,
      "corp",
      state.pendingChoice!.options[0]!.id,
    );
    expect(renderTurn(runner, "corp")).toContain("Zug 2");
    expect(renderTurn(runner, "runner")).toContain("Zug 2");
  });

  it("rejects a missing or invalid serial instead of guessing from events", () => {
    expect(() => currentTurnNumberForView({})).toThrow(
      "player_view_turn_serial_invalid",
    );
    expect(() => currentTurnNumberForView({ turnSerial: -1 })).toThrow(
      "player_view_turn_serial_invalid",
    );
  });
});

describe("turn actions in the resource strip", () => {
  it.each([
    ["corp_draw_phase", "runner", "corp"],
    ["corp_action_phase", "runner", "corp"],
    ["corp_discard_phase", "runner", "corp"],
    ["runner_action_phase", "corp", "runner"],
    ["runner_discard_phase", "corp", "runner"],
    ["setup", "runner", "runner"],
    ["game_over", "corp", "corp"],
  ] as const)(
    "shows %s with priority held by %s using the %s meter",
    (phase, activeSide, expected) => {
      expect(actionSlotSideForView({ phase, activeSide })).toBe(expected);
    },
  );

  it("keeps the Runner's remaining actions visible to both players while the Corp decides whether to rez Quandary", () => {
    const corpDeck = MECHANIC_SMOKE_DECKS.globalModifiers.corp;
    const corpTurn = createGameAfterSetup({
      seed: "resource-strip-quandary",
      corpDeck: {
        ...corpDeck,
        cards: [...corpDeck.cards, { id: 473, quantity: 1 }],
      },
    });
    const runnerTurn = toRunnerTurn(corpTurn);
    const ice = putCorpIceOnServer(runnerTurn, "hq", 473);
    const approach = apply(
      runnerTurn,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    expect(approach.activeSide).toBe("corp");
    const encounter = apply(
      approach,
      "corp",
      (action) => action.type === "rez_ice" && action.source === ice,
    );

    for (const side of ["corp", "runner"] as const) {
      expect(renderStrip(corpTurn, side)).toContain("Korp am Zug");
      expect(renderStrip(runnerTurn, side)).toContain(
        "Runner am Zug, 4 Aktionen",
      );
      for (const runState of [approach, encounter]) {
        expect(renderTurn(runState, side)).toContain("Zug 2");
        const strip = renderStrip(runState, side);
        expect(strip).toContain("Runner am Zug, 3 Aktionen");
        expect(strip).toContain("resourceStripTurn side-runner");
        expect(strip.match(/class="actionSlot available\b/g)).toHaveLength(3);
        expect(strip.match(/class="actionSlot spent\b/g)).toHaveLength(1);
      }
    }
  });
});

it("shows an offline opponent immediately in the board heading", () => {
  const state = createGameAfterSetup({ seed: "opponent-offline" });
  expect(renderTurn(state, "corp", true, "de", true)).toContain(
    'role="status">Offline',
  );
  expect(renderTurn(state, "corp", true, "fr", true)).toContain(
    'role="status">Hors ligne',
  );
  expect(renderTurn(state, "corp")).not.toContain("opponentOffline");
});
