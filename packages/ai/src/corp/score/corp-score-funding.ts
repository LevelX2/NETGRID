import {
  CorpScoreFundingMilestone,
  CorpScoreProjectSignal,
} from "../../plans/corp-score-contracts";
import type { PriorityClass } from "../../plans/plan-assessment";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  corpScorePriorityClass,
  knownScoreProtectionFundingGap,
} from "./corp-score-priority";

/** A certified last score window may need every remaining normal action.
 * It does not claim zero-click income or reserve actions it can spare. */
export function corpLastDrawScoreConsumesCurrentClicks(
  input: AiDecisionInput,
  signal: CorpScoreProjectSignal,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  const futureClicks = input.playerView.own.corpFutureFlexibleClicks?.[0];
  const remaining = signal.conversion?.remainingAdvancementClicks;
  if (!signal.lastDrawScoreSurvival || !signal.terminalScore || !signal.feasible ||
      signal.protectionNeed?.observedAtStateVersion !== input.playerView.stateVersion ||
      !Number.isSafeInteger(futureClicks) || Number(futureClicks) < 0 ||
      !Number.isSafeInteger(remaining) || Number(remaining) < 0 ||
      input.playerView.own.clicks <= 0 ||
      !["install_agenda", "advance_agenda"].includes(signal.phase)) return false;
  const actionType = signal.phase === "install_agenda" ? "install_card" : "advance_card";
  const heads = candidates.filter(c => c.actionType === actionType &&
    c.sourceCardInstanceId === signal.agendaInstanceId &&
    (signal.actionIds === undefined || signal.actionIds.includes(c.actionId)) &&
    input.legalActions.some(a => a.actionId === c.actionId &&
      a.expiresAtStateVersion === input.playerView.stateVersion &&
      (actionType !== "install_card" || a.payload?.serverId === signal.serverId)),
  );
  const clicks = heads.length === 1 ? heads[0]!.costProfile.clickCost : undefined;
  return Number.isSafeInteger(clicks) && Number(clicks) >= 0 &&
    Math.max(0, Number(clicks) + Number(remaining) - Number(futureClicks)) === input.playerView.own.clicks;
}

export function corpScoreFundingMilestone(
  signal: CorpScoreProjectSignal,
  observedCredits: number,
): CorpScoreFundingMilestone | undefined {
  // A last-click rescue pays only the legal install now. Pricing the full
  // future conversion here spends that last click and forces the discard.
  if (
    signal.phase === "install_agenda" &&
    signal.feasible &&
    signal.routeAssessment === "corp_forced_agenda_discard_score_attempt" &&
    (signal.conversion?.remainingScoreCredits ?? 0) > observedCredits
  )
    return undefined;
  if (signal.safekeeping && signal.phase === "install_agenda") return undefined;
  if (signal.safekeeping && signal.phase === "hold_safekept_agenda") {
    const later = signal.safekeeping.futureScoreCredits;
    if (later === undefined || !Number.isSafeInteger(later) || later < 0)
      return undefined;
    const targetCredits =
      later +
      signal.safekeeping.minimumProtectionCredits +
      signal.safekeeping.protectionReserve.creditBreakdown.reduce(
        (sum, item) => sum + item.credits,
        0,
      );
    return {
      kind: "score_credit_milestone",
      basis: { kind: "score_conversion_floor" },
      targetCredits,
      observedCredits,
      remainingGap: Math.max(0, targetCredits - observedCredits),
      priorityClass: "P4",
      hardness: "soft",
      deadline: "multi_turn",
      releaseCondition: "parent_invalidated_or_higher_priority_preemption",
    };
  }
  if (
    !Number.isSafeInteger(observedCredits) ||
    observedCredits < 0 ||
    signal.phase === "select_agenda" ||
    signal.routeAssessment === "corp_shorter_terminal_score_route_dominates" ||
    signal.routeAssessment === "corp_winning_score_sibling_dominates" ||
    signal.routeAssessment ===
      "corp_ready_score_sibling_dominates_preparation" ||
    signal.routeAssessment ===
      "corp_forced_agenda_lower_exposure_sibling_dominates" ||
    signal.routeAssessment ===
      "corp_resident_score_parent_dominates_sibling_route"
  ) {
    return undefined;
  }
  const routeFundingGap =
    typeof signal.fundingGap === "number" &&
    Number.isSafeInteger(signal.fundingGap) &&
    signal.fundingGap > 0
      ? signal.fundingGap
      : 0;
  if (signal.terminalDefense) {
    const targetCredits = signal.terminalDefense.install
      ? Math.min(observedCredits, signal.terminalDefense.requiredCredits)
      : signal.terminalDefense.requiredCredits;
    return {
      kind: "score_credit_milestone",
      basis: { kind: "score_route_gap" },
      targetCredits,
      observedCredits,
      remainingGap: Math.max(0, targetCredits - observedCredits),
      priorityClass: corpScorePriorityClass(signal),
      hardness: "hard",
      deadline: "current_turn",
      releaseCondition: "parent_invalidated_or_higher_priority_preemption",
    };
  }
  const protectionNeed = signal.protectionNeed;
  const protection = protectionNeed?.baseline;
  // A future score-cost floor cannot finance a known missing protection
  // path. Preserve the project, but let its actual protection owner supply
  // the next need; a credit click cannot make this route executable.
  if (
    signal.phase === "install_agenda" &&
    !signal.feasible &&
    !signal.sameTurnCloseout &&
    !signal.deadlinePressure &&
    !signal.lastDrawScoreSurvival &&
    !signal.continuationReserve &&
    routeFundingGap === 0 &&
    typeof signal.conversion?.remainingScoreCredits === "number" &&
    Number.isSafeInteger(signal.conversion.remainingScoreCredits) &&
    signal.conversion.remainingScoreCredits > observedCredits &&
    signal.routeAssessment === "corp_score_protection_required" &&
    protectionNeed?.parentProjectId === signal.projectId &&
    protectionNeed.targetServerId === signal.serverId &&
    protection?.knowledge === "known" &&
    protection.availableCorpCredits === observedCredits &&
    !protection.fundedProtection &&
    !protection.protection.protectsScore &&
    protection.minimumSatisfyingRezCost === undefined &&
    protection.minimumAdditionalCreditsToSatisfy === undefined
  ) {
    return undefined;
  }
  const protectionFundingGap =
    protection?.knowledge === "known" &&
    protection.availableCorpCredits === observedCredits
      ? knownScoreProtectionFundingGap(signal)
      : undefined;
  const fundingOptions = [routeFundingGap, protectionFundingGap ?? 0].filter(
    (gap) => gap > 0,
  );
  const fundingGap =
    fundingOptions.length > 0 ? Math.min(...fundingOptions) : 0;
  const continuationTarget =
    signal.continuationReserve &&
    Number.isSafeInteger(
      signal.continuationReserve.requiredCreditsBeforeNextCorpTurn,
    ) &&
    signal.continuationReserve.requiredCreditsBeforeNextCorpTurn >= 0
      ? signal.continuationReserve.requiredCreditsBeforeNextCorpTurn
      : 0;
  const conversionTarget =
    signal.conversion &&
    Number.isSafeInteger(signal.conversion.remainingScoreCredits) &&
    signal.conversion.remainingScoreCredits >= 0
      ? signal.conversion.remainingScoreCredits
      : 0;
  const incrementalFundingTarget =
    fundingGap > 0 ? observedCredits + fundingGap : 0;
  const targetCredits = Math.max(
    incrementalFundingTarget,
    conversionTarget,
    continuationTarget,
    signal.deferredAdvanceBudget?.requiredCredits ?? 0,
  );
  if (!Number.isSafeInteger(targetCredits) || targetCredits <= 0)
    return undefined;
  const priorityClass = corpScorePriorityClass(signal);
  const basis: CorpScoreFundingMilestone["basis"] =
    targetCredits === signal.deferredAdvanceBudget?.requiredCredits
      ? { kind: "score_deferred_advance_floor" }
      : targetCredits === incrementalFundingTarget &&
          protectionFundingGap === fundingGap &&
          protectionNeed
        ? {
            kind: "score_protection_gap",
            needId: protectionNeed.needId,
            observedAtStateVersion: protectionNeed.observedAtStateVersion,
          }
        : targetCredits === incrementalFundingTarget
          ? { kind: "score_route_gap" }
          : targetCredits === conversionTarget
            ? { kind: "score_conversion_floor" }
            : { kind: "score_continuation_floor" };
  return {
    kind: "score_credit_milestone",
    basis,
    targetCredits,
    observedCredits,
    remainingGap: Math.max(0, targetCredits - observedCredits),
    priorityClass,
    hardness: priorityClass === "P4" ? "soft" : "hard",
    deadline: signal.sameTurnCloseout
      ? "current_turn"
      : signal.continuationReserve
        ? "next_corp_turn"
        : "multi_turn",
    releaseCondition: "parent_invalidated_or_higher_priority_preemption",
  };
}

export type CorpScoreFundingSpendAssessment = Readonly<{
  preservesMilestone: boolean;
  protectedCredits: number;
  projectId?: string;
}>;

/**
 * Lower-priority siblings consume the exact milestone published by the score
 * parent. Equal- or higher-priority routes remain scheduler preemptions; this
 * helper never promotes or owns such a route.
 */
export function assessCorpSpendAgainstScoreFundingMilestones(params: {
  currentCredits: number;
  actionCreditCost: number | undefined;
  actionPriorityClass: PriorityClass;
  scoreProjects: readonly CorpScoreProjectSignal[];
}): CorpScoreFundingSpendAssessment {
  const priorityRank: Record<PriorityClass, number> = {
    P1: 1,
    P2: 2,
    P3: 3,
    P4: 4,
    P5: 5,
    P6: 6,
  };
  const claim = params.scoreProjects
    .flatMap((project) => {
      const milestone = project.fundingMilestone;
      if (
        !milestone ||
        milestone.kind !== "score_credit_milestone" ||
        milestone.observedCredits !== params.currentCredits ||
        !Number.isSafeInteger(milestone.targetCredits) ||
        milestone.targetCredits <= 0 ||
        priorityRank[milestone.priorityClass] >=
          priorityRank[params.actionPriorityClass]
      ) {
        return [];
      }
      return [{ project, milestone }];
    })
    .sort(
      (left, right) =>
        priorityRank[left.milestone.priorityClass] -
          priorityRank[right.milestone.priorityClass] ||
        Number(right.milestone.hardness === "hard") -
          Number(left.milestone.hardness === "hard") ||
        right.milestone.targetCredits - left.milestone.targetCredits ||
        left.project.projectId.localeCompare(right.project.projectId),
    )[0];
  if (!claim) {
    return {
      preservesMilestone: true,
      protectedCredits: 0,
    };
  }
  const protectedCredits = Math.min(
    claim.milestone.targetCredits,
    claim.milestone.observedCredits,
  );
  const exactCost =
    typeof params.actionCreditCost === "number" &&
    Number.isSafeInteger(params.actionCreditCost) &&
    params.actionCreditCost >= 0
      ? params.actionCreditCost
      : undefined;
  return {
    preservesMilestone:
      exactCost !== undefined &&
      params.currentCredits - exactCost >= protectedCredits,
    protectedCredits,
    projectId: claim.project.projectId,
  };
}
