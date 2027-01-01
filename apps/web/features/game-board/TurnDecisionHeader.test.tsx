import {
  createGameAfterSetup,
  getPlayerView,
  applyAction,
  getLegalActions,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import type { ReactNode } from "react";
import type { ApiPlayerClockSnapshot, Side } from "@netgrid/shared";
import { MatchClockProvider } from "./MatchClockCluster";
import {
  createPlayerClockUpdates,
  currentPlayerClockObservation,
} from "../match-session/player-clock-updates";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { APP_LOCALES, type AppLocale } from "../../i18n/locale";
import { TurnDecisionHeader } from "./TurnDecisionHeader";
import { PhoneBoardBar } from "./PhoneBoardBar";
import { RunTimelineHeading } from "./RunTimelineHeading";
import { GameScreen } from "./GameScreen";
import { turnDecisionHost } from "../match-session/match-overlay-presentation";
import { trioFixture } from "../../../../tests/cards/breaker-trio/fixture";
import { apply, toRunnerTurn, toRunnerTurnFromCorpMain, toCorpTurnFromRunnerMain } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const noop = () => {};
const render = (locale: AppLocale, children: ReactNode) =>
  renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={{ de, en, fr }[locale]}
      timeZone="UTC"
    >
      {children}
    </IntlProvider>,
  );
const count = (html: string) =>
  html.match(/data-testid="turn-decision-status"/g)?.length ?? 0;
const initial = () =>
  toRunnerTurn(createGameAfterSetup({ seed: "turn-header" }));
it.each(APP_LOCALES)(
  "shows the last-click status to both the player and the bot opponent in %s",
  (locale) => {
    const copy = { de, en, fr }[locale].Board.turnDecision;
    for (const side of ["corp", "runner"] as const) {
      let state =
        side === "runner"
          ? initial()
          : apply(
              createGameAfterSetup({ seed: "corp-header" }),
              "corp",
              (a) => a.type === "mandatory_draw",
            );
      const clicks = state[side].clicks;
      for (let i = 0; i <= clicks; i++) {
        // Grant an extra action mid-turn without restarting the ordinal.
        if (i === 1) state[side].clicks++;
        for (const viewer of ["corp", "runner"] as const) {
          const html = render(
            locale,
            <TurnDecisionHeader
              view={getPlayerView(state, viewer)}
              audience="botOpponent"
            />,
          );
          expect(html).toContain(copy.step.actions.replace("{number}", String(i + 1)));
        }
        state = apply(state, side, (a) => a.type === "gain_credit");
      }
      for (const viewer of ["corp", "runner"] as const) {
        const html = render(
          locale,
          <TurnDecisionHeader
            view={getPlayerView(state, viewer)}
            audience="botOpponent"
          />,
        );
        expect(html).toContain(copy.phase.action);
        expect(html).toContain(copy.step.beforeEnd);
        expect(html).toContain(viewer === side ? copy.you : copy.bot);
      }
    }
  },
);
it("starts at action one again on both turn changes", () => {
  let state = apply(initial(), "runner", a => a.type === "gain_credit");
  state = toCorpTurnFromRunnerMain(state);
  expect(getPlayerView(state, "runner").turnActionsSpent).toBeUndefined();
  state = apply(state, "corp", a => a.type === "gain_credit");
  expect(getPlayerView(state, "runner").turnActionsSpent).toBe(1);
  state = toRunnerTurnFromCorpMain(state);
  expect(getPlayerView(state, "corp").turnActionsSpent).toBeUndefined();
});

function runView() {
  const state = initial();
  const action = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  const next = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { reinforcedWindowHold: { corp: true } },
  );
  if (!next.ok) throw Error(next.error.message);
  return getPlayerView(next.state, "corp");
}
it.each(APP_LOCALES)(
  "renders the actual two-line status, bot/opponent distinction and neutral observer in %s",
  (locale) => {
    const s = initial(),
      own = getPlayerView(s, "runner"),
      opponent = getPlayerView(s, "corp"),
      copy = { de, en, fr }[locale].Board.turnDecision;
    const ownHtml = render(
        locale,
        <TurnDecisionHeader view={own} audience="human" />,
      ),
      botHtml = render(
        locale,
        <TurnDecisionHeader view={opponent} audience="botOpponent" />,
      ),
      neutral = render(
        locale,
        <TurnDecisionHeader view={own} audience="observer" />,
      );
    expect(count(ownHtml)).toBe(1);
    expect(ownHtml).toContain(copy.you);
    expect(ownHtml).toContain(copy.phase.action);
    expect(ownHtml).toContain(copy.step.actions.replace("{number}", "1"));
    expect(botHtml).toContain(copy.bot);
    expect(neutral).not.toContain(copy.you);
    expect(neutral).toContain(
      copy.sideDecides.replace("{side}", copy.side.runner),
    );
    const phone = render(
      locale,
      <PhoneBoardBar
        view={own}
        hand={<button>Hand</button>}
        decision={<button>Decision</button>}
        handRequired={false}
        turnStatus={<TurnDecisionHeader view={own} audience="human" />}
        log={null}
        logOpen={false}
        onLog={noop}
        serverContext={null}
        repairActive={false}
      />,
    );
    expect(count(phone)).toBe(1);
    expect(phone).toContain('class="phoneDecision" hidden=""');
    expect(phone).toContain('class="phoneHand" hidden=""');
    expect(phone.indexOf('data-testid="turn-decision-status"')).toBeGreaterThan(
      phone.indexOf('class="phoneDecision"'),
    );
    const v = runView();
    const runHtml = render(
      locale,
      <RunTimelineHeading
        view={v}
        turnStatusAudience="human"
        serverLabel="HQ"
        phaseLabel="current"
        hiddenIceLabel="hidden"
        statusLabel={copy.step.beforeAccess}
        cardPresentationsById={{}}
      />,
    );
    expect(count(runHtml)).toBe(1);
    expect(runHtml).toContain('class="runTimelineServerLabel"');
    expect(runHtml).toContain(copy.you);
    expect(runHtml).toContain(copy.step.runStart);
    expect(runHtml).not.toContain(copy.step.beforeAccess);
    expect(runHtml).not.toContain('class="runTimelineDetail"');
  },
);
it("selects a single host through docked, floating, inline/separate run, choice and phone transitions", () => {
  const base = {
    phoneBoard: false,
    showRunWindow: false,
    showFloatingActionPanel: false,
    actionPanelMode: "docked" as const,
    floatingPanelNeededDuringRun: false,
    repairActive: false,
  };
  expect(turnDecisionHost(base)).toBe("dock");
  expect(
    turnDecisionHost({
      ...base,
      showFloatingActionPanel: true,
      actionPanelMode: "floating",
    }),
  ).toBe("floating");
  expect(turnDecisionHost({ ...base, showRunWindow: true })).toBe("run");
  expect(
    turnDecisionHost({
      ...base,
      showRunWindow: true,
      floatingPanelNeededDuringRun: true,
    }),
  ).toBe("dock");
  expect(
    turnDecisionHost({
      ...base,
      showRunWindow: true,
      showFloatingActionPanel: true,
      actionPanelMode: "floating",
      floatingPanelNeededDuringRun: true,
    }),
  ).toBe("floating");
  expect(
    turnDecisionHost({
      ...base,
      phoneBoard: true,
      showRunWindow: true,
      showFloatingActionPanel: true,
    }),
  ).toBe("phone");
  const status = (
    <TurnDecisionHeader
      view={getPlayerView(initial(), "runner")}
      audience="human"
    />
  );
  const html = render(
    "de",
    <GameScreen
      chronicleWidth="off"
      rightRailCollapsed
      phoneBoard={false}
      inlineRun={false}
      scoredActions={null}
      pacing={null}
      runWindow={null}
      actions={<button>Actual action</button>}
      actionStatus={status}
      specialZones={null}
      railRef={null}
      phoneBar={null}
      desktopHand={null}
    >
      board
    </GameScreen>,
  );
  expect(count(html)).toBe(1);
  expect(html.indexOf('data-testid="turn-decision-status"')).toBeLessThan(
    html.indexOf("Actual action"),
  );
});

it("preserves actual public ICE position detail when the common header owns the run", () => {
  const v = getPlayerView(trioFixture([710], "Shotgun Wire").state, "runner");
  const html = render(
    "de",
    <RunTimelineHeading
      view={v}
      turnStatusAudience="human"
      serverLabel="HQ"
      phaseLabel="Encounter"
      hiddenIceLabel="hidden"
      statusLabel="extra"
      cardPresentationsById={{}}
    />,
  );
  expect(count(html)).toBe(1);
  expect(html).toContain('class="runTimelineDetail"');
  expect(html).toContain("ICE 1");
  expect(html).toContain('class="runTimelineServerLabel"');
});

it.each(APP_LOCALES)(
  "renders the confirmed unclocked owner for each side in the actual Fort window (%s)",
  (locale) => {
    let state = initial();
    const hold = { corp: true, runner: true };
    const native = (side: Side, type: string, option?: string) => {
      const a = getLegalActions(state, side).find((a) => a.type === type)!;
      const result = applyAction(
        state,
        {
          matchId: state.matchId,
          side,
          actionId: a.actionId,
          clientKnownStateVersion: state.stateVersion,
          ...(option
            ? {
                selectedChoices: {
                  choiceId: state.pendingChoice!.choiceId,
                  selectedOptionIds: [option],
                },
              }
            : {}),
        },
        { reinforcedWindowHold: hold },
      );
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
    };
    const action = getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!;
    const opened = applyAction(
      state,
      {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      },
      { reinforcedWindowHold: hold },
    );
    if (!opened.ok) throw Error(opened.error.message);
    state = opened.state;
    native("corp", "resolve_choice", "pass");
    native("corp", "decline_rez");
    const copy = { de, en, fr }[locale].Board.turnDecision;
    const clock = (owner: Side): ApiPlayerClockSnapshot => ({
      schemaVersion: "player-clock-v1",
      matchStartedAtMs: 1,
      serverNowMs: 2,
      mode: "none",
      decisionOwnerSide: owner,
      warningLevel: "none",
    });
    const updates = createPlayerClockUpdates();
    const html = (
      side: Side,
      owner: Side,
      audience: "human" | "botOpponent" = "human",
    ) =>
      render(
        locale,
        <MatchClockProvider
          snapshot={clock(owner)}
          matchId={state.matchId}
          matchVersion={state.stateVersion}
          side={side}
          updates={updates}
        >
          <TurnDecisionHeader
            view={getPlayerView(state, side)}
            audience={audience}
          />
        </MatchClockProvider>,
      );
    expect(html("corp", "corp")).toContain(copy.you);
    expect(html("corp", "corp")).toContain(copy.step.fortReaction);
    expect(html("corp", "corp")).not.toContain(copy.youMayReact);
    expect(html("runner", "corp")).toContain(
      copy.sideDecides.replace("{side}", copy.side.corp),
    );
    expect(html("runner", "corp", "botOpponent")).toContain(copy.bot);
    expect(html("runner", "corp")).not.toContain(copy.step.beforeAccess);
    native("corp", "decline_rez");
    expect(html("runner", "runner")).toContain(copy.you);
    expect(html("runner", "runner")).toContain(copy.step.beforeAccess);
    expect(html("corp", "runner")).toContain(
      copy.sideDecides.replace("{side}", copy.side.runner),
    );
    const expected = {
      matchId: state.matchId,
      matchVersion: state.stateVersion,
      side: "runner" as const,
    };
    const old = {
      ...expected,
      matchVersion: expected.matchVersion - 1,
      clock: clock("corp"),
    };
    updates.publish(old);
    expect(
      currentPlayerClockObservation(updates.getSnapshot(), expected),
    ).toBeNull();
    updates.publish({ ...expected, side: "corp", clock: clock("corp") });
    expect(
      currentPlayerClockObservation(updates.getSnapshot(), expected),
    ).toBeNull();
    updates.publish({
      ...expected,
      matchId: "different-match",
      clock: clock("corp"),
    });
    expect(
      currentPlayerClockObservation(updates.getSnapshot(), expected),
    ).toBeNull();
    updates.publish({ ...expected, clock: clock("runner") });
    expect(
      currentPlayerClockObservation(updates.getSnapshot(), expected)?.clock
        .decisionOwnerSide,
    ).toBe("runner");
  },
);
