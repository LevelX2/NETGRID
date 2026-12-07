import { expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerEffectsHaveOnlyTagClearCreditPool } from "../../runner-canonical-hint-semantics";

it("consumes the actual generated restriction and initial fill together", () => {
  expect(
    runnerEffectsHaveOnlyTagClearCreditPool(AI_HINTS_BY_CARD.get(332)!.effects),
  ).toBe(true);
});

it.each([1, 5])(
  "retains a restricted initial fill of %i independently of refill capacity",
  (amount) => {
    const effects = AI_HINTS_BY_CARD.get(332)!.effects!.map((effect) =>
      effect.kind === "finite_economy_pool" && effect.timing === "install"
        ? { ...effect, amount }
        : effect,
    );
    expect(
      effects.some(
        (effect) =>
          effect.kind === "finite_economy_pool" && effect.amount === amount,
      ),
    ).toBe(true);
    expect(runnerEffectsHaveOnlyTagClearCreditPool(effects)).toBe(true);
  },
);

it("does not bind an unrestricted pool merely because its amount matches the refill", () => {
  const effects = AI_HINTS_BY_CARD.get(332)!.effects!;
  const refill = effects.find((effect) => effect.target === "tag_clear")!;
  expect(
    runnerEffectsHaveOnlyTagClearCreditPool([
      ...effects,
      {
        kind: "finite_economy_pool",
        scope: "runner",
        timing: "install",
        resource: "credits",
        target: "economy.hosted_credit_bank",
        amount: refill.amount!,
        economyMode: "fixed_pool",
        finite: true,
      },
    ]),
  ).toBe(false);
});

it("does not erase an independent unrestricted payout from a mixed card", () => {
  const effects = AI_HINTS_BY_CARD.get(332)!.effects!;
  expect(
    runnerEffectsHaveOnlyTagClearCreditPool([
      ...effects,
      {
        kind: "economy",
        scope: "runner",
        timing: "install",
        resource: "credits",
        target: "economy.burst_credit",
        amount: 3,
      },
    ]),
  ).toBe(false);
});

it("does not turn an unrelated hosted pool into tag-only credits", () => {
  const effects = AI_HINTS_BY_CARD.get(338)!.effects!;
  expect(
    runnerEffectsHaveOnlyTagClearCreditPool([
      ...effects,
      {
        kind: "finite_economy_pool",
        scope: "runner",
        timing: "install",
        resource: "credits",
        target: "economy.hosted_credit_bank",
        amount: 8,
        economyMode: "fixed_pool",
        finite: true,
      },
    ]),
  ).toBe(false);
  expect(runnerEffectsHaveOnlyTagClearCreditPool(undefined)).toBe(false);
  expect(
    runnerEffectsHaveOnlyTagClearCreditPool(AI_HINTS_BY_CARD.get(366)!.effects),
  ).toBe(false);
});
