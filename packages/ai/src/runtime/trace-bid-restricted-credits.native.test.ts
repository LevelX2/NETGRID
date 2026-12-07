import { afterEach, expect, it } from "vitest";
import {
  applyRandomizedTraceBidSelection,
  hashState,
  quoteRandomizedTraceBidSelection,
} from "@netgrid/engine";
import { chooseAiAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { assessTraceBidCandidates } from "./trace-bid-assessment";
import { latestTraceContext } from "./trace-context";
import { runnerTraceBidOrdinaryCreditDemand } from "../actions/runner-trace-bid-cost";
import {
  amount,
  apply,
  beginTrace,
  fixture,
  offer,
  replay,
  runnerDeck,
  select,
} from "../../../../tests/maintenance-window/return-channel/fixture";

afterEach(resetResidentPlanPortfolioMemory);

it.each([0, 1, 2])(
  "prices a capped native bid from %i current restricted credits, independently of total bid capacity",
  (remaining) => {
    const f = fixture(1, "classic_blind", false, true);
    let state = beginTrace(f.state);
    // Controlled continuation: the existing run has two credits of Link spend
    // left. This fixture does not claim to select the initiating run or cap.
    state.run!.runActionSpendingCap = {
      sourceCardInstanceId: f.link!,
      limit: 2,
      spent: 0,
    };
    state.runner.credits = 5;
    state.cardInstances[f.sources[0]!]!.counters!.bit = remaining;
    const before = structuredClone(state);
    state = amount(state, 0);
    const base = state.pendingChoice!.options.find((o) => o.value === f.link);
    if (!base) throw Error("Current native Base Link option missing");
    state = select(state, base.id);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const choice = input.playerView.pendingChoice!;
    expect(choice.options.map((o) => o.value)).toEqual([0, 1, 2]);
    expect(input.playerView.own.runnerTraceSupportQuote?.traceCreditPool).toBe(
      remaining,
    );
    expect(runnerTraceBidOrdinaryCreditDemand(input, 2)).toBe(2 - remaining);
    const missing = structuredClone(input);
    delete missing.playerView.own.runnerTraceSupportQuote;
    expect(() => runnerTraceBidOrdinaryCreditDemand(missing, 2)).toThrow(
      /missing_action_semantics/,
    );
    const assessment = assessTraceBidCandidates(
      input,
      choice,
      latestTraceContext(input),
    )!;
    expect(assessment.assessment.rationalTarget).toBe(remaining);
    const unchanged = hashState(state);
    const decision = chooseAiAction(input, {
      quoteRandomizedTraceBidSelection: (request) =>
        quoteRandomizedTraceBidSelection(state, request),
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(hashState(state)).toBe(unchanged);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedStep?.stepId).toBeTruthy();
    expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
    if (decision.selectionKind !== "engine_randomized_trace_bid_selection")
      throw Error("Expected the bound native blind bid command");
    expect(decision.engineCommand.quote.assessment).toMatchObject({
      rationalTarget: remaining,
    });
    const bidResult = applyRandomizedTraceBidSelection(state, {
      ...decision.engineCommand,
      idempotencyKey: `restricted-bid-${remaining}`,
    });
    if (!bidResult.ok) throw Error(JSON.stringify(bidResult.error));
    const paidBid = bidResult.receipt.selectedCandidate.bid;
    state = bidResult.state;
    while (
      state.pendingChoice?.source.startsWith("trace_runner_bid_payment:")
    ) {
      const current = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: input.ownDeckSnapshot!,
      });
      const funding = chooseAiAction(current);
      expect(funding.selectionKind).toBe("direct");
      expect(funding.fallbackUsed || funding.timeoutUsed).toBe(false);
      state = apply(
        state,
        offer(state, "runner", (a) => a.actionId === funding.actionId),
        funding.selectedChoices,
      );
    }
    expect(state.runner.credits).toBe(5 - Math.max(0, paidBid - remaining));
    expect(state.cardInstances[f.sources[0]!]!.counters?.bit ?? 0).toBe(
      Math.max(0, remaining - paidBid),
    );
    replay(before, state);
  },
);
