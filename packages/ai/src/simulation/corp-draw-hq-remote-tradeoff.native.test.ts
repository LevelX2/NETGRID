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
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { corpServerAgendaExposure } from "../corp/defense/corp-server-protection-reserve";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { actionCreditCost } from "../runtime/action-cost";

const ICE = 491;
const FIRST = 588;
const SECOND = 7;
const STOP = { numerator: 0, denominator: 1 } as const;

function apply(before: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(before.stateVersion);
  const x = applyAction(before, {
    matchId: before.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: action.expiresAtStateVersion,
  });
  if (!x.ok) throw Error(x.error.code);
  expect(x.stateHash).toBe(hashState(x.state));
  return x.state;
}

function install(state: GameState, instanceId: string, fort: ServerId) {
  const a = nativeInput(state, "corp").legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === instanceId &&
      a.payload?.serverId === fort,
  );
  if (!a) throw Error("Missing fresh install offer");
  return a;
}

function fixture(second: boolean, centralClaim = false) {
  const deck = DEMO_DECKS.demo_corp_001;
  const setup = createGameAfterSetup({
    seed: "native-hq-remote-tradeoff",
    corpDeck: {
      ...deck,
      cards: [
        ...deck.cards.filter(({ id }) => ![SECOND, ICE].includes(id)),
        { id: SECOND, quantity: 1 },
        { id: ICE, quantity: 1 },
        ...(centralClaim
          ? [
              { id: 424, quantity: 1 },
              { id: 450, quantity: 1 },
            ]
          : []),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const before = apply(
    setup,
    offered(setup, "corp", (a) => a.type === "mandatory_draw"),
  );
  const f = RealEngineFixtureBuilder.forState(before)
    .withCorpHqSize(0)
    .withCorpCardInHq(FIRST)
    .withCorpCredits(4);
  if (second) f.withCorpCardInHq(SECOND);
  if (centralClaim)
    f.withCorpCardInHq(424).withCorpIceOnServer("hq", 450).withCorpCredits(6);
  const first = before.corp.hq[0]!;
  const other = before.corp.hq[1];
  const top = before.corp.rd.findIndex(
    (id) => before.cardInstances[id]?.definitionId === ICE,
  );
  expect(top).toBeGreaterThanOrEqual(0);
  [before.corp.rd[0], before.corp.rd[top]] = [
    before.corp.rd[top]!,
    before.corp.rd[0]!,
  ];
  expect(validateGameState(before).ok).toBe(true);
  return { before, first, other };
}

function checkExposure(
  state: GameState,
  population: number,
  expectedPoints: number,
  maximumPoints: number,
) {
  const input = nativeInput(state, "corp");
  expect(input.playerView.own.gripOrHq).toHaveLength(population);
  expect(
    input.playerView.corpCentralAccessQuotes?.find((q) => q.serverId === "hq"),
  ).toMatchObject({
    complete: true,
    stateVersion: state.stateVersion,
    effectiveAccessCount: 1,
    isMultiaccess: false,
  });
  expect(corpServerAgendaExposure(input, "hq")).toEqual({
    expectedPoints,
    maximumPoints,
  });
  expect(
    getPlayerView(state, "runner").corpCentralAccessQuotes,
  ).toBeUndefined();
}

function startRun(state: GameState, fort: ServerId) {
  return apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === fort,
    ),
  );
}

function reachAccess(start: GameState) {
  let s = start;
  for (let i = 0; i < 10 && s.run; i++) {
    const actions = getLegalActions(s, s.activeSide);
    const access = actions.find((a) => a.type === "access_card");
    if (access) {
      expect(s.run.accessCount).toBe(1);
      const next = apply(s, access);
      // Non-agendas can complete access and close the window immediately.
      // The executed native receipt still binds the actual accessed copy.
      const receipt = next.eventLog.at(-1)?.privatePayload?.runner
        ?.legalAction as { payload?: { accessedCardId?: unknown } } | undefined;
      const card = receipt?.payload?.accessedCardId;
      if (typeof card !== "string") throw Error("Missing actual accessed card");
      return { next, card };
    }
    const a = actions.find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!a) throw Error("Missing continuation to access");
    s = apply(s, a);
  }
  throw Error("No actual access");
}

function prepare(second: boolean) {
  const { before, first, other } = fixture(second);
  expect(compareNativeDraw(before, first, "new_remote", ICE)).toMatchObject({
    withIce: {
      hq: {
        cards: second ? 1 : 0,
        accesses: 1,
        expectedPoints: second ? 2 : 0,
        maximumPoints: second ? 2 : 0,
      },
    },
    withoutIce: {
      hq: {
        cards: second ? 2 : 1,
        accesses: 1,
        expectedPoints: second ? 1 : 0,
        maximumPoints: second ? 2 : 0,
      },
    },
    vsKeep: { accessReduction: 1, hqExpectedIncrease: second ? 1 : 0 },
  });
  const drew = apply(
    before,
    offered(before, "corp", (a) => a.type === "draw_card"),
  );
  const ice = nativeInput(drew, "corp").playerView.own.gripOrHq.find(
    (c) => c.known && c.definitionId === ICE,
  )?.instanceId;
  if (!ice) throw Error("ICE not actually drawn");
  const withIce = apply(drew, install(drew, ice, "new_remote"));
  const iceFort = withIce.corp.servers.find((s) => s.ice.includes(ice));
  if (!iceFort) throw Error("Missing new ICE fort");
  const aOffer = install(withIce, first, iceFort.id);
  const bOffer = install(drew, first, "new_remote");
  const aForecast = createCorpTurnForecast(withIce).start(aOffer.actionId);
  const bForecast = createCorpTurnForecast(drew).start(bOffer.actionId);
  const a = apply(withIce, aOffer);
  const b = apply(drew, bOffer);
  const aFort = a.corp.servers.find((s) => s.root.includes(first));
  const bFort = b.corp.servers.find((s) => s.root.includes(first));
  if (!aFort || !bFort) throw Error("Missing concrete agenda forts");
  expect(aFort.id).toBe(iceFort.id);
  expect(aFort.ice).toEqual([ice]);
  expect(bFort.ice).toEqual([]);
  expect(a.corp.hq).toEqual(other ? [other] : []);
  expect(b.corp.hq).toEqual(other ? [other, ice] : [ice]);
  const aStart = toRunnerTurnFromCorpMain(a);
  const bStart = toRunnerTurnFromCorpMain(b);
  expect(aStart.runner).toEqual(bStart.runner);
  expect(aStart.corp.hq).toEqual(a.corp.hq);
  expect(bStart.corp.hq).toEqual(b.corp.hq);
  return {
    before,
    first,
    other,
    ice,
    a,
    b,
    aStart,
    bStart,
    aForecast,
    bForecast,
    aFort,
    bFort,
  };
}

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
}

it("raises conditional HQ exposure while reducing access at the first agenda's fort", () => {
  const {
    before,
    first,
    other,
    ice,
    a,
    b,
    aStart,
    bStart,
    aForecast,
    bForecast,
    aFort,
    bFort,
  } = prepare(true);
  if (!other) throw Error("Missing second agenda");
  for (const sample of [a, aStart]) checkExposure(sample, 1, 2, 2);
  for (const sample of [b, bStart]) checkExposure(sample, 2, 1, 2);
  for (const [current, forecast, fort, probability] of [
    [aStart, aForecast, aFort.id, STOP],
    [bStart, bForecast, bFort.id, { numerator: 1, denominator: 1 }],
  ] as const) {
    if (!forecast.known) throw Error(forecast.reason);
    if (!forecast.runnerWindow.complete)
      throw Error(forecast.runnerWindow.reason);
    const input = nativeInput(current, "corp");
    for (const view of [
      input.playerView,
      forecast.runnerWindow.projectedView,
    ]) {
      expect(
        view.servers
          .find(({ id }) => id === fort)
          ?.root.some(({ instanceId }) => instanceId === first),
      ).toBe(true);
      expect(
        assessCorpAgendaProtectionWindow(
          input,
          view,
          fort,
          { creditBreakdown: [], hardClickReserve: 0 },
          STOP,
          0,
        ),
      ).toMatchObject({
        knowledge: "known",
        protection: { runnerAccessSuccessProbability: probability },
      });
    }
  }

  // Alternative targets start from independent copies, not one Runner budget.
  const aHq = reachAccess(startRun(structuredClone(aStart), "hq"));
  const bHq = reachAccess(startRun(structuredClone(bStart), "hq"));
  expect(aHq.card).toBe(other);
  expect([other, ice]).toContain(bHq.card);

  const attack = startRun(structuredClone(aStart), aFort.id);
  const rez = offered(
    attack,
    "corp",
    (a) => a.type === "rez_ice" && a.source === ice,
  );
  expect(actionCreditCost(rez)).toBe(3);
  const live = apply(attack, rez);
  expect(live.corp.credits).toBe(aStart.corp.credits - 3);
  const stopped = apply(
    live,
    offered(live, "runner", (a) => a.type === "continue_run"),
  );
  expect(stopped.run).toBeUndefined();
  expect(
    stopped.eventLog
      .slice(attack.eventLog.length)
      .some((e) => e.publicPayload.runSuccessful === true),
  ).toBe(false);
  expect(
    stopped.corp.servers.find(({ id }) => id === aFort.id)?.root,
  ).toContain(first);
  const bRemote = reachAccess(startRun(structuredClone(bStart), bFort.id));
  expect(bRemote.card).toBe(first);
  for (const after of [aHq.next, bHq.next, stopped, bRemote.next])
    replay(before, after);
});

it("re-quotes the central claim when the ICE leaves a more valuable agenda alone in HQ", () => {
  const { before, first } = fixture(false, true);
  const { withIce, withoutIce, vsKeep } = compareNativeDraw(
    before,
    first,
    "new_remote",
    ICE,
  );
  // Six credits cover the remote rez and three advances in isolation.
  // Removing the other HQ card raises the conditional loss above two points.
  expect(withIce).toMatchObject({
    hq: { cards: 1, expectedPoints: 3 },
    defense: { access: 0, rez: 3, cashAfterRez: 3 },
    scoring: {
      central: 2,
      reserve: 5,
      funded: false,
      shortBy: 2,
      balanceAfterDefense: -2,
    },
  });
  expect(withoutIce).toMatchObject({
    hq: { cards: 2, expectedPoints: 1.5 },
    scoring: { central: 0, reserve: 3 },
  });
  expect(vsKeep).toMatchObject({
    accessReduction: 1,
    reservedAccessReduction: 0,
    hqExpectedIncrease: 1.5,
  });
});

it("has zero HQ agenda exposure when there is no second agenda", () => {
  const { before, a, b, aStart, bStart } = prepare(false);
  for (const sample of [a, aStart]) checkExposure(sample, 0, 0, 0);
  for (const sample of [b, bStart]) checkExposure(sample, 1, 0, 0);
  replay(before, aStart);
  replay(before, bStart);
});
