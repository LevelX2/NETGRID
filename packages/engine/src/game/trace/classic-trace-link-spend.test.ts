import { describe, expect, it } from "vitest";

import type { GameState, Side } from "@netgrid/shared";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  createMechanicFixtureGameAfterSetup,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { buildClassicRunnerLinkBidOptions } from "./trace-orchestration";

describe("classic trace runner link spend", () => {
  it("uses Baedeker-style 1 credit per +1 Link", () => {
    expect(
      buildClassicRunnerLinkBidOptions(3, { creditCost: 1, linkDelta: 1 }),
    ).toEqual([
      { paymentAmount: 0, linkDelta: 0 },
      { paymentAmount: 1, linkDelta: 1 },
      { paymentAmount: 2, linkDelta: 2 },
      { paymentAmount: 3, linkDelta: 3 },
    ]);
  });

  it("uses Bakdoor-style printed costs instead of generic 1:1 Link", () => {
    expect(
      buildClassicRunnerLinkBidOptions(5, { creditCost: 2, linkDelta: 1 }),
    ).toEqual([
      { paymentAmount: 0, linkDelta: 0 },
      { paymentAmount: 2, linkDelta: 1 },
      { paymentAmount: 4, linkDelta: 2 },
    ]);
  });

  it("allows no generic Link purchase without a selected Base Link modifier", () => {
    expect(buildClassicRunnerLinkBidOptions(10, undefined)).toEqual([
      { paymentAmount: 0, linkDelta: 0 },
    ]);
  });

  it.each([
    { name: "Baedeker", definitionId: 215, budget: 3, price: 1, base: 1 },
    { name: "Bakdoor", definitionId: 216, budget: 5, price: 2, base: 3 },
    {
      name: "no selected modifier",
      definitionId: 216,
      budget: 10,
      price: 0,
      base: 0,
    },
  ])(
    "settles $name at its printed Link price in a Classic Trace",
    ({ name, definitionId, budget, price, base }) => {
      const origin = toRunnerTurn(
        createMechanicFixtureGameAfterSetup({
          seed: `classic-link-budget-${name}`,
          traceRulesProfile: "classic_blind",
        }),
      );
      origin.runner.credits = budget;
      const linkSource = addInstalledRunnerProgramForTest(
        origin,
        definitionId,
        "classic-trace-link",
      );
      addRezzedCorpIceForTest(origin, 461, "rd", "hunter");
      expect(validateGameState(origin).ok).toBe(true);
      let state = apply(
        origin,
        "runner",
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      );
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
      state = numericBid(state, "corp", 0);
      expect(state.trace?.status).toBe("base_link");
      const option = state.pendingChoice!.options.find((candidate) =>
        price ? candidate.value === linkSource : candidate.id === "pass",
      );
      expect(option).toBeDefined();
      state = applyChoice(state, "runner", option!.id);
      expect(state.trace?.status).toBe("runner_bid");
      expect(state.trace?.runnerLink).toBe(base);
      // Both printed base-link activations are free. The bid can consume only
      // complete purchases at the printed price, with no generic fallback.
      expect(state.runner.credits).toBe(budget);
      const payments = [0];
      for (let amount = price; price && amount <= budget; amount += price)
        payments.push(amount);
      expect(
        state.pendingChoice?.options.map((entry) => ({
          payment: entry.value,
          link: entry.metadata?.amount,
        })),
      ).toEqual(
        payments.map((payment) => ({
          payment,
          link: price ? payment / price : 0,
        })),
      );
      expect(
        getLegalActions(state, "corp").some(
          (action) => action.type === "resolve_choice",
        ),
      ).toBe(false);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      const paid = payments.at(-1)!;
      state = numericBid(state, "runner", paid);
      expect(state.runner.credits).toBe(budget - paid);
      expect(state.trace).toBeUndefined();
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        runnerBid: paid,
        runnerStrength: base + (price ? paid / price : 0),
      });
      expect(validateGameState(state).ok).toBe(true);
      const replay = replayEvents(
        origin,
        state.eventLog.slice(origin.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
    },
  );
});

function numericBid(state: GameState, side: Side, amount: number) {
  const bid = state.pendingChoice?.options.find(
    (option) => option.value === amount,
  );
  expect(bid).toBeDefined();
  return applyChoice(state, side, bid!.id);
}
