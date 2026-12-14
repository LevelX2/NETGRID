import { describe, it, expect } from "vitest";
import {
  runnerRetryBudget,
  canFundRunnerRetry,
  protectionSupportsWindow,
} from "./corp-protection-horizon";
import {
  compareScoreFundingHorizon,
  scoreFundingHorizon,
} from "./corp-funding-horizon";
import type { CorpProjectFacts } from "./corp-project-progress";

describe("Runner resources after a stopped ordinary run", () => {
  it("reserves a new run and an installation before quoting income", () => {
    const retry = (clicks: number, credits: number) =>
      canFundRunnerRetry(runnerRetryBudget(clicks, credits, []), 3, 1, 0);
    expect(runnerRetryBudget(0, 5, []).beforeRetry).toBeNull();
    expect(runnerRetryBudget(1, 5, [])).toMatchObject({
      beforeRetry: 5,
      withInstall: null,
    });
    expect(runnerRetryBudget(3, 5, [])).toMatchObject({
      beforeRetry: 7,
      withInstall: 6,
    });
    for (const clicks of [1, 2, 3])
      expect([2, 3, 4, 5].map((c) => retry(clicks, c))).toEqual(
        [
          [false, false, false, false],
          [false, false, true, true],
          [false, true, true, true],
        ][clicks - 1],
      );
  });
  it("keeps run-only pools out of the installation budget", () => {
    expect(canFundRunnerRetry(runnerRetryBudget(2, 2, []), 3, 1, 2)).toBe(
      false,
    );
    expect(canFundRunnerRetry(runnerRetryBudget(2, 3, []), 3, 1, 1)).toBe(true);
    expect(() => runnerRetryBudget(-1, 5, [])).toThrow("retry_budget");
    expect(() =>
      canFundRunnerRetry(runnerRetryBudget(2, 3, []), 3, -1, 0),
    ).toThrow("retry_price");
  });
  it("never promotes an uncertain stop", () => {
    expect(protectionSupportsWindow({ scope: "unknown" })).toBe(false);
    expect(protectionSupportsWindow({ scope: "no_exact_stop" })).toBe(false);
    expect(protectionSupportsWindow({ scope: "before_response" })).toBe(true);
  });
});

const f: CorpProjectFacts = {
  schema: "corp-project-budget-v1",
  credits: 8,
  clicks: 3,
  funding: "score",
  gain: 1,
  target: 16,
  fundingClicks: 1,
  installClicks: 1,
  installCredits: 0,
  installation: "defense",
  timing: null,
};
const timing = {
  agendaClicks: 1,
  advancesRequired: 6,
  future: [3, 3] as const,
  basic: true,
};

describe("time to the current score protection threshold", () => {
  it("keeps one unknown receipt separate from this turn's basic income", () => {
    const h = scoreFundingHorizon(f, {
      ...timing,
      exchange: [{ clicks: 1, credits: 0 }],
    });
    expect(h.finance).toMatchObject({
      balance: 9,
      gap: 7,
      afterBasicIncome: 5,
      afterExchangeAndBasicIncome: [6],
      nextIncomeSlots: 1,
      neededBeforeDevelopment: 5,
    });
    expect(h.install).toMatchObject({
      balance: 8,
      gap: 8,
      afterBasicIncome: 6,
      afterExchangeAndBasicIncome: [7],
      nextIncomeSlots: 1,
      neededBeforeDevelopment: 6,
    });
    expect(compareScoreFundingHorizon(h, false).reason).toBe(
      "different_score_project",
    );
    expect(compareScoreFundingHorizon(h, true).finance).toBe(0);
    const one = scoreFundingHorizon(
      { ...f, gain: 4, installCredits: 1 },
      { ...timing, basic: false },
    );
    expect(one.finance.afterBasicIncome).toBeNull();
    expect(one.install.balance).toBe(7);
    expect(one.finance.neededBeforeDevelopment).toBeNull();
  });
  it("distinguishes a funded start from reaching the same price too late", () => {
    const afterDraw = { ...f, gain: 5, credits: 11 };
    const onTime = scoreFundingHorizon(afterDraw, timing);
    expect(onTime.finance.spareBeforeDevelopment).toBe(0);
    expect(compareScoreFundingHorizon(onTime, true).reason).toBe(
      "funding_threshold_crossed",
    );
    const late = scoreFundingHorizon({ ...f, credits: 15, clicks: 2 }, timing);
    expect(late.finance.gap).toBe(0);
    expect(compareScoreFundingHorizon(late, true).reason).toBe(
      "no_development_slot",
    );
    expect(
      scoreFundingHorizon(f, { ...timing, future: [1, 2] }).finance,
    ).toMatchObject({
      clicksShortBySecondTurn: 2,
      neededBeforeDevelopment: null,
    });
  });
  it("values a partial payment only when the last basic funding start is priced", () => {
    const start = { ...f, clicks: 4, credits: 14 };
    const h = scoreFundingHorizon(start, timing);
    expect(compareScoreFundingHorizon(h, true).reason).toBe(
      "last_basic_funding_start",
    );
    expect(compareScoreFundingHorizon(h, false).finance).toBe(0);
    for (const other of [
      scoreFundingHorizon({ ...start, credits: 13 }, timing),
      scoreFundingHorizon({ ...start, clicks: 5 }, timing),
      scoreFundingHorizon(start, { ...timing, basic: false }),
    ])
      expect(compareScoreFundingHorizon(other, true).finance).toBe(0);
    expect(() => scoreFundingHorizon({ ...f, target: 8 }, timing)).toThrow(
      "funding_horizon",
    );
  });
});
