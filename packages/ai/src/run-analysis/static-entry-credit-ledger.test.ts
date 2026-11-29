import { expect, it } from "vitest";
import {
  normalizeRunnerRunPathCreditBudget,
  runnerGeneralCreditsAfterCompletedPath,
  staticBreakerPaymentAlternatives,
} from "./visible-run-credit-budget";

it("retains the first payment that preserves the only eligible pool for the later noisy killer", () => {
  const initial = normalizeRunnerRunPathCreditBudget({
    credits: 0,
    traceEligibleCredits: 0,
    killerCredits: 1,
    nonNoisyIcebreakerCredits: 1,
  });
  const first = staticBreakerPaymentAlternatives(initial, 1, {
    breakerSubtypes: ["killer"],
  });
  expect(first.complete).toBe(true);
  if (!first.complete) throw Error(first.reason);
  expect(
    new Set(
      first.budgets.map(
        (b) => `${b.killerCredits}/${b.nonNoisyIcebreakerCredits}`,
      ),
    ),
  ).toEqual(new Set(["0/1", "1/0"]));
  const continuations = first.budgets.flatMap((b) => {
    const next = staticBreakerPaymentAlternatives(b, 1, {
      breakerSubtypes: ["killer", "noisy"],
    });
    expect(next.complete).toBe(true);
    return next.complete ? next.budgets : [];
  });
  expect(continuations).toHaveLength(1);
  expect(continuations[0]).toMatchObject({
    credits: 0,
    traceEligibleCredits: 0,
    killerCredits: 0,
    nonNoisyIcebreakerCredits: 0,
  });
  expect(initial).toMatchObject({
    killerCredits: 1,
    nonNoisyIcebreakerCredits: 1,
  });
});
it("can preserve more normal cash with a more expensive eligible payment than a cheaper noisy payment", () => {
  const initial = normalizeRunnerRunPathCreditBudget({
    credits: 1,
    traceEligibleCredits: 1,
    nonNoisyIcebreakerCredits: 2,
  });
  const cheap = staticBreakerPaymentAlternatives(initial, 1, {
      breakerSubtypes: ["noisy"],
    }),
    expensive = staticBreakerPaymentAlternatives(initial, 2, {
      breakerSubtypes: [],
    });
  expect(cheap.complete && expensive.complete).toBe(true);
  if (!cheap.complete || !expensive.complete)
    throw Error("missing complete wallet projection");
  expect(
    Math.max(...cheap.budgets.map(runnerGeneralCreditsAfterCompletedPath)),
  ).toBe(0);
  expect(
    Math.max(...expensive.budgets.map(runnerGeneralCreditsAfterCompletedPath)),
  ).toBe(1);
});
it("never exposes restricted or run-only remainders as trash cash", () => {
  const initial = normalizeRunnerRunPathCreditBudget({
    credits: 5,
    traceEligibleCredits: 2,
    killerCredits: 3,
  });
  const free = staticBreakerPaymentAlternatives(initial, 0, {
    breakerSubtypes: ["killer"],
  });
  expect(free.complete).toBe(true);
  if (!free.complete) throw Error(free.reason);
  expect(free.budgets.map(runnerGeneralCreditsAfterCompletedPath)).toEqual([2]);
  const paid = staticBreakerPaymentAlternatives(initial, 4, {
    breakerSubtypes: ["noisy"],
  });
  expect(paid.complete).toBe(true);
  if (!paid.complete) throw Error(paid.reason);
  expect(paid.budgets.map(runnerGeneralCreditsAfterCompletedPath)).toEqual([1]);
});
it("reports a frontier limit rather than returning a prefix of payment alternatives", () => {
  const initial = normalizeRunnerRunPathCreditBudget({
    credits: 10000,
    traceEligibleCredits: 10000,
    killerCredits: 10000,
  });
  expect(
    staticBreakerPaymentAlternatives(initial, 10000, {
      breakerSubtypes: ["killer"],
    }),
  ).toEqual({ complete: false, reason: "static_payment_frontier_limit" });
});
