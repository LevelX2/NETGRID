import {
  RUNNER_DEFENSE_IDENTITY,
  RUNNER_DEFENSE_PLAN_ID,
} from "./defense-identity";
import { runnerFundingRouteCandidateIsMaterializable } from "../../plans/runner-funding-candidates";
import { runnerEffectsProvideDamagePrevention } from "../../runner-canonical-hint-semantics";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type {
  PlanMaterialization,
  PlanActionDisposition,
  PlanModule,
} from "../../plans/plan-scheduler";
import {
  runnerPlanProposal as proposal,
  runnerPlanAssessment as assessment,
  runnerPlanDomain,
} from "../../plans/runner-plan-module-support";
import type { RunnerDefenseSignals, DefenseState } from "./defense-types";
import type { AiDecisionInput } from "@netgrid/shared";
import { runnerPersistentHazardCounterFundingQuotes } from "./persistent-hazard-counter-funding";
import { currentRunnerTagReduction } from "../../actions/tag-effect-semantics";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { RUNNER_TAG_CLEAR_FUNDING_VALUE } from "./tag-clear-bank-funding";
export function createRunnerDefenseModule(): PlanModule {
  return {
    moduleId: RUNNER_DEFENSE_IDENTITY.moduleId,
    side: "runner",
    discover: (context) => {
      const signals = runnerPlanDomain<{ defense: RunnerDefenseSignals }>(
        context,
      ).defense;
      const {
        phase,
        candidates,
        invalidTagClearFundingContract,
        invalidReactionReserveContract,
      } = currentDefenseHead({ ...context, signals });
      if (!phase) return [];
      return [
        proposal({
          ...RUNNER_DEFENSE_IDENTITY,
          moduleState: {
            kind: "defense",
            phase,
            signals,
          } satisfies DefenseState,
          priorityClass: defensePriorityClass(signals, phase),
          target: { kind: "player", id: "runner" },
          routeExists:
            candidates.length > 0 ||
            (phase === "fund_tag_clear" &&
              !invalidTagClearFundingContract &&
              signals.tagClearFundingNeed?.bankFunding !== undefined),
          blockerCode: invalidTagClearFundingContract
            ? "invalid_tag_clear_funding_need"
            : phase === "fund_persistent_hazard_counter" &&
                candidates.length === 0
              ? "invalid_persistent_hazard_counter_funding_need"
              : invalidReactionReserveContract
                ? "invalid_reaction_reserve_need"
                : `no_${phase}_route`,
          evidenceCode: phase === "clear_tags"
            ? "runner_remove_active_tags"
            : signals.evidenceCodes[0] ?? phase,
          ...(phase === "install_defense_support" &&
          signals.selfTagPreventionNeed
            ? {
                parentInstanceId:
                  signals.selfTagPreventionNeed.parentPlanInstanceId,
                parentNeedId: signals.selfTagPreventionNeed.needId,
              }
            : {}),
        }),
      ];
    },
    assess: (instance, context, portfolio) => {
      const current = instance.moduleState as DefenseState;
      const prevention =
        current.phase === "install_defense_support"
          ? current.signals.selfTagPreventionNeed
          : undefined;
      const parent = prevention
        ? portfolio.instances.find(
            (p) =>
              p.instanceId === prevention.parentPlanInstanceId &&
              p.moduleId === "runner.pressure_central",
          )
        : undefined;
      const parentSignal = (
        parent?.moduleState as
          | {
              signal?: {
                selfTagPreventionNeed?: {
                  needId: string;
                  installActionId: string;
                };
              };
            }
          | undefined
      )?.signal;
      const preventionCurrent =
        !prevention ||
        (prevention.stateVersion === context.input.playerView.stateVersion &&
          parentSignal?.selfTagPreventionNeed?.needId === prevention.needId &&
          parentSignal.selfTagPreventionNeed.installActionId ===
            prevention.installActionId &&
          context.input.legalActions.some(
            (a) =>
              a.actionId === prevention.installActionId &&
              a.source === prevention.sourceCardInstanceId &&
              a.expiresAtStateVersion === prevention.stateVersion,
          ));
      const tagClearFundingContractValid =
        current.phase !== "fund_tag_clear" ||
        (current.signals.tagClearFundingNeed !== undefined &&
          validRunnerTagClearFundingNeed(
            current.signals.tagClearFundingNeed,
            context.input.playerView.stateVersion,
          ));
      const candidates = preventionCurrent
        ? revalidatedDefenseCandidates(context, current)
        : [];
      const priorityClass = defensePriorityClass(
        current.signals,
        current.phase,
      );
      const bankNeed =
        current.phase === "fund_tag_clear" && tagClearFundingContractValid
          ? current.signals.tagClearFundingNeed?.bankFunding
          : undefined;
      const result = assessment(
        instance,
        priorityClass,
        candidates.length > 0,
        prevention?.parentValue ??
          defensePhaseValue(current.phase, current.signals),
        portfolio.executorInstanceId,
        bankNeed
          ? [
              {
                needId: current.signals.tagClearFundingNeed!.needId,
                capability: "economy.bank_cashout_all",
                minimum: current.signals.tagClearFundingNeed!.targetCredits,
                available: context.input.playerView.own.credits,
                deadline: "current_turn",
              },
            ]
          : [],
      );
      if (bankNeed)
        result.blockers = [
          {
            code: "waiting_for_bound_funding_support",
            owner: "plan_module",
            removable: true,
            resumeCondition: {
              code: current.signals.tagClearFundingNeed!.needId,
            },
          },
        ];
      return result;
    },
    materialize: (instance, _assessment, context) => {
      const current = instance.moduleState as DefenseState;
      const candidates = revalidatedDefenseCandidates(context, current);
      return {
        step: {
          stepId: `${instance.instanceId}:${current.phase}`,
          capability: defenseCapability(current.phase, candidates),
          purpose: `Resolve runner defense phase ${current.phase}.`,
        },
        candidates,
        ...(current.phase === "forgo_unsafe_run"
          ? {
              earlyEndTurnJustification: {
                kind: "forgo_restricted_capacity" as const,
                capacityKind: "zero_click_non_basic_run_only" as const,
                explicitlyNonproductiveActionIds: context.actionCandidates
                  .filter(
                    (candidate) => candidate.semanticActionType === "run.start",
                  )
                  .map((candidate) => candidate.actionId),
              },
            }
          : current.phase === "forgo_exhausted_options"
            ? {
                earlyEndTurnJustification: {
                  kind: "forgo_exhausted_runner_capacity" as const,
                  capacityKind:
                    "empty_stack_all_voluntary_routes_rejected" as const,
                  explicitlyNonproductiveActionIds: context.actionCandidates
                    .filter(
                      (candidate) =>
                        candidate.semanticActionType !== "turn_flow.end_turn",
                    )
                    .map((candidate) => candidate.actionId),
                },
              }
            : current.phase === "forgo_terminal_deck_pressure"
              ? {
                  earlyEndTurnJustification: {
                    kind: "forgo_terminal_deck_pressure_capacity" as const,
                    capacityKind:
                      "match_point_favorable_deck_race_all_voluntary_routes_rejected" as const,
                    explicitlyNonproductiveActionIds: context.actionCandidates
                      .filter(
                        (candidate) =>
                          candidate.semanticActionType !== "turn_flow.end_turn",
                      )
                      .map((candidate) => candidate.actionId),
                  },
                }
              : {}),
      };
    },
  };
}

type DefenseHeadContext = {
  input: AiDecisionInput;
  actionCandidates: readonly ActionSemanticCandidate[];
  signals: RunnerDefenseSignals;
  actionDispositions?: readonly PlanActionDisposition[];
};

function currentDefenseHead(context: DefenseHeadContext) {
  const { signals } = context;
  const invalidTagClearFundingContract =
    signals.tagClearFundingNeed !== undefined &&
    !validRunnerTagClearFundingNeed(
      signals.tagClearFundingNeed,
      context.input.playerView.stateVersion,
    );
  const invalidReactionReserveContract =
    signals.reactionReserveNeed !== undefined &&
    !validRunnerDefenseFundingNeed(
      signals.reactionReserveNeed,
      context.input.playerView.stateVersion,
    );
  const invalidPhase = invalidTagClearFundingContract
    ? "fund_tag_clear"
    : signals.persistentHazardCounterFundingNeed !== undefined &&
        !validPersistentHazardCounterFundingNeed(
          signals.persistentHazardCounterFundingNeed,
          context.input,
          context.actionCandidates,
        )
      ? "fund_persistent_hazard_counter"
      : invalidReactionReserveContract
        ? "build_reaction_reserve"
        : undefined;
  const head = invalidPhase
    ? { phase: invalidPhase as DefenseState["phase"], candidates: [] }
    : defensePhase(
        context.actionCandidates,
        context.input.playerView.stateVersion,
        signals,
        context.actionDispositions,
      );
  return { ...head, invalidTagClearFundingContract, invalidReactionReserveContract };
}

export function runnerDefenseCurrentHeadActionIds(
  context: DefenseHeadContext,
): string[] {
  const { phase, candidates } = currentDefenseHead(context);
  if (!phase || phase.startsWith("forgo_")) return [];
  return candidates.map((entry) => entry.candidate.actionId);
}

function defensePhase(
  actionCandidates: readonly ActionSemanticCandidate[],
  stateVersion: number,
  signals: RunnerDefenseSignals,
  actionDispositions?: readonly PlanActionDisposition[],
) {
  const openPhases: DefenseState["phase"][] = [];
  if (signals.damageReplacementBinding) openPhases.push("replace_damage");
  if (signals.onPlayTagRemovalBinding) openPhases.push("choose_tag_removal");
  if (signals.programTrashBackupBinding)
    openPhases.push("back_up_trashed_programs");
  if (signals.negotiatedChoiceBinding) openPhases.push("negotiated_response");
  if (signals.scoreBonusBinding) openPhases.push("score_bonus_response");
  if (signals.trashShieldInstallActionId)
    openPhases.push("install_runner_trash_shield");
  if (signals.ripCounterShieldInstallActionId)
    openPhases.push("install_runner_rip_counter_shield");
  if (signals.scoreBonusInstallActionId)
    openPhases.push("install_score_bonus_interrupt");
  if (signals.negotiatedInitiatorActionId) openPhases.push("negotiate_offer");
  if (signals.agendaScoreLicenseInstallActionId)
    openPhases.push("install_agenda_score_license");
  if (signals.discardChoiceBinding) openPhases.push("discard_window");
  if (
    signals.maintenancePreventionChoice ||
    (signals.pendingDamage > 0 && signals.damagePreventionNeeded)
  )
    openPhases.push("prevent_damage");
  if (
    signals.preserveHandBeforeIncompleteTagClear &&
    (signals.handBufferActionIds?.length ?? 0) > 0 &&
    signals.handSize < signals.minimumHandBuffer
  )
    openPhases.push("build_hand_buffer");
  if (
    signals.nextCorpTurnBufferTarget !== undefined &&
    signals.handSize < signals.nextCorpTurnBufferTarget &&
    (signals.nextCorpTurnTagProtectionActionIds?.length ?? 0) === 0
  )
    openPhases.push("build_hand_buffer");
  if (
    signals.nextCorpTurnCapacityInstallActionIds?.length ||
    signals.defenseSupportInstallActionIds?.length
  )
    openPhases.push("install_defense_support");
  if (signals.activeTags > 0) openPhases.push("clear_tags");
  if (
    signals.tagClearFundingNeed &&
    validRunnerTagClearFundingNeed(signals.tagClearFundingNeed, stateVersion)
  )
    openPhases.push("fund_tag_clear");
  if (signals.persistentHazardCounterRemovalAvailable)
    openPhases.push("clear_persistent_hazard_counter");
  if (
    signals.persistentHazardCounterFundingNeed?.revalidation.stateVersion ===
    stateVersion
  )
    openPhases.push("fund_persistent_hazard_counter");
  if (
    (signals.handBufferActionIds?.length ?? 0) > 0 &&
    signals.handSize < signals.minimumHandBuffer
  )
    openPhases.push("build_hand_buffer");
  if (
    signals.reactionReserveNeed &&
    validRunnerDefenseFundingNeed(signals.reactionReserveNeed, stateVersion)
  )
    openPhases.push("build_reaction_reserve");
  if (signals.forgoUnsafeRunCapacity) openPhases.push("forgo_unsafe_run");
  if (signals.forgoTerminalDeckPressureCapacity)
    openPhases.push("forgo_terminal_deck_pressure");
  if (signals.forgoExhaustedStandardCapacity)
    openPhases.push("forgo_exhausted_options");
  for (const phase of new Set(openPhases)) {
    if (phase === "fund_tag_clear" && signals.tagClearFundingNeed?.bankFunding)
      return { phase, candidates: [] };
    const candidates = defenseCandidates(
      actionCandidates, phase, signals, stateVersion, actionDispositions,
    );
    if (candidates.length) return { phase, candidates };
  }
  return { phase: openPhases[0], candidates: [] };
}

function revalidatedDefenseCandidates(
  context: Omit<DefenseHeadContext, "signals">,
  { phase, signals }: DefenseState,
): PlanMaterialization["candidates"] {
  const stateVersion = context.input.playerView.stateVersion;
  const prevention = signals.maintenancePreventionChoice;
  if (
    phase === "prevent_damage" &&
    prevention &&
    (prevention.stateVersion !== stateVersion ||
      prevention.choiceId !==
        context.input.playerView.pendingChoice?.choiceId ||
      !context.input.playerView.pendingChoice.options.some(
        (o) => o.id === prevention.optionId && o.selectable !== false,
      ) ||
      !context.input.legalActions.some(
        (a) =>
          a.actionId === prevention.actionId &&
          a.expiresAtStateVersion === stateVersion,
      ))
  )
    return [];
  if (
    (phase === "fund_tag_clear" &&
      (!signals.tagClearFundingNeed ||
        !validRunnerTagClearFundingNeed(
          signals.tagClearFundingNeed,
          stateVersion,
        ))) ||
    (phase === "build_reaction_reserve" &&
      (!signals.reactionReserveNeed ||
        !validRunnerDefenseFundingNeed(
          signals.reactionReserveNeed,
          stateVersion,
        ))) ||
    (phase === "fund_persistent_hazard_counter" &&
      (!signals.persistentHazardCounterFundingNeed ||
        !validPersistentHazardCounterFundingNeed(
          signals.persistentHazardCounterFundingNeed,
          context.input,
          context.actionCandidates,
        )))
  ) {
    return [];
  }
  return defenseCandidates(
    context.actionCandidates,
    phase,
    signals,
    context.input.playerView.stateVersion,
    context.actionDispositions,
  );
}

function defenseCandidates(
  actionCandidates: readonly ActionSemanticCandidate[],
  phase: DefenseState["phase"],
  signals: RunnerDefenseSignals,
  stateVersion: number,
  actionDispositions?: readonly PlanActionDisposition[],
): PlanMaterialization["candidates"] {
  if (
    phase === "build_hand_buffer" &&
    (signals.handBufferActionIds?.length ?? 0) === 0
  ) {
    return [];
  }
  if (
    phase === "forgo_exhausted_options" ||
    phase === "forgo_terminal_deck_pressure"
  ) {
    const voluntaryCandidates = actionCandidates.filter(
      (candidate) => candidate.semanticActionType !== "turn_flow.end_turn",
    );
    if (
      voluntaryCandidates.length === 0 ||
      !voluntaryCandidates.every((candidate) =>
        (actionDispositions ?? []).some(
          (entry) =>
            entry.actionId === candidate.actionId &&
            entry.disposition === "explicitly_nonproductive",
        ),
      )
    ) {
      return [];
    }
  }
  const reactionReserveActionIds = new Set(
    signals.reactionReserveNeed?.actionIds ?? [],
  );
  const tagClearFundingActionIds = new Set(
    signals.tagClearFundingNeed?.actionIds ?? [],
  );
  const handBufferActionIds = new Set(signals.handBufferActionIds ?? []);
  const persistentCounterFundingActionIds = new Set(
    signals.persistentHazardCounterFundingNeed?.actionIds ?? [],
  );
  const defenseSupportInstallActionIds = new Set(
    signals.nextCorpTurnTagProtectionActionIds ??
      signals.nextCorpTurnCapacityInstallActionIds ??
      signals.defenseSupportInstallActionIds ??
      [],
  );
  const confirmedDamageTaxedDrawActionIds = new Set(
    signals.confirmedDamageTaxedDrawActionIds ?? [],
  );
  return actionCandidates
    .filter((candidate) => {
      if (candidate.actorSide !== "runner" || candidate.stateVersion !== stateVersion)
        return false;
      if (
        (phase === "fund_tag_clear" ||
          phase === "build_reaction_reserve" ||
          phase === "fund_persistent_hazard_counter") &&
        !runnerFundingRouteCandidateIsMaterializable(candidate)
      )
        return false;
      if (confirmedDamageTaxedDrawActionIds.has(candidate.actionId))
        return false;
      if (
        (phase === "fund_tag_clear" ||
          phase === "build_reaction_reserve" ||
          phase === "fund_persistent_hazard_counter") &&
        (actionDispositions ?? []).some(
          (entry) => entry.actionId === candidate.actionId,
        )
      ) {
        return false;
      }
      if (phase === "choose_tag_removal")
        return (
          signals.onPlayTagRemovalBinding?.actionId === candidate.actionId &&
          signals.onPlayTagRemovalBinding.stateVersion ===
            candidate.stateVersion
        );
      if (phase === "install_agenda_score_license")
        return signals.agendaScoreLicenseInstallActionId === candidate.actionId;
      if (phase === "negotiate_offer")
        return signals.negotiatedInitiatorActionId === candidate.actionId;
      if (phase === "install_runner_trash_shield")
        return signals.trashShieldInstallActionId === candidate.actionId;
      if (phase === "install_runner_rip_counter_shield")
        return signals.ripCounterShieldInstallActionId === candidate.actionId;
      if (phase === "score_bonus_response")
        return signals.scoreBonusBinding?.actionId === candidate.actionId;
      if (phase === "install_score_bonus_interrupt")
        return signals.scoreBonusInstallActionId === candidate.actionId;
      if (phase === "negotiated_response")
        return signals.negotiatedChoiceBinding?.actionId === candidate.actionId;
      if (phase === "discard_window")
        return signals.discardChoiceBinding?.actionId === candidate.actionId;
      if (phase === "back_up_trashed_programs")
        return (
          signals.programTrashBackupBinding?.actionId === candidate.actionId
        );
      if (phase === "replace_damage")
        return (
          signals.damageReplacementBinding?.actionId === candidate.actionId
        );
      if (
        phase === "forgo_unsafe_run" ||
        phase === "forgo_exhausted_options" ||
        phase === "forgo_terminal_deck_pressure"
      )
        return (
          candidate.semanticActionType === "turn_flow.end_turn" &&
          candidate.sourceKind === "game_rule"
        );
      if (phase === "clear_tags")
        return (
          (candidate.semanticActionType === "tag.remove" &&
            currentRunnerTagReduction(candidate, signals.activeTags) > 0) ||
          signals.deferredTagRemovalPreparations?.some(
            (p) =>
              p.actionId === candidate.actionId &&
              p.stateVersion === stateVersion &&
              candidate.stateVersion === stateVersion &&
              p.removableTags > 0,
          ) === true
        );
      if (phase === "fund_tag_clear")
        return (
          !signals.tagClearFundingNeed?.bankFunding &&
          tagClearFundingActionIds.has(candidate.actionId)
        );
      if (phase === "fund_persistent_hazard_counter")
        return persistentCounterFundingActionIds.has(candidate.actionId);
      if (phase === "clear_persistent_hazard_counter")
        return (
          candidate.semanticActionType === "counter.remove_trace_tag" ||
          (candidate.semanticActionType === "counter.remove_runner_hazard" &&
            (!candidate.actionTacticSignals.includes(
              "survival.runner_run_quota",
            ) ||
              signals.runQuotaRemovalValues?.[candidate.actionId] !==
                undefined) &&
            (!candidate.actionTacticSignals.includes("survival.murphy_marked_program") ||
              signals.murphyRemovalValues?.[candidate.actionId] !== undefined) &&
            (!candidate.actionTacticSignals.includes("survival.runner_cyber_psychosis") ||
              signals.cyberPsychosisRemovalValues?.[candidate.actionId] !== undefined))
        );
      if (phase === "prevent_damage")
        return (
          signals.maintenancePreventionChoice?.actionId ===
            candidate.actionId ||
          candidate.semanticActionType.startsWith("damage.prevent") ||
          runnerEffectsProvideDamagePrevention(candidate.functionalEffects)
        );
      if (phase === "install_defense_support")
        return (
          defenseSupportInstallActionIds.has(candidate.actionId) &&
          !(actionDispositions ?? []).some(
            (entry) =>
              entry.actionId === candidate.actionId &&
              entry.evidenceCode ===
                "runner_last_action_would_lose_next_corp_turn_hand_buffer",
          )
        );
      if (phase === "build_reaction_reserve")
        return reactionReserveActionIds.has(candidate.actionId);
      return handBufferActionIds.has(candidate.actionId);
    })
    .map((candidate) => ({
      candidate,
      stepValue:
        phase === "prevent_damage"
          ? 100
          : phase === "install_defense_support"
            ? (signals.defenseSupportInstallValues?.[candidate.actionId] ?? 50)
            : phase === "clear_tags"
              ? 80 * defenseRouteTagReduction(candidate, signals, stateVersion)
              : phase === "fund_tag_clear" ||
                  phase === "fund_persistent_hazard_counter"
                ? 85
                : phase === "clear_persistent_hazard_counter"
                  ? (signals.runQuotaRemovalValues?.[candidate.actionId] ??
                    signals.murphyRemovalValues?.[candidate.actionId] ??
                    signals.cyberPsychosisRemovalValues?.[candidate.actionId] ??
                    90 - Math.min(20, candidate.costProfile.creditCost ?? 0))
                  : phase === "build_reaction_reserve"
                    ? 70
                    : 20 +
                      Math.max(
                        1,
                        candidate.actionTacticSignals.includes("draw.card") ||
                          candidate.actionTacticSignals.includes("setup.draw")
                          ? 2
                          : 1,
                        candidate.economyProjection?.netHandDelta ??
                          candidate.economyProjection?.cardsDrawn ??
                          1,
                      ),
    }));
}

function defenseRouteTagReduction(
  candidate: ActionSemanticCandidate,
  signals: RunnerDefenseSignals,
  stateVersion: number,
): number {
  if (candidate.semanticActionType === "tag.remove")
    return currentRunnerTagReduction(candidate, signals.activeTags);
  const preparations = signals.deferredTagRemovalPreparations?.filter(
    (p) =>
      p.actionId === candidate.actionId &&
      p.stateVersion === stateVersion &&
      candidate.stateVersion === stateVersion,
  );
  const preparation = preparations?.[0];
  if (
    preparations?.length !== 1 ||
    !preparation ||
    !Number.isSafeInteger(preparation.removableTags) ||
    preparation.removableTags <= 0 ||
    preparation.removableTags > signals.activeTags
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: "runner",
      stateVersion,
      timingPoint: "runner_action.main",
      legalActionTypes: [candidate.actionType],
      unresolvedActionIds: [candidate.actionId],
      owner: "plan_module",
      removalCondition:
        "Bind a funded deferred tag-removal preparation to this exact current Defense route.",
    });
  return preparation.removableTags;
}

type DefensePhaseInput = {
  actionCandidates: readonly ActionSemanticCandidate[];
  stateVersion: number;
  signals: RunnerDefenseSignals;
};

export function runnerDefenseTagClearFundingIsCurrentPhase(params: DefensePhaseInput): boolean {
  return defensePhase(params.actionCandidates, params.stateVersion, params.signals).phase === "fund_tag_clear";
}

export function runnerDefenseFundingActionIds({
  actionCandidates, stateVersion, signals,
}: DefensePhaseInput): readonly string[] {
  if (!signals.tagClearFundingNeed && !signals.reactionReserveNeed &&
      !signals.persistentHazardCounterFundingNeed) return [];
  const { phase } = defensePhase(actionCandidates, stateVersion, signals);
  switch (phase) {
    case "fund_tag_clear":
      return signals.tagClearFundingNeed?.actionIds ?? [];
    case "build_reaction_reserve":
      return signals.reactionReserveNeed?.actionIds ?? [];
    case "fund_persistent_hazard_counter":
      return signals.persistentHazardCounterFundingNeed?.actionIds ?? [];
    default:
      return [];
  }
}

export function runnerDefenseDeferredHandBufferDispositions(params: {
  actionCandidates: readonly ActionSemanticCandidate[];
  stateVersion: number;
  signals: RunnerDefenseSignals;
  independentlyOwnedActionIds: ReadonlySet<string>;
  actionDispositions?: readonly PlanActionDisposition[];
}): PlanActionDisposition[] {
  const { phase, candidates } = defensePhase(
    params.actionCandidates,
    params.stateVersion,
    params.signals,
    params.actionDispositions,
  );
  if (!phase) return [];
  if (phase === "build_hand_buffer") {
    return params.actionCandidates.flatMap((candidate) => {
      const { actionId, semanticActionType } = candidate;
      if (params.signals.handBufferActionIds?.includes(actionId)) return [];

      const supportInstallDeferred =
        (params.signals.defenseSupportInstallActionIds?.includes(actionId) ||
          params.signals.nextCorpTurnCapacityInstallActionIds?.includes(
            actionId,
          )) &&
        !params.independentlyOwnedActionIds.has(actionId) &&
        !params.actionDispositions?.some(
          (entry) => entry.actionId === actionId,
        );
      let evidenceCode: string | undefined;
      if (supportInstallDeferred) {
        evidenceCode =
          "runner_defense_support_install_deferred_until_survival_buffer";
      } else if (
        semanticActionType === "tag.remove" &&
        candidate.stateVersion === params.stateVersion &&
        params.signals.nextCorpTurnBufferTarget !== undefined &&
        params.signals.handSize < params.signals.nextCorpTurnBufferTarget &&
        params.signals.nextCorpTurnPartialTagClearIds?.includes(actionId) &&
        candidates.some((head) =>
          params.signals.handBufferActionIds?.includes(head.candidate.actionId)
        ) &&
        !params.independentlyOwnedActionIds.has(actionId) &&
        !params.actionDispositions?.some((entry) => entry.actionId === actionId) &&
        currentRunnerTagReduction(candidate, params.signals.activeTags) > 0 &&
        currentRunnerTagReduction(candidate, params.signals.activeTags) < params.signals.activeTags
      ) {
        evidenceCode = "runner_partial_tag_clear_deferred_for_next_corp_turn_buffer";
      } else if (params.signals.preserveHandBeforeIncompleteTagClear) {
        if (semanticActionType === "tag.remove") {
          evidenceCode = "runner_tag_clear_deferred_until_survival_buffer";
        } else if (
          semanticActionType === "counter.remove_trace_tag" ||
          semanticActionType === "counter.remove_runner_hazard"
        ) {
          evidenceCode =
            "runner_persistent_hazard_counter_deferred_until_survival_buffer";
        }
      }
      return evidenceCode
        ? [
            {
              actionId,
              disposition: "explicitly_nonproductive" as const,
              ownerModuleId: "runner.defense_and_recovery" as const,
              evidenceCode,
            },
          ]
        : [];
    });
  }
  const currentPhaseActionIds = new Set(
    candidates.map((entry) => entry.candidate.actionId),
  );
  const handBufferActionIds = new Set(params.signals.handBufferActionIds ?? []);
  const deferredDefenseSupport = new Set(
    phase === "install_runner_trash_shield"
      ? [
          ...(params.signals.defenseSupportInstallActionIds ?? []),
          ...(params.signals.nextCorpTurnCapacityInstallActionIds ?? []),
        ]
      : [],
  );
  const deferredForNextCorpTagProtection = new Set(
    phase === "install_defense_support" &&
      (params.signals.nextCorpTurnTagProtectionActionIds?.length ?? 0) > 0
      ? params.signals.defenseSupportInstallActionIds ?? []
      : [],
  );
  const deferredTagClear = new Set(
    phase === "install_runner_trash_shield"
      ? defenseCandidates(
          params.actionCandidates,
          "clear_tags",
          params.signals,
          params.stateVersion,
          params.actionDispositions,
        ).map(({ candidate }) => candidate.actionId)
      : [],
  );
  const deferredHazardClear = new Set(
    phase === "install_runner_rip_counter_shield" &&
      candidates.length > 0 &&
      params.signals.persistentHazardCounterRemovalAvailable
      ? defenseCandidates(
          params.actionCandidates,
          "clear_persistent_hazard_counter",
          params.signals,
          params.stateVersion,
          params.actionDispositions,
        ).map(({ candidate }) => candidate.actionId)
      : [],
  );
  // A deferred head stays available to any independent, currently admitted plan.
  return params.actionCandidates.flatMap(({ actionId }) => {
    if (
      currentPhaseActionIds.has(actionId) ||
      params.independentlyOwnedActionIds.has(actionId) ||
      params.actionDispositions?.some((entry) => entry.actionId === actionId)
    )
      return [];
    const evidenceCode = handBufferActionIds.has(actionId)
      ? `runner_hand_buffer_deferred_for_current_defense_phase:${phase}`
      : deferredDefenseSupport.has(actionId)
        ? "runner_defense_support_install_deferred_for_current_trash_shield"
        : deferredForNextCorpTagProtection.has(actionId)
          ? "runner_defense_support_install_deferred_for_next_corp_turn_tag_protection"
          : deferredTagClear.has(actionId)
            ? "runner_tag_clear_deferred_for_current_trash_shield"
            : deferredHazardClear.has(actionId)
              ? "runner_persistent_hazard_counter_deferred_for_current_rip_shield"
              : actionId === params.signals.trashShieldInstallActionId
                ? `runner_trash_shield_install_deferred_for_current_defense_phase:${phase}`
                : undefined;
    return evidenceCode
      ? [
          {
            actionId,
            disposition: "explicitly_nonproductive" as const,
            ownerModuleId: "runner.defense_and_recovery" as const,
            evidenceCode,
          },
        ]
      : [];
  });
}

function defenseCapability(
  phase: DefenseState["phase"],
  candidates: PlanMaterialization["candidates"],
): PlanRouteStepCapability {
  if (phase === "choose_tag_removal")
    return {
      capabilityId: "choose_free_tag_removal",
      semanticActionTypes: ["choice.resolve"],
    };
  if (phase === "back_up_trashed_programs")
    return {
      capabilityId: "back_up_trashed_programs",
      semanticActionTypes: ["choice.resolve"],
    };
  if (phase === "replace_damage")
    return {
      capabilityId: "replace_damage",
      semanticActionTypes: ["choice.resolve"],
    };
  if (phase === "install_agenda_score_license")
    return {
      capabilityId: "install_publicity_agenda_score_license",
      semanticActionTypes: [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ],
    };
  if (phase === "negotiate_offer")
    return {
      capabilityId: "initiate_bound_negotiated_offer",
      semanticActionTypes: [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ],
    };
  if (phase === "install_runner_trash_shield")
    return {
      capabilityId: "install_runner_trash_shield",
      semanticActionTypes: ["install.card"],
    };
  if (phase === "install_runner_rip_counter_shield")
    return {
      capabilityId: "install_runner_rip_counter_shield",
      semanticActionTypes: ["install.card"],
    };
  if (phase === "score_bonus_response")
    return {
      capabilityId: "resolve_scored_agenda_bonus_response",
      semanticActionTypes: ["choice.resolve"],
    };
  if (phase === "install_score_bonus_interrupt")
    return {
      capabilityId: "install_scored_agenda_bonus_response",
      semanticActionTypes: [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ],
    };
  if (phase === "negotiated_response")
    return {
      capabilityId: "resolve_negotiated_response",
      semanticActionTypes: ["choice.resolve"],
    };
  if (phase === "discard_window")
    return {
      capabilityId: "resolve_plan_bound_runner_discard",
      semanticActionTypes: ["choice.resolve"],
    };
  if (phase === "clear_tags")
    return {
      capabilityId: "remove_active_tags",
      semanticActionTypes: [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ],
    };
  if (phase === "fund_tag_clear")
    return {
      capabilityId: "fund_active_tag_removal",
      semanticActionTypes: [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ],
    };
  if (phase === "fund_persistent_hazard_counter")
    return {
      capabilityId: "fund_persistent_runner_hazard_counter",
      semanticActionTypes: [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ],
    };
  if (phase === "clear_persistent_hazard_counter")
    return {
      capabilityId: "remove_persistent_runner_hazard_counter",
      semanticActionTypes: [
        "counter.remove_trace_tag",
        "counter.remove_runner_hazard",
      ],
    };
  if (phase === "prevent_damage")
    return {
      capabilityId: "prevent_pending_damage",
      semanticActionTypes: [
        "damage.prevent",
        "damage.prevent_net",
        "damage.prevent_meat",
        "choice.resolve",
      ],
    };
  if (phase === "install_defense_support")
    return {
      capabilityId: "install_defense_support",
      semanticActionTypes: ["install.card"],
      legalActionTypes: ["install_card"],
    };
  if (phase === "forgo_unsafe_run")
    return {
      capabilityId: "forgo_unsafe_restricted_run_capacity",
      semanticActionTypes: ["turn_flow.end_turn"],
    };
  if (phase === "forgo_exhausted_options")
    return {
      capabilityId: "forgo_rejected_option_capacity",
      semanticActionTypes: ["turn_flow.end_turn"],
    };
  if (phase === "forgo_terminal_deck_pressure")
    return {
      capabilityId: "forgo_match_point_deck_pressure_capacity",
      semanticActionTypes: ["turn_flow.end_turn"],
    };
  if (phase === "build_reaction_reserve")
    return {
      capabilityId: "build_damage_reaction_reserve",
      semanticActionTypes: [
        ...new Set(
          candidates.map((entry) => entry.candidate.semanticActionType),
        ),
      ],
    };
  return {
    capabilityId: "build_required_hand_buffer",
    semanticActionTypes: [
      ...new Set(candidates.map((entry) => entry.candidate.semanticActionType)),
    ],
  };
}

function defensePhaseValue(
  phase: DefenseState["phase"],
  signals: RunnerDefenseSignals,
): number {
  if (phase === "replace_damage") return 10_000;
  if (phase === "choose_tag_removal") return 1_000;
  if (phase === "back_up_trashed_programs") return 1_000;
  if (phase === "negotiated_response" || phase === "discard_window")
    return 1_000;
  if (phase === "negotiate_offer") return 240;
  if (phase === "score_bonus_response") return 900;
  if (phase === "install_runner_trash_shield") return 290;
  if (phase === "install_runner_rip_counter_shield") return 285;
  if (phase === "install_score_bonus_interrupt") return 280;
  if (phase === "install_agenda_score_license") return 260;
  if (phase === "prevent_damage") return 100;
  if (phase === "install_defense_support") {
    return signals.nextCorpTurnTagProtectionActionIds?.length ||
      signals.nextCorpTurnCapacityInstallActionIds?.length
      ? 160
      : 60;
  }
  if (phase === "clear_tags") return 80;
  if (phase === "fund_tag_clear") return RUNNER_TAG_CLEAR_FUNDING_VALUE;
  if (phase === "fund_persistent_hazard_counter") return 85;
  if (phase === "clear_persistent_hazard_counter")
    return Math.max(90, ...Object.values(signals.runQuotaRemovalValues ?? {}), ...Object.values(signals.murphyRemovalValues ?? {}), ...Object.values(signals.cyberPsychosisRemovalValues ?? {}));
  if (phase === "forgo_unsafe_run") return 60;
  if (phase === "forgo_exhausted_options") return 10;
  if (phase === "forgo_terminal_deck_pressure") return 10;
  if (phase === "build_reaction_reserve") return 70;
  return 20 + Math.max(0, signals.minimumHandBuffer - signals.handSize) * 120;
}

function defensePriorityClass(
  signals: RunnerDefenseSignals,
  phase: DefenseState["phase"],
): "P2" | "P3" | "P4" | "P5" {
  if (
    signals.damageReplacementBinding ||
    signals.programTrashBackupBinding ||
    signals.maintenancePreventionChoice
  )
    return "P2";
  if (
    signals.scoreBonusBinding ||
    signals.negotiatedChoiceBinding ||
    signals.discardChoiceBinding ||
    signals.onPlayTagRemovalBinding
  )
    return "P2";
  if (
    signals.pendingDamage > 0 ||
    (signals.activeTags > 0 && signals.visibleTagPunish) ||
    signals.persistentHazardCounterRemovalAvailable ||
    signals.persistentHazardCounterFundingNeed !== undefined
  ) {
    return "P2";
  }
  if (
    (phase === "install_defense_support" &&
      (signals.nextCorpTurnTagProtectionActionIds?.length ||
        signals.nextCorpTurnCapacityInstallActionIds?.length)) ||
    (phase === "build_hand_buffer" &&
      signals.nextCorpTurnBufferTarget !== undefined &&
      signals.handSize < signals.nextCorpTurnBufferTarget)
  ) {
    return "P3";
  }
  if (signals.reactionReserveNeed) return "P3";
  if (phase === "negotiate_offer")
    return signals.negotiatedInitiatorLowPool ? "P3" : "P4";
  if (
    phase === "install_agenda_score_license" ||
    phase === "install_runner_trash_shield" ||
    phase === "install_runner_rip_counter_shield" ||
    phase === "install_score_bonus_interrupt"
  )
    return "P3";
  if ((signals.defenseSupportInstallActionIds?.length ?? 0) > 0) return "P4";
  return signals.handBufferPriorityClass;
}

function validRunnerDefenseFundingNeed(
  need: NonNullable<RunnerDefenseSignals["reactionReserveNeed"]>,
  stateVersion: number,
): boolean {
  return validRunnerDefenseCreditNeed(
    need,
    "runner-defense-reaction-reserve",
    stateVersion,
  );
}

function validRunnerTagClearFundingNeed(
  need: NonNullable<RunnerDefenseSignals["tagClearFundingNeed"]>,
  stateVersion: number,
): boolean {
  return validRunnerDefenseCreditNeed(
    need,
    "runner-defense-tag-clear-funding",
    stateVersion,
  );
}

function validRunnerDefenseCreditNeed(
  need: NonNullable<
    | RunnerDefenseSignals["reactionReserveNeed"]
    | RunnerDefenseSignals["tagClearFundingNeed"]
  >,
  needId: string,
  stateVersion: number,
): boolean {
  return (
    need.needId === needId &&
    need.parentPlanInstanceId === RUNNER_DEFENSE_PLAN_ID &&
    Number.isSafeInteger(need.targetCredits) &&
    Number.isSafeInteger(need.currentCreditsAtRevalidation) &&
    Number.isSafeInteger(need.gap) &&
    need.targetCredits >= 0 &&
    need.currentCreditsAtRevalidation >= 0 &&
    need.gap > 0 &&
    need.gap === need.targetCredits - need.currentCreditsAtRevalidation &&
    need.actionIds.length > 0 &&
    need.revalidation.stateVersion === stateVersion &&
    need.revalidation.status === "defense_parent_open"
  );
}

type PlanRouteStepCapability = PlanMaterialization["step"]["capability"];

function validPersistentHazardCounterFundingNeed(
  need: NonNullable<RunnerDefenseSignals["persistentHazardCounterFundingNeed"]>,
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  const quote = runnerPersistentHazardCounterFundingQuotes(input).find(
    (q) => q.counterType === need.counterType,
  );
  return (
    need.needId === "runner-defense-persistent-hazard-counter-funding" &&
    need.parentPlanInstanceId === RUNNER_DEFENSE_PLAN_ID &&
    quote !== undefined &&
    quote.observedAmount === need.observedAmount &&
    quote.credits === need.targetCredits &&
    Number.isSafeInteger(need.targetCredits) &&
    Number.isSafeInteger(need.gap) &&
    need.currentCreditsAtRevalidation === input.playerView.own.credits &&
    need.gap > 0 &&
    need.gap === need.targetCredits - need.currentCreditsAtRevalidation &&
    need.revalidation.stateVersion === input.playerView.stateVersion &&
    need.revalidation.status === "defense_parent_open" &&
    input.playerView.own.clicks > 0 &&
    need.actionIds.length > 0 &&
    new Set(need.actionIds).size === need.actionIds.length &&
    need.actionIds.every(
      (id) =>
        input.legalActions.some(
          (action) =>
            action.actionId === id &&
            action.side === "runner" &&
            action.expiresAtStateVersion === input.playerView.stateVersion,
        ) && candidates.some((candidate) => candidate.actionId === id),
    )
  );
}
