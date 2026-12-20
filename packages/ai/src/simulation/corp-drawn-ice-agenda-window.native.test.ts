import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { toRunnerTurnFromCorpMain } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";

const ICE = 491;
const AGENDA = 588;

function apply(state: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const next = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: action.expiresAtStateVersion,
  });
  if (!next.ok) throw Error(next.error.code);
  expect(next.stateHash).toBe(hashState(next.state));
  return next.state;
}

function fixture(clicks: number) {
  const deck = DEMO_DECKS.demo_corp_001;
  const setup = createGameAfterSetup({
    seed: "native-drawn-ice-agenda-window",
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
  state.corp.clicks = clicks;
  const agenda = state.corp.hq[0]!;
  const iceIndex = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]?.definitionId === ICE,
  );
  expect(iceIndex).toBeGreaterThanOrEqual(0);
  [state.corp.rd[0], state.corp.rd[iceIndex]] = [
    state.corp.rd[iceIndex]!,
    state.corp.rd[0]!,
  ];
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda };
}

it.each([2, 3])(
  "uses the actual new fort and the current agenda offer after a %s-click start",
  (clicks) => {
    const { state: before, agenda } = fixture(clicks);
    const hiddenControl = structuredClone(before);
    [hiddenControl.corp.rd[0], hiddenControl.corp.rd[1]] = [
      hiddenControl.corp.rd[1]!,
      hiddenControl.corp.rd[0]!,
    ];
    expect(nativeInput(before, "corp")).toEqual(
      nativeInput(hiddenControl, "corp"),
    );
    expect(getPlayerView(before, "runner")).toEqual(
      getPlayerView(hiddenControl, "runner"),
    );

    const draw = offered(before, "corp", (a) => a.type === "draw_card");
    expect(createCorpTurnForecast(before).start(draw.actionId)).toEqual({
      known: false,
      reason: "information_boundary",
    });
    const drew = apply(before, draw);
    const fresh = nativeInput(drew, "corp");
    const card = fresh.playerView.own.gripOrHq.find(
      (c) => c.known && c.definitionId === ICE,
    );
    if (!card) throw Error("No ICE actually drawn");
    expect(before.corp.hq).not.toContain(card.instanceId);
    expect(drew.corp.clicks).toBe(clicks - 1);
    expect(drew.corp.credits).toBe(before.corp.credits);
    const iceInstall = fresh.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === card.instanceId &&
        a.payload?.placement === "ice" &&
        a.payload.serverId === "new_remote",
    );
    if (!iceInstall) throw Error("Missing fresh ICE install");
    const iceProjection = createCorpTurnForecast(drew).start(
      iceInstall.actionId,
    );
    if (!iceProjection.known) throw Error(iceProjection.reason);
    const fortified = apply(drew, iceInstall);
    const site = fortified.corp.servers.find((s) =>
      s.ice.includes(card.instanceId),
    );
    if (!site || site.kind !== "remote") throw Error("Missing concrete fort");
    expect(before.corp.servers.some(({ id }) => id === site.id)).toBe(false);
    expect(site.root).toEqual([]);
    expect(fortified.corp.clicks).toBe(clicks - 2);
    expect(fortified.corp.credits).toBe(
      drew.corp.credits - actionCreditCost(iceInstall),
    );
    expect(iceProjection.view.own.clicks).toBe(fortified.corp.clicks);
    expect(iceProjection.view.own.credits).toBe(fortified.corp.credits);
    expect(
      iceProjection.view.servers
        .find(({ id }) => id === site.id)
        ?.ice.map(({ instanceId }) => instanceId),
    ).toContain(card.instanceId);

    const afterIce = nativeInput(fortified, "corp");
    const agendaInstall = afterIce.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === site.id,
    );
    let prepared = fortified;
    if (clicks === 3) {
      if (!agendaInstall) throw Error("Missing same-fort agenda offer");
      expect(actionClickCost(agendaInstall)).toBe(1);
      expect(actionCreditCost(agendaInstall)).toBe(0);
      const sameFort = iceProjection.continuations.find((option) =>
        option.matches(agendaInstall),
      );
      expect(sameFort).toMatchObject({
        source: agenda,
        server: site.id,
        type: "install_card",
        clicks: 1,
        credits: 0,
      });
      if (!sameFort)
        throw Error("ICE forecast missed the actual same-fort offer");
      const agendaProjection = sameFort.project();
      if (!agendaProjection.known) throw Error(agendaProjection.reason);
      prepared = apply(fortified, agendaInstall);
      expect(
        agendaProjection.view.servers
          .find(({ id }) => id === site.id)
          ?.root.map(({ instanceId }) => instanceId),
      ).toContain(agenda);
      expect(agendaProjection.view.own.credits).toBe(prepared.corp.credits);
      expect(agendaProjection.view.own.clicks).toBe(prepared.corp.clicks);
      expect(prepared.corp.hq).not.toContain(agenda);
    } else {
      expect(agendaInstall).toBeUndefined();
      expect(
        iceProjection.continuations.some(
          (o) => o.type === "install_card" && o.source === agenda,
        ),
      ).toBe(false);
      expect(
        afterIce.legalActions.some(
          (a) => a.type === "install_card" && a.source === agenda,
        ),
      ).toBe(false);
      expect(fortified.corp.hq).toContain(agenda);
    }
    const actualFort = prepared.corp.servers.find(({ id }) => id === site.id)!;
    expect(actualFort.ice).toEqual([card.instanceId]);
    expect(actualFort.root).toEqual(clicks === 3 ? [agenda] : []);

    const afterPreparationView = getPlayerView(prepared, "corp");
    const finalQuote = afterPreparationView.servers
      .find(({ id }) => id === site.id)
      ?.ice.find(
        ({ instanceId }) => instanceId === card.instanceId,
      )?.effectiveRezCostQuote;
    expect(finalQuote).toMatchObject({
      complete: true,
      costKind: "fixed",
      cardId: card.instanceId,
      targetServerId: site.id,
      expiresAtStateVersion: prepared.stateVersion,
      finalCredits: 3,
    });
    if (!finalQuote?.complete) throw Error("Missing fresh installed ICE quote");
    const runnerTurn = toRunnerTurnFromCorpMain(prepared);
    const attacked = apply(
      runnerTurn,
      offered(
        runnerTurn,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === site.id,
      ),
    );
    const rez = offered(
      attacked,
      "corp",
      (a) => a.type === "rez_ice" && a.source === card.instanceId,
    );
    expect(actionCreditCost(rez)).toBe(
      iceInstall.payload?.postInstallRezQuoteFinalCredits,
    );
    expect(actionCreditCost(rez)).toBe(finalQuote.finalCredits);
    const rezzed = apply(attacked, rez);
    expect(rezzed.corp.credits).toBe(
      prepared.corp.credits - actionCreditCost(rez),
    );
    const stopped = apply(
      rezzed,
      offered(rezzed, "runner", (a) => a.type === "continue_run"),
    );
    expect(stopped.run).toBeUndefined();
    expect(
      stopped.eventLog
        .slice(attacked.eventLog.length)
        .some((e) => e.publicPayload.runSuccessful === true),
    ).toBe(false);
    expect(stopped.corp.servers.find(({ id }) => id === site.id)?.root).toEqual(
      clicks === 3 ? [agenda] : [],
    );
    expect(validateGameState(stopped).ok).toBe(true);
    expect(
      replayEvents(before, stopped.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(stopped),
    });
  },
);
