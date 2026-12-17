import { describe, it, expect } from "vitest";
import {
  evaluateCorpProjects,
  type CorpProjectFacts,
} from "./corp-project-comparison";
import type { CorpProjectProgress } from "./corp-project-progress";

const facts: CorpProjectFacts = {
  schema: "corp-project-budget-v1",
  installation: "defense",
  timing: null,
  credits: 5,
  clicks: 3,
  installClicks: 1,
  installCredits: 0,
  fundingClicks: 1,
  funding: "income",
  target: null,
  gain: 4,
};
const progress: CorpProjectProgress = {
  schema: "corp-project-progress-v1",
  sameScoreProject: null,
  protectedWindow: null,
};
const w = {
  clicksAfterDefense: 2,
  creditsAfterDefense: 4,
  reservedCredits: 4,
  reservedClicks: 0,
  agendaClicks: 1,
  agendaCredits: 0,
  advancesRequired: 4,
  maximumNow: 2,
  guaranteedNext: 3,
  conversionCredits: 4,
};

describe("marginal benefit of one funding action", () => {
  it("does not multiply unbound income or turn a distant balance into an executable plan", () => {
    for (const target of [6, 14, 19]) {
      const f = { ...facts, funding: "liquidity" as const, gain: 1, target };
      expect(evaluateCorpProjects(f, undefined, progress)).toEqual({
        finance: 0,
        install: 0,
        reason: "no_project_milestone",
      });
    }
  });
  it("distinguishes a new threshold from an existing, distant or unrelated one", () => {
    const quote = (target: number, same = true, clicks = 3) =>
      evaluateCorpProjects(
        { ...facts, funding: "score", target, clicks },
        undefined,
        { ...progress, sameScoreProject: same },
      );
    expect(quote(9).finance).toBe(1);
    expect(quote(9, false).finance).toBe(0);
    expect(quote(9, true, 1).finance).toBe(0);
    expect(quote(10).finance).toBe(0);
    expect(quote(5).finance).toBe(0);
  });
  it("uses only a fully funded opportunity that would expire after the income", () => {
    const reason = (change: Partial<typeof w>) =>
      evaluateCorpProjects(facts, undefined, {
        ...progress,
        protectedWindow: { ...w, ...change },
      }).reason;
    expect(reason({})).toBe("last_protected_window");
    for (const change of [
      { advancesRequired: 3 },
      { advancesRequired: 5 },
      { reservedCredits: 3 },
      { agendaCredits: 1 },
      { maximumNow: 0 },
      { reservedClicks: 1 },
    ])
      expect(reason(change)).toBe("guaranteed_income");
    expect(() => reason({ creditsAfterDefense: 3 })).toThrow("progress_facts");
    expect(() => reason({ clicksAfterDefense: 3 })).toThrow("progress_facts");
  });
  it("requires the direct risk quote and abstains on an unknown last window", () => {
    const f: CorpProjectFacts = {
      ...facts,
      installation: "agenda",
      timing: {
        advancementRequirement: 5,
        maximumCurrentTurnAdvances: 2,
        nextCorpTurnFlexibleClicks: 3,
      },
    };
    expect(() => evaluateCorpProjects(f, undefined, progress)).toThrow(
      "missing_risk",
    );
    const risk = {
      schema: "corp-agenda-risk-v1" as const,
      protection: "unknown" as const,
      pressure: null,
      remainingAgendas: 0,
      hqBefore: null,
      hqAfter: null,
    };
    expect(evaluateCorpProjects(f, risk, progress).reason).toBe(
      "unknown_window",
    );
    expect(
      evaluateCorpProjects(
        f,
        { ...risk, protection: "protected", pressure: true },
        progress,
      ).reason,
    ).toBe("protected_deadline");
  });
});
