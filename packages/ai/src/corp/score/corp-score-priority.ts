import {
  CorpScorePriorityClass,
  CorpScoreProjectSignal,
} from "../../plans/corp-score-contracts";

export const corpScorePriorityByBasis = {
  win: "P1",
  prevent_steal: "P2",
  terminal_protection: "P2",
  closeout_before_tax: "P2",
  last_draw_survival: "P2",
  advance_before_draw_rescue: "P2",
  closeout: "P3",
  pressure: "P3",
  safer_access: "P3",
  matchpoint: "P3",
  ordinary: "P4",
} as const satisfies Record<string, CorpScorePriorityClass>;

export function corpScorePriorityBasis(
  signal: CorpScoreProjectSignal,
): keyof typeof corpScorePriorityByBasis {
  if (signal.terminalScore && signal.sameTurnCloseout) return "win";
  if (
    signal.sameTurnCloseout &&
    signal.taxTrade &&
    !signal.taxTrade.coveredAlternative
  )
    return "closeout_before_tax";
  if (signal.advanceBeforeDrawRescue) return "advance_before_draw_rescue";
  if (signal.preventsTerminalSteal) return "prevent_steal";
  if (signal.sameTurnCloseout && signal.scoreShuffle?.reducesTerminalTargets)
    return "terminal_protection";
  // A zero-cost, already active protection quote creates no survival work.
  if (
    signal.terminalDefense !== undefined &&
    (signal.terminalDefense.install !== undefined ||
      signal.terminalDefense.best.totalSelectedRezCost > 0)
  )
    return "terminal_protection";
  if (signal.lastDrawScoreSurvival && signal.terminalScore && signal.feasible)
    return "last_draw_survival";
  if (signal.safekeeping) return "ordinary";
  if (signal.sameTurnCloseout) return "closeout";
  if (signal.deadlinePressure) return "pressure";
  if (
    signal.agendaWindowComparison?.knowledge === "known" &&
    signal.agendaWindowComparison.disposition === "improves_access_exposure"
  )
    return "safer_access";
  return signal.terminalScore && signal.feasible ? "matchpoint" : "ordinary";
}

export function corpScorePriorityClass(
  signal: CorpScoreProjectSignal,
): CorpScorePriorityClass {
  return corpScorePriorityByBasis[corpScorePriorityBasis(signal)];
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
