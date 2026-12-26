import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAiDecisionInputDto } from "../../packages/ai/src/input-dto.ts";
import { appliedCosts } from "./corp-decision-control.mts";

import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index.ts";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../packages/shared/src/index.ts";
import {
  inspectOperationBoundary,
  safeOperationPrefix,
} from "./corp-operation-boundary.mts";

const nightShift = 507;
const accountsReceivable = 493;
const investmentFirm = 541;

function step(s: GameState, action: LegalAction, option?: string) {
  assert.deepEqual(
    getLegalActions(s, "corp").find((a) => a.actionId === action.actionId),
    action,
  );
  const applied = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: action.expiresAtStateVersion,
    ...(option === undefined
      ? {}
      : {
          selectedChoices: {
            choiceId: s.pendingChoice!.choiceId,
            selectedOptionIds: [option],
          },
        }),
  });
  assert(applied.ok, applied.ok ? undefined : applied.error.code);
  assert.equal(hashState(applied.state), applied.stateHash);
  return applied.state;
}

function offer(s: GameState, type: LegalAction["type"], source?: string) {
  const a = getLegalActions(s, "corp").find(
    (a) => a.type === type && (!source || a.source === source),
  );
  assert(a, `missing native ${type} offer`);
  return a;
}

function verifyReplay(s: GameState, after: GameState) {
  assert(validateGameState(after).ok);
  const replay = replayEvents(s, after.eventLog.slice(s.eventLog.length));
  assert(replay.ok);
  assert.equal(replay.actualFinalStateHash, hashState(after));
}

function origin(withReplacement: boolean) {
  const deck = DEMO_DECKS.demo_corp_001;
  const start = createGameAfterSetup({
    seed: "native-gross-draw-replacement-contrast",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...deck,
      cards: [
        ...deck.cards.filter(
          (c) =>
            ![nightShift, accountsReceivable, investmentFirm].includes(c.id),
        ),
        { id: nightShift, quantity: 1 },
        { id: accountsReceivable, quantity: 1 },
        { id: investmentFirm, quantity: 1 },
      ],
    },
  });
  const a = step(start, offer(start, "mandatory_draw"));
  // Controlled fixture before replay; the native operation and any choice
  // are subsequently executed rather than assigning their effects.
  const source = moveCorpCardToHq(a, nightShift);
  const paidSource = moveCorpCardToHq(a, accountsReceivable);
  const firm = putCorpRootInRemote(a, investmentFirm);
  Object.assign(a.cardInstances[firm]!, {
    faceup: withReplacement,
    rezzed: withReplacement,
  });
  a.corp.credits = 8;
  a.corp.clicks = 2;
  const b = structuredClone(a);
  const different = b.corp.rd.findIndex(
    (id) =>
      b.cardInstances[id]!.definitionId !==
      b.cardInstances[b.corp.rd[0]!]!.definitionId,
  );
  assert(different > 0);
  [b.corp.rd[0], b.corp.rd[different]] = [b.corp.rd[different]!, b.corp.rd[0]!];
  assert(validateGameState(a).ok);
  assert(validateGameState(b).ok);
  return { states: [a, b], source, paidSource, firm };
}

function observe(s: GameState, type: LegalAction["type"], source?: string) {
  const playerView = getPlayerView(s, "corp");
  const input = buildAiDecisionInputDto({
    side: "corp",
    playerView,
    legalActions: playerView.legalActions,
    eventTail: playerView.publicEvents,
    matchId: s.matchId,
    actionNumber: s.stateVersion,
    decisionId: "native-gross-draw",
    difficulty: "normal",
    profileId: "native-gross-draw",
    seed: s.seed,
  });
  assert(!("seed" in input));
  const action = offer(s, type, source);
  const binding = { version: s.stateVersion, action };
  const forecast = createCorpTurnForecast(s, true);
  const facts = safeOperationPrefix(input, binding, forecast);
  assert(facts);
  return { input, action, binding, facts, forecast };
}

test("Night Shift: equal public terms, +2 ordinary credits observed only after the native action", () => {
  const {
    states: [a, b],
    source,
  } = origin(false);
  assert(a && b);
  const aOffer = observe(a, "play_operation", source);
  const bOffer = observe(b, "play_operation", source);
  assert.deepEqual(aOffer.input, bOffer.input);
  assert.deepEqual(aOffer.facts, bOffer.facts);
  const facts = aOffer.facts;
  assert.deepEqual(facts.required, { clicks: 1, credits: 0 });
  assert.equal(facts.payment, "quoted_current_offer");
  assert.equal(facts.boundary, "information_boundary");
  assert.deepEqual(facts.effects, {
    offeredGrossCredit: 2,
    offeredGrossDraw: 1,
    handSourceConsumedByOrdinaryPlay: 1,
    netCreditsAfterKnownAction: null,
    netHandAfterKnownAction: null,
    netClicksAfterKnownAction: null,
  });
  const actual = [a, b].map((s) => {
    const current = observe(s, "play_operation", source);
    const beforeHash = hashState(s);
    const evidence = inspectOperationBoundary(
      s,
      current.input,
      current.action,
      0,
      "information_boundary",
    );
    assert.deepEqual(evidence?.safe, facts);
    assert.deepEqual(evidence?.firstConfirmedCause.signals, [
      "rd_count_decreased",
    ]);
    assert.equal(hashState(s), beforeHash);
    const after = step(s, current.action);
    assert.equal(after.corp.credits - s.corp.credits, 2);
    assert.equal(s.corp.clicks - after.corp.clicks, 1);
    assert.equal(after.corp.hq.length, s.corp.hq.length);
    assert(after.corp.archives.includes(source));
    assert(after.corp.hq.includes(s.corp.rd[0]!));
    assert.equal(after.corp.rd.length, s.corp.rd.length - 1);
    assert.equal(after.pendingChoice, undefined);
    verifyReplay(s, after);
    return after;
  });
  assert.notDeepEqual(actual[0]!.corp.hq, actual[1]!.corp.hq);
});

test("Investment Firm: creates a real choice, not a quoted +2 cash or an immediate draw", () => {
  const {
    states: [a, b],
    source,
    firm,
  } = origin(true);
  assert(a && b);
  const aOffer = observe(a, "play_operation", source);
  const bOffer = observe(b, "play_operation", source);
  assert.deepEqual(aOffer.input, bOffer.input);
  assert.deepEqual(aOffer.facts, bOffer.facts);
  assert.equal(aOffer.facts.boundary, "pending_resolution");
  assert.deepEqual(aOffer.facts.required, { clicks: 1, credits: 0 });
  assert.equal(aOffer.facts.effects.offeredGrossCredit, 2);
  assert.equal(aOffer.facts.effects.offeredGrossDraw, 1);
  assert.equal(aOffer.facts.effects.netCreditsAfterKnownAction, null);
  const finalHands: string[][] = [];
  for (const s of [a, b]) {
    const selected = step(s, offer(s, "play_operation", source));
    assert.equal(selected.corp.clicks, s.corp.clicks - 1);
    assert.equal(selected.corp.credits, s.corp.credits);
    assert.deepEqual(selected.corp.rd, s.corp.rd);
    assert.equal(selected.pendingCorpCreditGainReplacement?.requestedAmount, 2);
    assert.equal(
      selected.pendingChoice?.presentationKey,
      "investment_firm_redirect",
    );
    for (const redirect of [0, 1, 2]) {
      const after = step(
        selected,
        offer(selected, "resolve_choice"),
        `redirect_${redirect}`,
      );
      assert.equal(after.corp.credits, s.corp.credits + 2 - redirect);
      assert.equal(
        after.cardInstances[firm]?.counters?.recurring_credit ?? 0,
        2 * redirect,
      );
      assert(after.corp.hq.includes(s.corp.rd[0]!));
      assert.equal(after.corp.rd.length, s.corp.rd.length - 1);
      assert.equal(after.pendingChoice, undefined);
      verifyReplay(s, after);
      finalHands.push(after.corp.hq);
    }
  }
  assert.notDeepEqual(finalHands[0], finalHands[3]);
});

test("one-click controls distinguish basic credit, hidden draw and positive-cost deterministic income", () => {
  const {
    states: [state],
    paidSource,
  } = origin(false);
  assert(state);
  const credit = observe(state, "gain_credit");
  assert.equal(credit.facts.required.clicks, 1);
  assert.equal(credit.facts.effects.netCreditsAfterKnownAction, 1);
  assert.equal(credit.facts.effects.netHandAfterKnownAction, 0);
  const money = step(state, credit.action);
  assert.equal(money.corp.credits - state.corp.credits, 1);
  verifyReplay(state, money);

  const draw = observe(state, "draw_card");
  assert.equal(draw.facts.required.clicks, 1);
  assert.equal(draw.facts.effects.offeredGrossDraw, 1);
  assert.equal(draw.facts.boundary, "information_boundary");
  assert.equal(draw.facts.effects.netCreditsAfterKnownAction, null);
  const drawn = step(state, draw.action);
  assert.equal(drawn.corp.credits, state.corp.credits);
  assert.equal(drawn.corp.hq.length, state.corp.hq.length + 1);
  verifyReplay(state, drawn);

  const accounts = observe(state, "play_operation", paidSource);
  assert.deepEqual(accounts.facts.required, { clicks: 1, credits: 5 });
  assert.equal(accounts.facts.effects.offeredGrossCredit, 9);
  assert.equal(accounts.facts.effects.netCreditsAfterKnownAction, 4);
  const paid = step(state, accounts.action);
  assert.equal(paid.corp.credits - state.corp.credits, 4);
  const receipt = appliedCosts(state, paid, accounts.action);
  assert.equal(receipt.journal.credits, 5);
  assert.equal(receipt.journal.clicks, 1);
  assert.deepEqual(receipt.offered, receipt.journal);
  assert.equal(receipt.rez, null);
  assert.equal(receipt.before.credits, 8);
  assert.equal(receipt.after.credits, 12);
  assert.throws(
    () =>
      appliedCosts(state, paid, {
        ...accounts.action,
        costs: [{ clicks: 1, credits: 4 }],
      }),
    /applied_cost_binding/,
  );
  verifyReplay(state, paid);

  const withFirm = origin(true).states[0]!;
  const redirectedBasic = observe(withFirm, "gain_credit");
  assert.equal(redirectedBasic.facts.boundary, "pending_resolution");
  assert.equal(redirectedBasic.facts.effects.netCreditsAfterKnownAction, null);
  const conditional = step(withFirm, redirectedBasic.action);
  assert.equal(
    conditional.pendingCorpCreditGainReplacement?.requestedAmount,
    1,
  );
  assert.equal(conditional.corp.credits, withFirm.corp.credits);
  verifyReplay(withFirm, conditional);
});

test("a stale version and a manipulated price do not authorize a receipt", () => {
  const {
    states: [state],
    source,
  } = origin(false);
  assert(state);
  const { input, binding, forecast, action } = observe(
    state,
    "play_operation",
    source,
  );
  const wrong = { ...action, costs: [{ clicks: 1, credits: 1 }] };
  assert.equal(
    safeOperationPrefix(input, { ...binding, action: wrong }, forecast),
    null,
  );
  const alsoAlteredInput = {
    ...input,
    legalActions: input.legalActions.map((a) =>
      a.actionId === action.actionId ? wrong : a,
    ),
  };
  assert.equal(
    inspectOperationBoundary(
      state,
      alsoAlteredInput,
      wrong,
      0,
      "information_boundary",
    ),
    null,
  );
  assert.equal(
    safeOperationPrefix(
      input,
      { ...binding, version: state.stateVersion - 1 },
      forecast,
    ),
    null,
  );
  const stale = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion - 1,
  });
  assert(!stale.ok);
  assert.equal(stale.error.code, "ERR_STALE_STATE");
});
