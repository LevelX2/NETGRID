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
import { assessModeContinuation } from "../../../packages/ai/src/corp/defense/subroutine-mode-path-assessment";
import { cardCounterAmount } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  encounter,
  openModes,
  offer,
  choose,
  chooseValue,
} from "./fixture";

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

function selectedId(value: unknown): string {
  if (
    !Array.isArray(value) ||
    value.length !== 1 ||
    typeof value[0] !== "string"
  )
    throw Error("One string option from the actual current decision required");
  return value[0];
}

it.each([
  ["modern_open", 2, 0, 0, 450],
  ["modern_open", 6, 3, 0, 457],
  ["classic_blind", 6, 1, 1, 457],
  ["classic_blind_corp_ties", 6, 0, 0, 457],
] as const)(
  "Argus protects following ICE under %s: %s Runner credits, guarantee %s, selected bid %s, inner %s",
  (profile, credits, guaranteedBid, bid, innerIce) => {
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
      guaranteedSuccessBid: guaranteedBid,
      profile,
    });
    const frontier = quote.outcomeQuote!.trace!.publicResponseFrontier;
    const followup = quote.outcomeQuote!.corpFollowupQuote;
    if (!frontier?.complete || followup?.status !== "known")
      throw Error("Closed actual trace and following-ICE facts required");
    const replies = frontier.bids.find((entry) => entry.bid === bid)!.responses;
    // In modern play the paid failure reply also exhausts the following
    // break budget; a guaranteed but more expensive bid adds no protection.
    for (const response of replies) {
      const routes = followup.routes.filter(
        (route) =>
          route.condition.corpBid === bid &&
          route.condition.traceResponseId === response.responseId,
      );
      expect(
        routes.some(
          (route) =>
            assessModeContinuation(choice.input, quote, route, response)
              ?.protection.runnerAccessSuccessProbability.numerator === 0,
        ),
      ).toBe(true);
    }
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
          selectedId(trace.decision.selectedChoices?.selectedOptionIds),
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
    const responseBid = replyInput.playerView.pendingChoice!.options.find(
      (option) =>
        option.id === selectedId(reply.selectedChoices?.selectedOptionIds),
    )!.value;
    expect(typeof responseBid).toBe("number");
    const quotedResponse = replies.find(
      (response) => response.runnerGeneralCreditsSpent === responseBid,
    );
    expect(quotedResponse).toBeDefined();
    state = apply(
      state,
      replyInput.legalActions.find((a) => a.actionId === reply.actionId)!,
      reply.selectedChoices,
    );
    expect(state.trace).toBeUndefined();
    expect(state.corp.credits).toBe(corpCredits - bid);
    expect(state.runner.tags).toBe(
      initial.runner.tags + quotedResponse!.tagsAdded,
    );
    expect(state.runner.credits).toBe(
      quotedResponse!.remainingRunnerGeneralCredits,
    );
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

it("the overload reward funds the genuinely necessary positive classic trace bid", () => {
  const f = encounter(658, 6, {
    innerIce: 457,
    breaker: 630,
    scoredMaintenanceRewards: 1,
    traceRulesProfile: "classic_blind",
  });
  // With no Runner base-link source the free classic trace fails, whereas the
  // Engine's one-credit guarantee stops the following break. Cash alone is0.
  f.state.corp.credits = 0;
  const initial = structuredClone(f.state);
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
    regularCreditBalance: 2,
    regularCreditBidLimit: 2,
    guaranteedSuccessBid: 1,
  });
  state = apply(state, choice.action, choice.decision.selectedChoices);
  expect(state.corp.credits).toBe(credits + 2);
  const trace = mode(state);
  expect(
    trace.input.playerView.pendingChoice!.options.find(
      (o) =>
        o.id === selectedId(trace.decision.selectedChoices?.selectedOptionIds),
    )!.value,
  ).toBe(1);
  state = apply(state, trace.action, trace.decision.selectedChoices);
  expect(state.corp.credits).toBe(credits + 2);
  const replyInput = native(state, "runner"),
    reply = chooseRunnerAction(replyInput);
  state = apply(
    state,
    replyInput.legalActions.find(
      (action) => action.actionId === reply.actionId,
    )!,
    reply.selectedChoices,
  );
  expect(state.corp.credits).toBe(credits + 2 - 1);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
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
    if (profile === "modern_open") {
      // The new Defense policy correctly needs only bid0 here. This separate
      // payment-owner control deliberately submits an actual offered paid bid;
      // it does not pretend that the policy selected it.
      state = chooseValue(choose(state, "maintenance"), bid);
    } else {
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
      expect(
        pricedBid.input.playerView.pendingChoice!.options.find(
          (option) =>
            option.id ===
            selectedId(pricedBid.decision.selectedChoices?.selectedOptionIds),
        )!.value,
      ).toBe(bid);
      state = apply(
        state,
        pricedBid.action,
        pricedBid.decision.selectedChoices,
      );
    }
    const credits = state.corp.credits;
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
    expect(state.runner.tags).toBe(initial.runner.tags + 1);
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

it("the trace continuation rejects its missing bound positive bid instead of reselecting another", () => {
  const f = encounter(658, 6, {
    innerIce: 457,
    breaker: 630,
    traceRulesProfile: "classic_blind",
  });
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
  const changedAction = changed.legalActions.find(
    (candidate) => candidate.actionId === action.actionId,
  )!;
  const boundId = selectedId(decision.selectedChoices?.selectedOptionIds);
  const boundBid = input.playerView.pendingChoice!.options.find(
    (option) => option.id === boundId,
  )!.value;
  expect(typeof boundBid).toBe("number");
  expect(boundBid).toBeGreaterThan(0);
  expect(
    boundCorpSubroutineModeTraceChoices(
      changed,
      changedAction,
      debug.executionOrigin!,
      portfolio,
    ),
  ).toEqual(decision.selectedChoices);
  changed.playerView.pendingChoice!.options =
    changed.playerView.pendingChoice!.options.filter(
      (option) => option.value !== boundBid,
    );
  expect(() =>
    boundCorpSubroutineModeTraceChoices(
      changed,
      changedAction,
      debug.executionOrigin!,
      portfolio,
    ),
  ).toThrow();
});
