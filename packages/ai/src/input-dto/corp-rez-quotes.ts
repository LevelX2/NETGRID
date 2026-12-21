import { sanitizeVisibleEffectiveIceRunQuote } from "../actions/visible-effective-ice-run-quote";
import {
  isCardDefinitionId,
  isRunId,
  type RunId,
  type VisibleCorpIcePostRezRunQuote,
  type VisibleCorpIceRezResourceExchangeQuote,
  type VisibleCorpRezCostQuote,
  type VisibleVariableCorpRezCostParameter,
} from "@netgrid/shared";
import {
  isPositiveSafeInteger,
  safeCreditTotal,
  optionalTrue,
  sanitizedCanonicalSubtypes,
  isExistingRunServerId,
  isPlainObjectRecord,
  isNonEmptyString,
  isNonNegativeSafeInteger,
  sanitizedCardDefinitionIds,
  modifierDefinitionIdListsAreDisjoint,
} from "./values";

export function sanitizeInstalledCorpIceRezResourceExchangeQuote(
  quote: Extract<
    VisibleCorpIceRezResourceExchangeQuote,
    { context: "installed" }
  >,
): VisibleCorpIceRezResourceExchangeQuote {
  const binding = {
    context: "installed" as const,
    cardId: quote.cardId,
    targetServerId: quote.targetServerId,
    projectedServerId: quote.projectedServerId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
  };
  if (!quote.complete) {
    if (!validCorpIceRezResourceExchangeIncompleteReason(quote.reason)) {
      return {
        ...binding,
        complete: false,
        reason: "visible_runner_break_projection_unknown",
      };
    }
    return {
      ...binding,
      complete: false,
      reason: quote.reason,
    };
  }
  if (
    quote.projectedServerId !== quote.targetServerId ||
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    !isNonNegativeSafeInteger(quote.hardEndTheRunSubroutineCount) ||
    quote.hardEndTheRunSubroutineCount <= 0
  ) {
    return {
      ...binding,
      complete: false,
      reason: "visible_runner_break_projection_unknown",
    };
  }
  if ("runnerBreakUnavailable" in quote) {
    if (
      quote.runnerBreakUnavailable?.reason !== "no_visible_eligible_breaker" ||
      quote.runnerBreakUnavailable.evidenceSource !==
        "engine_icebreaker_ability"
    ) {
      return {
        ...binding,
        complete: false,
        reason: "visible_runner_break_projection_unknown",
      };
    }
    return {
      ...binding,
      complete: true,
      hardEndTheRunSubroutineCount: quote.hardEndTheRunSubroutineCount,
      runnerBreakUnavailable: {
        reason: "no_visible_eligible_breaker",
        evidenceSource: "engine_icebreaker_ability",
      },
    };
  }
  if (
    !isNonNegativeSafeInteger(quote.runnerBreak.requiredCredits) ||
    !isNonNegativeSafeInteger(quote.runnerBreak.pumpCredits) ||
    !isNonNegativeSafeInteger(quote.runnerBreak.breakCredits) ||
    quote.runnerBreak.requiredCredits !==
      quote.runnerBreak.pumpCredits + quote.runnerBreak.breakCredits ||
    !isNonNegativeSafeInteger(quote.runnerBreak.breakUses) ||
    quote.runnerBreak.breakUses <= 0 ||
    !isNonNegativeSafeInteger(quote.runnerBreak.normalCreditsRequired) ||
    !isNonNegativeSafeInteger(quote.runnerBreak.nonNormalRunCreditsApplied) ||
    quote.runnerBreak.requiredCredits !==
      quote.runnerBreak.normalCreditsRequired +
        quote.runnerBreak.nonNormalRunCreditsApplied ||
    quote.runnerBreak.paymentEvidenceSource !== "engine_icebreaker_ability" ||
    quote.runnerBreak.consumedCards.some(
      (card) =>
        card.kind !== "trash_at_run_end_after_break" ||
        card.evidenceSource !== "engine_icebreaker_ability" ||
        card.cardId !== quote.runnerBreak.breakerCardId ||
        card.definitionId !== quote.runnerBreak.breakerDefinitionId,
    ) ||
    (quote.runnerBreak.randomConsequences ?? []).some(
      (consequence) =>
        consequence.kind !== "post_encounter_self_trash_check" ||
        consequence.evidenceSource !== "engine_icebreaker_ability" ||
        consequence.cardId !== quote.runnerBreak.breakerCardId ||
        consequence.definitionId !== quote.runnerBreak.breakerDefinitionId ||
        !isNonNegativeSafeInteger(consequence.numerator) ||
        consequence.numerator <= 0 ||
        !isNonNegativeSafeInteger(consequence.denominator) ||
        consequence.denominator <= 0 ||
        consequence.numerator > consequence.denominator,
    )
  ) {
    return {
      ...binding,
      complete: false,
      reason: "visible_runner_break_projection_unknown",
    };
  }
  return {
    ...binding,
    complete: true,
    hardEndTheRunSubroutineCount: quote.hardEndTheRunSubroutineCount,
    runnerBreak: {
      breakerCardId: quote.runnerBreak.breakerCardId,
      breakerDefinitionId: quote.runnerBreak.breakerDefinitionId,
      requiredCredits: quote.runnerBreak.requiredCredits,
      pumpCredits: quote.runnerBreak.pumpCredits,
      breakCredits: quote.runnerBreak.breakCredits,
      breakUses: quote.runnerBreak.breakUses,
      normalCreditsRequired: quote.runnerBreak.normalCreditsRequired,
      nonNormalRunCreditsApplied: quote.runnerBreak.nonNormalRunCreditsApplied,
      canPayFromCurrentCredits: quote.runnerBreak.canPayFromCurrentCredits,
      paymentEvidenceSource: "engine_icebreaker_ability",
      consumedCards: quote.runnerBreak.consumedCards.map((card) => ({
        cardId: card.cardId,
        definitionId: card.definitionId,
        kind: "trash_at_run_end_after_break" as const,
        evidenceSource: "engine_icebreaker_ability" as const,
      })),
      ...((quote.runnerBreak.randomConsequences?.length ?? 0) > 0
        ? {
            randomConsequences: quote.runnerBreak.randomConsequences!.map(
              (consequence) => ({
                cardId: consequence.cardId,
                definitionId: consequence.definitionId,
                kind: "post_encounter_self_trash_check" as const,
                numerator: consequence.numerator,
                denominator: consequence.denominator,
                evidenceSource: "engine_icebreaker_ability" as const,
              }),
            ),
          }
        : {}),
    },
  };
}

function validCorpIceRezResourceExchangeIncompleteReason(
  value: unknown,
): value is Extract<
  VisibleCorpIceRezResourceExchangeQuote,
  { complete: false }
>["reason"] {
  return (
    value === "not_current_approached_ice" ||
    value === "current_encounter_bypassed" ||
    value === "effective_run_projection_unavailable" ||
    value === "no_hard_end_the_run_subroutine" ||
    value === "unsupported_encounter_cost_projection" ||
    value === "visible_runner_break_projection_unknown"
  );
}

export function sanitizeInstalledCorpRezCostQuote(
  quote: Extract<VisibleCorpRezCostQuote, { context: "installed" }>,
): VisibleCorpRezCostQuote {
  const binding = {
    context: "installed" as const,
    cardId: quote.cardId,
    targetServerId: quote.targetServerId,
    projectedServerId: quote.projectedServerId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
  };
  if (!quote.complete) return { ...binding, complete: false };
  const reductionSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.reductionSourceDefinitionIds,
    { allowRepeats: true },
  );
  const increaseSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.increaseSourceDefinitionIds,
    { allowRepeats: true },
  );
  const modifiersValid =
    (quote.reductionSourceDefinitionIds === undefined ||
      reductionSourceDefinitionIds !== undefined) &&
    (quote.increaseSourceDefinitionIds === undefined ||
      increaseSourceDefinitionIds !== undefined) &&
    modifierDefinitionIdListsAreDisjoint(
      reductionSourceDefinitionIds,
      increaseSourceDefinitionIds,
    );
  if (
    quote.projectedServerId !== quote.targetServerId ||
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    !isNonNegativeSafeInteger(quote.baseCredits) ||
    !isNonNegativeSafeInteger(quote.finalCredits) ||
    !isNonNegativeSafeInteger(quote.mandatoryAdditionalCosts?.agendaPoints) ||
    !modifiersValid ||
    (reductionSourceDefinitionIds === undefined &&
      increaseSourceDefinitionIds === undefined &&
      quote.finalCredits !== quote.baseCredits)
  ) {
    return { ...binding, complete: false };
  }
  const common = {
    ...binding,
    complete: true as const,
    baseCredits: quote.baseCredits,
    finalCredits: quote.finalCredits,
    mandatoryAdditionalCosts: {
      agendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
    },
    ...(reductionSourceDefinitionIds ? { reductionSourceDefinitionIds } : {}),
    ...(increaseSourceDefinitionIds ? { increaseSourceDefinitionIds } : {}),
  };
  if (quote.costKind === "fixed") {
    return { ...common, costKind: "fixed" };
  }
  const variableParameter = sanitizeVisibleVariableCorpRezCostParameter(
    quote.variableParameter,
    quote.finalCredits,
  );
  if (
    variableParameter?.kind === "paid_end_the_run_subroutines" &&
    quote.variableParameter.kind === "paid_end_the_run_subroutines" &&
    quote.variableParameter.firstEndTheRunRunQuote !== undefined
  ) {
    const run = sanitizeVisibleEffectiveIceRunQuote(
      quote.variableParameter.firstEndTheRunRunQuote,
    );
    if (
      !run ||
      run.iceInstanceId !== quote.cardId ||
      run.conditionalIcebreakerStrength?.stateVersion !==
        quote.expiresAtStateVersion
    )
      return { ...binding, complete: false };
    variableParameter.firstEndTheRunRunQuote = run;
  }
  return variableParameter
    ? {
        ...common,
        costKind: "variable",
        variableParameter,
      }
    : { ...binding, complete: false };
}

function sanitizeVisibleVariableCorpRezCostParameter(
  value: unknown,
  finalBaseCredits: number,
): VisibleVariableCorpRezCostParameter | undefined {
  if (
    !value ||
    typeof value !== "object" ||
    !isNonNegativeSafeInteger(finalBaseCredits)
  ) {
    return undefined;
  }
  const parameter = value as Record<string, unknown>;
  if (parameter.kind === "x_strength") {
    const additionalCreditsPerValue = parameter.additionalCreditsPerValue;
    const minValue = parameter.minValue;
    const maxValue = parameter.maxValue;
    const minValueFinalCredits = parameter.minValueFinalCredits;
    const maxValueFinalCredits = parameter.maxValueFinalCredits;
    if (
      !isPositiveSafeInteger(additionalCreditsPerValue) ||
      !isNonNegativeSafeInteger(minValue) ||
      !isNonNegativeSafeInteger(maxValue) ||
      maxValue < minValue ||
      !isNonNegativeSafeInteger(minValueFinalCredits) ||
      !isNonNegativeSafeInteger(maxValueFinalCredits) ||
      minValueFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          minValue,
          additionalCreditsPerValue,
        ) ||
      maxValueFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          maxValue,
          additionalCreditsPerValue,
        ) ||
      parameter.effectiveStrengthFromValue !== true ||
      !optionalTrue(parameter.traceLimitFromValue)
    ) {
      return undefined;
    }
    return {
      kind: "x_strength",
      additionalCreditsPerValue,
      minValue,
      maxValue,
      minValueFinalCredits,
      maxValueFinalCredits,
      effectiveStrengthFromValue: true,
      ...(parameter.traceLimitFromValue === true
        ? { traceLimitFromValue: true }
        : {}),
    };
  }
  if (parameter.kind === "x_counters") {
    const {
      additionalCreditsPerValue,
      minValue,
      minValueFinalCredits,
      counterType,
    } = parameter;
    if (
      !isPositiveSafeInteger(additionalCreditsPerValue) ||
      !isNonNegativeSafeInteger(minValue) ||
      !isNonNegativeSafeInteger(minValueFinalCredits) ||
      counterType !== "deus" ||
      minValueFinalCredits !==
        safeCreditTotal(finalBaseCredits, minValue, additionalCreditsPerValue)
    )
      return undefined;
    return {
      kind: "x_counters",
      additionalCreditsPerValue,
      minValue,
      minValueFinalCredits,
      counterType,
    };
  }
  if (parameter.kind === "paid_end_the_run_subroutines") {
    const additionalCreditsPerSubroutine =
      parameter.additionalCreditsPerSubroutine;
    const minSubroutines = parameter.minSubroutines;
    const minSubroutinesFinalCredits = parameter.minSubroutinesFinalCredits;
    const firstEndTheRunSubroutineCount =
      parameter.firstEndTheRunSubroutineCount;
    const firstEndTheRunFinalCredits = parameter.firstEndTheRunFinalCredits;
    if (
      !isPositiveSafeInteger(additionalCreditsPerSubroutine) ||
      !isNonNegativeSafeInteger(minSubroutines) ||
      !isNonNegativeSafeInteger(minSubroutinesFinalCredits) ||
      !isPositiveSafeInteger(firstEndTheRunSubroutineCount) ||
      firstEndTheRunSubroutineCount !== Math.max(1, minSubroutines) ||
      !isNonNegativeSafeInteger(firstEndTheRunFinalCredits) ||
      minSubroutinesFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          minSubroutines,
          additionalCreditsPerSubroutine,
        ) ||
      firstEndTheRunFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          firstEndTheRunSubroutineCount,
          additionalCreditsPerSubroutine,
        )
    ) {
      return undefined;
    }
    return {
      kind: "paid_end_the_run_subroutines",
      additionalCreditsPerSubroutine,
      minSubroutines,
      minSubroutinesFinalCredits,
      firstEndTheRunSubroutineCount,
      firstEndTheRunFinalCredits,
    };
  }
  if (parameter.kind !== "alternate_subtype") return undefined;
  const baseSubtypes = sanitizedCanonicalSubtypes(parameter.baseSubtypes);
  const alternateSubtypes = sanitizedCanonicalSubtypes(
    parameter.alternateSubtypes,
  );
  const baseSubtypesFinalCredits = parameter.baseSubtypesFinalCredits;
  const alternateSubtypesAdditionalCredits =
    parameter.alternateSubtypesAdditionalCredits;
  const alternateSubtypesFinalCredits = parameter.alternateSubtypesFinalCredits;
  if (
    !baseSubtypes ||
    !alternateSubtypes ||
    baseSubtypes.join(",") === alternateSubtypes.join(",") ||
    !isNonNegativeSafeInteger(baseSubtypesFinalCredits) ||
    baseSubtypesFinalCredits !== finalBaseCredits ||
    !isPositiveSafeInteger(alternateSubtypesAdditionalCredits) ||
    !isNonNegativeSafeInteger(alternateSubtypesFinalCredits) ||
    alternateSubtypesFinalCredits !==
      safeCreditTotal(finalBaseCredits, 1, alternateSubtypesAdditionalCredits)
  ) {
    return undefined;
  }
  return {
    kind: "alternate_subtype",
    baseSubtypes,
    baseSubtypesFinalCredits,
    alternateSubtypes,
    alternateSubtypesAdditionalCredits,
    alternateSubtypesFinalCredits,
  };
}

export function sanitizeVisibleCorpIcePostRezRunQuote(
  value: unknown,
): VisibleCorpIcePostRezRunQuote | undefined {
  if (
    !isPlainObjectRecord(value) ||
    value.context !== "installed_post_rez" ||
    !isNonEmptyString(value.cardId) ||
    !isCardDefinitionId(value.iceDefinitionId) ||
    !isExistingRunServerId(value.targetServerId) ||
    !isExistingRunServerId(value.projectedServerId) ||
    !isNonNegativeSafeInteger(value.expiresAtStateVersion)
  ) {
    return undefined;
  }
  const binding = {
    context: "installed_post_rez" as const,
    cardId: value.cardId,
    iceDefinitionId: value.iceDefinitionId,
    targetServerId: value.targetServerId,
    projectedServerId: value.projectedServerId,
    expiresAtStateVersion: value.expiresAtStateVersion,
  };
  if (value.complete === false) {
    if (
      value.reason !== "variable_rez_choice_required" &&
      value.reason !== "on_rez_lifecycle_projection_required" &&
      value.reason !== "active_run_context" &&
      value.reason !== "effective_run_projection_unavailable"
    ) {
      return undefined;
    }
    return { ...binding, complete: false, reason: value.reason };
  }
  if (value.complete !== true) return undefined;
  const creditGainOnRez = value.creditGainOnRez;
  const bypassContinuation = value.bypassContinuation;
  const unrezzedOuterContinuation = value.unrezzedOuterContinuation;
  if (
    unrezzedOuterContinuation !== undefined &&
    (bypassContinuation !== undefined ||
      !isPlainObjectRecord(unrezzedOuterContinuation) ||
      !isRunId(unrezzedOuterContinuation.runId) ||
      unrezzedOuterContinuation.assumption !== "outer_ice_remain_unrezzed" ||
      !Array.isArray(unrezzedOuterContinuation.skippedIceIds) ||
      unrezzedOuterContinuation.skippedIceIds.length === 0 ||
      !unrezzedOuterContinuation.skippedIceIds.every(isNonEmptyString) ||
      new Set(unrezzedOuterContinuation.skippedIceIds).size !==
        unrezzedOuterContinuation.skippedIceIds.length)
  )
    return undefined;
  if (
    bypassContinuation !== undefined &&
    (!isPlainObjectRecord(bypassContinuation) ||
      !isRunId(bypassContinuation.runId) ||
      !isNonEmptyString(bypassContinuation.outerIceId) ||
      !isNonNegativeSafeInteger(bypassContinuation.rezCredits))
  )
    return undefined;
  if (
    creditGainOnRez !== undefined &&
    (!isPlainObjectRecord(creditGainOnRez) ||
      !isNonNegativeSafeInteger(creditGainOnRez.creditsBefore) ||
      !isNonNegativeSafeInteger(creditGainOnRez.creditGain) ||
      !isNonNegativeSafeInteger(creditGainOnRez.creditsAfter) ||
      creditGainOnRez.creditsAfter !==
        creditGainOnRez.creditsBefore + creditGainOnRez.creditGain)
  )
    return undefined;
  const effectiveRunQuote = sanitizeVisibleEffectiveIceRunQuote(
    value.effectiveRunQuote,
  );
  if (
    !effectiveRunQuote ||
    effectiveRunQuote.iceInstanceId !== value.cardId ||
    effectiveRunQuote.iceDefinitionId !== value.iceDefinitionId
  ) {
    return undefined;
  }
  let paidEncounterDefense: Extract<
    VisibleCorpIcePostRezRunQuote,
    { complete: true }
  >["paidEncounterDefense"];
  if (value.paidEncounterDefense !== undefined) {
    const paid = value.paidEncounterDefense;
    if (
      !isPlainObjectRecord(paid) ||
      !isNonNegativeSafeInteger(paid.creditCost) ||
      !isPlainObjectRecord(paid.exchange) ||
      paid.exchange.context !== "installed" ||
      paid.exchange.cardId !== binding.cardId ||
      paid.exchange.targetServerId !== binding.targetServerId ||
      paid.exchange.projectedServerId !== binding.projectedServerId ||
      paid.exchange.expiresAtStateVersion !== binding.expiresAtStateVersion ||
      (paid.exchange.complete !== false &&
        !(
          paid.exchange.complete === true &&
          (isPlainObjectRecord(paid.exchange.runnerBreakUnavailable) ||
            (isPlainObjectRecord(paid.exchange.runnerBreak) &&
              Array.isArray(paid.exchange.runnerBreak.consumedCards)))
        ))
    )
      return undefined;
    paidEncounterDefense = {
      creditCost: paid.creditCost,
      exchange: sanitizeInstalledCorpIceRezResourceExchangeQuote(
        paid.exchange as VisibleCorpIceRezResourceExchangeQuote,
      ),
    };
  }
  return {
    ...binding,
    complete: true,
    effectiveRunQuote,
    ...(unrezzedOuterContinuation
      ? {
          unrezzedOuterContinuation: {
            runId: unrezzedOuterContinuation.runId as RunId,
            skippedIceIds: [
              ...(unrezzedOuterContinuation.skippedIceIds as string[]),
            ],
            assumption: "outer_ice_remain_unrezzed" as const,
          },
        }
      : {}),
    ...(bypassContinuation
      ? {
          bypassContinuation: {
            runId: bypassContinuation.runId as RunId,
            outerIceId: bypassContinuation.outerIceId as string,
            rezCredits: bypassContinuation.rezCredits as number,
          },
        }
      : {}),
    ...(creditGainOnRez !== undefined
      ? {
          creditGainOnRez: {
            creditsBefore: creditGainOnRez.creditsBefore as number,
            creditGain: creditGainOnRez.creditGain as number,
            creditsAfter: creditGainOnRez.creditsAfter as number,
          },
        }
      : {}),
    ...(paidEncounterDefense ? { paidEncounterDefense } : {}),
  };
}
