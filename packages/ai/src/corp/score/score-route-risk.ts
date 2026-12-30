import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpAgendaWindowRisk } from "../defense/corp-agenda-window-risk";
import { corpScoringProtectionAssessment } from "../defense/agenda-install-risk-projection";
import {
  compareExactProbabilities,
  type ExactProbability,
} from "../../runtime/corp-score-protection-assessment";

/** Score-owned utility, not a probability or a protection certificate. */
export function scoreAgendaWindowRiskCost(risk: CorpAgendaWindowRisk): number {
  if (risk.knowledge === "unknown") return 400;
  return Math.round(risk.conditionalPointExposure * 24) +
    (risk.terminalAccessPossible ? 240 : 0);
}

/** Score-owned interpretation of the exact Defense quote, never an ICE-count proxy. */
export function scoreRouteExposure(
  project: CorpScoreProjectSignal,
  stateVersion: number,
):
  | {
      knowledge: "known";
      probability: ExactProbability;
      runnerCreditsRemaining: number;
    }
  | {
      knowledge: "unknown";
      reason: "missing_or_unbound_protection" | "unknown_protection";
    } {
  if (project.sameTurnCloseout)
    return {
      knowledge: "known",
      probability: { numerator: 0, denominator: 1 },
      runnerCreditsRemaining: 0,
    };
  const need = project.protectionNeed;
  if (
    !need ||
    need.parentProjectId !== project.projectId ||
    need.targetServerId !== project.serverId ||
    need.observedAtStateVersion !== stateVersion
  ) {
    return { knowledge: "unknown", reason: "missing_or_unbound_protection" };
  }
  const baseline = corpScoringProtectionAssessment(need)!;
  if (
    baseline?.knowledge !== "known" ||
    !Number.isSafeInteger(
      baseline.protection.runnerCreditsRemainingOnBestAccessPath,
    ) ||
    baseline.protection.runnerCreditsRemainingOnBestAccessPath < 0 ||
    compareExactProbabilities(
      baseline.protection.runnerAccessSuccessProbability,
      { numerator: 0, denominator: 1 },
    ) === undefined
  ) {
    return { knowledge: "unknown", reason: "unknown_protection" };
  }
  return {
    knowledge: "known",
    probability: baseline.protection.runnerAccessSuccessProbability,
    runnerCreditsRemaining:
      baseline.protection.runnerCreditsRemainingOnBestAccessPath,
  };
}

export function scoreInstallExposurePenalty(
  project: CorpScoreProjectSignal,
  stateVersion: number,
): number {
  if (
    (project.phase !== "install_agenda" && !project.counterBankReplacement) ||
    project.sameTurnCloseout
  )
    return 0;
  const capacity = project.capacityAttempt;
  if (
    capacity?.version === stateVersion &&
    project.actionIds?.includes(capacity.action)
  )
    return Math.round(capacity.exposure * 24);
  const comparison = project.agendaWindowComparison;
  if (comparison && comparison.stateVersion === stateVersion) {
    if (comparison.knowledge === "unknown") return 400;
    return scoreAgendaWindowRiskCost(comparison.after) - scoreAgendaWindowRiskCost(comparison.before);
  }
  const exposure = scoreRouteExposure(project, stateVersion);
  const stake = project.conversion?.runnerStealIsMatchpoint ? 2 : 1;
  // Unknown is explicitly charged at the conservative risk ceiling. It is not
  // silently turned into a fifty-percent access estimate or a safe route.
  if (exposure.knowledge === "unknown") return 130 * stake;
  const probability =
    exposure.probability.numerator / exposure.probability.denominator;
  return (
    stake *
    Math.round(
      probability * (100 + Math.min(30, exposure.runnerCreditsRemaining)),
    )
  );
}
