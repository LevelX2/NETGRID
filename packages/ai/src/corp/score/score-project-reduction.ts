import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";

/** Only compare costs when both alternatives prove the same current-turn
 * outcome. Funding and generated clicks have independent quote contracts. */
function compareExactSameTurnRouteCosts(
  left: CorpScoreProjectSignal,
  right: CorpScoreProjectSignal,
): number {
  const a = left.sameTurnConversionResourceCost;
  const b = right.sameTurnConversionResourceCost;
  if (
    !left.sameTurnCloseout ||
    !right.sameTurnCloseout ||
    left.terminalScore !== right.terminalScore ||
    left.agendaPoints !== right.agendaPoints ||
    left.preventsTerminalSteal !== right.preventsTerminalSteal ||
    left.sameTurnConversionProof !== "engine_quoted_path" ||
    right.sameTurnConversionProof !== "engine_quoted_path" ||
    !a ||
    !b ||
    a.stateVersion !== b.stateVersion
  )
    return 0;
  return a.credits - b.credits || a.clicks - b.clicks;
}

function sameScoreProjectMergeFacts(
  left: CorpScoreProjectSignal,
  right: CorpScoreProjectSignal,
): boolean {
  const facts = (project: CorpScoreProjectSignal) => [
    project.agendaDefinitionId,
    project.agendaInstanceId,
    project.agendaPoints,
    project.serverId,
    project.routeAssessment,
    project.sameTurnConversionProof,
    project.sameTurnConversionResourceCost,
    project.sameTurnConversionGeneratedActionCost,
    project.sameTurnConversionCreditHorizon,
    project.terminalScore,
    project.preventsTerminalSteal,
    project.deadlinePressure,
    project.fundingGap,
    project.sameTurnFundingActionIds,
    project.conversion,
    project.advancementCounterChoiceBinding,
    project.recoveryChoiceBinding,
    project.continuationReserve,
    project.protectionNeed?.needId,
    project.protectionNeed?.observedAtStateVersion,
    project.protectionNeed?.objective,
    project.protectionNeed?.scoreReserve,
    project.protectionNeed?.baseline.knowledge,
    project.protectionNeed?.agendaInstallProtection,
    project.agendaWindowComparison,
    project.protectionNeed?.baseline.knowledge === "unknown"
      ? project.protectionNeed.baseline.unknownReason
      : undefined,
    project.scoreHorizonCertification,
    project.uncertainty,
    project.fundingMilestone,
    project.openingRush?.status,
    project.openingRush?.status === "qualified"
      ? project.openingRush.quote
      : project.openingRush?.reason,
    project.setupNeed,
    project.counterBank,
    project.counterBankReplacement,
    project.lastDrawScoreSurvival,
  ];
  return JSON.stringify(facts(left)) === JSON.stringify(facts(right));
}

export function uniqueScoreProjects(
  values: readonly CorpScoreProjectSignal[],
  observeMerge?: (
    result: CorpScoreProjectSignal,
    previous: CorpScoreProjectSignal,
    added: CorpScoreProjectSignal,
  ) => void,
): CorpScoreProjectSignal[] {
  const phaseRank: Record<CorpScoreProjectSignal["phase"], number> = {
    select_agenda: -1,
    unlock_remote_creation: 0,
    recover_score_support: 1,
    install_counter_bank: 1,
    advance_counter_bank: 2,
    install_agenda_from_counter_bank: 3,
    rez_counter_bank_for_handoff: 4,
    rez_counter_bank_for_liquidation: 4,
    liquidate_counter_bank: 5,
    install_agenda: 1,
    hold_safekept_agenda: 1,
    advance_agenda: 2,
    convert_agenda: 3,
    score_agenda: 4,
  };
  const byProject = new Map<string, CorpScoreProjectSignal>();
  for (const value of values) {
    const previous = byProject.get(value.projectId);
    if (previous) {
      if (
        previous.phase === "advance_agenda" &&
        previous.protectionNeed !== undefined &&
        value.phase === "advance_agenda" &&
        value.continuationReserve !== undefined &&
        value.actionIds === undefined &&
        !value.sameTurnCloseout &&
        !value.lastDrawScoreSurvival
      ) {
        // Next-turn capacity complements the current advance assessment.
        // Preserve the bound action and protection need for this campaign.
        const combined = {
          ...previous,
          continuationReserve: value.continuationReserve,
        };
        byProject.set(value.projectId, combined);
        observeMerge?.(combined, previous, value);
        continue;
      }
      const valueWinsNow =
        value.feasible && value.sameTurnCloseout && value.terminalScore;
      const previousWinsNow =
        previous.feasible &&
        previous.sameTurnCloseout &&
        previous.terminalScore;
      // A completed base score must not erase the same parent's funded,
      // Engine-quoted winning sequence before phase reconciliation.
      if (
        valueWinsNow &&
        !previousWinsNow &&
        value.sameTurnConversionProof === "engine_quoted_path"
      ) {
        byProject.set(value.projectId, value);
        continue;
      }
      if (
        previousWinsNow &&
        !valueWinsNow &&
        previous.sameTurnConversionProof === "engine_quoted_path"
      )
        continue;
    }
    if (previous && value.feasible !== previous.feasible) {
      // A blocked observation can still explain this campaign's state, but it
      // cannot replace an admitted route for the same agenda and fort.
      if (value.feasible) byProject.set(value.projectId, value);
      continue;
    }
    if (previous && value.feasible && previous.feasible) {
      const currentTurnCostOrder = compareExactSameTurnRouteCosts(
        value,
        previous,
      );
      if (currentTurnCostOrder !== 0) {
        if (currentTurnCostOrder < 0) byProject.set(value.projectId, value);
        continue;
      }
    }
    if (!previous || phaseRank[value.phase] > phaseRank[previous.phase]) {
      byProject.set(value.projectId, value);
      continue;
    }
    if (phaseRank[value.phase] < phaseRank[previous.phase]) continue;
    if (value.sameTurnCloseout && !previous.sameTurnCloseout) {
      byProject.set(value.projectId, value);
      continue;
    }
    if (previous.sameTurnCloseout && !value.sameTurnCloseout) continue;
    const valueHasExactSameTurnConversionProof =
      value.sameTurnCloseout &&
      value.sameTurnConversionProof === "engine_quoted_path";
    const previousHasExactSameTurnConversionProof =
      previous.sameTurnCloseout &&
      previous.sameTurnConversionProof === "engine_quoted_path";
    if (
      valueHasExactSameTurnConversionProof !==
      previousHasExactSameTurnConversionProof
    ) {
      if (valueHasExactSameTurnConversionProof) {
        byProject.set(value.projectId, value);
      }
      continue;
    }
    if (
      value.sameTurnCloseout === previous.sameTurnCloseout &&
      value.feasible === previous.feasible &&
      sameScoreProjectMergeFacts(value, previous)
    ) {
      const combined = {
        ...previous,
        actionIds: [
          ...new Set([
            ...(previous.actionIds ?? []),
            ...(value.actionIds ?? []),
          ]),
        ],
        routeSemanticActionTypes: [
          ...new Set([
            ...(previous.routeSemanticActionTypes ?? []),
            ...(value.routeSemanticActionTypes ?? []),
          ]),
        ],
      };
      byProject.set(value.projectId, combined);
      observeMerge?.(combined, previous, value);
    }
  }
  return [...byProject.values()];
}
