import { RUNNER_BREAKER_COVERAGE_ROLES } from "../../plans/runner-coverage-contracts";
import { runnerCandidateSourceDefinitionId } from "../../runtime/runner-action-source-facts";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { runnerCoverageCurrentPhase } from "./coverage-plan-module";
import {
  runnerRolesCoverCoverageGap,
  type RunnerCoverageGapSignal,
} from "../../plans/runner-coverage-contracts";
import {
  type PlanActionDisposition,
  type PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { runnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";
import { currentRunnerBreakerRepairFacts } from "../../actions/maintenance-breaker-repair-facts";
import { currentMaintenanceRepairEffectFacts } from "../../actions/maintenance-repair-effect-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { runnerFundingRouteCandidateIsMaterializable } from "../../plans/runner-funding-candidates";
import { runnerCoverageOwnedActionIds } from "./coverage-actions";
type CoverageDispositionDomain = {
  coverageGaps: RunnerCoverageGapSignal[];
  developments: readonly {
    assignedDomainPlanIds: readonly string[];
    actionIds: readonly string[];
  }[];
  centralPressure: readonly {
    supportNeedId?: string;
    pressureId: string;
    marginalValue: number;
    reachable?: boolean;
    preparationActionIds?: readonly string[];
  }[];
  remoteContests: readonly {
    supportNeedId?: string;
    contestId: string;
    marginalValue: number;
    reachable?: boolean;
    preparationActionIds?: readonly string[];
  }[];
};
type AddDisposition = (
  actionId: string,
  ownerModuleId: PlanActionDisposition["ownerModuleId"],
  evidenceCode: string,
) => void;
export function addRunnerCoverageMemoryDispositions(
  domain: Pick<CoverageDispositionDomain, "coverageGaps">,
  add: AddDisposition,
): void {
  for (const gap of domain.coverageGaps) {
    for (const actionId of gap.programInstallMemoryRejectedActionIds ?? []) {
      add(
        actionId,
        "runner.rig_and_coverage",
        "runner_coverage_search_install_has_no_acceptable_sacrifice",
      );
    }
  }
}
export function runnerCoverageInstallDeferrals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: CoverageDispositionDomain,
  dispositions: PlanActionDisposition[],
  currentTurnKey: string,
) {
  const deferredSameTurnCoverageInstallActionIds = new Set(
    domain.coverageGaps.flatMap((gap) =>
      gap.sameTurnRunConversion !== undefined && (gap.fundingGap ?? 0) > 0
        ? (gap.installActionIds ?? [])
        : [],
    ),
  );
  const coveragePlanningContext: PlanSchedulerContext = {
    input,
    actionCandidates: candidates,
    actionDispositions: dispositions,
    transientSignals: [],
    turnKey: currentTurnKey,
    domain,
  };
  // The explicitly bound memory installation is a preparation, not the
  // breaker installation quoted by the immediate run conversion. While that
  // conversion is short of funds, the materializer offers funding first.
  // Keep the memory need owned but defer only its exact current preparation;
  // a different executable coverage or independent plan must remain eligible.
  const deferredSameTurnMemoryPreparationActionIds = new Set(
    domain.coverageGaps
      .flatMap((gap) => gap.memorySupportActionIds ?? [])
      .filter((actionId) => {
        const action = input.legalActions.find((a) => a.actionId === actionId);
        if (
          action?.type !== "install_card" ||
          !actionMatchesCurrentDecision(input, action) ||
          !candidates.some(
            (c) =>
              c.actionId === actionId &&
              c.semanticActionType === "install.card",
          ) ||
          domain.developments.some((signal) =>
            signal.actionIds.includes(actionId),
          ) ||
          [...domain.centralPressure, ...domain.remoteContests].some(
            (parent) =>
              parent.reachable &&
              parent.marginalValue > 0 &&
              parent.preparationActionIds?.includes(actionId),
          )
        )
          return false;
        const owningGaps = domain.coverageGaps.filter(
          (gap) =>
            runnerCoverageOwnedActionIds(input, candidates, [gap]).has(
              actionId,
            ) ||
            gap.installActionIds?.includes(actionId) ||
            gap.fundingActionIds.includes(actionId),
        );
        return (
          owningGaps.length > 0 &&
          owningGaps.every((gap) => {
            const conversion = gap.sameTurnRunConversion;
            return (
              gap.memorySupportActionIds?.includes(actionId) === true &&
              gap.preparationActionIds?.includes(actionId) === true &&
              !gap.installActionIds?.includes(actionId) &&
              !gap.fundingActionIds.includes(actionId) &&
              conversion !== undefined &&
              gap.answerInHand &&
              !gap.bankFunding &&
              (gap.fundingGap ?? 0) > 0 &&
              conversion.requiredCredits > input.playerView.own.credits &&
              actionMatchesCurrentDecision(
                input,
                input.legalActions.find(
                  (a) => a.actionId === conversion.targetRunActionId,
                ),
              ) &&
              runnerCoverageCurrentPhase({
                context: coveragePlanningContext,
                gap,
                rolesForDefinitionId: rolesForDeckDoctrineCard,
              }) === "fund_answer" &&
              candidates.some(
                (funding) =>
                  gap.fundingActionIds.includes(funding.actionId) &&
                  runnerFundingRouteCandidateIsMaterializable(funding) &&
                  actionMatchesCurrentDecision(
                    input,
                    input.legalActions.find(
                      (a) => a.actionId === funding.actionId,
                    ),
                  ) &&
                  !dispositions.some(
                    (d) =>
                      d.actionId === funding.actionId &&
                      d.disposition === "explicitly_nonproductive",
                  ),
              )
            );
          })
        );
      }),
  );
  const coverageGapsByAssignedPlanId = new Map(
    domain.coverageGaps.map((gap) => [
      `runner.rig_and_coverage:${gap.gapId}`,
      gap,
    ]),
  );
  const deferredCoveragePreparationInstallActionIds = new Set(
    domain.developments.flatMap((signal) => {
      if (signal.assignedDomainPlanIds.length === 0) return [];
      const assignedCoverageGaps = signal.assignedDomainPlanIds.flatMap(
        (planId) => {
          const gap = coverageGapsByAssignedPlanId.get(planId);
          return gap ? [gap] : [];
        },
      );
      if (
        assignedCoverageGaps.length !== signal.assignedDomainPlanIds.length ||
        !assignedCoverageGaps.every(
          (gap) =>
            runnerCoverageCurrentPhase({
              context: coveragePlanningContext,
              gap,
              rolesForDefinitionId: rolesForDeckDoctrineCard,
            }) === "prepare_coverage",
        )
      ) {
        return [];
      }
      return signal.actionIds.filter(
        (actionId) =>
          candidates.find((candidate) => candidate.actionId === actionId)
            ?.semanticActionType === "install.card",
      );
    }),
  );
  return {
    deferredSameTurnCoverageInstallActionIds,
    deferredSameTurnMemoryPreparationActionIds,
    deferredCoveragePreparationInstallActionIds,
    coveragePlanningContext,
    coverageGapsByAssignedPlanId,
  };
}
export function applyRunnerCoverageCandidateDisposition(
  params: {
    input: AiDecisionInput;
    candidate: ActionSemanticCandidate;
    domain: CoverageDispositionDomain;
    coverageOwnedActionIds: ReadonlySet<string>;
    remoteIncomePreparation?: ReadonlySet<string>;
    deferrals: ReturnType<typeof runnerCoverageInstallDeferrals>;
  },
  add: AddDisposition,
  addUnknown: AddDisposition,
): boolean {
  const { input, candidate, domain, coverageOwnedActionIds } = params;
  const {
    deferredSameTurnCoverageInstallActionIds,
    deferredSameTurnMemoryPreparationActionIds,
    deferredCoveragePreparationInstallActionIds,
  } = params.deferrals;
  const boundCoverageInstallGaps =
    candidate.semanticActionType === "install.card"
      ? domain.coverageGaps.filter((gap) =>
          gap.installActionIds?.includes(candidate.actionId),
        )
      : [];
  if (
    boundCoverageInstallGaps.length > 0 &&
    boundCoverageInstallGaps.every((gap) => {
      const parentModuleId = gap.requesterModuleId;
      if (
        parentModuleId !== "runner.pressure_central" &&
        parentModuleId !== "runner.contest_remote"
      )
        return false;
      const parents =
        parentModuleId === "runner.pressure_central"
          ? domain.centralPressure.map((parent) => ({
              ...parent,
              dedupeKey: parent.pressureId,
            }))
          : domain.remoteContests.map((parent) => ({
              ...parent,
              dedupeKey: parent.contestId,
            }));
      return parents.some(
        (parent) =>
          parent.supportNeedId === gap.gapId &&
          gap.requesterNeedId === gap.gapId &&
          gap.requesterPlanInstanceId ===
            planInstanceIdForProposal({
              moduleId: parentModuleId,
              dedupeKey: parent.dedupeKey,
            }) &&
          parent.marginalValue <= 0,
      );
    })
  ) {
    // A child cannot execute for a parent that currently rejects the payoff.
    // Keep the exact installation diagnosed by its existing coverage owner;
    // another positive or independent coverage need must remain eligible.
    add(
      candidate.actionId,
      "runner.rig_and_coverage",
      "runner_coverage_install_deferred_by_nonpositive_bound_parent",
    );
    return true;
  }
  if (deferredCoveragePreparationInstallActionIds.has(candidate.actionId)) {
    add(
      candidate.actionId,
      "runner.rig_and_coverage",
      "runner_coverage_install_deferred_for_current_preparation_phase",
    );
    return true;
  }
  if (deferredSameTurnMemoryPreparationActionIds.has(candidate.actionId)) {
    add(
      candidate.actionId,
      "runner.rig_and_coverage",
      "runner_coverage_memory_preparation_waits_for_bound_same_turn_funding",
    );
    return true;
  }
  if (deferredSameTurnCoverageInstallActionIds.has(candidate.actionId)) {
    add(
      candidate.actionId,
      "runner.rig_and_coverage",
      "runner_coverage_install_waits_for_bound_same_turn_funding",
    );
    return true;
  }
  const subtypeAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  if (subtypeAction) {
    const normalRepair = currentRunnerBreakerRepairFacts(input, subtypeAction);
    const bundle = currentMaintenanceRepairEffectFacts(input, subtypeAction);
    const repairedCards = normalRepair
      ? [normalRepair.source]
      : bundle?.targets.map(({ card }) => card);
    if (
      repairedCards?.length &&
      repairedCards.every(
        (card) =>
          card.definitionId !== undefined &&
          RUNNER_BREAKER_COVERAGE_ROLES.some((role) =>
            runnerRolesCoverCoverageGap(
              rolesForDeckDoctrineCard(card.definitionId!),
              role,
            ),
          ),
      )
    ) {
      const restoresForContest =
        normalRepair && params.remoteIncomePreparation?.has(candidate.actionId);
      if (
        !restoresForContest &&
        !coverageOwnedActionIds.has(candidate.actionId)
      ) {
        add(
          candidate.actionId,
          "runner.rig_and_coverage",
          "runner_breaker_repair_requires_bound_affordable_coverage_preparation",
        );
      }
      return true;
    }
    if (bundle && !coverageOwnedActionIds.has(candidate.actionId)) {
      addUnknown(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_maintenance_bundle_restoration_payoff_assessment_unknown",
      );
      return true;
    }
  }
  if (
    subtypeAction?.side === "runner" &&
    subtypeAction.type === "trigger_ability" &&
    subtypeAction.payload?.runnerAbility === "change_icebreaker_subtype"
  ) {
    if (!coverageOwnedActionIds.has(candidate.actionId)) {
      add(
        candidate.actionId,
        "runner.rig_and_coverage",
        "runner_breaker_subtype_change_requires_bound_run_coverage_need",
      );
    }
    return true;
  }
  return false;
}
export function addRunnerCoverageRejectedSearchDispositions(
  domain: Pick<CoverageDispositionDomain, "coverageGaps">,
  coverageOwnedActionIds: ReadonlySet<string>,
  independentlyOwnedActionIds: ReadonlySet<string>,
  defenseRejectedActionIds: ReadonlySet<string>,
  add: AddDisposition,
): void {
  const rejectedCoverageGapsByActionId = new Map<
    string,
    RunnerCoverageGapSignal[]
  >();
  for (const gap of domain.coverageGaps) {
    for (const actionId of gap.rejectedSearchActionIds ?? []) {
      if (
        coverageOwnedActionIds.has(actionId) ||
        independentlyOwnedActionIds.has(actionId) ||
        defenseRejectedActionIds.has(actionId)
      ) {
        continue;
      }
      const rejectedGaps = rejectedCoverageGapsByActionId.get(actionId) ?? [];
      rejectedGaps.push(gap);
      rejectedCoverageGapsByActionId.set(actionId, rejectedGaps);
    }
  }
  for (const [actionId, rejectedGaps] of rejectedCoverageGapsByActionId) {
    const temporaryWithoutConsumer = rejectedGaps.some((gap) =>
      gap.recoveryEvidenceCodes?.includes(
        `temporary_search_without_run_consumer:${actionId}`,
      ),
    );
    const temporaryIncompleteHorizon = rejectedGaps.some((gap) =>
      gap.recoveryEvidenceCodes?.some((code) =>
        code.startsWith(`temporary_search_incomplete_horizon:${actionId}:`),
      ),
    );
    add(
      actionId,
      "runner.rig_and_coverage",
      `${
        temporaryIncompleteHorizon
          ? "runner_temporary_coverage_search_requires_complete_same_turn_route"
          : temporaryWithoutConsumer
            ? "runner_temporary_coverage_search_requires_bound_run_consumer"
            : "runner_coverage_search_rejected_without_deck_answer"
      }:${rejectedGaps
        .map(
          (gap) => `${gap.requiredRole}@${gap.targetServerId ?? "no_server"}`,
        )
        .sort()
        .join("+")}`,
    );
  }
}
export function runnerMatchpointReserveBlocksOverlappingBreakerInstall(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  coverageOwnedActionIds: ReadonlySet<string>,
  coverageGaps: readonly RunnerCoverageGapSignal[],
): boolean {
  const sourceDefinitionId = runnerCandidateSourceDefinitionId(
    input,
    candidate,
  );
  const sourceRoles = sourceDefinitionId
    ? rolesForDeckDoctrineCard(sourceDefinitionId)
    : [];
  const ownsTargetedCoverageNeed = coverageGaps.some(
    (gap) =>
      gap.targetServerId !== undefined &&
      ((gap.installActionIds ?? []).includes(candidate.actionId) ||
        (gap.answerInHand &&
          runnerRolesCoverCoverageGap(sourceRoles, gap.requiredRole))),
  );
  if (
    candidate.semanticActionType !== "install.card" ||
    (coverageOwnedActionIds.has(candidate.actionId) &&
      ownsTargetedCoverageNeed) ||
    runnerTerminalContestThreat(input) === undefined ||
    candidate.costProfile.costKnownStatus !== "known" ||
    (candidate.costProfile.creditCost ?? 0) <= 0
  ) {
    return false;
  }
  if (!sourceDefinitionId) return false;
  const candidateCoverage = RUNNER_BREAKER_COVERAGE_ROLES.filter((role) =>
    runnerRolesCoverCoverageGap(sourceRoles, role),
  );
  if (candidateCoverage.length === 0) return false;

  return (input.playerView.own.rig ?? []).some((installedCard) => {
    if (!installedCard.known || !installedCard.definitionId) return false;
    const installedRoles = rolesForDeckDoctrineCard(installedCard.definitionId);
    return candidateCoverage.some((role) =>
      runnerRolesCoverCoverageGap(installedRoles, role),
    );
  });
}

export function runnerCoverageAlternativeCopyDisposition(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  candidates: readonly ActionSemanticCandidate[];
  coverageGaps: readonly RunnerCoverageGapSignal[];
  developments: readonly {
    definitionId?: number;
    assignedDomainPlanIds: readonly string[];
  }[];
}): string | undefined {
  const { input, candidate, candidates } = params;
  if (candidate.semanticActionType !== "install.card") return undefined;
  const definitionId = runnerCandidateSourceDefinitionId(input, candidate);
  if (!definitionId || !candidate.sourceCardInstanceId) return undefined;
  const coverageGapsByAssignedPlanId = new Map(
    params.coverageGaps.map((gap) => [
      `runner.rig_and_coverage:${gap.gapId}`,
      gap,
    ]),
  );
  // A single card can have several Engine payment splits. A delegation
  // to Coverage must account for the exact split it declined, too.
  if (
    params.developments.some(
      (development) =>
        development.definitionId === definitionId &&
        development.assignedDomainPlanIds.length > 0 &&
        development.assignedDomainPlanIds.every((planId) =>
          coverageGapsByAssignedPlanId
            .get(planId)
            ?.reserveRejectedInstallActionIds?.includes(candidate.actionId),
        ),
    )
  )
    return "runner_coverage_install_below_credit_reserve";
  const alternativeToBoundCoverageCopy = params.developments.some(
    (development) =>
      development.definitionId === definitionId &&
      development.assignedDomainPlanIds.length > 0 &&
      development.assignedDomainPlanIds.every((planId) => {
        const gap = coverageGapsByAssignedPlanId.get(planId);
        return (
          gap?.answerInHand === true &&
          !gap.installActionIds?.includes(candidate.actionId) &&
          gap.installActionIds?.some((actionId) => {
            const bound = candidates.find(
              (entry) => entry.actionId === actionId,
            );
            return (
              bound?.semanticActionType === "install.card" &&
              bound.sourceCardInstanceId !== undefined &&
              bound.sourceCardInstanceId !== candidate.sourceCardInstanceId &&
              runnerCandidateSourceDefinitionId(input, bound) ===
                development.definitionId
            );
          }) === true
        );
      }),
  );

  return alternativeToBoundCoverageCopy
    ? "runner_coverage_install_alternative_to_bound_same_definition_answer"
    : undefined;
}

export function runnerCoverageDrawPhaseDisposition(
  candidate: ActionSemanticCandidate,
  coverageGaps: readonly RunnerCoverageGapSignal[],
  deferrals: ReturnType<typeof runnerCoverageInstallDeferrals>,
): string | undefined {
  const gaps =
    candidate.semanticActionType === "draw.card"
      ? coverageGaps.filter(
          (gap) =>
            !gap.answerInHand &&
            gap.deckHasAnswer &&
            gap.drawForAnswerActionIds.includes(candidate.actionId),
        )
      : [];
  return gaps.length > 0 &&
    gaps.every(
      (gap) =>
        runnerCoverageCurrentPhase({
          context: deferrals.coveragePlanningContext,
          gap,
          rolesForDefinitionId: rolesForDeckDoctrineCard,
        }) !== "draw_for_answer",
    )
    ? "runner_coverage_draw_deferred_for_current_preparation_phase"
    : undefined;
}
