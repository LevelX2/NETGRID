import {
  createCorpTurnForecast,
  createGameAfterSetup,
  getPlayerView,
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
import { installRunnerHardwareForTest } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { corpPlannedHqAccessCount } from "../corp/defense/corp-central-defense-facts-adapter";
import { corpServerAgendaExposure } from "../corp/defense/corp-server-protection-reserve";
import { assessCorpAgendaWindowRisk } from "../corp/defense/corp-agenda-window-risk";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const agenda = 406;
const secondAgenda = 408;
const hqInterface = 341;
const wall = 491;
const fillers = [449, 457, 473, 589];

function inspect(input: ReturnType<typeof nativeInput>) {
  const capacity = corpPlannedHqAccessCount(input);
  const exposure = corpServerAgendaExposure(input, "hq");
  const risk = assessCorpAgendaWindowRisk(input);
  if (!exposure || risk.knowledge !== "known")
    throw Error(`Incomplete HQ access facts: ${JSON.stringify(risk)}`);
  return { capacity, exposure, risk };
}

it.each([
  [1, false, false, false],
  [1, true, false, false],
  [3, false, false, false],
  [3, true, false, false],
  [5, false, false, false],
  [5, true, false, false],
  [3, true, true, false],
  [3, true, false, true],
] as const)(
  "holds the same Agenda in HQ (%i cards, Interface=%s, blocked=%s, another Agenda=%s)",
  (size, multi, blocked, second) => {
    let state: GameState = createGameAfterSetup({
      seed: "native-hq-hold-last-credit",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          { id: agenda, quantity: 1 },
          { id: secondAgenda, quantity: 1 },
          { id: wall, quantity: 38 },
          ...fillers.map((id) => ({ id, quantity: 1 })),
        ],
      },
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [{ id: hqInterface, quantity: 40 }],
      },
    });
    const check = () => expect(validateGameState(state).ok).toBe(true);
    function play(
      side: Side,
      type: LegalAction["type"],
      match: (action: LegalAction) => boolean = () => true,
    ) {
      const current = offered(state, side, (a) => a.type === type && match(a));
      expect(current.expiresAtStateVersion).toBe(state.stateVersion);
      const old = state.stateVersion;
      state = apply(state, current);
      expect(state.stateVersion).toBeGreaterThan(old);
      check();
    }
    play("corp", "mandatory_draw");
    state.corp.clicks = 1;
    const setup = RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(agenda)
      .withRezzedCorpIceOnServer("rd", wall);
    if (second) setup.withCorpCardInHq(secondAgenda);
    for (const id of fillers.slice(0, size - 1 - Number(second)))
      setup.withCorpCardInHq(id);
    if (blocked) {
      // Use a copy distinct from the already installed R&D Wall.
      setup.withRezzedCorpIceOnServer("hq", 473);
    }
    if (multi) installRunnerHardwareForTest(state, hqInterface);
    check();
    const initial = structuredClone(state);
    const hand = new Set(state.corp.hq);
    expect(hand.size).toBe(size);
    const held = state.corp.hq[0]!;
    expect(state.cardInstances[held]?.definitionId).toBe(agenda);
    const input = nativeInput(state, "corp");
    const credit = offered(state, "corp", (a) => a.type === "gain_credit");
    const forecast = createCorpTurnForecast(state);
    expect(forecast.version).toBe(state.stateVersion);
    const step = forecast.start(credit.actionId);
    if (!step.known) throw Error(step.reason);
    if (!step.runnerWindow.complete) throw Error(step.runnerWindow.reason);
    const projectedView = step.runnerWindow.projectedView;
    const predicted = inspect({
      ...input,
      legalActions: [],
      playerView: { ...projectedView, legalActions: [], publicEvents: [] },
    });

    play("corp", "gain_credit");
    expect(state.corp.clicks).toBe(0);
    play("corp", "end_turn");
    const current = nativeInput(state, "corp");
    const actual = inspect(current);
    expect(actual).toEqual(predicted);
    expect(projectedView.stateVersion).toBe(state.stateVersion);
    expect(projectedView.own.credits).toBe(initial.corp.credits + 1);
    expect(state.corp.hq).toEqual(initial.corp.hq);

    const capacity = multi ? 2 : 1;
    const distinct = Math.min(capacity, size);
    const hit = distinct / size;
    const total = current.playerView.own.gripOrHq.reduce(
      (points, card) => points + (card.agendaPoints ?? 0),
      0,
    );
    expect(
      current.playerView.own.gripOrHq.filter((c) => c.type === "agenda"),
    ).toHaveLength(second ? 2 : 1);
    expect(actual.capacity).toBe(capacity);
    expect(actual.exposure.expectedPoints).toBeCloseTo(hit * total);
    expect(actual.exposure.maximumPoints).toBe(total);
    expect(actual.risk.servers.find((s) => s.serverId === "hq")).toEqual({
      serverId: "hq",
      maximumPoints: total,
      conditionalExpectedPoints: actual.exposure.expectedPoints,
      accessProbability: { numerator: blocked ? 0 : 1, denominator: 1 },
    });
    expect(
      actual.risk.servers.find((s) => s.serverId === "rd")?.accessProbability
        .numerator ?? 0,
    ).toBe(0);
    expect(actual.risk.maximumAccessiblePoints).toBe(blocked ? 0 : total);
    // Turn exposure is an inventory-capped bound over several legal attacks,
    // not the probability of hitting this particular copy in one run.
    expect(actual.risk.runnerClicks).toBe(4);
    expect(actual.risk.conditionalPointExposure).toBeCloseTo(
      blocked ? 0 : size === 5 && !multi ? 1.6 : total,
    );

    play("runner", "start_run", (a) => a.payload?.serverId === "hq");
    if (blocked) {
      expect(state.run?.breach).toBeUndefined();
      expect(
        getPlayerView(state, "runner").legalActions.some(
          (a) => a.type === "access_card" || a.type === "break_subroutine",
        ),
      ).toBe(false);
      for (let steps = 0; state.run && steps < 5; steps++)
        play("runner", "continue_run");
      expect(state.run).toBeUndefined();
      expect(state.corp.hq).toEqual(initial.corp.hq);
    } else {
      const queue = state.run?.breach?.queue ?? [];
      expect(queue).toHaveLength(distinct);
      const actualTargets = new Set(queue.map((entry) => entry.cardInstanceId));
      expect(actualTargets.size).toBe(distinct);
      expect(
        queue.every(
          (entry) => entry.zone === "hq" && hand.has(entry.cardInstanceId),
        ),
      ).toBe(true);
      const publicProgress = getPlayerView(state, "runner").run?.breach
        ?.accessProgress;
      expect(publicProgress?.serverCardsTotal).toBe(distinct);
      if (size === 1) expect([...actualTargets]).toEqual([held]);
      for (const target of queue) {
        play("runner", "access_card");
        expect(state.eventLog.at(-1)?.privatePayload?.runner).toMatchObject({
          legalAction: { payload: { accessedCardId: target.cardInstanceId } },
        });
        if (state.run?.accessedCardId === target.cardInstanceId)
          play("runner", "steal_agenda");
      }
      expect(state.run).toBeUndefined();
    }
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);
