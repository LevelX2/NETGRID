import {
  CapabilityIdentityError,
  planningCardByDefinitionId,
  parseCanonicalCapabilityId,
} from "@netgrid/cards/planning";
import { validateRunnerNormalMaintenancePreparationQuote } from "../../actions/runner-normal-maintenance-preparation-facts";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { RunnerRunWindowSignal } from "../../plans/runner-tactical-plan-contracts";
import type { RunnerDefenseSignals } from "./defense-types";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import { runnerRunHasExactUrgency } from "../../run-analysis/runner-plan-run-funding";
import { runnerDrawTaxLiabilityProjection } from "../../runtime/runner-draw-tax-liability-score";
import { runnerDrawProjectionFor } from "../../actions/action-economy-projection";
import { runnerNextCorpTurnThreat } from "./next-corp-turn-punish";
import { sanitizeRunnerTagActionQuote } from "../../actions/runner-tag-receipt-quote";
import { runnerCoveredRunQuotaRemovalActionIds } from "./run-quota-removal";

export function runnerDefenseSupportDispositions(
  defense: RunnerDefenseSignals,
  candidates: readonly ActionSemanticCandidate[],
  optionalProgramTrashInstallDispositionActionIds: ReadonlySet<string>,
): PlanActionDisposition[] {
  const result: PlanActionDisposition[] = [];
  const add = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) =>
    result.push({
      actionId,
      ownerModuleId,
      evidenceCode,
      disposition: "explicitly_nonproductive",
    });
  for (const actionId of defense.defenseSupportRejectedInstallActionIds ?? []) {
    if (
      optionalProgramTrashInstallDispositionActionIds.has(actionId) ||
      defense.deferredTagRemovalPreparations?.some(
        (preparation) =>
          preparation.actionId === actionId && preparation.removableTags > 0,
      )
    ) {
      continue;
    }
    add(
      actionId,
      "runner.defense_and_recovery",
      "runner_defense_support_install_deferred_no_current_need_or_constraint",
    );
  }
  if ((defense.defenseSupportInstallActionIds?.length ?? 0) > 0) {
    for (const candidate of candidates) {
      const evidenceCode =
        candidate.semanticActionType === "tag.remove"
          ? "runner_tag_removal_deferred_for_defense_support_install"
          : candidate.semanticActionType === "counter.remove_trace_tag" ||
              candidate.semanticActionType === "counter.remove_runner_hazard"
            ? "runner_persistent_hazard_counter_deferred_for_defense_support_install"
            : undefined;
      if (!evidenceCode) {
        continue;
      }
      add(candidate.actionId, "runner.defense_and_recovery", evidenceCode);
    }
  }
  return result;
}

/**
 * A normal native repair can restore a dedicated damage response without
 * producing cards, cash or an executable prevention action now. Classify that
 * obligation in Defense, not as a generic disposition for repair_card.
 */
export function runnerPreventionOnlyRepairDispositions(
  input: AiDecisionInput,
  alreadyOwned: ReadonlySet<string>,
): PlanActionDisposition[] {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    view.run ||
    view.timingPoint !== "runner_action.main"
  )
    return [];
  return input.legalActions.flatMap((action) => {
    if (
      action.type !== "repair_card" ||
      !actionMatchesCurrentDecision(input, action) ||
      alreadyOwned.has(action.actionId) ||
      action.payload?.cardId !== action.source
    )
      return [];
    const card = view.own.rig?.find((c) => c.instanceId === action.source);
    const engine =
      card?.definitionId === undefined
        ? undefined
        : planningCardByDefinitionId(card.definitionId)?.engine;
    if (
      !card?.known ||
      !card.maintenance ||
      card.owner !== "runner" ||
      card.controller !== "runner" ||
      !engine?.maintenance ||
      !engine.damagePreventionSources?.length ||
      Object.keys(engine).some(
        (key) =>
          ![
            "schemaVersion",
            "characteristics",
            "maintenance",
            "damagePreventionSources",
          ].includes(key),
      )
    )
      return [];
    const quote = validateRunnerNormalMaintenancePreparationQuote(action);
    if (
      !quote?.complete ||
      quote.mode !== "normal_repair" ||
      quote.options.length > 0 ||
      quote.fundingOptions.length > 0
    )
      return [];
    const threat = runnerDamageThreatAssessment(input).flatlineRisk;
    const pendingDamageDemand =
      threat.activeDamageSourceCount > 0 ||
      threat.level === "confirmed" ||
      threat.level === "critical";
    return [
      {
        actionId: action.actionId,
        ownerModuleId: "runner.defense_and_recovery" as const,
        disposition: pendingDamageDemand
          ? ("assessment_unknown" as const)
          : ("explicitly_nonproductive" as const),
        evidenceCode: pendingDamageDemand
          ? "runner_prevention_repair_without_bound_after_repair_damage_quote"
          : "runner_prevention_repair_deferred_without_current_damage_demand",
      },
    ];
  });
}

export function runnerDefenseSafetyDispositions(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  signals: RunnerDefenseSignals;
  runWindows: readonly RunnerRunWindowSignal[];
  runTargets: readonly RunnerRunTargetEvaluation[];
  terminalActionIds: ReadonlySet<string>;
  alreadyClassifiedActionIds: ReadonlySet<string>;
}): PlanActionDisposition[] {
  const {
    input,
    candidates,
    signals,
    runWindows,
    runTargets,
    terminalActionIds,
    alreadyClassifiedActionIds,
  } = params;
  const result: PlanActionDisposition[] = [];
  const add = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) =>
    result.push({
      actionId,
      ownerModuleId,
      evidenceCode,
      disposition: "explicitly_nonproductive",
    });
  const preserveKnownDrawBuffer =
    signals.nextCorpTurnGripPreservation === true &&
    runnerNextCorpTurnThreat(input)?.keepKnownDrawBuffer === true;
  result.push(
    ...runnerImmediateTagDamageDispositions(input, alreadyClassifiedActionIds),
  );
  if (
    signals.optionalRunEnablesNextCorpPunish ||
    signals.nextCorpTurnGripPreservation
  ) {
    for (const candidate of candidates) {
      const id = candidate.actionId;
      if (
        alreadyClassifiedActionIds.has(id) ||
        terminalActionIds.has(id) ||
        signals.nextCorpTurnTagProtectionActionIds?.includes(id) ||
        (signals.defenseSupportInstallActionIds?.includes(id) &&
          !input.playerView.own.gripOrHq.some(
            (card) =>
              card.instanceId === candidate.sourceCardInstanceId &&
              (card.maxHandSizeBonus ?? 0) > 0,
          )) ||
        runWindows.some(
          (window) =>
            window.actionAssessments?.[id]?.binding ===
            "engine_restricted_run_sequence",
        )
      )
        continue;
      const targets = runTargets.filter((target) => target.actionId === id);
      if (targets.some((target) => runnerRunHasExactUrgency(input, target)))
        continue;
      if (
        signals.optionalRunEnablesNextCorpPunish &&
        targets.some(
          (target) =>
            target.recommendation === "run_if_free" ||
            target.runCommitment === "probe_only" ||
            target.accessPayoff === "known_low_value",
        )
      ) {
        add(
          id,
          "runner.defense_and_recovery",
          "runner_optional_run_would_enable_known_next_corp_turn_flatline",
        );
      } else if (
        preserveKnownDrawBuffer &&
        targets.some((target) => target.accessPayoff === "unknown")
      ) {
        add(
          id,
          "runner.defense_and_recovery",
          "runner_optional_run_would_risk_known_next_corp_turn_hand_buffer",
        );
      } else if (
        runnerNextCorpTurnGripBlocksAction(input, candidate, signals)
      ) {
        add(
          id,
          "runner.defense_and_recovery",
          "runner_last_action_would_lose_next_corp_turn_hand_buffer",
        );
      }
    }
  }
  if (signals.forgoUnsafeRunCapacity) {
    for (const candidate of candidates) {
      if (candidate.semanticActionType !== "run.start") continue;
      if (
        runWindows.some(
          (signal) =>
            signal.actionAssessments?.[candidate.actionId]?.binding ===
            "engine_restricted_run_sequence",
        )
      ) {
        continue;
      }
      add(
        candidate.actionId,
        "runner.defense_and_recovery",
        "runner_restricted_run_capacity_below_required_hand_buffer",
      );
    }
  }
  for (const actionId of signals.confirmedDamageTaxedDrawActionIds ?? []) {
    if (alreadyClassifiedActionIds.has(actionId)) continue;
    add(
      actionId,
      "runner.defense_and_recovery",
      "runner_confirmed_damage_draw_tax_tag_unsafe",
    );
  }
  for (const candidate of candidates) {
    if (!candidate.actionTacticSignals.includes("survival.runner_cyber_psychosis") ||
        signals.cyberPsychosisRemovalValues?.[candidate.actionId] !== undefined ||
        alreadyClassifiedActionIds.has(candidate.actionId)) continue;
    add(candidate.actionId, "runner.defense_and_recovery",
      "runner_cyber_psychosis_removal_would_sacrifice_necessary_hardware");
  }
  const prioritizeTagClear =
    signals.activeTags > 0 &&
    (signals.tagClearFundingNeed !== undefined ||
      candidates.some(
        (candidate) => candidate.semanticActionType === "tag.remove",
      ));
  if (prioritizeTagClear) {
    for (const candidate of candidates) {
      if (
        candidate.semanticActionType !== "counter.remove_trace_tag" &&
        candidate.semanticActionType !== "counter.remove_runner_hazard"
      ) {
        continue;
      }
      add(
        candidate.actionId,
        "runner.defense_and_recovery",
        "runner_persistent_hazard_counter_deferred_until_active_tag_removed",
      );
    }
  }
  if (!prioritizeTagClear) {
    const handBufferCandidates = candidates.filter(candidate =>
      signals.handBufferActionIds?.includes(candidate.actionId));
    for (const actionId of runnerCoveredRunQuotaRemovalActionIds(input, handBufferCandidates)) {
      if (alreadyClassifiedActionIds.has(actionId)) continue;
      add(
        actionId,
        "runner.defense_and_recovery",
        "runner_run_quota_removal_deferred_with_nonlethal_quota_and_ordinary_route",
      );
    }
  }
  return result;
}

/** Immediate receipt safety remains with the existing Defense owner. */
export function runnerImmediateTagDamageDispositions(
  input: AiDecisionInput,
  classified: ReadonlySet<string>,
): PlanActionDisposition[] {
  return input.legalActions.flatMap<PlanActionDisposition>((action) => {
    const quote = sanitizeRunnerTagActionQuote(action);
    if (classified.has(action.actionId)) return [];
    const source = [
      ...input.playerView.own.gripOrHq,
      ...(input.playerView.own.rig ?? []),
    ].find((c) => c.known && c.instanceId === action.source);
    const ability =
      source?.definitionId &&
      planningCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
        (a) => a.capabilityKey === action.payload?.cardImplementationAbilityKey,
      );
    const receiptRelevant =
      input.playerView.runnerTagReceiptDamageQuote?.packets.length &&
      ability &&
      "effects" in ability &&
      ability.effects?.some(
        (e) => e.kind === "add_tags" && e.recipient === "runner",
      );
    if (!quote)
      return receiptRelevant
        ? [
            {
              actionId: action.actionId,
              ownerModuleId: "runner.defense_and_recovery",
              disposition: "assessment_unknown",
              evidenceCode: "runner_tag_receipt_projection_missing",
            },
          ]
        : [];
    if (!source || source.definitionId !== quote.sourceDefinitionId)
      throw Error("runner_tag_action_quote_current_source_invalid");
    if (!quote.complete)
      return [
        {
          actionId: action.actionId,
          ownerModuleId: "runner.defense_and_recovery" as const,
          disposition: "assessment_unknown" as const,
          evidenceCode: `runner_tag_receipt_projection_unknown:${quote.reason}`,
        },
      ];
    return quote.allOutcomesFlatline
      ? [
          {
            actionId: action.actionId,
            ownerModuleId: "runner.defense_and_recovery" as const,
            disposition: "explicitly_nonproductive" as const,
            evidenceCode: "runner_immediate_tag_receipt_flatline",
          },
        ]
      : [];
  });
}

export function runnerNextCorpTurnGripBlocksAction(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  signals: RunnerDefenseSignals,
): boolean {
  return (
    signals.nextCorpTurnGripPreservation === true &&
    signals.nextCorpTurnBufferTarget !== undefined &&
    signals.handSize + handDeltaForVoluntaryAction(input, candidate) <
      signals.nextCorpTurnBufferTarget
  );
}

function handDeltaForVoluntaryAction(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): number {
  const sourceInGrip = input.playerView.own.gripOrHq.some(
    (card) => card.instanceId === candidate.sourceCardInstanceId,
  );
  const handCardSpent =
    sourceInGrip &&
    (candidate.actionType === "install_card" ||
      candidate.actionType === "play_event")
      ? 1
      : 0;
  const projection = candidate.economyProjection;
  const action = input.legalActions.find(
    (legal) =>
      legal.actionId === candidate.actionId &&
      actionMatchesCurrentDecision(input, legal),
  );
  // An exact search-to-Grip play opens a mandatory one-card selection. The
  // native offer certifies a target exists. This move is outside draw taxes.
  const searchReturn =
    handCardSpent === 1 &&
    action !== undefined &&
    isBoundSingleSearchToGripPlay(input, candidate, action)
      ? 1
      : 0;
  const safeDraw =
    projection !== undefined &&
    (candidate.semanticActionType === "draw.card" ||
      projection.timing === "immediate") &&
    projection.reliability === "guaranteed"
      ? ((action && runnerDrawProjectionFor(action)?.projectedNetHandDelta) ??
        projection.netHandDelta + projection.cardsConsumed)
      : 0;
  let selfDamage = 0;
  for (const cost of candidate.costProfile.selfDamage ?? []) {
    if (
      typeof cost.amount !== "number" ||
      !Number.isSafeInteger(cost.amount) ||
      cost.amount < 0
    )
      return -Infinity;
    selfDamage += cost.amount;
  }
  if (safeDraw <= 0) return searchReturn - handCardSpent - selfDamage;
  return (
    (action &&
    runnerDrawTaxLiabilityProjection(input, action, candidate)
      .projectedTagsAdded === 0
      ? safeDraw
      : 0) -
    handCardSpent -
    selfDamage
  );
}

function isBoundSingleSearchToGripPlay(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): boolean {
  const { sourceCardInstanceId, sourceDefinitionId, abilityId, abilityKey } =
    candidate;
  if (
    action.type !== "play_event" ||
    action.source !== sourceCardInstanceId ||
    candidate.abilityBindingMethod !== "canonical_capability_id" ||
    !sourceDefinitionId ||
    !abilityKey ||
    typeof abilityId !== "number" ||
    action.abilityRef?.sourceCardInstanceId !== sourceCardInstanceId ||
    action.abilityRef?.sourceAbilityId !== abilityId ||
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.known &&
        card.instanceId === sourceCardInstanceId &&
        card.definitionId === sourceDefinitionId,
    )
  ) {
    return false;
  }
  try {
    const capability = parseCanonicalCapabilityId(abilityId);
    if (
      capability.cardDefinitionId !== sourceDefinitionId ||
      capability.capabilityKey !== abilityKey
    )
      return false;
  } catch (error) {
    if (error instanceof CapabilityIdentityError) return false;
    throw error;
  }
  const ability = planningCardByDefinitionId(
    sourceDefinitionId,
  )?.engine.abilities?.find((entry) => entry.capabilityKey === abilityKey);
  return (
    ability?.kind === "on_play" &&
    ability.effects.length === 1 &&
    (ability.effects[0]?.kind === "search_stack_to_grip" ||
      ability.effects[0]?.kind === "search_trash_to_grip")
  );
}
