import {
  pureSingleUseBreaker,
  singleUseSubroutinePayment,
} from "../run-analysis/single-use-stop";
import { hasFreePublicBreak } from "../corp/defense/visible-free-break";
import { visibleBreakerStrengthPayment } from "../run-analysis/visible-breaker-strength-payment";
import {
  carryProjectedBreakerStrength,
  sourceStateBreakAlternatives,
} from "../run-analysis/visible-run-breaker-path";
import { afterFullBreakWear } from "../run-analysis/breaker-wear";
import {
  breakerStrengthWithoutEncounterCondition,
  conditionalBreakerStrengthsForIce,
} from "../actions/conditional-icebreaker-strength-quote";
import { visibleEncounterStrengthStock } from "../run-analysis/visible-encounter-strength-stock";
import { readVisiblePrintedModeFamily } from "../run-analysis/visible-modal-subroutine";
import type { PublicHeapBreakerPreparation } from "./corp-public-heap-breaker-preparation";
import {
  planningCardFactsByDefinitionId,
  type CardPlanningSubroutine,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  traceSuccessEndsRun,
  type VisibleCard,
  type VisibleEffectiveIceRunQuote,
  type VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import {
  visibleBreakerEncounterQuote,
  visibleBreakerCoverageQuote,
  visibleProgramHostInstallVariants,
  visibleFortPassProtection,
} from "@netgrid/engine";
import { AI_HINTS_BY_CARD } from "../catalog-ai-hint-authority";
import { creditsToBreakEndTheRunSubroutinesWithBreaker } from "../visible-run-analysis";
import type {
  BreakAssessment,
  MutableRunnerRunPathCreditBudget,
} from "../run-analysis/visible-run-analysis-contracts";
import {
  cloneRunnerRunPathCreditBudget,
  normalizeRunnerRunPathCreditBudget,
  projectBreakerCreditPayment,
  projectGeneralCreditPayment,
  runPathCreditPoolUse,
  runnerRunPathCreditBudgetAfterEncounter,
  runnerRunPathCreditBudgetWithVisiblePools,
  spendBreakerCreditsAndApplySideEffects,
  spendGeneralCredits,
  spendTraceEligibleCredits,
} from "../run-analysis/visible-run-credit-budget";

export type ExactProbability = Readonly<{
  numerator: number;
  denominator: number;
}>;

export type ExactProbabilityComparison = -1 | 0 | 1;

/**
 * Compares exact probabilities without floating-point division or unsafe
 * Number cross-products. Undefined means at least one input is invalid.
 */
import { blocksWorms, lockedWorm } from "./corp-worm-lock";

export function compareExactProbabilities(
  left: ExactProbability,
  right: ExactProbability,
): ExactProbabilityComparison | undefined {
  const normalizedLeft = rationalFromExactProbability(left);
  const normalizedRight = rationalFromExactProbability(right);
  if (!normalizedLeft || !normalizedRight) return undefined;
  return compareRational(normalizedLeft, normalizedRight);
}

export type CorpScoreProtectionRandomBreak = Readonly<{
  iceInstanceId: string;
  iceDefinitionId: number;
  breakerInstanceId: string;
  breakerDefinitionId: number;
  attempts: number;
  successProbabilityPerAttempt: ExactProbability;
  combinedSuccessProbability: ExactProbability;
}>;

type CorpScoreProtectionAssessmentBase = Readonly<{
  maximumRunnerAccessSuccessProbability: ExactProbability;
  protectsScore: boolean;
  evidence: readonly string[];
}>;

export type KnownCorpScoreProtectionAssessment =
  CorpScoreProtectionAssessmentBase &
    Readonly<{
      knowledge: "known";
      runnerAccessSuccessProbability: ExactProbability;
      protectsScore: boolean;
      requiredRandomBreakSuccesses: number;
      randomBreaks: readonly CorpScoreProtectionRandomBreak[];
      runnerCreditsRemainingOnBestAccessPath: number;
      runnerActionsLost?: number;
      possibleOverloadStop?: true;
      spentBreakerIds?: readonly string[];
    }>;

// Private to one public board evaluation. The same funded protection
// can be breached along different paths. Preserve their actual bills
// when a disposable source or a restricted payment changes later attacks.
export type CorpAccessPayment = (
  cash: number,
  previous?: MutableRunnerRunPathCreditBudget,
) => MutableRunnerRunPathCreditBudget | undefined;

type CrossRunIssue =
  | "probability_overflow"
  | "prepared_consumption"
  | "pool_refresh"
  | "restricted_action_payment"
  | "lock_release"
  | "breaker_repair";

export type CorpAccessPathLedger = WeakMap<
  KnownCorpScoreProtectionAssessment,
  | readonly {
      probability: ExactProbability;
      remaining: number;
      consumed: readonly string[];
      actionsLost?: number;
      lastRunOnly?: true;
      breakerUses?: ReadonlyMap<string, boolean>;
      pay?: CorpAccessPayment;
      initialPools?: MutableRunnerRunPathCreditBudget;
    }[]
  | CrossRunIssue
>;

export type UnknownCorpScoreProtectionAssessment =
  CorpScoreProtectionAssessmentBase &
    Readonly<{
      knowledge: "unknown";
      protectsScore: false;
      unknownReason:
        | "invalid_probability_threshold"
        | "unknown_fort_pass_protection"
        | "invalid_runner_credits"
        | "duplicate_ice_instance"
        | "duplicate_runner_rig_instance"
        | "unknown_rezzed_ice"
        | "unknown_runner_rig_card"
        | "invalid_effective_run_quote"
        | "unsupported_runner_access_effect"
        | "unsupported_public_staged_breaker"
        | "unsupported_breaker_combination"
        | "unsupported_random_break_strategy"
        | "unsupported_access_relevant_ice_effect"
        | "invalid_random_break_probability"
        | "probability_not_safely_representable";
    }>;

export type CorpScoreProtectionAssessment =
  | KnownCorpScoreProtectionAssessment
  | UnknownCorpScoreProtectionAssessment;

/**
 * A concrete PlayerView ICE or a hypothetical definition projection. Static
 * catalog facts may only be used when the caller supplies matching strength
 * and subtypes. Any effective/dynamic ICE state requires an identity-bound
 * effectiveRunQuote.
 */
export type CorpScoreProtectionIceInput = Readonly<{
  instanceId: string;
  known: boolean;
  definitionId?: number;
  rezzed?: boolean;
  maintenance?: true;
  strength?: number;
  subtypes?: string[];
  effectiveRunQuote?: VisibleEffectiveIceRunQuote;
  certifiedZeroBidTraceStopId?: string;
  /** A separately priced encounter projection, never part of the rez quote. */
  reservedEncounterCredits?: number;
  /** One Engine-certified exclusive choice for a conditional followup route.
   * Preserve the printed subroutine as the Breaker identity. */
  selectedPrintedMode?: { subroutineIndex: number; modeId: string };
}>;

export type CorpScoreProtectionAssessmentInput = Readonly<{
  /** Agenda exposure only. Never certifies an actual breach or a trace bid. */
  traceAccessUpperBound?: true;
  serverIce: readonly CorpScoreProtectionIceInput[];
  serverRoot?: readonly VisibleCard[];
  runnerRig: readonly VisibleCard[];
  /** Bound general post-payment credits for a single paid encounter stop. */
  corpEncounterCredits?: number;
  runnerDeckCount?: number;
  /**
   * Public, engine-derived delayed-install cards. A Corp-side projection may
   * use these only when the corresponding installed delayed-install source,
   * counter cost, memory fit, and Runner credits can all be certified.
   */
  runnerSetAside?: readonly VisibleCard[];
  runnerMemoryUsed?: number;
  runnerMemoryLimit?: number;
  runnerCredits: number;
  runnerRunOnlyCredits?: number;
  /** A second run can be certified without spending first-run pools twice. */
  runnerCreditPoolHorizon?: "current" | "next_runner_turn" | "depleted";
  /** Independently quoted public recovery routes with absolute remaining cash. */
  runnerPublicPreparedBreakers?: readonly PublicHeapBreakerPreparation[];
  /** Engine-published next-turn basic income after reserving the run action. */
  runnerPreparationCreditClicks?: number;
  /** Optional tempo comparison for a run started with these actions left. */
  runnerActionsAfterRunStart?: number;
  maximumRunnerAccessSuccessProbability: ExactProbability;
}>;

/** A sufficient current-resource proof for one quoted subroutine. Optimistic
 * strength, pooled credits and ignored extra costs may prevent certification;
 * they must never turn an affordable or unsupported break into a forced effect.
 */
export function corpVisibleSingleSubroutineIsUnbreakable(params: {
  ice: CorpScoreProtectionIceInput;
  runnerRig: readonly VisibleCard[];
  runnerCredits: number;
}): boolean {
  const { ice, runnerRig, runnerCredits } = params;
  const quote = ice.effectiveRunQuote;
  if (
    !ice.known ||
    !ice.definitionId ||
    !quote ||
    !validEffectiveRunQuote(ice, quote) ||
    quote.subroutines.length !== 1 ||
    (quote.conditionalEncounterEffects?.length ?? 0) > 0 ||
    !nonNegativeSafeInteger(runnerCredits) ||
    runnerRig.some(
      (card) =>
        !validRunnerRigCard(card, [ice]) ||
        runnerRigCardRequiresUnsupportedAccessProjection(card, [ice]),
    )
  ) {
    return false;
  }
  const budget = runnerRunPathCreditBudgetWithVisiblePools(
    runnerCredits,
    runnerRig,
    { liquidCredits: runnerCredits },
  );
  // All restricted pools and even currently unaffordable support are counted
  // as available. This is an upper bound, not an executable funding promise.
  const available =
    runnerCredits +
    (budget.icebreakerCredits ?? 0) +
    (budget.nonNoisyIcebreakerCredits ?? 0) +
    (budget.killerCredits ?? 0) +
    Object.values(
      budget.hostedIcebreakerCreditsByBreakerInstanceId ?? {},
    ).reduce((sum, credits) => sum + credits, 0) +
    [...new Set(budget.paymentSupportSources?.map((s) => s.cardInstanceId))]
      .map((id) =>
        Math.max(
          0,
          ...budget
            .paymentSupportSources!.filter((s) => s.cardInstanceId === id)
            .map((s) => s.gainCredits - s.creditCost),
        ),
      )
      .reduce((sum, credits) => sum + credits, 0);
  const strengthReduction = runnerRig.reduce((amount, card) => {
    const stock = visibleEncounterStrengthStock(card);
    return amount + (stock?.available ? stock.reduction : 0);
  }, 0);
  if (!Number.isSafeInteger(strengthReduction)) return false;
  const conditionalStrengths = conditionalBreakerStrengthsForIce(
    ice,
    runnerRig,
  );
  for (const breaker of runnerRig.filter(
    (card) =>
      cardIsIcebreaker(card) && !randomStrengthCannotAffectIcePath(card, [ice]),
  )) {
    const definition = planningCardFactsByDefinitionId(breaker.definitionId!);
    const encounter = visibleBreakerEncounterQuote({
      breakerDefinitionId: breaker.definitionId!,
      breakerInstanceId: breaker.instanceId,
      breakerStrength: conditionalStrengths.get(breaker.instanceId)!,
      ...(breaker.selectedTargetCardId
        ? { selectedTargetCardId: breaker.selectedTargetCardId }
        : {}),
      ...(breaker.selectedSubtype
        ? { selectedSubtype: breaker.selectedSubtype }
        : {}),
      iceDefinitionId: ice.definitionId,
      iceGeometry: quote.iceGeometry,
      iceInstanceId: ice.instanceId,
      iceSubtypes: ice.subtypes!,
      subroutines: quote.subroutines,
    });
    if (
      !encounter ||
      encounter.coverageStatus === "requires_selection" ||
      encounter.randomRunStrength ||
      encounter.stateChangesAfterUse.length > 0
    ) {
      return false;
    }
    const breakOptions = encounter.breakOptions.filter((option) =>
      option.breakableSubroutineIndexes.includes(0),
    );
    if (breakOptions.length === 0) continue;
    const targetStrength = Math.max(
      0,
      (quote.encounterStrength ?? quote.effectiveStrength) - strengthReduction,
    );
    // Each offered break has its own strength contract. A finite overload
    // break may ignore strength even when its ordinary sibling needs a pump.
    // It is still a valid one-encounter answer at its real credit price.
    if (
      breakOptions.some((option) => {
        if (option.strengthRequirement === "ignore")
          return option.creditCost <= available;
        // A voluntary reduction has several exact-match outcomes. Without a
        // complete branch quote it cannot certify that this break is forced.
        if (option.strengthRequirement === "equal" && strengthReduction > 0)
          return true;
        const strengthQuote =
          option.strengthRequirement === "equal"
            ? encounter
            : {
                ...encounter,
                effectiveStrength: Math.max(
                  encounter.effectiveStrength,
                  definition!.strength ?? 0,
                ),
              };
        const payment = visibleBreakerStrengthPayment(
          strengthQuote,
          targetStrength,
          undefined,
          option.strengthRequirement,
        );
        return (
          payment.payable &&
          option.creditCost + (payment.pumpOption?.totalCost ?? 0) <= available
        );
      })
    )
      return false;
  }
  return true;
}

/** A deterministic, source-preserving free break of the original printed
 * subroutine defeats every mode before the Corp can choose one. */
export function corpVisibleSingleSubroutineHasFreeBreak(params: {
  ice: CorpScoreProtectionIceInput;
  runnerRig: readonly VisibleCard[];
}): boolean {
  const { ice, runnerRig } = params;
  const quote = ice.effectiveRunQuote;
  if (
    !quote ||
    !validEffectiveRunQuote(ice, quote) ||
    quote.subroutines.length !== 1 ||
    quote.conditionalEncounterEffects?.length ||
    runnerRig.some((card) => !validRunnerRigCard(card, [ice]))
  )
    return false;
  const conditionalStrengths = conditionalBreakerStrengthsForIce(
    ice,
    runnerRig,
  );
  return runnerRig.some((breaker) => {
    if (
      !cardIsIcebreaker(breaker) ||
      breaker.maintenance ||
      breaker.rezzed === false
    )
      return false;
    const assessment = creditsToBreakEndTheRunSubroutinesWithBreaker(
      breaker,
      { ...ice, strength: quote.encounterStrength ?? quote.effectiveStrength },
      1,
      conditionalStrengths.get(breaker.instanceId),
      quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
      quote.subroutines,
      true,
    );
    return (
      assessment?.cost === 0 &&
      !assessment.conditionalAccessReason &&
      !assessment.conditionalRiskReason &&
      !assessment.sourceEntersMaintenance &&
      !assessment.runEndTrashSourceIfUsed &&
      !assessment.futureClicksLost &&
      !assessment.postBreakStealthLosses?.length
    );
  });
}

type Rational = Readonly<{
  numerator: bigint;
  denominator: bigint;
}>;

type RandomBreakChoice = Readonly<{
  iceInstanceId: string;
  iceDefinitionId: number;
  breakerInstanceId: string;
  breakerDefinitionId: number;
  attempts: number;
  successProbabilityPerAttempt: Rational;
  combinedSuccessProbability: Rational;
}>;

type EncounterCharge = Readonly<
  {
    printed: CardPlanningSubroutine | VisibleEffectiveSubroutine;
    amount: number;
  } & (
    | { kind: "credit_loss" }
    | { kind: "end_run" }
    | { kind: "pay_or_end_run"; maximumFee: number }
  )
>;
type AccessPayment = BreakAssessment | EncounterCharge;

type AccessPathState = {
  payments?: readonly AccessPayment[];
  actionsLost: number;
  runLock?: number;
  spentBreakerIds: readonly string[];
  breakerRig: readonly VisibleCard[];
  credits: number;
  creditBudget: MutableRunnerRunPathCreditBudget;
  probability: Rational;
  breakerStrengths: Map<string, number>;
  randomBreaks: RandomBreakChoice[];
  nextEncounterCannotBreak: boolean;
  remainingStrengthStock: readonly string[];
};

type SupportedIce = Readonly<{
  card: CorpScoreProtectionIceInput;
  endTheRunCount: number;
  subroutines: readonly (CardPlanningSubroutine | VisibleEffectiveSubroutine)[];
  endTheRunSubroutines: readonly (
    | CardPlanningSubroutine
    | VisibleEffectiveSubroutine
  )[];
  nextBreakLockSubroutines: readonly (
    | CardPlanningSubroutine
    | VisibleEffectiveSubroutine
  )[];
  effectiveStrength: number;
  effectiveSubtypes: readonly string[];
  additionalBreakCostPerSubroutine: number;
  encounterPassProbability?: Rational;
  modalPressure?: EncounterCharge;
  directFees: readonly EncounterCharge[];
}>;

type EngineRandomBreakRiskProfile = Readonly<{
  successProbabilityPerAttempt: number;
}>;

type IceReadResult =
  | Readonly<{ knowledge: "known"; ice: SupportedIce }>
  | Readonly<{
      knowledge: "unknown";
      reason:
        | "unknown_rezzed_ice"
        | "invalid_effective_run_quote"
        | "unsupported_access_relevant_ice_effect";
    }>;

// At most 64 choices to pay or break, before breaker-specific paths.
const MAX_DIRECT_FEES_PER_ENCOUNTER = 6;
const NO_CHARGES = [{ broken: [], unbroken: [] }] as const;
const ZERO: Rational = { numerator: 0n, denominator: 1n };
const ONE: Rational = { numerator: 1n, denominator: 1n };
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

/** Preserve both spending and holding a finite source. The remaining source
 * identities are part of path dominance, so an outer encounter cannot borrow
 * the same self-trash option that an inner encounter already consumed.
 */
function encounterStrengthBranches(
  state: AccessPathState,
  ice: SupportedIce,
  runnerRig: readonly VisibleCard[],
): Array<{ state: AccessPathState; ice: SupportedIce }> {
  const branches = [{ state, ice }];
  if (ice.effectiveStrength <= 0) return branches;
  for (const card of runnerRig) {
    const stock = visibleEncounterStrengthStock(card);
    if (
      !stock?.available ||
      !state.remainingStrengthStock.includes(stock.sourceId)
    )
      continue;
    branches.push(
      ...branches.map((branch) => ({
        state: {
          ...branch.state,
          remainingStrengthStock: branch.state.remainingStrengthStock.filter(
            (id) => id !== stock.sourceId,
          ),
        },
        ice: {
          ...branch.ice,
          effectiveStrength: Math.max(
            0,
            branch.ice.effectiveStrength - stock.reduction,
          ),
        },
      })),
    );
  }
  return branches;
}

type AccessCalculation = {
  assessment: CorpScoreProtectionAssessment;
  routes: ReturnType<CorpAccessPathLedger["get"]>;
};

// Only the direct run calculation is shared. Each owner still supplies the
// complete native facts and prices its own rez subset and funding constraints.
class AccessCalculations {
  readonly results = new Map<string, AccessCalculation>();
  private readonly equipment = new Map<string, number>();

  // Identical rigs and ICE also arrive as separate projections across the
  // worker boundary. Intern their full DTOs, not just card IDs or strengths.
  private equipmentId(cards: readonly unknown[]) {
    const json = JSON.stringify(cards);
    const id = this.equipment.get(json);
    if (id !== undefined) return id;
    const next = this.equipment.size;
    this.equipment.set(json, next);
    return next;
  }

  key(input: CorpScoreProtectionAssessmentInput, paths: boolean) {
    const { runnerRig, serverIce, ...terms } = input;
    return JSON.stringify([
      paths,
      this.equipmentId(runnerRig),
      this.equipmentId(serverIce),
      terms,
    ]);
  }
}

let activeCalculations: AccessCalculations | undefined;

// Synchronous like the plan comparison. A nested decision owns its own
// scope, even when it is resolving a discard in a projected position.
export function withAccessCalculations<T>(compare: () => T, enabled = true): T {
  const previous = activeCalculations;
  activeCalculations = enabled ? new AccessCalculations() : undefined;
  try {
    return compare();
  } finally {
    activeCalculations = previous;
  }
}

export const UNQUOTED_IN_RUN_INSTALL =
  "publicRunnerInRunStackInstallUnquoted:true";

/**
 * Assesses whether the currently rezzed (or projected as rezzed) ICE path
 * keeps the Runner's best access-success probability at or below the
 * caller-provided threshold.
 *
 * This deliberately models only direct, visible access prevention. Unknown
 * cards and access-relevant effects outside deterministic ETR breaking fail
 * closed instead of being silently treated as protection.
 */
export function assessCorpScoreProtection(
  input: CorpScoreProtectionAssessmentInput,
  paths?: CorpAccessPathLedger,
): CorpScoreProtectionAssessment {
  const cache = activeCalculations;
  if (!cache || !input.serverIce.some((ice) => ice.rezzed))
    return calculateAccess(input, paths);

  const key = cache.key(input, !!paths);
  const hit = cache.results.get(key);
  if (hit) {
    if (paths && hit.routes && hit.assessment.knowledge === "known")
      paths.set(hit.assessment, hit.routes);
    return hit.assessment;
  }
  const assessment = calculateAccess(input, paths);
  const routes = assessment.knowledge === "known" ? paths?.get(assessment) : undefined;
  cache.results.set(key, { assessment, routes });
  return assessment;
}

function calculateAccess(
  input: CorpScoreProtectionAssessmentInput,
  paths?: CorpAccessPathLedger,
): CorpScoreProtectionAssessment {
  if ((input.runnerPublicPreparedBreakers?.length ?? 0) > 0) {
    return assessCorpScoreProtectionWithPublicHeapBreakers(input, paths);
  }
  if (input.runnerPreparationCreditClicks !== undefined) {
    const { runnerPreparationCreditClicks, ...currentRun } = input;
    if (!nonNegativeSafeInteger(runnerPreparationCreditClicks)) {
      return unknownAssessment(
        input.maximumRunnerAccessSuccessProbability,
        "invalid_runner_credits",
        ["invalidRunnerPreparationCreditClicks:true"],
      );
    }
    const prepared = assessCorpScoreProtection({
      ...currentRun,
      runnerCredits: input.runnerCredits + runnerPreparationCreditClicks,
    }, paths);
    const result = {
      ...prepared,
      evidence: [
        ...prepared.evidence,
        `runnerPreparationCreditClicks:${runnerPreparationCreditClicks}`,
      ],
    };
    if (
      paths &&
      prepared.knowledge === "known" &&
      result.knowledge === "known"
    ) {
      const ledger = paths.get(prepared);
      if (ledger) paths.set(result, ledger);
    }
    return result;
  }
  const threshold = rationalFromExactProbability(
    input.maximumRunnerAccessSuccessProbability,
  );
  if (!threshold) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "invalid_probability_threshold",
      ["scoreProtectionKnown:false", "invalidProbabilityThreshold:true"],
    );
  }
  const runOnlyCredits = input.runnerRunOnlyCredits ?? 0;
  if (
    !nonNegativeSafeInteger(input.runnerCredits) ||
    !nonNegativeSafeInteger(runOnlyCredits) ||
    !nonNegativeSafeInteger(input.runnerActionsAfterRunStart ?? 0) ||
    !Number.isSafeInteger(input.runnerCredits + runOnlyCredits)
  ) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "invalid_runner_credits",
      ["scoreProtectionKnown:false", "invalidRunnerCredits:true"],
    );
  }
  const iceInstanceIds = input.serverIce.map((card) => card.instanceId);
  if (
    iceInstanceIds.some((instanceId) => !validIdentifier(instanceId)) ||
    new Set(iceInstanceIds).size !== iceInstanceIds.length
  ) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "duplicate_ice_instance",
      ["scoreProtectionKnown:false", "duplicateIceInstance:true"],
    );
  }
  const activeIce = input.serverIce
    .filter((card) => card.rezzed === true)
    .slice()
    .reverse();
  if (activeIce.length === 0) {
    const exactThreshold = exactProbabilityFromRational(threshold);
    if (!exactThreshold) {
      return unknownAssessment(
        input.maximumRunnerAccessSuccessProbability,
        "probability_not_safely_representable",
        [
          "scoreProtectionKnown:false",
          "probabilityNotSafelyRepresentable:true",
        ],
      );
    }
    const accessProbability = { numerator: 1, denominator: 1 } as const;
    const protectsScore = compareRational(ONE, threshold) <= 0;
    return {
      knowledge: "known",
      runnerAccessSuccessProbability: accessProbability,
      maximumRunnerAccessSuccessProbability: exactThreshold,
      protectsScore,
      requiredRandomBreakSuccesses: 0,
      randomBreaks: [],
      runnerCreditsRemainingOnBestAccessPath: input.runnerCredits,
      evidence: [
        "scoreProtectionKnown:true",
        "scoreProtectionScope:visible_direct_access_prevention",
        "rezzedIceCount:0",
        "runnerAccessSuccessProbability:1/1",
        `maximumRunnerAccessSuccessProbability:${exactThreshold.numerator}/${exactThreshold.denominator}`,
        "requiredRandomBreakSuccesses:0",
        `runnerCreditsRemainingOnBestAccessPath:${input.runnerCredits}`,
        `protectsScore:${protectsScore}`,
      ],
    };
  }
  const stagedBreakers = visiblePreparedRunnerBreakerCandidates(input);
  if (stagedBreakers.status === "unknown") {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "unsupported_public_staged_breaker",
      [
        "scoreProtectionKnown:false",
        "publicStagedBreakerKnown:false",
        `publicStagedBreakerReason:${stagedBreakers.reason}`,
      ],
    );
  }
  if (stagedBreakers.candidates.length > 0) {
    return assessCorpScoreProtectionWithPreparedBreakers(
      input,
      { source: "staged", candidates: stagedBreakers.candidates },
      paths,
    );
  }
  const runnerRig = input.runnerRig.filter(
    (card) => !cardIsInactiveConcealedRunnerResource(card),
  );
  const rigInstanceIds = runnerRig.map((card) => card.instanceId);
  if (
    rigInstanceIds.some((instanceId) => !validIdentifier(instanceId)) ||
    new Set(rigInstanceIds).size !== rigInstanceIds.length
  ) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "duplicate_runner_rig_instance",
      ["scoreProtectionKnown:false", "duplicateRunnerRigInstance:true"],
    );
  }
  if (
    runnerRig.some((card) =>
      runnerRigCardRequiresUnsupportedAccessProjection(card, activeIce),
    )
  ) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "unsupported_runner_access_effect",
      ["scoreProtectionKnown:false", "unsupportedRunnerAccessEffect:true"],
    );
  }
  if (runnerRig.some((card) => !validRunnerRigCard(card, activeIce))) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "unknown_runner_rig_card",
      ["scoreProtectionKnown:false", "unknownRunnerRigCard:true"],
    );
  }
  // A locked program remains installed. It can still affect strength
  // and memory, but it cannot pay for breaking on this server.
  const lock = input.serverRoot?.some(card => card.rezzed && blocksWorms(card));
  const breakRig = runnerRig.filter(
    (card) => !(lock && lockedWorm(card)) && !randomStrengthCannotAffectIcePath(card, activeIce),
  );
  const supportedIce: SupportedIce[] = [];
  for (const card of activeIce) {
    const readResult = readSupportedIce(
      card,
      activeIce.length === 1 ? input.corpEncounterCredits : undefined,
      input.traceAccessUpperBound,
    );
    if (readResult.knowledge === "unknown") {
      return unknownAssessment(
        input.maximumRunnerAccessSuccessProbability,
        readResult.reason,
        [
          "scoreProtectionKnown:false",
          `${readResult.reason}:true`,
          `iceInstanceId:${card.instanceId}`,
          ...(card.definitionId
            ? [`iceDefinitionId:${card.definitionId}`]
            : []),
        ],
      );
    }
    supportedIce.push(readResult.ice);
  }

  const creditPools = input.runnerCreditPoolHorizon === "depleted"
    ? runnerRunPathCreditBudgetWithVisiblePools(input.runnerCredits, [])
    : runnerRunPathCreditBudgetWithVisiblePools(input.runnerCredits, runnerRig, {
        creditPoolHorizon: input.runnerCreditPoolHorizon ?? "current",
      });
  const strengthStock = input.runnerCreditPoolHorizon === "depleted"
    ? []
    : runnerRig
        .map(visibleEncounterStrengthStock)
        .filter((stock) => stock?.available)
        .map((stock) => stock!.sourceId);
  const initial = normalizeRunnerRunPathCreditBudget(
    runnerRunPathCreditBudgetAfterEncounter({ ...creditPools, runOnlyCredits }),
  );
  const repairable = paths
    ? runnerRig.filter((card) =>
        cardIsIcebreaker(card) && card.definitionId &&
        planningCardByDefinitionId(card.definitionId)?.engine.maintenance)
    : [];
  const reprice = !!paths && (
    repairable.length > 0 ||
    initial.icebreakerCredits > 0 ||
    initial.nonNoisyIcebreakerCredits > 0 ||
    initial.killerCredits > 0 ||
    Object.keys(initial.hostedIcebreakerCreditsByBreakerInstanceId).length > 0 ||
    supportedIce.some((ice) => ice.modalPressure || ice.directFees.length)
  );
  let states: AccessPathState[] = [
    {
      ...(reprice ? { payments: [] } : {}),
      actionsLost: 0,
      spentBreakerIds: [],
      breakerRig: breakRig,
      credits: input.runnerCredits,
      creditBudget: initial,
      probability: ONE,
      breakerStrengths: new Map(
        breakRig
          .filter((card) => cardIsIcebreaker(card))
          .map((card) => [
            card.instanceId,
            breakerStrengthWithoutEncounterCondition(card),
          ]),
      ),
      randomBreaks: [],
      nextEncounterCannotBreak: false,
      remainingStrengthStock: strengthStock,
    },
  ];

  for (const ice of supportedIce) {
    const nextStates: AccessPathState[] = [];
    const actionLimit = input.runnerActionsAfterRunStart ?? 0;
    const charges = ice.modalPressure
      ? [...ice.directFees, ice.modalPressure]
      : ice.directFees;
    const variants = charges.length
      ? encounterChargeVariants(charges)
      : NO_CHARGES;
    // A ban on further runs leaves basic actions intact. Price the
    // subroutine that prevents a follow-up separately from the hard stop.
    const restrictions = actionLimit === 0 ? [] : ice.subroutines.filter(
      (sub) =>
        sub.type === "runner_lose_actions" ||
        sub.type === "set_runner_run_lock_actions",
    );
    let loss = 0;
    let ban = 0;
    for (const sub of restrictions) {
      if (sub.type === "set_runner_run_lock_actions") ban += sub.amount!;
      else loss += sub.amount!;
    }
    for (const state of states) {
      // The Engine consumes a pending lock at the next actual rezzed
      // encounter, including non-ETR ICE. Unrezzed skipped ICE is absent here.
      const enteringState = { ...state, nextEncounterCannotBreak: false };
      if (state.nextEncounterCannotBreak) {
        nextStates.push(
          applyUnbrokenCharges(
            {
              ...enteringState,
              actionsLost: Math.min(actionLimit, state.actionsLost + loss),
              runLock: (state.runLock ?? 0) + ban,
              probability: ice.endTheRunCount > 0 ? ZERO : state.probability,
              nextEncounterCannotBreak: ice.nextBreakLockSubroutines.length > 0,
            },
            charges,
          ),
        );
        continue;
      }
      // Either allow this ICE's next-encounter lock, or pay its exact
      // subroutine quote as well as every current hard ETR.
      for (const encounter of encounterStrengthBranches(
        enteringState,
        ice,
        runnerRig,
      )) {
        for (const breakLock of ice.nextBreakLockSubroutines.length > 0
          ? [false, true]
          : [false]) {
          for (const variant of variants) {
            const canProtectNextRun =
              restrictions.length > 0 && state.actionsLost < actionLimit &&
              (state.runLock ?? 0) < actionLimit;
            for (const protectNext of canProtectNextRun ? [false, true] : [false]) {
              const breakStates = accessPreservingBreakStates({
                state: encounter.state,
                ice: encounter.ice,
                runnerRig: encounter.state.breakerRig,
                conditionalStrengthBindingRig: runnerRig,
                requiredSubroutines: [
                  ...(protectNext ? restrictions : []),
                  ...ice.endTheRunSubroutines,
                  ...(breakLock ? ice.nextBreakLockSubroutines : []),
                  ...variant.broken,
                ],
              });
              if (breakStates.knowledge === "unknown") {
                return unknownAssessment(
                  input.maximumRunnerAccessSuccessProbability,
                  breakStates.reason,
                  [
                    "scoreProtectionKnown:false",
                    `${breakStates.reason}:true`,
                    `iceInstanceId:${ice.card.instanceId}`,
                    `iceDefinitionId:${ice.card.definitionId}`,
                  ],
                );
              }
              const branches =
                breakStates.states.length > 0
                  ? breakStates.states
                  : [{ ...encounter.state, probability: ZERO }];
              nextStates.push(
                ...branches.map((branch) => ({
                  ...applyUnbrokenCharges(branch, variant.unbroken),
                  actionsLost: Math.min(
                    actionLimit,
                    branch.actionsLost + (protectNext ? 0 : loss),
                  ),
                  runLock: (state.runLock ?? 0) + (protectNext ? 0 : ban),
                  nextEncounterCannotBreak:
                    !breakLock && ice.nextBreakLockSubroutines.length > 0,
                })),
              );
            }
          }
        }
      }
    }
    states = pruneDominatedStates(nextStates);
  }

  const bestPath = states.reduce((best, candidate) =>
    accessPathIsBetter(candidate, best) ? candidate : best,
  );
  if (
    compareRational(bestPath.probability, ONE) < 0 &&
    visibleRunnerInRunStackInstallPotential(runnerRig, input.runnerDeckCount)
  ) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "unsupported_runner_access_effect",
      ["scoreProtectionKnown:false", UNQUOTED_IN_RUN_INSTALL],
    );
  }
  let passProbability = supportedIce.reduce(
    (probability, ice) =>
      multiplyRational(probability, ice.encounterPassProbability ?? ONE),
    ONE,
  );
  for (const source of input.serverRoot ?? []) {
    if (!source.rezzed) continue;
    const quote = visibleFortPassProtection(source);
    if (!quote.complete) {
      return unknownAssessment(
        input.maximumRunnerAccessSuccessProbability,
        "unknown_fort_pass_protection",
        [`fortPassProtectionUnknown:${source.instanceId}:${quote.reason}`],
      );
    }
    if (quote.kind === "end_run_on_pass") {
      passProbability = multiplyRational(
        passProbability,
        powerRational(
          {
            numerator: BigInt(quote.dieFaces - quote.endingFaces),
            denominator: BigInt(quote.dieFaces),
          },
          supportedIce.length,
        ),
      );
    }
  }
  const protectedPathProbability = multiplyRational(
    bestPath.probability,
    passProbability,
  );
  const accessProbability = exactProbabilityFromRational(
    protectedPathProbability,
  );
  const exactThreshold = exactProbabilityFromRational(threshold);
  if (!accessProbability || !exactThreshold) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "probability_not_safely_representable",
      ["scoreProtectionKnown:false", "probabilityNotSafelyRepresentable:true"],
    );
  }
  const randomBreaks = bestPath.randomBreaks.map(exactRandomBreakChoice);
  if (randomBreaks.some((choice) => choice === undefined)) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "probability_not_safely_representable",
      ["scoreProtectionKnown:false", "probabilityNotSafelyRepresentable:true"],
    );
  }
  const protectsScore =
    compareRational(protectedPathProbability, threshold) <= 0;
  const requiredRandomBreakSuccesses = requiredRandomBreakSuccessCount(
    bestPath.randomBreaks,
  );

  const result: KnownCorpScoreProtectionAssessment = {
    knowledge: "known",
    runnerAccessSuccessProbability: accessProbability,
    maximumRunnerAccessSuccessProbability: exactThreshold,
    protectsScore,
    requiredRandomBreakSuccesses,
    ...(supportedIce.some((ice) =>
      !ice.card.selectedPrintedMode &&
      (ice.modalPressure?.kind === "end_run" || ice.modalPressure?.kind === "pay_or_end_run")
    ) ? { possibleOverloadStop: true as const } : {}),
    randomBreaks: randomBreaks.filter(
      (choice): choice is CorpScoreProtectionRandomBreak =>
        choice !== undefined,
    ),
    runnerActionsLost: bestPath.actionsLost,
    spentBreakerIds: bestPath.spentBreakerIds,
    runnerCreditsRemainingOnBestAccessPath:
      bestPath.creditBudget.traceEligibleCredits,
    evidence: [
      "scoreProtectionKnown:true",
      "scoreProtectionScope:visible_direct_access_prevention",
      `rezzedIceCount:${supportedIce.length}`,
      `runnerAccessSuccessProbability:${accessProbability.numerator}/${accessProbability.denominator}`,
      `maximumRunnerAccessSuccessProbability:${exactThreshold.numerator}/${exactThreshold.denominator}`,
      `requiredRandomBreakSuccesses:${requiredRandomBreakSuccesses}`,
      `runnerCreditsRemainingOnBestAccessPath:${bestPath.creditBudget.traceEligibleCredits}`,
      ...(bestPath.actionsLost ? [`runnerActionsLost:${bestPath.actionsLost}`] : []),
      ...(bestPath.spentBreakerIds.length ? [`spentBreakerCount:${bestPath.spentBreakerIds.length}`] : []),
      `protectsScore:${protectsScore}`,
    ],
  };
  // A disabled source needs an actual restored rig before we can
  // quote its break. Do not equate missing current coverage with safety.
  if (paths && repairable.some((card) => card.maintenance)) {
    paths.set(result, "breaker_repair");
    return result;
  }
  if (paths && reprice && runnerRig.some(cardIsIcebreaker)) {
    const usesPool = states.some((s) => s.payments?.some((p) =>
      "breakerInstanceId" in p && (p.cost || p.postBreakStealthLosses?.length)
    ));
    // A previous run may grow an accumulating source enough to unlock
    // a currently unaffordable break. Check before excluding failed paths.
    if (runnerRig.some((card) =>
      card.counterDisplays?.some(({ creditPool: pool }) =>
        pool && !pool.reserved && runPathCreditPoolUse(pool.uses ?? []) &&
        (pool.runStartQuote?.assumption ===
          "next_run_starts_with_accumulating_source_active" ||
          (usesPool && (pool.refresh?.timing === "run_start" ||
            pool.expires === "run_end"))),
      ),
    )) {
      paths.set(result, "pool_refresh");
      return result;
    }
  }
  if (paths && accessProbability.numerator && states.some((s) =>
    s.actionsLost ||
    s.runLock ||
    s.spentBreakerIds.length ||
    s.remainingStrengthStock.length < strengthStock.length ||
    s.payments?.length
  )) {
    // Forgoing an action may consume a run-only source before a basic
    // action. Its remaining balance is not part of the basic click quote.
    if (states.some((s) => s.actionsLost && s.probability.numerator) &&
        runnerRig.some((card) => {
          if (!card.known || !card.definitionId) return false;
          const hint = AI_HINTS_BY_CARD.get(card.definitionId);
          return hint?.actionCapacityProfiles?.some(
            (profile) => profile.restriction === "run_only",
          ) || hint?.effects?.some(
            (effect) => effect.target === "mandatory_run_only_action",
          );
        })) {
      paths.set(result, "restricted_action_payment");
      return result;
    }
    const charges = [];
    for (const state of states) {
      const probability = exactProbabilityFromRational(
        multiplyRational(state.probability, passProbability),
      );
      if (!probability) {
        paths.set(result, "probability_overflow");
        return result;
      }
      if (!probability.numerator) continue;
      if (state.runLock && state.runLock < (input.runnerActionsAfterRunStart ?? 0)) {
        // Other actions, including a repair, may discharge a shorter
        // lock. We do not have a priced sequence for that case.
        paths.set(result, "lock_release");
        return result;
      }
      // A regular use is blocked too if an earlier run overloaded this
      // copy. Only its last break in this run can disable the source.
      const breakerUses = new Map<string, boolean>();
      for (const payment of state.payments ?? []) {
        if ("breakerInstanceId" in payment && repairable.some(
          (card) => card.instanceId === payment.breakerInstanceId,
        )) {
          breakerUses.set(payment.breakerInstanceId, !!payment.sourceEntersMaintenance);
        }
      }
      charges.push({
        probability,
        ...(state.actionsLost ? { actionsLost: state.actionsLost } : {}),
        ...(state.runLock ? { lastRunOnly: true as const } : {}),
        ...(breakerUses.size ? { breakerUses } : {}),
        remaining: state.creditBudget.traceEligibleCredits,
        ...(state.payments?.length
          ? {
              pay: chargeAccess(state.payments, initial, runOnlyCredits),
              initialPools: initial,
            }
          : {}),
        consumed: [
          ...state.spentBreakerIds,
          ...strengthStock.filter(
            (id) => !state.remainingStrengthStock.includes(id),
          ),
        ],
      });
    }
    paths.set(result, charges);
  }
  return result;
}

// Reprice one already supported route against the pools left by a
// previous run. Run-only cash renews. Hosted and restricted amounts do not.
function chargeAccess(
  payments: readonly AccessPayment[],
  initial: MutableRunnerRunPathCreditBudget,
  runOnly: number,
): CorpAccessPayment {
  // Matching attacks in sibling combinations share a pool snapshot.
  // Never reuse the same cash quote after any breaker pool has changed.
  const paid = new WeakMap<typeof initial, Map<number, typeof initial>>();
  return (cash, previous) => {
    const source = previous ?? initial;
    const entries = paid.get(source);
    const known = entries?.get(cash);
    if (known) return known;
    const budget = cloneRunnerRunPathCreditBudget(source);
    budget.credits = cash + runOnly;
    budget.traceEligibleCredits = cash;
    for (const payment of payments) {
      if ("breakerInstanceId" in payment) {
        if (!projectBreakerCreditPayment(budget, payment).affordable) return;
        spendBreakerCreditsAndApplySideEffects(budget, payment);
      } else if (!payEncounterCharge(budget, payment)) return;
    }
    if (entries) entries.set(cash, budget);
    else paid.set(source, new Map([[cash, budget]]));
    return budget;
  };
}

function readSupportedIce(
  card: CorpScoreProtectionIceInput,
  corpEncounterCredits?: number,
  traceAccessUpperBound?: true,
): IceReadResult {
  if (!card.known || !card.definitionId || !validIdentifier(card.instanceId)) {
    return { knowledge: "unknown", reason: "unknown_rezzed_ice" };
  }
  const definition = planningCardFactsByDefinitionId(card.definitionId);
  const visibleType = (card as CorpScoreProtectionIceInput & { type?: string })
    .type;
  const visibleOwner = (
    card as CorpScoreProtectionIceInput & { owner?: string }
  ).owner;
  if (
    !definition ||
    definition.type !== "ice" ||
    (visibleType !== undefined && visibleType !== "ice") ||
    (visibleOwner !== undefined && visibleOwner !== "corp")
  ) {
    return { knowledge: "unknown", reason: "unknown_rezzed_ice" };
  }
  const quote = card.effectiveRunQuote;
  if (quote && !validEffectiveRunQuote(card, quote)) {
    return { knowledge: "unknown", reason: "invalid_effective_run_quote" };
  }
  if (!quote && !matchesStaticCatalogIceFacts(card, definition)) {
    return { knowledge: "unknown", reason: "unknown_rezzed_ice" };
  }
  const effects = quote?.conditionalEncounterEffects ?? [];
  let encounterPassProbability: Rational | undefined;
  const optionalAddition =
    effects.length === 1 &&
    effects[0]?.kind === "corp_paid_add_end_the_run_subroutine" &&
    quote?.subroutines.length === 0 &&
    positiveSafeInteger(effects[0].creditCost) &&
    (card.reservedEncounterCredits === 0 ||
      card.reservedEncounterCredits === effects[0].creditCost);
  const paidAddition = optionalAddition && card.reservedEncounterCredits !== 0;
  if (card.reservedEncounterCredits !== undefined && !optionalAddition)
    return { knowledge: "unknown", reason: "invalid_effective_run_quote" };
  if (effects.length > 0 && !optionalAddition) {
    if (effects.some((effect) => effect.kind !== "random_encounter_run_end"))
      return {
        knowledge: "unknown",
        reason: "unsupported_access_relevant_ice_effect",
      };
    encounterPassProbability = ONE;
    for (const effect of effects) {
      if (
        effect.kind !== "random_encounter_run_end" ||
        effect.dieFaces !== 6 ||
        !positiveSafeInteger(effect.endingFaceCount) ||
        effect.endingFaceCount > effect.dieFaces ||
        !positiveSafeInteger(effect.diceCount) ||
        effect.diceCount > 64
      )
        return { knowledge: "unknown", reason: "invalid_effective_run_quote" };
      encounterPassProbability = multiplyRational(
        encounterPassProbability,
        powerRational(
          normalizeRational(
            BigInt(effect.dieFaces - effect.endingFaceCount),
            BigInt(effect.dieFaces),
          ),
          effect.diceCount,
        ),
      );
    }
  }
  const subroutines: readonly (
    | CardPlanningSubroutine
    | VisibleEffectiveSubroutine
  )[] = paidAddition
    // A planning identity only. The normal break search still has to resolve
    // this single Engine-quoted addition against every public breaker.
    ? [{ id: "encounter-addition", type: "end_the_run" }]
    : quote?.subroutines ?? definition.subroutines ?? [];
  const paidStop = subroutines.find(
    (subroutine) => subroutine.type === "corp_pay_to_end_run",
  );
  if (
    paidStop &&
    (subroutines.length !== 1 ||
      !positiveSafeInteger(paidStop.amount) ||
      !nonNegativeSafeInteger(corpEncounterCredits))
  )
    return {
      knowledge: "unknown",
      reason: "unsupported_access_relevant_ice_effect",
    };
  const fundedPaidStop = paidStop && corpEncounterCredits! >= paidStop.amount!;
  const modal = subroutines.filter(
    (subroutine) => subroutine.type === "choose_mode",
  );
  const family =
    modal.length === 1 ? readVisiblePrintedModeFamily(modal[0]!) : undefined;
  const selection = card.selectedPrintedMode;
  const selectedMode =
    selection &&
    family &&
    selection.subroutineIndex === subroutines.indexOf(family.printed)
      ? family.printed.modes?.find((mode) => mode.id === selection.modeId)
      : undefined;
  if (
    selection &&
    (!selectedMode ||
      ![
        "pay_or_end_run",
        "action_loss_or_end_run",
        "credit_loss_or_end_run",
      ].includes(family!.family))
  )
    return {
      knowledge: "unknown",
      reason: "unsupported_access_relevant_ice_effect",
    };
  // Shutdown cannot suppress any of these earlier, independent losses.
  if (
    modal.length > 0 &&
    (!family ||
      subroutines.at(-1) !== family.printed ||
      !subroutines
        .slice(0, -1)
        .every(
          (sub) =>
            sub.type === "runner_lose_actions" &&
            positiveSafeInteger(sub.amount),
        ))
  )
    return {
      knowledge: "unknown",
      reason: "unsupported_access_relevant_ice_effect",
    };
  const isAccessStop = (
    subroutine: CardPlanningSubroutine | VisibleEffectiveSubroutine,
  ) =>
    isHardEndTheRunSubroutine(subroutine) ||
    (fundedPaidStop === true && subroutine === paidStop) ||
    (subroutine.type === "initiate_trace" &&
      subroutine.id === card.certifiedZeroBidTraceStopId);
  const engine = planningCardByDefinitionId(card.definitionId)?.engine;
  // A repeated, Engine-derived packet can legitimately be empty. The catalog
  // advertises the capability, not a guaranteed current ETR. Read the bound
  // packet; never count outer ICE or reconstruct a subroutine in the AI.
  const emptyDynamicPacket =
    quote?.subroutines.length === 0 &&
    (engine?.printedSubroutines?.length ?? 0) === 0 &&
    engine?.modifiers?.some(
      (modifier) =>
        modifier.kind === "additional_subroutine" &&
        modifier.repeat?.kind === "for_each_rezzed_installed_ice" &&
        modifier.subroutine.kind === "end_the_run",
    );
  const fees = subroutines.filter(
    (sub) => sub.type === "end_the_run_unless_runner_pays",
  );
  // Each independently breakable fee doubles the set of encounter routes.
  // Leave unsupported packets open instead of certifying a partial search.
  if (
    fees.length > MAX_DIRECT_FEES_PER_ENCOUNTER ||
    subroutines.some((subroutine) => !validSubroutineIdentity(subroutine)) ||
    new Set(subroutines.map((subroutine) => subroutine.id)).size !==
      subroutines.length ||
    subroutines.some(
      (subroutine) =>
        subroutine !== paidStop &&
        !isAccessStop(subroutine) &&
        // A successful trace ends this run and only restricts future runs.
        // For the Runner's upper bound allow the failed trace with no bid.
        // Other effects and any actual encounter still require exact quotes.
        !(traceAccessUpperBound && subroutine.type === "initiate_trace" &&
          subroutine.traceSuccessEffect?.type === "end_run_and_run_lock" &&
          nonNegativeSafeInteger(subroutine.traceLimit) &&
          positiveSafeInteger(subroutine.traceSuccessEffect.amount)) &&
        !supportedSubroutine(subroutine),
    ) ||
    // Empty maintained/dynamic Engine packets contain no current ETR.
    // Keep other catalog/profile contradictions explicitly unknown.
    (!(card.maintenance === true && quote?.subroutines.length === 0) &&
      !emptyDynamicPacket &&
      !optionalAddition &&
      !encounterPassProbability &&
      !paidStop &&
      catalogMechanicsContradictDirectSubroutines(
        definition.mechanics,
        subroutines,
        isAccessStop,
      ))
  ) {
    return {
      knowledge: "unknown",
      reason: "unsupported_access_relevant_ice_effect",
    };
  }
  return {
    knowledge: "known",
    ice: {
      card,
      subroutines,
      directFees: fees.map((printed) => ({
        printed,
        kind: "pay_or_end_run",
        amount: printed.amount!,
        maximumFee: printed.amount!,
      })),
      endTheRunCount: subroutines.filter(isAccessStop).length,
      endTheRunSubroutines: subroutines.filter(isAccessStop),
      nextBreakLockSubroutines: subroutines.filter(isNextEncounterBreakLock),
      effectiveStrength:
        quote?.encounterStrength ?? quote?.effectiveStrength ?? card.strength!,
      effectiveSubtypes: card.subtypes!,
      additionalBreakCostPerSubroutine:
        quote?.breakSubroutineAdditionalCostPerSubroutine ?? 0,
      ...(encounterPassProbability ? { encounterPassProbability } : {}),
      ...(family &&
      !(
        family.family === "action_loss_or_end_run" &&
        selectedMode?.subroutine.type === "runner_lose_actions"
      )
        ? {
            modalPressure:
              family.family === "action_loss_or_end_run" ||
              (family.family === "credit_loss_or_end_run" &&
                selectedMode?.subroutine.type !== "runner_lose_credits")
                ? { printed: family.printed, kind: "end_run", amount: 0 }
                : family.family === "pay_or_end_run"
                  ? {
                      printed: family.printed,
                      kind: "pay_or_end_run",
                      amount:
                        selectedMode?.subroutine.amount ??
                        family.normal.subroutine.amount!,
                      maximumFee:
                        selectedMode?.subroutine.amount ??
                        Math.max(
                          family.normal.subroutine.amount!,
                          family.overload.subroutine.amount!,
                        ),
                    }
                  : {
                      printed: family.printed,
                      kind: "credit_loss",
                      amount: family.normal.subroutine.amount!,
                    },
          }
        : {}),
    },
  };
}

function validEffectiveRunQuote(
  card: CorpScoreProtectionIceInput,
  quote: VisibleEffectiveIceRunQuote,
): boolean {
  return (
    quote.iceInstanceId === card.instanceId &&
    quote.iceDefinitionId === card.definitionId &&
    Number.isSafeInteger(quote.effectiveStrength) &&
    (quote.encounterStrength === undefined ||
      Number.isSafeInteger(quote.encounterStrength)) &&
    (quote.breakSubroutineAdditionalCostPerSubroutine === undefined ||
      nonNegativeSafeInteger(
        quote.breakSubroutineAdditionalCostPerSubroutine,
      )) &&
    Array.isArray(quote.subroutines) &&
    Array.isArray(card.subtypes) &&
    card.subtypes.every(validSubtype)
  );
}

function matchesStaticCatalogIceFacts(
  card: CorpScoreProtectionIceInput,
  definition: NonNullable<ReturnType<typeof planningCardFactsByDefinitionId>>,
): boolean {
  return (
    nonNegativeSafeInteger(card.strength) &&
    nonNegativeSafeInteger(definition.strength) &&
    card.strength === definition.strength &&
    Array.isArray(card.subtypes) &&
    card.subtypes.every(validSubtype) &&
    sameCanonicalStrings(card.subtypes, definition.subtypes)
  );
}

function validSubroutineIdentity(
  subroutine: CardPlanningSubroutine | VisibleEffectiveSubroutine,
): boolean {
  return validIdentifier(subroutine.id);
}

function catalogMechanicsContradictDirectSubroutines(
  mechanics: readonly string[],
  subroutines: readonly (CardPlanningSubroutine | VisibleEffectiveSubroutine)[],
  isAccessStop: (
    subroutine: CardPlanningSubroutine | VisibleEffectiveSubroutine,
  ) => boolean,
): boolean {
  const directCanEndRun = subroutines.some(
    (subroutine) =>
      isAccessStop(subroutine) ||
      subroutine.type === "end_the_run_unless_runner_pays" ||
      (subroutine.type === "choose_mode" &&
        ["pay_or_end_run", "action_loss_or_end_run", "credit_loss_or_end_run"].includes(
          readVisiblePrintedModeFamily(subroutine)?.family ?? "",
        )) ||
      (subroutine.type === "initiate_trace" &&
        traceSuccessEndsRun(subroutine.traceSuccessEffect)),
  );
  return mechanics.includes("end_the_run") && !directCanEndRun;
}

function supportedSubroutine(
  subroutine: CardPlanningSubroutine | VisibleEffectiveSubroutine,
): boolean {
  // The Engine offers no trash target without an ICE to burn. Keep the
  // quoted no-op in the encounter packet so its index and the other
  // subroutines remain bound. Positive or missing stock is not this case.
  if (subroutine.type === "corp_burn_hosted_ice_trash_program") {
    return (
      "publicHostedIceForProgramTrash" in subroutine &&
      subroutine.publicHostedIceForProgramTrash === 0
    );
  }
  // Neither Runner-selected trash nor a one-off return to the outermost
  // ICE guarantees a stop. Give the Runner the intact rig and a direct
  // passage to the remaining routines, including the eventual hard ETR.
  if (subroutine.type === "runner_select_installed_trash")
    return (
      "runnerSelectedTrashTargetType" in subroutine &&
      (subroutine.runnerSelectedTrashTargetType === "program" ||
        subroutine.runnerSelectedTrashTargetType === "hardware")
    );
  if (subroutine.type === "first_encounter_outermost_rewind")
    return (
      "firstOutermostRewindAvailable" in subroutine &&
      typeof subroutine.firstOutermostRewindAvailable === "boolean"
    );
  if (
    subroutine.type === "end_the_run_unless_runner_pays" ||
    subroutine.type === "runner_lose_actions" ||
    subroutine.type === "set_runner_run_lock_actions"
  )
    return positiveSafeInteger(subroutine.amount);
  if (subroutine.type === "choose_mode")
    return readVisiblePrintedModeFamily(subroutine) !== undefined;
  if (subroutine.type === "end_the_run_if_runner_icebreaker_counter")
    return (
      "runnerIcebreakerCounterConditionMet" in subroutine &&
      typeof subroutine.runnerIcebreakerCounterConditionMet === "boolean"
    );
  if (subroutine.type === "end_the_run_if_last_passage_resolved")
    return (
      "lastPassageCondition" in subroutine &&
      (subroutine.lastPassageCondition?.status === "met" ||
        subroutine.lastPassageCondition?.status === "not_met")
    );
  if (
    isHardEndTheRunSubroutine(subroutine) ||
    isNextEncounterBreakLock(subroutine)
  )
    return true;
  if (subroutine.type === "initiate_trace") {
    const effect = subroutine.traceSuccessEffect;
    if (effect === undefined) return false;
    return (
      effect.type === "none" ||
      // Like a direct damage subroutine, trace damage supplies no guaranteed
      // access prevention in this conservative direct-access model.
      effect.type === "net_damage" ||
      effect.type === "add_tag" ||
      effect.type === "add_counter" ||
      effect.type === "add_tag_and_counter" ||
      effect.type === "add_tags_by_trace_margin_over_runner_link" ||
      effect.type === "trash_runner_resource_and_add_tag"
    );
  }
  return CONSERVATIVE_NON_ACCESS_PREVENTING_SUBROUTINE_TYPES.has(
    subroutine.type,
  );
}

// A broken charge is part of the same breaker quote as the hard stops.
// Only the remaining charges resolve, in order, against general run funds.
function encounterChargeVariants(charges: readonly EncounterCharge[]) {
  type Variant = {
    broken: EncounterCharge["printed"][];
    unbroken: EncounterCharge[];
  };
  let variants: Variant[] = [{ broken: [], unbroken: [] }];
  for (const charge of charges) {
    variants = variants.flatMap(({ broken, unbroken }) => [
      { broken, unbroken: [...unbroken, charge] },
      { broken: [...broken, charge.printed], unbroken },
    ]);
  }
  return variants;
}

function applyUnbrokenCharges(
  state: AccessPathState,
  charges: readonly EncounterCharge[],
): AccessPathState {
  if (!charges.length || !state.probability.numerator) return state;
  const creditBudget = cloneRunnerRunPathCreditBudget(state.creditBudget);
  for (const charge of charges) {
    if (!payEncounterCharge(creditBudget, charge))
      return { ...state, probability: ZERO };
  }
  return {
    ...state,
    ...(state.payments ? { payments: [...state.payments, ...charges] } : {}),
    creditBudget,
    credits: creditBudget.credits,
  };
}

// A stronger optional mode may stop this encounter, but only the ordinary
// fee is repeatable without shutdown. Direct fees have one exact amount.
function payEncounterCharge(
  creditBudget: MutableRunnerRunPathCreditBudget,
  pressure: EncounterCharge,
) {
  if (pressure.kind === "end_run") return false;
  if (pressure.kind === "pay_or_end_run") {
    if (
      !projectGeneralCreditPayment(creditBudget, pressure.maximumFee).affordable
    )
      return false;
    spendGeneralCredits(creditBudget, pressure.amount);
  } else {
    spendTraceEligibleCredits(
      creditBudget,
      Math.min(pressure.amount, creditBudget.traceEligibleCredits),
    );
  }
  return true;
}

/**
 * These known Corp effects can be ignored safely by the access-probability
 * model: doing so assumes the Runner still accesses with no tax or damage
 * reduction. A separate defense-effect classifier may value their public
 * encounter impact, but this exact model never invents access prevention.
 */
const CONSERVATIVE_NON_ACCESS_PREVENTING_SUBROUTINE_TYPES = new Set<
  CardPlanningSubroutine["type"]
>([
  "corp_optional_draw",
  "corp_gain_credit",
  // Both die outcomes reward the Corp. Neither stops access by itself.
  "roll_die_credit_or_optional_draw",
  "runner_lose_credits",
  "give_runner_tag",
  "do_damage",
  "random_damage",
  "trash_installed_program",
  "trash_installed_program_unless_runner_pays",
  "set_run_encounter_tax",
  "set_run_break_subroutine_cost_modifier",
  "set_run_rip_break_subroutine_cost_modifier",
  "set_run_future_strength_bonus",
  "set_next_encounter_unless_fully_break_damage",
  "set_run_jack_out_lock",
  "set_runner_forgo_next_action",
  "end_the_run_and_runner_forgoes_next_action",
  "set_run_jack_out_additional_cost",
  "set_run_pass_rezzed_ice_program_trash",
  "rewind_run_to_rezzed_ice_by_die",
  // This direct-access model gives the Runner the original path without a
  // detour. Deflection can deny that access but does not certify a cheaper
  // return past its remaining ICE. Keep that conservative upper bound; never
  // claim that an available or affordable deflection is a guaranteed stop.
  "deflect_run",
]);

function isHardEndTheRunSubroutine(
  subroutine: CardPlanningSubroutine | VisibleEffectiveSubroutine,
): boolean {
  return (
    subroutine.type === "end_the_run" ||
    (subroutine.type === "end_the_run_if_runner_icebreaker_counter" &&
      "runnerIcebreakerCounterConditionMet" in subroutine &&
      subroutine.runnerIcebreakerCounterConditionMet === true) ||
    (subroutine.type === "end_the_run_if_last_passage_resolved" &&
      "lastPassageCondition" in subroutine &&
      subroutine.lastPassageCondition?.status === "met") ||
    subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
    subroutine.type === "end_the_run_and_runner_forgoes_next_action"
  );
}

function isNextEncounterBreakLock(
  subroutine: CardPlanningSubroutine | VisibleEffectiveSubroutine,
): boolean {
  return (
    subroutine.type === "set_next_encounter_lock" ||
    subroutine.type === "set_next_encounter_no_break_subroutines"
  );
}

function accessPreservingBreakStates(params: {
  state: AccessPathState;
  ice: SupportedIce;
  runnerRig: readonly VisibleCard[];
  /** Full observed rig for the Engine quote, not the branch's usable subset. */
  conditionalStrengthBindingRig: readonly VisibleCard[];
  requiredSubroutines: readonly (
    | CardPlanningSubroutine
    | VisibleEffectiveSubroutine
  )[];
}):
  | Readonly<{ knowledge: "known"; states: AccessPathState[] }>
  | Readonly<{
      knowledge: "unknown";
      reason:
        | "invalid_random_break_probability"
        | "unsupported_breaker_combination"
        | "unsupported_random_break_strategy";
    }> {
  if (params.requiredSubroutines.length === 0) {
    return { knowledge: "known", states: [params.state] };
  }
  const breakOptions: Array<
    Readonly<{
      assessment: BreakAssessment;
      riskProfile: EngineRandomBreakRiskProfile | undefined;
    }>
  > = [];
  const effectiveIce = {
    ...params.ice.card,
    strength: params.ice.effectiveStrength,
    subtypes: params.ice.effectiveSubtypes.slice(),
  };
  const conditionalStrengths = conditionalBreakerStrengthsForIce(
    params.ice.card,
    params.runnerRig,
    params.state.breakerStrengths,
    params.conditionalStrengthBindingRig,
  );
  const singleUse = new Set(
    params.runnerRig.filter(pureSingleUseBreaker).map((c) => c.instanceId),
  );
  if (
    singleUse.size &&
    (!effectiveIce.effectiveRunQuote ||
      params.runnerRig.some(
        (c) =>
          (c.hostedOn && singleUse.has(c.hostedOn)) ||
          (singleUse.has(c.instanceId) && c.hostedOn),
      ))
  ) {
    return { knowledge: "unknown", reason: "unsupported_breaker_combination" };
  }
  const payment = (breaker: VisibleCard, count: number) => {
    if (singleUse.has(breaker.instanceId)) {
      const q = effectiveIce.effectiveRunQuote;
      if (!q || count !== 1) return undefined;
      return singleUseSubroutinePayment(
        effectiveIce,
        q,
        breaker,
        params.runnerRig,
        params.ice.additionalBreakCostPerSubroutine,
        q.subroutines.findIndex(
          (s) => s.id === params.requiredSubroutines[0]!.id,
        ),
      );
    }
    return creditsToBreakEndTheRunSubroutinesWithBreaker(
      breaker,
      effectiveIce,
      count,
      conditionalStrengths.get(breaker.instanceId),
      params.ice.additionalBreakCostPerSubroutine,
      params.requiredSubroutines,
      true,
    );
  };
  for (const breaker of params.runnerRig) {
    const selected = payment(breaker, params.requiredSubroutines.length);
    if (!selected) continue;
    // Even the last run may need this same breaker at a later ICE.
    // Pricing alternatives cannot depend on recording a second run.
    const alternatives = selected.sourceEntersMaintenance
      ? sourceStateBreakAlternatives(
          effectiveIce,
          [breaker],
          params.requiredSubroutines,
          conditionalStrengths,
          params.ice.additionalBreakCostPerSubroutine,
          true,
          selected,
        )
      : [selected];
    for (const assessment of alternatives) {
      if (
        !Number.isSafeInteger(assessment.cost) ||
        assessment.cost < 0 ||
        !projectBreakerCreditPayment(params.state.creditBudget, assessment).affordable
      ) continue;
      breakOptions.push({
        assessment,
        riskProfile: randomBreakRiskProfileForEncounter({
          breaker,
          ice: params.ice,
          requiredSubroutines: params.requiredSubroutines,
          breakerStrength:
            conditionalStrengths.get(breaker.instanceId) ?? breaker.strength ?? 0,
        }),
      });
    }
  }

  const randomOptions = breakOptions.filter(
    (
      option,
    ): option is Readonly<{
      assessment: BreakAssessment;
      riskProfile: EngineRandomBreakRiskProfile;
    }> => option.riskProfile !== undefined,
  );
  const hasMultipleIndependentRandomOptions = randomOptions.length > 1;
  const hasDominatingFreeDeterministicFullBreak = breakOptions.some(
    (option) =>
      option.assessment.cost === 0 && option.riskProfile === undefined,
  );
  if (params.requiredSubroutines.length > 1) {
    const partialBreakerOptions = params.runnerRig
      .map((breaker) => payment(breaker, 1))
      .filter(
        (assessment): assessment is BreakAssessment =>
          assessment !== undefined &&
          Number.isSafeInteger(assessment.cost) &&
          assessment.cost >= 0 &&
          projectBreakerCreditPayment(params.state.creditBudget, assessment)
            .affordable,
      );
    if (
      new Set(
        partialBreakerOptions.map((assessment) => assessment.breakerInstanceId),
      ).size > 1 &&
      !hasDominatingFreeDeterministicFullBreak &&
      !hasMultipleIndependentRandomOptions &&
      (singleUse.size > 0 ||
        !paidSingleBreakerDominatesMixedBreak({
          subroutineCount: params.ice.subroutines.length,
          creditBudget: params.state.creditBudget,
          spentBreakerIds: params.state.spentBreakerIds,
          partialOptions: partialBreakerOptions,
          fullOptions: breakOptions
            .filter((option) => option.riskProfile === undefined)
            .map((option) => option.assessment),
        }))
    ) {
      return {
        knowledge: "unknown",
        reason: "unsupported_breaker_combination",
      };
    }
  }
  if (
    params.requiredSubroutines.length > 1 &&
    breakOptions.length > 1 &&
    randomOptions.length > 0 &&
    !hasMultipleIndependentRandomOptions &&
    !hasDominatingFreeDeterministicFullBreak
  ) {
    return {
      knowledge: "unknown",
      reason: "unsupported_random_break_strategy",
    };
  }

  const states: AccessPathState[] = [];
  for (const { assessment, riskProfile } of breakOptions) {
    if (riskProfile) continue;
    const nextCreditBudget = cloneRunnerRunPathCreditBudget(
      params.state.creditBudget,
    );
    spendBreakerCreditsAndApplySideEffects(nextCreditBudget, assessment);
    const nextStrengths = new Map(params.state.breakerStrengths);
    carryProjectedBreakerStrength(assessment, nextStrengths);
    // Keep wear branch-local. Equal displayed strengths can still have
    // different pump costs once a source has accumulated excess wear.
    let breakerRig = params.runnerRig;
    const wear = assessment.wear;
    if (wear && wear.broken === params.ice.subroutines.length) {
      breakerRig = breakerRig.map((card) => {
        if (card.instanceId !== assessment.breakerInstanceId) return card;
        const next = afterFullBreakWear(
          { ...card, strength: nextStrengths.get(card.instanceId)! },
          wear.amount,
        );
        nextStrengths.set(card.instanceId, next.strength!);
        return next;
      });
    }
    const id = assessment.breakerInstanceId;
    const consumed = singleUse.has(id);
    const leavesRig =
      consumed ||
      assessment.sourceReturnsToGrip ||
      assessment.sourceEntersMaintenance;
    const spent =
      consumed ||
      assessment.sourceReturnsToGrip ||
      assessment.runEndTrashSourceIfUsed;
    if (leavesRig) {
      breakerRig = breakerRig.filter((card) => card.instanceId !== id);
      nextStrengths.delete(id);
    }
    states.push({
      actionsLost: params.state.actionsLost + (assessment.futureClicksLost ?? 0),
      spentBreakerIds:
        spent && !params.state.spentBreakerIds.includes(id)
          ? [...params.state.spentBreakerIds, id]
          : params.state.spentBreakerIds,
      breakerRig,
      nextEncounterCannotBreak: params.state.nextEncounterCannotBreak,
      credits: nextCreditBudget.credits,
      creditBudget: nextCreditBudget,
      ...(params.state.payments
        ? { payments: [...params.state.payments, assessment] }
        : {}),
      probability: params.state.probability,
      breakerStrengths: nextStrengths,
      randomBreaks: params.state.randomBreaks,
      remainingStrengthStock: params.state.remainingStrengthStock,
    });
  }
  if (randomOptions.length > 0) {
    const randomState = independentlyCombinedRandomBreakState({
      state: params.state,
      ice: params.ice,
      requiredSubroutineCount: params.requiredSubroutines.length,
      randomOptions,
    });
    if (randomState.knowledge === "unknown") return randomState;
    states.push(randomState.state);
  }
  return { knowledge: "known", states };
}

/** A mixed break uses at least two sources. Their first-use quotes form a
 * lower bound only without persistent strength, in-run effects or distinct pools.
 * Run-end trash leaves the source usable throughout this run. A full break
 * can witness dominance only if it commits no additional source to trash.
 * Retain every full-break state; certify only that no omitted mixed state
 * improves its remaining general credits or prepares a later encounter.
 */
function paidSingleBreakerDominatesMixedBreak(params: {
  subroutineCount: number;
  creditBudget: MutableRunnerRunPathCreditBudget;
  spentBreakerIds: readonly string[];
  partialOptions: readonly BreakAssessment[];
  fullOptions: readonly BreakAssessment[];
}): boolean {
  const budget = params.creditBudget;
  if (
    budget.traceEligibleCredits !== budget.credits ||
    budget.icebreakerCredits !== 0 ||
    budget.nonNoisyIcebreakerCredits !== 0 ||
    budget.killerCredits !== 0 ||
    budget.stealthNonNoisyIcebreakerCredits !== 0 ||
    budget.nonStealthNonNoisyIcebreakerCredits !== 0 ||
    Object.values(budget.hostedIcebreakerCreditsByBreakerInstanceId).some(
      (amount) => amount !== 0,
    ) ||
    Object.values(budget.stealthCreditsBySourceId).some(
      (amount) => amount !== 0,
    ) ||
    budget.paymentSupportSources?.length
  )
    return false;
  const isEncounterLocalPayment = (assessment: BreakAssessment): boolean =>
    !assessment.sourceReturnsToGrip &&
    !assessment.sourceEntersMaintenance &&
    !assessment.carriesStrengthAcrossIce &&
    !assessment.runStrengthGain &&
    !assessment.postBreakStealthLosses?.length &&
    !assessment.futureClicksLost &&
    !assessment.conditionalAccessReason &&
    !assessment.conditionalRiskReason &&
    !assessment.consumedPendingFreeBreak &&
    !assessment.stateChangesAfterUse?.length;
  if (!params.partialOptions.every(isEncounterLocalPayment)) return false;
  const costsBySource = new Map<string, number>();
  for (const assessment of params.partialOptions) {
    const prior = costsBySource.get(assessment.breakerInstanceId);
    if (prior === undefined || assessment.cost < prior)
      costsBySource.set(assessment.breakerInstanceId, assessment.cost);
  }
  const costs = [...costsBySource.values()].sort((a, b) => a - b);
  if (costs.length < 2) return false;
  const mixedLowerBound = costs[0]! + costs[1]!;
  return (
    Number.isSafeInteger(mixedLowerBound) &&
    (mixedLowerBound > budget.credits ||
      params.fullOptions.some(
        (assessment) =>
          isEncounterLocalPayment(assessment) &&
          (!assessment.runEndTrashSourceIfUsed ||
            params.spentBreakerIds.includes(assessment.breakerInstanceId)) &&
          assessment.wear?.broken !== params.subroutineCount &&
          assessment.cost <= mixedLowerBound,
      ))
  );
}

function randomBreakRiskProfileForEncounter(params: {
  breaker: VisibleCard;
  ice: SupportedIce;
  breakerStrength: number;
  requiredSubroutines: readonly (
    | CardPlanningSubroutine
    | VisibleEffectiveSubroutine
  )[];
}): EngineRandomBreakRiskProfile | undefined {
  if (!params.breaker.definitionId || !params.ice.card.definitionId)
    return undefined;
  const quote = visibleBreakerEncounterQuote({
    breakerDefinitionId: params.breaker.definitionId,
    breakerInstanceId: params.breaker.instanceId,
    breakerStrength: params.breakerStrength,
    ...(params.breaker.selectedTargetCardId
      ? { selectedTargetCardId: params.breaker.selectedTargetCardId }
      : {}),
    ...(params.breaker.selectedSubtype
      ? { selectedSubtype: params.breaker.selectedSubtype }
      : {}),
    ...(params.breaker.randomRunStrengthState
      ? { randomRunStrengthState: params.breaker.randomRunStrengthState }
      : {}),
    iceDefinitionId: params.ice.card.definitionId,
    iceGeometry: params.ice.card.effectiveRunQuote?.iceGeometry,
    iceInstanceId: params.ice.card.instanceId,
    iceSubtypes: params.ice.effectiveSubtypes,
    subroutines: params.requiredSubroutines,
  });
  const randomAttempt = quote?.breakOptions
    .flatMap((option) => option.consequences)
    .find((consequence) => consequence.kind === "random_break_attempt");
  return randomAttempt
    ? { successProbabilityPerAttempt: randomAttempt.successProbability }
    : undefined;
}

function independentlyCombinedRandomBreakState(params: {
  state: AccessPathState;
  ice: SupportedIce;
  requiredSubroutineCount: number;
  randomOptions: readonly Readonly<{
    assessment: BreakAssessment;
    riskProfile: EngineRandomBreakRiskProfile;
  }>[];
}):
  | Readonly<{ knowledge: "known"; state: AccessPathState }>
  | Readonly<{
      knowledge: "unknown";
      reason:
        | "invalid_random_break_probability"
        | "unsupported_random_break_strategy";
    }> {
  if (params.randomOptions.some((option) => option.assessment.cost !== 0)) {
    return {
      knowledge: "unknown",
      reason: "unsupported_random_break_strategy",
    };
  }
  const choices: RandomBreakChoice[] = [];
  let allAttemptsFail = ONE;
  const nextStrengths = new Map(params.state.breakerStrengths);
  for (const { assessment, riskProfile } of params.randomOptions) {
    const perAttempt = rationalFromUnitIntervalNumber(
      riskProfile.successProbabilityPerAttempt,
    );
    if (!perAttempt) {
      return {
        knowledge: "unknown",
        reason: "invalid_random_break_probability",
      };
    }
    allAttemptsFail = multiplyRational(
      allAttemptsFail,
      subtractRational(ONE, perAttempt),
    );
    carryProjectedBreakerStrength(assessment, nextStrengths);
    choices.push({
      iceInstanceId: params.ice.card.instanceId,
      iceDefinitionId: params.ice.card.definitionId!,
      breakerInstanceId: assessment.breakerInstanceId,
      breakerDefinitionId: assessment.breakerDefinitionId,
      attempts: params.requiredSubroutineCount,
      successProbabilityPerAttempt: perAttempt,
      combinedSuccessProbability: powerRational(
        perAttempt,
        params.requiredSubroutineCount,
      ),
    });
  }
  const successPerSubroutine = subtractRational(ONE, allAttemptsFail);
  const combined = powerRational(
    successPerSubroutine,
    params.requiredSubroutineCount,
  );
  return {
    knowledge: "known",
    state: {
      nextEncounterCannotBreak: params.state.nextEncounterCannotBreak,
      credits: params.state.credits,
      creditBudget: cloneRunnerRunPathCreditBudget(params.state.creditBudget),
      ...(params.state.payments ? { payments: params.state.payments } : {}),
      probability: multiplyRational(params.state.probability, combined),
      breakerStrengths: nextStrengths,
      actionsLost: params.state.actionsLost,
      spentBreakerIds: params.state.spentBreakerIds,
      breakerRig: params.state.breakerRig,
      randomBreaks: [...params.state.randomBreaks, ...choices],
      remainingStrengthStock: params.state.remainingStrengthStock,
    },
  };
}

function pruneDominatedStates(
  states: readonly AccessPathState[],
): AccessPathState[] {
  const bestByResources = new Map<string, AccessPathState>();
  for (const state of states) {
    const strengthKey = [...state.breakerStrengths.entries()]
      .sort(([left], [right]) => compareCanonicalStrings(left, right))
      .map(([instanceId, strength]) => `${instanceId}:${strength}`)
      .join(",");
    const budgetKey = [
      state.creditBudget.credits,
      state.creditBudget.traceEligibleCredits,
      state.creditBudget.icebreakerCredits,
      state.creditBudget.nonNoisyIcebreakerCredits,
      state.creditBudget.nonStealthNonNoisyIcebreakerCredits,
      state.creditBudget.killerCredits,
      state.creditBudget.stealthNonNoisyIcebreakerCredits,
      ...Object.entries(
        state.creditBudget.hostedIcebreakerCreditsByBreakerInstanceId,
      )
        .sort(([left], [right]) => compareCanonicalStrings(left, right))
        .map(
          ([breakerInstanceId, credits]) => `${breakerInstanceId}:${credits}`,
        ),
    ].join(",");
    const debtKey = state.breakerRig.map((c) => c.strengthDebt ?? 0).join(",");
    const key = `${state.actionsLost}|${state.runLock ?? 0}|${state.spentBreakerIds.join(",")}|${budgetKey}|${strengthKey}|${debtKey}|${state.nextEncounterCannotBreak}|${state.remainingStrengthStock.join(",")}`;
    const current = bestByResources.get(key);
    if (!current || accessPathIsBetter(state, current)) {
      bestByResources.set(key, state);
    }
  }
  return [...bestByResources.values()];
}

function accessPathIsBetter(
  candidate: AccessPathState,
  current: AccessPathState,
): boolean {
  const probabilityComparison = compareRational(
    candidate.probability,
    current.probability,
  );
  if (probabilityComparison !== 0) return probabilityComparison > 0;
  const effort = (s: AccessPathState) =>
    s.actionsLost +
    s.spentBreakerIds.length -
    s.creditBudget.traceEligibleCredits;
  if (effort(candidate) !== effort(current))
    return effort(candidate) < effort(current);
  if (
    candidate.creditBudget.traceEligibleCredits !==
    current.creditBudget.traceEligibleCredits
  )
    return (
      candidate.creditBudget.traceEligibleCredits >
      current.creditBudget.traceEligibleCredits
    );
  return candidate.credits > current.credits;
}

function requiredRandomBreakSuccessCount(
  choices: readonly RandomBreakChoice[],
): number {
  const attemptsByIceInstanceId = new Map<string, number>();
  for (const choice of choices) {
    attemptsByIceInstanceId.set(
      choice.iceInstanceId,
      Math.max(
        attemptsByIceInstanceId.get(choice.iceInstanceId) ?? 0,
        choice.attempts,
      ),
    );
  }
  return [...attemptsByIceInstanceId.values()].reduce(
    (sum, attempts) => sum + attempts,
    0,
  );
}

function validRunnerRigCard(
  card: VisibleCard,
  activeIce: readonly CorpScoreProtectionIceInput[],
): boolean {
  if (
    card.known !== true ||
    !validIdentifier(card.instanceId) ||
    !card.definitionId
  ) {
    return false;
  }
  const definition = planningCardFactsByDefinitionId(card.definitionId);
  if (
    !definition ||
    definition.side !== "runner" ||
    (card.owner !== undefined && card.owner !== "runner") ||
    (card.type !== undefined && card.type !== definition.type) ||
    !Array.isArray(card.subtypes) ||
    !card.subtypes.every(validSubtype) ||
    (card.strength !== undefined && !nonNegativeSafeInteger(card.strength)) ||
    (card.counterDisplays ?? []).some(
      (display) => !nonNegativeSafeInteger(display.amount),
    )
  ) {
    return false;
  }
  if (!cardIsIcebreaker(card)) return true;
  if (
    card.type !== "program" ||
    (!nonNegativeSafeInteger(card.strength) &&
      !randomStrengthCannotAffectIcePath(card, activeIce))
  ) {
    return false;
  }
  return true;
}

function cardIsIcebreaker(card: VisibleCard): boolean {
  const definition = card.definitionId
    ? planningCardFactsByDefinitionId(card.definitionId)
    : undefined;
  return Boolean(
    definition?.subtypes.some(
      (subtype) => subtypeKey(subtype) === "icebreaker",
    ),
  );
}

/** The public source can change coverage inside a run. The possible target
 * remains hidden, so a missing visible breaker cannot certify a stop. */
export function visibleRunnerInRunStackInstallPotential(
  runnerRig: readonly VisibleCard[],
  runnerDeckCount: number | undefined,
): boolean {
  if (runnerDeckCount === 0) return false;
  return runnerRig.some((card) => {
    if (
      card.known !== true ||
      card.rezzed !== true ||
      card.controller !== "runner" ||
      !card.definitionId
    ) {
      return false;
    }
    const abilities = planningCardByDefinitionId(card.definitionId)?.engine
      .abilities;
    return (
      abilities?.some(
        (ability) =>
          ability.kind === "activated" &&
          ability.timing === "during_run" &&
          ability.costs.every((cost) => cost.kind === "trash_source") &&
          ability.effects.some(
            (effect) =>
              effect.kind === "search_stack_install" &&
              effect.filter === "program",
          ),
      ) === true
    );
  });
}

function runnerRigCardRequiresUnsupportedAccessProjection(
  card: VisibleCard,
  activeIce: readonly CorpScoreProtectionIceInput[],
): boolean {
  if (!card.definitionId) return false;
  const definition = planningCardFactsByDefinitionId(card.definitionId);
  if (!definition) return false;
  const hint = AI_HINTS_BY_CARD.get(card.definitionId);
  const strengthModifiers = planningCardByDefinitionId(
    card.definitionId,
  )?.engine.modifiers?.filter((modifier) => modifier.kind === "ice_strength");
  const strengthIsQuoted =
    (strengthModifiers?.length ?? 0) > 0 &&
    strengthModifiers!.every(
      (modifier) =>
        modifier.activeWhile === "installed" &&
        modifier.sourceZone === "runner_installed" &&
        modifier.visibility === "public",
    ) &&
    activeIce.every(
      (ice) =>
        ice.effectiveRunQuote !== undefined &&
        validEffectiveRunQuote(ice, ice.effectiveRunQuote) &&
        Number.isSafeInteger(ice.effectiveRunQuote.encounterStrength),
    );
  const finiteStrengthStock = visibleEncounterStrengthStock(card) !== undefined;
  return (
    (hint?.functionSignals?.includes("ice.strength_modifier") === true &&
      !strengthIsQuoted &&
      !finiteStrengthStock) ||
    (hint?.requiredMechanics?.includes("run_start_random_strength_bonus") ===
      true &&
      card.randomRunStrengthState?.status !== "resolved" &&
      !randomStrengthCannotAffectIcePath(card, activeIce) &&
      // Keep the breaker in the path. On a single layer its roll cannot
      // change the best price if even the minimum breaks the entire packet.
      !(
        activeIce.length === 1 &&
        activeIce[0]?.effectiveRunQuote &&
        hasFreePublicBreak(activeIce[0], activeIce[0].effectiveRunQuote, [card])
      )) ||
    definition.mechanics.some(
      (mechanic) =>
        mechanic === "encounter_ice" ||
        mechanic === "bypass_ice" ||
        mechanic === "corp_bypass_payment" ||
        mechanic === "run_spending_cap" ||
        mechanic === "run_flow" ||
        mechanic === "run_modifier" ||
        (mechanic.includes("ice_strength_modifier") &&
          !strengthIsQuoted &&
          !finiteStrengthStock),
    )
  );
}

/** An unresolved strength cannot affect a path with no applicable break ability.
 * Keep the complete rig in the credit ledger and every other access-effect guard. */
function randomStrengthCannotAffectIcePath(
  card: VisibleCard,
  activeIce: readonly CorpScoreProtectionIceInput[],
): boolean {
  if (
    card.known !== true ||
    !card.definitionId ||
    !AI_HINTS_BY_CARD.get(card.definitionId)?.requiredMechanics?.includes(
      "run_start_random_strength_bonus",
    ) ||
    activeIce.length === 0
  )
    return false;
  return activeIce.every((cardIce) => {
    const result = readSupportedIce(cardIce);
    if (result.knowledge !== "known") return false;
    return (
      visibleBreakerCoverageQuote({
        breakerDefinitionId: card.definitionId!,
        ...(card.selectedSubtype
          ? { selectedSubtype: card.selectedSubtype }
          : {}),
        iceDefinitionId: result.ice.card.definitionId!,
        iceSubtypes: result.ice.effectiveSubtypes,
        subroutines: result.ice.subroutines,
      })?.coverageStatus === "none"
    );
  });
}

function cardIsInactiveConcealedRunnerResource(card: VisibleCard): boolean {
  return (
    card.known === false &&
    card.concealed === true &&
    card.hiddenRunnerResource === true &&
    card.type === "resource" &&
    card.rezzed === false
  );
}

function subtypeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function validSubtype(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function positiveSafeInteger(value: unknown): value is number {
  return nonNegativeSafeInteger(value) && value > 0;
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function sameCanonicalStrings(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) return false;
  const normalizedLeft = left.map(subtypeKey).sort(compareCanonicalStrings);
  const normalizedRight = right.map(subtypeKey).sort(compareCanonicalStrings);
  return normalizedLeft.every(
    (value, index) => value === normalizedRight[index],
  );
}

function compareCanonicalStrings(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function rationalFromExactProbability(
  probability: ExactProbability,
): Rational | undefined {
  if (
    !Number.isSafeInteger(probability.numerator) ||
    !Number.isSafeInteger(probability.denominator) ||
    probability.numerator < 0 ||
    probability.denominator <= 0 ||
    probability.numerator > probability.denominator
  ) {
    return undefined;
  }
  return normalizeRational(
    BigInt(probability.numerator),
    BigInt(probability.denominator),
  );
}

function rationalFromUnitIntervalNumber(value: number): Rational | undefined {
  if (!Number.isFinite(value) || value < 0 || value > 1) return undefined;
  const match = value
    .toString()
    .toLowerCase()
    .match(/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/);
  if (!match) return undefined;
  const fractionDigits = match[2] ?? "";
  const exponent = Number.parseInt(match[3] ?? "0", 10);
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 100) {
    return undefined;
  }
  const digits = BigInt(`${match[1]}${fractionDigits}`);
  const scale = fractionDigits.length - exponent;
  const numerator = scale < 0 ? digits * 10n ** BigInt(-scale) : digits;
  const denominator = scale > 0 ? 10n ** BigInt(scale) : 1n;
  const result = normalizeRational(numerator, denominator);
  return compareRational(result, ONE) <= 0 ? result : undefined;
}

function powerRational(value: Rational, exponent: number): Rational {
  let result = ONE;
  for (let index = 0; index < exponent; index += 1) {
    result = multiplyRational(result, value);
  }
  return result;
}

function multiplyRational(left: Rational, right: Rational): Rational {
  return normalizeRational(
    left.numerator * right.numerator,
    left.denominator * right.denominator,
  );
}

function subtractRational(left: Rational, right: Rational): Rational {
  return normalizeRational(
    left.numerator * right.denominator - right.numerator * left.denominator,
    left.denominator * right.denominator,
  );
}

function compareRational(
  left: Rational,
  right: Rational,
): ExactProbabilityComparison {
  const difference =
    left.numerator * right.denominator - right.numerator * left.denominator;
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}

function normalizeRational(numerator: bigint, denominator: bigint): Rational {
  if (numerator === 0n) return ZERO;
  const divisor = greatestCommonDivisor(numerator, denominator);
  return {
    numerator: numerator / divisor,
    denominator: denominator / divisor,
  };
}

function greatestCommonDivisor(left: bigint, right: bigint): bigint {
  let a = left < 0n ? -left : left;
  let b = right < 0n ? -right : right;
  while (b !== 0n) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a;
}

function exactProbabilityFromRational(
  probability: Rational,
): ExactProbability | undefined {
  if (
    probability.numerator > MAX_SAFE_BIGINT ||
    probability.denominator > MAX_SAFE_BIGINT
  ) {
    return undefined;
  }
  return {
    numerator: Number(probability.numerator),
    denominator: Number(probability.denominator),
  };
}

function exactRandomBreakChoice(
  choice: RandomBreakChoice,
): CorpScoreProtectionRandomBreak | undefined {
  const perAttempt = exactProbabilityFromRational(
    choice.successProbabilityPerAttempt,
  );
  const combined = exactProbabilityFromRational(
    choice.combinedSuccessProbability,
  );
  if (!perAttempt || !combined) return undefined;
  return {
    iceInstanceId: choice.iceInstanceId,
    iceDefinitionId: choice.iceDefinitionId,
    breakerInstanceId: choice.breakerInstanceId,
    breakerDefinitionId: choice.breakerDefinitionId,
    attempts: choice.attempts,
    successProbabilityPerAttempt: perAttempt,
    combinedSuccessProbability: combined,
  };
}

type PreparedRunnerBreakerCandidate = Readonly<{
  card: VisibleCard;
  installCreditCost: number;
  evidence: readonly string[];
}>;

type PreparedRunnerBreakerCandidateRead =
  | Readonly<{
      status: "known";
      candidates: readonly PreparedRunnerBreakerCandidate[];
    }>
  | Readonly<{
      status: "unknown";
      reason:
        | "invalid_set_aside_card"
        | "invalid_shell_counter"
        | "invalid_runner_memory"
        | "staged_breaker_memory_unknown";
    }>;

/**
 * Models only a public, Engine-materialized delayed install. It deliberately
 * requires the installed source, public Shell counters, memory facts, and the
 * resulting paid counter-removal credits instead of reconstructing a threat
 * from historic events or card-name heuristics.
 */
export function visiblePreparedRunnerBreakerCandidates(
  input: CorpScoreProtectionAssessmentInput,
): PreparedRunnerBreakerCandidateRead {
  const setAside = input.runnerSetAside;
  if (setAside === undefined) return { status: "known", candidates: [] };

  const setAsideIds = setAside.map((card) => card.instanceId);
  if (
    setAsideIds.some((instanceId) => !validIdentifier(instanceId)) ||
    new Set(setAsideIds).size !== setAsideIds.length
  ) {
    return { status: "unknown", reason: "invalid_set_aside_card" };
  }

  const automaticRemovals = input.runnerRig.filter((card) => {
    if (
      card.known !== true ||
      card.type !== "resource" ||
      card.owner !== "runner" ||
      !card.definitionId
    ) {
      return false;
    }
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    return Boolean(
      hint?.side === "runner" &&
      hint.cardType === "resource" &&
      hint.requiredMechanics?.includes(
        "delayed_install_with_counter_countdown",
      ) &&
      hint.effects?.some(
        (effect) =>
          effect.kind === "install" &&
          effect.scope === "runner" &&
          effect.timing === "persistent" &&
          effect.resource === "cards" &&
          effect.target === "setup.install_countdown" &&
          effect.repeatable === true,
      ),
    );
  }).length;
  if (automaticRemovals === 0) return { status: "known", candidates: [] };

  const candidates: PreparedRunnerBreakerCandidate[] = [];
  for (const card of setAside) {
    const shellCounters = card.counters?.shell;
    if (shellCounters === undefined) continue;
    if (!nonNegativeSafeInteger(shellCounters)) {
      return { status: "unknown", reason: "invalid_shell_counter" };
    }
    if (shellCounters === 0 || !cardIsIcebreaker(card)) continue;
    if (
      !validRunnerRigCard(
        card,
        input.serverIce.filter((ice) => ice.rezzed === true),
      ) ||
      input.runnerRig.some(
        (installedCard) => installedCard.instanceId === card.instanceId,
      )
    ) {
      return { status: "unknown", reason: "invalid_set_aside_card" };
    }
    if (
      !nonNegativeSafeInteger(input.runnerMemoryUsed) ||
      !nonNegativeSafeInteger(input.runnerMemoryLimit) ||
      input.runnerMemoryUsed > input.runnerMemoryLimit
    ) {
      return { status: "unknown", reason: "invalid_runner_memory" };
    }
    if (!nonNegativeSafeInteger(card.memoryCost)) {
      return { status: "unknown", reason: "staged_breaker_memory_unknown" };
    }
    const hosted = visibleProgramHostInstallVariants(card, input.runnerRig);
    if (!hosted.complete)
      return { status: "unknown", reason: "staged_breaker_memory_unknown" };
    const installVariants = [
      ...(input.runnerMemoryUsed + card.memoryCost <= input.runnerMemoryLimit
        ? [card]
        : []),
      ...hosted.cards,
    ];
    // The usual forecast starts before the next Runner turn. An explicit
    // current action window already includes its automatic countdown.
    const startTurnRemovals = input.runnerCreditPoolHorizon === "current"
      ? 0
      : Math.min(shellCounters, automaticRemovals);
    const installCreditCost = shellCounters - startTurnRemovals;
    if (installCreditCost > input.runnerCredits) continue;
    for (const installedCard of installVariants)
      candidates.push({
        card: installedCard,
        installCreditCost,
        evidence: [
          "publicStagedBreaker:true",
          `publicStagedBreakerInstanceId:${card.instanceId}`,
          `publicStagedBreakerDefinitionId:${card.definitionId}`,
          `publicStagedBreakerShellCounters:${shellCounters}`,
          `publicStagedBreakerStartTurnRemovals:${startTurnRemovals}`,
          `publicStagedBreakerPaidCounterRemovals:${installCreditCost}`,
          `publicStagedBreakerInstallCreditCost:${installCreditCost}`,
          "publicStagedBreakerMemoryFits:true",
          ...(installedCard.hostedOn
            ? [`publicStagedBreakerHost:${installedCard.hostedOn}`]
            : []),
          "publicStagedBreakerImmediateInstall:true",
        ],
      });
  }
  return { status: "known", candidates };
}

/** Compare independent preparation routes; never add basic income twice or
 * spend restricted breaker pools on recovery and installation. */
function assessCorpScoreProtectionWithPublicHeapBreakers(
  input: CorpScoreProtectionAssessmentInput,
  paths?: CorpAccessPathLedger,
): CorpScoreProtectionAssessment {
  const { runnerPublicPreparedBreakers: candidates, ...baseInput } = input;
  const preparationWindow =
    input.runnerCreditPoolHorizon === "next_runner_turn"
      ? "next_runner_turn"
      : "runner_turn_start";
  if (
    candidates!.some(
      (candidate) => candidate.preparationWindow !== preparationWindow,
    )
  ) {
    return unknownAssessment(
      input.maximumRunnerAccessSuccessProbability,
      "unsupported_public_staged_breaker",
      ["publicHeapPreparationWindowMismatch:true"],
    );
  }
  return assessCorpScoreProtectionWithPreparedBreakers(
    baseInput,
    { source: "heap", candidates: candidates! },
    paths,
  );
}

// The best single breach and the possible follow-up require different
// evidence. A paid installation can be tied or worse on the first run,
// then cheaper on the second. Inspect every public preparation once.
function assessCorpScoreProtectionWithPreparedBreakers(
  input: CorpScoreProtectionAssessmentInput,
  preparation:
    | { source: "heap"; candidates: readonly PublicHeapBreakerPreparation[] }
    | { source: "staged"; candidates: readonly PreparedRunnerBreakerCandidate[] },
  paths?: CorpAccessPathLedger,
): CorpScoreProtectionAssessment {
  const {
    runnerPreparationCreditClicks: _income,
    runnerSetAside: _setAside,
    runnerMemoryUsed: _memoryUsed,
    runnerMemoryLimit: _memoryLimit,
    ...current
  } = input;
  void _income;
  void _setAside;
  void _memoryUsed;
  void _memoryLimit;
  // Heap recovery competes with the ordinary board, including its
  // delayed installations. Each prepared branch has already paid for
  // its own rig and cannot use the same preparation window again.
  const { candidates } = preparation;
  const heap = preparation.source === "heap";
  const base = assessCorpScoreProtection(heap ? input : current, paths);
  if (base.knowledge === "unknown") return base;
  let best = base;
  let selectedEvidence: readonly string[] = [];
  let issue: CrossRunIssue | undefined;
  function account(assessment: KnownCorpScoreProtectionAssessment, cost = 0) {
    if (!paths) return;
    const entry = paths.get(assessment);
    if (typeof entry === "string") issue = entry;
    else if ((entry || cost) && assessment.runnerAccessSuccessProbability.numerator)
      issue ??= "prepared_consumption";
  }
  account(base);
  for (const candidate of candidates) {
    const recovery = "remainingGeneralCredits" in candidate;
    const assessment = assessCorpScoreProtection({
      ...current,
      runnerRig: [...input.runnerRig, candidate.card],
      runnerCredits: recovery
        ? candidate.remainingGeneralCredits
        : input.runnerCredits - candidate.installCreditCost,
    }, paths);
    if (assessment.knowledge === "unknown") return assessment;
    account(assessment, recovery ? 0 : candidate.installCreditCost);
    if (scoreProtectionAssessmentIsMoreDangerous(assessment, best)) {
      best = assessment;
      selectedEvidence = candidate.evidence;
    }
  }
  const count = heap ? "publicHeapBreakerCandidateCount" : "publicStagedBreakerCandidateCount";
  const result = {
    ...best,
    evidence: [...best.evidence, count + ":" + candidates.length, ...selectedEvidence],
  };
  if (issue) paths?.set(result, issue);
  return result;
}

function scoreProtectionAssessmentIsMoreDangerous(
  candidate: KnownCorpScoreProtectionAssessment,
  current: KnownCorpScoreProtectionAssessment,
): boolean {
  const probabilityComparison = compareExactProbabilities(
    candidate.runnerAccessSuccessProbability,
    current.runnerAccessSuccessProbability,
  );
  if (probabilityComparison === undefined) return false;
  if (probabilityComparison !== 0) return probabilityComparison > 0;
  return (
    candidate.runnerCreditsRemainingOnBestAccessPath >
    current.runnerCreditsRemainingOnBestAccessPath
  );
}

function unknownAssessment(
  threshold: ExactProbability,
  unknownReason: UnknownCorpScoreProtectionAssessment["unknownReason"],
  evidence: readonly string[],
): UnknownCorpScoreProtectionAssessment {
  return {
    knowledge: "unknown",
    maximumRunnerAccessSuccessProbability: threshold,
    protectsScore: false,
    unknownReason,
    evidence,
  };
}
