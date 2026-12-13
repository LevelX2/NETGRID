import {
  corpStructuredIceSupportAssessment,
  corpSupportRetainsFundedIce,
} from "./corp-structured-ice-support";
import {
  additionalLeaseFits,
  hasActiveCentralStop,
} from "./central-installment-budget";
import { centralStopPreservesSavingActions } from "./central-counter-exposure";
import { corpIceRezReservePreparationAssessment } from "./ice-rez-reserve-preparation";
import {
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  isRemoteServerId,
  type AiDecisionInput,
  type VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentCorpPlaybook, termBudget } from "../../corp-deck-playbook";
import { actionHasConditionalDefenseFollowupQuotePayload } from "../../actions/conditional-defense-followup-quote";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { type CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { type CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import {
  actionIceRezSupportLiability,
  boundOperationFreeRezQuote,
  corpIceRezSupportTargetHasNoCurrentEffect,
  definitionHasActionIceRezSupport,
} from "./corp-defense-rez-support-facts";
import { assessCentralAccessReductionRez } from "./central-access-reduction-rez";
import { certifyCurrentTerminalHqStealTaxRez } from "./current-terminal-hq-steal-tax";
import { assessCorpPaidEncounterDefense } from "./corp-paid-encounter-defense";
import { assessEncounterStrengthPreparation } from "./encounter-strength-preparation";
import { assessMobileIceRunDefense } from "./mobile-ice-run-defense";
import { assessPostPassIceMoveDefense } from "./post-pass-ice-move-defense";
import { assessCorpTemporaryIceStrengthPulse } from "./corp-temporary-ice-strength-pulse";
import { corpPassTaxRezAssessment } from "../../runtime/corp-pass-tax-rez-assessment";
import { corpRootRezDiscountedIceAssessment } from "./corp-root-rez-discounted-ice";
import { corpRootRezTimingComponent } from "../../runtime/corp-scoreline/semantic-runtime-corp-score-ice-components";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import { nonNegativeActionCreditCost } from "../../runtime/action-cost";
import {
  isServerId,
  serverForInstalledCard,
  visibleKnownCardType,
} from "../../runtime/visible-action-facts";
import { visibleKnownAgendaOnServer } from "../../runtime/visible-server-agenda-facts";
import { visibleRunnerRunPathCreditBudgetForRig } from "../../visible-run-analysis";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import {
  CorpExactCardRezSupportAssessment,
  CorpRunDefenseAbilityAssessment,
} from "./defense-runtime-types";

export function corpVisibleHandHasActionIceRezSupport(
  input: AiDecisionInput,
): boolean {
  return input.playerView.own.gripOrHq.some(
    (card) =>
      card.known &&
      typeof card.definitionId === "number" &&
      definitionHasActionIceRezSupport(card.definitionId),
  );
}

export function corpIceRezSupportOperationSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  centralAllocation: CorpCentralDefenseAllocation | undefined,
  scoreProjects: readonly CorpScoreProjectSignal[],
): CorpDefenseSignal | undefined {
  if (
    candidate.actionType !== "play_operation" ||
    !candidate.sourceDefinitionId ||
    !definitionHasActionIceRezSupport(candidate.sourceDefinitionId)
  ) {
    return undefined;
  }
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  const targetIceInstanceId = action?.payload?.targetCardId;
  if (
    !action ||
    action.type !== "play_operation" ||
    typeof targetIceInstanceId !== "string"
  ) {
    return undefined;
  }
  const matches = input.playerView.servers.flatMap((server) =>
    server.ice
      .filter(
        (ice) =>
          ice.instanceId === targetIceInstanceId &&
          ice.known &&
          ice.type === "ice" &&
          !ice.rezzed,
      )
      .map((ice) => ({ ice, serverId: server.id })),
  );
  if (matches.length !== 1) return undefined;
  const { ice, serverId } = matches[0]!;
  if (corpIceRezSupportTargetHasNoCurrentEffect(input, ice, serverId, action)) {
    return undefined;
  }
  const centralEvidence =
    (serverId === "hq" || serverId === "rd") &&
    centralAllocation?.status === "known"
      ? centralAllocation.evidence[serverId]
      : undefined;
  const urgentCentralDefense =
    centralEvidence !== undefined &&
    (centralEvidence.threat === "acute" ||
      centralEvidence.threat === "terminal" ||
      centralEvidence.recentSuccessfulAccessRunnerTurns > 0);
  if (!urgentCentralDefense) return undefined;
  const quote = ice.effectiveRezCostQuote;
  if (
    quote?.complete !== true ||
    typeof quote.finalCredits !== "number" ||
    !Number.isSafeInteger(quote.finalCredits) ||
    quote.finalCredits <= input.playerView.own.credits
  ) {
    return undefined;
  }
  const creditCost = candidate.costProfile.creditCost;
  const clickCost = candidate.costProfile.clickCost;
  if (
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length > 0 ||
    typeof creditCost !== "number" ||
    !Number.isSafeInteger(creditCost) ||
    creditCost < 0 ||
    creditCost >= quote.finalCredits ||
    creditCost > input.playerView.own.credits ||
    typeof clickCost !== "number" ||
    !Number.isSafeInteger(clickCost) ||
    clickCost <= 0 ||
    clickCost > input.playerView.own.clicks
  ) {
    return undefined;
  }
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      candidate,
      serverId,
      scoreProjects,
      "P3",
    ).preservesReserve
  ) {
    return undefined;
  }
  const liability = actionIceRezSupportLiability(candidate.sourceDefinitionId);
  if (!liability) return undefined;
  const relief = quote.finalCredits - creditCost;
  const liabilityKind = liability;
  let duration = 0;
  let value = 130 + relief * 3;
  if (liability === "temporary") {
    const xValue = action.payload?.xValue;
    if (
      typeof xValue !== "number" ||
      !Number.isSafeInteger(xValue) ||
      xValue < 1
    ) {
      return undefined;
    }
    duration = xValue;
    value = 125 + relief * 3 - Math.abs(xValue - 3) * 8;
  } else if (liability === "installment") {
    duration = quote.finalCredits;
    const available = input.playerView.own.credits - creditCost;
    const budget = termBudget(input, available, duration);
    if (
      currentCorpPlaybook(input)?.reuseFinancedFort &&
      hasActiveCentralStop(input, serverId)
    )
      return undefined;
    if (
      !additionalLeaseFits(
        input,
        serverId,
        available,
        duration,
        centralEvidence.threat === "terminal",
      )
    ) {
      if (creditCost !== 0 || !action.payload?.operationFreeRezRunQuoteJson)
        return undefined;
      const post = boundOperationFreeRezQuote(input, action);
      if (
        !post?.complete ||
        post.cardId !== ice.instanceId ||
        post.targetServerId !== serverId ||
        !centralStopPreservesSavingActions(
          input,
          serverId,
          centralEvidence,
          ice,
          post.effectiveRunQuote,
          duration,
          clickCost,
        )
      )
        return undefined;
    }
    // A previous access alone is not a reason to commit the last development
    // credit to a second lease once the agenda has left the central.
    if (
      budget.contracts > 1 &&
      budget.creditsAfter === 0 &&
      centralEvidence?.threat === "none" &&
      centralEvidence.expectedAgendaLoss.numerator === 0 &&
      input.playerView.own.agendaPoints > 0 &&
      currentCorpPlaybook(input)?.reuseFinancedFort &&
      input.playerView.servers.some(
        (s) =>
          isRemoteServerId(s.id) &&
          s.ice.some((c) => c.rezzed && c.counters?.term) &&
          s.root.some(
            (c) =>
              c.known &&
              c.type === "agenda" &&
              input.legalActions.some(
                (a) => a.type === "advance_card" && a.source === c.instanceId,
              ),
          ),
      )
    )
      return undefined;
    value = 120 + relief * 2 - Math.min(8, quote.finalCredits);
  }
  return {
    kind: "generic",
    defenseId: `rez-support:${serverId}:${targetIceInstanceId}:${candidate.actionId}`,
    serverId,
    phase: "activate_run_defense",
    sourceDefinitionIds: [candidate.sourceDefinitionId],
    actionIds: [candidate.actionId],
    targetIceInstanceId,
    urgent: true,
    value,
    evidenceCode: `corp_revalidated_ice_rez_support:${serverId}:${liabilityKind}:duration_${duration}:direct_gap_${quote.finalCredits - input.playerView.own.credits}:action_cost_${creditCost}`,
  };
}

export function corpPostPassIceLifecycleDefenseSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpDefenseSignal | undefined {
  if (
    candidate.actionType !== "continue_run" ||
    candidate.semanticActionType !== "run.continue"
  ) {
    return undefined;
  }
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  const sourceDefinitionId = action?.payload?.sourceDefinitionId;
  const serverId = action?.payload?.serverId;
  const decision = action?.payload?.decision;
  const paymentAmount = action?.payload?.paymentAmount;
  const creditCost = action ? nonNegativeActionCreditCost(action) : undefined;
  if (
    action?.type !== "continue_run" ||
    action.side !== "corp" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.payload?.corpPostPassIceAbility !== "return_passed_ice_to_hq" ||
    typeof action.payload.postPassIceTrashedUnlessReturned !== "boolean" ||
    typeof action.source !== "string" ||
    action.source.length === 0 ||
    typeof sourceDefinitionId !== "number" ||
    sourceDefinitionId <= 0 ||
    typeof serverId !== "string" ||
    !isServerId(serverId) ||
    !(
      (decision === "pay" &&
        typeof paymentAmount === "number" &&
        Number.isSafeInteger(paymentAmount) &&
        paymentAmount > 0 &&
        creditCost === paymentAmount) ||
      (decision === "return_to_hq" &&
        paymentAmount === undefined &&
        creditCost === 0) ||
      (decision === "decline" &&
        paymentAmount === undefined &&
        creditCost === 0)
    )
  ) {
    return undefined;
  }
  return {
    kind: "generic",
    defenseId: `post-pass-ice-lifecycle:${action.source}:${serverId}`,
    serverId,
    phase: "resolve_post_pass_ice_lifecycle",
    sourceDefinitionIds: [sourceDefinitionId],
    actionIds: [action.actionId],
    targetIceInstanceId: action.source,
    urgent: true,
    value: 1,
    evidenceCode: `corp_post_pass_ice_lifecycle:${sourceDefinitionId}:${serverId}:temporary:${action.payload.postPassIceTrashedUnlessReturned}:${decision}`,
  };
}

export function corpRezEstablishesPersistentDefenseSupport(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
): boolean {
  if (!candidate.sourceDefinitionId) return false;
  const hint = AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId);
  const isExplicitDefenseSupport =
    hint?.roles?.includes("run_defense") === true &&
    hint?.planRoles?.includes("remote_upgrade_rez_support") === true;
  if (!isExplicitDefenseSupport) return false;
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === serverId,
  );
  return corpSupportRetainsFundedIce(
    input,
    candidate,
    server ? [server] : [],
    1,
  );
}

export function corpRunDefenseAbilityAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpRunDefenseAbilityAssessment | undefined {
  const legalAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  if (!legalAction)
    throw new PlanResolutionFailure("stale_or_future_action_reference", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the run-defense assessment to the current exact LegalAction.",
    });
  const strengthPulse = assessCorpTemporaryIceStrengthPulse(input, legalAction);
  if (strengthPulse) return strengthPulse;
  const mobileDefense = assessMobileIceRunDefense(input, legalAction);
  if (mobileDefense) return mobileDefense;
  const postPassDefense = assessPostPassIceMoveDefense(input, legalAction);
  if (postPassDefense) return postPassDefense;
  const paidEncounterDefense = assessCorpPaidEncounterDefense(
    input,
    legalAction,
  );
  if (paidEncounterDefense) return paidEncounterDefense;
  if (
    candidate.semanticActionType === "run.end_by_corp" &&
    legalAction.side === "corp" &&
    legalAction.type === "activated_card_ability" &&
    legalAction.expiresAtStateVersion === input.playerView.stateVersion &&
    legalAction.payload?.cardImplementationEffectKind === "end_run" &&
    legalAction.targetRequirements.length === 0 &&
    (legalAction.choiceRequirements?.length ?? 0) === 0 &&
    input.playerView.run
  ) {
    return {
      productive: true,
      serverId: input.playerView.run.attackedServerId,
      value: 1_000,
      evidenceCode: `engine_certified_activated_end_run:${input.playerView.run.attackedServerId}:${candidate.actionId}`,
    };
  }
  const isRunCreditReserve =
    legalAction.side === "corp" &&
    legalAction.type === "activated_card_ability" &&
    legalAction.expiresAtStateVersion === input.playerView.stateVersion &&
    legalAction.payload?.cardImplementationAbilityKey ===
      "during_run_discard_for_two_run_credits";
  if (isRunCreditReserve) {
    const run = input.playerView.run;
    const serverId = run?.attackedServerId ?? "unknown";
    const currentCredits = input.playerView.own.credits;
    const server = input.playerView.servers.find((s) => s.id === serverId);
    const ice =
      run?.position?.kind === "ice" &&
      run.position.serverId === serverId &&
      Number.isSafeInteger(run.position.iceIndex)
        ? server?.ice[run.position.iceIndex]
        : undefined;
    const quote = ice?.effectiveRezCostQuote;
    // Unaffordable rezzes have no LegalAction yet. The current installed ICE
    // still has an Engine cost quote; use that bound fact to admit its funding.
    const currentRezCosts =
      input.playerView.timingPoint === "run.approach_ice" &&
      ice?.known === true &&
      !ice.rezzed &&
      quote?.context === "installed" &&
      quote.complete === true &&
      quote.costKind === "fixed" &&
      quote.cardId === ice.instanceId &&
      quote.targetServerId === serverId &&
      quote.projectedServerId === serverId &&
      quote.expiresAtStateVersion === input.playerView.stateVersion &&
      quote.mandatoryAdditionalCosts.agendaPoints === 0 &&
      isFiniteNonNegativeInteger(quote.finalCredits)
        ? [quote.finalCredits]
        : [];
    const exactFundingGap = currentRezCosts
      .map((rezCost) => rezCost - currentCredits)
      .filter((gap) => gap > 0 && gap <= 2)
      .sort((left, right) => left - right)[0];
    if (exactFundingGap !== undefined) {
      return {
        productive: true,
        serverId,
        value: 200 + exactFundingGap,
        evidenceCode: `corp_temporary_run_credits_close_current_rez_gap:${serverId}:${exactFundingGap}:${candidate.actionId}`,
      };
    }
    return {
      productive: false,
      serverId,
      value: 0,
      evidenceCode:
        currentRezCosts.length > 0 &&
        currentRezCosts.every((rezCost) => rezCost <= currentCredits)
          ? `corp_temporary_run_credits_have_no_current_defense_funding_gap:${serverId}:${candidate.actionId}`
          : `corp_temporary_run_credits_have_no_engine_bound_current_rez_gap:${serverId}:${candidate.actionId}`,
    };
  }
  if (!candidate.sourceDefinitionId) return undefined;
  const hint = AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId);
  const isFortIceSwap =
    hint?.effects?.some(
      (effect) =>
        effect.kind === "zone_shuffle" &&
        effect.scope === "hq" &&
        effect.target === "ice.corp_hq_runpath_insert" &&
        effect.timing === "during_run",
    ) === true && hint?.functionSignals?.includes("ice.corp_ice_swap") === true;
  if (!isFortIceSwap) return undefined;
  if (legalAction.payload?.abilityId !== "hq_ice_swap") return undefined;
  const sourceCardId = candidate.sourceCardInstanceId;
  const serverId = sourceCardId
    ? serverForInstalledCard(input, sourceCardId)
    : undefined;
  if (!serverId) {
    return {
      productive: false,
      serverId: "unknown",
      value: 0,
      evidenceCode:
        "corp_run_defense_ice_swap_source_not_bound_to_visible_fort",
    };
  }
  const run = input.playerView.run;
  if (
    !run ||
    run.attackedServerId !== serverId ||
    run.position?.kind !== "ice"
  ) {
    return {
      productive: false,
      serverId,
      value: 0,
      evidenceCode:
        "corp_run_defense_ice_swap_has_no_exact_current_fort_encounter",
    };
  }
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === serverId,
  );
  const currentIce = server?.ice[run.position.iceIndex];
  if (!currentIce || currentIce.rezzed === true) {
    return {
      productive: false,
      serverId,
      value: 0,
      evidenceCode:
        "corp_run_defense_ice_swap_has_no_unrezzed_exact_encounter_ice",
    };
  }
  return {
    productive: false,
    serverId,
    value: 0,
    evidenceCode: "corp_run_defense_ice_swap_has_no_engine_certified_rez_quote",
  };
}

export function corpFutureEncounterRezSupportAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  sourceCard: VisibleCard,
  serverId: string,
):
  | {
      productive: boolean;
      evidenceCode: string;
    }
  | undefined {
  const legalAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  if (!legalAction)
    throw new PlanResolutionFailure("stale_or_future_action_reference", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the future-encounter rez assessment to the current exact LegalAction.",
    });
  if (
    candidate.conditionalDefenseFollowupQuote ||
    actionHasConditionalDefenseFollowupQuotePayload(candidate)
  ) {
    return corpFortRunRezSupportAssessment(input, candidate, serverId);
  }
  if (!candidate.sourceDefinitionId) return undefined;
  const hint = AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId);
  const usesVisibleHqIceForFutureEncounter =
    hint?.effects?.some(
      (effect) =>
        effect.kind === "future_encounter_effect" &&
        effect.target === "ice.corp_hq_runpath_insert",
    ) === true;
  if (!usesVisibleHqIceForFutureEncounter) return undefined;
  if (
    candidate.sourceCardInstanceId === undefined ||
    serverForInstalledCard(input, candidate.sourceCardInstanceId) !== serverId
  )
    return {
      productive: false,
      evidenceCode:
        "corp_rez_future_encounter_support_source_not_bound_to_fort",
    };
  const timing = corpRootRezTimingComponent(input, legalAction, sourceCard);
  if (!timing || timing.value <= 0)
    return {
      productive: false,
      evidenceCode: timing
        ? `corp_rez_future_encounter_support_deferred:${timing.key}`
        : "corp_rez_future_encounter_support_has_no_relevant_run_window",
    };
  const hqIce = input.playerView.own.gripOrHq.filter(
    (card) => visibleKnownCardType(input, card) === "ice",
  );
  if (hqIce.length === 0)
    return {
      productive: false,
      evidenceCode: "corp_rez_future_encounter_support_has_no_visible_hq_ice",
    };
  return {
    productive: false,
    evidenceCode:
      "corp_rez_future_encounter_support_has_no_engine_certified_rez_quote",
  };
}

function corpFortRunRezSupportAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
): { productive: boolean; evidenceCode: string } {
  if (
    !candidate.sourceCardInstanceId ||
    serverForInstalledCard(input, candidate.sourceCardInstanceId) !== serverId
  ) {
    return {
      productive: false,
      evidenceCode:
        "corp_rez_fort_run_support_source_not_bound_to_successful_run_fort",
    };
  }
  const legalAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  if (!legalAction)
    throw new PlanResolutionFailure("stale_or_future_action_reference", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the fort-run rez-support assessment to the current exact LegalAction.",
    });
  const quote = candidate.conditionalDefenseFollowupQuote;
  const currentCredits = input.playerView.own.credits;
  const listedRezCredits = legalAction.costs.reduce(
    (sum, cost) => (cost.credits === undefined ? sum : sum + cost.credits),
    0,
  );
  if (
    candidate.legalActionRef.actionId !== candidate.actionId ||
    candidate.legalActionRef.actionType !== legalAction.type ||
    candidate.stateVersion !== input.playerView.stateVersion ||
    legalAction.source !== candidate.sourceCardInstanceId ||
    quote === undefined ||
    quote.sourceCardInstanceId !== candidate.sourceCardInstanceId ||
    quote.targetServerId !== serverId ||
    quote.stateVersion !== input.playerView.stateVersion ||
    quote.actionId !== candidate.actionId ||
    !isFiniteNonNegativeInteger(currentCredits) ||
    legalAction.costs.some(
      (cost) =>
        cost.credits !== undefined && !isFiniteNonNegativeInteger(cost.credits),
    ) ||
    !Number.isSafeInteger(listedRezCredits) ||
    quote.rezCredits !== listedRezCredits ||
    quote.totalCreditsPayable !== currentCredits >= quote.totalCredits
  ) {
    return {
      productive: false,
      evidenceCode:
        "corp_rez_fort_run_support_has_no_complete_consistent_engine_quote",
    };
  }
  if (!quote.hasOwnHqIce) {
    return {
      productive: false,
      evidenceCode: "corp_rez_fort_run_support_engine_quote_has_no_hq_ice",
    };
  }
  if (!quote.totalCreditsPayable) {
    return {
      productive: false,
      evidenceCode:
        "corp_rez_fort_run_support_engine_quote_total_credits_unpayable",
    };
  }
  return {
    productive: true,
    evidenceCode:
      quote.kind === CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND
        ? "corp_rez_fort_run_support_same_fort_run_with_affordable_temporary_hq_ice_encounter"
        : "corp_rez_fort_run_support_same_fort_run_with_affordable_hq_ice_install",
  };
}

export function corpExactCardRezSupportAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  sourceCard: VisibleCard,
  serverId: string,
): CorpExactCardRezSupportAssessment | undefined {
  const reserve = corpIceRezReservePreparationAssessment(
    input,
    candidate,
    serverId,
  );
  if (reserve) return reserve;
  if (
    candidate.sourceCardInstanceId !== sourceCard.instanceId ||
    serverForInstalledCard(input, sourceCard.instanceId) !== serverId
  ) {
    return undefined;
  }
  const discountedIce = corpRootRezDiscountedIceAssessment(
    input,
    candidate,
    serverId,
  );
  if (discountedIce) return discountedIce;
  const pulseAction = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const encounterStrength = assessEncounterStrengthPreparation(
    input,
    candidate,
    [],
  );
  if (encounterStrength) return encounterStrength;
  const strengthPulse =
    pulseAction && assessCorpTemporaryIceStrengthPulse(input, pulseAction);
  if (strengthPulse) return strengthPulse;
  const passTaxAssessment = corpPassTaxRezAssessment(
    input,
    candidate,
    sourceCard,
    serverId,
  );
  if (passTaxAssessment) return passTaxAssessment;
  const accessReduction = assessCentralAccessReductionRez(
    input,
    sourceCard,
    serverId,
  );
  if (accessReduction) return accessReduction;
  const hint = candidate.sourceDefinitionId
    ? AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId)
    : sourceCard.definitionId
      ? AI_HINTS_BY_CARD.get(sourceCard.definitionId)
      : undefined;
  const delaysAgendaAccess = hint?.effects?.some(
    (effect) =>
      effect.kind === "remote_protection" &&
      effect.scope === "fort" &&
      effect.timing === "on_access" &&
      effect.target === "access.corp_delayed_agenda_score",
  );
  if (delaysAgendaAccess) {
    const productive =
      pulseAction?.type === "rez_card" &&
      pulseAction.source === sourceCard.instanceId &&
      pulseAction.expiresAtStateVersion === input.playerView.stateVersion &&
      pulseAction.timingPoint === input.playerView.timingPoint &&
      pulseAction.payload?.rootRezDelaysAgendaAccess === true;
    return {
      productive,
      serverId,
      value: productive ? 180 : 0,
      evidenceCode: productive
        ? "corp_rez_defers_agenda_access_in_current_remote"
        : "corp_rez_has_no_current_delayed_agenda_access_quote",
    };
  }
  const exactAgendaStealTax =
    hint?.effects?.some(
      (effect) =>
        effect.kind === "run_tax" &&
        effect.scope === "accessed_card" &&
        effect.timing === "on_access" &&
        effect.target === "agenda_steal_cost" &&
        typeof effect.amount === "number" &&
        effect.amount > 0,
    ) === true &&
    (hint?.effects.some(
      (effect) =>
        effect.kind === "remote_protection" &&
        effect.scope === "fort" &&
        effect.timing === "persistent" &&
        effect.target === "remote.agenda_steal_tax",
    ) === true ||
      hint?.functionSignals?.includes("access.agenda_steal_tax") === true);
  if (exactAgendaStealTax) {
    const canContainAgenda =
      serverId === "rd"
        ? input.playerView.own.stackOrRdCount > 0
        : serverId === "hq"
          ? input.playerView.own.gripOrHq.some((card) => card.type === "agenda")
          : visibleKnownAgendaOnServer(input, serverId);
    if (!canContainAgenda) {
      return {
        productive: false,
        serverId,
        value: 0,
        evidenceCode:
          "corp_rez_agenda_steal_tax_has_no_accessible_agenda_on_exact_fort",
      };
    }
    const action = input.legalActions.find(
      (legalAction) => legalAction.actionId === candidate.actionId,
    );
    const timing = action
      ? corpRootRezTimingComponent(input, action, sourceCard)
      : undefined;
    if (!timing || timing.value <= 0) {
      const terminalTaxEvidence =
        action &&
        certifyCurrentTerminalHqStealTaxRez(input, action, sourceCard);
      if (terminalTaxEvidence) {
        return {
          productive: true,
          serverId,
          value: 180,
          blocksCurrentTerminalSteal: true,
          evidenceCode: terminalTaxEvidence,
        };
      }
      return {
        productive: false,
        serverId,
        value: 0,
        evidenceCode: `corp_rez_agenda_steal_tax_not_at_latest_relevant_window:${timing?.key ?? "missing_timing_quote"}`,
      };
    }
    return {
      productive: true,
      serverId,
      value: 180,
      evidenceCode:
        "corp_rez_agenda_steal_tax_protects_accessible_agenda_at_latest_relevant_window",
    };
  }
  const disablesVisibleStealthCreditsOnExactFort =
    hint?.quality?.hintReviewed === true &&
    hint.side === "corp" &&
    hint.effects?.some(
      (effect) =>
        effect.kind === "run_tax" &&
        effect.scope === "fort" &&
        effect.target === "run.corp_stealth_credit_lockout" &&
        effect.timing === "during_run",
    ) === true &&
    hint.functionSignals?.includes("run.corp_stealth_credit_lockout") === true;
  if (disablesVisibleStealthCreditsOnExactFort) {
    const run = input.playerView.run;
    if (!run || run.attackedServerId !== serverId) {
      return {
        productive: false,
        serverId,
        value: 0,
        evidenceCode: run
          ? "corp_rez_fort_stealth_credit_lockout_current_run_is_on_another_fort"
          : "corp_rez_fort_stealth_credit_lockout_has_no_current_run",
      };
    }
    const visibleCreditBudget = visibleRunnerRunPathCreditBudgetForRig(
      input.playerView.opponent.rig ?? [],
    );
    const blockedCredits = visibleCreditBudget.stealthNonNoisyIcebreakerCredits;
    if (blockedCredits <= 0) {
      return {
        productive: false,
        serverId,
        value: 0,
        evidenceCode:
          "corp_rez_fort_stealth_credit_lockout_has_no_visible_usable_stealth_credits",
      };
    }
    return {
      productive: true,
      serverId,
      value: 160,
      evidenceCode: `corp_rez_fort_stealth_credit_lockout_blocks_visible_credits:${blockedCredits}`,
    };
  }
  const structuredIceSupport = corpStructuredIceSupportAssessment(
    input,
    candidate,
    serverId,
    hint,
  );
  if (structuredIceSupport) return structuredIceSupport;
  const establishesFortWideIceStrengthSupport =
    hint?.effects?.some(
      (effect) =>
        effect.kind === "remote_protection" &&
        effect.scope === "ice" &&
        effect.target === "ice.corp_strength_support" &&
        effect.timing === "persistent",
    ) === true;
  if (establishesFortWideIceStrengthSupport) {
    const server = input.playerView.servers.find(
      (candidateServer) => candidateServer.id === serverId,
    );
    if (!server || server.ice.length === 0) {
      return {
        productive: false,
        serverId,
        value: 0,
        evidenceCode:
          "corp_rez_fort_ice_strength_support_has_no_ice_on_exact_fort",
      };
    }
    if (!corpSupportRetainsFundedIce(input, candidate, [server], 1)) {
      return {
        productive: false,
        serverId,
        value: 0,
        evidenceCode:
          "corp_rez_ice_strength_support_has_no_funded_target_after_payment",
      };
    }
    const run = input.playerView.run;
    if (!run) {
      return {
        productive: true,
        serverId,
        value: 120,
        evidenceCode:
          "corp_rez_establishes_persistent_exact_fort_ice_strength_support",
      };
    }
    const exactUpcomingEncounter =
      run.attackedServerId === serverId && run.position?.kind === "ice";
    return exactUpcomingEncounter
      ? {
          productive: true,
          serverId,
          value: 160,
          evidenceCode: "corp_rez_supports_current_exact_fort_ice_strength",
        }
      : {
          productive: false,
          serverId,
          value: 0,
          evidenceCode:
            run.attackedServerId === serverId
              ? "corp_rez_fort_ice_strength_support_has_no_upcoming_ice_encounter"
              : "corp_rez_fort_ice_strength_support_current_run_is_on_another_fort",
        };
  }
  return undefined;
}

export function corpConditionalRezSupportWithoutCurrentRouteEvidence(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  sourceCard: VisibleCard,
  scoreProjects: readonly CorpScoreProjectSignal[],
): string | undefined {
  if (!candidate.sourceDefinitionId) return undefined;
  const serverId = candidate.sourceCardInstanceId
    ? serverForInstalledCard(input, candidate.sourceCardInstanceId)
    : undefined;
  if (serverId) {
    const exactAssessment = corpExactCardRezSupportAssessment(
      input,
      candidate,
      sourceCard,
      serverId,
    );
    if (exactAssessment && !exactAssessment.productive) {
      return exactAssessment.evidenceCode;
    }
    if (
      exactAssessment?.productive === true &&
      !corpCardRoutePreservesScoreReserve(
        input,
        candidate,
        serverId,
        scoreProjects,
      ).preservesReserve
    ) {
      return "corp_rez_exact_card_support_breaks_score_reserve";
    }
  }
  const definition = planningCardFactsByDefinitionId(
    candidate.sourceDefinitionId,
  );
  if (definition?.mechanics.includes("ice_install_cost_mod_server"))
    return "corp_rez_fort_ice_discount_has_no_same_fort_install_route";
  const hint = AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId);
  if (
    hint?.effects?.some(
      (effect) =>
        effect.kind === "install_discount" &&
        effect.scope === "ice" &&
        effect.timing === "persistent",
    ) === true
  )
    return "corp_rez_ice_install_discount_has_no_engine_certified_post_rez_install_quote";
  if (
    hint?.effects?.some(
      (effect) =>
        effect.kind === "future_encounter_effect" &&
        effect.target === "ice.corp_hq_runpath_insert",
    ) === true
  ) {
    const futureEncounterServerId = candidate.sourceCardInstanceId
      ? serverForInstalledCard(input, candidate.sourceCardInstanceId)
      : undefined;
    if (!futureEncounterServerId)
      return "corp_rez_future_encounter_support_source_not_bound_to_fort";
    const assessment = corpFutureEncounterRezSupportAssessment(
      input,
      candidate,
      sourceCard,
      futureEncounterServerId,
    );
    return assessment?.productive ? undefined : assessment?.evidenceCode;
  }
  return undefined;
}
