import { describe, expect, it } from "vitest";
import {
  corpIceRezPaymentBalance,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";

import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  applyChoice,
  breakCurrentSubroutine,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  patienceCorpDeck,
  patienceRunnerDeck,
} from "../../test-fixtures/patience-fixture";
import {
  projectCorpIceRezCostAfterInstall,
  projectInstalledCorpIceRezCost,
} from "./corp-rez-cost";

const iceDefinition = 491;
const agendaDefinition = 408;
const reserveDefinition = 656;
const forced = 298;
const breakerDefinition = 35;
const site = "r1";

function offer(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  source?: string,
  server?: string,
) {
  return getLegalActions(state, side).find(
    (a) =>
      a.type === type &&
      (source === undefined || a.source === source) &&
      (server === undefined || a.payload?.serverId === server),
  );
}

function step(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  source?: string,
  server?: string,
) {
  const a = offer(state, side, type, source, server);
  if (!a) throw Error(`native_reserve:no_offer:${type}:${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  expect(result.stateHash).toBe(hashState(result.state));
  return result.state;
}

function replay(from: GameState, to: GameState) {
  expect(validateGameState(to).ok).toBe(true);
  expect(
    replayEvents(from, to.eventLog.slice(from.eventLog.length)),
  ).toMatchObject({
    ok: true,
    actualFinalStateHash: hashState(to),
  });
}

function setup(cash: number, bits: number, withBreaker = false) {
  const afterSetup = createGameAfterSetup({
    seed: "native-overlapping-rez-and-score-reserves",
    corpDeck: {
      ...patienceCorpDeck,
      cards: [
        ...patienceCorpDeck.cards,
        { id: agendaDefinition, quantity: 1 },
        { id: reserveDefinition, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...patienceRunnerDeck,
      cards: [
        ...patienceRunnerDeck.cards,
        { id: forced, quantity: 1 },
        { id: breakerDefinition, quantity: 1 },
      ],
    },
  });
  const state = step(afterSetup, "corp", "mandatory_draw");
  const target = moveCorpCardToHq(state, iceDefinition);
  const agenda = putCorpRootInRemote(state, agendaDefinition);
  const required =
    CARD_DEFINITIONS_BY_ID[agendaDefinition]?.advancementRequirement;
  if (typeof required !== "number" || required < 2)
    throw Error("native_reserve:agenda_requirement");
  // Controlled fixture before the replay origin; not an actual prior score.
  state.cardInstances[agenda]!.advancementCounters = required - 2;
  const bank = scoreCorpAgendaForTest(state, reserveDefinition);
  Object.assign(state.cardInstances[bank]!, {
    counters: { bit: bits },
    scoredAtStateVersion: state.stateVersion,
  });
  state.corp.credits = cash;
  state.runner.credits = 12;
  const event = moveRunnerCardToGrip(state, forced);
  const breaker = withBreaker
    ? moveRunnerCardToGrip(state, breakerDefinition)
    : undefined;
  expect(validateGameState(state).ok).toBe(true);
  return { state, target, agenda, bank, event, breaker };
}

function prepared(cash: number, bits: number, withBreaker = false) {
  const {
    state: before,
    target,
    agenda,
    bank,
    event,
    breaker,
  } = setup(cash, bits, withBreaker);
  const install = offer(before, "corp", "install_card", target, site)!;
  const quote = projectCorpIceRezCostAfterInstall(before, target, site);
  expect(quote).toMatchObject({
    complete: true,
    costKind: "fixed",
    cardId: target,
    projectedServerId: site,
    targetServerId: site,
    expiresAtStateVersion: before.stateVersion,
    finalCredits: 3,
  });
  expect(install.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(0);
  expect(projectCorpIceRezCostAfterInstall(before, target, "hq")).toMatchObject(
    {
      complete: true,
      projectedServerId: "hq",
    },
  );
  const placed = step(before, "corp", "install_card", target, site);
  expect(placed.corp.credits).toBe(cash);
  expect(placed.corp.servers.find((s) => s.id === site)?.ice).toContain(target);
  expect(placed.cardInstances[target]!.rezzed).toBe(false);
  expect(offer(placed, "corp", "rez_ice", target)).toBeUndefined();
  expect(projectInstalledCorpIceRezCost(placed, target)).toMatchObject({
    complete: true,
    cardId: target,
    expiresAtStateVersion: placed.stateVersion,
    finalCredits: 3,
  });
  let runner = toRunnerTurnFromCorpMain(placed);
  if (breaker) runner = step(runner, "runner", "install_card", breaker);
  const chooseTarget = step(runner, "runner", "play_event", event);
  const option = chooseTarget.pendingChoice?.options.find(
    (o) => o.value === target,
  );
  expect(option?.metadata?.targetServerId).toBe(site);
  const forcedWindow = applyChoice(chooseTarget, "runner", option!.id);
  expect(forcedWindow.pendingChoice?.side).toBe("corp");
  const rez = getPlayerView(forcedWindow, "corp").pendingChoice?.options.find(
    (o) => o.id === "rez_ice",
  );
  return { before, target, agenda, bank, forcedWindow, rez };
}

function runAtRemote(state: GameState, target: string, breaker = false) {
  let s = step(state, "runner", "start_run", undefined, site);
  let broken = false;
  for (let n = 0; s.run && n < 16; n++) {
    if (offer(s, "runner", "access_card"))
      return { result: step(s, "runner", "access_card"), access: true, broken };
    if (breaker && s.run.phase === "encounter_ice") {
      expect(s.run.encounteredIceId).toBe(target);
      s = breakCurrentSubroutine(s, breakerDefinition, 0);
      broken = true;
      breaker = false;
      continue;
    }
    const a = getLegalActions(s, s.activeSide).find((x) =>
      ["continue_run", "decline_rez"].includes(x.type),
    );
    if (!a) throw Error(`native_reserve:run_window:${s.timingPoint}`);
    s = step(s, a.side, a.type);
  }
  expect(s.run).toBeUndefined();
  return { result: s, access: false, broken };
}

describe("one exact ICE reservation must not also consume unspent score cash", () => {
  it.each([
    { name: "mixed", cash: 2, bits: 2, expectedFree: 1 },
    { name: "regular", cash: 3, bits: 0, expectedFree: 0 },
  ])("$name payment; same printed price, different free balance", (variant) => {
    const { before, target, agenda, bank, forcedWindow, rez } = prepared(
      variant.cash,
      variant.bits,
    );
    expect(rez).toBeDefined();
    if (variant.bits) {
      const bound = rez!.forcedIceRezPayment!;
      expect(bound).toMatchObject({
        choiceId: forcedWindow.pendingChoice!.choiceId,
        choiceSource: forcedWindow.pendingChoice!.source,
        optionId: "rez_ice",
        payment: {
          stateVersion: forcedWindow.stateVersion,
          serverId: site,
          targetCardInstanceId: target,
          creditCost: 3,
          regularCreditsAvailable: 2,
          sources: [{ sourceCardInstanceId: bank, automaticAmount: 2 }],
        },
      });
      const balance = corpIceRezPaymentBalance(bound.payment, []);
      expect(balance).toMatchObject({
        automaticCredits: 2,
        hostedCredits: 2,
        regularCredits: 1,
        canPay: true,
      });
      expect(
        corpIceRezPaymentBalance(bound.payment, [
          { sourceCardInstanceId: bank, amount: 1 },
        ]),
      ).toBeUndefined();
      expect(
        corpIceRezPaymentBalance(bound.payment, [
          { sourceCardInstanceId: agenda, amount: 1 },
        ]),
      ).toBeUndefined();
      expect(
        getPlayerView(forcedWindow, "runner").pendingChoice?.options.some(
          (o) => o.forcedIceRezPayment,
        ),
      ).not.toBe(true);
    } else {
      expect(rez!.forcedIceRezPayment).toBeUndefined();
    }
    const choice = offer(forcedWindow, "corp", "resolve_choice")!;
    expect(
      applyAction(forcedWindow, {
        matchId: forcedWindow.matchId,
        side: "corp",
        actionId: choice.actionId,
        clientKnownStateVersion: forcedWindow.stateVersion - 1,
        selectedChoices: {
          choiceId: forcedWindow.pendingChoice!.choiceId,
          selectedOptionIds: [rez!.id],
        },
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_STALE_STATE" } });
    const paid = applyChoice(forcedWindow, "corp", rez!.id);
    expect(paid.cardInstances[target]!.rezzed).toBe(true);
    expect(forcedWindow.corp.credits - paid.corp.credits).toBe(3 - variant.bits);
    expect((forcedWindow.cardInstances[bank]!.counters?.bit ?? 0) -
      (paid.cardInstances[bank]!.counters?.bit ?? 0)).toBe(variant.bits);
    expect(paid.runner.credits).toBe(forcedWindow.runner.credits);
    expect(paid.corp.credits).toBe(variant.expectedFree);
    expect(paid.cardInstances[bank]!.counters?.bit ?? 0).toBe(0);
    expect(variant.cash - paid.corp.credits + variant.bits).toBe(3);
    const resolved = runAtRemote(paid, target);
    expect(resolved.access).toBe(false);
    expect(
      resolved.result.corp.servers.find((s) => s.id === site)?.root,
    ).toContain(agenda);
    const scoreTurn = toCorpTurnFromRunnerMain(resolved.result);
    expect(scoreTurn.corp.credits).toBe(variant.expectedFree);
    if (variant.bits) {
      const one = step(scoreTurn, "corp", "advance_card", agenda);
      expect(offer(one, "corp", "advance_card", agenda)).toBeUndefined();
      expect(offer(one, "corp", "score_agenda", agenda)).toBeUndefined();
      replay(before, one);
    }
    const credit = offer(scoreTurn, "corp", "gain_credit")!;
    const quote = createCorpTurnForecast(scoreTurn).start(credit.actionId);
    if (!quote.known) throw Error(quote.reason);
    const funded = step(scoreTurn, "corp", "gain_credit");
    expect(funded.corp.credits).toBe(quote.view.own.credits);
    const first = offer(funded, "corp", "advance_card", agenda)!;
    expect(
      quote.continuations.some(
        (o) => o.type === "advance_card" && o.matches(first),
      ),
    ).toBe(true);
    const advanced = step(funded, "corp", "advance_card", agenda);
    if (variant.bits) {
      const twice = step(advanced, "corp", "advance_card", agenda);
      const scored = step(twice, "corp", "score_agenda", agenda);
      expect(scored.corp.scoreArea).toContain(agenda);
      expect(scored.corp.credits).toBe(0);
      replay(before, scored);
    } else {
      expect(offer(advanced, "corp", "advance_card", agenda)).toBeUndefined();
      expect(offer(advanced, "corp", "score_agenda", agenda)).toBeUndefined();
      replay(before, advanced);
    }
  });

  it("same mixed payment does not prove that the Runner cannot access the agenda", () => {
    const { before, target, forcedWindow, rez } = prepared(2, 2, true);
    expect(rez?.forcedIceRezPayment?.payment.creditCost).toBe(3);
    const paid = applyChoice(forcedWindow, "corp", rez!.id);
    expect(paid.corp.credits).toBe(1);
    const resolved = runAtRemote(paid, target, true);
    expect(resolved.broken).toBe(true);
    expect(resolved.access).toBe(true);
    replay(before, resolved.result);
  });

  it("same free cash without the bank pays no ICE rez", () => {
    const { before, target, forcedWindow, rez } = prepared(2, 0);
    expect(rez).toBeUndefined();
    const trashed = applyChoice(forcedWindow, "corp", "trash_ice");
    expect(trashed.corp.archives).toContain(target);
    expect(trashed.corp.credits).toBe(2);
    const resolved = runAtRemote(trashed, target);
    expect(resolved.access).toBe(true);
    replay(before, resolved.result);
  });
});
