import { describe, expect, it } from "vitest";
import {
  checkpointDefenseCandidate,
  checkpointDefenseContext,
  checkpointInstallDefenseSignal,
} from "../../evaluation/decision-checkpoints/corp-defense-checkpoint.test-support";
import {
  allocateCorpCentralDefense,
  type CorpCentralDefenseFacts,
} from "./corp-central-defense-allocation";
import {
  corpDefenseActionDispositions,
  corpDefenseMaterializedActionIds,
  corpDefensePlanningPortfolio,
  corpDefensePlanningSignals,
} from "./defense-plan-module";

import { observeDefenseBand } from "../../plans/corp-strategy-probe";

function centralFacts(
  serverId: "hq" | "rd",
  agendaPointValue: number,
): CorpCentralDefenseFacts {
  return {
    serverId,
    factsKnown: true,
    threat: "terminal",
    installedIceCount: 0,
    access: {
      successfulAccessProbability: { numerator: 1, denominator: 1 },
      accessibleCardCount: 1,
      isMultiaccess: false,
      recentRunOrAccessEvents: 0,
      recentSuccessfulAccessRunnerTurns: 0,
      serverBoundEffectIds: [],
    },
    cards: {
      populationCardCount: 3,
      agendaCardCount: 1,
      agendaPointValue,
      importantTrashableCardCount: 0,
    },
  };
}

// Controlled, already-certified route projections: this is a portfolio choice
// contract, not evidence that the underlying ICE can be rezzed natively.
function evaluate(
  routes: readonly { serverId: string; reachable: boolean }[],
  rdAgendaPointValue: number,
) {
  const allocation = allocateCorpCentralDefense({
    observedAtStateVersion: 60,
    turnKey: "corp:decision-checkpoint",
    hq: centralFacts("hq", 2),
    rd: centralFacts("rd", rdAgendaPointValue),
  });
  const entries = routes.map(({ serverId, reachable }) => {
    const candidate = checkpointDefenseCandidate(
      `install-${serverId}`,
      serverId,
      "hq-ice",
    );
    const signal = checkpointInstallDefenseSignal({
      candidate,
      serverId,
      effect: reachable ? "progress" : "satisfied",
      accessProbability: { numerator: Number(reachable), denominator: 2 },
      runnerCreditsRemaining: Number(reachable),
      totalCredits: 1,
      urgent: true,
      centralPressure: "terminal",
    });
    if (serverId === "archives" && signal.kind === "generic") {
      signal.visibleAgendaExposureDefense = true;
    }
    return { candidate, signal };
  });
  const signals = entries.map((entry) => entry.signal);
  const context = checkpointDefenseContext({
    defenseNeeds: signals,
    candidates: entries.map((entry) => entry.candidate),
    centralDefenseAllocation: allocation,
  });
  return {
    allocation,
    band: observeDefenseBand(corpDefensePlanningPortfolio(context, signals, allocation)),
    heads: [...corpDefenseMaterializedActionIds(context, signals, allocation)].sort(),
    planning: corpDefensePlanningSignals(context, signals, allocation).map(
      (signal) => signal.serverId,
    ).sort(),
    rejected: corpDefenseActionDispositions(context, signals, allocation).map(
      (entry) => entry.actionId,
    ).sort(),
  };
}

describe("defense portfolio install decisions", () => {
  it.each([18, 19])(
    "keeps the original staging order before the single winner at R&D value %i",
    (value) => {
      const allocation = allocateCorpCentralDefense({
        observedAtStateVersion: 60,
        turnKey: "corp:decision-checkpoint",
        hq: centralFacts("hq", 2),
        rd: centralFacts("rd", 2),
      });
      const candidates = ["rd", "hq"].map((site) =>
        checkpointDefenseCandidate("install-" + site, site, "shared-ice"),
      );
      const signals = candidates.map((candidate, i) => ({
        kind: "generic" as const,
        defenseId: "prepare-" + candidate.actionId,
        serverId: i === 0 ? "rd" : "hq",
        phase: "install_defense_support" as const,
        sourceDefinitionIds: [candidate.sourceDefinitionId!],
        actionIds: [candidate.actionId],
        urgent: true,
        centralPressure: "terminal" as const,
        value: i === 0 ? value : 18,
        evidenceCode: "staging-test",
      }));
      const context = checkpointDefenseContext({
        defenseNeeds: signals,
        candidates,
        centralDefenseAllocation: allocation,
      });
      const portfolio = corpDefensePlanningPortfolio(context, signals, allocation);
      const winner = value === 18 ? "install-hq" : "install-rd";
      const other = value === 18 ? "install-rd" : "install-hq";
      const report = observeDefenseBand(portfolio);
      expect(report.placement).toEqual({
        basis: "support",
        ranked: [{ action: winner, value }, { action: other, value: 18 }],
        selected: [winner],
      });
      expect(report.eligible).toHaveLength(2);
      expect(report.services).toEqual(["prepare-" + winner]);
      expect(report.actions).toEqual([winner]);
      expect([...portfolio.actions]).toEqual([winner]);
    },
  );

  it("compares a funded terminal closure on the alternative central", () => {
    const result = evaluate(
      [
        { serverId: "hq", reachable: true },
        { serverId: "rd", reachable: false },
      ],
      1,
    );
    expect(result.allocation).toMatchObject({
      status: "known",
      selectedServerId: "hq",
    });
    expect(result.heads).toEqual(["install-rd"]);
    expect(result.planning).toEqual(["rd"]);
    expect(result.rejected).toEqual(["install-hq"]);
  });

  it("retains an independently certified Archives head during a central near tie", () => {
    const result = evaluate(
      [
        { serverId: "hq", reachable: false },
        { serverId: "rd", reachable: false },
        { serverId: "archives", reachable: false },
      ],
      2,
    );
    expect(result.allocation).toMatchObject({
      canonicalNearTieCandidateServerIds: ["hq", "rd"],
    });
    expect(result.heads).toEqual(["install-archives"]);
    expect(result.planning).toEqual(["archives"]);
    expect(result.rejected).toEqual(["install-hq", "install-rd"]);
  });

  it("keeps equivalent central routes only when the actual access outcomes agree", () => {
    const both = [
      { serverId: "hq", reachable: false },
      { serverId: "rd", reachable: false },
    ];
    const tie = evaluate(both, 2);
    expect(tie.heads).toEqual(["install-hq", "install-rd"]);
    expect(tie.band.placement).toMatchObject({
      basis: "central_pair",
      selected: ["install-hq", "install-rd"],
    });
    const ordered = evaluate([{ serverId: "hq", reachable: true }, both[1]!], 2);
    expect(ordered.heads).toEqual(["install-rd"]);
    expect(ordered.band.placement).toMatchObject({
      basis: "exact",
      ranked: [
        { action: "install-rd", exact: { urgency: 500, runnerCredits: 0 } },
        { action: "install-hq", exact: { urgency: 500, runnerCredits: 1 } },
      ],
      selected: ["install-rd"],
    });
  });
});
