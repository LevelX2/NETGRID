import { isRestrictedInstallWindowPass } from "../../actions/restricted-install-window";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { needsRunWindowOwnerAfterExposeDecline } from "../../runner/run-window/run-window-expose-trace-handoff";
import { isCorpHandArchiveChoiceSource } from "../../actions/corp-hand-archive-facts";
import { fortCapacityCleanupSource } from "../../corp/hand-management/fort-capacity-cleanup";
import { mandatoryRunOnlyAction } from "../../runner/run-window/mandatory-run-only-action";
import { aubreyRunPairWindow } from "../../runner/run-window/aubrey-run-pair";
import { failedMultiServerSequenceWindow } from "../../runner/run-window/multi-server-sequence-failure";
import { selectiveVirusStartAction } from "../../corp/defense/selective-virus-removal";
import { isCorpIceProtectionOrRecoveryChoice } from "../../corp/defense/installed-ice-trash-protection";
import {
  PAID_BREAK_COUNTERTRACE_SOURCE,
  isChoiceSourceOf,
} from "@netgrid/shared";
import { isResourceControlDiscardChoice } from "../discard-choice-selection";
import {
  matchedCorpDiscardSource,
  matchedRunnerDiscardSource,
} from "../../runner/hand-development/matched-discard-assessment";
import type {
  PlanSchedulerContext,
  EngineWindowResolution,
} from "../../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { automaticRunIncomeFacts } from "../../corp/economy/automatic-run-income-choice";
import { runnerStackRecallChoice } from "../../corp/punish/runner-stack-recall";
import { scoreBonusResponseSource } from "../../runner/defense-recovery/score-bonus-response";
import { isNegotiatedExchangeChoice } from "../../actions/negotiated-choice-facts";
import { isCorpHqRetainPaymentChoice } from "../corp-hq-retain-payment-facts";
import { isRunnerInstalledExposureChoice } from "../../runner/expose-information/expose-installed-choice-plan";
import { isPaidLocalAdvancementChoice } from "../../corp/score/score-paid-advancement-choice";
import { NORMAL_ADVANCE_CHOICE_SOURCE } from "../../corp/normal-advance-choice";
import { upgradeExchangeSource } from "../../corp/hand-management/upgrade-exchange";
import { hqUpgradeSource } from "../../corp/hand-management/hq-upgrade-install";
import { isMaintenancePreventionChoice } from "../../runner/run-window/maintenance-prevention-choice";
import { isRunnerRunStartExposureChoice } from "../../actions/runner-run-start-exposure-facts";
import { isRunnerRunSpendDeclaration } from "../../runner/run-window/run-window-spend-declaration";
import { isRunnerDamageReplacementWindow } from "../../runner/defense-recovery/grip-damage-replacement";
import { isRunnerProgramTrashBackupWindow } from "../../runner/defense-recovery/program-trash-backup";
import { handDiscardChoiceSource } from "../../runner/hand-development/hand-discard-choice";
import { isStackInspectionChoice } from "../../runner/hand-development/stack-inspection";
import { isCorpIceReserveChoice } from "../../corp/defense/ice-reserve";
import type {
  AiDecisionInput,
  AiPlanFirstDecisionDebug,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { projectRunnerEncounterCashCost } from "../../actions/runner-encounter-cost-projection";
import { isRunnerRunWindowCandidate } from "../../runner/run-window/run-window-action-facts";
import { currentRedirectedAccessStart } from "../../runner/run-window/redirected-access-start";

export function resolveEngineWindow(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  if (automaticRunIncomeFacts(context.input)) return undefined;
  const endRunPair = aubreyRunPairWindow(context);
  if (endRunPair) return endRunPair;
  const failedSequence = failedMultiServerSequenceWindow(context.input);
  if (failedSequence) return failedSequence;
  const startVirusDecision = selectiveVirusStartAction(context.input);
  if (startVirusDecision)
    return {
      actionId: startVirusDecision.action.actionId,
      reasonCode: startVirusDecision.reason,
      origin: {
        rootPlanInstanceId: "rules",
        leafPlanInstanceId: "rules.window_resolution",
        side: "corp",
        windowKind: "automatic_resolution",
        windowId: `${context.input.playerView.timingPoint}:${context.input.playerView.stateVersion}`,
        stateVersion: context.input.playerView.stateVersion,
        timingPoint: context.input.playerView.timingPoint,
      },
    };

  const mandatory = mandatoryRunOnlyAction(context.input);
  if (mandatory)
    return {
      actionId: mandatory.actionId,
      reasonCode: "runner_mandatory_run_capacity_minimal_visible_risk",
      origin: {
        rootPlanInstanceId: "rules",
        leafPlanInstanceId: "rules.window_resolution",
        side: "runner",
        windowKind: "run",
        windowId: `${context.input.playerView.timingPoint}:${context.input.playerView.stateVersion}`,
        stateVersion: context.input.playerView.stateVersion,
        timingPoint: context.input.playerView.timingPoint,
      },
    };
  const protectionChoice = context.input.playerView.pendingChoice;
  if (
    protectionChoice &&
    isCorpIceProtectionOrRecoveryChoice(context.input, protectionChoice)
  )
    return undefined;
  if (
    protectionChoice?.source === PAID_BREAK_COUNTERTRACE_SOURCE ||
    (context.input.side === "corp" &&
      (isChoiceSourceOf(protectionChoice?.source, "corp_run_start.marker_order") ||
        isChoiceSourceOf(protectionChoice?.source, "v199.aardvark")))
  )
    return undefined;
  if (
    isNegotiatedExchangeChoice(
      context.input.playerView.pendingChoice?.source,
    ) ||
    context.input.playerView.pendingChoice?.source ===
      scoreBonusResponseSource ||
    context.input.playerView.pendingChoice?.source === runnerStackRecallChoice
  )
    return undefined;
  if (isCorpHqRetainPaymentChoice(context.input)) return undefined;
  if (
    isRunnerInstalledExposureChoice(context.input) &&
    previous?.instances.some(
      (instance) =>
        instance.instanceId === previous.executorInstanceId &&
        instance.moduleId === "runner.expose_information",
    )
  )
    return undefined;
  if (context.input.side === "corp" && context.input.playerView.pendingChoice?.source === fortCapacityCleanupSource)
    return undefined;
  if (context.input.playerView.pendingChoice?.source === "rules.unique_cleanup")
    return undefined;
  if (isPaidLocalAdvancementChoice(context.input)) return undefined;
  if (
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "pre_access.top_rd_reorder_prefix",
    )
  )
    return undefined;
  if (
    context.input.side === "corp" &&
    isCorpHandArchiveChoiceSource(
      context.input.playerView.pendingChoice?.source,
    )
  )
    return undefined;
  if (
    context.input.playerView.pendingChoice?.source ===
    NORMAL_ADVANCE_CHOICE_SOURCE
  )
    return undefined;
  if (
    context.input.playerView.pendingChoice?.source ===
    "corp_start.hosted_credit_withdrawal"
  )
    return undefined;
  if (context.input.playerView.pendingChoice?.source === upgradeExchangeSource)
    return undefined;
  if (context.input.playerView.pendingChoice?.source === hqUpgradeSource)
    return undefined;
  if (
    isMaintenancePreventionChoice(context.input) ||
    isRunnerRunStartExposureChoice(context.input) ||
    isRunnerRunSpendDeclaration(context.input)
  )
    return undefined;

  if (
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "scored_agenda.draw_or_install",
    ) ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "printed_subroutine.optional_draw",
    )
  )
    return undefined;
  if (
    context.input.side === "corp" &&
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "card_implementation.score_install_hq_ice_on_distinct_forts",
    )
  )
    return undefined;
  if (
    [
      "printed_subroutine.mode",
      "printed_subroutine.payment",
      "printed_subroutine.corp_paid_run",
      "corp.runner_bad_publicity_prevention",
      "corp.root_support_install",
      "corp.paid_same_title_multicompile",
      "corp.paid_rd_maintenance_search",
      "corp.root_support_rez",
      "printed_subroutine.random_fort_or_jack_out",
    ].includes(context.input.playerView.pendingChoice?.source ?? "")
  )
    return undefined;
  if (
    isRunnerDamageReplacementWindow(context.input) ||
    isRunnerProgramTrashBackupWindow(context.input)
  )
    return undefined;
  if (
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "v1922.corp_rd_arrange_top5",
    )
  )
    return undefined;
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.source ===
      "card_implementation.runner_installed_multi_trash" &&
    context.input.playerView.timingPoint === "access.resolve_card"
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "p3_35.access_payment",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_option" &&
    isChoiceSourceOf(
      context.input.playerView.pendingChoice.source,
      "corp_start.rez",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "runner" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    (context.input.playerView.pendingChoice.source === "discard_phase" ||
      isResourceControlDiscardChoice(
        context.input.playerView.pendingChoice.source,
      ))
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    (isChoiceSourceOf(
      context.input.playerView.pendingChoice.source,
      "proteus.return_runner_programs",
    ) ||
      isChoiceSourceOf(
        context.input.playerView.pendingChoice.source,
        "rip.access_mark",
      ))
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    (context.input.playerView.pendingChoice.source === "discard_phase" ||
      context.input.playerView.pendingChoice.source ===
        "corp.root_departure_discard" ||
      context.input.playerView.pendingChoice.source ===
        matchedCorpDiscardSource)
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    isChoiceSourceOf(
      context.input.playerView.pendingChoice.source,
      "classic.corporate_shuffle_hq_to_rd",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    isChoiceSourceOf(
      context.input.playerView.pendingChoice.source,
      "card_implementation.strategic_planning_group_draw",
    )
  ) {
    return undefined;
  }
  if (
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "card_implementation.agenda_purge_install_targets",
    )
  ) {
    return undefined;
  }
  if (
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "card_implementation.classic_deflector",
    ) ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "corp.start_of_run_redirect",
    ) ||
    context.input.playerView.pendingChoice?.source ===
      "runner_end.rez_temporarily_derezzed_ice" ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "card_implementation.corp_choice_rez_or_trash_ice_decision",
    ) ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "card_implementation.trash_installed_program",
    ) ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "subroutine.installed_breaker_strength_counter",
    ) ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "trace_success.hardware_wrecker",
    ) ||
    context.input.playerView.pendingChoice?.source ===
      "corp.archives_root_install_rez" ||
    context.input.playerView.pendingChoice?.source === "corp.ice_rez_payment" ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "trace_start_boost",
    ) ||
    context.input.playerView.pendingChoice?.source === "corp.rez_ice_subtype" ||
    context.input.playerView.pendingChoice?.source ===
      "ice_encounter.optional_counter_subroutine" ||
    context.input.playerView.pendingChoice?.source ===
      "ice_encounter.optional_strength_counter" ||
    context.input.playerView.pendingChoice?.source ===
      "ice_encounter.copy_rezzed_strength" ||
    context.input.playerView.pendingChoice?.source ===
      handDiscardChoiceSource ||
    context.input.playerView.pendingChoice?.source ===
      matchedRunnerDiscardSource ||
    isStackInspectionChoice(
      context.input.playerView.pendingChoice?.source ?? "",
    ) ||
    context.input.playerView.pendingChoice?.source ===
      "maintenance.corp_completion" ||
    isCorpIceReserveChoice(context.input) ||
    context.input.playerView.pendingChoice?.source ===
      "successful_run.corp_root_to_hq" ||
    context.input.playerView.pendingChoice?.source ===
      "successful_run.corp_ice_strain" ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "classic.indiscriminate_response_team",
    ) ||
    context.input.playerView.pendingChoice?.source ===
      "corp_start.subtype_strain_repair" ||
    context.input.playerView.pendingChoice?.source ===
      "corp_start.overload_advance" ||
    context.input.playerView.pendingChoice?.source === "corp.maintenance_pair_strain_repair" ||
    context.input.playerView.pendingChoice?.source ===
      "maintenance.normal_completion_draw" ||
    context.input.playerView.pendingChoice?.source ===
      "maintenance.normal_completion_optional_ice_wear" ||
    context.input.playerView.pendingChoice?.source ===
      "installation.first_reinstallation_draw" ||
    context.input.playerView.pendingChoice?.source ===
      "card_effect.optional_trace" ||
    context.input.playerView.pendingChoice?.source ===
      "corp.fort_trash_damage" ||
    context.input.playerView.pendingChoice?.source ===
      "corp.start_turn_tag_roll" ||
    context.input.playerView.pendingChoice?.source ===
      "damage.first_suffered_draw" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.draw_then_optional_grip_install" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.install_then_central_run" ||
    context.input.playerView.pendingChoice?.source ===
      "runner_start.reserve_trade" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.trashed_program_reserve" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.on_play_remove_tags" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.post_tag_receipt_remove_one" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.on_play_free_maintenance" ||
    context.input.playerView.pendingChoice?.source ===
      "runner_start.install_overload" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.on_play_hardware_reveal"
  ) {
    return undefined;
  }
  if (
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "runner.installed_resource_trash_for_credits",
    )
  ) {
    return undefined;
  }
  if (
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "runner.delayed_install_destination",
    ) ||
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "runner_start.delayed_install",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    isChoiceSourceOf(
      context.input.playerView.pendingChoice?.source,
      "scored_agenda.start_draw_choice",
    )
  )
    return undefined;
  const actionIds = new Set(
    context.input.legalActions.map((action) => action.actionId),
  );
  if (actionIds.size !== 1) return undefined;
  const [singleActionId] = actionIds;
  const onlyLegalAction = context.input.legalActions.find(
    (action) => action.actionId === singleActionId,
  );
  const onlyActionId = onlyLegalAction?.actionId;
  if (!onlyLegalAction || !onlyActionId) return undefined;
  if (
    isRestrictedInstallWindowPass(onlyLegalAction) &&
    (!actionMatchesCurrentDecision(context.input, onlyLegalAction) ||
      context.input.playerView.pendingChoice ||
      context.input.playerView.run)
  )
    return undefined;
  if (needsRunWindowOwnerAfterExposeDecline(context.input, previous))
    return undefined;
  const candidate = context.actionCandidates.find(
    (current) =>
      current.actionId === onlyActionId &&
      engineWindowSemanticIsAutomatic(current.semanticActionType),
  );
  const semantic = candidate?.semanticActionType;
  if (!semantic) return undefined;
  return {
    actionId: onlyActionId,
    reasonCode: "engine_window_single_legal_resolution",
    origin: {
      rootPlanInstanceId: context.input.playerView.run
        ? `run:${context.input.playerView.run.runId ?? "active"}`
        : "rules",
      leafPlanInstanceId: "rules.window_resolution",
      side: context.input.side,
      windowKind: windowKindForSemantic(semantic),
      windowId: `${context.input.playerView.timingPoint}:${context.input.playerView.stateVersion}`,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
    },
  };
}

function engineWindowSemanticIsAutomatic(semantic: string): boolean {
  return (
    semantic === "choice.resolve" ||
    semantic === "draw.mandatory" ||
    semantic === "run.continue" ||
    semantic === "corp_window.decline_rez" ||
    semantic === "turn_flow.forgo_action" ||
    semantic === "turn_flow.pass_restricted_install_window"
  );
}

export function attachActiveRunContext(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): ActionSemanticCandidate[] {
  const physicalServerId = input.playerView.run?.attackedServerId;
  if (!physicalServerId) return [...candidates];
  const accessStart = currentRedirectedAccessStart(input);
  return candidates.map((rawCandidate) => {
    const candidate = projectRunnerEncounterCashCost(input, rawCandidate);
    if (
      candidate.runProjectionSummary ||
      !isRunnerRunWindowCandidate(input, candidate)
    ) {
      return candidate;
    }
    const redirected = accessStart && accessStart.abilities.some(
      (action) => action.actionId === candidate.actionId,
    );
    const serverId = redirected ? accessStart.serverId : physicalServerId;
    const evidenceCode = redirected
      ? "bound_redirected_access_start_server"
      : "active_run_server_from_player_view";
    return {
      ...candidate,
      runProjectionSummary: {
        serverId,
        serverKind:
          serverId === "hq" || serverId === "rd" || serverId === "archives"
            ? serverId
            : "remote",
        source: "target_context",
        evidence: [evidenceCode],
      },
      evidence: [...candidate.evidence, evidenceCode],
    };
  });
}

function windowKindForSemantic(
  semantic: string,
):
  | "automatic_resolution"
  | "mandatory_choice"
  | "run"
  | "access"
  | "pass_decline" {
  if (semantic === "choice.resolve") return "mandatory_choice";
  if (semantic.startsWith("access.")) return "access";
  if (semantic.startsWith("run.") || semantic.startsWith("breaker."))
    return "run";
  if (semantic.startsWith("turn_flow.")) return "pass_decline";
  return "automatic_resolution";
}

export function planDecisionWindowKindForSemantic(
  semantic: string,
): AiPlanFirstDecisionDebug["executionOrigin"]["windowKind"] {
  if (semantic.startsWith("trace.")) return "trace";
  const engineWindowKind = windowKindForSemantic(semantic);
  return engineWindowKind === "automatic_resolution"
    ? "main_action"
    : engineWindowKind;
}
