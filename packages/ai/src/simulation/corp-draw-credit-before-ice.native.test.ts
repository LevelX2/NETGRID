import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const oldIce = 450,
  extraIce = 491,
  fortAgenda = 667,
  handAgenda = 588;
type Path = "A" | "B" | "C";
const gain = (a: LegalAction) =>
  a.type === "gain_credit" && a.source === "basic_action";
const r1 = (s: GameState) => s.corp.servers.find((f) => f.id === "r1")!;

function apply(state: GameState, offer: LegalAction) {
  expect(offer.side).toBe(state.activeSide);
  expect(offer.expiresAtStateVersion).toBe(state.stateVersion);
  expect(
    offered(state, offer.side, (a) => a.actionId === offer.actionId),
  ).toMatchObject({
    source: offer.source,
    type: offer.type,
    costs: offer.costs,
    expiresAtStateVersion: state.stateVersion,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: offer.side,
    actionId: offer.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(validateGameState(result.state).ok).toBe(true);
  expect(result.event.stateHashAfter).toBe(hashState(result.state));
  return result.state;
}

function position(cash: number, clicks: number) {
  const ids = [oldIce, extraIce, fortAgenda, handAgenda];
  let state = createGameAfterSetup({
    seed: "corp-credit-before-second-ice",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter((c) => !ids.includes(c.id)),
        ...ids.map((id) => ({ id, quantity: id === extraIce ? 2 : 1 })),
      ],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(cash)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", fortAgenda)
    .withRezzedCorpIceOnServer("r1", oldIce)
    .withCorpCardInHq(handAgenda);
  state.corp.clicks = clicks;
  const [agendaInHand] = state.corp.hq;
  const [old] = r1(state).ice;
  const [drawn, spare] = state.corp.rd.filter(
    (id) => state.cardInstances[id]?.definitionId === extraIce,
  );
  if (!agendaInHand || !old || !drawn || !spare)
    throw Error("Incomplete controlled install fixture");
  state.corp.rd = [drawn, ...state.corp.rd.filter((id) => id !== drawn)];
  state.eventLog = [];
  expect(validateGameState(state).ok).toBe(true);
  return { state, agendaInHand, old, drawn, spare };
}

function attack(
  initial: GameState,
  start: GameState,
  f: ReturnType<typeof position>,
  installed: boolean,
) {
  let s = apply(
    start,
    offered(
      start,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  let sawExtraIce = false;
  let stoppedBy: string | undefined;
  const before = s.corp.credits;
  for (let n = 0; s.run && n < 16; n++) {
    const run = s.run;
    const actions = getLegalActions(s, s.activeSide);
    const positionIce =
      run.position.kind === "ice"
        ? r1(s).ice[run.position.iceIndex]
        : undefined;
    if (
      s.activeSide === "corp" &&
      (run.approachedIceId === f.drawn || positionIce === f.drawn)
    ) {
      sawExtraIce = true;
      expect(
        actions.some((a) => a.type === "rez_ice" && a.source === f.drawn),
      ).toBe(false);
    }
    const a =
      actions.find((a) => a.type === "decline_rez") ??
      actions.find((a) => a.type === "continue_run");
    if (!a)
      throw Error(
        "Unexpected native run window " +
          s.timingPoint +
          ": " +
          actions.map((a) => a.type).join(", "),
      );
    s = apply(s, a);
    const effects = s.eventLog.at(-1)?.publicPayload.resolvedEffects ?? [];
    if (
      effects.some(
        (e) =>
          "endedRun" in e &&
          e.endedRun &&
          "subroutineType" in e &&
          e.subroutineType === "end_the_run",
      )
    ) {
      stoppedBy = run.encounteredIceId;
    }
  }
  expect(sawExtraIce).toBe(installed);
  expect(stoppedBy).toBe(f.old);
  expect(s.run).toBeUndefined();
  expect(s.corp.credits).toBe(before);
  expect(s.runner.scoreArea).toEqual(initial.runner.scoreArea);
  const proof = replayEvents(initial, s.eventLog);
  expect(proof.ok).toBe(true);
  expect(proof.actualFinalStateHash).toBe(hashState(s));
}

function exercise(f: ReturnType<typeof position>, path: Path) {
  const initial = structuredClone(f.state);
  let s = structuredClone(initial);
  const draw = offered(s, "corp", (a) => a.type === "draw_card");
  expect(createCorpTurnForecast(s, true).start(draw.actionId)).toEqual({
    known: false,
    reason: "information_boundary",
  });
  s = apply(s, draw);
  expect(s.corp.hq).toEqual([f.agendaInHand, f.drawn]);
  const install = (a: LegalAction) =>
    a.type === "install_card" &&
    a.source === f.drawn &&
    a.payload?.serverId === "r1" &&
    a.payload?.placement === "ice";
  const legal = () => nativeInput(s, "corp").legalActions;
  const initialOffer = legal().find(install);
  let installPrice: number | undefined;
  let blocked: "credits" | "clicks" | undefined;
  function earn() {
    const a = offered(s, "corp", gain);
    const projected = createCorpTurnForecast(s, true).start(a.actionId);
    if (!projected.known) throw Error(projected.reason);
    s = apply(s, a);
    expect(projected.view.own.credits).toBe(s.corp.credits);
    expect(projected.view.own.clicks).toBe(s.corp.clicks);
    const fresh = legal().find(install);
    expect(
      projected.continuations.some(
        (x) =>
          x.type === "install_card" &&
          x.source === f.drawn &&
          x.server === "r1",
      ),
    ).toBe(!!fresh);
    if (fresh)
      expect(
        projected.continuations.some(
          (x) => x.matches(fresh) && x.credits === 1 && x.clicks === 1,
        ),
      ).toBe(true);
  }
  if (path !== "A") earn();
  if (path !== "C") {
    const offer = legal().find(install);
    if (offer) {
      const cash = s.corp.credits;
      installPrice = offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
      expect(installPrice).toBe(1);
      const forecast = createCorpTurnForecast(s, true).start(offer.actionId);
      if (!forecast.known) throw Error(forecast.reason);
      s = apply(s, offer);
      expect(forecast.view.own.credits).toBe(s.corp.credits);
      expect(s.corp.credits).toBe(cash - installPrice);
      expect(s.corp.rd).toContain(f.spare);
      expect(r1(s).ice).toContain(f.drawn);
      expect(
        forecast.view.servers
          .find((x) => x.id === "r1")
          ?.ice.find((x) => x.instanceId === f.drawn)?.rezCost,
      ).toBe(3);
      if (path === "A" && s.corp.clicks > 0) earn();
    } else {
      blocked = s.corp.clicks === 0 ? "clicks" : "credits";
    }
  }
  const remaining = s.corp.clicks;
  const canInstallAgenda = legal().some(
    (a) =>
      a.type === "install_card" &&
      a.source === f.agendaInHand &&
      a.payload?.serverId === "new_remote",
  );
  expect(canInstallAgenda).toBe(remaining > 0);
  const installed = r1(s).ice.includes(f.drawn);
  const result = {
    cash: s.corp.credits,
    remaining,
    installed,
    canInstallAgenda,
    blocked,
    installPrice,
    immediate: !!initialOffer,
    hq: s.corp.hq,
    root: r1(s).root,
    ice: r1(s).ice,
    rezzed: r1(s).ice.map((id) => s.cardInstances[id]?.rezzed),
  };
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "end_turn"),
  );
  const proof = replayEvents(initial, s.eventLog);
  expect(proof.ok).toBe(true);
  expect(proof.actualFinalStateHash).toBe(hashState(s));
  attack(initial, s, f, installed);
  return result;
}

it.each([0, 1])(
  "compares the real price and run at %s starting credits",
  (cash) => {
    const f = position(cash, 3);
    const a = exercise(f, "A"),
      b = exercise(f, "B"),
      c = exercise(f, "C");
    expect(a).toMatchObject(
      cash === 0
        ? {
            blocked: "credits",
            remaining: 2,
            cash: 0,
            installed: false,
            immediate: false,
          }
        : {
            remaining: 0,
            cash: 1,
            installed: true,
            immediate: true,
            installPrice: 1,
          },
    );
    expect(b).toMatchObject({
      cash,
      remaining: 0,
      installed: true,
      installPrice: 1,
      canInstallAgenda: false,
    });
    expect(c).toMatchObject({
      cash: cash + 1,
      remaining: 1,
      installed: false,
      canInstallAgenda: true,
    });
    if (cash === 1) expect(a).toEqual(b);
  },
);

it.each([0, 1])(
  "separates buying power from the missing install click at %s credits",
  (cash) => {
    const f = position(cash, 2);
    expect(exercise(f, "B")).toMatchObject({
      cash: cash + 1,
      remaining: 0,
      installed: false,
      blocked: "clicks",
      canInstallAgenda: false,
    });
  },
);
