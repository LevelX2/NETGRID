import { isRestrictedInstallWindowPass } from "../actions/restricted-install-window";
import type { AiDecisionInput } from "@netgrid/shared";

import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { PlanModuleId } from "./plan-kernel-types";
import type { PlanActionDisposition } from "./plan-scheduler";
import {
  assertTurnPlanningHeadCandidate,
  buildSemanticActionSetFingerprint,
  type PlanningActionSet,
  type PlanModuleHorizonCapability,
  type PlanningStateIdentity,
  type TurnPlanningHeadCandidate,
} from "./turn-planning-contracts";

export const CORP_TURN_PLANNING_COVERAGE_SCHEMA_VERSION =
  "corp-turn-planning-coverage-v1" as const;

export type CorpTurnPlanningModuleCoverage = {
  moduleId: PlanModuleId;
  horizonCapability: PlanModuleHorizonCapability;
  semanticActionPatterns: string[];
  ownerKind:
    | "agenda"
    | "remote"
    | "defense"
    | "economy"
    | "virus"
    | "punish"
    | "ambush"
    | "hand"
    | "turn_completion"
    | "maestro_action";
};

export type TurnPlanningCoverageConfiguration = {
  side: "corp" | "runner";
  modules: readonly Pick<
    CorpTurnPlanningModuleCoverage,
    "moduleId" | "horizonCapability" | "semanticActionPatterns"
  >[];
  engineWindowSemanticPatterns: readonly string[];
  completeTurnModuleId: PlanModuleId;
};

const corpPlanOwners: readonly CorpTurnPlanningModuleCoverage[] =
  [
    {
      moduleId: "corp.score_agenda",
      horizonCapability: "campaign_capable",
      ownerKind: "agenda",
      semanticActionPatterns: [
        "install.card",
        "score.advance_card",
        "score.agenda",
        "score_conversion.*",
        "choice.resolve",
        "card_ability.*",
        "corp_window.rez",
        "play.corp_operation",
        "economy.gain_credit",
        "turn_flow.stop_restricted_action_sequence",
      ],
    },
    {
      moduleId: "corp.establish_scoring_remote",
      horizonCapability: "campaign_capable",
      ownerKind: "remote",
      semanticActionPatterns: ["install.card", "card_ability.*"],
    },
    {
      moduleId: "corp.defend_servers",
      horizonCapability: "context_dependent",
      ownerKind: "defense",
      semanticActionPatterns: [
        "score.advance_card",
        "card_state.repair",
        "corp.restore_root",
        "install.card",
        "corp_window.rez",
        "corp_window.decline_rez",
        "corp.defense.paid_fort_ice_strength",
        "draw.card",
        "card_ability.*",
        "play.corp_operation",
        "economy.gain_credit",
        "choice.resolve",
        "run.continue",
        "run.end_by_corp",
        "turn_flow.stop_restricted_action_sequence",
      ],
    },
    {
      moduleId: "corp.economy",
      horizonCapability: "context_dependent",
      ownerKind: "economy",
      semanticActionPatterns: [
        "card_state.repair",
        "economy.*",
        "draw.card",
        "install.card",
        "play.corp_operation",
        "corp_window.rez",
        "choice.resolve",
        "card_ability.*",
        "score.advance_card",
        "score_conversion.gain_action_capacity",
        "turn_flow.stop_restricted_action_sequence",
      ],
    },
    {
      moduleId: "corp.respond_to_virus_pressure",
      horizonCapability: "context_dependent",
      ownerKind: "virus",
      semanticActionPatterns: [
        "counter.purge_virus",
        "counter.purge_runner_virus",
        "play.corp_operation",
      ],
    },
    {
      moduleId: "corp.punish_campaign",
      horizonCapability: "campaign_capable",
      ownerKind: "punish",
      semanticActionPatterns: [
        "trace.*",
        "corp.trace",
        "tag.*",
        "corp_tag_punish.*",
        "damage.*",
        "trash.resources",
        // An exact public asset advance can fund an opponent-facing turn-start debit.
        "score.advance_card",
        "install.card",
        "corp_window.rez",
        "play.corp_operation",
        "card_ability.*",
        "choice.resolve",
      ],
    },
    {
      moduleId: "corp.execute_punish_sequence",
      horizonCapability: "context_dependent",
      ownerKind: "punish",
      semanticActionPatterns: [
        "trace.*",
        "corp.trace",
        "tag.*",
        "corp_tag_punish.*",
        "damage.*",
        "trash.resources",
        "install.card",
        "corp_window.rez",
        "play.corp_operation",
        "economy.gain_credit",
        "card_ability.*",
        "choice.resolve",
      ],
    },
    {
      moduleId: "corp.ambush_and_bluff",
      horizonCapability: "campaign_capable",
      ownerKind: "ambush",
      semanticActionPatterns: [
        "corp_board.return_installed_card_to_hq",
        "card_state.enter_maintenance",
        "card_state.decline_maintenance",
        "install.card",
        "score.advance_card",
        "corp_window.rez",
        "card_ability.*",
        "choice.resolve",
        "damage.*",
      ],
    },
    {
      moduleId: "corp.hand_and_agenda_management",
      horizonCapability: "context_dependent",
      ownerKind: "hand",
      semanticActionPatterns: [
        "corp_board.return_installed_card_to_hq",
        "corp_window.rez",
        "card_state.repair",
        "draw.*",
        "choice.resolve",
        "special_zone.*",
        "discard.*",
        "trash.resources",
        "install.card",
        "play.corp_operation",
        "economy.gain_credit",
        "card_ability.*",
        "score.advance_card",
        "score_conversion.*",
        "turn_flow.stop_restricted_action_sequence",
      ],
    },
    {
      moduleId: "corp.complete_turn",
      horizonCapability: "current_turn_only",
      ownerKind: "turn_completion",
      semanticActionPatterns: [
        "turn_flow.end_turn",
        "turn_flow.pass_restricted_install_window",
        "turn_flow.stop_restricted_action_sequence",
      ],
    },
  ] as const;

export const CORP_TURN_PLANNING_MODULE_COVERAGE: readonly CorpTurnPlanningModuleCoverage[] =
  [
    ...corpPlanOwners,
    {
      moduleId: "corp.maestro_action",
      horizonCapability: "current_turn_only",
      ownerKind: "maestro_action",
      semanticActionPatterns: [
        ...new Set(
          corpPlanOwners.flatMap((owner) =>
            owner.ownerKind === "turn_completion"
              ? []
              : owner.semanticActionPatterns,
          ),
        ),
      ],
    },
  ];

export const CORP_ENGINE_WINDOW_SEMANTIC_PATTERNS = [
  "choice.resolve",
  "draw.mandatory",
  "run.continue",
  "corp_window.decline_rez",
  "turn_flow.forgo_action",
] as const;

export type CorpTurnPlanningCoverageClassification =
  | "productive_head"
  | "explicitly_nonproductive"
  | "assessment_unknown"
  | "engine_window"
  | "missing"
  | "conflicting";

export type CorpTurnPlanningActionCoverage = {
  actionId: string;
  actionType: string;
  semanticActionType: string;
  classification: CorpTurnPlanningCoverageClassification;
  ownerModuleId?: PlanModuleId;
  horizonCapability?: PlanModuleHorizonCapability;
  instanceHorizon?: "current_turn" | "multi_turn";
  campaignQuoteStatus?: "not_required" | "present" | "missing";
  evidenceCodes: string[];
};

export type CorpTurnPlanningCoverageIssueCode =
  | "input_side_not_corp"
  | "legal_action_candidate_coverage_mismatch"
  | "duplicate_legal_action"
  | "stale_legal_action"
  | "duplicate_candidate_action"
  | "stale_candidate"
  | "unknown_engine_window_action"
  | "engine_window_semantic_mismatch"
  | "invalid_productive_head"
  | "current_head_legal_binding_mismatch"
  | "route_defining_binding_incomplete"
  | "unregistered_module_owner"
  | "module_horizon_mismatch"
  | "module_semantic_family_mismatch"
  | "multi_turn_campaign_quote_missing"
  | "duplicate_disposition"
  | "invalid_disposition_owner"
  | "conflicting_action_ownership"
  | "productive_action_without_owner"
  | "blocked_root_without_progress_witness"
  | "required_need_without_provider"
  | "provider_without_executable_head"
  | "campaign_continue_without_line_or_wait"
  | "p6_liquidity_masking_blocked_foreground"
  | "parent_progress_claim_without_need_reduction";

export type PlanProgressWitness =
  | Readonly<{
      kind: "self_head";
      planInstanceId: string;
      actionId: string;
    }>
  | Readonly<{
      kind: "support_head";
      parentInstanceId: string;
      needId: string;
      providerInstanceId: string;
      actionId: string;
      needBefore?: number;
      needAfter?: number;
      parentProgressClaimed?: boolean;
    }>
  | Readonly<{
      kind: "waiting_condition";
      conditionCode:
        | "opponent_outcome"
        | "new_private_knowledge_after_draw"
        | "next_own_turn_after_progress"
        | "engine_window";
      deadline: string;
      externalTrigger: string;
    }>
  | Readonly<{
      kind: "replan" | "retarget" | "abandon";
      reasonCode: string;
    }>;

export type CorpPlanProgressRoot = Readonly<{
  moduleId: "corp.score_agenda" | "corp.establish_scoring_remote";
  planInstanceId: string;
  blocked: boolean;
  blockerCode?: string;
  requiredNeedId?: string;
  campaignDisposition?:
    | "continue"
    | "await_opponent_outcome"
    | "blocked_replan"
    | "retarget"
    | "abandon";
  witness?: PlanProgressWitness;
}>;

export type CorpTurnPlanningCoverageReport = {
  schemaVersion: typeof CORP_TURN_PLANNING_COVERAGE_SCHEMA_VERSION;
  stateVersion: number;
  legalActionCount: number;
  candidateCount: number;
  classifiedActionCount: number;
  productiveActionCount: number;
  explicitlyNonproductiveActionCount: number;
  assessmentUnknownActionCount: number;
  engineWindowActionCount: number;
  missingActionCount: number;
  conflictingActionCount: number;
  coveragePercent: number;
  status: "pass" | "fail";
  actions: CorpTurnPlanningActionCoverage[];
  progressRoots: CorpPlanProgressRoot[];
  modules: Array<{
    moduleId: PlanModuleId;
    horizonCapability: PlanModuleHorizonCapability;
    productiveActionCount: number;
    explicitlyNonproductiveActionCount: number;
    assessmentUnknownActionCount: number;
  }>;
  issues: Array<{
    code: CorpTurnPlanningCoverageIssueCode;
    actionId?: string;
    moduleId?: PlanModuleId;
    detail: string;
  }>;
};

export class CorpTurnPlanningCoverageError extends Error {
  constructor(readonly report: CorpTurnPlanningCoverageReport) {
    super(
      `corp_turn_planning_coverage_failed:${report.issues
        .map((issue) => issue.code)
        .sort()
        .join(",")}`,
    );
    this.name = "CorpTurnPlanningCoverageError";
  }
}

export function buildCorpTurnPlanningCoverageReport(params: {
  input: Pick<AiDecisionInput, "side" | "playerView" | "legalActions">;
  stateIdentity: PlanningStateIdentity;
  candidates: readonly ActionSemanticCandidate[];
  heads: readonly TurnPlanningHeadCandidate[];
  dispositions: readonly PlanActionDisposition[];
  engineWindowActionIds: readonly string[];
  actionSet?: PlanningActionSet;
  progressRoots?: readonly CorpPlanProgressRoot[];
  configuration?: TurnPlanningCoverageConfiguration;
}): CorpTurnPlanningCoverageReport {
  const configuration: TurnPlanningCoverageConfiguration =
    params.configuration ?? {
      side: "corp",
      modules: CORP_TURN_PLANNING_MODULE_COVERAGE,
      engineWindowSemanticPatterns: CORP_ENGINE_WINDOW_SEMANTIC_PATTERNS,
      completeTurnModuleId: "corp.complete_turn",
    };
  const issues: CorpTurnPlanningCoverageReport["issues"] = [];
  const stateVersion = params.input.playerView.stateVersion;
  if (params.input.side !== configuration.side) {
    issues.push({
      code: "input_side_not_corp",
      detail: `expected=${configuration.side} actual=${params.input.side}`,
    });
  }
  const legalActionIds = sortedUnique(
    params.input.legalActions.map((action) => action.actionId),
  );
  if (legalActionIds.length !== params.input.legalActions.length) {
    issues.push({
      code: "duplicate_legal_action",
      detail: "The current Engine offer must contain unique action IDs.",
    });
  }
  const engineWindowActionIds = new Set(params.engineWindowActionIds);
  for (const action of params.input.legalActions) {
    const { actionId, side, timingPoint, expiresAtStateVersion } = action;
    if (
      side !== configuration.side ||
      expiresAtStateVersion !== stateVersion ||
      (engineWindowActionIds.has(actionId) &&
        !actionMatchesCurrentDecision(params.input, action))
    ) {
      issues.push({
        code: "stale_legal_action",
        actionId,
        detail: `actor=${side} window=${timingPoint} stateVersion=${expiresAtStateVersion}`,
      });
    }
  }
  const candidateActionIds = params.candidates.map(
    (candidate) => candidate.actionId,
  );
  if (new Set(candidateActionIds).size !== candidateActionIds.length) {
    issues.push({
      code: "duplicate_candidate_action",
      detail: "Each LegalAction must have exactly one semantic candidate.",
    });
  }
  if (!sameStringSet(legalActionIds, candidateActionIds)) {
    issues.push({
      code: "legal_action_candidate_coverage_mismatch",
      detail: `legal=${legalActionIds.join(",")} candidates=${sortedUnique(candidateActionIds).join(",")}`,
    });
  }
  for (const candidate of params.candidates) {
    if (
      candidate.actorSide !== configuration.side ||
      candidate.stateVersion !== stateVersion
    ) {
      issues.push({
        code: "stale_candidate",
        actionId: candidate.actionId,
        detail: `actor=${candidate.actorSide} stateVersion=${candidate.stateVersion ?? "missing"}`,
      });
    }
  }

  for (const actionId of engineWindowActionIds) {
    const candidate = params.candidates.find(
      (entry) => entry.actionId === actionId,
    );
    if (!candidate) {
      issues.push({
        code: "unknown_engine_window_action",
        actionId,
        detail: "Engine-window coverage must reference a current candidate.",
      });
    } else if (
      !semanticMatchesAny(
        candidate.semanticActionType,
        configuration.engineWindowSemanticPatterns,
      )
    ) {
      issues.push({
        code: "engine_window_semantic_mismatch",
        actionId,
        detail: candidate.semanticActionType,
      });
    }
  }

  const validHeadsByActionId = new Map<string, TurnPlanningHeadCandidate[]>();
  const semanticActionSetFingerprint = buildSemanticActionSetFingerprint(
    params.input.legalActions,
    params.actionSet,
  );
  for (const head of params.heads) {
    const candidate = params.candidates.find(
      (entry) => entry.actionId === head.currentBinding.actionId,
    );
    const legalAction = params.input.legalActions.find(
      (entry) => entry.actionId === head.currentBinding.actionId,
    );
    let valid = true;
    try {
      assertTurnPlanningHeadCandidate(head, params.stateIdentity);
    } catch (error) {
      valid = false;
      issues.push({
        code: "invalid_productive_head",
        actionId: head.currentBinding.actionId,
        moduleId: head.moduleId,
        detail: error instanceof Error ? error.message : "unknown_error",
      });
    }
    if (
      !legalAction ||
      legalAction.side !== configuration.side ||
      legalAction.expiresAtStateVersion !== stateVersion ||
      head.currentBinding.semanticActionSetFingerprint !==
        semanticActionSetFingerprint ||
      head.executableWitness.semanticActionSetFingerprint !==
        semanticActionSetFingerprint
    ) {
      valid = false;
      issues.push({
        code: "current_head_legal_binding_mismatch",
        actionId: head.currentBinding.actionId,
        moduleId: head.moduleId,
        detail: `Head must bind the current ${configuration.side} LegalAction and exact semantic action set (legalSide=${legalAction?.side ?? "missing"} legalExpiry=${legalAction?.expiresAtStateVersion ?? "missing"} state=${stateVersion} bindingSet=${head.currentBinding.semanticActionSetFingerprint} witnessSet=${head.executableWitness.semanticActionSetFingerprint} expectedSet=${semanticActionSetFingerprint}).`,
      });
    }
    if (legalAction) {
      const boundTargetSlotIds = new Set(
        head.invocation.boundTargets.map((slot) => slot.slotId),
      );
      const boundChoiceIds = new Set(
        head.invocation.boundChoices.map((choice) => choice.choiceId),
      );
      const missingTargetIds = legalAction.targetRequirements
        .map((requirement) => requirement.id)
        .filter((id) => !boundTargetSlotIds.has(id));
      const missingChoiceIds = (legalAction.choiceRequirements ?? [])
        .map((requirement) => requirement.choiceId)
        .filter((id) => !boundChoiceIds.has(id));
      if (missingTargetIds.length > 0 || missingChoiceIds.length > 0) {
        valid = false;
        issues.push({
          code: "route_defining_binding_incomplete",
          actionId: head.currentBinding.actionId,
          moduleId: head.moduleId,
          detail: `targets=${missingTargetIds.sort().join(",") || "none"} choices=${missingChoiceIds.sort().join(",") || "none"}`,
        });
      }
    }
    const moduleCoverage = moduleCoverageFor(
      head.moduleId,
      configuration.modules,
    );
    if (!moduleCoverage) {
      valid = false;
      issues.push({
        code: "unregistered_module_owner",
        actionId: head.currentBinding.actionId,
        moduleId: head.moduleId,
        detail: "Productive head owner has no Corp planning contract.",
      });
    } else {
      if (head.horizonCapability !== moduleCoverage.horizonCapability) {
        valid = false;
        issues.push({
          code: "module_horizon_mismatch",
          actionId: head.currentBinding.actionId,
          moduleId: head.moduleId,
          detail: `expected=${moduleCoverage.horizonCapability} actual=${head.horizonCapability}`,
        });
      }
      if (
        !semanticMatchesAny(
          head.invocation.semanticActionType,
          moduleCoverage.semanticActionPatterns,
        )
      ) {
        valid = false;
        issues.push({
          code: "module_semantic_family_mismatch",
          actionId: head.currentBinding.actionId,
          moduleId: head.moduleId,
          detail: head.invocation.semanticActionType,
        });
      }
      if (
        candidate &&
        head.invocation.semanticActionType !== candidate.semanticActionType
      ) {
        valid = false;
        issues.push({
          code: "invalid_productive_head",
          actionId: head.currentBinding.actionId,
          moduleId: head.moduleId,
          detail: `head_semantic=${head.invocation.semanticActionType} candidate_semantic=${candidate.semanticActionType}`,
        });
      }
      if (
        candidate &&
        !semanticMatchesAny(
          candidate.semanticActionType,
          moduleCoverage.semanticActionPatterns,
        )
      ) {
        valid = false;
        issues.push({
          code: "module_semantic_family_mismatch",
          actionId: head.currentBinding.actionId,
          moduleId: head.moduleId,
          detail: candidate.semanticActionType,
        });
      }
    }
    if (
      head.instanceHorizon === "multi_turn" &&
      head.campaignQuote === undefined
    ) {
      valid = false;
      issues.push({
        code: "multi_turn_campaign_quote_missing",
        actionId: head.currentBinding.actionId,
        moduleId: head.moduleId,
        detail: "Every concrete multi-turn head must carry a current quote.",
      });
    }
    if (!candidate) {
      valid = false;
      issues.push({
        code: "invalid_productive_head",
        actionId: head.currentBinding.actionId,
        moduleId: head.moduleId,
        detail: "Productive head does not bind a current candidate.",
      });
    }
    if (!valid) continue;
    const current =
      validHeadsByActionId.get(head.currentBinding.actionId) ?? [];
    current.push(head);
    validHeadsByActionId.set(head.currentBinding.actionId, current);
  }

  const progressRoots = [...(params.progressRoots ?? [])].sort(
    (left, right) =>
      left.planInstanceId.localeCompare(right.planInstanceId) ||
      left.moduleId.localeCompare(right.moduleId),
  );
  validateProgressRoots({
    roots: progressRoots,
    validHeadsByActionId,
    issues,
  });

  const dispositionsByActionId = new Map<string, PlanActionDisposition>();
  for (const disposition of params.dispositions) {
    if (dispositionsByActionId.has(disposition.actionId)) {
      issues.push({
        code: "duplicate_disposition",
        actionId: disposition.actionId,
        moduleId: disposition.ownerModuleId,
        detail: "An action may have only one disposition owner.",
      });
      continue;
    }
    dispositionsByActionId.set(disposition.actionId, disposition);
    const candidate = params.candidates.find(
      (entry) => entry.actionId === disposition.actionId,
    );
    const moduleCoverage = moduleCoverageFor(
      disposition.ownerModuleId,
      configuration.modules,
    );
    if (
      !candidate ||
      !moduleCoverage ||
      !semanticMatchesAny(
        candidate.semanticActionType,
        moduleCoverage.semanticActionPatterns,
      ) ||
      disposition.evidenceCode.trim().length === 0
    ) {
      issues.push({
        code: "invalid_disposition_owner",
        actionId: disposition.actionId,
        moduleId: disposition.ownerModuleId,
        detail:
          candidate?.semanticActionType ??
          "Disposition does not reference a current candidate.",
      });
    }
  }

  const actions = [...params.candidates]
    .sort((left, right) => left.actionId.localeCompare(right.actionId))
    .map((candidate): CorpTurnPlanningActionCoverage => {
      const heads = [
        ...(validHeadsByActionId.get(candidate.actionId) ?? []),
      ].sort((left, right) =>
        left.candidateId.localeCompare(right.candidateId),
      );
      const headOwners = sortedUnique(heads.map((head) => head.moduleId));
      const disposition = dispositionsByActionId.get(candidate.actionId);
      const engineOwned = engineWindowActionIds.has(candidate.actionId);
      const ownershipKinds =
        Number(engineOwned) +
        Number(heads.length > 0) +
        Number(Boolean(disposition));
      if (ownershipKinds > 1 || headOwners.length > 1) {
        issues.push({
          code: "conflicting_action_ownership",
          actionId: candidate.actionId,
          detail: `engine=${engineOwned} heads=${headOwners.join(",")} disposition=${disposition?.ownerModuleId ?? "none"}`,
        });
        return {
          actionId: candidate.actionId,
          actionType: candidate.actionType,
          semanticActionType: candidate.semanticActionType,
          classification: "conflicting",
          evidenceCodes: ["multiple_coverage_authorities"],
        };
      }
      if (engineOwned) {
        return {
          actionId: candidate.actionId,
          actionType: candidate.actionType,
          semanticActionType: candidate.semanticActionType,
          classification: "engine_window",
          instanceHorizon: "current_turn",
          campaignQuoteStatus: "not_required",
          evidenceCodes: ["engine_window_current_legal_action"],
        };
      }
      const head = heads[0];
      if (head) {
        return {
          actionId: candidate.actionId,
          actionType: candidate.actionType,
          semanticActionType: candidate.semanticActionType,
          classification: "productive_head",
          ownerModuleId: head.moduleId,
          horizonCapability: head.horizonCapability,
          instanceHorizon: head.instanceHorizon,
          campaignQuoteStatus:
            head.instanceHorizon === "multi_turn"
              ? head.campaignQuote
                ? "present"
                : "missing"
              : "not_required",
          evidenceCodes: sortedUnique([
            ...head.evidenceCodes,
            "current_productive_planning_head",
          ]),
        };
      }
      if (disposition) {
        const moduleCoverage = moduleCoverageFor(
          disposition.ownerModuleId,
          configuration.modules,
        );
        return {
          actionId: candidate.actionId,
          actionType: candidate.actionType,
          semanticActionType: candidate.semanticActionType,
          classification: disposition.disposition,
          ownerModuleId: disposition.ownerModuleId,
          ...(moduleCoverage
            ? { horizonCapability: moduleCoverage.horizonCapability }
            : {}),
          campaignQuoteStatus: "not_required",
          evidenceCodes: [disposition.evidenceCode],
        };
      }
      // Passing now is not productive while a validated domain head can
      // still use the current priority. This classifies the alternative;
      // only the registered completion owner can materialize optional pass.
      const currentPass =
        candidate.semanticActionType === "turn_flow.pass_restricted_install_window"
          ? params.input.legalActions.find((a) => a.actionId === candidate.actionId)
          : undefined;
      if (
        currentPass &&
        isRestrictedInstallWindowPass(currentPass) &&
        actionMatchesCurrentDecision(params.input, currentPass) &&
        !params.input.playerView.pendingChoice &&
        !params.input.playerView.run &&
        [...validHeadsByActionId.entries()].some(
          ([id, heads]) => id !== candidate.actionId && heads.length > 0,
        )
      ) {
        return {
          actionId: candidate.actionId,
          actionType: candidate.actionType,
          semanticActionType: candidate.semanticActionType,
          classification: "explicitly_nonproductive",
          ownerModuleId: configuration.completeTurnModuleId,
          horizonCapability: "current_turn_only",
          campaignQuoteStatus: "not_required",
          evidenceCodes: [
            "restricted_install_window_pass_deferred_productive_owner_route",
          ],
        };
      }
      if (
        candidate.actionType === "end_turn" &&
        candidate.semanticActionType === "turn_flow.end_turn" &&
        candidate.sourceKind === "game_rule" &&
        (params.input.playerView.own.clicks > 0 ||
          [...validHeadsByActionId.entries()].some(
            ([actionId, currentHeads]) =>
              actionId !== candidate.actionId && currentHeads.length > 0,
          ))
      ) {
        const usableCapacity = params.input.playerView.own.clicks > 0;
        return {
          actionId: candidate.actionId,
          actionType: candidate.actionType,
          semanticActionType: candidate.semanticActionType,
          classification: "explicitly_nonproductive",
          ownerModuleId: configuration.completeTurnModuleId,
          horizonCapability: "current_turn_only",
          campaignQuoteStatus: "not_required",
          evidenceCodes: [
            usableCapacity
              ? "turn_completion_deferred_usable_capacity"
              : "turn_completion_deferred_productive_route",
          ],
        };
      }
      issues.push({
        code: "productive_action_without_owner",
        actionId: candidate.actionId,
        detail: candidate.semanticActionType,
      });
      return {
        actionId: candidate.actionId,
        actionType: candidate.actionType,
        semanticActionType: candidate.semanticActionType,
        classification: "missing",
        evidenceCodes: ["no_head_disposition_or_engine_window_owner"],
      };
    });

  const modules = configuration.modules.map((module) => ({
    moduleId: module.moduleId,
    horizonCapability: module.horizonCapability,
    productiveActionCount: actions.filter(
      (action) =>
        action.ownerModuleId === module.moduleId &&
        action.classification === "productive_head",
    ).length,
    explicitlyNonproductiveActionCount: actions.filter(
      (action) =>
        action.ownerModuleId === module.moduleId &&
        action.classification === "explicitly_nonproductive",
    ).length,
    assessmentUnknownActionCount: actions.filter(
      (action) =>
        action.ownerModuleId === module.moduleId &&
        action.classification === "assessment_unknown",
    ).length,
  }));
  const classifiedActionCount = actions.filter(
    (action) =>
      action.classification !== "missing" &&
      action.classification !== "conflicting",
  ).length;
  const missingActionCount = actions.filter(
    (action) => action.classification === "missing",
  ).length;
  const conflictingActionCount = actions.filter(
    (action) => action.classification === "conflicting",
  ).length;
  const coveragePercent =
    actions.length === 0
      ? 100
      : Number(((classifiedActionCount / actions.length) * 100).toFixed(2));
  const report: CorpTurnPlanningCoverageReport = {
    schemaVersion: CORP_TURN_PLANNING_COVERAGE_SCHEMA_VERSION,
    stateVersion,
    legalActionCount: params.input.legalActions.length,
    candidateCount: params.candidates.length,
    classifiedActionCount,
    productiveActionCount: actions.filter(
      (action) => action.classification === "productive_head",
    ).length,
    explicitlyNonproductiveActionCount: actions.filter(
      (action) => action.classification === "explicitly_nonproductive",
    ).length,
    assessmentUnknownActionCount: actions.filter(
      (action) => action.classification === "assessment_unknown",
    ).length,
    engineWindowActionCount: actions.filter(
      (action) => action.classification === "engine_window",
    ).length,
    missingActionCount,
    conflictingActionCount,
    coveragePercent,
    status:
      issues.length === 0 &&
      missingActionCount === 0 &&
      conflictingActionCount === 0
        ? "pass"
        : "fail",
    actions,
    progressRoots,
    modules,
    issues: [...issues].sort(compareIssues),
  };
  return report;
}

function validateProgressRoots(params: {
  roots: readonly CorpPlanProgressRoot[];
  validHeadsByActionId: ReadonlyMap<
    string,
    readonly TurnPlanningHeadCandidate[]
  >;
  issues: CorpTurnPlanningCoverageReport["issues"];
}): void {
  const validHeads = [...params.validHeadsByActionId.values()].flat();
  const p6EconomyHead = validHeads.find(
    (head) => head.moduleId === "corp.economy" && head.priorityClass === "P6",
  );
  for (const root of params.roots) {
    const witness = root.witness;
    if (root.blocked && !witness) {
      params.issues.push({
        code: "blocked_root_without_progress_witness",
        moduleId: root.moduleId,
        detail: `${root.planInstanceId}:${root.blockerCode ?? "unspecified_blocker"}`,
      });
      if (p6EconomyHead) {
        params.issues.push({
          code: "p6_liquidity_masking_blocked_foreground",
          actionId: p6EconomyHead.currentBinding.actionId,
          moduleId: root.moduleId,
          detail: `${root.planInstanceId}:${root.requiredNeedId ?? "no_bound_need"}`,
        });
      }
    }
    if (
      root.campaignDisposition === "continue" &&
      witness?.kind !== "self_head" &&
      witness?.kind !== "support_head" &&
      witness?.kind !== "waiting_condition"
    ) {
      params.issues.push({
        code: "campaign_continue_without_line_or_wait",
        moduleId: root.moduleId,
        detail: root.planInstanceId,
      });
    }
    if (
      root.requiredNeedId &&
      (!witness ||
        (witness.kind !== "support_head" &&
          witness.kind !== "waiting_condition" &&
          witness.kind !== "replan" &&
          witness.kind !== "retarget" &&
          witness.kind !== "abandon"))
    ) {
      params.issues.push({
        code: "required_need_without_provider",
        moduleId: root.moduleId,
        detail: `${root.planInstanceId}:${root.requiredNeedId}`,
      });
    }
    if (witness?.kind === "self_head") {
      const selfHead = validHeads.find(
        (head) =>
          head.currentBinding.actionId === witness.actionId &&
          (head.executorPlanInstanceId === witness.planInstanceId ||
            head.rootPlanInstanceId === witness.planInstanceId),
      );
      if (witness.planInstanceId !== root.planInstanceId || !selfHead) {
        params.issues.push({
          code: "provider_without_executable_head",
          actionId: witness.actionId,
          moduleId: root.moduleId,
          detail: `${root.planInstanceId}:self_head_missing`,
        });
      }
    }
    if (witness?.kind === "support_head") {
      const providerHead = validHeads.find(
        (head) =>
          head.currentBinding.actionId === witness.actionId &&
          head.executorPlanInstanceId === witness.providerInstanceId &&
          head.executorParentPlanInstanceId === witness.parentInstanceId &&
          head.executorParentNeedId === witness.needId,
      );
      if (
        witness.parentInstanceId !== root.planInstanceId ||
        witness.needId !== root.requiredNeedId ||
        !providerHead
      ) {
        params.issues.push({
          code: "provider_without_executable_head",
          actionId: witness.actionId,
          moduleId: root.moduleId,
          detail: `${root.planInstanceId}:${witness.needId}:${witness.providerInstanceId}`,
        });
      }
      if (
        witness.parentProgressClaimed === true &&
        (witness.needBefore === undefined ||
          witness.needAfter === undefined ||
          witness.needAfter >= witness.needBefore)
      ) {
        params.issues.push({
          code: "parent_progress_claim_without_need_reduction",
          actionId: witness.actionId,
          moduleId: root.moduleId,
          detail: `${witness.needId}:before=${witness.needBefore ?? "missing"}:after=${witness.needAfter ?? "missing"}`,
        });
      }
    }
  }
}

export function assertCompleteCorpTurnPlanningCoverage(
  report: CorpTurnPlanningCoverageReport,
): void {
  if (
    report.schemaVersion !== CORP_TURN_PLANNING_COVERAGE_SCHEMA_VERSION ||
    report.status !== "pass" ||
    report.coveragePercent !== 100 ||
    report.missingActionCount !== 0 ||
    report.conflictingActionCount !== 0 ||
    report.issues.length !== 0
  ) {
    throw new CorpTurnPlanningCoverageError(report);
  }
}

export function assertCorpTurnPlanningModuleRegistry(
  registeredModuleIds: readonly PlanModuleId[],
): void {
  const declaredIds = CORP_TURN_PLANNING_MODULE_COVERAGE.map(
    (entry) => entry.moduleId,
  );
  const issues: string[] = [];
  if (
    new Set(registeredModuleIds).size !== registeredModuleIds.length ||
    !sameStringSet(registeredModuleIds, declaredIds)
  ) {
    issues.push(
      `module_set_mismatch:registered=${sortedUnique(registeredModuleIds).join(",")}:declared=${sortedUnique(declaredIds).join(",")}`,
    );
  }
  if (
    CORP_TURN_PLANNING_MODULE_COVERAGE.some(
      (entry) =>
        entry.semanticActionPatterns.length === 0 ||
        entry.semanticActionPatterns.includes("*") ||
        entry.semanticActionPatterns.some((pattern) => pattern.trim() === ""),
    )
  ) {
    issues.push("generic_or_empty_semantic_fallback_forbidden");
  }
  if (
    new Set(declaredIds).size !== declaredIds.length ||
    CORP_TURN_PLANNING_MODULE_COVERAGE.some(
      (entry) => !entry.moduleId.startsWith("corp."),
    )
  ) {
    issues.push("invalid_module_declaration");
  }
  if (issues.length > 0) {
    throw new Error(
      `invalid_corp_turn_planning_module_registry:${issues.join(";")}`,
    );
  }
}

export function corpTurnPlanningModuleCoverage(
  moduleId: PlanModuleId,
): CorpTurnPlanningModuleCoverage | undefined {
  const coverage = CORP_TURN_PLANNING_MODULE_COVERAGE.find(
    (entry) => entry.moduleId === moduleId,
  );
  return coverage ? structuredClone(coverage) : undefined;
}

function moduleCoverageFor(
  moduleId: PlanModuleId,
  modules: readonly Pick<
    CorpTurnPlanningModuleCoverage,
    "moduleId" | "horizonCapability" | "semanticActionPatterns"
  >[],
): TurnPlanningCoverageConfiguration["modules"][number] | undefined {
  return modules.find((entry) => entry.moduleId === moduleId);
}

function semanticMatchesAny(
  semanticActionType: string,
  patterns: readonly string[],
): boolean {
  return patterns.some((pattern) => {
    if (!pattern.endsWith(".*")) return semanticActionType === pattern;
    return semanticActionType.startsWith(pattern.slice(0, -1));
  });
}

function compareIssues(
  left: CorpTurnPlanningCoverageReport["issues"][number],
  right: CorpTurnPlanningCoverageReport["issues"][number],
): number {
  return (
    (left.actionId ?? "").localeCompare(right.actionId ?? "") ||
    left.code.localeCompare(right.code) ||
    (left.moduleId ?? "").localeCompare(right.moduleId ?? "") ||
    left.detail.localeCompare(right.detail)
  );
}

function sortedUnique<T extends string>(values: readonly T[]): T[] {
  return [...new Set(values)].sort();
}

function sameStringSet(
  left: readonly string[],
  right: readonly string[],
): boolean {
  const sortedLeft = sortedUnique(left);
  const sortedRight = sortedUnique(right);
  return (
    sortedLeft.length === sortedRight.length &&
    sortedLeft.every((value, index) => value === sortedRight[index])
  );
}
