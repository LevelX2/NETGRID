import {
  currentCorpRestrictedInstallSequence,
  isRestrictedInstallWindowPass,
} from "../actions/restricted-install-window";
import type { AiDecisionInput, AiTurnPlanningDebug } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import type { CorpTurnPlannerShadowResult } from "./corp-turn-planner-shadow";
import type { RunnerTurnPlannerShadowResult } from "./runner-turn-planner-shadow";
import type { PlanConditionRef, PlanModuleId } from "./plan-kernel-types";
import { PlanResolutionFailure } from "./plan-resolution-failure";
import type { ResidentPlanPortfolio } from "./resident-plan-portfolio";
import {
  advanceTurnPlanCommitment,
  certifyCurrentTurnCompletion,
  createTurnPlanCommitment,
  executionExpectationFromLegalAction,
  rematerializeCommittedTurnStep,
  validateCommittedTurnPhaseEntry,
  type TurnPlanCommitment,
  type TurnPlanExecutionLease,
  type TurnPlanNodeExecutionExpectation,
  type TurnPlanReplanReason,
} from "./turn-plan-commitment";
import {
  TURN_PLAN_EVALUATION_REGISTRY_VERSION,
  TURN_PLANNING_CONTRACT_SCHEMA_VERSION,
  canonicalTurnPlanningSerialize,
  turnPlanningFingerprint,
  type ObservedTurnPlanAction,
  type PlanningActionSet,
  type PlanningRulesContext,
  type PlanningStateIdentity,
  type TurnPlan,
  type TurnPlanningHeadCandidate,
} from "./turn-planning-contracts";

import type { PreparedTurnPlanner } from "./turn-remainder-search";

export const CORP_TURN_PLANNER_CUTOVER_VERSION =
  "corp-turn-planner-cutover-v1" as const;
export const TURN_PLANNER_CUTOVER_VERSION = "turn-planner-cutover-v2" as const;

type TurnPlannerShadowResult =
  | CorpTurnPlannerShadowResult
  | RunnerTurnPlannerShadowResult;

type TurnPlanInput = AiDecisionInput & {
  observedTurnPlanAction?: ObservedTurnPlanAction;
};

export type TurnPlannerCutoverResult = {
  continued?: true;
  planner: TurnPlannerShadowResult;
  head: TurnPlanningHeadCandidate;
  selectedPlanInstanceId: string;
  commitment: TurnPlanCommitment;
  lease: TurnPlanExecutionLease;
  debug: AiTurnPlanningDebug;
  replanReason?: TurnPlanReplanReason;
  continuationDiagnostic?: TurnPlanContinuationDiagnostic;
};

export type TurnPlanContinuationDiagnostic = NonNullable<
  NonNullable<AiTurnPlanningDebug["commitment"]>["continuation"]
>;

export type CorpTurnPlannerCutoverResult = TurnPlannerCutoverResult;

export function resolveCorpTurnPlannerCutover(params: {
  input: TurnPlanInput;
  planner: CorpTurnPlannerShadowResult;
  portfolio: ResidentPlanPortfolio;
  candidates: readonly ActionSemanticCandidate[];
  rulesContext: PlanningRulesContext;
  stateIdentity: PlanningStateIdentity;
  runtimeInstanceId: string;
}): CorpTurnPlannerCutoverResult {
  return resolveTurnPlannerCutover(params);
}

type TurnPlannerCutoverContext = {
  input: TurnPlanInput;
  actionSet?: PlanningActionSet;
  portfolio: ResidentPlanPortfolio;
  candidates: readonly ActionSemanticCandidate[];
  rulesContext: PlanningRulesContext;
  stateIdentity: PlanningStateIdentity;
  runtimeInstanceId: string;
};

export function resolvePreparedTurnPlannerCutover(
  params: TurnPlannerCutoverContext & {
    prepared: PreparedTurnPlanner<TurnPlannerShadowResult>;
  },
): TurnPlannerCutoverResult {
  requireCutoverCoverage({ input: params.input, planner: params.prepared });
  const context = { ...params, actionSet: params.prepared.actionSet };
  const turnKey = currentTurnKey(params.input);
  if (params.portfolio.turnPlanCommitment?.status === "active") {
    const continuation = continueResidentCommitment({
      ...context,
      turnKey,
      heads: params.prepared.heads,
    });
    if (
      continuation?.kind === "executable" &&
      !(
        params.prepared.reviewContinuation?.(continuation.head, false) &&
        !continuation.commitment.phases[
          continuation.commitment.cursor.phaseIndex
        ]?.hardPlanCommitmentId
      ) &&
      !params.prepared.heads.some(
        (head) =>
          head.rootPlanInstanceId !== continuation.head.rootPlanInstanceId &&
          isNewUrgentInterrupt(head, continuation.head),
      )
    ) {
      const currentStep = params.prepared.currentStepSearch(
        continuation.head.candidateId,
      );
      if (currentStep.selectedLineId) {
        const result = continuedCutover(
          params.prepared.finish(currentStep),
          continuation,
        );
        result.debug.evidenceCodes.push(
          "turn_commitment_revalidated_before_full_search",
        );
        return requireCorpCompletionCertificate(context, result, turnKey);
      }
    }
  }
  return requireCorpCompletionCertificate(
    context,
    resolveSearchedTurnPlannerCutover(
      { ...context, planner: params.prepared.finish() },
      turnKey,
      params.prepared.afterContinuation,
      params.prepared.reviewContinuation,
    ),
    turnKey,
  );
}

export function resolveTurnPlannerCutover(
  params: TurnPlannerCutoverContext & { planner: TurnPlannerShadowResult },
): TurnPlannerCutoverResult {
  requireCutoverCoverage(params);
  const turnKey = currentTurnKey(params.input);
  return requireCorpCompletionCertificate(
    params,
    resolveSearchedTurnPlannerCutover(params, turnKey),
    turnKey,
  );
}

function requireCorpCompletionCertificate(
  params: TurnPlannerCutoverContext,
  result: TurnPlannerCutoverResult,
  turnKey: string,
): TurnPlannerCutoverResult {
  if (result.head.moduleId !== `${params.input.side}.complete_turn`)
    return result;
  const { playerView, legalActions } = params.input;
  const endTurnId = result.head.currentBinding.actionId;
  const endTurn = legalActions.find((action) => action.actionId === endTurnId);
  const remainingCoverage = result.planner.coverage.actions.filter(
    (entry) => entry.actionId !== endTurnId,
  );
  const unresolvedDispositionActionIds = remainingCoverage
    .filter((entry) => entry.classification !== "explicitly_nonproductive")
    .map((entry) => entry.actionId);
  if (endTurn && isRestrictedInstallWindowPass(endTurn)) {
    if (
      !actionMatchesCurrentDecision(params.input, endTurn) ||
      playerView.pendingChoice ||
      playerView.run ||
      remainingCoverage.length !== legalActions.length - 1 ||
      unresolvedDispositionActionIds.length !== 0
    ) {
      throw cutoverFailure(
        params.input,
        "Restricted installation priority may be passed only after all current alternatives are expressly owner-declined.",
      );
    }
    result.debug.evidenceCodes.push(
      "restricted_install_window_owner_declines_verified",
    );
    return result;
  }
  if (
    result.head.invocation.semanticActionType ===
    "turn_flow.stop_restricted_action_sequence"
  ) {
    const sequence = currentCorpRestrictedInstallSequence(
      params.input,
      params.candidates,
    );
    if (
      !sequence ||
      sequence.stop.actionId !== endTurnId ||
      remainingCoverage.length !== legalActions.length - 1 ||
      new Set(remainingCoverage.map((entry) => entry.actionId)).size !==
        remainingCoverage.length ||
      unresolvedDispositionActionIds.length !== 0 ||
      sequence.alternatives.some(
        (candidate) =>
          !remainingCoverage.some(
            (entry) => entry.actionId === candidate.actionId,
          ),
      )
    ) {
      throw cutoverFailure(
        params.input,
        "Restricted installation grant may be relinquished only after all current alternatives are expressly owner-declined.",
      );
    }
    result.debug.evidenceCodes.push(
      "restricted_install_stop_owner_declines_verified",
    );
    return result;
  }
  if (params.input.side !== "corp") return result;
  const certificate = certifyCurrentTurnCompletion({
    ...(params.actionSet ? { actionSet: params.actionSet } : {}),
    input: params.input,
    rulesContext: params.rulesContext,
    turnKey,
    stateIdentity: params.stateIdentity,
    endTurnHead: result.head,
    priorityCoverage: result.commitment.priorityCoverage,
    mandatoryEngineWindowComplete:
      playerView.activeSide === "corp" &&
      playerView.timingPoint === "corp_action.main" &&
      !playerView.pendingChoice &&
      !playerView.run &&
      endTurn !== undefined &&
      actionMatchesCurrentDecision(params.input, endTurn),
    cleanupAndDispositionComplete: unresolvedDispositionActionIds.length === 0,
    unresolvedDispositionActionIds,
    openMandatoryCommitmentIds: params.portfolio.instances.flatMap(
      (instance) =>
        instance.commitmentId &&
        instance.viability === "ready" &&
        instance.instanceId !== result.selectedPlanInstanceId
          ? [instance.commitmentId]
          : [],
    ),
    remainingRestrictedActionIds: legalActions
      .filter(
        (action) =>
          action.payload?.actionCapacityExpiresAt === "side_turn_end" &&
          action.payload?.actionCapacityRestriction !== undefined &&
          action.payload.actionCapacityRestriction !== "unrestricted",
      )
      .map((action) => action.actionId),
  });
  result.debug.evidenceCodes.push(
    `corp_turn_completion_certificate:${certificate.certificateId}`,
    ...(endTurn?.corpTurnCompletionQuote
      ? [`corp_turn_completion:${endTurn.corpTurnCompletionQuote.transition}`]
      : []),
  );
  return result;
}

function resolveSearchedTurnPlannerCutover(
  params: TurnPlannerCutoverContext & { planner: TurnPlannerShadowResult },
  turnKey: string,
  afterContinuation?: PreparedTurnPlanner<TurnPlannerShadowResult>["afterContinuation"],
  reviewContinuation?: PreparedTurnPlanner<TurnPlannerShadowResult>["reviewContinuation"],
): TurnPlannerCutoverResult {
  let continuation = continueResidentCommitment({
    ...params,
    turnKey,
    heads: params.planner.heads,
  });
  const revalidated =
    continuation?.kind === "executable" ? continuation : undefined;
  if (
    continuation?.kind === "executable" &&
    !continuation.commitment.phases[continuation.commitment.cursor.phaseIndex]
      ?.hardPlanCommitmentId &&
    reviewContinuation?.(continuation.head, true)
  ) {
    continuation = { kind: "replan", reason: "scheduled_information_boundary" };
  }
  if (continuation?.kind === "executable") {
    afterContinuation?.(true);
    return continuedCutover(params.planner, continuation);
  }
  const selection = afterContinuation?.(false, revalidated?.head);
  if (selection) {
    requireCutoverCoverage({ input: params.input, planner: selection });
    // The free comparison reviews a soft commitment on every click.
    // Reconfirming its exact executable head preserves the existing cursor.
    // Never carry a stale phase, another owner or an unvalidated action.
    const selected = selection.selectedHead;
    if (
      params.input.profileId === "corp-maestro-v0.1-hard" &&
      revalidated &&
      selected &&
      selected.candidateId === revalidated.head.candidateId &&
      selected.rootPlanInstanceId === revalidated.head.rootPlanInstanceId &&
      selected.executorPlanInstanceId ===
        revalidated.head.executorPlanInstanceId &&
      selected.currentBinding.actionId ===
        revalidated.lease.currentBinding.actionId &&
      selected.currentBinding.invocationKey ===
        revalidated.lease.currentBinding.invocationKey &&
      !("strategyFrame" in selection && selection.strategyFrame)
    )
      return continuedCutover(selection, revalidated);
    params = {
      ...params,
      planner: selection,
      ...("strategyFrame" in selection && selection.strategyFrame
        ? { portfolio: selection.strategyFrame.runtimeResult.portfolio }
        : {}),
    };
  }

  const created = createCurrentCommitment({
    ...params,
    turnKey,
  });
  return {
    planner: params.planner,
    head: created.head,
    selectedPlanInstanceId: created.selectedPlanInstanceId,
    commitment: created.commitment,
    lease: created.lease,
    debug: cutoverDebug(
      params.planner.debug,
      created.commitment,
      created.lease,
      created.head,
      continuation?.reason,
      continuation?.continuationDiagnostic,
    ),
    ...(continuation?.reason ? { replanReason: continuation.reason } : {}),
    ...(continuation?.continuationDiagnostic
      ? {
          continuationDiagnostic: structuredClone(
            continuation.continuationDiagnostic,
          ),
        }
      : {}),
  };
}

export function currentTurnKey(input: AiDecisionInput): string {
  return `${input.side}:turn:${input.playerView.turnSerial ?? "unknown"}`;
}

function continuedCutover(
  planner: TurnPlannerShadowResult,
  continuation: Extract<
    ReturnType<typeof continueResidentCommitment>,
    { kind: "executable" }
  >,
): TurnPlannerCutoverResult {
  const selectedPlanInstanceId = planInstanceIdForHead(
    continuation.head,
    planner,
  );
  return {
    planner,
    head: continuation.head,
    continued: true,
    selectedPlanInstanceId,
    commitment: continuation.commitment,
    lease: continuation.lease,
    debug: cutoverDebug(
      planner.debug,
      continuation.commitment,
      continuation.lease,
      continuation.head,
      continuation.replanReason,
      continuation.continuationDiagnostic,
    ),
    ...(continuation.replanReason
      ? { replanReason: continuation.replanReason }
      : {}),
    ...(continuation.continuationDiagnostic
      ? {
          continuationDiagnostic: structuredClone(
            continuation.continuationDiagnostic,
          ),
        }
      : {}),
  };
}

function continueResidentCommitment(
  params: TurnPlannerCutoverContext & {
    heads: readonly TurnPlanningHeadCandidate[];
    planner?: TurnPlannerShadowResult;
    turnKey: string;
  },
):
  | {
      kind: "executable";
      commitment: TurnPlanCommitment;
      lease: TurnPlanExecutionLease;
      head: TurnPlanningHeadCandidate;
      replanReason?: TurnPlanReplanReason;
      continuationDiagnostic?: TurnPlanContinuationDiagnostic;
    }
  | {
      kind: "replan";
      reason: TurnPlanReplanReason;
      continuationDiagnostic?: TurnPlanContinuationDiagnostic;
    }
  | undefined {
  const resident = params.portfolio.turnPlanCommitment;
  const pendingLease = params.portfolio.turnPlanExecutionLease;
  if (!resident) return undefined;
  let commitment = structuredClone(resident);
  if (
    commitment.status === "active" &&
    pendingLease &&
    params.stateIdentity.stateVersion > pendingLease.stateIdentity.stateVersion
  ) {
    const currentNode =
      commitment.phases[commitment.cursor.phaseIndex]?.nodes[
        commitment.cursor.nodeIndex
      ];
    if (!currentNode) {
      return { kind: "replan", reason: "commitment_contract_invalid" };
    }
    const observed = params.input.observedTurnPlanAction;
    const transitionMatches =
      observed !== undefined &&
      observed.matchId === params.input.matchId &&
      observed.side === commitment.side &&
      observed.stateVersionBefore === pendingLease.stateIdentity.stateVersion &&
      observed.stateVersionAfter === params.stateIdentity.stateVersion;
    const randomizedBoundary =
      transitionMatches &&
      pendingLease.engineSelectionKey !== undefined &&
      pendingLease.engineSelectionKey === observed.engineSelectionKey;
    const outcomeMatches =
      transitionMatches &&
      observed.engineSelectionKey === undefined &&
      pendingLease.engineSelectionKey === undefined &&
      observed.actionId === pendingLease.currentBinding.actionId &&
      observed.actionType === pendingLease.actionType &&
      (!currentNode.invocation.sourceCardInstanceId ||
        currentNode.invocation.sourceCardInstanceId === observed.source) &&
      canonicalTurnPlanningSerialize(currentNode.invocation.boundChoices) ===
        canonicalTurnPlanningSerialize(
          [...observed.boundChoices].sort((left, right) =>
            left.choiceId.localeCompare(right.choiceId),
          ),
        ) &&
      Object.entries(observed.selectedTargets ?? {}).every(
        ([slotId, targetId]) =>
          currentNode.invocation.boundTargets.some(
            (slot) =>
              slot.slotId === slotId &&
              slot.values.length === 1 &&
              slot.values[0]?.id === targetId,
          ),
      );
    const advanced = advanceTurnPlanCommitment(commitment, {
      lease: pendingLease,
      runtimeInstanceId: params.runtimeInstanceId,
      turnKey: params.turnKey,
      stateIdentityAfter: params.stateIdentity,
      outcomeCodes: observed
        ? [engineActionOutcomeCode(observed.actionType)]
        : [],
      materialOutcomeDeviation: !outcomeMatches && !randomizedBoundary,
      ...(randomizedBoundary
        ? { observationBoundary: "engine_randomized_selection" as const }
        : {}),
    });
    commitment = advanced.commitment;
    if (advanced.replanReason) {
      return { kind: "replan", reason: advanced.replanReason };
    }
    if (advanced.phaseEntryRequired) {
      const phase = commitment.phases[commitment.cursor.phaseIndex];
      const phaseHead = phase
        ? params.heads.find((head) =>
            planningHeadMatchesCommittedPhaseRoot(head, phase.root),
          )
        : undefined;
      if (!phase || !phaseHead) {
        return { kind: "replan", reason: "phase_entry_invalid" };
      }
      const validated = validateCommittedTurnPhaseEntry(commitment, {
        runtimeInstanceId: params.runtimeInstanceId,
        turnKey: params.turnKey,
        stateIdentity: params.stateIdentity,
        phaseId: phase.phaseId,
        entryFrameKey: phaseEntryKey(phaseHead),
        rootAssessmentFingerprint: rootAssessmentKey(phaseHead),
        satisfiedConditionCodes: [],
        supportAssignmentIds: phase.supportLeaves
          .filter((leaf) =>
            params.heads.some(
              (head) =>
                planningHeadMatchesCommittedPhaseRoot(head, phase.root) &&
                head.executorPlanInstanceId === leaf.planInstanceId &&
                head.executorParentNeedId === leaf.parentNeedId,
            ),
          )
          .map((leaf) => leaf.assignmentId),
        resourceHandoffIds: [],
      });
      commitment = validated.commitment;
      if (validated.replanReason) {
        return { kind: "replan", reason: validated.replanReason };
      }
    }
  }
  if (commitment.status !== "active") {
    if (
      commitment.status === "awaiting_observation" &&
      commitment.observationClass === "plan_internal_continuation_boundary"
    ) {
      return params.planner
        ? resumePlanInternalContinuation(
            { ...params, planner: params.planner },
            commitment,
          )
        : undefined;
    }
    if (
      commitment.side === "corp" &&
      commitment.status === "completed" &&
      commitment.observationClass === "phase_milestone_reached"
    )
      return { kind: "replan", reason: "route_completed" };
    return {
      kind: "replan",
      reason:
        commitment.replanReason ??
        (commitment.status === "awaiting_observation"
          ? "scheduled_information_boundary"
          : "commitment_contract_invalid"),
    };
  }
  let heads = params.heads;
  const rejectedCurrentSteps = params.planner?.rejectedCurrentSteps ?? [];
  if (rejectedCurrentSteps.length > 0) {
    const rejectedIds = new Set(
      rejectedCurrentSteps.map((step) => step.candidateId),
    );
    heads = heads.filter((head) => !rejectedIds.has(head.candidateId));
  }
  const rematerialized = rematerializeCommittedTurnStep({
    commitment,
    rulesContext: params.rulesContext,
    runtimeInstanceId: params.runtimeInstanceId,
    turnKey: params.turnKey,
    stateIdentity: params.stateIdentity,
    heads,
    legalActions: params.input.legalActions,
    actionSet: params.actionSet,
    continuationEvidence: continuationEvidence(commitment, params.portfolio),
  });
  if (rematerialized.kind === "replan_required") {
    return { kind: "replan", reason: rematerialized.reason };
  }
  const takeover = params.planner?.selectedHead;
  const deadline =
    params.planner && "bindingDeadline" in params.planner
      ? params.planner.bindingDeadline
      : undefined;
  const retained = rematerialized.head;
  // The pending generic operation can become a specific, timely payment
  // after installation. Keep its exact action, but bind the selected parent
  // before spending the credit step. Never overwrite another parent's order.
  const orders =
    params.planner && "fundingOrders" in params.planner
      ? params.planner.fundingOrders
      : undefined;
  const payment = takeover && orders?.get(takeover.candidateId);
  const old = orders?.get(retained.candidateId);
  const freeIncome =
    retained.rootPlanModuleId === "corp.economy" &&
    !commitment.phases[commitment.cursor.phaseIndex]?.hardPlanCommitmentId &&
    (old?.kind === "income" ||
      old?.kind === "liquidity" ||
      old?.kind === "remaining_capacity");
  if (
    takeover &&
    payment?.kind === "defense" &&
    payment.pair &&
    freeIncome &&
    takeover.currentBinding.actionId === retained.currentBinding.actionId &&
    takeover.invocation.invocationKey === retained.invocation.invocationKey &&
    isNewUrgentInterrupt(takeover, retained) &&
    commitment.sequenceRootPlanInstanceId
  ) {
    return {
      kind: "replan",
      reason: "higher_priority_plan_available",
      continuationDiagnostic: continuationDiagnostic({
        previous: {
          ...commitment,
          sequenceRootPlanInstanceId: commitment.sequenceRootPlanInstanceId,
        },
        intendedNextMilestoneId: takeover.nextMilestoneId,
        status: "preempted",
        boundaryKind: "higher_priority_plan_available",
        takeoverRootPlanInstanceId: takeover.rootPlanInstanceId,
        evidenceCodes: [
          "income_now_funds_second_central",
          `defense_need:${payment.need}`,
        ],
      }),
    };
  }
  const conflict = deadline?.conflicts.find(
    (step) => step.candidateId === retained.candidateId,
  );
  if (
    takeover &&
    deadline?.candidateId === takeover.candidateId &&
    (deadline.kind === "terminal" || freeIncome) &&
    conflict &&
    isNewUrgentInterrupt(takeover, retained)
  ) {
    if (!conflict.budget)
      throw new PlanResolutionFailure("resource_claim_conflict", {
        side: params.input.side,
        stateVersion: params.input.playerView.stateVersion,
        timingPoint: params.input.playerView.timingPoint,
        legalActionTypes: params.input.legalActions.map(
          (action) => action.type,
        ),
        unresolvedActionIds: [retained.currentBinding.actionId],
        owner: "resource_ledger",
        removalCondition:
          "Certify the bound step's costs and action capacity before checking the defense deadline.",
      });
    const sequenceRootPlanInstanceId = commitment.sequenceRootPlanInstanceId;
    if (!sequenceRootPlanInstanceId)
      return { kind: "replan", reason: "commitment_contract_invalid" };
    return {
      kind: "replan",
      reason: "urgent_interrupt",
      continuationDiagnostic: continuationDiagnostic({
        previous: { ...commitment, sequenceRootPlanInstanceId },
        intendedNextMilestoneId:
          commitment.phases[commitment.cursor.phaseIndex]!.root.milestoneId,
        status: "preempted",
        boundaryKind: "urgent_interrupt",
        takeoverRootPlanInstanceId: takeover.rootPlanInstanceId,
        evidenceCodes: [
          deadline.kind === "terminal"
            ? "funded_terminal_defense_deadline"
            : "funded_second_central_deadline",
          `urgent_priority_class:${takeover.priorityClass}`,
          `retained_priority_class:${retained.priorityClass}`,
          `retained_module:${retained.moduleId}`,
          `defense_need:${deadline.defenseId}`,
          `defense_server:${deadline.targetServerId}`,
          `required_clicks:${deadline.requiredClicks}`,
          `required_credits:${deadline.requiredCredits}`,
          `remaining_clicks:${conflict.budget.clicks}`,
          `remaining_credits:${conflict.budget.credits}`,
        ],
      }),
    };
  }
  return {
    kind: "executable",
    commitment: rematerialized.commitment,
    lease: rematerialized.lease,
    head: rematerialized.head,
  };
}

export function planningHeadMatchesCommittedPhaseRoot(
  head: Pick<
    TurnPlanningHeadCandidate,
    "rootPlanInstanceId" | "rootPlanModuleId" | "moduleId" | "nextMilestoneId"
  >,
  phaseRoot: TurnPlan["phases"][number]["root"],
): boolean {
  return (
    head.rootPlanInstanceId === phaseRoot.planInstanceId &&
    (head.rootPlanModuleId ?? head.moduleId) === phaseRoot.moduleId &&
    head.nextMilestoneId === phaseRoot.milestoneId
  );
}

function resumePlanInternalContinuation(
  params: TurnPlannerCutoverContext & {
    planner: TurnPlannerShadowResult;
    turnKey: string;
  },
  previous: TurnPlanCommitment,
):
  | {
      kind: "executable";
      commitment: TurnPlanCommitment;
      lease: TurnPlanExecutionLease;
      head: TurnPlanningHeadCandidate;
      continuationDiagnostic: TurnPlanContinuationDiagnostic;
    }
  | {
      kind: "replan";
      reason: TurnPlanReplanReason;
      continuationDiagnostic?: TurnPlanContinuationDiagnostic;
    } {
  const previousPhase = previous.phases[previous.cursor.phaseIndex]!;
  const previousOwnerRootPlanInstanceId = previous.sequenceRootPlanInstanceId;
  if (!previousOwnerRootPlanInstanceId) {
    return {
      kind: "replan",
      reason: "commitment_contract_invalid",
    };
  }
  const sequencedPrevious = previous as TurnPlanCommitment & {
    sequenceRootPlanInstanceId: string;
  };
  const lines = params.planner.lines;
  const continuationLine = lines.find(
    (line) => line.rootPlanInstanceId === previousOwnerRootPlanInstanceId,
  );
  const continuationHead = continuationLine?.steps[0]
    ? params.planner.heads.find(
        (head) => head.candidateId === continuationLine.steps[0]!.candidateId,
      )
    : undefined;
  const takeoverHead = params.planner.selectedHead;
  // A shared Defense root is not the funded installation. A different
  // current need must compete afresh, even when the ICE copy is identical.
  if (
    previousPhase.root.moduleId === "corp.defend_servers" &&
    continuationHead &&
    "defenseInstallNeeds" in params.planner
  ) {
    const next = params.planner.defenseInstallNeeds?.get(
      continuationHead.candidateId,
    );
    const payer = previousPhase.supportLeaves.find(
      (s) => s.moduleId === "corp.economy",
    );
    if (payer && next && payer.parentNeedId !== next) {
      return {
        kind: "replan",
        reason: "material_target_drift",
        continuationDiagnostic: continuationDiagnostic({
          previous: sequencedPrevious,
          intendedNextMilestoneId: previousPhase.root.milestoneId,
          status: "released",
          boundaryKind: "route_unavailable",
          ...(takeoverHead
            ? { takeoverRootPlanInstanceId: takeoverHead.rootPlanInstanceId }
            : {}),
          evidenceCodes: [
            "funded_install_need_changed",
            `prior_need:${payer.parentNeedId}`,
            `current_need:${next}`,
          ],
        }),
      };
    }
  }
  // P6 only converts otherwise unused capacity. It must not turn into a
  // protected sequence once the current search admits a P4/P5 plan.
  // Bound domain sequences and their inherited priority keep normal retention.
  if (
    continuationHead?.priorityClass === "P6" &&
    !previousPhase.hardPlanCommitmentId &&
    takeoverHead &&
    takeoverHead.rootPlanInstanceId !== previousOwnerRootPlanInstanceId &&
    (takeoverHead.priorityClass === "P4" || takeoverHead.priorityClass === "P5")
  ) {
    return {
      kind: "replan",
      reason: "higher_priority_plan_available",
      continuationDiagnostic: continuationDiagnostic({
        previous: sequencedPrevious,
        intendedNextMilestoneId: previousPhase.root.milestoneId,
        status: "preempted",
        boundaryKind: "higher_priority_plan_available",
        takeoverRootPlanInstanceId: takeoverHead.rootPlanInstanceId,
        evidenceCodes: [
          "residual_p6_continuation_yields_to_admitted_plan",
          `takeover_priority_class:${takeoverHead.priorityClass}`,
          "retained_priority_class:P6",
        ],
      }),
    };
  }
  if (
    takeoverHead &&
    takeoverHead.rootPlanInstanceId !== previousOwnerRootPlanInstanceId &&
    isNewUrgentInterrupt(takeoverHead, continuationHead)
  ) {
    return {
      kind: "replan",
      reason: "urgent_interrupt",
      continuationDiagnostic: continuationDiagnostic({
        previous: sequencedPrevious,
        intendedNextMilestoneId: previousPhase.root.milestoneId,
        status: "preempted",
        boundaryKind: "urgent_interrupt",
        takeoverRootPlanInstanceId: takeoverHead.rootPlanInstanceId,
        evidenceCodes: [
          `urgent_priority_class:${takeoverHead.priorityClass}`,
          ...(continuationHead
            ? [`retained_priority_class:${continuationHead.priorityClass}`]
            : ["retained_route_currently_unmaterialized"]),
        ],
      }),
    };
  }
  if (!continuationLine || !continuationHead) {
    const completed = params.portfolio.completionHistory.some(
      (record) => record.instanceId === previousOwnerRootPlanInstanceId,
    );
    const reason = completed ? "route_completed" : "route_unavailable";
    return {
      kind: "replan",
      reason,
      continuationDiagnostic: continuationDiagnostic({
        previous: sequencedPrevious,
        intendedNextMilestoneId: previousPhase.root.milestoneId,
        status: "released",
        boundaryKind: reason,
        ...(takeoverHead
          ? { takeoverRootPlanInstanceId: takeoverHead.rootPlanInstanceId }
          : {}),
        evidenceCodes: [
          completed
            ? "previous_owner_recorded_completed"
            : "previous_owner_has_no_current_bound_line",
        ],
      }),
    };
  }
  const binding = params.planner.headBindings.find(
    (entry) => entry.candidateId === continuationHead.candidateId,
  );
  if (!binding) {
    return {
      kind: "replan",
      reason: "commitment_contract_invalid",
      continuationDiagnostic: continuationDiagnostic({
        previous: sequencedPrevious,
        intendedNextMilestoneId: previousPhase.root.milestoneId,
        status: "released",
        boundaryKind: "route_unavailable",
        evidenceCodes: ["continuation_head_binding_missing"],
      }),
    };
  }
  const resumedPlanner = {
    ...params.planner,
    selectedLine: continuationLine,
    selectedHead: continuationHead,
    selectedPlanInstanceId: binding.planInstanceId,
  } as TurnPlannerShadowResult;
  const created = createCurrentCommitment({
    ...params,
    planner: resumedPlanner,
  });
  created.commitment.sequenceRootPlanInstanceId =
    previousOwnerRootPlanInstanceId;
  created.commitment.predecessorCommitmentId = previous.commitmentId;
  const diagnostic = continuationDiagnostic({
    previous: sequencedPrevious,
    intendedNextMilestoneId: continuationHead.nextMilestoneId,
    status: "retained",
    boundaryKind: "plan_internal_continuation",
    nextCommitmentId: created.commitment.commitmentId,
    evidenceCodes: [
      "same_root_continuation_line_rematerialized",
      `continuation_action_id:${continuationHead.currentBinding.actionId}`,
      ...(continuationHead.executorPlanInstanceId
        ? [`continuation_executor:${continuationHead.executorPlanInstanceId}`]
        : []),
    ],
  });
  return {
    kind: "executable",
    commitment: created.commitment,
    lease: created.lease,
    head: created.head,
    continuationDiagnostic: diagnostic,
  };
}

function isNewUrgentInterrupt(
  takeover: TurnPlanningHeadCandidate,
  continuation: TurnPlanningHeadCandidate | undefined,
): boolean {
  const urgent = ["P1", "P2", "P3"];
  const takeoverRank = urgent.indexOf(takeover.priorityClass);
  if (takeoverRank < 0) return false;
  if (!continuation) return true;
  const continuationRank = urgent.indexOf(continuation.priorityClass);
  return continuationRank < 0 || takeoverRank < continuationRank;
}

function continuationDiagnostic(params: {
  previous: TurnPlanCommitment & { sequenceRootPlanInstanceId: string };
  intendedNextMilestoneId: string;
  status: TurnPlanContinuationDiagnostic["status"];
  boundaryKind: TurnPlanContinuationDiagnostic["boundaryKind"];
  nextCommitmentId?: string;
  takeoverRootPlanInstanceId?: string;
  evidenceCodes: string[];
}): TurnPlanContinuationDiagnostic {
  return {
    status: params.status,
    previousCommitmentId: params.previous.commitmentId,
    previousOwnerRootPlanInstanceId: params.previous.sequenceRootPlanInstanceId,
    intendedNextMilestoneId: params.intendedNextMilestoneId,
    boundaryKind: params.boundaryKind,
    ...(params.nextCommitmentId
      ? { nextCommitmentId: params.nextCommitmentId }
      : {}),
    ...(params.takeoverRootPlanInstanceId
      ? { takeoverRootPlanInstanceId: params.takeoverRootPlanInstanceId }
      : {}),
    evidenceCodes: [...params.evidenceCodes].sort(),
  };
}

function createCurrentCommitment(
  params: TurnPlannerCutoverContext & {
    planner: TurnPlannerShadowResult;
    turnKey: string;
  },
) {
  const line = params.planner.selectedLine;
  const head = params.planner.selectedHead;
  const selectedPlanInstanceId = params.planner.selectedPlanInstanceId;
  if (
    !line ||
    !head ||
    !selectedPlanInstanceId ||
    line.steps[0]?.candidateId !== head.candidateId
  ) {
    const rejections = params.planner.rejectedCurrentSteps.flatMap((step) => {
      const rejected = params.planner.heads.find(
        (entry) => entry.candidateId === step.candidateId,
      );
      return rejected
        ? [
            {
              actionId: rejected.currentBinding.actionId,
              reason: `${rejected.moduleId}/${step.reasonCode}`,
            },
          ]
        : [];
    });
    throw new PlanResolutionFailure("no_current_route_head", {
      side: params.input.side,
      stateVersion: params.input.playerView.stateVersion,
      timingPoint: params.input.playerView.timingPoint,
      legalActionTypes: params.input.legalActions.map((action) => action.type),
      unresolvedActionIds: rejections.map((rejection) => rejection.actionId),
      owner: "scheduler",
      removalCondition: `Admit a current TurnPlan line. Rejected current steps: ${rejections.map((rejection) => rejection.reason).join(",") || "none"}.`,
    });
  }
  const plan = turnPlanFromLine({
    ...params,
    line,
  });
  const expectations = nodeExpectations(
    plan,
    params.input,
    params.planner,
    line,
  );
  const commitment = createTurnPlanCommitment({
    plan,
    rulesContext: params.rulesContext,
    runtimeInstanceId: params.runtimeInstanceId,
    nodeExpectations: expectations,
  });
  if ("forecastTie" in params.planner && params.planner.forecastTie)
    commitment.corpForecastTie = params.planner.forecastTie;
  const rematerialized = rematerializeCommittedTurnStep({
    commitment,
    rulesContext: params.rulesContext,
    runtimeInstanceId: params.runtimeInstanceId,
    turnKey: params.turnKey,
    stateIdentity: params.stateIdentity,
    heads: [head],
    legalActions: params.input.legalActions,
    actionSet: params.actionSet,
    continuationEvidence: continuationEvidence(commitment, params.portfolio),
  });
  if (rematerialized.kind === "replan_required") {
    throw cutoverFailure(
      params.input,
      `The selected ${params.input.side} TurnPlan head must rematerialize before execution (${rematerialized.reason}; ${rematerialized.evidenceCodes.join(",")}).`,
    );
  }
  return {
    head: rematerialized.head,
    selectedPlanInstanceId,
    commitment: rematerialized.commitment,
    lease: rematerialized.lease,
  };
}

function turnPlanFromLine(params: {
  input: AiDecisionInput;
  planner: TurnPlannerShadowResult;
  portfolio: ResidentPlanPortfolio;
  candidates: readonly ActionSemanticCandidate[];
  rulesContext: PlanningRulesContext;
  stateIdentity: PlanningStateIdentity;
  runtimeInstanceId: string;
  turnKey: string;
  line: NonNullable<TurnPlannerShadowResult["selectedLine"]>;
}): TurnPlan {
  const groups: Array<{
    key: string;
    heads: TurnPlanningHeadCandidate[];
  }> = [];
  for (const step of params.line.steps) {
    const head = params.planner.heads.find(
      (candidate) => candidate.candidateId === step.candidateId,
    );
    if (!head) {
      throw cutoverFailure(
        params.input,
        "Every selected TurnPlan step must retain its validated head.",
      );
    }
    const key = `${head.rootPlanInstanceId}:${head.nextMilestoneId}`;
    const current = groups.at(-1);
    if (current?.key === key) current.heads.push(head);
    else groups.push({ key, heads: [head] });
  }
  const phases = groups.map((group, phaseIndex) => {
    const first = group.heads[0]!;
    const rootInstance = params.portfolio.instances.find(
      (instance) => instance.instanceId === first.rootPlanInstanceId,
    );
    const rootModuleId = first.rootPlanModuleId ?? first.moduleId;
    const supportLeaves = [
      ...group.heads
        .filter(
          (head) =>
            head.executorPlanInstanceId !== undefined &&
            head.executorPlanInstanceId !== head.rootPlanInstanceId,
        )
        .reduce((leaves, head) => {
          if (
            !head.executorPlanInstanceId ||
            head.executorParentPlanInstanceId !== head.rootPlanInstanceId ||
            !head.executorParentNeedId
          ) {
            throw cutoverFailure(
              params.input,
              `TurnPlanner support head ${head.candidateId} must retain its exact executor, root parent and parent need.`,
            );
          }
          const key = `${head.executorPlanInstanceId}:${head.executorParentNeedId}`;
          if (!leaves.has(key)) {
            leaves.set(key, {
              planInstanceId: head.executorPlanInstanceId,
              moduleId: head.moduleId,
              parentNeedId: head.executorParentNeedId,
              assignmentId: turnPlanningFingerprint(
                "cutover-support-assignment",
                {
                  rootPlanInstanceId: head.rootPlanInstanceId,
                  planInstanceId: head.executorPlanInstanceId,
                  parentNeedId: head.executorParentNeedId,
                  lineId: params.line.lineId,
                },
              ),
            });
          }
          return leaves;
        }, new Map<string, TurnPlan["phases"][number]["supportLeaves"][number]>())
        .values(),
    ];
    const phaseId = turnPlanningFingerprint("cutover-turn-phase", {
      lineId: params.line.lineId,
      phaseIndex,
      rootPlanInstanceId: first.rootPlanInstanceId,
      nextMilestoneId: first.nextMilestoneId,
    });
    const nextGroup = groups[phaseIndex + 1];
    const projectedBoundary =
      params.line.projectedFrame.pendingBoundary?.boundaryKind;
    const boundary =
      phaseIndex === groups.length - 1
        ? projectedBoundary === "projected_plan_discovery_required"
          ? "projection_not_supported"
          : projectedBoundary
        : undefined;
    return {
      phaseId,
      root: {
        planInstanceId: first.rootPlanInstanceId,
        moduleId: rootModuleId,
        milestoneId: first.nextMilestoneId,
        provenance:
          supportLeaves.length > 0
            ? ("admitted_support" as const)
            : ("resident" as const),
      },
      ...(rootInstance?.commitmentId
        ? { hardPlanCommitmentId: rootInstance.commitmentId }
        : {}),
      rootAssessmentFingerprint: rootAssessmentKey(first),
      entryFrameKey: phaseEntryKey(first),
      entryConditions: [] as PlanConditionRef[],
      completionCondition: {
        code: `turn_plan_milestone:${first.nextMilestoneId}`,
      },
      supportLeaves,
      nodes: group.heads.map((head, nodeIndex) => ({
        nodeId: turnPlanningFingerprint("cutover-turn-node", {
          lineId: params.line.lineId,
          phaseIndex,
          nodeIndex,
          candidateId: head.candidateId,
        }),
        invocation: structuredClone(head.invocation),
        ...(phaseIndex === 0 && nodeIndex === 0
          ? { executionBinding: structuredClone(head.currentBinding) }
          : {}),
        expectedStateDeltaCodes: expectedDeltaCodes(params.input, head),
        ...(boundary && nodeIndex === group.heads.length - 1
          ? { boundaryAfter: boundary }
          : {}),
      })),
      protectedValueClaimIds: params.line.valueClaims
        .filter(
          (claim) =>
            claim.ownerModuleId === rootModuleId ||
            supportLeaves.some((leaf) => leaf.moduleId === claim.ownerModuleId),
        )
        .map((claim) => claim.claimId),
      transition: nextGroup
        ? {
            kind: "next_bound_phase" as const,
            nextPhaseId: turnPlanningFingerprint("cutover-turn-phase", {
              lineId: params.line.lineId,
              phaseIndex: phaseIndex + 1,
              rootPlanInstanceId: nextGroup.heads[0]!.rootPlanInstanceId,
              nextMilestoneId: nextGroup.heads[0]!.nextMilestoneId,
            }),
            reasonCode: "selected_turn_line_phase_transition",
            resourceHandoffIds: [],
          }
        : boundary
          ? { kind: "observation_boundary" as const }
          : params.line.stopReason === "turn_capacity_exhausted"
            ? { kind: "turn_end" as const }
            : { kind: "projected_plan_discovery_required" as const },
    };
  });
  return {
    schemaVersion: TURN_PLANNING_CONTRACT_SCHEMA_VERSION,
    planId: params.line.lineId,
    side: params.input.side,
    turnKey: params.turnKey,
    stateIdentity: structuredClone(params.stateIdentity),
    planningRulesFingerprint: params.rulesContext.fingerprint,
    evaluationRegistryVersion: TURN_PLAN_EVALUATION_REGISTRY_VERSION,
    phases,
    cursor: { phaseIndex: 0, nodeIndex: 0 },
    priorityObligations: params.line.priorityCoverage.requiredObligationIds.map(
      (obligationId) => ({
        obligationId,
        priorityClass:
          params.planner.selectedHead?.priorityClass === "P1" ||
          params.planner.selectedHead?.priorityClass === "P2" ||
          params.planner.selectedHead?.priorityClass === "P3"
            ? params.planner.selectedHead.priorityClass
            : ("P3" as const),
        sourcePlanInstanceId: params.line.rootPlanInstanceId,
        activatedAtFrameKey: params.stateIdentity.sideSafePlanningFingerprint,
        deadline: "current_turn_end",
        satisfactionCondition: {
          code: `turn_plan_obligation:${obligationId}`,
        },
        deferrable:
          params.line.priorityCoverage.deferredObligationIds.includes(
            obligationId,
          ),
        witnessId: turnPlanningFingerprint("cutover-obligation-witness", {
          obligationId,
          lineId: params.line.lineId,
        }),
        guarantee: "bounded" as const,
      }),
    ),
    priorityCoverage: structuredClone(params.line.priorityCoverage),
    campaignValueClaims: structuredClone(
      params.line.valueClaims.filter(
        (claim) =>
          phases.some(
            (phase) =>
              phase.root.moduleId === claim.ownerModuleId ||
              phase.supportLeaves.some(
                (leaf) => leaf.moduleId === claim.ownerModuleId,
              ),
          ) &&
          params.portfolio.campaigns?.some(
            (campaign) =>
              campaign.campaignId === claim.campaignId &&
              campaign.status === "continuable",
          ),
      ),
    ),
  };
}

function nodeExpectations(
  plan: TurnPlan,
  input: AiDecisionInput,
  planner: TurnPlannerShadowResult,
  line: NonNullable<TurnPlannerShadowResult["selectedLine"]>,
): TurnPlanNodeExecutionExpectation[] {
  let stepIndex = 0;
  return plan.phases.flatMap((phase) =>
    phase.nodes.map((node) => {
      const step = line.steps[stepIndex++];
      const head = planner.heads.find(
        (candidate) => candidate.candidateId === step?.candidateId,
      );
      const legalAction = input.legalActions.find(
        (action) => action.actionId === head?.currentBinding.actionId,
      );
      if (!legalAction) {
        throw cutoverFailure(
          input,
          `TurnPlan node ${node.nodeId} has no current LegalAction contract for its expectation.`,
        );
      }
      return executionExpectationFromLegalAction({
        nodeId: node.nodeId,
        legalAction,
        refreshCorpProjection: input.profileId === "corp-maestro-v0.1-hard",
        expectedStateDeltaCodes: node.expectedStateDeltaCodes,
      });
    }),
  );
}

function expectedDeltaCodes(
  input: AiDecisionInput,
  head: TurnPlanningHeadCandidate,
): string[] {
  const action = input.legalActions.find(
    (entry) => entry.actionId === head.currentBinding.actionId,
  );
  if (!action) {
    throw cutoverFailure(
      input,
      "A TurnPlan node must have a current Engine action type.",
    );
  }
  return [engineActionOutcomeCode(action.type)];
}

function engineActionOutcomeCode(actionType: string): string {
  return `engine_action_applied:${actionType}`;
}

function continuationEvidence(
  commitment: TurnPlanCommitment,
  portfolio: ResidentPlanPortfolio,
) {
  return {
    hardPlanCommitments: commitment.hardPlanCommitmentIds.map(
      (commitmentId) => ({
        commitmentId,
        status: portfolio.instances.some(
          (instance) =>
            instance.commitmentId === commitmentId &&
            instance.viability === "ready",
        )
          ? ("valid" as const)
          : ("invalid" as const),
        evidenceCodes: ["resident_plan_commitment_revalidated"],
      }),
    ),
    campaignRequotes: commitment.campaignIds.map((campaignId) => {
      const campaign = portfolio.campaigns?.find(
        (entry) => entry.campaignId === campaignId,
      );
      return {
        campaignId,
        status:
          campaign?.status === "completed"
            ? ("completed" as const)
            : campaign?.status === "continuable"
              ? ("valid" as const)
              : ("invalid" as const),
        evidenceCodes: [
          campaign
            ? `resident_campaign_status:${campaign.status}`
            : "resident_campaign_missing",
        ],
      };
    }),
  };
}

function planInstanceIdForHead(
  head: TurnPlanningHeadCandidate,
  planner: TurnPlannerShadowResult,
): string {
  const exact = planner.headBindings.find(
    (binding) => binding.candidateId === head.candidateId,
  );
  if (!exact) {
    throw new Error("turn_planner_selected_plan_instance_missing");
  }
  return exact.planInstanceId;
}

function rootAssessmentKey(head: TurnPlanningHeadCandidate): string {
  return turnPlanningFingerprint("cutover-root-assessment", {
    rootPlanInstanceId: head.rootPlanInstanceId,
    moduleId: head.moduleId,
    milestoneId: head.nextMilestoneId,
  });
}

function phaseEntryKey(head: TurnPlanningHeadCandidate): string {
  return turnPlanningFingerprint("cutover-phase-entry", {
    rootPlanInstanceId: head.rootPlanInstanceId,
    moduleId: head.moduleId,
    milestoneId: head.nextMilestoneId,
  });
}

function cutoverDebug(
  source: AiTurnPlanningDebug,
  commitment: TurnPlanCommitment,
  lease: TurnPlanExecutionLease,
  head: TurnPlanningHeadCandidate,
  replanReason?: TurnPlanReplanReason,
  continuation?: TurnPlanContinuationDiagnostic,
): AiTurnPlanningDebug {
  const phase = commitment.phases[commitment.cursor.phaseIndex]!;
  const node = phase.nodes[commitment.cursor.nodeIndex]!;
  const sourceLine = commitment.sourcePlanId === source.selectedLine.lineId
    ? source.selectedLine
    : source.consideredLines?.find((line) => line.lineId === commitment.sourcePlanId);
  const scoreDevelopment = source.selectedLine.scoreDevelopment;
  const boundScoreDevelopment =
    commitment.sourcePlanId === source.selectedLine.lineId &&
    scoreDevelopment?.actionId === head.currentBinding.actionId &&
    scoreDevelopment.stateVersion === head.currentBinding.stateVersion
      ? scoreDevelopment
      : undefined;
  const selectedBoundary =
    source.shadowComparison?.shadowActionId === head.currentBinding.actionId
      ? source.boundary
      : node.boundaryAfter !== undefined &&
          source.boundary?.kind === node.boundaryAfter
        ? source.boundary
        : undefined;
  return {
    ...structuredClone(source),
    mode: "cutover",
    selectedLine: {
      lineId: commitment.sourcePlanId,
      stopReason:
        commitment.status === "awaiting_observation" ||
        commitment.phases.at(-1)?.transition.kind === "observation_boundary"
          ? "observation_boundary"
          : commitment.phases.at(-1)?.transition.kind === "turn_end"
            ? "projected_turn_end"
            : sourceLine?.stopReason ?? "projection_not_supported",
      projectedFrameKey: boundScoreDevelopment
        ? source.selectedLine.projectedFrameKey
        : commitment.lastValidatedStateIdentity.sideSafePlanningFingerprint,
      ...(boundScoreDevelopment
        ? { scoreDevelopment: boundScoreDevelopment }
        : {}),
      cursor: structuredClone(commitment.cursor),
      phases: commitment.phases.map((entry) => ({
        phaseId: entry.phaseId,
        rootPlanInstanceId: entry.root.planInstanceId,
        rootModuleId: entry.root.moduleId,
        rootProvenance: entry.root.provenance,
        entryFrameKey: entry.entryFrameKey,
        completionCode: entry.completionCondition.code,
        transitionKind: entry.transition.kind,
        supportBindings: entry.supportLeaves.map((leaf) => ({
          planInstanceId: leaf.planInstanceId,
          parentNeedId: leaf.parentNeedId,
          assignmentId: leaf.assignmentId,
        })),
        nodes: entry.nodes.map((entryNode) => ({
          nodeId: entryNode.nodeId,
          semanticActionType: entryNode.invocation.semanticActionType,
          ...(entryNode.boundaryAfter
            ? { boundaryAfter: entryNode.boundaryAfter }
            : {}),
        })),
      })),
    },
    commitment: {
      commitmentId: commitment.commitmentId,
      status: commitment.status,
      cursor: {
        ...structuredClone(commitment.cursor),
        phaseId: phase.phaseId,
        nodeId: node.nodeId,
      },
      phaseEntry: {
        phaseId: commitment.phaseEntry.phaseId,
        status: commitment.phaseEntry.status,
        reasonCode: commitment.phaseEntry.reasonCode,
      },
      rematerialization: {
        status: "executable",
        actionId: head.currentBinding.actionId,
        leaseId: lease.leaseId,
        reasonCode: "committed_turn_step_rematerialized",
      },
      observationClass: selectedBoundary
        ? "scheduled_information_boundary"
        : commitment.observationClass,
      ...(replanReason
        ? { replanReason }
        : selectedBoundary
          ? { replanReason: "scheduled_information_boundary" }
          : {}),
      ...(continuation ? { continuation: structuredClone(continuation) } : {}),
    },
    ...(selectedBoundary
      ? { boundary: structuredClone(selectedBoundary) }
      : {}),
    shadowComparison: {
      liveActionId: source.shadowComparison?.liveActionId ?? "unavailable",
      shadowActionId: head.currentBinding.actionId,
      shadowRootPlanInstanceId: head.rootPlanInstanceId,
      ...(source.shadowComparison?.boundedBaselineActionId
        ? {
            boundedBaselineActionId:
              source.shadowComparison.boundedBaselineActionId,
          }
        : {}),
      agreement:
        source.shadowComparison?.liveActionId === head.currentBinding.actionId,
      comparisonClass:
        source.shadowComparison?.liveActionId === head.currentBinding.actionId
          ? "agreement"
          : "different_current_head",
      twoStepChangedHead:
        source.shadowComparison?.boundedBaselineActionId !== undefined &&
        source.shadowComparison.boundedBaselineActionId !==
          head.currentBinding.actionId,
    },
    evidenceCodes: [
      ...source.evidenceCodes.filter(
        (code) =>
          code !== "corp_turn_planner_shadow_only" &&
          code !== "runner_turn_planner_shadow_only" &&
          code !== "shadow_result_never_controls_live_action",
      ),
      TURN_PLANNER_CUTOVER_VERSION,
      ...(head.side === "corp"
        ? [CORP_TURN_PLANNER_CUTOVER_VERSION]
        : ["runner-turn-planner-cutover-v1"]),
      `${head.side}_turn_planner_cutover_authority`,
      "legacy_single_action_selection_comparison_only",
      ...(replanReason ? [`turn_plan_replanned:${replanReason}`] : []),
    ],
  };
}

function requireCutoverCoverage(params: {
  input: AiDecisionInput;
  planner: Pick<TurnPlannerShadowResult, "coverage">;
}): void {
  const coverage = params.planner.coverage;
  if (
    (params.input.side !== "corp" && params.input.side !== "runner") ||
    coverage.status !== "pass" ||
    coverage.coveragePercent !== 100 ||
    coverage.missingActionCount !== 0 ||
    coverage.conflictingActionCount !== 0
  ) {
    throw cutoverFailure(
      params.input,
      `${params.input.side} TurnPlanner cutover requires 100% classified LegalActions; coverage=${coverage.status}/${coverage.coveragePercent}; issues=${coverage.issues
        .map(
          (issue) =>
            `${issue.code}:${issue.actionId ?? "global"}:${issue.moduleId ?? "none"}:${issue.detail}`,
        )
        .join("|")}.`,
    );
  }
}

function cutoverFailure(
  input: AiDecisionInput,
  removalCondition: string,
): PlanResolutionFailure {
  return new PlanResolutionFailure("missing_plan_module_coverage", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    unresolvedActionIds: input.legalActions.map((action) => action.actionId),
    owner: "plan_registry",
    removalCondition,
  });
}
