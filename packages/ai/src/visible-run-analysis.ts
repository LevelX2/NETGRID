import { singleUseStopPayment } from "./run-analysis/single-use-stop";
import { branchEncounterStrength } from "./run-analysis/future-encounter-strength";
import { isConditionalModalProjection } from "./run-analysis/visible-modal-subroutine";
import {
  breakerStrengthWithoutEncounterCondition,
  conditionalBreakerStrengthsForIce,
} from "./actions/conditional-icebreaker-strength-quote";
import { carryProjectedBreakerStrength } from "./run-analysis/visible-run-breaker-path";
import { applyPathWear } from "./run-analysis/breaker-wear";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  type CardDefinition,
  type CardDefinitionId,
  type CounterCreditUse,
  type PublicGameEvent,
  type TraceSuccessEffect,
  type VisibleCard,
  type VisibleEffectiveIceRunQuote,
  type VisibleEffectiveSubroutine,
  type VisibleRunnerTraceSupportQuote,
} from "@netgrid/shared";
import {
  cardImplementationForDefinitionId,
  icebreakerAbilitiesForDefinition,
} from "@netgrid/engine";
import type {
  BreakAssessment,
  BreakSubroutineAbilityLike,
  CreditPaymentProjection,
  HardUnbrokenRunEffectKind,
  IceCardLike,
  KnownRezzedIcePathAssessment,
  MutableRunnerRunPathCreditBudget,
  PumpStrengthAbilityLike,
  RootCardLike,
  RunnerRunPathCreditBudget,
  RunnerRunPathCreditBudgetInput,
  RunPathProjection,
  RunPathProjectionEffect,
  VisibleDeflectorContext,
  VisibleIceRunHazard,
  VisibleIceRunHazardKind,
  VisibleIceRunHazardProjection,
  VisibleIceRunHazardSeverity,
  VisibleRunBreakerState,
  VisibleTraceSupportSideEffect,
} from "./run-analysis/visible-run-analysis-contracts";

export type {
  KnownRezzedIcePathAssessment,
  RunnerRunPathCreditBudget,
  VisibleDeflectorContext,
  VisibleIceRunHazard,
  VisibleIceRunHazardKind,
  VisibleIceRunHazardSeverity,
} from "./run-analysis/visible-run-analysis-contracts";
import {
  bestAccessPreservingPayment,
  cloneRunnerRunPathCreditBudget,
  normalizeRunnerRunPathCreditBudget,
  projectBreakerCreditPayment,
  projectGeneralCreditPayment,
  spendBreakerCreditsAndApplySideEffects,
  spendGeneralCredits,
  spendTraceEligibleCredits,
} from "./run-analysis/visible-run-credit-budget";
import {
  blockedPathAssessment,
  effectiveIceForQuote,
  effectiveRunQuoteForIce,
  hardUnbrokenEffectBlockedPathAssessment,
  minimumCreditsToBreakEndTheRunSubroutines,
  minimumCreditsToBreakVisibleSubroutines,
  sourceStateBreakAlternatives,
  projectIceForRunPathEffects,
  requireEffectiveRunQuoteForKnownRezzedIce,
  runPathEffectsPreventFutureBreaking,
} from "./run-analysis/visible-run-breaker-path";
import {
  hardUnbrokenRunEffectKinds,
  normalizeVisibleCorpBidCapacity,
  pathProjectionEffectsForQuote,
  runPathEffectAlreadyVisibleOnFutureIce,
  runPathProjectionEffectCanMatter,
  subroutineOnlyAffectsNextEncounter,
  unbrokenEffectIsUnavoidableTraceRunLock,
  visibleIceHazardPenalty,
  visibleIceRunHazardsForQuote,
  visibleIceRunHazardSummary,
} from "./run-analysis/visible-run-hazards";
import {
  isVisibleHardEndRunSubroutine,
  visibleCorpPaidRunSubroutineCanResolve,
  isVisiblePayEndRunSubroutine,
  isVisibleRunnerCreditLossSubroutine,
  visibleRunnerCreditLossAmount,
  isVisibleTrashUnlessRunnerPaysSubroutine,
} from "./run-analysis/visible-subroutine-semantics";

export {
  runnerRunPathCreditBudgetWithVisiblePools,
  visibleRunnerRunPathCreditBudgetForRig,
} from "./run-analysis/visible-run-credit-budget";
export {
  breakerCarriesStrengthAcrossIce,
  canBreakerDefinitionBreakIce,
  canVisibleBreakerBreakQuotedSubroutines,
  cardDefinitionStrength,
  creditsToBreakEndTheRunSubroutinesWithBreaker,
  creditsToBreakVisibleSubroutinesWithBreaker,
  endTheRunSubroutineCount,
  iceHasEndTheRun,
  minimumCreditsToBreakEndTheRunSubroutines,
  requireEffectiveRunQuoteForKnownRezzedIce,
} from "./run-analysis/visible-run-breaker-path";

export function runnerKnownPathAssessmentIsCostNoAccess(
  assessment: KnownRezzedIcePathAssessment,
): boolean {
  return (
    assessment.unpayableReason === "ice_unaffordable" ||
    assessment.unpayableReason === "later_ice_unaffordable_after_prior_ice_cost"
  );
}

export function runnerKnownPathAssessmentIsUnbreakableNoAccess(
  assessment: KnownRezzedIcePathAssessment,
): boolean {
  return (
    assessment.unpayableReason === "ice_unbreakable" ||
    assessment.knownPathBlockedByUnbreakableIce === true ||
    assessment.knownPathBlockedByMissingCoverage === true
  );
}

export function runnerKnownPathAssessmentIsKnownNoAccess(
  assessment: KnownRezzedIcePathAssessment,
): boolean {
  return (
    runnerKnownPathAssessmentIsCostNoAccess(assessment) ||
    runnerKnownPathAssessmentIsUnbreakableNoAccess(assessment)
  );
}

export function serverIdFromEvent(event: PublicGameEvent): string | undefined {
  const candidate =
    event.publicPayload.serverId ??
    event.publicPayload.attackedServerId ??
    event.publicPayload.server ??
    event.publicPayload.targetServerId;
  if (typeof candidate === "string") return candidate;
  return undefined;
}

export function assessKnownRezzedIcePath(
  iceCards: IceCardLike[],
  rigCards: VisibleCard[],
  runnerCredits: RunnerRunPathCreditBudgetInput,
  rootCards: RootCardLike[] = [],
  visibleCorpBidCapacity = 0,
  deflectorContext: VisibleDeflectorContext = {},
  unbrokenRunPathEffects: RunPathProjectionEffect[] = [],
): KnownRezzedIcePathAssessment {
  if (
    deflectorContext.traceRulesProfile === undefined &&
    deflectorContext.onMissingTraceRulesProfile &&
    iceCards.some(
      (ice) =>
        ice.known &&
        (ice.rezzed === true ||
          ice.authoritativePostRezRunProjection === true) &&
        ice.effectiveRunQuote?.subroutines.some(
          (subroutine) => subroutine.type === "initiate_trace",
        ),
    )
  ) {
    deflectorContext.onMissingTraceRulesProfile();
  }
  const normalizedCorpBidCapacity = normalizeVisibleCorpBidCapacity(
    visibleCorpBidCapacity,
  );
  const context = {
    ...deflectorContext,
    visibleCorpCredits:
      deflectorContext.visibleCorpCredits ?? normalizedCorpBidCapacity,
  };
  const availablePreRunCredits =
    normalizeRunnerRunPathCreditBudget(runnerCredits).traceEligibleCredits;
  // A single typed group can pay for both access-preserving subroutines and
  // hazards. Keep the partial route as a candidate: a full break can cost more
  // under per-subroutine taxes or remove an otherwise useful unbroken effect.
  const fullGroupedBreakVariants =
    rigCards.some((card) => {
      const definition =
        card.definitionId && planningCardFactsByDefinitionId(card.definitionId);
      return (
        definition &&
        icebreakerAbilitiesForDefinition(definition).some(
          (ability) =>
            ability.type === "break_subroutine" &&
            typeof ability.count === "number" &&
            ability.count > 1,
        )
      );
    }) &&
    iceCards.some((ice) => (ice.effectiveRunQuote?.subroutines.length ?? 0) > 1)
      ? [false, true]
      : [false];
  const conditionalFullBreakVariants = iceCards.some((ice) =>
    ice.effectiveRunQuote?.subroutines.some(
      (subroutine) =>
        subroutine.type === "set_next_encounter_unless_fully_break_damage",
    ),
  )
    ? [false, true]
    : [false];
  const deferredDamageVariants = iceCards.some((ice) =>
    ice.effectiveRunQuote?.subroutines.some(
      (subroutine, index, subroutines) =>
        subroutine.type === "do_damage" &&
        subroutines
          .slice(index + 1)
          .some(
            (later) => later.unbrokenRunEffect?.preventsFutureBreaking === true,
          ),
    ),
  )
    ? [false, true]
    : [false];
  const candidates = selectableSubtypeRigVariants(
    rigCards,
    context,
    availablePreRunCredits,
  ).flatMap((variant) =>
    (["retained", "trashed"] as const).flatMap((bartmossOutcome) =>
      conditionalFullBreakVariants.flatMap((deferConditionalFullBreak) =>
        deferredDamageVariants.flatMap((deferDamageBeforeFutureLock) =>
          fullGroupedBreakVariants.map((preferFullGroupedBreak) => ({
            bartmossOutcome,
            assessment: assessKnownRezzedIcePathInternal(
              iceCards,
              variant.rigCards,
              runnerCredits,
              rootCards,
              normalizedCorpBidCapacity,
              unbrokenRunPathEffects,
              {
                allowBreakingRunPathEffects: true,
                bartmossOutcome,
                deferConditionalFullBreak,
                deferDamageBeforeFutureLock,
                preferFullGroupedBreak,
                initialPassCount: context.additionalPassedIceCount ?? 0,
                ...(variant.preRunPreparation
                  ? { preRunPreparation: variant.preRunPreparation }
                  : {}),
              },
              undefined,
              context,
            ),
          })),
        ),
      ),
    ),
  );
  const ranked = candidates
    .slice()
    .sort((left, right) =>
      compareKnownPathAssessments(left.assessment, right.assessment),
    );
  const bestWithDamageAlternatives = bestKnownPathAssessment(
    ranked.map(({ assessment }) => assessment),
  );
  const bartmossBranches = candidates.filter(({ assessment }) =>
    assessment.conditionalRiskReasons?.includes(
      "visible_breaker_may_trash_after_pass",
    ),
  );
  if (bartmossBranches.length === 0) return bestWithDamageAlternatives;
  return {
    ...bestWithDamageAlternatives,
    postEncounterBreakerBranches: (["retained", "trashed"] as const).map(
      (outcome) => {
        const branch = bartmossBranches
          .filter((candidate) => candidate.bartmossOutcome === outcome)
          .sort((left, right) =>
            compareKnownPathAssessments(left.assessment, right.assessment),
          )[0]?.assessment;
        return {
          outcome:
            outcome === "retained" ? "breaker_retained" : "breaker_trashed",
          blocked: branch?.blocked ?? true,
          canReachAccess: branch?.canReachAccess ?? false,
        };
      },
    ),
  };
}

function bestKnownPathAssessment(
  assessments: readonly KnownRezzedIcePathAssessment[],
): KnownRezzedIcePathAssessment {
  const best = assessments.slice().sort(compareKnownPathAssessments)[0]!;
  // Nominal cost cannot settle damage tolerance: the route owner also knows
  // this action's hand consumption, prevention and unknown-access reserve.
  // Retain only existing, fully checked damage-only candidates, without
  // expanding the search or relaxing any independent access barrier.
  const alternatives = new Map<
    string,
    Omit<KnownRezzedIcePathAssessment, "damageBudgetAlternatives">
  >();
  if (
    best.knownPathBlockedOnlyByDamage &&
    !best.conditionalAccessReasons?.length &&
    !best.conditionalRiskReasons?.length
  ) {
    const { damageBudgetAlternatives: _bestAlternatives, ...bestRoute } = best;
    const bestKey = JSON.stringify(bestRoute);
    for (const candidate of assessments.flatMap<KnownRezzedIcePathAssessment>(
      (assessment) => [
        assessment,
        ...(assessment.damageBudgetAlternatives ?? []),
      ],
    )) {
      const { damageBudgetAlternatives: _nested, ...assessment } = candidate;
      if (
        !assessment.knownPathBlockedOnlyByDamage ||
        assessment.conditionalAccessReasons?.length ||
        assessment.conditionalRiskReasons?.length
      )
        continue;
      const key = JSON.stringify(assessment);
      if (key !== bestKey) alternatives.set(key, assessment);
    }
  }
  return alternatives.size
    ? { ...best, damageBudgetAlternatives: [...alternatives.values()] }
    : best;
}

export function assessEngineCertifiedPostRezIcePath(
  iceCards: VisibleCard[],
  targetServerId: string,
  observedAtStateVersion: number,
  financedPostRezIceInstanceIds: ReadonlySet<string>,
  rigCards: VisibleCard[],
  runnerCredits: RunnerRunPathCreditBudgetInput,
  rootCards: RootCardLike[] = [],
  visibleCorpBidCapacity = 0,
  deflectorContext: VisibleDeflectorContext = {},
): KnownRezzedIcePathAssessment {
  const authoritativePath = iceCards.map((ice): IceCardLike => {
    if (ice.rezzed === true) return ice;
    if (!financedPostRezIceInstanceIds.has(ice.instanceId)) return ice;
    const quote = ice.effectivePostRezRunQuote;
    if (
      quote?.context !== "installed_post_rez" ||
      quote.complete !== true ||
      quote.cardId !== ice.instanceId ||
      quote.iceDefinitionId !== ice.definitionId ||
      quote.targetServerId !== targetServerId ||
      quote.projectedServerId !== targetServerId ||
      quote.expiresAtStateVersion !== observedAtStateVersion ||
      quote.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
      quote.effectiveRunQuote.iceDefinitionId !== ice.definitionId
    ) {
      return ice;
    }
    return {
      ...ice,
      effectiveRunQuote: quote.effectiveRunQuote,
      authoritativePostRezRunProjection: true,
    };
  });
  return assessKnownRezzedIcePath(
    authoritativePath,
    rigCards,
    runnerCredits,
    rootCards,
    visibleCorpBidCapacity,
    deflectorContext,
  );
}

function selectableSubtypeRigVariants(
  rigCards: VisibleCard[],
  context: VisibleDeflectorContext,
  availablePreRunCredits: number,
): Array<{
  rigCards: VisibleCard[];
  preRunPreparation?: NonNullable<
    KnownRezzedIcePathAssessment["preRunPreparation"]
  >;
}> {
  return rigCards.reduce<
    Array<{
      rigCards: VisibleCard[];
      preRunPreparation?: NonNullable<
        KnownRezzedIcePathAssessment["preRunPreparation"]
      >;
    }>
  >(
    (variants, card) => {
      if (!card.definitionId)
        return variants.map((variant) => ({
          ...variant,
          rigCards: [...variant.rigCards, card],
        }));
      if (card.selectedSubtype) {
        const change = cardImplementationForDefinitionId(
          card.definitionId,
        )?.icebreakerSubtypeChange;
        const canPrepareChange =
          change?.timing === "runner_main" &&
          (context.availableRunnerClicks ?? 0) >= change.cost.clicks;
        if (!canPrepareChange) {
          return variants.map((variant) => ({
            ...variant,
            rigCards: [...variant.rigCards, card],
          }));
        }
        return variants.flatMap((variant) => [
          {
            ...variant,
            rigCards: [...variant.rigCards, card],
          },
          ...(availablePreRunCredits >=
            (variant.preRunPreparation?.credits ?? 0) + change.cost.credits &&
          (context.availableRunnerClicks ?? 0) >=
            (variant.preRunPreparation?.clicks ?? 0) + change.cost.clicks
            ? change.choices
                .filter(
                  (selectedSubtype) => selectedSubtype !== card.selectedSubtype,
                )
                .map((selectedSubtype) => ({
                  rigCards: [...variant.rigCards, { ...card, selectedSubtype }],
                  preRunPreparation: {
                    credits:
                      (variant.preRunPreparation?.credits ?? 0) +
                      change.cost.credits,
                    clicks:
                      (variant.preRunPreparation?.clicks ?? 0) +
                      change.cost.clicks,
                    subtypeChanges: [
                      ...(variant.preRunPreparation?.subtypeChanges ?? []),
                      {
                        sourceCardInstanceId: card.instanceId,
                        sourceDefinitionId: card.definitionId!,
                        selectedSubtype,
                      },
                    ],
                  },
                }))
            : []),
        ]);
      }
      const choices = cardImplementationForDefinitionId(
        card.definitionId,
      )?.icebreakerSubtypeChange;
      if (
        choices?.timing !== "during_run" ||
        choices.limit !== "once_until_selected"
      )
        return variants.map((variant) => ({
          ...variant,
          rigCards: [...variant.rigCards, card],
        }));
      return variants.flatMap((variant) =>
        choices.choices.map((selectedSubtype) => ({
          ...variant,
          rigCards: [...variant.rigCards, { ...card, selectedSubtype }],
        })),
      );
    },
    [{ rigCards: [] }],
  );
}

function compareKnownPathAssessments(
  left: KnownRezzedIcePathAssessment,
  right: KnownRezzedIcePathAssessment,
): number {
  return (
    Number(right.canReachAccess) - Number(left.canReachAccess) ||
    // Losing an affordable hazard response is not a cheaper equivalent path.
    // In particular, a paid subtype change must not win merely because its
    // reduced budget makes the old avoidance cost disappear from the quote.
    (left.visibleIceRunHazards ?? []).filter((hazard) => hazard.unavoidable)
      .length -
      (right.visibleIceRunHazards ?? []).filter((hazard) => hazard.unavoidable)
        .length ||
    // A source-consuming dead end cannot establish missing coverage when an
    // intact-source branch instead proves a credit shortfall. Preserve that
    // branch's real payment need before comparing incomplete prefix prices.
    Number(runnerKnownPathAssessmentIsCostNoAccess(right)) -
      Number(runnerKnownPathAssessmentIsCostNoAccess(left)) ||
    (left.visibleBreakCost ?? 0) - (right.visibleBreakCost ?? 0) ||
    right.creditsAfterPath - left.creditsAfterPath ||
    Object.values(left.sourceStrainAfterPath ?? {}).reduce((a, b) => a + b, 0) -
      Object.values(right.sourceStrainAfterPath ?? {}).reduce(
        (a, b) => a + b,
        0,
      )
  );
}

type PathBreakAlternative = { key: string; assessment?: BreakAssessment };

type KnownPathOptions = {
  allowBreakingRunPathEffects: boolean;
  bartmossOutcome?: "retained" | "trashed";
  deferConditionalFullBreak?: boolean;
  deferDamageBeforeFutureLock?: boolean;
  preferFullGroupedBreak?: boolean;
  preRunPreparation?: KnownRezzedIcePathAssessment["preRunPreparation"];
  initialPassCount?: number;
  consumedTagPreventionSourceIds?: ReadonlySet<string>;
};

function assessKnownRezzedIcePathInternal(
  iceCards: IceCardLike[],
  rigCards: VisibleCard[],
  runnerCredits: RunnerRunPathCreditBudgetInput,
  rootCards: RootCardLike[],
  visibleCorpBidCapacity: number,
  initialRunPathEffects: RunPathProjectionEffect[],
  options: KnownPathOptions,
  initialBreakerStrengths?: Map<string, number>,
  deflectorContext: VisibleDeflectorContext = {},
): KnownRezzedIcePathAssessment {
  const policies = [new Map<string, string>()];
  const assessments: KnownRezzedIcePathAssessment[] = [];
  for (const policy of policies) {
    assessments.push(
      assessKnownRezzedIcePathBranch(
        iceCards,
        rigCards,
        runnerCredits,
        rootCards,
        visibleCorpBidCapacity,
        initialRunPathEffects,
        {
          ...options,
          chooseBreakAlternative(key, alternatives) {
            const bound = policy.get(key);
            if (bound !== undefined) {
              const selected = alternatives.find((a) => a.key === bound);
              if (!selected) throw Error("run_path_break_alternative_drift");
              return selected;
            }
            // Fork at the current quoted choice, before any outcome is known.
            // Every branch retains its exact prefix and its own full ledger;
            // a blocked result never triggers a retry or a repaired input.
            for (const alternative of alternatives.slice(1)) {
              const next = new Map(policy);
              next.set(key, alternative.key);
              policies.push(next);
            }
            const selected = alternatives[0]!;
            policy.set(key, selected.key);
            return selected;
          },
        },
        initialBreakerStrengths,
        deflectorContext,
      ),
    );
  }
  return bestKnownPathAssessment(assessments);
}

function assessKnownRezzedIcePathBranch(
  iceCards: IceCardLike[],
  rigCards: VisibleCard[],
  runnerCredits: RunnerRunPathCreditBudgetInput,
  rootCards: RootCardLike[],
  visibleCorpBidCapacity: number,
  initialRunPathEffects: RunPathProjectionEffect[],
  options: KnownPathOptions & {
    chooseBreakAlternative: (
      key: string,
      alternatives: readonly PathBreakAlternative[],
    ) => PathBreakAlternative;
  },
  initialBreakerStrengths?: Map<string, number>,
  deflectorContext: VisibleDeflectorContext = {},
): KnownRezzedIcePathAssessment {
  const creditBudget = normalizeRunnerRunPathCreditBudget(runnerCredits);
  // A projected source-state payment belongs to this analysis only. Cards
  // remain installed, occupying MU; callers' observed views stay immutable.
  rigCards = rigCards.map((card) => ({ ...card }));
  const consumedTagPreventionSourceIds = new Set(
    options.consumedTagPreventionSourceIds,
  );
  const preRunPreparation = options.preRunPreparation;
  if (
    preRunPreparation &&
    creditBudget.traceEligibleCredits < preRunPreparation.credits
  ) {
    return blockedPathAssessment(
      preRunPreparation.credits,
      creditBudget.credits - preRunPreparation.credits,
      0,
      undefined,
      undefined,
      0,
      false,
      0,
      "ice_unaffordable",
    );
  }
  // A preparation before the run spends general liquid credits. Consume the
  // same exact subset used for traces, retaining run-only money for the run.
  if (preRunPreparation)
    spendTraceEligibleCredits(creditBudget, preRunPreparation.credits);
  let visibleBreakCost = preRunPreparation?.credits ?? 0;
  const passFee = rootCards.reduce((sum, card) => {
    if (!card.known || card.rezzed !== true || !card.definitionId) return sum;
    const effect = cardImplementationForDefinitionId(
      card.definitionId,
    )?.fortRunWindows?.find(
      (window) =>
        window.kind === "runner_pay_or_end_run_after_passing_ice_on_this_fort",
    );
    return sum + (effect ? Math.max(0, Math.floor(effect.amount)) : 0);
  }, 0);
  let futureClicksLost = 0;
  let creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
  const visibleIceRunHazards: VisibleIceRunHazard[] = [];
  let assessedKnownIceCount = 0;
  let damageOnlyBlock: KnownRezzedIcePathAssessment | undefined;
  let firstKnownIceBreakable = false;
  let activeRunPathEffects = initialRunPathEffects.slice();
  const conditionalAccessReasons = new Set<string>();
  const runEndTrashSourceIds = new Set<string>();
  let consumedBreakerId: string | undefined;
  const maintenanceSourceIds = new Set<string>();
  const carryingBreakerIds = new Set<string>();
  const wearTotals = new Map<string, number>();
  const paidBreaks: BreakAssessment[] = [];
  const spendPathBreak = (
    assessment: BreakAssessment,
    encounterRig: VisibleCard[],
  ) => {
    paidBreaks.push(assessment);
    if (assessment.sourceReturnsToGrip) {
      const index = rigCards.findIndex(
        (card) => card.instanceId === assessment.breakerInstanceId,
      );
      if (index < 0)
        throw Error("projected_return_to_grip_breaker_source_unavailable");
      rigCards.splice(index, 1);
      // The filtered encounter snapshot can outlive the first subroutine.
      // Do not quote the same returned breaker for any remaining subroutine.
      if (encounterRig !== rigCards) {
        const position = encounterRig.findIndex(
          (c) => c.instanceId === assessment.breakerInstanceId,
        );
        if (position >= 0) encounterRig.splice(position, 1);
      }
    }
    if (assessment.sourceEntersMaintenance) {
      const source = rigCards.find(
        (card) => card.instanceId === assessment.breakerInstanceId,
      );
      if (!source || source.maintenance === true)
        throw Error("projected_maintenance_break_source_unavailable");
      source.maintenance = true;
      maintenanceSourceIds.add(source.instanceId);
    }
    if (assessment.carriesStrengthAcrossIce)
      carryingBreakerIds.add(assessment.breakerInstanceId);
    if (assessment.runEndTrashSourceIfUsed)
      runEndTrashSourceIds.add(assessment.breakerInstanceId);
    if (assessment.conditionalAccessReason)
      conditionalAccessReasons.add(assessment.conditionalAccessReason);
    spendBreakerCreditsAndApplySideEffects(creditBudget, assessment);
  };
  const conditionalRiskReasons = new Set<string>();
  const conditionalModeSources: Array<{
    iceInstanceId: string;
    subroutineId: string;
  }> = [];
  let visibleCorpCreditsThroughPath = visibleCorpBidCapacity;
  let netOrCoreDamagePreventionRemaining =
    deflectorContext.netOrCoreDamagePreventionRemaining ?? 0;
  let runDamagePreventionRemaining =
    deflectorContext.runDamagePreventionRemaining ?? 0;
  let runnerTraceSupportQuote = deflectorContext.runnerTraceSupportQuote
    ? cloneVisibleRunnerTraceSupportQuote(
        deflectorContext.runnerTraceSupportQuote,
      )
    : undefined;
  const breakersAtRiskOfBeingTrashed = new Set<string>();
  const fullyBrokenIceInstanceIds: string[] = [];
  const paidSubroutineBreaks: NonNullable<
    KnownRezzedIcePathAssessment["paidSubroutineBreaks"]
  > = [];
  const deferredNextEncounterDamage: NonNullable<
    KnownRezzedIcePathAssessment["deferredNextEncounterDamage"]
  > = [];
  let requiredFullBreakIceIndex: number | undefined;
  const breakerState: VisibleRunBreakerState = {
    strengthByBreakerInstanceId: new Map(
      rigCards.map((card) => [
        card.instanceId,
        breakerStrengthWithoutEncounterCondition(
          card,
          visibleBreakerStrengthForTargetServer(
            card,
            deflectorContext.targetServerId,
          ),
        ),
      ]),
    ),
    pendingFreeBreaks: [],
  };
  const carriedBreakerStrengths = breakerState.strengthByBreakerInstanceId;
  if (initialBreakerStrengths) {
    for (const [instanceId, strength] of initialBreakerStrengths) {
      carriedBreakerStrengths.set(instanceId, strength);
    }
  }
  const payPassFees = (count: number, iceIndex: number) => {
    const cost = passFee * count;
    if (cost <= 0) return undefined;
    const payment = projectGeneralCreditPayment(creditBudget, cost);
    if (!payment.affordable) {
      return blockedPathAssessment(
        visibleBreakCost + cost,
        payment.creditsAfterPath,
        iceIndex,
        iceCards[iceIndex]?.definitionId,
        iceCards[iceIndex]?.subtypes,
        visibleBreakCost,
        firstKnownIceBreakable,
        assessedKnownIceCount,
        "later_ice_unaffordable_after_prior_ice_cost",
      );
    }
    spendGeneralCredits(creditBudget, cost);
    visibleBreakCost += cost;
    creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
    return undefined;
  };
  const initialPassFailure = payPassFees(
    Math.max(0, Math.floor(options.initialPassCount ?? 0)),
    iceCards.length,
  );
  if (initialPassFailure) return initialPassFailure;
  let pendingPassIndex: number | undefined;
  for (const { ice, iceIndex } of iceCards
    .map((ice, iceIndex) => ({ ice, iceIndex }))
    .reverse()) {
    // Charge after the previous encounter, including skipped unknown ICE.
    // Reserving the money up front would incorrectly shield it from credit loss.
    if (pendingPassIndex !== undefined) {
      const failure = payPassFees(1, pendingPassIndex);
      if (failure) return failure;
    }
    pendingPassIndex = iceIndex;
    // Encounter pumps serve every subroutine here, but expire before the next ICE.
    let breakerStrengths = new Map(carriedBreakerStrengths);
    const iceDefinitionId = ice.definitionId;
    if (
      !iceDefinitionId ||
      !ice.known ||
      (ice.rezzed !== true && ice.authoritativePostRezRunProjection !== true)
    )
      continue;
    const breakingProhibited =
      runPathEffectsPreventFutureBreaking(activeRunPathEffects) ||
      (ice.instanceId !== undefined &&
        deflectorContext.prohibitBreakingIceInstanceIds?.includes(
          ice.instanceId,
        ));
    const rigCardsForEncounter = breakingProhibited
      ? []
      : rigCards.filter(
          (card) =>
            card.maintenance !== true &&
            !breakersAtRiskOfBeingTrashed.has(card.instanceId) &&
            !(
              deflectorContext.prohibitNoisyIcebreakers === true &&
              card.subtypes?.includes("noisy")
            ),
        );
    requireEffectiveRunQuoteForKnownRezzedIce(ice);
    const effectiveIce = projectIceForRunPathEffects(
      ice,
      activeRunPathEffects,
      iceIndex,
    );
    if (!effectiveIce.subtypes?.includes("sentry")) {
      breakerState.pendingFreeBreaks = [];
    }
    const pathCostBeforeIce = visibleBreakCost;
    assessedKnownIceCount += 1;
    const quote = requireEffectiveRunQuoteForKnownRezzedIce(effectiveIce);
    if (!quote) continue;
    paidBreaks.length = 0;
    const finishWear = () =>
      applyPathWear(
        paidBreaks,
        quote.subroutines.length,
        rigCards,
        carriedBreakerStrengths,
        wearTotals,
        effectiveIce.fullBreakRestrictedToSource,
      );
    breakerStrengths = conditionalBreakerStrengthsForIce(
      effectiveIce,
      rigCards,
      carriedBreakerStrengths,
      deflectorContext.conditionalStrengthBindingRig,
    );
    branchEncounterStrength(
      deflectorContext.futureStrengthFrame,
      effectiveIce,
      rigCards,
      rigCardsForEncounter,
      breakerStrengths,
      options.chooseBreakAlternative,
    );
    for (const subroutine of quote.subroutines.filter(
      isConditionalModalProjection,
    ))
      conditionalModeSources.push({
        iceInstanceId: quote.iceInstanceId,
        subroutineId: subroutine.id,
      });
    for (const effect of quote.conditionalEncounterEffects ?? []) {
      if (
        effect.kind === "corp_paid_add_end_the_run_subroutine" &&
        visibleCorpCreditsThroughPath >= effect.creditCost
      ) {
        conditionalAccessReasons.add("visible_corp_paid_encounter_etr");
      }
      if (effect.kind === "random_encounter_run_end")
        conditionalAccessReasons.add("visible_random_encounter_run_end");
      if (effect.kind === "random_encounter_subtype") {
        conditionalAccessReasons.add("visible_random_encounter_subtype");
      }
      if (effect.kind === "random_strength_or_derez_auto_pass") {
        conditionalAccessReasons.add("visible_random_encounter_strength");
      }
    }
    for (const subroutine of quote.subroutines) {
      if (subroutine.lastPassageCondition?.status === "unknown")
        conditionalAccessReasons.add("unresolved_prior_ice_passage");
      if (subroutine.type === "random_damage") {
        conditionalRiskReasons.add("visible_random_damage");
      }
      if (
        subroutine.type === "corp_burn_hosted_ice_trash_program" &&
        (subroutine.publicHostedIceForProgramTrash ?? 0) > 0
      ) {
        conditionalRiskReasons.add("visible_optional_corp_program_trash");
      }
      if (
        subroutine.type === "first_encounter_outermost_rewind" &&
        subroutine.firstOutermostRewindAvailable === true
      ) {
        conditionalAccessReasons.add("visible_first_encounter_rewind");
      }
      if (subroutine.type === "rewind_run_to_rezzed_ice_by_die") {
        conditionalAccessReasons.add("visible_random_rewind");
      }
    }
    const endTheRunCount = quote.subroutines.filter(
      isVisibleHardEndRunSubroutine,
    ).length;
    const deflectorContextAtEncounter = {
      ...deflectorContext,
      visibleCorpCredits:
        (deflectorContext.visibleCorpCredits ?? visibleCorpBidCapacity) +
        (visibleCorpCreditsThroughPath - visibleCorpBidCapacity),
    };
    const activeDeflectors = quote.subroutines.filter(
      (subroutine) =>
        visibleDeflectorSubroutineCanResolve(
          subroutine,
          deflectorContextAtEncounter,
        ) ||
        visibleCorpPaidRunSubroutineCanResolve(
          subroutine,
          deflectorContextAtEncounter.visibleCorpCredits,
        ),
    );
    const accessPreservingBreakCount = endTheRunCount + activeDeflectors.length;
    const programProtectionSubroutines = quote.subroutines.filter(
      isVisibleTrashUnlessRunnerPaysSubroutine,
    );
    for (const subroutine of programProtectionSubroutines) {
      if (!Number.isSafeInteger(subroutine.amount) || subroutine.amount! < 0) {
        throw new Error(
          `runner_known_program_protection_payment_invalid_amount:${quote.iceInstanceId}:${subroutine.id}`,
        );
      }
    }
    // The path preserves the actual rig. Sacrificing a program would need
    // its own bound projection; a known trash effect is not a free pass.
    const requiresProgramProtection = rigCards.some(
      (card) =>
        card.type === "program" &&
        !breakersAtRiskOfBeingTrashed.has(card.instanceId),
    );
    const additionalBreakCostPerSubroutine =
      quote.breakSubroutineAdditionalCostPerSubroutine ?? 0;
    const encounterTax = activeRunPathEffects.reduce(
      (sum, effect) =>
        sum + Math.max(0, Math.floor(effect.addsFutureEncounterCost ?? 0)),
      ice.instanceId === deflectorContext.encounterEntryTax?.paidIceInstanceId
        ? 0
        : (deflectorContext.encounterEntryTax?.amount ?? 0),
    );
    if (encounterTax > 0) {
      const payment = projectGeneralCreditPayment(creditBudget, encounterTax);
      if (!payment.affordable) {
        return blockedPathAssessment(
          visibleBreakCost + encounterTax,
          payment.creditsAfterPath,
          iceIndex,
          effectiveIce.definitionId,
          effectiveIce.subtypes,
          pathCostBeforeIce,
          firstKnownIceBreakable,
          assessedKnownIceCount,
          pathCostBeforeIce > 0
            ? "later_ice_unaffordable_after_prior_ice_cost"
            : "ice_unaffordable",
        );
      }
      visibleBreakCost += encounterTax;
      spendGeneralCredits(creditBudget, encounterTax);
      creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
    }
    if (
      requiredFullBreakIceIndex === iceIndex ||
      (options.preferFullGroupedBreak &&
        (accessPreservingBreakCount > 0 ||
          (requiresProgramProtection &&
            programProtectionSubroutines.length > 0)) &&
        accessPreservingBreakCount < quote.subroutines.length)
    ) {
      // Both a next-encounter obligation and an optional complete group are
      // quoted together. None of the subroutines is paid for or fired twice.
      let assessment = runPathEffectsPreventFutureBreaking(activeRunPathEffects)
        ? undefined
        : minimumCreditsToBreakVisibleSubroutines(
            effectiveIceForQuote(effectiveIce, quote),
            rigCardsForEncounter,
            quote.subroutines,
            breakerStrengths,
            additionalBreakCostPerSubroutine,
            breakerState.pendingFreeBreaks,
            deflectorContext.allowRandomBreakAttempts,
            creditBudget,
          );
      // A grouped break may consume the only source needed at the next ICE.
      if (assessment?.sourceEntersMaintenance) {
        const alternatives = sourceStateBreakAlternatives(
          effectiveIceForQuote(effectiveIce, quote),
          rigCardsForEncounter,
          quote.subroutines,
          breakerStrengths,
          additionalBreakCostPerSubroutine,
          deflectorContext.allowRandomBreakAttempts,
          assessment,
        );
        assessment = options.chooseBreakAlternative(
          quote.iceInstanceId + ":group",
          alternatives.map((assessment) => ({
            key: JSON.stringify(assessment),
            assessment,
          })),
        ).assessment;
      }
      const payment = assessment
        ? projectBreakerCreditPayment(creditBudget, assessment)
        : undefined;
      if (!assessment || !payment?.affordable) {
        return blockedPathAssessment(
          visibleBreakCost + (assessment?.cost ?? 0),
          payment?.creditsAfterPath ?? creditBudget.credits,
          iceIndex,
          effectiveIce.definitionId,
          effectiveIce.subtypes,
          pathCostBeforeIce,
          firstKnownIceBreakable,
          assessedKnownIceCount,
          assessment ? "ice_unaffordable" : "ice_unbreakable",
        );
      }
      visibleBreakCost += assessment.cost;
      futureClicksLost += assessment.futureClicksLost ?? 0;
      spendPathBreak(assessment, rigCardsForEncounter);
      advanceVisibleRunBreakerState(breakerState, assessment, true);
      recordProjectedBreakerStrength(
        assessment,
        breakerStrengths,
        carriedBreakerStrengths,
      );
      if (assessment.conditionalRiskReason) {
        conditionalRiskReasons.add(assessment.conditionalRiskReason);
        if (options.bartmossOutcome !== "retained")
          breakersAtRiskOfBeingTrashed.add(assessment.breakerInstanceId);
      }
      fullyBrokenIceInstanceIds.push(effectiveIce.instanceId!);
      finishWear();
      creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
      firstKnownIceBreakable = true;
      requiredFullBreakIceIndex = undefined;
      if (
        !quote.conditionalEncounterEffects?.some(
          (effect) => effect.kind === "random_strength_or_derez_auto_pass",
        )
      ) {
        activeRunPathEffects = activeRunPathEffects.filter(
          (effect) => effect.expiresAfterNextEncounter !== true,
        );
      }
      continue;
    }
    if (accessPreservingBreakCount > 0) {
      let breakAssessment = runPathEffectsPreventFutureBreaking(
        activeRunPathEffects,
      )
        ? undefined
        : minimumCreditsToBreakEndTheRunSubroutines(
            effectiveIceForQuote(effectiveIce, quote),
            rigCardsForEncounter,
            accessPreservingBreakCount,
            breakerStrengths,
            additionalBreakCostPerSubroutine,
            breakerState.pendingFreeBreaks,
            quote.subroutines.filter(
              (subroutine) =>
                isVisibleHardEndRunSubroutine(subroutine) ||
                activeDeflectors.includes(subroutine),
            ),
            deflectorContext.allowRandomBreakAttempts,
            creditBudget,
          );
      if (breakAssessment) {
        const alternatives = sourceStateBreakAlternatives(
          effectiveIceForQuote(effectiveIce, quote),
          rigCardsForEncounter,
          quote.subroutines.filter(
            (subroutine) =>
              isVisibleHardEndRunSubroutine(subroutine) ||
              activeDeflectors.includes(subroutine),
          ),
          breakerStrengths,
          additionalBreakCostPerSubroutine,
          deflectorContext.allowRandomBreakAttempts,
          breakAssessment,
        );
        if (
          alternatives.some(
            (a) =>
              a.sourceEntersMaintenance ||
              (a.wear &&
                accessPreservingBreakCount === quote.subroutines.length),
          )
        )
          breakAssessment = options.chooseBreakAlternative(
            `${quote.iceInstanceId}:access`,
            alternatives.map((assessment) => ({
              key: JSON.stringify(assessment),
              assessment,
            })),
          ).assessment;
      }
      if (
        deflectorContext.singleStopFromRig &&
        iceCards.length === 1 &&
        !breakingProhibited &&
        (!breakAssessment ||
          !projectBreakerCreditPayment(creditBudget, breakAssessment)
            .affordable)
      ) {
        const once = singleUseStopPayment(
          effectiveIce,
          quote,
          rigCardsForEncounter,
          additionalBreakCostPerSubroutine,
        );
        if (
          once &&
          projectBreakerCreditPayment(creditBudget, once).affordable
        ) {
          breakAssessment = once;
          consumedBreakerId = once.breakerInstanceId;
        }
      }
      if (!breakAssessment) {
        return {
          ...blockedPathAssessment(
            visibleBreakCost,
            creditBudget.credits,
            iceIndex,
            effectiveIce.definitionId,
            effectiveIce.subtypes,
            visibleBreakCost,
            firstKnownIceBreakable,
            assessedKnownIceCount,
            "ice_unbreakable",
          ),
          ...(visibleIceRunHazards.length
            ? { visibleIceRunHazardsBeforeBlock: visibleIceRunHazards }
            : {}),
        };
      }
      const payment = projectBreakerCreditPayment(
        creditBudget,
        breakAssessment,
      );
      if (!payment.affordable) {
        return {
          ...blockedPathAssessment(
            visibleBreakCost + breakAssessment.cost,
            payment.creditsAfterPath,
            iceIndex,
            effectiveIce.definitionId,
            effectiveIce.subtypes,
            visibleBreakCost,
            firstKnownIceBreakable,
            assessedKnownIceCount,
            visibleBreakCost > 0
              ? "later_ice_unaffordable_after_prior_ice_cost"
              : "ice_unaffordable",
          ),
          ...(visibleIceRunHazards.length
            ? { visibleIceRunHazardsBeforeBlock: visibleIceRunHazards }
            : {}),
        };
      }
      visibleBreakCost += breakAssessment.cost;
      if (breakAssessment.conditionalRiskReason)
        conditionalRiskReasons.add(breakAssessment.conditionalRiskReason);
      futureClicksLost += breakAssessment.futureClicksLost ?? 0;
      spendPathBreak(breakAssessment, rigCardsForEncounter);
      if (consumedBreakerId)
        rigCards = rigCards.filter((c) => c.instanceId !== consumedBreakerId);
      advanceVisibleRunBreakerState(
        breakerState,
        breakAssessment,
        (quote?.subroutines.length ?? 0) === accessPreservingBreakCount,
      );
      if (
        breakAssessment.conditionalRiskReason &&
        options.bartmossOutcome !== "retained"
      ) {
        breakersAtRiskOfBeingTrashed.add(breakAssessment.breakerInstanceId);
      }
      creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
      firstKnownIceBreakable = true;
      recordProjectedBreakerStrength(
        breakAssessment,
        breakerStrengths,
        carriedBreakerStrengths,
      );
    }
    // Breaks are paid before unbroken subroutines fire. Reserve the actual
    // access-preserving source/payment before comparing an optional credit
    // loss with a break, including clamping to the remaining general money.
    for (const subroutine of quote.subroutines) {
      if (!isVisibleRunnerCreditLossSubroutine(subroutine)) continue;
      const lossAmount = Math.min(
        creditBudget.traceEligibleCredits,
        visibleRunnerCreditLossAmount(subroutine),
      );
      if (lossAmount <= 0) continue;
      let breakAssessment = minimumCreditsToBreakVisibleSubroutines(
        effectiveIceForQuote(effectiveIce, quote),
        rigCardsForEncounter,
        [subroutine],
        breakerStrengths,
        additionalBreakCostPerSubroutine,
        undefined,
        deflectorContext.allowRandomBreakAttempts,
        creditBudget,
      );
      const alternatives = sourceStateBreakAlternatives(
        effectiveIceForQuote(effectiveIce, quote),
        rigCardsForEncounter,
        [subroutine],
        breakerStrengths,
        additionalBreakCostPerSubroutine,
        deflectorContext.allowRandomBreakAttempts,
        breakAssessment,
      );
      const consumesSource = alternatives.some(
        (a) => a.sourceEntersMaintenance,
      );
      if (consumesSource)
        breakAssessment = options.chooseBreakAlternative(
          `${quote.iceInstanceId}:loss:${subroutine.id}`,
          [
            { key: "lose_credits" },
            ...alternatives
              .filter(
                (a) => projectBreakerCreditPayment(creditBudget, a).affordable,
              )
              .map((assessment) => ({
                key: JSON.stringify(assessment),
                assessment,
              })),
          ],
        ).assessment;
      const breakPayment = breakAssessment
        ? projectBreakerCreditPayment(creditBudget, breakAssessment)
        : undefined;
      if (
        breakAssessment &&
        breakPayment?.affordable &&
        (consumesSource || breakAssessment.cost < lossAmount)
      ) {
        visibleBreakCost += breakAssessment.cost;
        futureClicksLost += breakAssessment.futureClicksLost ?? 0;
        spendPathBreak(breakAssessment, rigCardsForEncounter);
        firstKnownIceBreakable = true;
        recordProjectedBreakerStrength(
          breakAssessment,
          breakerStrengths,
          carriedBreakerStrengths,
        );
      } else {
        visibleBreakCost += lossAmount;
        // Loss neither spends run-only/breaker credits nor activates a bank.
        spendTraceEligibleCredits(creditBudget, lossAmount);
      }
      creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
    }
    const preservationPaymentSubroutines = quote.subroutines.filter(
      (subroutine) =>
        isVisiblePayEndRunSubroutine(subroutine) ||
        (requiresProgramProtection &&
          isVisibleTrashUnlessRunnerPaysSubroutine(subroutine)),
    );
    for (const subroutine of preservationPaymentSubroutines) {
      const payCost = isVisibleTrashUnlessRunnerPaysSubroutine(subroutine)
        ? subroutine.amount!
        : Math.max(0, Math.floor(subroutine.amount ?? 0));
      const breakAssessment = runPathEffectsPreventFutureBreaking(
        activeRunPathEffects,
      )
        ? undefined
        : minimumCreditsToBreakVisibleSubroutines(
            effectiveIceForQuote(effectiveIce, quote),
            rigCardsForEncounter,
            [subroutine],
            breakerStrengths,
            additionalBreakCostPerSubroutine,
            breakerState.pendingFreeBreaks,
            deflectorContext.allowRandomBreakAttempts,
            creditBudget,
          );
      const payment = bestAccessPreservingPayment(
        creditBudget,
        payCost,
        breakAssessment,
      );
      if (!payment.affordable) {
        return blockedPathAssessment(
          visibleBreakCost + payment.cost,
          payment.creditsAfterPath,
          iceIndex,
          effectiveIce.definitionId,
          effectiveIce.subtypes,
          pathCostBeforeIce,
          firstKnownIceBreakable,
          assessedKnownIceCount,
          pathCostBeforeIce > 0
            ? "later_ice_unaffordable_after_prior_ice_cost"
            : "ice_unaffordable",
        );
      }
      visibleBreakCost += payment.cost;
      if (payment.breakAssessment) {
        if (isConditionalModalProjection(subroutine))
          paidSubroutineBreaks.push({
            iceInstanceId: quote.iceInstanceId,
            subroutineId: subroutine.id,
          });
        futureClicksLost += payment.breakAssessment.futureClicksLost ?? 0;
        spendPathBreak(payment.breakAssessment, rigCardsForEncounter);
        if (isVisibleTrashUnlessRunnerPaysSubroutine(subroutine)) {
          advanceVisibleRunBreakerState(
            breakerState,
            payment.breakAssessment,
            quote.subroutines.length === 1,
          );
        }
      } else {
        spendGeneralCredits(creditBudget, payment.cost);
      }
      creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
      firstKnownIceBreakable = true;
      if (payment.breakAssessment) {
        recordProjectedBreakerStrength(
          payment.breakAssessment,
          breakerStrengths,
          carriedBreakerStrengths,
        );
      }
    }
    const visibleHazardProjections = visibleIceRunHazardsForQuote({
      quote,
      ice: effectiveIce,
      iceIndex,
      rigCards: rigCardsForEncounter,
      tagPrevention: {
        rigCards,
        consumedSourceIds: consumedTagPreventionSourceIds,
      },
      creditBudget,
      visibleCorpBidCapacity: visibleCorpCreditsThroughPath,
      breakerStrengths,
      additionalBreakCostPerSubroutine,
      ...(runnerTraceSupportQuote ? { runnerTraceSupportQuote } : {}),
      ...(deflectorContext.runnerTraceCreditLimit !== undefined
        ? { runnerTraceCreditLimit: deflectorContext.runnerTraceCreditLimit }
        : {}),
      ...(deflectorContext.traceRulesProfile
        ? { traceRulesProfile: deflectorContext.traceRulesProfile }
        : {}),
      ...(deflectorContext.runTraceLinkBonus !== undefined
        ? { runTraceLinkBonus: deflectorContext.runTraceLinkBonus }
        : {}),
      ...(deflectorContext.excludeStealthTraceCredits
        ? { excludeStealthTraceCredits: true }
        : {}),
    });
    const avoidedVisibleHazardSubroutineIds = new Set<string>();
    for (const projection of visibleHazardProjections) {
      const { avoidancePayment } = projection;
      const hazard = applyVisibleDamagePrevention(
        projection.hazard,
        netOrCoreDamagePreventionRemaining,
        runDamagePreventionRemaining,
      );
      netOrCoreDamagePreventionRemaining -=
        hazard.freeDamagePreventionApplied ?? 0;
      runDamagePreventionRemaining -= hazard.runDamagePreventionApplied ?? 0;
      visibleIceRunHazards.push(hazard);
      if (avoidancePayment && avoidancePayment.kind !== "tag_prevention") {
        avoidedVisibleHazardSubroutineIds.add(hazard.subroutineId);
      }
      if (avoidancePayment?.kind === "breaker") {
        paidSubroutineBreaks.push({
          iceInstanceId: quote.iceInstanceId,
          subroutineId: hazard.subroutineId,
        });
        visibleBreakCost += avoidancePayment.assessment.cost;
        futureClicksLost += avoidancePayment.assessment.futureClicksLost ?? 0;
        spendPathBreak(avoidancePayment.assessment, rigCardsForEncounter);
        recordProjectedBreakerStrength(
          avoidancePayment.assessment,
          breakerStrengths,
          carriedBreakerStrengths,
        );
      } else if (avoidancePayment) {
        visibleBreakCost += avoidancePayment.cost;
        spendTraceEligibleCredits(creditBudget, avoidancePayment.cost);
        if (avoidancePayment.kind === "tag_prevention") {
          for (const sourceId of avoidancePayment.trashedSourceIds)
            consumedTagPreventionSourceIds.add(sourceId);
        }
      }
      if (projection.traceCreditPoolSpent && runnerTraceSupportQuote) {
        runnerTraceSupportQuote = spendVisibleTraceCreditPool(
          runnerTraceSupportQuote,
          projection.traceCreditPoolSpent,
          deflectorContext.excludeStealthTraceCredits === true,
        );
      }
      if (
        projection.traceSupportSourceIdsConsumed?.length &&
        runnerTraceSupportQuote
      ) {
        runnerTraceSupportQuote = consumeVisibleTraceSupportSources(
          runnerTraceSupportQuote,
          projection.traceSupportSourceIdsConsumed,
        );
      }
      if (projection.ordinaryModeCreditLoss !== undefined) {
        const loss = Math.min(
          creditBudget.traceEligibleCredits,
          projection.ordinaryModeCreditLoss,
        );
        spendTraceEligibleCredits(creditBudget, loss);
        visibleBreakCost += loss;
        conditionalRiskReasons.add(
          "visible_corp_exclusive_ordinary_credit_loss",
        );
      } else if (projection.conditionalCreditLoss !== undefined) {
        const loss = Math.min(
          creditBudget.credits,
          creditBudget.traceEligibleCredits,
          projection.conditionalCreditLoss,
        );
        spendGeneralCredits(creditBudget, loss, false);
        visibleBreakCost += loss;
        conditionalRiskReasons.add("visible_trace_success_bounded_cash_loss");
      }
      creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
    }
    // Current restrictions also cover the late run-effect/damage breaks below.
    // Only recursive future suffixes may consume this encounter's expiring
    // effects now. Unknown ICE and random auto-pass cannot prove consumption.
    const effectsForFutureEncounters = !quote.conditionalEncounterEffects?.some(
      (effect) => effect.kind === "random_strength_or_derez_auto_pass",
    )
      ? activeRunPathEffects.filter(
          (effect) => effect.expiresAfterNextEncounter !== true,
        )
      : activeRunPathEffects.slice();
    const futureIce = iceCards.slice(0, Math.max(0, iceIndex));
    const runPathEffects = pathProjectionEffectsForQuote(quote).filter(
      ({ effect, sourceSubroutine }) =>
        !avoidedVisibleHazardSubroutineIds.has(sourceSubroutine.id) &&
        !runPathEffectAlreadyVisibleOnFutureIce(effect, futureIce) &&
        !(
          futureIce.length === 0 &&
          subroutineOnlyAffectsNextEncounter(sourceSubroutine)
        ),
    );
    if (
      !options.deferDamageBeforeFutureLock &&
      runPathEffects.some(
        ({ effect }) => effect.preventsFutureBreaking === true,
      )
    ) {
      // Break the access lock first, then price damage with the strength
      // already bought for this encounter. The separate deferred branch
      // retains unpaid damage explicitly for the hand-budget owner.
      runPathEffects.sort(
        (left, right) =>
          Number(left.sourceSubroutine.type === "do_damage") -
          Number(right.sourceSubroutine.type === "do_damage"),
      );
    }
    const futureEncounterContext: VisibleDeflectorContext = {
      ...deflectorContextAtEncounter,
      ...(runnerTraceSupportQuote ? { runnerTraceSupportQuote } : {}),
      netOrCoreDamagePreventionRemaining,
      runDamagePreventionRemaining,
    };
    const newlyQueuedRunPathEffects: RunPathProjectionEffect[] = [];
    for (const [
      effectIndex,
      { effect, sourceSubroutine },
    ] of runPathEffects.entries()) {
      const nextIce = futureIce.at(-1);
      if (
        options.deferConditionalFullBreak &&
        sourceSubroutine.type ===
          "set_next_encounter_unless_fully_break_damage" &&
        !runPathEffectsPreventFutureBreaking(activeRunPathEffects) &&
        nextIce?.known === true &&
        nextIce.instanceId &&
        (nextIce.rezzed === true ||
          nextIce.authoritativePostRezRunProjection === true) &&
        nextIce.effectiveRunQuote &&
        !nextIce.effectiveRunQuote.conditionalEncounterEffects?.length
      ) {
        // Unknown or conditional next encounters cannot certify this branch.
        // The ordinary source-break branch is evaluated independently above.
        requiredFullBreakIceIndex = iceIndex - 1;
        continue;
      }
      const matchingTraceHazard = visibleHazardProjections.find(
        ({ hazard }) => hazard.subroutineId === sourceSubroutine.id,
      )?.hazard;
      const unavoidableTraceRunLock = matchingTraceHazard?.preventsAccess
        ? matchingTraceHazard.unavoidable
        : unbrokenEffectIsUnavoidableTraceRunLock(
            effect,
            sourceSubroutine,
            Math.min(
              creditBudget.traceEligibleCredits,
              deflectorContext.runnerTraceCreditLimit ?? Infinity,
            ),
            {
              ...(deflectorContext.traceRulesProfile
                ? { traceRulesProfile: deflectorContext.traceRulesProfile }
                : {}),
              ...(runnerTraceSupportQuote ? { runnerTraceSupportQuote } : {}),
              ...(deflectorContext.runTraceLinkBonus !== undefined
                ? { runTraceLinkBonus: deflectorContext.runTraceLinkBonus }
                : {}),
              visibleCorpBidCapacity: visibleCorpCreditsThroughPath,
              ...(deflectorContext.excludeStealthTraceCredits
                ? { excludeStealthTraceCredits: true }
                : {}),
            },
          );
      let hardEffectKinds = hardUnbrokenRunEffectKinds(
        effect,
        futureIce.length,
        unavoidableTraceRunLock === undefined
          ? {}
          : { unavoidableTraceRunLock },
      );
      if (
        options.allowBreakingRunPathEffects &&
        hardEffectKinds.length === 1 &&
        hardEffectKinds[0] === "jack_out_lock" &&
        effect.expiresAfterNextEncounter === true &&
        futureIce.every(
          (future) =>
            future.known &&
            (future.rezzed === true ||
              future.authoritativePostRezRunProjection === true) &&
            requireEffectiveRunQuoteForKnownRezzedIce(future) !== undefined,
        )
      ) {
        // The inability to leave is not itself a paid obstacle. Certify the
        // complete known suffix with the actual no-break restriction still
        // active. The same projector prices its hazards and conditional access;
        // disabling optional-effect search keeps this proof bounded.
        const lockedSuffix = assessKnownRezzedIcePathInternal(
          futureIce,
          rigCards,
          cloneRunnerRunPathCreditBudget(creditBudget),
          rootCards,
          visibleCorpCreditsThroughPath,
          [...effectsForFutureEncounters, ...newlyQueuedRunPathEffects, effect],
          {
            allowBreakingRunPathEffects: false,
            initialPassCount: 1,
            preferFullGroupedBreak: options.preferFullGroupedBreak === true,
            consumedTagPreventionSourceIds,
          },
          new Map(carriedBreakerStrengths),
          futureEncounterContext,
        );
        if (
          lockedSuffix.canReachAccess &&
          !lockedSuffix.conditionalRiskReasons?.length &&
          !lockedSuffix.visibleIceRunHazards?.some(
            (hazard) => hazard.unavoidable,
          )
        ) {
          hardEffectKinds = [];
        }
      }
      const laterEffectPreventsFutureBreaking = runPathEffects
        .slice(effectIndex + 1)
        .some((entry) => entry.effect.preventsFutureBreaking === true);
      const coreProtectionRequired =
        deflectorContext.requireCoreDamageProtection === true &&
        sourceSubroutine.type === "do_damage" &&
        sourceSubroutine.damageType === "core" &&
        (sourceSubroutine.amount ?? 1) > 0;
      const prioritizeLaterAccessPreservation =
        !coreProtectionRequired &&
        laterEffectPreventsFutureBreaking &&
        hardEffectKinds.length === 1 &&
        hardEffectKinds[0] === "damage_or_program_trash";
      if (
        prioritizeLaterAccessPreservation &&
        sourceSubroutine.type === "do_damage"
      ) {
        damageOnlyBlock ??= hardUnbrokenEffectBlockedPathAssessment({
          visibleBreakCost,
          creditsAfterPath: creditBudget.credits,
          iceIndex,
          iceDefinitionId: effectiveIce.definitionId,
          iceSubtypes: effectiveIce.subtypes,
          creditsSpentBeforeUnpayableIce: visibleBreakCost,
          firstKnownIceBreakable,
          assessedKnownIceCount,
          effectKinds: hardEffectKinds,
          preventsFutureBreaking: false,
          unpayableReason: "ice_unaffordable",
        });
        continue;
      }
      if (hardEffectKinds.length > 0 && !prioritizeLaterAccessPreservation) {
        // Counterfactual suffixes disable recursive optional-effect search,
        // not a direct, fully quoted break of this mandatory subroutine.
        const breakAssessment = !runPathEffectsPreventFutureBreaking(
          activeRunPathEffects,
        )
          ? minimumCreditsToBreakVisibleSubroutines(
              effectiveIceForQuote(effectiveIce, quote),
              rigCardsForEncounter,
              [sourceSubroutine],
              breakerStrengths,
              additionalBreakCostPerSubroutine,
              undefined,
              deflectorContext.allowRandomBreakAttempts,
              creditBudget,
            )
          : undefined;
        const payment = breakAssessment
          ? projectBreakerCreditPayment(creditBudget, breakAssessment)
          : undefined;
        if (breakAssessment && payment?.affordable) {
          paidSubroutineBreaks.push({
            iceInstanceId: quote.iceInstanceId,
            subroutineId: sourceSubroutine.id,
          });
          visibleBreakCost += breakAssessment.cost;
          futureClicksLost += breakAssessment.futureClicksLost ?? 0;
          spendPathBreak(breakAssessment, rigCardsForEncounter);
          creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
          firstKnownIceBreakable = true;
          recordProjectedBreakerStrength(
            breakAssessment,
            breakerStrengths,
            carriedBreakerStrengths,
          );
          continue;
        }
        const blockedAssessment = hardUnbrokenEffectBlockedPathAssessment({
          visibleBreakCost:
            visibleBreakCost + Math.max(0, breakAssessment?.cost ?? 0),
          creditsAfterPath:
            payment && !payment.affordable
              ? payment.creditsAfterPath
              : creditBudget.credits,
          iceIndex,
          iceDefinitionId: effectiveIce.definitionId,
          iceSubtypes: effectiveIce.subtypes,
          creditsSpentBeforeUnpayableIce: visibleBreakCost,
          firstKnownIceBreakable,
          assessedKnownIceCount,
          effectKinds: hardEffectKinds,
          preventsFutureBreaking: effect.preventsFutureBreaking === true,
          ...(unavoidableTraceRunLock === undefined
            ? {}
            : { unavoidableTraceRunLock }),
          unpayableReason:
            breakAssessment === undefined
              ? "ice_unbreakable"
              : visibleBreakCost > 0
                ? "later_ice_unaffordable_after_prior_ice_cost"
                : "ice_unaffordable",
        });
        const deferredDamageAmount = sourceSubroutine.amount;
        if (
          !breakAssessment &&
          deflectorContext.quoteNextEncounterDamageForHandBudget === true &&
          sourceSubroutine.type ===
            "set_next_encounter_unless_fully_break_damage" &&
          sourceSubroutine.damageType === "net" &&
          typeof deferredDamageAmount === "number" &&
          Number.isSafeInteger(deferredDamageAmount) &&
          deferredDamageAmount > 0 &&
          hardEffectKinds.length === 1 &&
          hardEffectKinds[0] === "damage_or_program_trash" &&
          effect.preventsFutureBreaking !== true &&
          effect.preventsJackOut !== true
        ) {
          // The next actual encounter can cause damage. A face-down ICE
          // neither certifies an encounter nor rules one out. Continue
          // checking the suffix for independent access barriers.
          deferredNextEncounterDamage.push({
            iceInstanceId: quote.iceInstanceId,
            subroutineId: sourceSubroutine.id,
            sourceDefinitionId:
              sourceSubroutine.sourceDefinitionId ?? iceDefinitionId,
            amount: deferredDamageAmount,
          });
          damageOnlyBlock ??= blockedAssessment;
          continue;
        }
        if (
          sourceSubroutine.type === "do_damage" &&
          !coreProtectionRequired &&
          hardEffectKinds.length === 1 &&
          hardEffectKinds[0] === "damage_or_program_trash" &&
          effect.preventsFutureBreaking !== true &&
          effect.preventsJackOut !== true
        ) {
          // Damage tolerance belongs to the remote owner. Before it can waive
          // that floor, finish checking every remaining known access barrier.
          damageOnlyBlock ??= blockedAssessment;
          continue;
        }
        return {
          ...blockedAssessment,
          ...visibleIceRunHazardSummary(
            visibleIceRunHazards,
            creditsAfterAvoidingVisibleIceHazards,
          ),
        };
      }
      const breakAssessment =
        options.allowBreakingRunPathEffects &&
        !runPathEffectsPreventFutureBreaking(activeRunPathEffects)
          ? runPathEffectBreakAssessment({
              iceCards,
              iceIndex,
              ice: effectiveIce,
              quote,
              effect,
              sourceSubroutine,
              activeRunPathEffects: effectsForFutureEncounters,
              rigCards,
              rigCardsForEncounter,
              consumedTagPreventionSourceIds,
              rootCards,
              creditBudget,
              visibleCorpBidCapacity: visibleCorpCreditsThroughPath,
              deflectorContext: futureEncounterContext,
              breakerStrengths,
              carriedBreakerStrengths,
              additionalBreakCostPerSubroutine,
              preferFullGroupedBreak: options.preferFullGroupedBreak === true,
            })
          : undefined;
      if (breakAssessment && "missingSourceCoverage" in breakAssessment) {
        return blockedPathAssessment(
          visibleBreakCost,
          creditBudget.credits,
          iceIndex,
          effectiveIce.definitionId,
          effectiveIce.subtypes,
          visibleBreakCost,
          firstKnownIceBreakable,
          assessedKnownIceCount,
          "ice_unbreakable",
        );
      }
      if (breakAssessment) {
        const payment = projectBreakerCreditPayment(
          creditBudget,
          breakAssessment,
        );
        if (!payment.affordable) {
          return blockedPathAssessment(
            visibleBreakCost + breakAssessment.cost,
            payment.creditsAfterPath,
            iceIndex,
            effectiveIce.definitionId,
            effectiveIce.subtypes,
            visibleBreakCost,
            firstKnownIceBreakable,
            assessedKnownIceCount,
            visibleBreakCost > 0
              ? "later_ice_unaffordable_after_prior_ice_cost"
              : "ice_unaffordable",
          );
        }
        paidSubroutineBreaks.push({
          iceInstanceId: quote.iceInstanceId,
          subroutineId: sourceSubroutine.id,
        });
        visibleBreakCost += breakAssessment.cost;
        futureClicksLost += breakAssessment.futureClicksLost ?? 0;
        spendPathBreak(breakAssessment, rigCardsForEncounter);
        creditsAfterAvoidingVisibleIceHazards = creditBudget.credits;
        firstKnownIceBreakable = true;
        recordProjectedBreakerStrength(
          breakAssessment,
          breakerStrengths,
          carriedBreakerStrengths,
        );
      } else {
        newlyQueuedRunPathEffects.push(effect);
      }
    }
    finishWear();
    activeRunPathEffects = [
      ...effectsForFutureEncounters,
      ...newlyQueuedRunPathEffects,
    ];
    visibleCorpCreditsThroughPath += (quote?.subroutines ?? [])
      .filter((subroutine) => subroutine.type === "corp_gain_credit")
      .reduce(
        (sum, subroutine) =>
          sum + Math.max(0, Math.floor(subroutine.amount ?? 0)),
        0,
      );
  }
  if (pendingPassIndex !== undefined) {
    const failure = payPassFees(1, pendingPassIndex);
    if (failure) return failure;
  }
  if (
    conditionalModeSources.some(
      (source) =>
        !fullyBrokenIceInstanceIds.includes(source.iceInstanceId) &&
        !paidSubroutineBreaks.some(
          (broken) =>
            broken.iceInstanceId === source.iceInstanceId &&
            broken.subroutineId === source.subroutineId,
        ),
    )
  )
    conditionalRiskReasons.add("visible_corp_exclusive_subroutine_mode");
  if (damageOnlyBlock) {
    return {
      ...damageOnlyBlock,
      knownPathBlockedOnlyByDamage: true,
      ...(deferredNextEncounterDamage.length
        ? { deferredNextEncounterDamage }
        : {}),
      ...(runEndTrashSourceIds.size
        ? { runEndTrashSourceIds: [...runEndTrashSourceIds] }
        : {}),
      ...(maintenanceSourceIds.size
        ? { maintenanceSourceIds: [...maintenanceSourceIds] }
        : {}),
      ...(fullyBrokenIceInstanceIds.length
        ? { fullyBrokenIceInstanceIds }
        : {}),
      ...(paidSubroutineBreaks.length ? { paidSubroutineBreaks } : {}),
      visibleBreakCost,
      futureClicksLost,
      ...(preRunPreparation ? { preRunPreparation } : {}),
      conditionalAccessReasons: [...conditionalAccessReasons].sort(),
      conditionalRiskReasons: [...conditionalRiskReasons].sort(),
      ...visibleIceRunHazardSummary(
        visibleIceRunHazards,
        creditsAfterAvoidingVisibleIceHazards,
      ),
      creditsAfterPath: creditBudget.credits,
      creditBudgetAfterPath: cloneRunnerRunPathCreditBudget(creditBudget),
      ...(wearTotals.size
        ? { sourceStrainAfterPath: Object.fromEntries(wearTotals) }
        : {}),
      carriedBreakerStrengthAfterPath: Object.fromEntries(
        [...carryingBreakerIds].map((id) => [
          id,
          carriedBreakerStrengths.get(id)!,
        ]),
      ),
      assessedKnownIceCount,
    };
  }
  return {
    blocked: false,
    ...(consumedBreakerId ? { consumedBreakerId } : {}),
    ...(runEndTrashSourceIds.size
      ? { runEndTrashSourceIds: [...runEndTrashSourceIds] }
      : {}),
    ...(maintenanceSourceIds.size
      ? { maintenanceSourceIds: [...maintenanceSourceIds] }
      : {}),
    ...(fullyBrokenIceInstanceIds.length ? { fullyBrokenIceInstanceIds } : {}),
    ...(paidSubroutineBreaks.length ? { paidSubroutineBreaks } : {}),
    ...(visibleBreakCost > 0 || assessedKnownIceCount > 0
      ? { visibleBreakCost }
      : {}),
    ...(futureClicksLost > 0 ? { futureClicksLost } : {}),
    ...(preRunPreparation ? { preRunPreparation } : {}),
    ...(conditionalAccessReasons.size > 0
      ? { conditionalAccessReasons: [...conditionalAccessReasons].sort() }
      : {}),
    ...(conditionalRiskReasons.size > 0
      ? { conditionalRiskReasons: [...conditionalRiskReasons].sort() }
      : {}),
    ...visibleIceRunHazardSummary(
      visibleIceRunHazards,
      creditsAfterAvoidingVisibleIceHazards,
    ),
    canReachAccess: true,
    knownPathBlockedByUnbreakableIce: false,
    knownPathBlockedByMissingCoverage: false,
    knownPathBlockedByEtr: false,
    creditsAfterPath: creditBudget.credits,
    creditBudgetAfterPath: cloneRunnerRunPathCreditBudget(creditBudget),
    ...(wearTotals.size
      ? { sourceStrainAfterPath: Object.fromEntries(wearTotals) }
      : {}),
    carriedBreakerStrengthAfterPath: Object.fromEntries(
      [...carryingBreakerIds].map((id) => [
        id,
        carriedBreakerStrengths.get(id)!,
      ]),
    ),
    canBreakNextIceButNotFullPath: false,
    hasBypassOrSpecialAccessPlan: false,
    reachableAccessReason: "known_path_reachable",
    creditsSpentBeforeUnpayableIce: 0,
    assessedKnownIceCount,
  };
}

function cloneVisibleRunnerTraceSupportQuote(
  quote: VisibleRunnerTraceSupportQuote,
): VisibleRunnerTraceSupportQuote {
  return {
    traceCreditPool: quote.traceCreditPool,
    traceCreditSources: quote.traceCreditSources.map((source) => ({
      ...source,
    })),
    baseLinkOptions: quote.baseLinkOptions.map((option) => ({ ...option })),
    postBidLinkOptions: quote.postBidLinkOptions.map((option) => ({
      ...option,
    })),
    traceSuccessCancelOptions: quote.traceSuccessCancelOptions.map(
      (option) => ({
        ...option,
      }),
    ),
  };
}

function spendVisibleTraceCreditPool(
  quote: VisibleRunnerTraceSupportQuote,
  amount: number,
  excludeStealthCredits: boolean,
): VisibleRunnerTraceSupportQuote {
  let remaining = Math.max(0, Math.floor(amount));
  const traceCreditSources = quote.traceCreditSources.map((source) => {
    if (remaining <= 0 || (excludeStealthCredits && source.isStealth)) {
      return source;
    }
    const spent = Math.min(Math.max(0, Math.floor(source.amount)), remaining);
    remaining -= spent;
    return { ...source, amount: source.amount - spent };
  });
  if (remaining > 0) {
    throw new Error("Trace-Credit-Payment uebersteigt die sichtbaren Quellen.");
  }
  return {
    ...quote,
    traceCreditPool: Math.max(0, quote.traceCreditPool - amount),
    traceCreditSources,
  };
}

function consumeVisibleTraceSupportSources(
  quote: VisibleRunnerTraceSupportQuote,
  sourceIds: string[],
): VisibleRunnerTraceSupportQuote {
  const consumed = new Set(sourceIds);
  return {
    ...quote,
    postBidLinkOptions: quote.postBidLinkOptions.filter(
      (option) => !consumed.has(option.sourceCardInstanceId),
    ),
    traceSuccessCancelOptions: quote.traceSuccessCancelOptions.filter(
      (option) => !consumed.has(option.sourceCardInstanceId),
    ),
  };
}

function visibleBreakerStrengthForTargetServer(
  card: VisibleCard,
  targetServerId: string | undefined,
): number {
  const strength = card.strength ?? 0;
  if (
    !targetServerId ||
    !card.selectedServerId ||
    card.selectedServerId === targetServerId ||
    !card.definitionId
  )
    return strength;
  const definition = planningCardFactsByDefinitionId(card.definitionId);
  if (!definition) return strength;
  const hasLastServerBoundCounters = icebreakerAbilitiesForDefinition(
    definition,
  ).some((ability) =>
    ability.onSuccessfulBreakEffects?.some(
      (effect) => effect.kind === "mark_run_end_source_counter_award",
    ),
  );
  if (!hasLastServerBoundCounters) return strength;
  return Math.max(0, strength - Math.max(0, card.counters?.power ?? 0));
}

function applyVisibleDamagePrevention(
  hazard: VisibleIceRunHazard,
  remainingNetOrCorePrevention: number,
  remainingRunPrevention: number,
): VisibleIceRunHazard {
  if (!hazard.expectedDamage || hazard.effectType !== "net_damage")
    return hazard;
  const freeApplied = Math.min(
    Math.max(0, Math.floor(remainingNetOrCorePrevention)),
    hazard.expectedDamage,
  );
  const runApplied = Math.min(
    Math.max(0, Math.floor(remainingRunPrevention)),
    hazard.expectedDamage - freeApplied,
  );
  const applied = freeApplied + runApplied;
  if (applied <= 0) return hazard;
  return {
    ...hazard,
    expectedDamage: hazard.expectedDamage - applied,
    damagePreventionApplied: applied,
    ...(freeApplied > 0 ? { freeDamagePreventionApplied: freeApplied } : {}),
    ...(runApplied > 0 ? { runDamagePreventionApplied: runApplied } : {}),
  };
}

export function visibleDeflectorSubroutineCanResolve(
  subroutine: VisibleEffectiveSubroutine,
  context: VisibleDeflectorContext = {},
): boolean {
  if (subroutine.type !== "deflect_run") return false;
  const cost = Math.max(0, Math.floor(subroutine.deflectorCost ?? 0));
  if (
    context.visibleCorpCredits !== undefined &&
    context.visibleCorpCredits < cost
  )
    return false;
  if (subroutine.deflectorTarget === "subsidiary_data_fort") {
    return (
      context.visibleRemoteServerCount === undefined ||
      context.visibleRemoteServerCount > 0
    );
  }
  return true;
}

function recordProjectedBreakerStrength(
  assessment: BreakAssessment,
  encounterStrengths: Map<string, number>,
  carriedStrengths: Map<string, number>,
): void {
  encounterStrengths.set(
    assessment.breakerInstanceId,
    assessment.endingStrength,
  );
  carryProjectedBreakerStrength(assessment, carriedStrengths);
}

function advanceVisibleRunBreakerState(
  state: VisibleRunBreakerState,
  assessment: BreakAssessment,
  fullyBrokeEncounteredIce: boolean,
): void {
  if (assessment.consumedPendingFreeBreak) {
    const sourceBreakerInstanceId =
      assessment.consumedPendingFreeBreakSourceBreakerInstanceId;
    if (!sourceBreakerInstanceId) {
      throw new Error("Verbrauchter Free-Break hat keine Quellbreaker-ID.");
    }
    const pendingIndex = state.pendingFreeBreaks.findIndex(
      (entry) => entry.sourceBreakerInstanceId === sourceBreakerInstanceId,
    );
    if (pendingIndex < 0) {
      throw new Error(
        "Verbrauchter Free-Break ist im Run-State nicht vorhanden.",
      );
    }
    state.pendingFreeBreaks.splice(pendingIndex, 1);
  }
  if (!fullyBrokeEncounteredIce) return;
  for (const change of assessment.stateChangesAfterUse ?? []) {
    if (change.kind !== "set_pending_free_break") continue;
    state.pendingFreeBreaks = [
      ...state.pendingFreeBreaks.filter(
        (entry) =>
          entry.sourceBreakerInstanceId !== assessment.breakerInstanceId,
      ),
      {
        sourceBreakerInstanceId: assessment.breakerInstanceId,
        iceSubtype: change.iceSubtype,
        remainingUses: change.remainingUses,
        mustBeNextEncounteredIce: change.mustBeNextEncounteredIce,
      },
    ];
  }
}

function runPathEffectBreakAssessment(params: {
  iceCards: IceCardLike[];
  iceIndex: number;
  ice: IceCardLike;
  quote: VisibleEffectiveIceRunQuote | undefined;
  effect: RunPathProjectionEffect;
  sourceSubroutine: VisibleEffectiveSubroutine;
  activeRunPathEffects: RunPathProjectionEffect[];
  rigCards: VisibleCard[];
  rigCardsForEncounter: VisibleCard[];
  consumedTagPreventionSourceIds: ReadonlySet<string>;
  rootCards: RootCardLike[];
  creditBudget: MutableRunnerRunPathCreditBudget;
  visibleCorpBidCapacity: number;
  deflectorContext: VisibleDeflectorContext;
  breakerStrengths: Map<string, number>;
  carriedBreakerStrengths: Map<string, number>;
  additionalBreakCostPerSubroutine: number;
  preferFullGroupedBreak?: boolean;
}): BreakAssessment | { missingSourceCoverage: true } | undefined {
  if (!runPathProjectionEffectCanMatter(params.effect)) return undefined;
  const futureIce = params.iceCards.slice(0, Math.max(0, params.iceIndex));
  if (futureIce.length <= 0) return undefined;
  const breakAssessment = minimumCreditsToBreakEndTheRunSubroutines(
    effectiveIceForQuote(params.ice, params.quote),
    params.rigCardsForEncounter,
    1,
    params.breakerStrengths,
    params.additionalBreakCostPerSubroutine,
    [],
    [params.sourceSubroutine],
    params.deflectorContext.allowRandomBreakAttempts,
    params.creditBudget,
  );
  const futureWithoutEffect = assessKnownRezzedIcePathInternal(
    futureIce,
    params.rigCards,
    cloneRunnerRunPathCreditBudget(params.creditBudget),
    params.rootCards,
    params.visibleCorpBidCapacity,
    params.activeRunPathEffects,
    {
      allowBreakingRunPathEffects: false,
      initialPassCount: 1,
      preferFullGroupedBreak: params.preferFullGroupedBreak === true,
      consumedTagPreventionSourceIds: params.consumedTagPreventionSourceIds,
    },
    new Map(params.carriedBreakerStrengths),
    params.deflectorContext,
  );
  const futureWithEffect = assessKnownRezzedIcePathInternal(
    futureIce,
    params.rigCards,
    cloneRunnerRunPathCreditBudget(params.creditBudget),
    params.rootCards,
    params.visibleCorpBidCapacity,
    [...params.activeRunPathEffects, params.effect],
    {
      allowBreakingRunPathEffects: false,
      initialPassCount: 1,
      preferFullGroupedBreak: params.preferFullGroupedBreak === true,
      consumedTagPreventionSourceIds: params.consumedTagPreventionSourceIds,
    },
    new Map(params.carriedBreakerStrengths),
    params.deflectorContext,
  );
  const effectCreatesNoAccess =
    (futureWithoutEffect.canReachAccess ||
      (runnerKnownPathAssessmentIsCostNoAccess(futureWithoutEffect) &&
        runnerKnownPathAssessmentIsUnbreakableNoAccess(futureWithEffect))) &&
    !futureWithEffect.canReachAccess &&
    // A payable encounter tax remains a credit need. A tight current budget
    // does not turn it into a structural lock that must be broken at any cost.
    !runnerKnownPathAssessmentIsCostNoAccess(futureWithEffect) &&
    futureWithEffect.assessedKnownIceCount > 0;
  // Preserve the cause of a downstream lock. Asking for the inner ICE's
  // breaker cannot repair an unbroken source that disables that breaker.
  if (!breakAssessment) {
    return effectCreatesNoAccess ? { missingSourceCoverage: true } : undefined;
  }
  const payment = projectBreakerCreditPayment(
    params.creditBudget,
    breakAssessment,
  );
  // An unfunded source break remains a funding need. Dropping its quote
  // would apply the lock and misreport the following ICE as missing coverage.
  if (!payment.affordable) {
    return effectCreatesNoAccess ? breakAssessment : undefined;
  }
  const breakerStrengthsAfterBreak = new Map(params.carriedBreakerStrengths);
  carryProjectedBreakerStrength(breakAssessment, breakerStrengthsAfterBreak);
  const budgetAfterBreak = cloneRunnerRunPathCreditBudget(params.creditBudget);
  spendBreakerCreditsAndApplySideEffects(budgetAfterBreak, breakAssessment);
  const futureAfterBreak = assessKnownRezzedIcePathInternal(
    futureIce,
    params.rigCards,
    budgetAfterBreak,
    params.rootCards,
    params.visibleCorpBidCapacity,
    params.activeRunPathEffects,
    {
      allowBreakingRunPathEffects: false,
      initialPassCount: 1,
      preferFullGroupedBreak: params.preferFullGroupedBreak === true,
      consumedTagPreventionSourceIds: params.consumedTagPreventionSourceIds,
    },
    breakerStrengthsAfterBreak,
    params.deflectorContext,
  );
  if (
    !futureAfterBreak.canReachAccess &&
    !runnerKnownPathAssessmentIsCostNoAccess(futureAfterBreak)
  ) {
    return undefined;
  }
  if (effectCreatesNoAccess) return breakAssessment;
  // A higher nominal break price can be the only fully funded suffix when
  // the fee requires general money and the breaker can spend restricted pools.
  if (
    runnerKnownPathAssessmentIsCostNoAccess(futureWithEffect) &&
    (futureAfterBreak.canReachAccess ||
      (runnerKnownPathAssessmentIsCostNoAccess(futureAfterBreak) &&
        Math.max(0, -futureAfterBreak.creditsAfterPath) <
          Math.max(0, -futureWithEffect.creditsAfterPath)))
  ) {
    return breakAssessment;
  }
  const futureCostDelta = Math.max(
    0,
    (futureWithEffect.visibleBreakCost ?? 0) -
      (futureWithoutEffect.visibleBreakCost ?? 0),
  );
  return futureCostDelta > breakAssessment.cost ? breakAssessment : undefined;
}
