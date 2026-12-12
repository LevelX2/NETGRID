import type { CorpScoreDevelopmentQuote } from "./corp-score-development-quote";
import type { MatchEventId } from "./identifiers";

export const AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION =
  "ai-turn-planning-debug-v1" as const;

export type AiTurnPlanningDebug = {
  schemaVersion: typeof AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION;
  mode: "projection_contract" | "shadow" | "cutover";
  stateVersion: number;
  sideSafePlanningFingerprint: string;
  planningRulesFingerprint: string;
  turnKey: string;
  candidateAudit?: {
    schemaVersion: "ai-turn-planning-candidate-audit-v1";
    provenance: "persisted_at_decision";
  };
  heads: Array<{
    candidateId: string;
    moduleId: string;
    rootPlanInstanceId: string;
    executorPlanInstanceId?: string;
    actionId: string;
    semanticActionType: string;
    scoreWindow?: "same_turn_closeout" | "after_runner_response";
    ownsCurrentTurnScoreBudget?: true;
    currentObservationQuote?: true;
    invocationKey: string;
    witnessValid: boolean;
    selectedInLine?: boolean;
    rootEligible?: boolean;
    dependencyCandidateIds?: string[];
    assessment?: {
      requestedPriorityClass: string;
      effectivePriorityClass: string;
      readiness: string;
      intentFit: string;
      withinClassValue: number;
      stepValue: number;
      resourceGaps: Array<{
        needId: string;
        capability: string;
        minimum: number;
        available: number;
        deadline: string;
        requirement?: "optional";
      }>;
      blockers: Array<{
        code: string;
        owner: string;
        removable: boolean;
      }>;
      evidenceCodes: string[];
    };
  }>;
  selectedLine: {
    lineId: string;
    stopReason:
      | "projected_game_end"
      | "projected_turn_end"
      | "observation_boundary"
      | "projection_not_supported"
      | "projected_plan_discovery_required"
      | "bounded_search_horizon";
    projectedFrameKey: string;
    cursor: { phaseIndex: number; nodeIndex: number };
    scoreDevelopment?: Extract<CorpScoreDevelopmentQuote, { complete: true }>;
    phases: Array<{
      phaseId: string;
      rootPlanInstanceId: string;
      rootModuleId: string;
      rootProvenance: "resident" | "admitted_child" | "admitted_support";
      entryFrameKey: string;
      completionCode: string;
      transitionKind: string;
      supportBindings: Array<{
        planInstanceId: string;
        parentNeedId: string;
        assignmentId: string;
      }>;
      nodes: Array<{
        nodeId: string;
        semanticActionType: string;
        boundaryAfter?: string;
      }>;
    }>;
  };
  commitment?: {
    commitmentId: string;
    status:
      | "prospective"
      | "active"
      | "awaiting_observation"
      | "completed"
      | "replanned"
      | "invalidated";
    cursor: {
      phaseIndex: number;
      nodeIndex: number;
      phaseId: string;
      nodeId: string;
    };
    phaseEntry: {
      phaseId: string;
      status: "projection_only" | "validated" | "pending" | "invalid";
      reasonCode: string;
    };
    rematerialization: {
      status: "not_attempted" | "executable" | "replan_required";
      actionId?: string;
      leaseId?: string;
      reasonCode?: string;
    };
    observationClass?:
      | "expected_progress"
      | "expected_phase_transition"
      | "expected_no_material_change"
      | "plan_internal_continuation_boundary"
      | "scheduled_information_boundary"
      | "material_cost_or_target_drift"
      | "material_outcome_deviation"
      | "urgent_interrupt"
      | "phase_milestone_reached"
      | "runtime_restarted"
      | "commitment_invalidated";
    replanReason?:
      | "runtime_restarted"
      | "rules_context_changed"
      | "turn_changed"
      | "state_identity_stale"
      | "current_step_not_legal"
      | "current_step_ambiguous"
      | "material_cost_drift"
      | "material_target_drift"
      | "material_choice_drift"
      | "material_outcome_deviation"
      | "scheduled_information_boundary"
      | "route_completed"
      | "route_unavailable"
      | "urgent_interrupt"
      | "higher_priority_plan_available"
      | "phase_entry_invalid"
      | "hard_plan_commitment_invalid"
      | "campaign_requote_invalid"
      | "commitment_contract_invalid";
    continuation?: {
      status: "retained" | "preempted" | "released";
      previousCommitmentId: string;
      previousOwnerRootPlanInstanceId: string;
      intendedNextMilestoneId: string;
      boundaryKind:
        | "plan_internal_continuation"
        | "route_completed"
        | "route_unavailable"
        | "higher_priority_plan_available"
        | "urgent_interrupt";
      nextCommitmentId?: string;
      takeoverRootPlanInstanceId?: string;
      evidenceCodes: string[];
    };
  };
  boundary?: {
    kind: string;
    residualTurnValueBasis: string;
    optionalityUnit: string;
    optionalityMinimum: number;
    optionalityMaximum: number;
  };
  agendaComparison?: {
    opportunityKey: string;
    selectedFamily?:
      | "safekeeping"
      | "pure_rush"
      | "combined_rush"
      | "score_continuation"
      | "safe_setup"
      | "fund_setup";
    selectionReason: string;
    randomizationEligible: boolean;
    lines: Array<{
      lineId: string;
      family:
        | "safekeeping"
        | "pure_rush"
        | "combined_rush"
        | "score_continuation"
        | "safe_setup"
        | "fund_setup";
      actionCount: number;
      agendaProgress: number;
      defense: number;
      economy: number;
      risk: number;
      worstCaseFloor: number;
      expectedValue: number;
      windowRisk?: {
        knowledge: "known" | "unknown";
        stateVersion: number;
        horizon?: "next_runner_turn";
        maximumAccessiblePoints?: number;
        conditionalPointExposure?: number;
        terminalAccessPossible?: boolean;
        runnerClicks?: number;
        runnerCredits?: number;
        reservedScoreCredits?: number;
        jointRezCredits?: number;
        servers?: Array<{
          serverId: string;
          accessProbability: { numerator: number; denominator: number };
          conditionalExpectedPoints: number;
          maximumPoints: number;
        }>;
        uncertainties?: string[];
        reason?: string;
      };
    }>;
  };
  defenseComparison?: {
    selectedLineId?: string;
    lines: Array<{
      lineId: string;
      targetServerId: string;
      disposition:
        | "install_rez_ready"
        | "fund_then_install"
        | "stage_for_later_rez"
        | "bounded_bluff"
        | "draw_for_ice";
      actionCount: number;
      fundingGapBefore: number;
      fundingGapAfter: number;
      rezReadyAfterLine: boolean;
      bluffValue: number;
      defenseValue: number;
      economyValue: number;
      totalValue: number;
    }>;
    rejected: Array<{
      defenseId: string;
      actionId?: string;
      reasonCode: string;
    }>;
  };
  campaigns?: Array<{
    campaignId: string;
    kind: "agenda" | "defense" | "opening_rush";
    status:
      | "awaiting_opponent_outcome"
      | "continuable"
      | "blocked"
      | "completed"
      | "abandoned";
    rootPlanInstanceId: string;
    moduleId: "corp.score_agenda" | "corp.defend_servers";
    milestoneId: string;
    targetServerId?: string;
    targetCardInstanceId?: string;
    openingRushOpportunityKey?: string;
    requoteStatus:
      | "current"
      | "awaiting_next_own_turn"
      | "required_now"
      | "not_applicable";
    requoteReasonCode: string;
    reactionStatus: "idle" | "paused" | "resumable" | "expired" | "terminal";
    openReactionWindowKinds: Array<"rez" | "trace" | "prevention" | "ambush">;
    reactionDeadline: "none" | "current_run_end" | "next_own_turn";
    claimDisposition: "active" | "reserved" | "requote_required" | "released";
    reactionReasonCode: string;
    publicOutcomes: Array<{
      outcomeId: string;
      eventId: MatchEventId;
      eventType: string;
      stateVersionAfter: number;
      kind:
        | "run_declared"
        | "run_completed"
        | "rez_window_opened"
        | "rez_window_resolved"
        | "corp_rez"
        | "trace_started"
        | "trace_resolved"
        | "prevention_window_opened"
        | "prevention_window_resolved"
        | "ambush_triggered"
        | "ambush_resolved"
        | "access_resolved"
        | "card_trashed"
        | "remote_compromised";
      milestoneId: string;
      origin: "public_event" | "visible_state_derivation";
      targetServerId?: string;
      targetCardInstanceId?: string;
      evidenceCode: string;
    }>;
    evidenceCodes: string[];
  }>;
  shadowComparison?: {
    liveActionId: string;
    shadowActionId?: string;
    shadowRootPlanInstanceId?: string;
    boundedBaselineActionId?: string;
    agreement: boolean;
    comparisonClass:
      | "agreement"
      | "two_step_changes_head"
      | "different_current_head"
      | "no_shadow_line";
    twoStepChangedHead: boolean;
  };
  coverage?: {
    status: "pass" | "fail";
    coveragePercent: number;
    legalActionCount: number;
    productiveActionCount: number;
    explicitlyNonproductiveActionCount: number;
    assessmentUnknownActionCount: number;
    engineWindowActionCount: number;
    missingActionCount: number;
    conflictingActionCount: number;
    issueCodes: string[];
    missingActionIds: string[];
    conflictingActionIds: string[];
    progressRoots?: Array<{
      moduleId: "corp.score_agenda" | "corp.establish_scoring_remote";
      planInstanceId: string;
      blocked: boolean;
      blockerCode?: string;
      needId?: string;
      witnessKind?:
        | "self_head"
        | "support_head"
        | "waiting_condition"
        | "replan"
        | "retarget"
        | "abandon";
      providerInstanceId?: string;
      providerActionId?: string;
      waitingConditionCode?: string;
      deadline?: string;
      reasonCode?: string;
      needBefore?: number;
      needAfter?: number;
      parentProgress?: boolean;
    }>;
  };
  search?: {
    headCount: number;
    lineCount: number;
    expandedNodeCount: number;
    protectedPartitionCount: number;
    conservativeBaselineCount: number;
    maximumDepth: number;
    maximumExpandedNodes: number;
    maximumBranchesPerPartition: number;
    maximumParetoLinesPerPartition: number;
    selectedLineScalarValue: number;
    selectedLineStepCount: number;
  };
  consideredLines?: Array<{
    lineId: string;
    firstActionId: string;
    rootPlanInstanceId: string;
    stepCount: number;
    scalarValue: number;
    upperBoundValue?: number;
    partitionKey?: string;
    priorityClass?: string;
    stopReason:
      | "projected_game_end"
      | "projected_turn_end"
      | "observation_boundary"
      | "projection_not_supported"
      | "projected_plan_discovery_required"
      | "bounded_search_horizon";
    violatedObligationCount: number;
    steps: Array<{
      candidateId: string;
      semanticActionType: string;
      rootPlanInstanceId: string;
      nextMilestoneId: string;
      currentActionId?: string;
      actionId?: string;
    }>;
    projectedEndState?: {
      creditMinimum: number;
      creditMaximum: number;
      unrestrictedActionMinimum: number;
      unrestrictedActionMaximum: number;
      handMinimum: number;
      handMaximum: number;
      pendingBoundaryKind?: string;
    };
    evaluationValues: Record<string, number>;
    evidenceCodes: string[];
  }>;
  pruneEvents: Array<{
    candidateId: string;
    reasonCode: string;
    partitionKey?: string;
    prefixLineId?: string;
  }>;
  evidenceCodes: string[];
};
