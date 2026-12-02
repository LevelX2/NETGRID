import { afterEach, expect, it } from "vitest";
import type { GameState, Side } from "../../../packages/shared/src/index";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  chooseCorpAction,
  chooseRunnerAction,
} from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { boundCorpSubroutineModeTraceChoices } from "../../../packages/ai/src/corp/defense/subroutine-mode-trace-binding";
import { cardCounterAmount } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, encounter, openModes, offer } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function native(state: GameState, side: Side) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances).filter(
    (card) => card.owner === side,
  ))
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `modal-mode-${side}`,
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function mode(state: GameState) {
  const input = native(state, "corp"),
    before = hashState(state),
    decision = chooseCorpAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(hashState(state)).toBe(before);
  const debug = decision.decisionDebug!.planFirstDecision!;
  if (state.pendingChoice?.source === "printed_subroutine.mode")
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  else
    expect(debug.engineWindowAction?.reasonCode).toBe(
      "corp_defense_priced_subroutine_trace_continuation",
    );
  const action = getLegalActions(state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  return { input, decision, action };
}

it.each([
  ["modern_open", 2, 0, 450],
  ["modern_open", 6, 3, 457],
  ["classic_blind", 6, 1, 457],
  ["classic_blind_corp_ties", 6, 0, 457],
] as const)(
  "Argus protects the following ICE under %s: %s Runner credits, %s-credit bid, inner %s",
  (profile, credits, bid, innerIce) => {
    const f = encounter(658, credits, {
      innerIce,
      breaker: 630,
      traceRulesProfile: profile,
    });
    const initial = structuredClone(f.state);
    let state = openModes(f.state);
    const choice = mode(state);
    expect(choice.decision.selectedChoices?.selectedOptionIds).toEqual([
      "maintenance",
    ]);
    const quote = choice.input.playerView.pendingChoice!.options.find(
      (o) => o.id === "maintenance",
    )!.subroutineModeQuote!;
    expect(quote.outcomeQuote!.trace).toMatchObject({
      responseKnown: true,
      guaranteedSuccessBid: bid,
      profile,
    });
    const leaf = residentPlanPortfolioSnapshot(
      choice.input,
    )!.executorInstanceId;
    state = apply(state, choice.action, choice.decision.selectedChoices);
    expect(state.cardInstances[f.source]!.maintenance).toBe(true);
    const trace = mode(state);
    expect(
      trace.input.playerView.pendingChoice!.options.find(
        (o) =>
          o.id ===
          (trace.decision.selectedChoices!.selectedOptionIds as string[])[0],
      )!.value,
    ).toBe(bid);
    expect(
      trace.decision.decisionDebug?.planFirstDecision?.executionOrigin,
    ).toMatchObject({ leafPlanInstanceId: leaf, windowKind: "trace" });
    const corpCredits = state.corp.credits;
    state = apply(state, trace.action, trace.decision.selectedChoices);
    expect(state.corp.credits).toBe(
      corpCredits - (profile === "modern_open" ? bid : 0),
    );
    const replyInput = native(state, "runner"),
      reply = chooseRunnerAction(replyInput);
    expect(reply).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    state = apply(
      state,
      replyInput.legalActions.find((a) => a.actionId === reply.actionId)!,
      reply.selectedChoices,
    );
    expect(state.trace).toBeUndefined();
    expect(state.corp.credits).toBe(corpCredits - bid);
    expect(state.runner.tags).toBe(1);
    expect(state.runner.credits).toBe(credits - 2);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it("Iris spends its source when the payable higher fee makes the following break unaffordable", () => {
  const f = encounter(659, 4, { innerIce: 450, breaker: 630 });
  const state = openModes(f.state),
    result = mode(state);
  expect(
    state.pendingChoice!.options.every(
      (option) => option.subroutineModeQuote!.runnerCanPay,
    ),
  ).toBe(true);
  expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
    "maintenance",
  ]);
});

it("uses the Engine's modern default profile when the optional state field is absent", () => {
  const f = encounter(658, 6, { innerIce: 457, breaker: 630 });
  delete f.state.traceRulesProfile;
  const choice = mode(openModes(f.state));
  expect(
    choice.input.playerView.pendingChoice!.options.find(
      (option) => option.id === "maintenance",
    )!.subroutineModeQuote!.outcomeQuote!.trace,
  ).toMatchObject({
    profile: "modern_open",
    runnerMaximumStrength: 6,
    guaranteedSuccessBid: 3,
  });
});

it("Liquiditätsfreigabe's overload reward preserves the priced trace continuation", () => {
  const f = encounter(658, 6, {
    innerIce: 457,
    breaker: 630,
    scoredMaintenanceRewards: 1,
  });
  // The actual reward funds the three-credit trace; pre-mode cash alone cannot.
  f.state.corp.credits = 1;
  let state = openModes(f.state);
  const choice = mode(state),
    credits = state.corp.credits;
  expect(choice.decision.selectedChoices?.selectedOptionIds).toEqual([
    "maintenance",
  ]);
  expect(
    choice.input.playerView.pendingChoice!.options.find(
      (option) => option.id === "maintenance",
    )!.subroutineModeQuote!.outcomeQuote!.trace,
  ).toMatchObject({
    regularCreditBalance: 3,
    regularCreditBidLimit: 3,
    guaranteedSuccessBid: 3,
  });
  state = apply(state, choice.action, choice.decision.selectedChoices);
  expect(state.corp.credits).toBe(credits + 2);
  const trace = mode(state);
  expect(
    trace.input.playerView.pendingChoice!.options.find(
      (o) =>
        o.id ===
        (trace.decision.selectedChoices!.selectedOptionIds as string[])[0],
    )!.value,
  ).toBe(3);
  state = apply(state, trace.action, trace.decision.selectedChoices);
  expect(state.corp.credits).toBe(credits + 2 - 3);
});

it.each([
  ["modern_open", 3],
  ["classic_blind", 1],
] as const)(
  "keeps the priced bid through specialized payment allocation under %s",
  (profile, bid) => {
    const f = encounter(658, 6, {
      innerIce: 457,
      breaker: 630,
      traceRulesProfile: profile,
      tracePool: true,
    });
    const initial = structuredClone(f.state);
    let state = openModes(f.state);
    const selectedMode = mode(state);
    expect(selectedMode.decision.selectedChoices?.selectedOptionIds).toEqual([
      "maintenance",
    ]);
    state = apply(
      state,
      selectedMode.action,
      selectedMode.decision.selectedChoices,
    );
    const pricedBid = mode(state);
    const credits = state.corp.credits;
    state = apply(state, pricedBid.action, pricedBid.decision.selectedChoices);
    expect(state.trace?.status).toBe("corp_bid");
    expect(state.pendingChoice).toMatchObject({
      kind: "select_option",
      source: `trace:${state.trace!.traceId}:corp_payment`,
      traceCorpPayment: { bid },
    });
    const paymentInput = native(state, "corp");
    const payment = chooseCorpAction(paymentInput);
    expect(payment).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(payment.selectedChoices?.selectedOptionAmounts).toEqual([1]);
    state = apply(
      state,
      paymentInput.legalActions.find((a) => a.actionId === payment.actionId)!,
      payment.selectedChoices,
    );
    const replyInput = native(state, "runner");
    const reply = chooseRunnerAction(replyInput);
    state = apply(
      state,
      replyInput.legalActions.find((a) => a.actionId === reply.actionId)!,
      reply.selectedChoices,
    );
    expect(state.trace).toBeUndefined();
    expect(state.corp.credits).toBe(credits - bid + 1);
    expect(cardCounterAmount(state, f.tracePool!, "bit")).toBe(0);
    expect(state.runner.tags).toBe(1);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it("hidden installed support has no numeric trace bound and cannot change the public mode facts", () => {
  const f = encounter(658, 5, {
    support: 210,
    traceRulesProfile: "classic_blind",
  });
  const hidden = f.installed["210"]!;
  expect(f.state.cardInstances[hidden]!.faceup).toBe(false);
  const a = getPlayerView(openModes(f.state), "corp").pendingChoice!.options[1]!
    .subroutineModeQuote!;
  const changed = structuredClone(f.state);
  changed.cardInstances[hidden]!.definitionId = 48;
  changed.cardInstances[hidden]!.counters = { recurring_credit: 9 };
  const b = getPlayerView(openModes(changed), "corp").pendingChoice!.options[1]!
    .subroutineModeQuote!;
  expect(b).toEqual(a);
  expect(a.outcomeQuote!.trace).toMatchObject({
    responseKnown: false,
    responseUnknownReason: "hidden_runner_support",
  });
  expect(a.outcomeQuote!.trace).not.toHaveProperty("runnerMaximumStrength");
  expect(a.outcomeQuote!.trace).not.toHaveProperty("regularCreditBidLimit");
  expect(a.outcomeQuote!.trace).not.toHaveProperty("regularCreditBalance");
  expect(a.outcomeQuote!.trace).not.toHaveProperty("guaranteedSuccessBid");
});

it("the trace continuation rejects a different bound amount instead of reselecting a bid", () => {
  const f = encounter(658, 6, { innerIce: 457, breaker: 630 });
  let state = openModes(f.state);
  const choice = mode(state);
  state = apply(state, choice.action, choice.decision.selectedChoices);
  const input = native(state, "corp"),
    decision = chooseCorpAction(input);
  const portfolio = residentPlanPortfolioSnapshot(choice.input)!;
  const debug = decision.decisionDebug!.planFirstDecision!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const changed = structuredClone(input);
  changed.playerView.pendingChoice!.options =
    changed.playerView.pendingChoice!.options.filter((o) => o.value !== 3);
  expect(() =>
    boundCorpSubroutineModeTraceChoices(
      changed,
      action,
      debug.executionOrigin!,
      portfolio,
    ),
  ).toThrow();
});
