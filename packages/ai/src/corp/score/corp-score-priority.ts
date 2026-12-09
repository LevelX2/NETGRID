import {
  CorpScorePriorityClass,
  CorpScoreProjectSignal,
} from "../../plans/corp-score-contracts";

export function corpScorePriorityClass(
  signal: CorpScoreProjectSignal,
): CorpScorePriorityClass {
  if (signal.terminalScore && signal.sameTurnCloseout) return "P1";
  if (
    signal.preventsTerminalSteal ||
    // A zero-cost, already active protection quote creates no survival work.
    // Keep P2 for an actual protection installation or rez reserve, rather
    // than promoting ordinary progress on a costlessly protected agenda.
    (signal.terminalDefense !== undefined &&
      (signal.terminalDefense.install !== undefined ||
        signal.terminalDefense.best.totalSelectedRezCost > 0)) ||
    (signal.lastDrawScoreSurvival && signal.terminalScore && signal.feasible)
  ) {
    return "P2";
  }
  if (signal.safekeeping) return "P4";
  if (
    signal.sameTurnCloseout ||
    signal.deadlinePressure ||
    (signal.agendaWindowComparison?.knowledge === "known" &&
      signal.agendaWindowComparison.disposition ===
        "improves_access_exposure") ||
    (signal.terminalScore && signal.feasible)
  )
    return "P3";
  return "P4";
}

/**
 * Returns only the current, Engine-quoted credit delta that makes an already
 * installed score-defense portfolio satisfy its parent's protection policy.
 * A funded native install projection resolves the install's current cash
 * demand. Unknown protection never supplies a funding objective.
 */
export function knownScoreProtectionFundingGap(
  signal: Pick<CorpScoreProjectSignal, "projectId" | "protectionNeed">,
): number | undefined {
  const need = signal.protectionNeed;
  if (
    !need ||
    need.parentProjectId !== signal.projectId ||
    need.baseline.knowledge !== "known" ||
    (need.agendaInstallProtection?.observedAtStateVersion ===
      need.observedAtStateVersion &&
      need.agendaInstallProtection.assessment.fundedProtection)
  ) {
    return undefined;
  }
  const gap = need.baseline.minimumAdditionalCreditsToSatisfy;
  return typeof gap === "number" && Number.isSafeInteger(gap) && gap > 0
    ? gap
    : undefined;
}
