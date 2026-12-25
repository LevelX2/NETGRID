import { compareNativeDraw } from "./corp-draw-comparison.test-support";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type DeckDefinition,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const wall = 450;
const wallBreaker = 31;
const agendaDefinition = 65;

function step(s: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(s.stateVersion);
  expect(getLegalActions(s, action.side)).toContainEqual(action);
  const out = applyAction(s, {
    matchId: s.matchId,
    actionId: action.actionId,
    side: action.side,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!out.ok) throw Error(out.error.code + ": " + out.error.message);
  expect(out.state.stateVersion).toBeGreaterThan(s.stateVersion);
  expect(validateGameState(out.state)).toEqual({ ok: true, errors: [] });
  return out.state;
}

function fixedCopies(deck: DeckDefinition, ids: number[]): DeckDefinition {
  return {
    ...deck,
    cards: [
      ...deck.cards.filter((card) => !ids.includes(card.id)),
      ...ids.map((id) => ({ id, quantity: 1 })),
    ],
  };
}

function prepare(breakerVisible: boolean, focused = false) {
  const started = createGameAfterSetup({
    seed: "native-visible-breaker-after-draw",
    corpDeck: fixedCopies(
      focused
        ? { ...DEMO_DECKS.demo_corp_001, cards: [{ id: 596, quantity: 7 }] }
        : DEMO_DECKS.demo_corp_001,
      [wall, agendaDefinition],
    ),
    runnerDeck: fixedCopies(DEMO_DECKS.demo_runner_001, [wallBreaker]),
  });
  const s = step(
    started,
    offered(started, "corp", (a) => a.type === "mandatory_draw"),
  );
  const fixture = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaDefinition)
    .withRunnerCredits(5)
    .withCorpCredits(focused ? 6 : 5)
    .withRunnerCardInGrip(wallBreaker);
  const breaker = s.runner.grip.find(
    (id) => s.cardInstances[id]?.definitionId === wallBreaker,
  );
  const agenda = s.corp.hq[0];
  const ice = s.corp.rd.find(
    (id) => s.cardInstances[id]?.definitionId === wall,
  );
  if (!ice || !agenda || !breaker) throw Error("missing fixture instance");
  s.corp.rd = [ice, ...s.corp.rd.filter((id) => id !== ice)];
  if (breakerVisible) {
    fixture.withRunnerProgramInstalled(wallBreaker);
    s.runner.memoryUsed = 1;
  } else {
    s.runner.grip = s.runner.grip.filter((id) => id !== breaker);
    s.runner.stack.push(breaker);
    s.cardInstances[breaker]!.zone = { side: "runner", zone: "stack" };
  }
  expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
  const draw = offered(s, "corp", (a) => a.type === "draw_card");
  expect(createCorpTurnForecast(s).start(draw.actionId)).toEqual({
    known: false,
    reason: "information_boundary",
  });
  const drawn = step(s, draw);
  expect(drawn.corp.hq).toEqual([agenda, ice]);
  return { s, drawn, agenda, ice, breaker };
}

it.each([false, true])(
  "prices a single effective ICE among seven other cards, visible breaker: %s",
  (breakerVisible) => {
    // The only agenda is in HQ and all seven non-ICE copies remain in R&D.
    const { s, agenda } = prepare(breakerVisible, true);
    const { linear, drawn } = compareNativeDraw(s, agenda, "new_remote", wall);
    expect(linear).toMatchObject({
      status: "known",
      covered: 8,
      quoted: 8,
      remaining: 8,
      preference: breakerVisible ? "tie" : "draw_card",
      margin: breakerVisible ? 0 : 21 / 8,
    });
    expect(drawn.choice).toMatchObject({
      leaders: [{ lane: breakerVisible ? "keep" : "install", at: "fort" }],
    });
    expect(
      drawn.options.find(
        (o) =>
          o.lane === "install" &&
          o.price.status === "known" &&
          o.price.at === "fort",
      )?.price,
    ).toMatchObject({
      balance: 0,
      reserve: 4,
      attack: { rez: 2, exposure: breakerVisible ? 2 : 0 },
      kind: "second",
    });
    if (!breakerVisible)
      expect(linear).toMatchObject({
        contributions: { liquidity: -2 / 8, clicks: -3 / 8, exposure: 26 / 8 },
      });
  },
);

function run(
  s: GameState,
  fort: string,
  ice: string,
  breaker: string,
  mode: "bare" | "decline" | "rez",
) {
  let state = step(
    s,
    offered(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === fort,
    ),
  );
  let rez: number | undefined;
  let paidBreak: number | undefined;
  let access = false;
  for (let n = 0; state.run && n < 16; n++) {
    const actions = getLegalActions(state, state.activeSide);
    const rezAction = actions.find(
      (a) => a.type === "rez_ice" && a.source === ice,
    );
    const breakAction = actions.find(
      (a) => a.type === "break_subroutine" && a.source === breaker,
    );
    const action =
      mode === "rez" && rezAction
        ? rezAction
        : (breakAction ??
          actions.find((a) => a.type === "steal_agenda") ??
          offered(state, state.activeSide, (a) =>
            ["decline_rez", "continue_run", "access_card"].includes(a.type),
          ));
    const next = step(state, action);
    if (action.type === "rez_ice") {
      expect(next.cardInstances[ice]?.rezzed).toBe(true);
      rez = state.corp.credits - next.corp.credits;
      expect(rez).toBe(
        action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
      );
    }
    if (action.type === "break_subroutine") {
      expect(state.run.encounteredIceId).toBe(ice);
      paidBreak = state.runner.credits - next.runner.credits;
      expect(paidBreak).toBe(
        action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
      );
    }
    access ||= action.type === "access_card";
    state = next;
  }
  expect(state.run).toBeUndefined();
  expect(s.corp.credits - state.corp.credits).toBe(rez ?? 0);
  expect(s.runner.credits - state.runner.credits).toBe(paidBreak ?? 0);
  return { state, access, rez, paidBreak };
}

it.each([false, true])(
  "separates stopping access from a paid breakthrough, visible breaker: %s",
  (breakerVisible) => {
    const { s, drawn, agenda, ice, breaker } = prepare(breakerVisible);
    const installAt = (
      state: GameState,
      source: string,
      target: string,
      placement: string,
    ) =>
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === target &&
          a.payload.placement === placement,
      );
    for (const withIce of [true, false]) {
      const iceInstall = withIce
        ? installAt(drawn, ice, "new_remote", "ice")
        : undefined;
      const beforeAgenda = iceInstall ? step(drawn, iceInstall) : drawn;
      const target = iceInstall
        ? beforeAgenda.corp.servers.find((f) => f.ice.includes(ice))?.id
        : "new_remote";
      if (!target) throw Error("missing new fort");
      const installAgenda = installAt(beforeAgenda, agenda, target, "root");
      let forecast;
      if (iceInstall) {
        const first = createCorpTurnForecast(drawn).start(iceInstall.actionId);
        if (!first.known) throw Error(first.reason);
        const option = first.continuations.find((c) =>
          c.matches(installAgenda),
        );
        if (!option) throw Error("missing real agenda continuation");
        forecast = option.project();
      } else {
        forecast = createCorpTurnForecast(drawn).start(installAgenda.actionId);
      }
      if (!forecast.known) throw Error(forecast.reason);
      if (!forecast.runnerWindow.complete)
        throw Error(forecast.runnerWindow.reason);
      const placed = step(beforeAgenda, installAgenda);
      expect(placed.corp.clicks).toBe(withIce ? 0 : 1);
      const fort = placed.corp.servers.find((f) => f.root.includes(agenda));
      if (!fort) throw Error("missing installed agenda");
      expect(fort.ice).toEqual(withIce ? [ice] : []);
      const start = step(
        placed,
        offered(placed, "corp", (a) => a.type === "end_turn"),
      );
      const input = nativeInput(start, "corp");
      const blocked = withIce && !breakerVisible;
      let rezCost: number | undefined;
      for (const view of [
        forecast.runnerWindow.projectedView,
        input.playerView,
      ]) {
        const projectedFort = view.servers.find((f) => f.id === fort.id);
        expect(projectedFort?.root.map((c) => c.instanceId)).toEqual([agenda]);
        if (breakerVisible) {
          const installed = start.cardInstances[breaker]!;
          expect(installed.publicInstallation).toBeDefined();
          expect(installed.publicInstallation).not.toBe(breaker);
          expect(view.opponent.rig).toMatchObject([
            { instanceId: installed.publicInstallation, definitionId: wallBreaker },
          ]);
        } else {
          expect(view.opponent.rig ?? []).toHaveLength(0);
        }
        expect(view.opponent.credits).toBe(start.runner.credits);
        expect(view.own.credits).toBe(start.corp.credits);
        if (withIce) {
          const card = projectedFort?.ice[0];
          expect(card?.instanceId).toBe(ice);
          const quote = card?.effectiveRezCostQuote;
          if (!quote?.complete || quote.costKind !== "fixed")
            throw Error("missing fresh fixed rez quote");
          expect(quote.projectedServerId).toBe(fort.id);
          expect(quote.expiresAtStateVersion).toBe(view.stateVersion);
          expect(quote.finalCredits).toBe(2);
          rezCost = quote.finalCredits;
        }
        const result = assessCorpAgendaProtectionWindow(
          input,
          view,
          fort.id,
          { creditBreakdown: [], hardClickReserve: 0 },
          { numerator: 0, denominator: 1 },
          0,
        );
        expect(result).toMatchObject({
          knowledge: "known",
          fundedProtection: blocked,
          // Tied access odds prefer a path that leaves the Runner fewer
          // credits; this comparison is not the Corp's in-run decision.
          totalSelectedRezCost: withIce ? rezCost : 0,
          selectedRezCosts: withIce
            ? [
                expect.objectContaining({
                  iceInstanceId: ice,
                  credits: rezCost,
                }),
              ]
            : [],
          protection: {
            runnerAccessSuccessProbability: {
              numerator: blocked ? 0 : 1,
              denominator: 1,
            },
          },
        });
        // The modeled runner may use all clicks except the run for basic income;
        // the actual run below starts immediately with the same liquid balance.
        if (result.knowledge === "known" && !blocked)
          expect(result.protection.runnerCreditsRemainingOnBestAccessPath).toBe(
            start.runner.credits + start.runner.clicks - 1 - (withIce ? 1 : 0),
          );
      }
      const modes = !withIce
        ? (["bare"] as const)
        : breakerVisible
          ? (["decline", "rez"] as const)
          : (["rez"] as const);
      for (const mode of modes) {
        const out = run(start, fort.id, ice, breaker, mode);
        expect(out.rez).toBe(mode === "rez" ? rezCost : undefined);
        expect(out.paidBreak).toBe(
          breakerVisible && mode === "rez" ? 1 : undefined,
        );
        expect(out.access).toBe(!blocked);
        expect(out.state.runner.scoreArea.includes(agenda)).toBe(!blocked);
        expect(
          out.state.corp.servers
            .find((f) => f.id === fort.id)
            ?.root.includes(agenda) ?? false,
        ).toBe(blocked);
        const afterPoints = getPlayerView(out.state, "runner").own.agendaPoints;
        expect(
          afterPoints - getPlayerView(start, "runner").own.agendaPoints,
        ).toBe(blocked ? 0 : 2);
        const replay = replayEvents(
          s,
          out.state.eventLog.slice(s.eventLog.length),
        );
        expect(replay.ok, replay.errors.join("\n")).toBe(true);
        expect(hashState(replay.state)).toBe(hashState(out.state));
      }
    }
  },
);
