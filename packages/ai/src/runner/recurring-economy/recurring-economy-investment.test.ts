import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import type { RunnerPreparedRunOpportunity } from "./recurring-economy-types";
import { describe, expect, it } from "vitest";
import {
  assessRunnerRecurringEconomyRunHorizon,
  assessRunnerRestrictedRunEconomyInvestment,
} from "./recurring-economy-investment";

describe("assessRunnerRestrictedRunEconomyInvestment", () => {
  it("admits a quickly amortizing recurring breaker-credit engine", () => {
    expect(
      assessRunnerRestrictedRunEconomyInvestment({
        engineLineActive: true,
        providerMatches: true,
        installedCompatibleBreakerCount: 1,
        installCost: 4,
        recurringCredits: 2,
        clicksRemaining: 4,
        runnerDeckCount: 30,
        urgentRunAvailable: false,
        productiveCentralRunAvailable: false,
      }),
    ).toMatchObject({
      decision: "install",
      priorityClass: "P4",
      value: 300,
      projectedBreakEvenRuns: 2,
      evidenceCodes: expect.arrayContaining([
        "runner_restricted_run_economy_install_ready",
        "runner_restricted_run_economy_break_even_runs:2",
      ]),
    });
  });

  it("counts the initial balance once and distinguishes mandatory access from slow savings", () => {
    const offer = {
      engineLineActive: true,
      providerMatches: true,
      installedCompatibleBreakerCount: 1,
      installCost: 4,
      recurringCredits: 1,
      clicksRemaining: 3,
      runnerDeckCount: 15,
      urgentRunAvailable: false,
      productiveCentralRunAvailable: false,
    };
    expect(assessRunnerRestrictedRunEconomyInvestment(offer)).toMatchObject({
      decision: "hold",
      projectedBreakEvenRuns: 4,
    });
    expect(
      assessRunnerRestrictedRunEconomyInvestment({
        ...offer,
        initialCredits: 2,
      }),
    ).toMatchObject({
      decision: "install",
      projectedBreakEvenRuns: 2,
    });
    const required = { ...offer, opensRequiredPayment: true };
    expect(assessRunnerRestrictedRunEconomyInvestment(required).decision).toBe(
      "install",
    );
    expect(
      assessRunnerRestrictedRunEconomyInvestment({
        ...required,
        urgentRunAvailable: true,
      }).decision,
    ).toBe("hold");
  });

  it("holds until a compatible breaker can actually consume the credits", () => {
    expect(
      assessRunnerRestrictedRunEconomyInvestment({
        engineLineActive: true,
        providerMatches: true,
        installedCompatibleBreakerCount: 0,
        installCost: 4,
        recurringCredits: 2,
        clicksRemaining: 4,
        runnerDeckCount: 30,
        urgentRunAvailable: false,
        productiveCentralRunAvailable: false,
      }),
    ).toMatchObject({
      decision: "hold",
      priorityClass: "P5",
      value: 0,
      evidenceCodes: expect.arrayContaining([
        "runner_restricted_run_economy_requires_installed_compatible_breaker",
      ]),
    });
  });

  it("does not displace an urgent access window", () => {
    expect(
      assessRunnerRestrictedRunEconomyInvestment({
        engineLineActive: true,
        providerMatches: true,
        installedCompatibleBreakerCount: 2,
        installCost: 4,
        recurringCredits: 2,
        clicksRemaining: 4,
        runnerDeckCount: 30,
        urgentRunAvailable: true,
        productiveCentralRunAvailable: false,
      }),
    ).toMatchObject({
      decision: "hold",
      priorityClass: "P5",
      evidenceCodes: expect.arrayContaining([
        "runner_restricted_run_economy_yields_to_urgent_run",
      ]),
    });
  });

  it("does not displace a productive central-pressure run", () => {
    expect(
      assessRunnerRestrictedRunEconomyInvestment({
        engineLineActive: true,
        providerMatches: true,
        installedCompatibleBreakerCount: 2,
        installCost: 4,
        recurringCredits: 2,
        clicksRemaining: 4,
        runnerDeckCount: 30,
        urgentRunAvailable: false,
        productiveCentralRunAvailable: true,
      }),
    ).toMatchObject({
      decision: "hold",
      priorityClass: "P5",
      evidenceCodes: expect.arrayContaining([
        "runner_restricted_run_economy_yields_to_productive_central_run",
      ]),
    });
  });
});

describe("assessRunnerRecurringEconomyRunHorizon", () => {
  const preparation: RunnerPreparedRunOpportunity = {
    actionId: "current-native-release",
    ready: true,
    terminal: false,
    serverId: "hq",
    parentPlanInstanceId: expectedPlanId("runner.pressure_central", "central:hq"),
    value: 1800,
    fundingGap: 0,
  };
  it("uses a funded prepared run after recoupment without inventing a run action or payoff", () => {
    expect(
      assess({
        score: 0,
        payoutStillUnrealized: false,
        realizedValue: 4,
        noNativeRun: true,
        preparedRunOpportunities: [preparation],
      }),
    ).toMatchObject({
      decision: "allow_run",
      bestVisibleRunPayoff: 0,
      evidenceCodes: expect.arrayContaining([
        "runner_recurring_economy_allowed_preparation_action:current-native-release",
      ]),
    });
  });
  it("does not treat the preparation priority as an early run payoff", () => {
    expect(
      assess({
        score: 0,
        payoutStillUnrealized: false,
        realizedValue: 2,
        noNativeRun: true,
        preparedRunOpportunities: [preparation],
      }).decision,
    ).toBe("wait");
  });
  it("preempts an unrecouped investment for a current prepared run at opponent matchpoint", () => {
    expect(
      assess({
        score: 0,
        payoutStillUnrealized: true,
        opponentAgendaPoints: 5,
        noNativeRun: true,
        preparedRunOpportunities: [preparation],
      }).decision,
    ).toBe("preempt_for_urgent_run");
  });
  it("keeps the investment when only a blocked preparation exists", () => {
    expect(
      assess({
        score: 0,
        payoutStillUnrealized: false,
        realizedValue: 10,
        noNativeRun: true,
        preparedRunOpportunities: [{ ...preparation, ready: false }],
      }).decision,
    ).toBe("wait");
  });
  it("waits for the first payout even when a weak run is legal", () => {
    expect(assess({ score: 150, payoutStillUnrealized: true })).toMatchObject({
      decision: "wait",
      bestVisibleRunPayoff: 150,
    });
  });

  it("keeps building after a payout when another payout beats the weak run", () => {
    expect(
      assess({
        score: 180,
        payoutStillUnrealized: false,
        realizedValue: 2,
      }),
    ).toMatchObject({
      decision: "wait",
      bestVisibleRunPayoff: 180,
    });
  });

  it("releases a weak ready run after the finite investment horizon is recouped", () => {
    expect(
      assess({
        score: 180,
        payoutStillUnrealized: false,
        realizedValue: 4,
        installCost: 0,
      }),
    ).toMatchObject({
      decision: "allow_run",
      bestVisibleRunPayoff: 180,
      evidenceCodes: expect.arrayContaining([
        "runner_recurring_economy_investment_horizon_recouped:4:4",
      ]),
    });
  });

  it("allows a valuable run after the first payout", () => {
    expect(assess({ score: 450, payoutStillUnrealized: false })).toMatchObject({
      decision: "allow_run",
      bestVisibleRunPayoff: 450,
    });
  });

  it("lets an urgent agenda run preempt before amortization", () => {
    expect(
      assess({
        score: 900,
        payoutStillUnrealized: true,
        accessPayoff: "agenda",
        scoreThreat: true,
      }),
    ).toMatchObject({
      decision: "preempt_for_urgent_run",
      bestVisibleRunPayoff: 900,
    });
  });

  it("finds an urgent legal run below the highest payoff", () => {
    const targets = [
      {
        actionId: "ordinary-run",
        pathPassability: "reachable",
        recommendation: "run_now",
        score: 900,
        accessPayoff: "fresh",
        scoreThreat: false,
      },
      {
        actionId: "urgent-run",
        pathPassability: "reachable",
        recommendation: "run_now",
        score: 500,
        accessPayoff: "agenda",
        scoreThreat: true,
      },
    ] as RunnerRunTargetEvaluation[];
    expect(
      assessRunnerRecurringEconomyRunHorizon({
        runTargets: targets,
        legalRunActionIds: new Set(targets.map(({ actionId }) => actionId)),
        preparedRunOpportunities: [],
        runnerAgendaPoints: 0,
        opponentAgendaPoints: 0,
        agendaPointsToWin: 7,
        installCost: 2,
        futureValueAtRisk: 2,
        realizedValue: 0,
        payoutStillUnrealized: true,
      }),
    ).toMatchObject({
      decision: "preempt_for_urgent_run",
      bestVisibleRunPayoff: 900,
      evidenceCodes: expect.arrayContaining([
        "runner_recurring_economy_preempting_run_action:urgent-run",
      ]),
    });
  });

  it("lets a recommended reachable run preempt when the opponent is at matchpoint", () => {
    expect(
      assess({
        score: 100,
        payoutStillUnrealized: false,
        opponentAgendaPoints: 5,
      }),
    ).toMatchObject({
      decision: "preempt_for_urgent_run",
      bestVisibleRunPayoff: 100,
      evidenceCodes: expect.arrayContaining([
        "runner_recurring_economy_preempting_opponent_matchpoint",
      ]),
    });
  });
});

function assess(params: {
  score: number;
  payoutStillUnrealized: boolean;
  accessPayoff?: RunnerRunTargetEvaluation["accessPayoff"];
  scoreThreat?: boolean;
  opponentAgendaPoints?: number;
  realizedValue?: number;
  installCost?: number;
  noNativeRun?: boolean;
  preparedRunOpportunities?: readonly RunnerPreparedRunOpportunity[];
}) {
  return assessRunnerRecurringEconomyRunHorizon({
    runTargets: [
      {
        actionId: "generic-run",
        pathPassability: "reachable",
        recommendation: "run_now",
        score: params.score,
        accessPayoff: params.accessPayoff ?? "fresh",
        scoreThreat: params.scoreThreat ?? false,
      } as RunnerRunTargetEvaluation,
    ],
    legalRunActionIds: new Set(params.noNativeRun ? [] : ["generic-run"]),
    preparedRunOpportunities: params.preparedRunOpportunities ?? [],
    runnerAgendaPoints: 0,
    opponentAgendaPoints: params.opponentAgendaPoints ?? 0,
    agendaPointsToWin: 7,
    installCost: params.installCost ?? 0,
    futureValueAtRisk: 2,
    realizedValue: params.realizedValue ?? 0,
    payoutStillUnrealized: params.payoutStillUnrealized,
  });
}
