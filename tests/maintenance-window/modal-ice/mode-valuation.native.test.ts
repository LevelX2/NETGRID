import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  basicTagActionCosts,
} from "../../../packages/engine/src/index";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  actionClickCost,
  actionCreditCost,
} from "../../../packages/ai/src/runtime/action-cost";
import { conditionalModeTagPressure } from "../../../packages/ai/src/corp/defense/subroutine-mode-value";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "../../../packages/shared/src/index";
import { keepOnlyCorpHqCards } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, encounter, offer, openModes } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

function nativeInput(state: GameState, side: Side) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === side)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `mode-valuation-${side}`,
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

function step(
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
) {
  const before = structuredClone(state),
    next = apply(state, action, choices);
  const replay = replayEvents(
    before,
    next.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
  return next;
}

function select(state: GameState, value: string | number) {
  const choice = state.pendingChoice;
  if (!choice) throw Error("Current native choice required");
  const option = choice.options.find(
    (option) =>
      (option.id === value || option.value === value) &&
      option.selectable !== false,
  );
  if (!option) throw Error(`Missing native choice value ${value}`);
  return step(state, offer(state, choice.side, "resolve_choice"), {
    choiceId: choice.choiceId,
    selectedOptionIds: [option.id],
  });
}

function exactOptionId(value: unknown): string {
  if (
    !Array.isArray(value) ||
    value.length !== 1 ||
    typeof value[0] !== "string"
  )
    throw Error("One string option ID from the actual AI choice is required");
  return value[0];
}

function nativeMode(state: GameState, expected?: "normal" | "maintenance") {
  const input = nativeInput(state, "corp"),
    before = hashState(state);
  const decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const selectedMode = exactOptionId(
    decision.selectedChoices?.selectedOptionIds,
  );
  if (selectedMode !== "normal" && selectedMode !== "maintenance")
    throw Error("One actual printed mode must be selected");
  if (expected !== undefined)
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([expected]);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.selectedStep?.planInstanceId).toBe(
    debug.selectedPlan?.instanceId,
  );
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const action = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  );
  if (!action)
    throw Error(
      "Native Defense action must belong to this exact LegalActions frame",
    );
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  return {
    state: step(state, action, decision.selectedChoices),
    origin: debug.executionOrigin!,
    executor: portfolio.executorInstanceId,
    selectedMode,
  };
}

function nativePricedBid(
  state: GameState,
  mode: ReturnType<typeof nativeMode>,
) {
  const input = nativeInput(state, "corp"),
    before = hashState(state),
    decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const selectedId = exactOptionId(decision.selectedChoices?.selectedOptionIds);
  const selected = input.playerView.pendingChoice!.options.find(
    (option) => option.id === selectedId,
  );
  expect(typeof selected?.value).toBe("number");
  if (typeof selected?.value !== "number")
    throw Error("Current priced trace bid must be numeric");
  expect(
    decision.decisionDebug?.planFirstDecision?.executionOrigin,
  ).toMatchObject({
    rootPlanInstanceId: mode.origin.rootPlanInstanceId,
    leafPlanInstanceId: mode.executor,
    windowKind: "trace",
  });
  const action = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  );
  if (!action)
    throw Error(
      "Priced trace bid must remain in the current LegalActions frame",
    );
  return {
    state: step(state, action, decision.selectedChoices),
    bid: selected.value,
  };
}

function nativeFollowingRez(state: GameState, offered: LegalAction) {
  const input = nativeInput(state, "corp"),
    before = hashState(state),
    decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.actionId).toBe(offered.actionId);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.selectedStep?.planInstanceId).toBe(
    debug.selectedPlan?.instanceId,
  );
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const actual = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  );
  expect(actual).toMatchObject({ type: "rez_ice", source: offered.source });
  if (!actual)
    throw Error("Selected following rez must remain a current LegalAction");
  const server = input.playerView.servers.find((candidate) =>
    candidate.ice.some((ice) => ice.instanceId === actual.source),
  );
  expect(server?.id).toBe(input.playerView.run!.attackedServerId);
  const reserves = state.corp.scoreArea.filter(
    (id) => state.cardInstances[id]!.definitionId === 656,
  );
  const reserveBefore = reserves.reduce(
    (total, id) => total + state.cardInstances[id]!.counters!.bit!,
    0,
  );
  const next = step(state, actual, decision.selectedChoices);
  expect(next.corp.credits).toBe(state.corp.credits);
  expect(
    reserves.reduce(
      (total, id) => total + next.cardInstances[id]!.counters!.bit!,
      0,
    ),
  ).toBe(reserveBefore - 2);
  return next;
}

function bidZero(state: GameState, mode?: ReturnType<typeof nativeMode>) {
  if (!mode) return select(state, 0);
  const result = nativePricedBid(state, mode);
  expect(result.bid).toBe(0);
  return result.state;
}

function g21Board(scoredMaintenanceRewards: 0 | 1 | 2 = 0) {
  const fixture = encounter(658, 2, {
    innerIce: 659,
    innerRezzed: false,
    startupReserve: true,
    scoredMaintenanceRewards,
    traceRulesProfile: "modern_open",
  });
  fixture.state.corp.credits = 0;
  expect(fixture.reserveSources).toHaveLength(1);
  const reserve = fixture.reserveSources[0]!;
  expect(
    fixture.state.cardInstances[reserve]!.scoredAtStateVersion,
  ).toBeGreaterThan(0);
  expect(fixture.state.cardInstances[reserve]!.counters?.bit).toBe(4);
  expect(fixture.state.cardInstances[fixture.innerSource!]!.rezzed).toBe(false);
  return { ...fixture, state: openModes(fixture.state), reserve };
}

function jackOutAfterRoutine(initial: GameState) {
  let state = initial;
  for (let guard = 0; guard < 8 && state.run; guard++) {
    const jackOut = getLegalActions(state, "runner").find(
      (action) => action.type === "jack_out",
    );
    state = jackOut
      ? step(state, jackOut)
      : step(state, offer(state, "runner", "continue_run"));
  }
  expect(state.run).toBeUndefined();
  return state;
}

/** Use real earlier actions, then pay the last remaining click for a new Run.
 * The ordinary first encounter never consumes the once-per-turn reward. */
function lastClickModes(fixture: ReturnType<typeof encounter>) {
  const initial = structuredClone(fixture.state);
  let state = jackOutAfterRoutine(select(openModes(fixture.state), "normal"));
  while (state.runner.clicks > 1) {
    const before = state.runner.clicks;
    state = step(state, offer(state, "runner", "draw_card"));
    expect(state.runner.clicks).toBeLessThan(before);
  }
  expect(state.runner.clicks).toBe(1);
  state = step(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "rd",
    ),
  );
  for (
    let guard = 0;
    guard < 8 && state.pendingChoice?.source !== "printed_subroutine.mode";
    guard++
  ) {
    const decline = getLegalActions(state, "corp").find(
      (action) => action.type === "decline_rez",
    );
    state = decline
      ? step(state, decline)
      : step(state, offer(state, "runner", "continue_run"));
  }
  expect(state.pendingChoice?.source).toBe("printed_subroutine.mode");
  expect(state.runner.clicks).toBe(0);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  return state;
}

/** Two explicitly chosen Runner continuations, not a claim that the Runner
 * cannot jack out. Both resolve exactly the quoted current two-ICE route. */
function completeLine(
  initial: GameState,
  innerSource: string,
  argusMode: "normal" | "maintenance",
  irisMode: "normal" | "maintenance",
  useNativeModes = false,
  expectedOverloadIncome = 0,
) {
  let state = structuredClone(initial);
  const options = getPlayerView(state, "corp").pendingChoice!.options;
  const outerQuote = options.find(
    (option) => option.id === "maintenance",
  )!.subroutineModeQuote!;
  const selectedQuote = options.find(
    (option) => option.id === argusMode,
  )!.subroutineModeQuote!;
  const followup = selectedQuote.outcomeQuote!.corpFollowupQuote;
  expect(followup?.status).toBe("known");
  if (followup?.status !== "known")
    throw Error("Current two-ICE route must have a closed owning-Corp quote");
  let responseId: string | undefined;
  if (argusMode === "maintenance") {
    const frontier = selectedQuote.outcomeQuote!.trace!.publicResponseFrontier;
    expect(frontier?.complete).toBe(true);
    if (!frontier?.complete)
      throw Error("Public zero-bid response frontier required");
    const response = frontier.bids
      .find((bid) => bid.bid === 0)!
      .responses.find(
        (reply) => reply.kind === "zero_payment" && reply.outcome === "success",
      );
    expect(response).toBeDefined();
    responseId = response!.responseId;
  }
  const quotedRoute = followup.routes.find(
    (route) =>
      route.condition.traceResponseId === responseId &&
      route.encounters.some(
        (ice) => ice.instanceId === innerSource && ice.mode?.id === irisMode,
      ),
  );
  expect(quotedRoute).toBeDefined();
  if (!quotedRoute)
    throw Error("The exact source-bound Iris alternative must be quoted");
  const rezPayment = quotedRoute.encounters.find(
    (ice) => ice.instanceId === innerSource,
  )!.rezPayment!;
  expect(rezPayment.totalCreditCost).toBe(2);
  expect(rezPayment.regularCredits).toBe(0);
  expect(
    rezPayment.restrictedPayments.reduce(
      (total, paid) => total + paid.amount,
      0,
    ),
  ).toBe(2);
  expect(outerQuote.outcomeQuote!.repairCost).toEqual({
    actions: 1,
    credits: 2,
  });
  let mode: ReturnType<typeof nativeMode> | undefined;
  if (useNativeModes) {
    mode = nativeMode(state, argusMode);
    state = mode.state;
  } else state = select(state, argusMode);
  if (argusMode === "maintenance") {
    expect(outerQuote.outcomeQuote!.trace).toMatchObject({
      profile: "modern_open",
      guaranteedSuccessBid: 0,
      regularCreditBalance: initial.corp.credits + expectedOverloadIncome,
    });
    state = bidZero(state, mode);
    state = select(state, 0);
    expect(state.trace).toBeUndefined();
  }
  let rezzed = false;
  for (let guard = 0; guard < 12; guard++) {
    if (state.pendingChoice?.source === "printed_subroutine.mode") break;
    const rez = getLegalActions(state, "corp").find(
      (action) => action.type === "rez_ice" && action.source === innerSource,
    );
    if (rez) {
      expect(rezzed).toBe(false);
      state = useNativeModes
        ? nativeFollowingRez(state, rez)
        : step(state, rez);
      rezzed = true;
      continue;
    }
    state = step(state, offer(state, "runner", "continue_run"));
  }
  expect(rezzed).toBe(true);
  expect(state.pendingChoice?.source).toBe("printed_subroutine.mode");
  const innerQuote = getPlayerView(state, "corp").pendingChoice!.options.find(
    (option) => option.id === "maintenance",
  )!.subroutineModeQuote!;
  expect(innerQuote.sourceCardInstanceId).toBe(innerSource);
  expect(innerQuote.outcomeQuote!.repairCost).toEqual({
    actions: 1,
    credits: 2,
  });
  expect(innerQuote.runnerCanPay).toBe(false);
  state = useNativeModes
    ? nativeMode(state, irisMode).state
    : select(state, irisMode);
  if (state.run) {
    // This controlled Engine-started run has no Runner plan parent. Resolve
    // its actual unaffordable payment choice explicitly, rather than inventing
    // a Runner execution origin solely to call that side's runtime.
    expect(
      state.pendingChoice?.options.find((option) => option.id === "pay")
        ?.selectable,
    ).toBe(false);
    state = select(state, "end_run");
  }
  expect(state.run).toBeUndefined();
  const events = state.eventLog.slice(initial.eventLog.length);
  expect(state.runner.scoreArea).toEqual(initial.runner.scoreArea);
  const replay = replayEvents(initial, events);
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  expect(state.randomCounter).toBe(initial.randomCounter);
  expect(state.randomDrawRecords).toEqual(initial.randomDrawRecords);
  expect(quotedRoute.regularCreditsAfterRoute).toBe(state.corp.credits);
  for (const claim of quotedRoute.reserveClaims) {
    expect(
      initial.cardInstances[claim.sourceCardInstanceId]!.counters!.bit! -
        state.cardInstances[claim.sourceCardInstanceId]!.counters!.bit!,
    ).toBe(claim.amount);
    expect(
      quotedRoute.remainingRestrictedSources.find(
        (source) => source.sourceCardInstanceId === claim.sourceCardInstanceId,
      )!.available,
    ).toBe(state.cardInstances[claim.sourceCardInstanceId]!.counters!.bit);
  }
  for (const source of quotedRoute.sourcesAfter) {
    expect(source.maintenance).toBe(
      state.cardInstances[source.instanceId]!.maintenance === true,
    );
    expect(source.rezzed).toBe(
      state.cardInstances[source.instanceId]!.rezzed === true,
    );
  }
  expect(
    quotedRoute.maintenanceSources.map((source) => source.instanceId),
  ).toEqual([
    argusMode === "maintenance" ? outerQuote.sourceCardInstanceId : innerSource,
  ]);
  return state;
}

it("rebuilds and replays both complete G21-like source-cost and reserve ledgers", () => {
  const f = g21Board();
  const normalFirst = completeLine(
    f.state,
    f.innerSource!,
    "normal",
    "maintenance",
  );
  const overloadFirst = completeLine(
    f.state,
    f.innerSource!,
    "maintenance",
    "normal",
  );
  for (const state of [normalFirst, overloadFirst]) {
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[f.reserve]!.counters?.bit).toBe(2);
    expect(
      [f.source, f.innerSource!].filter(
        (source) => state.cardInstances[source]!.maintenance,
      ),
    ).toHaveLength(1);
  }
  expect(normalFirst.runner.credits).toBe(1);
  expect(normalFirst.runner.tags).toBe(0);
  expect(normalFirst.cardInstances[f.source]!.maintenance).not.toBe(true);
  expect(normalFirst.cardInstances[f.innerSource!]!.maintenance).toBe(true);
  expect(overloadFirst.runner.credits).toBe(0);
  expect(overloadFirst.runner.tags).toBe(1);
  expect(overloadFirst.cardInstances[f.source]!.maintenance).toBe(true);
  expect(overloadFirst.cardInstances[f.innerSource!]!.maintenance).not.toBe(
    true,
  );
});

it("the real Defense owner chooses the useful Argus trace before preserving the following Iris", () => {
  const f = g21Board();
  const state = completeLine(
    f.state,
    f.innerSource!,
    "maintenance",
    "normal",
    true,
  );
  expect(state.runner.tags).toBe(1);
  expect(state.runner.credits).toBe(0);
  expect(state.cardInstances[f.reserve]!.counters?.bit).toBe(2);
});

it("does not invent a funded following Iris or a stopping route when neither cash nor a rez reserve can pay", () => {
  const f = encounter(658, 2, {
    innerIce: 659,
    innerRezzed: false,
    traceRulesProfile: "modern_open",
  });
  keepOnlyCorpHqCards(f.state, []);
  f.state.corp.credits = 0;
  const initial = openModes(f.state);
  for (const option of getPlayerView(initial, "corp").pendingChoice!.options) {
    const followup =
      option.subroutineModeQuote!.outcomeQuote!.corpFollowupQuote;
    expect(followup?.status).toBe("known");
    if (followup?.status !== "known")
      throw Error("Fixed unaffordable Iris remains a known budget boundary");
    expect(
      followup.routes.every((route) =>
        route.encounters.every(
          (ice) =>
            ice.instanceId !== f.innerSource || ice.rez !== "conditional_rez",
        ),
      ),
    ).toBe(true);
  }
  let state = nativeMode(initial, "normal").state;
  for (let guard = 0; guard < 12; guard++) {
    if (
      getLegalActions(state, "runner").some(
        (action) => action.type === "access_card",
      )
    )
      break;
    const corp = getLegalActions(state, "corp");
    expect(
      corp.some(
        (action) =>
          action.type === "rez_ice" && action.source === f.innerSource,
      ),
    ).toBe(false);
    const decline = corp.find((action) => action.type === "decline_rez");
    state = decline
      ? step(state, decline)
      : step(state, offer(state, "runner", "continue_run"));
  }
  expect(
    getLegalActions(state, "runner").some(
      (action) => action.type === "access_card",
    ),
  ).toBe(true);
  expect(state.cardInstances[f.innerSource!]!.rezzed).toBe(false);
  expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});

it.each([1, 2] as const)(
  "%s maintenance-reward sources pay once on either complete route, independently of the already free trace",
  (copies) => {
    const f = g21Board(copies),
      income = copies * 2;
    const normalFirst = completeLine(
      f.state,
      f.innerSource!,
      "normal",
      "maintenance",
      false,
      income,
    );
    const overloadFirst = completeLine(
      f.state,
      f.innerSource!,
      "maintenance",
      "normal",
      false,
      income,
    );
    for (const state of [normalFirst, overloadFirst]) {
      expect(state.corp.credits).toBe(income);
      expect(state.cardInstances[f.reserve]!.counters?.bit).toBe(2);
    }
    expect(normalFirst.corp.credits).toBe(overloadFirst.corp.credits);
  },
);

it.each([1, 2] as const)(
  "compares the real %s-source cash receipt as utility when a zero-bid trace was already funded",
  (copies) => {
    const f = encounter(658, 3, {
      scoredMaintenanceRewards: copies,
      traceRulesProfile: "modern_open",
    });
    keepOnlyCorpHqCards(f.state, []);
    f.state.corp.credits = 0;
    const initial = lastClickModes(f),
      income = copies * 2;
    expect(initial.runner.credits).toBe(2);
    const trace = getPlayerView(initial, "corp").pendingChoice!.options.find(
      (option) => option.id === "maintenance",
    )!.subroutineModeQuote!.outcomeQuote!.trace!;
    expect(trace).toMatchObject({
      guaranteedSuccessBid: 0,
      regularCreditBalance: income,
    });
    // Four real credits provide the positive isolated utility case. The
    // smaller receipt may legitimately tie the value of retaining this source.
    const mode = nativeMode(initial, copies === 2 ? "maintenance" : undefined);
    let state = mode.state;
    if (mode.selectedMode === "maintenance") {
      expect(state.corp.credits).toBe(income);
      state = bidZero(state, mode);
      state = select(state, 0);
      expect(state.corp.credits).toBe(income);
      expect(state.runner.credits).toBe(0);
    } else {
      expect(state.corp.credits).toBe(0);
      expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
    }
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it("keeps the normal source when its repeated tax remains useful and the trace has no funded extra purpose", () => {
  const f = encounter(658, 6, { traceRulesProfile: "modern_open" });
  f.state.corp.credits = 0;
  const initial = structuredClone(f.state);
  let state = nativeMode(openModes(f.state), "normal").state;
  expect(state.runner.credits).toBe(5);
  expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
  for (let guard = 0; guard < 8 && state.run; guard++) {
    const jackOut = getLegalActions(state, "runner").find(
      (action) => action.type === "jack_out",
    );
    if (jackOut) state = step(state, jackOut);
    else state = step(state, offer(state, "runner", "continue_run"));
  }
  expect(state.run).toBeUndefined();
  state = step(
    state,
    offer(
      state,
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "rd",
    ),
  );
  for (
    let guard = 0;
    guard < 8 && state.pendingChoice?.source !== "printed_subroutine.mode";
    guard++
  ) {
    const decline = getLegalActions(state, "corp").find(
      (action) => action.type === "decline_rez",
    );
    state = decline
      ? step(state, decline)
      : step(state, offer(state, "runner", "continue_run"));
  }
  expect(state.pendingChoice?.source).toBe("printed_subroutine.mode");
  state = nativeMode(state, "normal").state;
  expect(state.runner.credits).toBe(4);
  expect(state.runner.tags).toBe(0);
  expect(state.cardInstances[f.source]!.maintenance).not.toBe(true);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  expect(state.randomCounter).toBe(initial.randomCounter);
  expect(state.randomDrawRecords).toEqual(initial.randomDrawRecords);
});

function resourceTraceBoard(lastClick: boolean, existingTag = false) {
  const f = encounter(658, lastClick ? 7 : 6, {
    support: 625,
    scoredMaintenanceRewards: 1,
    traceRulesProfile: "modern_open",
  });
  keepOnlyCorpHqCards(f.state, []);
  f.state.corp.credits = 0;
  if (existingTag) f.state.runner.tags = 1;
  const initial = lastClick ? lastClickModes(f) : openModes(f.state),
    input = nativeInput(initial, "corp");
  expect(initial.runner.credits).toBe(6);
  expect(initial.runner.clicks).toBe(lastClick ? 0 : 2);
  expect(input.playerView.own.gripOrHq).toEqual([]);
  const resource = f.installed["625"]!;
  expect(initial.runner.rig.resources).toContain(resource);
  expect(
    input.playerView.opponent.rig?.find(
      (card) => card.instanceId === publicInstallationOf(initial, resource),
    ),
  ).toMatchObject({known: true, definitionId: 625});
  const trace = input.playerView.pendingChoice!.options.find(
    (option) => option.id === "maintenance",
  )!.subroutineModeQuote!.outcomeQuote!.trace!;
  expect(trace.guaranteedSuccessBid).toBeUndefined();
  expect(trace.publicResponseFrontier?.complete).toBe(true);
  if (!trace.publicResponseFrontier?.complete)
    throw Error("Complete public trace responses required");
  return { f, initial, input, trace };
}

function verifyPublicTraceReplies(
  initial: GameState,
  stateAfterBid: GameState,
  bid: number,
  source: string,
) {
  const trace = getPlayerView(initial, "corp").pendingChoice!.options.find(
    (option) => option.id === "maintenance",
  )!.subroutineModeQuote!.outcomeQuote!.trace!;
  if (!trace.publicResponseFrontier?.complete)
    throw Error("Complete response frontier required");
  const responses = trace.publicResponseFrontier.bids.find(
    (entry) => entry.bid === bid,
  )!.responses;
  const paidDefense = responses.find(
    (reply) => reply.kind === "pay_link" && reply.outcome === "failure",
  )!;
  expect(paidDefense.runnerGeneralCreditsSpent).toBeGreaterThan(0);
  expect(paidDefense.runnerRestrictedCreditsSpent).toBe(0);
  expect(paidDefense.tagsAdded).toBe(0);
  // Both are real available responses; the paid failure does not establish a
  // guaranteed tag, and accepting success is not a promised future tag removal.
  const failedTrace = select(
    structuredClone(stateAfterBid),
    paidDefense.runnerGeneralCreditsSpent,
  );
  expect(failedTrace.trace).toBeUndefined();
  expect(failedTrace.runner.tags).toBe(0);
  expect(failedTrace.runner.credits).toBe(
    6 - paidDefense.runnerGeneralCreditsSpent,
  );
  const acceptedTrace = select(structuredClone(stateAfterBid), 0);
  expect(acceptedTrace.trace).toBeUndefined();
  expect(acceptedTrace.runner.tags).toBe(1);
  expect(acceptedTrace.runner.credits).toBe(4);
  for (const state of [failedTrace, acceptedTrace]) {
    expect(state.corp.credits).toBe(2 - bid);
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(state.randomCounter).toBe(initial.randomCounter);
    expect(state.randomDrawRecords).toEqual(initial.randomDrawRecords);
  }
  return { acceptedTrace, failedTrace };
}

function expectBasicTagCost(
  action: LegalAction,
  expected: ReturnType<typeof basicTagActionCosts>["removeTag"],
) {
  expect(actionClickCost(action)).toBe(expected.clicks);
  expect(actionCreditCost(action)).toBe(expected.credits);
  expect(
    action.costs.some(
      (cost) =>
        cost.trashInstalledCardId !== undefined ||
        cost.derezCardId !== undefined ||
        cost.maintenanceSourceCardId !== undefined ||
        cost.returnProgramToGripCardId !== undefined,
    ),
  ).toBe(false);
}

it("keeps the normal source across two further action windows despite a real conditional single-tag resource purpose", () => {
  const { f, initial, input } = resourceTraceBoard(false);
  expect(
    conditionalModeTagPressure(input, 1, 2, input.playerView.opponent.rig!),
  ).toBeGreaterThan(0);
  const normal = nativeMode(initial, "normal").state;
  expect(normal.runner.credits).toBe(5);
  expect(normal.cardInstances[f.source]!.maintenance).not.toBe(true);
  // Deliberately replay both replies to the declined alternative; neither is
  // presented as the Runner's guaranteed later action.
  const alternative = select(
    select(structuredClone(initial), "maintenance"),
    0,
  );
  const replies = verifyPublicTraceReplies(initial, alternative, 0, f.source);
  const outsideRun = jackOutAfterRoutine(replies.acceptedTrace);
  const removal = offer(outsideRun, "runner", "remove_tag");
  expectBasicTagCost(removal, basicTagActionCosts().removeTag);
  const removed = step(outsideRun, removal);
  expect(removed.runner.tags).toBe(0);
  expect(removed.runner.credits).toBe(
    outsideRun.runner.credits - basicTagActionCosts().removeTag.credits,
  );
});

it("uses the last-click trace for a funded new public resource purpose and preserves the actual paid-failure reply", () => {
  const { f, initial, input } = resourceTraceBoard(true);
  expect(
    conditionalModeTagPressure(input, 1, 2, input.playerView.opponent.rig!),
  ).toBeGreaterThan(0);
  const mode = nativeMode(initial, "maintenance"),
    priced = nativePricedBid(mode.state, mode);
  expect(priced.bid).toBe(0);
  const replies = verifyPublicTraceReplies(
    initial,
    priced.state,
    priced.bid,
    f.source,
  );
  let nextCorp = jackOutAfterRoutine(replies.acceptedTrace);
  expect(
    getLegalActions(nextCorp, "runner").some(
      (action) => action.type === "remove_tag",
    ),
  ).toBe(false);
  nextCorp = step(nextCorp, offer(nextCorp, "runner", "end_turn"));
  if (nextCorp.pendingChoice) {
    const discard = nextCorp.pendingChoice;
    expect(nextCorp.timingPoint).toBe("runner_discard.select_cards");
    expect(discard.kind).toBe("select_cards");
    if (discard.kind !== "select_cards")
      throw Error("Exact current hand-limit discard required");
    const ids = discard.options
      .filter((option) => option.selectable !== false)
      .slice(0, discard.minSelections)
      .map((option) => option.id);
    expect(ids).toHaveLength(discard.minSelections);
    nextCorp = step(nextCorp, offer(nextCorp, "runner", "resolve_choice"), {
      choiceId: discard.choiceId,
      selectedOptionIds: ids,
    });
  }
  nextCorp = step(nextCorp, offer(nextCorp, "corp", "mandatory_draw"));
  const resource = f.installed["625"]!;
  const trash = offer(
    nextCorp,
    "corp",
    "trash_resource",
    (action) => action.payload?.cardId === resource,
  );
  expectBasicTagCost(trash, basicTagActionCosts().trashResource);
  const afterTrash = step(nextCorp, trash);
  expect(afterTrash.runner.rig.resources).not.toContain(resource);
  expect(afterTrash.corp.credits).toBe(
    nextCorp.corp.credits - basicTagActionCosts().trashResource.credits,
  );
  const replay = replayEvents(
    initial,
    afterTrash.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(afterTrash));
});

it("does not book a second resource-trash purpose when the Runner was already tagged", () => {
  const { initial, input } = resourceTraceBoard(false, true);
  expect(
    conditionalModeTagPressure(input, 1, 2, input.playerView.opponent.rig!),
  ).toBe(0);
  nativeMode(initial, "normal");
});
