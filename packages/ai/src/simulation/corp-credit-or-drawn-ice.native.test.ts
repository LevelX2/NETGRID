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
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";

const FORT = "r1";
const EXISTING = 491;
const DRAWN = 450;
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
  const a = nativeInput(state, "corp").legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === instanceId &&
      a.payload?.serverId === FORT,
  );
  if (!a) throw Error("Missing fresh same-fort offer");
  return a;
}

function fixture(credits: number) {
  const deck = DEMO_DECKS.demo_corp_001;
  const setup = createGameAfterSetup({
    seed: "native-credit-or-drawn-ice",
    corpDeck: {
      ...deck,
      cards: [
        ...deck.cards.filter(({ id }) => ![EXISTING, DRAWN].includes(id)),
        { id: EXISTING, quantity: 1 },
        { id: DRAWN, quantity: 1 },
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
    .withCorpIceOnServer(FORT, EXISTING)
    .withCorpCredits(credits);
  const existing = before.corp.servers.find(({ id }) => id === FORT)!.ice[0]!;
  const agenda = before.corp.hq[0]!;
  const top = before.corp.rd.findIndex(
    (id) => before.cardInstances[id]?.definitionId === DRAWN,
  );
  expect(top).toBeGreaterThanOrEqual(0);
  [before.corp.rd[0], before.corp.rd[top]] = [
    before.corp.rd[top]!,
    before.corp.rd[0]!,
  ];
  expect(validateGameState(before).ok).toBe(true);
  expect(before.corp.clicks).toBe(3);
  return { before, existing, agenda };
}

function checkRezzedRun(start: GameState, target: string, price: number) {
  const quote = getPlayerView(start, "corp")
    .servers.find(({ id }) => id === FORT)
    ?.ice.find(
      ({ instanceId }) => instanceId === target,
    )?.effectiveRezCostQuote;
  expect(quote).toMatchObject({
    complete: true,
    cardId: target,
    expiresAtStateVersion: start.stateVersion,
    finalCredits: price,
  });
  let s = apply(
    start,
    offered(
      start,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === FORT,
    ),
  );
  let paid = false;
  for (let i = 0; i < 12 && s.run; i++) {
    const current = getLegalActions(s, s.activeSide);
    expect(current.some((a) => a.type === "access_card")).toBe(false);
    const rez = current.find(
      (a) => a.type === "rez_ice" && a.source === target,
    );
    if (!paid && rez) {
      expect(actionCreditCost(rez)).toBe(price);
      s = apply(s, rez);
      paid = true;
    } else {
      const advance = current.find(
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      );
      if (!advance) throw Error("Missing native run continuation");
      s = apply(s, advance);
    }
  }
  expect(paid).toBe(true);
  expect(s.run).toBeUndefined();
  expect(s.corp.credits).toBe(start.corp.credits - price);
  expect(
    s.eventLog
      .slice(start.eventLog.length)
      .some((e) => e.publicPayload.runSuccessful === true),
  ).toBe(false);
  return s;
}

function develop(before: GameState, agenda: string, steps: number) {
  let s = toCorpTurnFromRunnerMain(before);
  expect(s.corp.credits).toBe(before.corp.credits);
  const advance = (a: LegalAction) =>
    a.type === "advance_card" && a.source === agenda;
  for (let i = 0; i < steps; i++) {
    const a = offered(s, "corp", advance);
    expect(actionCreditCost(a)).toBe(1);
    s = apply(s, a);
  }
  if (steps < 3) {
    expect(getLegalActions(s, "corp").some(advance)).toBe(false);
    return s;
  }
  s = apply(
    s,
    offered(s, "corp", (a) => a.type === "score_agenda" && a.source === agenda),
  );
  expect(s.corp.scoreArea).toContain(agenda);
  return s;
}

it.each([5, 6])(
  "tests credit versus live draw at %s starting credits",
  (credits) => {
    const { before, existing, agenda } = fixture(credits);
    expect(compareNativeDraw(before, agenda, FORT, DRAWN)).toMatchObject({
      credit: {
        status: "reached",
        credits: credits + 1,
        clicksLeft: 1,
        advance: 3,
        scoring: { funded: true, rez: 3, cashAfterRez: credits - 2 },
      },
      withIce: {
        credits: credits - 1,
        clicksLeft: 0,
        advance: 3,
        defense: {
          access: 0,
          rez: 2,
          cashAfterRez: credits - 3,
          usesDrawnIce: true,
        },
        scoring: {
          funded: credits === 6,
          shortBy: 6 - credits,
          balanceAfterDefense: credits - 6,
        },
      },
      withoutIce: {
        credits,
        scoring: { funded: credits === 6, shortBy: 6 - credits },
      },
      vsCredit: {
        accessReduction: 0,
        reservedAccessReduction: credits === 6 ? 0 : -1,
        extraClicks: 1,
        extraCreditsBeforeRez: 2,
      },
    });
    const cash = apply(
      before,
      offered(before, "corp", (a) => a.type === "gain_credit"),
    );
    expect(cash.corp.credits).toBe(credits + 1);
    const aOffer = install(cash, agenda);
    const aPreview = createCorpTurnForecast(cash).start(aOffer.actionId);
    const a = apply(cash, aOffer);

    const drew = apply(
      before,
      offered(before, "corp", (a) => a.type === "draw_card"),
    );
    const extra = nativeInput(drew, "corp").playerView.own.gripOrHq.find(
      (c) => c.known && c.definitionId === DRAWN,
    )?.instanceId;
    if (!extra) throw Error("Missing actual drawn ICE");
    const extraOffer = install(drew, extra);
    expect(actionCreditCost(extraOffer)).toBe(1);
    expect(actionClickCost(extraOffer)).toBe(1);
    const bIce = apply(drew, extraOffer);
    const bOffer = install(bIce, agenda);
    const bPreview = createCorpTurnForecast(bIce).start(bOffer.actionId);
    const b = apply(bIce, bOffer);
    expect(a.corp.clicks).toBe(1);
    expect(b.corp.clicks).toBe(0);
    expect(b.corp.credits).toBe(credits - 1);

    const aStart = toRunnerTurnFromCorpMain(a);
    const bStart = toRunnerTurnFromCorpMain(b);
    expect(aStart.runner).toEqual(bStart.runner);
    for (const [current, forecast, expected] of [
      [aStart, aPreview, true],
      [bStart, bPreview, credits === 6],
    ] as const) {
      if (!forecast.known) throw Error(forecast.reason);
      if (!forecast.runnerWindow.complete)
        throw Error(forecast.runnerWindow.reason);
      const input = nativeInput(current, "corp");
      for (const view of [
        input.playerView,
        forecast.runnerWindow.projectedView,
      ]) {
        const card = view.servers
          .find(({ id }) => id === FORT)
          ?.root.find(({ instanceId }) => instanceId === agenda);
        expect(card?.advancementRequirement).toBe(3);
        expect(card?.advancementCounters ?? 0).toBe(0);
        expect(
          assessCorpAgendaProtectionWindow(
            input,
            view,
            FORT,
            {
              creditBreakdown: [
                { reserveId: "remaining_advancement:" + agenda, credits: 3 },
              ],
              hardClickReserve: 0,
            },
            STOP,
            0,
          ),
        ).toMatchObject({
          knowledge: "known",
          totalScoreReserveCredits: 3,
          fundedProtection: expected,
        });
      }
    }

    const aRun = checkRezzedRun(aStart, existing, 3);
    const bExistingRun = checkRezzedRun(bStart, existing, 3);
    const bNewRun = checkRezzedRun(bStart, extra, 2);
    expect(aRun.corp.credits).toBe(credits - 2);
    expect(bExistingRun.corp.credits).toBe(credits - 4);
    expect(bNewRun.corp.credits).toBe(credits - 3);
    const ends = [
      develop(aRun, agenda, 3),
      develop(bExistingRun, agenda, credits - 4),
      develop(bNewRun, agenda, credits - 3),
    ];
    for (const end of ends) {
      expect(validateGameState(end).ok).toBe(true);
      expect(
        replayEvents(before, end.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(end) });
    }
  },
);
