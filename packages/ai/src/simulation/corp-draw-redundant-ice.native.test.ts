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
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { toRunnerTurnFromCorpMain } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";

const FORT = "r1";
const EXISTING = 450;
const EXTRA = 491;
const AGENDA = 588;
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

function install(state: GameState, instanceId: string) {
  const input = nativeInput(state, "corp");
  const a = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === instanceId &&
      a.payload?.serverId === FORT,
  );
  if (!a) throw Error("Missing current install offer at the existing fort");
  return a;
}

function stopAtExisting(start: GameState, existing: string, extra?: string) {
  let s = apply(
    start,
    offered(
      start,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === FORT,
    ),
  );
  let sawExisting = false;
  let declinedExtra = false;
  for (let i = 0; i < 12 && s.run; i++) {
    const current = getLegalActions(s, s.activeSide);
    expect(current.some((a) => a.type === "access_card")).toBe(false);
    if (s.run.encounteredIceId === existing) sawExisting = true;
    const rez = current.find((a) => a.type === "rez_ice");
    if (rez) {
      expect(rez.source).toBe(extra);
      expect(actionCreditCost(rez)).toBe(3);
      expect(s.corp.credits).toBeGreaterThanOrEqual(actionCreditCost(rez));
      const decline = current.find((a) => a.type === "decline_rez");
      if (!decline) throw Error("Missing native no-rez option");
      s = apply(s, decline);
      declinedExtra = true;
    } else {
      const advance = current.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
      if (!advance) throw Error("Missing run continuation");
      s = apply(s, advance);
    }
  }
  expect(s.run).toBeUndefined();
  expect(sawExisting).toBe(true);
  expect(declinedExtra).toBe(Boolean(extra));
  expect(s.corp.credits).toBe(start.corp.credits);
  expect(
    s.eventLog
      .slice(start.eventLog.length)
      .some((e) => e.publicPayload.runSuccessful === true),
  ).toBe(false);
  return s;
}

it("does not credit a legal, affordable new layer for an already stopped run", () => {
  const deck = DEMO_DECKS.demo_corp_001;
  const setup = createGameAfterSetup({
    seed: "native-redundant-ice-draw",
    corpDeck: {
      ...deck,
      cards: [
        ...deck.cards.filter(({ id }) => ![EXISTING, EXTRA].includes(id)),
        { id: EXISTING, quantity: 1 },
        { id: EXTRA, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const before = apply(
    setup,
    offered(setup, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(before)
    .withCorpHqSize(0)
    .withCorpCardInHq(AGENDA)
    .withRezzedCorpIceOnServer(FORT, EXISTING)
    .withCorpCredits(5);
  const fort = before.corp.servers.find(({ id }) => id === FORT)!;
  const existing = fort.ice[0]!;
  expect(fort.root).toEqual([]);
  const agenda = before.corp.hq[0]!;
  const top = before.corp.rd.findIndex(
    (id) => before.cardInstances[id]?.definitionId === EXTRA,
  );
  expect(top).toBeGreaterThanOrEqual(0);
  [before.corp.rd[0], before.corp.rd[top]] = [
    before.corp.rd[top]!,
    before.corp.rd[0]!,
  ];
  expect(validateGameState(before).ok).toBe(true);
  expect(compareNativeDraw(before, agenda, FORT, EXTRA)).toMatchObject({
    withIce: {
      credits: 4,
      defense: { access: 0, rez: 0, usesDrawnIce: false },
      scoring: { funded: true },
    },
    withoutIce: { credits: 5, defense: { access: 0, rez: 0 } },
    vsKeep: {
      accessReduction: 0,
      reservedAccessReduction: 0,
      extraClicks: 1,
      extraCreditsBeforeRez: 1,
    },
  });
  const drew = apply(
    before,
    offered(before, "corp", (a) => a.type === "draw_card"),
  );
  const extra = nativeInput(drew, "corp").playerView.own.gripOrHq.find(
    (c) => c.known && c.definitionId === EXTRA,
  )?.instanceId;
  if (!extra) throw Error("Missing actual drawn ICE");

  const newLayer = install(drew, extra);
  expect(actionClickCost(newLayer)).toBe(1);
  expect(actionCreditCost(newLayer)).toBe(1);
  const aIce = apply(drew, newLayer);
  const aAgendaOffer = install(aIce, agenda);
  const bAgendaOffer = install(drew, agenda);
  const aPreview = createCorpTurnForecast(aIce).start(aAgendaOffer.actionId);
  const bPreview = createCorpTurnForecast(drew).start(bAgendaOffer.actionId);
  const a = apply(aIce, aAgendaOffer);
  const b = apply(drew, bAgendaOffer);
  expect(b.corp.clicks - a.corp.clicks).toBe(actionClickCost(newLayer));
  expect(b.corp.credits - a.corp.credits).toBe(actionCreditCost(newLayer));
  expect(b.corp.hq).toContain(extra);
  const aStart = toRunnerTurnFromCorpMain(a);
  const bStart = toRunnerTurnFromCorpMain(b);
  expect(aStart.runner).toEqual(bStart.runner);
  for (const [current, forecast] of [
    [aStart, aPreview],
    [bStart, bPreview],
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
          .find(({ id }) => id === FORT)
          ?.root.some(({ instanceId }) => instanceId === agenda),
      ).toBe(true);
      expect(
        assessCorpAgendaProtectionWindow(
          input,
          view,
          FORT,
          { creditBreakdown: [], hardClickReserve: 0 },
          STOP,
          0,
        ),
      ).toMatchObject({
        knowledge: "known",
        selectedRezCosts: [],
        totalSelectedRezCost: 0,
        protection: { runnerAccessSuccessProbability: STOP },
      });
    }
  }
  const aEnd = stopAtExisting(aStart, existing, extra);
  const bEnd = stopAtExisting(bStart, existing);
  expect(aEnd.cardInstances[extra]?.rezzed).toBe(false);
  expect(bEnd.corp.credits - aEnd.corp.credits).toBe(1);
  for (const end of [aEnd, bEnd]) {
    expect(end.corp.servers.find(({ id }) => id === FORT)?.root).toContain(
      agenda,
    );
    expect(validateGameState(end).ok).toBe(true);
    expect(
      replayEvents(before, end.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(end) });
  }
});
