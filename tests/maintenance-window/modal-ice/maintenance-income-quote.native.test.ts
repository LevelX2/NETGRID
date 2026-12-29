import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import { sanitizePrintedModeOutcomeQuote } from "../../../packages/ai/src/actions/printed-subroutine-mode-outcome-facts";
import { apply, choose, encounter, offer, openModes } from "./fixture";

function quotedTrace(state: GameState) {
  const before = structuredClone(state);
  const option = getPlayerView(state, "corp").pendingChoice!.options.find(
    (option) => option.id === "maintenance",
  );
  expect(option?.subroutineModeQuote?.outcomeQuote?.trace).toBeDefined();
  const quote = option!.subroutineModeQuote!.outcomeQuote!.trace!;
  expect(
    sanitizePrintedModeOutcomeQuote(option!.subroutineModeQuote!.outcomeQuote),
  ).toEqual(option!.subroutineModeQuote!.outcomeQuote);
  expect(state).toEqual(before);
  return quote;
}
function replayMatches(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
  expect(replay.state.randomDrawRecords).toEqual(after.randomDrawRecords);
}

it.each([
  { copies: 1 as const, corp: 3, runner: 8, after: 5, bid: 5 },
  { copies: 2 as const, corp: 9, runner: 13, after: 13, bid: 10 },
])(
  "quotes all actual maintenance income before the next trace with $copies sources",
  (data) => {
    const fixture = encounter(658, data.runner, {
      scoredMaintenanceRewards: data.copies,
      traceRulesProfile: "modern_open",
    });
    fixture.state.corp.credits = data.corp;
    expect(validateGameState(fixture.state).ok).toBe(true);
    const before = structuredClone(fixture.state),
      state = openModes(fixture.state);
    const quote = quotedTrace(state);
    expect(quote).toMatchObject({
      regularCreditBalance: data.after,
      regularCreditBidLimit: data.after,
      guaranteedSuccessBid: data.bid,
    });
    const after = choose(state, "maintenance");
    expect(after.corp.credits).toBe(data.after);
    expect(after.pendingMaintenanceEntryCreditRewards).toBeUndefined();
    expect(
      Math.max(
        ...after.pendingChoice!.options.map((option) => Number(option.value)),
      ),
    ).toBe(quote.regularCreditBidLimit);
    expect(
      after.pendingChoice!.options.some(
        (option) => option.value === quote.guaranteedSuccessBid,
      ),
    ).toBe(true);
    replayMatches(before, after);
  },
);

it("keeps the ordinary budget when there is no scored income source", () => {
  const f = encounter(658, 8, { traceRulesProfile: "modern_open" });
  f.state.corp.credits = 3;
  const state = openModes(f.state),
    quote = quotedTrace(state);
  expect(quote.regularCreditBidLimit).toBe(f.state.corp.credits);
  expect(quote.guaranteedSuccessBid).toBeUndefined();
  const after = choose(state, "maintenance");
  expect(after.corp.credits).toBe(f.state.corp.credits);
  replayMatches(state, after);
});

it("does not earn overload income when the ordinary mode preserves the source", () => {
  const f = encounter(658, 8, { scoredMaintenanceRewards: 1 });
  f.state.corp.credits = 3;
  const state = openModes(f.state),
    after = choose(state, "normal");
  expect(after.corp.credits).toBe(f.state.corp.credits);
  expect(after.pendingMaintenanceEntryCreditRewards).toBeUndefined();
  expect(after.cardInstances[f.source]!.maintenance).not.toBe(true);
  replayMatches(state, after);
});

it("does not count the same scored reward again later in the same side turn", () => {
  const f = encounter(659, 13, {
    innerIce: 658,
    innerRezzed: true,
    scoredMaintenanceRewards: 1,
    traceRulesProfile: "modern_open",
  });
  f.state.corp.credits = 3;
  const before = structuredClone(f.state);
  let state = choose(openModes(f.state), "maintenance");
  expect(state.corp.credits).toBe(before.corp.credits + 2);
  state = choose(state, "pay");
  // Follow the real movement windows to the inner, already rezzed Argus.
  for (
    let count = 0;
    count < 8 && state.pendingChoice?.source !== "printed_subroutine.mode";
    count++
  ) {
    const actions = [
      ...getLegalActions(state, "runner"),
      ...getLegalActions(state, "corp"),
    ];
    const action =
      actions.find((action) => action.type === "decline_rez") ??
      actions.find((action) => action.type === "continue_run");
    if (!action)
      throw Error(
        `Missing native inner encounter continuation: ${state.timingPoint}`,
      );
    state = apply(state, action);
  }
  expect(state.pendingChoice?.source).toBe("printed_subroutine.mode");
  const quote = quotedTrace(state);
  expect(quote).toMatchObject({
    regularCreditBalance: before.corp.credits + 2,
    regularCreditBidLimit: before.corp.credits + 2,
  });
  state = choose(state, "maintenance");
  expect(state.corp.credits).toBe(before.corp.credits + 2);
  replayMatches(before, state);
});

it("does not invent a numeric next-bid budget while the real income replacement is unresolved", () => {
  const f = encounter(658, 8, {
    scoredMaintenanceRewards: 1,
    investmentFirm: true,
    traceRulesProfile: "modern_open",
  });
  f.state.corp.credits = 3;
  const state = openModes(f.state),
    quote = quotedTrace(state);
  expect(quote.regularCreditBidLimit).toBeUndefined();
  expect(quote.guaranteedSuccessBid).toBeUndefined();
  expect(quote.fundingUnknownReason).toBe(
    "credit_gain_replacement_choice_required",
  );
  const after = choose(state, "maintenance");
  expect(after.pendingCorpCreditGainReplacement).toBeDefined();
  expect(after.pendingChoice?.source).toContain("investment_firm.credit_gain");
  replayMatches(state, after);
});
