import {
  createCorpTurnForecast,
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { corpPlannedHqAccessCount } from "../corp/defense/corp-central-defense-facts-adapter";
import { corpServerAgendaExposure } from "../corp/defense/corp-server-protection-reserve";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { assertAiInputIsSideSafe } from "./side-safe-input";

const small = 413; // Executive Extraction, 1 point
const large = 408; // Corporate War, 3 points
const rdWall = 491;
const hqWall = 473;

function act(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  match: (a: LegalAction) => boolean = () => true,
) {
  const action = offered(state, side, (a) => a.type === type && match(a));
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const next = apply(state, action);
  expect(next.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(next).ok).toBe(true);
  return next;
}

function position(blockedHq: boolean) {
  const state = act(
    createGameAfterSetup({
      seed: "native-corp-risk-concentration",
      agendaPointsToWin: 7,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          { id: small, quantity: 1 },
          { id: large, quantity: 1 },
          { id: rdWall, quantity: 37 },
          { id: hqWall, quantity: 1 },
        ],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
    "corp",
    "mandatory_draw",
  );
  state.corp.clicks = 1;
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(20)
    .withCorpHqSize(0)
    .withCorpCardInHq(small)
    .withCorpCardInHq(large)
    .withRezzedCorpIceOnServer("rd", rdWall);
  if (blockedHq) fixture.withRezzedCorpIceOnServer("hq", hqWall);
  expect(state.corp.hq).toHaveLength(2);
  expect(state.runner.rig.programs).toEqual([]);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

function run(
  state: GameState,
  target: "hq" | "r1",
  blocked: boolean,
  available: readonly string[],
) {
  const { clicks, credits } = state.runner;
  state = act(
    state,
    "runner",
    "start_run",
    (a) => a.payload?.serverId === target,
  );
  if (blocked) {
    for (let turn = 0; state.run && turn < 5; turn++) {
      expect(state.run.breach).toBeUndefined();
      state = act(state, "runner", "continue_run");
    }
  } else {
    expect(state.run?.breach?.queue).toHaveLength(1);
    state = act(state, "runner", "access_card");
    // Observe the actual revealed card; never choose a target using hidden order.
    const revealed = state.run?.accessedCardId;
    expect(available).toContain(revealed);
    state = act(state, "runner", "steal_agenda");
    expect(state.runner.scoreArea).toContain(revealed);
  }
  expect(state.run).toBeUndefined();
  expect(state.runner).toMatchObject({ clicks: clicks - 1, credits });
  return state;
}

it.each([false, true])(
  "measures HQ/remote concentration and plays the exposures (blocked HQ=%s)",
  (blockedHq) => {
    const initial = position(blockedHq);
    const smallId = initial.corp.hq[0]!;
    const largeId = initial.corp.hq[1]!;
    for (const [installedId, remotePoints, hqMax, hqExpected] of [
      [undefined, 0, 3, 2],
      [smallId, 1, 3, 3],
      [largeId, 3, 1, 1],
    ] as const) {
      let state = structuredClone(initial);
      const input = nativeInput(state, "corp");
      expect(assertAiInputIsSideSafe(input)).toBe(true);
      const kind = installedId ? "install_card" : "gain_credit";
      const matches = (action: LegalAction) =>
        !installedId ||
        (action.source === installedId &&
          action.payload?.placement === "root" &&
          action.payload.serverId === "new_remote");
      const head = offered(state, "corp", (a) => a.type === kind && matches(a));
      const forecast = createCorpTurnForecast(state);
      expect(forecast.version).toBe(state.stateVersion);
      const step = forecast.start(head.actionId);
      if (!step.known) throw Error(step.reason);
      if (!step.runnerWindow.complete) throw Error(step.runnerWindow.reason);
      const projection = step.runnerWindow.projectedView;
      const projectedInput = {
        ...input,
        legalActions: [],
        playerView: { ...projection, legalActions: [], publicEvents: [] },
      };
      const risk = assessCorpAgendaWindowRisk(projectedInput);
      if (risk.knowledge !== "known") throw Error(risk.reason);
      expect(corpPlannedHqAccessCount(projectedInput)).toBe(1);
      expect(corpServerAgendaExposure(projectedInput, "hq")).toEqual({
        maximumPoints: hqMax,
        expectedPoints: hqExpected,
      });
      expect(corpServerAgendaExposure(projectedInput, "rd")).toEqual({
        maximumPoints: 0,
        expectedPoints: 0,
      });
      expect(corpServerAgendaExposure(projectedInput, "r1")).toEqual(
        installedId
          ? { maximumPoints: remotePoints, expectedPoints: remotePoints }
          : undefined,
      );
      expect(risk.servers.find((s) => s.serverId === "hq")).toMatchObject({
        maximumPoints: hqMax,
        conditionalExpectedPoints: hqExpected,
        accessProbability: { numerator: Number(!blockedHq), denominator: 1 },
      });
      const remoteRisk = risk.servers.find((s) => s.serverId === "r1");
      if (installedId)
        expect(remoteRisk).toMatchObject({
          maximumPoints: remotePoints,
          conditionalExpectedPoints: remotePoints,
          accessProbability: { numerator: 1, denominator: 1 },
        });
      else expect(remoteRisk).toBeUndefined();
      const turnBound = blockedHq ? remotePoints : 4;
      expect(risk).toMatchObject({
        maximumAccessiblePoints: turnBound,
        conditionalPointExposure: turnBound,
        terminalAccessPossible: false,
        runnerClicks: 4,
        jointRezCredits: 0,
      });
      expect(risk.uncertainties).toContain(
        "access_exposure_bound_not_steal_or_score_probability",
      );

      state = act(state, "corp", kind, matches);
      expect(state.corp).toMatchObject({
        clicks: 0,
        credits: installedId ? 20 : 21,
      });
      state = act(state, "corp", "end_turn");
      expect(state.stateVersion).toBe(projection.stateVersion);
      expect(assessCorpAgendaWindowRisk(nativeInput(state, "corp"))).toEqual(
        risk,
      );
      expect(state.runner).toMatchObject({
        clicks: risk.runnerClicks,
        credits: risk.runnerCredits,
      });
      // These are prescribed runs on one continuing state, not a model of Runner policy.
      state = run(state, "hq", blockedHq, state.corp.hq);
      if (installedId) state = run(state, "r1", false, [installedId]);
      else if (!blockedHq) state = run(state, "hq", false, state.corp.hq);
      expect(state.runner.scoreArea).toHaveLength(
        blockedHq ? Number(Boolean(installedId)) : 2,
      );
      expect(nativeInput(state, "corp").playerView.opponent.agendaPoints).toBe(
        turnBound,
      );
      expect(state.winner).toBeNull();
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok && hashState(replay.state)).toBe(hashState(state));
    }
  },
);
