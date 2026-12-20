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
  type GameState,
  type LegalAction,
  type ServerId,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { toRunnerTurnFromCorpMain } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { actionCreditCost } from "../runtime/action-cost";

const ICE = 491;
const AGENDA = 588;
const NO_RESERVE = { creditBreakdown: [], hardClickReserve: 0 } as const;
const STOP = { numerator: 0, denominator: 1 } as const;
const OPEN = { numerator: 1, denominator: 1 } as const;

function apply(state: GameState, current: LegalAction) {
  expect(current.expiresAtStateVersion).toBe(state.stateVersion);
  const next = applyAction(state, {
    matchId: state.matchId,
    side: current.side,
    actionId: current.actionId,
    clientKnownStateVersion: current.expiresAtStateVersion,
  });
  if (!next.ok) throw Error(next.error.code);
  expect(next.stateHash).toBe(hashState(next.state));
  return next.state;
}

function fixture() {
  const deck = DEMO_DECKS.demo_corp_001;
  const setup = createGameAfterSetup({
    seed: "native-draw-agenda-access-pair",
    corpDeck: {
      ...deck,
      cards: [
        ...deck.cards.filter(({ id }) => id !== ICE),
        { id: ICE, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const state = apply(
    setup,
    offered(setup, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(AGENDA)
    .withCorpCredits(4);
  expect(state.corp.clicks).toBe(3);
  const agenda = state.corp.hq[0]!;
  const top = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]?.definitionId === ICE,
  );
  expect(top).toBeGreaterThanOrEqual(0);
  [state.corp.rd[0], state.corp.rd[top]] = [
    state.corp.rd[top]!,
    state.corp.rd[0]!,
  ];
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda };
}

function install(state: GameState, source: string, serverId: ServerId) {
  return offered(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === serverId,
  );
}

function run(state: GameState, site: ServerId, agenda: string, ice?: string) {
  let s = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === site,
    ),
  );
  if (ice) {
    const rez = offered(
      s,
      "corp",
      (a) => a.type === "rez_ice" && a.source === ice,
    );
    const freshPrice = getPlayerView(state, "corp")
      .servers.find(({ id }) => id === site)
      ?.ice.find(({ instanceId }) => instanceId === ice)?.effectiveRezCostQuote;
    if (!freshPrice?.complete) throw Error("No fresh rez price");
    expect(freshPrice).toMatchObject({
      targetServerId: site,
      expiresAtStateVersion: state.stateVersion,
      finalCredits: 3,
    });
    expect(actionCreditCost(rez)).toBe(freshPrice.finalCredits);
    s = apply(s, rez);
    expect(s.corp.credits).toBe(state.corp.credits - freshPrice.finalCredits);
    s = apply(
      s,
      offered(s, "runner", (a) => a.type === "continue_run"),
    );
    expect(s.run).toBeUndefined();
    expect(
      s.eventLog
        .slice(state.eventLog.length)
        .some((event) => event.publicPayload.runSuccessful === true),
    ).toBe(false);
    expect(s.corp.servers.find(({ id }) => id === site)?.root).toContain(
      agenda,
    );
    expect(s.runner.scoreArea).not.toContain(agenda);
    return s;
  }

  for (let i = 0; i < 10 && s.run; i++) {
    const actions = getLegalActions(s, s.activeSide);
    const access = actions.find((a) => a.type === "access_card");
    if (access) {
      s = apply(s, access);
      expect(s.run?.accessedCardId).toBe(agenda);
      expect(s.runner.scoreArea).not.toContain(agenda);
      const steal = offered(s, "runner", (a) => a.type === "steal_agenda");
      s = apply(s, steal);
      expect(s.runner.scoreArea).toContain(agenda);
      expect(s.corp.credits).toBe(state.corp.credits);
      return s;
    }
    s = apply(
      s,
      offered(s, s.activeSide, (a) => a.type === "continue_run"),
    );
  }
  throw Error("Run did not reach actual agenda access");
}

it("isolates the effect of the drawn ICE on access to the exact same agenda", () => {
  const { state: before, agenda } = fixture();
  expect(compareNativeDraw(before, agenda, "new_remote", ICE)).toMatchObject({
    withIce: {
      status: "reached",
      clicksLeft: 0,
      defense: { access: 0, rez: 3, cashAfterRez: 1, usesDrawnIce: true },
      scoring: { funded: false, shortBy: 2 },
    },
    withoutIce: {
      status: "reached",
      clicksLeft: 1,
      defense: { access: 1, rez: 0, cashAfterRez: 4 },
    },
    vsKeep: {
      accessReduction: 1,
      reservedAccessReduction: 0,
      extraClicks: 1,
      hqExpectedIncrease: 0,
    },
  });
  const draw = offered(before, "corp", (a) => a.type === "draw_card");
  expect(createCorpTurnForecast(before).start(draw.actionId)).toEqual({
    known: false,
    reason: "information_boundary",
  });
  const drew = apply(before, draw);
  const input = nativeInput(drew, "corp");
  const drawn = input.playerView.own.gripOrHq.find(
    (c) => c.known && c.definitionId === ICE,
  );
  if (!drawn) throw Error("No real ICE draw");
  const ice = drawn.instanceId;
  expect(before.corp.hq).not.toContain(ice);

  const installed = install(drew, ice, "new_remote");
  const previewA = createCorpTurnForecast(drew).start(installed.actionId);
  if (!previewA.known) throw Error(previewA.reason);
  const withIce = apply(drew, installed);
  const viaIce = withIce.corp.servers.find((s) => s.ice.includes(ice));
  if (!viaIce || viaIce.kind !== "remote") throw Error("Missing concrete fort");
  const aAgendaInstall = install(withIce, agenda, viaIce.id);
  const aContinuation = previewA.continuations.find((a) =>
    a.matches(aAgendaInstall),
  );
  if (!aContinuation) throw Error("Missing projected same-fort continuation");
  const previewAgendaA = aContinuation.project();
  if (!previewAgendaA.known) throw Error(previewAgendaA.reason);
  const aPrepared = apply(withIce, aAgendaInstall);

  const bAgendaInstall = install(drew, agenda, "new_remote");
  const previewB = createCorpTurnForecast(drew).start(bAgendaInstall.actionId);
  if (!previewB.known) throw Error(previewB.reason);
  const bPrepared = apply(drew, bAgendaInstall);
  const aSite = aPrepared.corp.servers.find((s) => s.root.includes(agenda));
  const bSite = bPrepared.corp.servers.find((s) => s.root.includes(agenda));
  if (!aSite || !bSite) throw Error("Missing installed agenda");
  expect(aSite.id).toBe(viaIce.id);
  expect(aSite.ice).toEqual([ice]);
  expect(bSite.ice).toEqual([]);
  expect(bPrepared.corp.hq).toContain(ice);
  expect(aPrepared.corp.clicks).toBe(0);
  expect(bPrepared.corp.clicks).toBe(1);
  expect(aPrepared.corp.credits).toBe(bPrepared.corp.credits);

  const aStart = toRunnerTurnFromCorpMain(aPrepared);
  const bStart = toRunnerTurnFromCorpMain(bPrepared);
  expect(aStart.runner).toEqual(bStart.runner);
  const risk = ([state, site, preview]: [
    GameState,
    ServerId,
    typeof previewAgendaA,
  ]) => {
    const current = nativeInput(state, "corp");
    expect(
      current.playerView.servers
        .find(({ id }) => id === site)
        ?.root.some(({ instanceId }) => instanceId === agenda),
    ).toBe(true);
    if (!preview.runnerWindow.complete)
      throw Error(preview.runnerWindow.reason);
    const projectedView = preview.runnerWindow.projectedView;
    expect(projectedView.own.credits).toBe(current.playerView.own.credits);
    expect(projectedView.opponent.rig).toEqual(current.playerView.opponent.rig);
    const expected = assessCorpAgendaProtectionWindow(
      current,
      projectedView,
      site,
      NO_RESERVE,
      STOP,
      0,
    );
    const actual = assessCorpAgendaProtectionWindow(
      current,
      current.playerView,
      site,
      NO_RESERVE,
      STOP,
      0,
    );
    if (expected.knowledge !== "known" || actual.knowledge !== "known") {
      throw Error("Incomplete conditionally funded access estimate");
    }
    const p = actual.protection.runnerAccessSuccessProbability;
    expect(expected.protection.runnerAccessSuccessProbability).toEqual(p);
    return p;
  };
  const probabilityA = risk([aStart, aSite.id, previewAgendaA]);
  const probabilityB = risk([bStart, bSite.id, previewB]);
  expect(probabilityA).toEqual(STOP);
  expect(probabilityB).toEqual(OPEN);
  expect(probabilityB.numerator - probabilityA.numerator).toBe(1);
  const aEnd = run(aStart, aSite.id, agenda, ice);
  const bEnd = run(bStart, bSite.id, agenda);
  expect(aEnd.corp.credits).toBe(1);
  expect(bEnd.corp.credits).toBe(4);
  expect(getPlayerView(aEnd, "runner").own.agendaPoints).toBe(0);
  expect(getPlayerView(bEnd, "runner").own.agendaPoints).toBe(2);
  for (const end of [aEnd, bEnd]) {
    expect(validateGameState(end).ok).toBe(true);
    expect(
      replayEvents(before, end.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(end) });
  }
});
