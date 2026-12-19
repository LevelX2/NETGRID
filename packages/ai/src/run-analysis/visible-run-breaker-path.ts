import { projectBreakerCreditPayment } from "./visible-run-credit-budget";
import { visibleBreakerStrengthPayment } from "./visible-breaker-strength-payment";
import {
  projectVisibleModalSubroutines,
  printedModeBreakIdentity,
} from "./visible-modal-subroutine";
import { subtypeKey } from "./visible-run-subtype-key";
export { subtypeKey } from "./visible-run-subtype-key";
import {
  planningCardFactsByDefinitionId,
  type CardPlanningFacts,
} from "@netgrid/cards/planning";
import {
  type CardDefinitionId,
  type VisibleCard,
  type VisibleEffectiveIceRunQuote,
  type VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import {
  traceBaseLinkCardImplementationQuotesForDefinition,
  visibleBreakerEncounterQuote,
  visibleBreakerCoverageQuote,
} from "@netgrid/engine";
import { breakerCardBlocksAccessReachability } from "../breaker-ontology-consumer";
import type {
  BreakAssessment,
  HardUnbrokenRunEffectKind,
  IceCardLike,
  KnownRezzedIcePathAssessment,
  MutableRunnerRunPathCreditBudget,
  RootCardLike,
  RunPathProjection,
  RunPathProjectionEffect,
  VisibleDeflectorContext,
  VisibleRunBreakerState,
} from "./visible-run-analysis-contracts";

export function projectIceForRunPathEffects(
  ice: IceCardLike,
  effects: RunPathProjectionEffect[],
  iceIndex: number,
): IceCardLike {
  if (
    effects.length === 0 ||
    !ice.definitionId ||
    !ice.known ||
    (ice.rezzed !== true && ice.authoritativePostRezRunProjection !== true)
  )
    return ice;
  const baseQuote = requireEffectiveRunQuoteForKnownRezzedIce(ice);
  if (!baseQuote) return ice;
  let effectiveStrength = baseQuote.effectiveStrength;
  let encounterStrength = baseQuote.encounterStrength;
  let breakSubroutineAdditionalCostPerSubroutine =
    baseQuote.breakSubroutineAdditionalCostPerSubroutine ?? 0;
  const subroutines = baseQuote.subroutines.map((subroutine) => ({
    ...subroutine,
  }));
  let projectedSubroutineCount = 0;
  for (const effect of effects) {
    const addedEndTheRun = Math.max(
      0,
      Math.floor(effect.addsFutureEndTheRunSubroutines ?? 0),
    );
    for (let index = 0; index < addedEndTheRun; index += 1) {
      subroutines.push({
        id: `visible_projection.future_end_the_run.${iceIndex}.${++projectedSubroutineCount}`,
        type: "end_the_run",
      });
    }
    effectiveStrength += Math.max(
      0,
      Math.floor(effect.increasesFutureIceStrength ?? 0),
    );
    if (encounterStrength !== undefined)
      encounterStrength += Math.max(
        0,
        Math.floor(effect.increasesFutureIceStrength ?? 0),
      );
    breakSubroutineAdditionalCostPerSubroutine += Math.max(
      0,
      Math.floor(effect.increasesFutureBreakCostPerSubroutine ?? 0),
    );
  }
  return {
    ...ice,
    strength: effectiveStrength,
    effectiveRunQuote: {
      ...baseQuote,
      effectiveStrength,
      ...(encounterStrength !== undefined ? { encounterStrength } : {}),
      subroutines,
      ...(breakSubroutineAdditionalCostPerSubroutine > 0
        ? { breakSubroutineAdditionalCostPerSubroutine }
        : {}),
    },
  };
}

export function runPathEffectsPreventFutureBreaking(
  effects: RunPathProjectionEffect[],
): boolean {
  return effects.some((effect) => effect.preventsFutureBreaking === true);
}

export function blockedPathAssessment(
  visibleBreakCost: number,
  creditsAfterPath: number,
  unpayableIceIndex: number,
  unpayableIceDefinitionId: number | undefined,
  unpayableIceSubtypes: string[] | undefined,
  creditsSpentBeforeUnpayableIce: number,
  firstKnownIceBreakable: boolean,
  assessedKnownIceCount: number,
  unpayableReason: NonNullable<KnownRezzedIcePathAssessment["unpayableReason"]>,
): KnownRezzedIcePathAssessment {
  const missingCoverage =
    unpayableReason === "ice_unbreakable"
      ? missingCoverageForIceSubtypes(unpayableIceSubtypes ?? [])
      : undefined;
  const unbreakable = unpayableReason === "ice_unbreakable";
  return {
    blocked: true,
    ...(visibleBreakCost > 0 ? { visibleBreakCost } : {}),
    canReachAccess: false,
    knownPathBlockedByUnbreakableIce: unbreakable,
    knownPathBlockedByMissingCoverage: unbreakable,
    knownPathBlockedByEtr: true,
    creditsAfterPath,
    canBreakNextIceButNotFullPath:
      firstKnownIceBreakable &&
      creditsSpentBeforeUnpayableIce > 0 &&
      unpayableReason === "later_ice_unaffordable_after_prior_ice_cost",
    unpayableIceIndex,
    ...(unbreakable ? { unbreakableIceIndex: unpayableIceIndex } : {}),
    ...(unbreakable && unpayableIceDefinitionId
      ? {
          unbreakableIceTitle:
            visibleRunCardDefinition(unpayableIceDefinitionId)?.title ??
            String(unpayableIceDefinitionId),
        }
      : {}),
    ...(missingCoverage && missingCoverage.length > 0
      ? { missingCoverage }
      : {}),
    hasBypassOrSpecialAccessPlan: false,
    noAccessReason: unbreakable
      ? missingCoverage && missingCoverage.length > 0
        ? "missing_breaker_coverage"
        : "known_etr_without_breaker"
      : "known_path_unpayable",
    creditsSpentBeforeUnpayableIce,
    assessedKnownIceCount,
    unpayableReason,
  };
}

export function hardUnbrokenEffectBlockedPathAssessment(params: {
  visibleBreakCost: number;
  creditsAfterPath: number;
  iceIndex: number;
  iceDefinitionId: number | undefined;
  iceSubtypes: string[] | undefined;
  creditsSpentBeforeUnpayableIce: number;
  firstKnownIceBreakable: boolean;
  assessedKnownIceCount: number;
  effectKinds: HardUnbrokenRunEffectKind[];
  preventsFutureBreaking?: boolean;
  unavoidableTraceRunLock?: boolean;
  unpayableReason: NonNullable<KnownRezzedIcePathAssessment["unpayableReason"]>;
}): KnownRezzedIcePathAssessment {
  const unbreakable = params.unpayableReason === "ice_unbreakable";
  const missingCoverage = unbreakable
    ? missingCoverageForIceSubtypes(params.iceSubtypes ?? [])
    : undefined;
  const title = params.iceDefinitionId
    ? (visibleRunCardDefinition(params.iceDefinitionId)?.title ??
      String(params.iceDefinitionId))
    : undefined;
  return {
    blocked: true,
    ...(params.visibleBreakCost > 0
      ? { visibleBreakCost: params.visibleBreakCost }
      : {}),
    canReachAccess: false,
    knownPathBlockedByUnbreakableIce: unbreakable,
    knownPathBlockedByMissingCoverage:
      unbreakable && Boolean(missingCoverage?.length),
    knownPathBlockedByEtr: false,
    knownPathBlockedByHardUnbrokenEffect: true,
    ...(params.unavoidableTraceRunLock
      ? { knownPathBlockedByUnavoidableTraceRunLock: true }
      : {}),
    hardUnbrokenRunEffects: [...new Set(params.effectKinds)].sort(),
    ...(params.preventsFutureBreaking ? { preventsFutureBreaking: true } : {}),
    creditsAfterPath: params.creditsAfterPath,
    canBreakNextIceButNotFullPath:
      params.firstKnownIceBreakable &&
      params.creditsSpentBeforeUnpayableIce > 0 &&
      params.unpayableReason === "later_ice_unaffordable_after_prior_ice_cost",
    unpayableIceIndex: params.iceIndex,
    ...(unbreakable ? { unbreakableIceIndex: params.iceIndex } : {}),
    ...(unbreakable && title ? { unbreakableIceTitle: title } : {}),
    hardUnbrokenEffectIceIndex: params.iceIndex,
    ...(title ? { hardUnbrokenEffectIceTitle: title } : {}),
    ...(missingCoverage && missingCoverage.length > 0
      ? { missingCoverage }
      : {}),
    hasBypassOrSpecialAccessPlan: false,
    noAccessReason: "harmful_unbroken_run_effect",
    creditsSpentBeforeUnpayableIce: params.creditsSpentBeforeUnpayableIce,
    unpayableReason: params.unpayableReason,
    assessedKnownIceCount: params.assessedKnownIceCount,
  };
}

export function missingCoverageForIceSubtypes(
  subtypes: readonly string[],
): NonNullable<KnownRezzedIcePathAssessment["missingCoverage"]> {
  const normalized = new Set(subtypes.map(subtypeKey));
  const coverage: NonNullable<KnownRezzedIcePathAssessment["missingCoverage"]> =
    [];
  if (normalized.has("wall")) coverage.push("wall");
  if (normalized.has("code_gate")) coverage.push("code_gate");
  if (normalized.has("sentry")) coverage.push("sentry");
  if (
    normalized.has("ap") ||
    normalized.has("black_ice") ||
    normalized.has("killer")
  )
    coverage.push("ap");
  if (normalized.has("trace")) coverage.push("trace");
  if (coverage.length === 0) coverage.push("unknown_special");
  return [...new Set(coverage)].sort();
}

export function effectiveRunQuoteForIce(
  ice: IceCardLike,
): VisibleEffectiveIceRunQuote | undefined {
  const quote = ice.effectiveRunQuote;
  if (
    !quote ||
    quote.iceInstanceId !== ice.instanceId ||
    quote.iceDefinitionId !== ice.definitionId
  )
    return undefined;
  return projectVisibleModalSubroutines(quote);
}

export function requireEffectiveRunQuoteForKnownRezzedIce(
  ice: IceCardLike,
): VisibleEffectiveIceRunQuote | undefined {
  const quote = effectiveRunQuoteForIce(ice);
  if (
    ice.known &&
    (ice.rezzed === true || ice.authoritativePostRezRunProjection === true) &&
    ice.definitionId &&
    !quote
  ) {
    throw new Error(
      ice.effectiveRunQuoteUnavailable
        ? `ice_encounter_projection_unknown:${ice.effectiveRunQuoteUnavailable.reason}:${ice.instanceId}`
        : `Known rezzed ICE ${ice.definitionId} is missing its authoritative effective run quote.`,
    );
  }
  return quote;
}

export function effectiveIceForQuote(
  ice: IceCardLike,
  quote: VisibleEffectiveIceRunQuote | undefined,
): IceCardLike {
  return quote
    ? { ...ice, strength: quote.encounterStrength ?? quote.effectiveStrength }
    : ice;
}

export function minimumCreditsToBreakVisibleSubroutines(
  ice: { definitionId?: number; subtypes?: string[]; strength?: number },
  rigCards: VisibleCard[],
  targetSubroutines: readonly VisibleEffectiveSubroutine[],
  breakerStrengths: Map<string, number>,
  additionalBreakCostPerSubroutine = 0,
  pendingFreeBreaks: VisibleRunBreakerState["pendingFreeBreaks"] = [],
  allowRandomBreakAttempt = false,
  creditBudget?: MutableRunnerRunPathCreditBudget,
): BreakAssessment | undefined {
  const freeBreak = pendingFreeBreakAssessment(
    ice,
    rigCards,
    pendingFreeBreaks,
    breakerStrengths,
    targetSubroutines,
    additionalBreakCostPerSubroutine,
  );
  const costs = rigCards
    .map((card) =>
      creditsToBreakVisibleSubroutinesWithBreaker(
        card,
        ice,
        targetSubroutines,
        breakerStrengths.get(card.instanceId),
        additionalBreakCostPerSubroutine,
        allowRandomBreakAttempt,
      ),
    )
    .filter((cost): cost is BreakAssessment => cost !== undefined);
  const withPendingFreeBreak: BreakAssessment[] = (
    targetSubroutines.length > 1
      ? targetSubroutines
          .map((_, freeIndex) => {
            const free = pendingFreeBreakAssessment(
              ice,
              rigCards,
              pendingFreeBreaks,
              breakerStrengths,
              [targetSubroutines[freeIndex]!],
              additionalBreakCostPerSubroutine,
            );
            if (!free || free.sourceEntersMaintenance) return undefined;
            const remainder = targetSubroutines.filter(
              (_, index) => index !== freeIndex,
            );
            const paid = rigCards
              .map((card) =>
                creditsToBreakVisibleSubroutinesWithBreaker(
                  card,
                  ice,
                  remainder,
                  breakerStrengths.get(card.instanceId),
                  additionalBreakCostPerSubroutine,
                  allowRandomBreakAttempt,
                ),
              )
              .filter(
                (assessment): assessment is BreakAssessment =>
                  assessment !== undefined,
              )
              .sort((left, right) =>
                compareBreakAssessments(creditBudget, left, right),
              )[0];
            return paid
              ? {
                  ...paid,
                  consumedPendingFreeBreak: true,
                  consumedPendingFreeBreakSourceBreakerInstanceId:
                    free.consumedPendingFreeBreakSourceBreakerInstanceId,
                }
              : undefined;
          })
          .filter((assessment) => assessment !== undefined)
      : []
  ) as BreakAssessment[];
  if (freeBreak) costs.unshift(freeBreak);
  return [...costs, ...withPendingFreeBreak].sort((left, right) =>
    compareBreakAssessments(creditBudget, left, right),
  )[0];
}

export function creditsToBreakVisibleSubroutinesWithBreaker(
  breakerCard: VisibleCard,
  ice: { definitionId?: number; subtypes?: string[]; strength?: number },
  targetSubroutines: readonly VisibleEffectiveSubroutine[],
  currentBreakerStrength = breakerCard.strength ??
    cardDefinitionStrength(breakerCard.definitionId),
  additionalBreakCostPerSubroutine = 0,
  allowRandomBreakAttempt = false,
  runStartStrength?: "minimum_roll",
  sourceStateCost?: "preserve_source" | "enter_maintenance",
): BreakAssessment | undefined {
  targetSubroutines = targetSubroutines.map(printedModeBreakIdentity);
  if (
    targetSubroutines.length <= 0 ||
    !breakerCard.known ||
    !breakerCard.definitionId ||
    !ice.definitionId
  )
    return undefined;
  if (breakerCardBlocksAccessReachability(breakerCard.definitionId)) {
    return undefined;
  }
  const breakerDefinition = visibleRunCardDefinition(breakerCard.definitionId);
  const engineBreakAssessment = structuredBreakerAssessment({
    breakerCard,
    breakerDefinition,
    ice,
    subroutineCount: targetSubroutines.length,
    subroutines: targetSubroutines,
    currentBreakerStrength,
    additionalBreakCostPerSubroutine,
    allowRandomBreakAttempt,
    runStartStrength,
    ...(sourceStateCost ? { sourceStateCost } : {}),
  });
  if (engineBreakAssessment) return engineBreakAssessment;
  return undefined;
}

/** Distinct quoted source states must survive a local price comparison. A
 * cheaper maintenance break can remove coverage needed later in this path. */
export function sourceStateBreakAlternatives(
  ice: Parameters<typeof creditsToBreakVisibleSubroutinesWithBreaker>[1],
  rigCards: VisibleCard[],
  subroutines: readonly VisibleEffectiveSubroutine[],
  breakerStrengths: Map<string, number>,
  additionalBreakCostPerSubroutine: number,
  allowRandomBreakAttempt: boolean | undefined,
  selected: BreakAssessment | undefined,
): BreakAssessment[] {
  const alternatives = selected ? [selected] : [];
  for (const card of rigCards) {
    for (const sourceStateCost of [
      "preserve_source",
      "enter_maintenance",
    ] as const) {
      const assessment = creditsToBreakVisibleSubroutinesWithBreaker(
        card,
        ice,
        subroutines,
        breakerStrengths.get(card.instanceId),
        additionalBreakCostPerSubroutine,
        allowRandomBreakAttempt,
        undefined,
        sourceStateCost,
      );
      if (assessment) alternatives.push(assessment);
    }
  }
  return [...new Map(alternatives.map((a) => [JSON.stringify(a), a])).values()];
}

export function breakTagsForSubroutine(
  subroutine: VisibleEffectiveSubroutine,
): string[] {
  subroutine = printedModeBreakIdentity(subroutine);
  const tags = new Set((subroutine.breakTags ?? []).map(subtypeKey));
  if (subroutine.type === "initiate_trace") tags.add("trace");
  if (subroutine.type === "end_the_run") tags.add("end_the_run");
  if (subroutine.type === "do_damage") tags.add("damage");
  return [...tags];
}

export function minimumCreditsToBreakEndTheRunSubroutines(
  ice: { definitionId?: number; subtypes?: string[]; strength?: number },
  rigCards: VisibleCard[],
  endTheRunCount: number,
  breakerStrengths: Map<string, number>,
  additionalBreakCostPerSubroutine = 0,
  pendingFreeBreaks: VisibleRunBreakerState["pendingFreeBreaks"] = [],
  targetSubroutines?: readonly VisibleEffectiveSubroutine[],
  allowRandomBreakAttempt = false,
  creditBudget?: MutableRunnerRunPathCreditBudget,
): BreakAssessment | undefined {
  const freeBreak = pendingFreeBreakAssessment(
    ice,
    rigCards,
    pendingFreeBreaks,
    breakerStrengths,
    targetSubroutines ??
      (visibleRunCardDefinition(ice.definitionId)?.subroutines ?? [])
        .filter(
          (subroutine) =>
            subroutine.type === "end_the_run" ||
            subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
            subroutine.type === "end_the_run_and_runner_forgoes_next_action",
        )
        .map((subroutine) => ({
          id: subroutine.id,
          type: subroutine.type,
        })),
    additionalBreakCostPerSubroutine,
  );
  const costs = rigCards
    .map((card) =>
      creditsToBreakEndTheRunSubroutinesWithBreaker(
        card,
        ice,
        endTheRunCount,
        breakerStrengths.get(card.instanceId),
        additionalBreakCostPerSubroutine,
        targetSubroutines,
        allowRandomBreakAttempt,
      ),
    )
    .filter((cost): cost is BreakAssessment => cost !== undefined);
  const allTargets =
    targetSubroutines ??
    (visibleRunCardDefinition(ice.definitionId)?.subroutines ?? [])
      .filter((subroutine) => subroutine.type === "end_the_run")
      .map((subroutine) => ({ id: subroutine.id, type: subroutine.type }));
  const withPendingFreeBreak: BreakAssessment[] = (
    allTargets.length > 1
      ? allTargets
          .map((_, freeIndex) => {
            const free = pendingFreeBreakAssessment(
              ice,
              rigCards,
              pendingFreeBreaks,
              breakerStrengths,
              [allTargets[freeIndex]!],
              additionalBreakCostPerSubroutine,
            );
            if (!free || free.sourceEntersMaintenance) return undefined;
            const remainder = allTargets.filter(
              (_, index) => index !== freeIndex,
            );
            const paid = rigCards
              .map((card) =>
                creditsToBreakEndTheRunSubroutinesWithBreaker(
                  card,
                  ice,
                  remainder.length,
                  breakerStrengths.get(card.instanceId),
                  additionalBreakCostPerSubroutine,
                  remainder,
                  allowRandomBreakAttempt,
                ),
              )
              .filter(
                (assessment): assessment is BreakAssessment =>
                  assessment !== undefined,
              )
              .sort((left, right) =>
                compareBreakAssessments(creditBudget, left, right),
              )[0];
            return paid
              ? {
                  ...paid,
                  consumedPendingFreeBreak: true,
                  consumedPendingFreeBreakSourceBreakerInstanceId:
                    free.consumedPendingFreeBreakSourceBreakerInstanceId,
                }
              : undefined;
          })
          .filter((assessment) => assessment !== undefined)
      : []
  ) as BreakAssessment[];
  if (freeBreak) costs.unshift(freeBreak);
  return [...costs, ...withPendingFreeBreak].sort((left, right) =>
    compareBreakAssessments(creditBudget, left, right),
  )[0];
}

export function creditsToBreakEndTheRunSubroutinesWithBreaker(
  breakerCard: VisibleCard,
  ice: { definitionId?: number; subtypes?: string[]; strength?: number },
  endTheRunCount: number,
  currentBreakerStrength = breakerCard.strength ??
    cardDefinitionStrength(breakerCard.definitionId),
  additionalBreakCostPerSubroutine = 0,
  targetSubroutines?: readonly VisibleEffectiveSubroutine[],
  allowRandomBreakAttempt = false,
): BreakAssessment | undefined {
  if (!breakerCard.known || !breakerCard.definitionId || !ice.definitionId)
    return undefined;
  if (breakerCardBlocksAccessReachability(breakerCard.definitionId)) {
    return undefined;
  }
  const breakerDefinition = visibleRunCardDefinition(breakerCard.definitionId);
  const iceDefinition = visibleRunCardDefinition(ice.definitionId);
  if (!iceDefinition) return undefined;
  const engineBreakAssessment = structuredBreakerAssessment({
    breakerCard,
    breakerDefinition,
    ice,
    subroutineCount: endTheRunCount,
    subroutines:
      targetSubroutines ??
      (iceDefinition.subroutines ?? [])
        .filter(
          (subroutine) =>
            subroutine.type === "end_the_run" ||
            subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
            subroutine.type === "end_the_run_and_runner_forgoes_next_action",
        )
        .map((subroutine) => ({
          id: subroutine.id,
          type: subroutine.type,
          ...(subroutine.breakTags
            ? { breakTags: subroutine.breakTags.slice() }
            : {}),
        })),
    currentBreakerStrength,
    additionalBreakCostPerSubroutine,
    allowRandomBreakAttempt,
  });
  if (engineBreakAssessment) return engineBreakAssessment;
  return undefined;
}

/** Advance the persistent baseline, never the pumped encounter total. */
export function carryProjectedBreakerStrength(
  assessment: BreakAssessment,
  strengths: Map<string, number>,
): void {
  if (!assessment.carriesStrengthAcrossIce) return;
  const before = strengths.get(assessment.breakerInstanceId);
  const gain = assessment.strengthGainAfterEncounter;
  if (!Number.isSafeInteger(before) || !Number.isSafeInteger(gain)) {
    throw new Error("Invalid projected persistent breaker strength.", {
      cause: {
        code: "invalid_projected_persistent_breaker_strength",
        owner: "ai.run-analysis.carryProjectedBreakerStrength",
        breakerInstanceId: assessment.breakerInstanceId,
        before,
        gain,
      },
    });
  }
  strengths.set(assessment.breakerInstanceId, before! + gain);
}

export function structuredBreakerAssessment(params: {
  breakerCard: VisibleCard;
  breakerDefinition: CardPlanningFacts | undefined;
  ice: {
    instanceId?: string;
    definitionId?: number;
    subtypes?: string[];
    strength?: number;
    effectiveRunQuote?: VisibleCard["effectiveRunQuote"];
  };
  subroutineCount: number;
  subroutines?: readonly VisibleEffectiveSubroutine[];
  currentBreakerStrength: number;
  additionalBreakCostPerSubroutine: number;
  allowRandomBreakAttempt?: boolean;
  runStartStrength?: "minimum_roll" | undefined;
  freeBreakUses?: number;
  sourceStateCost?: "preserve_source" | "enter_maintenance";
}): BreakAssessment | undefined {
  if (
    !params.breakerCard.definitionId ||
    !params.ice.definitionId ||
    params.breakerCard.maintenance === true
  )
    return undefined;
  let randomRunStrengthState = params.breakerCard.randomRunStrengthState;
  if (randomRunStrengthState?.status === "resolved") {
    if (
      !Number.isSafeInteger(params.breakerCard.strength) ||
      params.breakerCard.strength !==
        randomRunStrengthState.actualStrength +
          randomRunStrengthState.currentStrengthAdjustment ||
      !Number.isSafeInteger(params.currentBreakerStrength)
    ) {
      throw new Error("Invalid current public random breaker strength.", {
        cause: {
          code: "invalid_hypothetical_random_breaker_quote_basis",
          owner: "ai.run-analysis.structuredBreakerAssessment",
          cardInstanceId: params.breakerCard.instanceId,
          visibleStrength: params.breakerCard.strength,
          requestedStrength: params.currentBreakerStrength,
        },
      });
    }
    randomRunStrengthState = {
      status: "resolved",
      actualStrength: randomRunStrengthState.actualStrength,
      currentStrengthAdjustment:
        params.currentBreakerStrength - randomRunStrengthState.actualStrength,
    };
  }
  const quote = visibleBreakerEncounterQuote({
    breakerDefinitionId: params.breakerCard.definitionId,
    breakerInstanceId: params.breakerCard.instanceId,
    breakerStrength: params.currentBreakerStrength,
    ...(params.breakerCard.selectedTargetCardId
      ? { selectedTargetCardId: params.breakerCard.selectedTargetCardId }
      : {}),
    ...(params.breakerCard.selectedSubtype
      ? { selectedSubtype: params.breakerCard.selectedSubtype }
      : {}),
    ...(randomRunStrengthState ? { randomRunStrengthState } : {}),
    iceDefinitionId: params.ice.definitionId,
    iceGeometry: params.ice.effectiveRunQuote?.iceGeometry,
    ...(params.ice.instanceId ? { iceInstanceId: params.ice.instanceId } : {}),
    ...(params.ice.subtypes ? { iceSubtypes: params.ice.subtypes } : {}),
    ...(params.subroutines ? { subroutines: params.subroutines } : {}),
  });
  if (!quote) return undefined;
  const iceStrength = params.ice.strength;
  if (iceStrength === undefined) return undefined;
  const payments = new Map(
    quote.breakOptions.map((option) => [
      option,
      visibleBreakerStrengthPayment(
        quote,
        iceStrength,
        params.runStartStrength,
        option.strengthRequirement,
        params.breakerCard,
      ),
    ]),
  );
  let strength = visibleBreakerStrengthPayment(
    quote,
    iceStrength,
    params.runStartStrength,
    undefined,
    params.breakerCard,
  );
  const remainingIndexes = new Set(
    Array.from(
      { length: Math.max(1, params.subroutineCount) },
      (_, index) => index,
    ),
  );
  let breakCost = 0;
  let freeBreakUses = Math.max(0, params.freeBreakUses ?? 0);
  const postBreakStealthLosses: NonNullable<
    BreakAssessment["postBreakStealthLosses"]
  > = [];
  let mayTrashBreakerAfterPass = false;
  let runEndTrashSourceIfUsed = false;
  let dependsOnRandomBreakAttempt = false;
  let sourceEntersMaintenance = false;
  let sourceReturnsToGrip = false;
  let requiresStrengthComparison = false;
  const coverage = (option: (typeof quote.breakOptions)[number]) =>
    option.breakableSubroutineIndexes.filter((i) => remainingIndexes.has(i))
      .length;
  const paymentForGroup = (option: (typeof quote.breakOptions)[number]) =>
    Math.max(
      0,
      Math.ceil(coverage(option) / option.maximumSubroutinesPerUse) -
        freeBreakUses,
    ) *
      option.creditCost +
    (option.strengthRequirement === "ignore"
      ? 0
      : (payments.get(option)!.pumpOption?.totalCost ?? 0));
  while (remainingIndexes.size > 0) {
    const option = quote.breakOptions
      .filter(
        (candidate) =>
          // Source removal requires a native after-board, supplied by the
          // current consuming-action quote. This structural quote cannot
          // certify a repeatable or invariant hypothetical continuation.
          !candidate.consequences.some(
            (effect) => effect.kind === "trash_source",
          ) &&
          (candidate.strengthRequirement === "ignore" ||
            payments.get(candidate)!.payable) &&
          (params.sourceStateCost !== "enter_maintenance" ||
            candidate.consequences.some(
              (effect) => effect.kind === "enter_maintenance",
            )) &&
          (!candidate.consequences.some(
            (effect) => effect.kind === "enter_maintenance",
          ) ||
            (params.sourceStateCost !== "preserve_source" &&
              candidate.maximumSubroutinesPerUse >= remainingIndexes.size &&
              [...remainingIndexes].every((index) =>
                candidate.breakableSubroutineIndexes.includes(index),
              ))) &&
          !candidate.consequences.some(
            (effect) =>
              effect.kind === "end_run_after_use" ||
              (effect.kind === "random_break_attempt" &&
                !params.allowRandomBreakAttempt),
          ) &&
          candidate.breakableSubroutineIndexes.some((index) =>
            remainingIndexes.has(index),
          ),
      )
      .sort(
        (left, right) =>
          coverage(right) - coverage(left) ||
          paymentForGroup(left) - paymentForGroup(right),
      )[0];
    if (!option) return undefined;
    if (option.strengthRequirement !== "ignore")
      strength = payments.get(option)!;
    sourceEntersMaintenance ||= option.consequences.some(
      (effect) => effect.kind === "enter_maintenance",
    );
    requiresStrengthComparison ||= option.strengthRequirement !== "ignore";
    runEndTrashSourceIfUsed ||= option.consequences.some(
      (effect) => effect.kind === "run_end_trash_source_if_used",
    );
    dependsOnRandomBreakAttempt ||= option.consequences.some(
      (effect) => effect.kind === "random_break_attempt",
    );
    const coveredIndexes = option.breakableSubroutineIndexes.filter((index) =>
      remainingIndexes.has(index),
    );
    const uses = Math.ceil(
      coveredIndexes.length / option.maximumSubroutinesPerUse,
    );
    const freeUsesApplied = Math.min(uses, freeBreakUses);
    const paidUses = Math.max(0, uses - freeUsesApplied);
    freeBreakUses = Math.max(0, freeBreakUses - uses);
    if (
      option.consequences.some(
        (effect) => effect.kind === "return_source_to_grip",
      )
    ) {
      if (uses !== 1 || coveredIndexes.length !== remainingIndexes.size)
        return undefined;
      sourceReturnsToGrip = true;
    }
    breakCost += paidUses * option.creditCost;
    const stealthLoss = option.consequences.find(
      (effect) => effect.kind === "lose_stealth_credits",
    );
    if (stealthLoss)
      postBreakStealthLosses.push({
        amount: stealthLoss.amount,
        ...(stealthLoss.fullDrain ? { fullDrain: true as const } : {}),
        occurrences:
          stealthLoss.trigger === "per_ability_use"
            ? paidUses
            : Math.max(0, coveredIndexes.length - freeUsesApplied),
        trigger: stealthLoss.trigger,
        sourceMode: stealthLoss.sourceMode,
        optionalIfUnavailable: stealthLoss.optionalIfUnavailable,
      });
    if (
      option.consequences.some(
        (effect) => effect.kind === "trash_breaker_check_after_pass",
      )
    )
      mayTrashBreakerAfterPass = true;
    for (const index of coveredIndexes) remainingIndexes.delete(index);
  }
  const { effectiveStrength, minimumRoll, unresolvedStrength } = strength;
  const pumpOption = requiresStrengthComparison
    ? strength.pumpOption
    : undefined;
  const pumpStrengthAmount = pumpOption?.option.strengthGain ?? 0;
  const requiredPumps = pumpOption?.uses ?? 0;
  const runStrengthGain = quote.stateChangesAfterUse
    .filter((change) => change.kind === "add_run_strength")
    .reduce(
      (sum, change) =>
        sum + change.amount * Math.max(1, params.subroutineCount),
      0,
    );
  return {
    ...(sourceReturnsToGrip ? { sourceReturnsToGrip: true as const } : {}),
    ...(sourceEntersMaintenance
      ? { sourceEntersMaintenance: true as const }
      : {}),
    cost:
      (pumpOption?.totalCost ?? 0) +
      breakCost +
      Math.max(1, params.subroutineCount) *
        Math.max(0, params.additionalBreakCostPerSubroutine) +
      (params.subroutines?.reduce(
        (sum, routine) => sum + (routine.additionalBreakCost ?? 0),
        0,
      ) ?? 0),
    breakerInstanceId: params.breakerCard.instanceId,
    breakerDefinitionId: params.breakerCard.definitionId,
    ...(quote.fullBreakSourceStrain !== undefined
      ? {
          wear: {
            amount: quote.fullBreakSourceStrain,
            broken: params.subroutineCount,
          },
        }
      : {}),
    breakerSubtypes: params.breakerCard.subtypes?.slice() ?? [],
    endingStrength:
      effectiveStrength + requiredPumps * pumpStrengthAmount + runStrengthGain,
    carriesStrengthAcrossIce:
      (params.breakerDefinition
        ? breakerCarriesStrengthAcrossIce(params.breakerDefinition)
        : false) ||
      pumpOption?.option.duration === "current_run" ||
      pumpOption?.option.duration === "current_turn" ||
      runStrengthGain > 0,
    strengthGainAfterEncounter:
      runStrengthGain +
      (pumpOption?.option.duration === "current_run" ||
      pumpOption?.option.duration === "current_turn"
        ? requiredPumps * pumpStrengthAmount
        : 0),
    ...(runEndTrashSourceIfUsed
      ? { runEndTrashSourceIfUsed: true as const }
      : {}),
    ...(runStrengthGain > 0 ? { runStrengthGain } : {}),
    ...(postBreakStealthLosses.some((loss) => loss.occurrences > 0)
      ? {
          postBreakStealthLosses: postBreakStealthLosses.filter(
            (loss) => loss.occurrences > 0,
          ),
        }
      : {}),
    ...(dependsOnRandomBreakAttempt
      ? { conditionalAccessReason: "probabilistic_breaker_route" as const }
      : {}),
    ...(requiresStrengthComparison &&
    unresolvedStrength &&
    minimumRoll === 0 &&
    effectiveStrength < iceStrength
      ? { conditionalAccessReason: "visible_random_breaker_strength" as const }
      : {}),
    ...(mayTrashBreakerAfterPass
      ? {
          conditionalRiskReason:
            "visible_breaker_may_trash_after_pass" as const,
        }
      : {}),
    ...(quote.stateChangesAfterUse.length > 0
      ? {
          stateChangesAfterUse: quote.stateChangesAfterUse.map((change) => {
            switch (change.kind) {
              case "add_run_strength":
              case "increment_broken_subroutine_count":
                return { kind: change.kind, amount: change.amount };
              case "set_pending_free_break":
                return {
                  kind: change.kind,
                  iceSubtype: change.iceSubtype,
                  remainingUses: change.remainingUses,
                  mustBeNextEncounteredIce: change.mustBeNextEncounteredIce,
                };
            }
          }),
        }
      : {}),
    ...(pumpOption?.option.consequences.find(
      (effect) => effect.kind === "lose_future_clicks",
    )
      ? {
          futureClicksLost:
            requiredPumps *
            (pumpOption.option.consequences.find(
              (effect) => effect.kind === "lose_future_clicks",
            )?.amountPerStrength ?? 0),
        }
      : {}),
  };
}

function pendingFreeBreakAssessment(
  ice: { definitionId?: number; subtypes?: string[] },
  rigCards: VisibleCard[],
  pendingFreeBreaks: VisibleRunBreakerState["pendingFreeBreaks"],
  breakerStrengths: Map<string, number>,
  subroutines: readonly VisibleEffectiveSubroutine[],
  additionalBreakCostPerSubroutine: number,
): BreakAssessment | undefined {
  if (
    !ice.definitionId ||
    subroutines.length === 0 ||
    subroutines.some((s) => s.runnerBreakProhibited)
  )
    return undefined;
  const iceSubtypes = ice.subtypes ?? [];
  if (!hasSubtype(iceSubtypes, "sentry")) return undefined;
  const pending = pendingFreeBreaks.find(
    (entry) => entry.iceSubtype === "sentry" && entry.remainingUses > 0,
  );
  if (!pending) return undefined;
  const breaker = rigCards.find(
    (card) => card.instanceId === pending.sourceBreakerInstanceId && card.known,
  );
  if (!breaker?.definitionId) return undefined;
  if (subroutines.length === 1) {
    return {
      cost: 0,
      breakerInstanceId: breaker.instanceId,
      breakerDefinitionId: breaker.definitionId,
      breakerSubtypes: breaker.subtypes?.slice() ?? [],
      endingStrength:
        breakerStrengths.get(breaker.instanceId) ??
        breaker.strength ??
        cardDefinitionStrength(breaker.definitionId),
      carriesStrengthAcrossIce: false,
      strengthGainAfterEncounter: 0,
      consumedPendingFreeBreak: true,
      consumedPendingFreeBreakSourceBreakerInstanceId:
        pending.sourceBreakerInstanceId,
    };
  }
  const assessment = structuredBreakerAssessment({
    breakerCard: breaker,
    breakerDefinition: visibleRunCardDefinition(breaker.definitionId),
    ice,
    subroutineCount: subroutines.length,
    subroutines,
    currentBreakerStrength:
      breakerStrengths.get(breaker.instanceId) ??
      breaker.strength ??
      cardDefinitionStrength(breaker.definitionId),
    additionalBreakCostPerSubroutine,
    freeBreakUses: 1,
  });
  if (!assessment) return undefined;
  return {
    ...assessment,
    consumedPendingFreeBreak: true,
    consumedPendingFreeBreakSourceBreakerInstanceId:
      pending.sourceBreakerInstanceId,
  };
}

export function endTheRunSubroutineCount(iceDefinitionId: number): number {
  return (
    visibleRunCardDefinition(iceDefinitionId)?.subroutines?.filter(
      (subroutine) => subroutine.type === "end_the_run",
    ).length ?? 0
  );
}

export function canBreakerDefinitionBreakIce(
  breakerDefinitionId: number,
  iceDefinitionId: number,
): boolean {
  if (breakerCardBlocksAccessReachability(breakerDefinitionId)) return false;
  const breakerDefinition = visibleRunCardDefinition(breakerDefinitionId);
  const iceDefinition = visibleRunCardDefinition(iceDefinitionId);
  if (!breakerDefinition || !iceDefinition) return false;
  const quote = visibleBreakerCoverageQuote({
    breakerDefinitionId,
    iceDefinitionId,
    iceSubtypes: iceDefinition.subtypes,
    subroutines: (iceDefinition.subroutines ?? []).map((subroutine) => ({
      id: subroutine.id,
      type: subroutine.type,
      ...(subroutine.breakTags ? { breakTags: subroutine.breakTags } : {}),
    })),
  });
  return (quote?.breakOptions.length ?? 0) > 0;
}

/**
 * Coverage check for a visible, quoted ICE encounter.  Unlike the legacy
 * definition probe this consumes the Engine-projected effective subroutines.
 */
export function canVisibleBreakerBreakQuotedSubroutines(params: {
  breaker: VisibleCard;
  ice: {
    instanceId?: string;
    definitionId?: number;
    subtypes?: string[];
    effectiveRunQuote?: VisibleCard["effectiveRunQuote"];
  };
  subroutines: readonly VisibleEffectiveSubroutine[];
}): boolean {
  if (
    !params.breaker.known ||
    !params.breaker.definitionId ||
    typeof params.breaker.strength !== "number" ||
    !params.ice.definitionId ||
    params.subroutines.length === 0 ||
    breakerCardBlocksAccessReachability(params.breaker.definitionId)
  )
    return false;
  const quote = visibleBreakerEncounterQuote({
    breakerDefinitionId: params.breaker.definitionId,
    breakerInstanceId: params.breaker.instanceId,
    breakerStrength: params.breaker.strength,
    ...(params.breaker.selectedTargetCardId
      ? { selectedTargetCardId: params.breaker.selectedTargetCardId }
      : {}),
    ...(params.breaker.selectedSubtype
      ? { selectedSubtype: params.breaker.selectedSubtype }
      : {}),
    ...(params.breaker.randomRunStrengthState
      ? { randomRunStrengthState: params.breaker.randomRunStrengthState }
      : {}),
    iceDefinitionId: params.ice.definitionId,
    iceGeometry: params.ice.effectiveRunQuote?.iceGeometry,
    ...(params.ice.instanceId ? { iceInstanceId: params.ice.instanceId } : {}),
    ...(params.ice.subtypes ? { iceSubtypes: params.ice.subtypes } : {}),
    subroutines: params.subroutines,
  });
  return (quote?.breakOptions.length ?? 0) > 0;
}

export function iceHasEndTheRun(iceDefinitionId: number): boolean {
  return endTheRunSubroutineCount(iceDefinitionId) > 0;
}

export function cardDefinitionStrength(
  definitionId: number | undefined,
): number {
  if (!definitionId) return 0;
  return visibleRunCardDefinition(definitionId)?.strength ?? 0;
}

export function visibleRunCardDefinition(
  definitionId: number | undefined,
): CardPlanningFacts | undefined {
  if (!definitionId) return undefined;
  return planningCardFactsByDefinitionId(definitionId);
}

export function breakerCarriesStrengthAcrossIce(
  definition: CardPlanningFacts,
): boolean {
  return (definition.mechanics ?? []).includes("run_remainder_strength_bonus");
}

export function hasSubtype(
  subtypes: string[],
  expectedSubtype: string,
): boolean {
  const expected = subtypeKey(expectedSubtype);
  return subtypes.some((subtype) => subtypeKey(subtype) === expected);
}

function compareBreakAssessments(
  budget: MutableRunnerRunPathCreditBudget | undefined,
  left: BreakAssessment,
  right: BreakAssessment,
): number {
  const leftPayment = budget
    ? projectBreakerCreditPayment(budget, left)
    : undefined;
  const rightPayment = budget
    ? projectBreakerCreditPayment(budget, right)
    : undefined;
  return (
    Number(rightPayment?.affordable ?? false) -
      Number(leftPayment?.affordable ?? false) ||
    left.cost - right.cost ||
    (rightPayment?.creditsAfterPath ?? 0) -
      (leftPayment?.creditsAfterPath ?? 0) ||
    left.breakerInstanceId.localeCompare(right.breakerInstanceId)
  );
}
