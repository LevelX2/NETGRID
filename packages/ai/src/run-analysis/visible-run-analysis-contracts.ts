import type {
  VisibleCard,
  TraceRulesProfile,
  TraceSuccessEffect,
  VisibleEffectiveIceRunQuote,
  VisibleEffectiveSubroutine,
  VisibleRunnerTraceSupportQuote,
} from "@netgrid/shared";

export type IceCardLike = {
  /** A fragment of an ongoing encounter can only finish its prior source's full break. */
  fullBreakRestrictedToSource?: string | null;
  instanceId?: string;
  definitionId?: number;
  rezzed?: boolean;
  known: boolean;
  subtypes?: string[];
  strength?: number;
  effectiveRunQuote?: VisibleEffectiveIceRunQuote;
  effectiveRunQuoteUnavailable?: VisibleCard["effectiveRunQuoteUnavailable"];
  /** Internal marker set only after a complete Engine post-rez quote is bound. */
  authoritativePostRezRunProjection?: true;
};

export type RootCardLike = {
  definitionId?: number;
  rezzed?: boolean;
  known: boolean;
};

export type RunPathProjectionEffect = NonNullable<
  VisibleEffectiveSubroutine["unbrokenRunEffect"]
> & {
  /** Derived from the Engine subroutine kind; consumed by the next actual encounter. */
  expiresAfterNextEncounter?: true;
};

export type RunPathProjection = {
  effect: RunPathProjectionEffect;
  sourceSubroutine: VisibleEffectiveSubroutine;
};

export type VisibleDeflectorContext = {
  /** The observed public rig behind a native quote, if pricing a subset of it. */
  conditionalStrengthBindingRig?: readonly VisibleCard[];
  /** Only whole future encounters, never a partial current payment. */
  futureStrengthFrame?: {
    stateVersion: number;
    runId: number | null;
    currentIceId?: string;
  };
  /** A complete one-ICE basic route, never an encounter fragment. */
  singleStopFromRig?: boolean;
  /** Quote the success branch of random attempts; risk admission remains at the Run owner. */
  allowRandomBreakAttempts?: boolean;
  /** Engine-certified resolved tax; entry to the current encounter was already paid. */
  encounterEntryTax?: { amount: number; paidIceInstanceId?: string };
  /** ICE omitted from encounter costs that the route still passes (bypass). */
  additionalPassedIceCount?: number;
  visibleRemoteServerCount?: number;
  visibleCorpCredits?: number;
  targetServerId?: string;
  /** Ordinary run-start policy: finance positive Core protection required by the run window. */
  requireCoreDamageProtection?: boolean;
  /** The caller checks the exact conditional damage against its remaining hand. */
  quoteNextEncounterDamageForHandBudget?: true;
  /** Remaining free Net/Core damage prevention for this turn. */
  netOrCoreDamagePreventionRemaining?: number;
  /** Remaining run-scoped prevention that applies to all damage types. */
  runDamagePreventionRemaining?: number;
  /** Actions available before the proposed run begins. */
  availableRunnerClicks?: number;
  /** Structured run restriction; noisy breakers cannot be used. */
  prohibitNoisyIcebreakers?: boolean;
  /** Public resolved break restrictions, bound to their actual encounter ICE. */
  prohibitBreakingIceInstanceIds?: readonly string[];
  /** Runner-private Engine quote for trace base-link and credit support. */
  runnerTraceSupportQuote?: VisibleRunnerTraceSupportQuote;
  /** Same-turn liquidity bound for Trace inside a hypothetical path price. */
  runnerTraceCreditLimit?: number;
  /** Active trace rules profile used by run-path trace projections. */
  traceRulesProfile?: TraceRulesProfile;
  /** Fail closed when the bound quote includes a visible Trace and lacks its rules profile. */
  onMissingTraceRulesProfile?: () => never;
  /** Structured server restriction for trace-credit sources with Stealth. */
  excludeStealthTraceCredits?: boolean;
  /** Explicit current or projected run-duration Link bonus. */
  runTraceLinkBonus?: number;
};

export type HardUnbrokenRunEffectKind =
  | "damage_or_program_trash"
  | "run_lock_or_action_tax"
  | "jack_out_lock";

export type BreakAssessment = {
  wear?: { amount: number; broken: number };
  cost: number;
  /** Paid once for the selected break; the installed source stays in the rig. */
  sourceEntersMaintenance?: true;
  sourceReturnsToGrip?: true;
  breakerInstanceId: string;
  breakerDefinitionId: number;
  breakerSubtypes: string[];
  endingStrength: number;
  carriesStrengthAcrossIce: boolean;
  /** Only new run/turn-duration strength; excludes encounter-only pumps. */
  strengthGainAfterEncounter: number;
  /** The selected actual break binds this source to trash at run end. */
  runEndTrashSourceIfUsed?: true;
  runStrengthGain?: number;
  postBreakStealthLosses?: Array<{
    amount: number;
    fullDrain?: true;
    occurrences: number;
    trigger: "per_subroutine" | "per_ability_use";
    sourceMode: "single_stealth_card" | "any_stealth_cards";
    optionalIfUnavailable: boolean;
  }>;
  futureClicksLost?: number;
  conditionalAccessReason?:
    | "visible_random_breaker_strength"
    | "probabilistic_breaker_route";
  conditionalRiskReason?: "visible_breaker_may_trash_after_pass";
  /** A run-scoped free-break grant was consumed for this assessment. */
  consumedPendingFreeBreak?: boolean;
  /** Exact breaker that granted the consumed run-scoped free break. */
  consumedPendingFreeBreakSourceBreakerInstanceId?: string;
  /** Structured state changes caused by the successful break. */
  stateChangesAfterUse?: Array<
    | { kind: "add_run_strength"; amount: number }
    | { kind: "increment_broken_subroutine_count"; amount: number }
    | {
        kind: "set_pending_free_break";
        iceSubtype: "sentry";
        remainingUses: 1;
        mustBeNextEncounteredIce: true;
      }
  >;
};

export type VisibleRunBreakerState = {
  strengthByBreakerInstanceId: Map<string, number>;
  pendingFreeBreaks: Array<{
    sourceBreakerInstanceId: string;
    iceSubtype: "sentry";
    remainingUses: number;
    mustBeNextEncounteredIce: true;
  }>;
};

export type RunnerRunPathCreditBudget = {
  /** Total run-spendable credits; general uses consume the explicit subset below. */
  credits: number;
  /** Encounter ledgers must be projected explicitly: their credits field is general money only. */
  runOnlyCredits?: never;
  /** General-credit subset of credits; run-only money cannot pay traces. Omission denotes a single general-credit pool. */
  traceEligibleCredits?: number;
  /** Conditional one-shot sources, usable only at a positive payment window. */
  paymentSupportSources?: readonly {
    cardInstanceId: string;
    sourceAbilityId: number;
    creditCost: number;
    gainCredits: number;
  }[];
  paymentSupportLiquidCredits?: number;
  paymentSupportCreditsGained?: number;
  icebreakerCredits?: number;
  nonNoisyIcebreakerCredits?: number;
  /** Non-stealth portion of the non-noisy breaker-credit pool. */
  nonStealthNonNoisyIcebreakerCredits?: number;
  killerCredits?: number;
  stealthNonNoisyIcebreakerCredits?: number;
  stealthCreditsBySourceId?: Readonly<Record<string, number>>;
  /** Unspecified sources retain the non-noisy recurring pool contract; instance-bound sources carry their exact limits. */
  stealthCreditSourceConstraints?: Readonly<
    Record<
      string,
      {
        breakerInstanceIds?: readonly string[];
        uses: readonly (
          | "using_icebreaker_during_run"
          | "using_icebreaker_during_run_non_noisy"
          | "using_killer_during_run"
        )[];
        renewable: boolean;
        expiresAtRunEnd?: true;
      }
    >
  >;
  hostedIcebreakerCreditsByBreakerInstanceId?: Readonly<Record<string, number>>;
};

export type RunnerRunPathCreditBudgetInput = number | RunnerRunPathCreditBudget;

export type MutableRunnerRunPathCreditBudget = Omit<
  Required<RunnerRunPathCreditBudget>,
  | "runOnlyCredits"
  | "stealthCreditSourceConstraints"
  | "hostedIcebreakerCreditsByBreakerInstanceId"
  | "paymentSupportSources"
  | "paymentSupportLiquidCredits"
  | "paymentSupportCreditsGained"
> & {
  stealthCreditSourceConstraints?: NonNullable<
    RunnerRunPathCreditBudget["stealthCreditSourceConstraints"]
  >;
  paymentSupportSources?: NonNullable<
    RunnerRunPathCreditBudget["paymentSupportSources"]
  >;
  paymentSupportLiquidCredits?: number;
  paymentSupportCreditsGained?: number;
  hostedIcebreakerCreditsByBreakerInstanceId: Record<string, number>;
  stealthCreditsBySourceId: Record<string, number>;
};

export type CreditPaymentProjection = {
  affordable: boolean;
  cost: number;
  cashSpent: number;
  creditsAfterPath: number;
  futureClicksLost?: number;
};

export type BreakSubroutineAbilityLike = {
  cost: { credits?: number };
  count?: number;
  iceSubtype?: string;
  postBreakStealthLoss?: number;
  subroutineBreakTags?: readonly string[];
};

export type PumpStrengthAbilityLike = {
  cost: { credits?: number };
  amount?: number;
};

export type VisibleTraceSupportSideEffect = "ends_run_after_encounter";

export type VisibleIceRunHazardKind =
  | "trace_tag"
  | "trace_tag_counter"
  | "trace_counter"
  | "trace_damage"
  | "trace_trash"
  | "trace_run_lock";

export type VisibleIceRunHazardSeverity = "low" | "medium" | "high";

export type VisibleIceRunHazard = {
  kind: VisibleIceRunHazardKind;
  severity: VisibleIceRunHazardSeverity;
  effectType: TraceSuccessEffect["type"];
  effectTiming: "before_access";
  preventsAccess: boolean;
  canCauseFlatlineBeforeAccess: boolean;
  iceIndex: number;
  sourceDefinitionId?: number;
  sourceTitle?: string;
  subroutineId: string;
  traceBaseStrength?: number;
  runnerTraceCapacity: number;
  baseTraceCovered?: boolean;
  visibleCorpBidCapacity?: number;
  visibleCorpMaxTraceCovered?: boolean;
  traceAvoidanceCost?: number;
  visibleCorpMaxTraceAvoidanceCost?: number;
  /** General cash missing before payment, excluding later avoid-trace rewards. */
  visibleCorpMaxTraceFundingGap?: number;
  traceSuccessCancelAvoidanceCost?: number;
  traceBidCost?: number;
  baseLinkValue?: number;
  baseLinkActivationCost?: number;
  baseLinkSourceDefinitionId?: number;
  baseLinkSourceTitle?: string;
  baseLinkSideEffect?: VisibleTraceSupportSideEffect;
  breakAvoidanceCost?: number;
  minimumAvoidanceCost?: number;
  unavoidable: boolean;
  expectedTags?: number;
  expectedCounters?: number;
  expectedDamage?: number;
  damagePreventionApplied?: number;
  freeDamagePreventionApplied?: number;
  runDamagePreventionApplied?: number;
  actionTax?: number;
  penalty: number;
  evidence: string[];
};

export type VisibleIceRunHazardProjection = {
  hazard: VisibleIceRunHazard;
  /** Conservative cash debit if this trace can still succeed; tag prevention
   * does not cancel the independent loss. Never a guaranteed-payoff claim. */
  conditionalCreditLoss?: number;
  /** Exclusive ordinary-mode cash loss when the trace can be avoided without
   * spending any source. Never added to a trace-mode loss. */
  ordinaryModeCreditLoss?: number;
  /** Exact restricted trace credits consumed while avoiding this hazard. */
  traceCreditPoolSpent?: number;
  /** Trace sources tapped or trashed while avoiding this hazard. */
  traceSupportSourceIdsConsumed?: string[];
  avoidancePayment?:
    | { kind: "general"; cost: number }
    | { kind: "breaker"; assessment: BreakAssessment }
    | { kind: "tag_prevention"; cost: number; trashedSourceIds: string[] };
};

export type DeferredNextEncounterDamage = {
  iceInstanceId: string;
  subroutineId: string;
  sourceDefinitionId: number;
  amount: number;
};

export type KnownRezzedIcePathAssessment = {
  blocked: boolean;
  /** Sources paid into maintenance by this projected path; still installed. */
  maintenanceSourceIds?: string[];
  /** Removed at the sole break, before any access payoff. */
  consumedBreakerId?: string;
  /** Run-end trash obligations of the selected path; sources remain usable inside it. */
  runEndTrashSourceIds?: string[];
  /** ICE fully broken by the selected, already paid visible path. */
  fullyBrokenIceInstanceIds?: string[];
  /** Exact breaks already paid by this path; never charge their damage again. */
  paidSubroutineBreaks?: Array<{ iceInstanceId: string; subroutineId: string }>;
  visibleBreakCost?: number;
  successfulRunTollCredits?: number;
  futureClicksLost?: number;
  visibleIceRunHazards?: VisibleIceRunHazard[];
  /** Hazards already quoted at outer ICE before a later unpayable stop. */
  visibleIceRunHazardsBeforeBlock?: VisibleIceRunHazard[];
  visibleIceHazardPenalty?: number;
  visibleIceHazardAvoidanceCost?: number;
  creditsAfterAvoidingVisibleIceHazards?: number;
  expectedTagsFromVisibleIce?: number;
  unavoidableVisibleIceHazardCount?: number;
  visibleTraceTagHazardUnavoidable?: boolean;
  canReachAccess: boolean;
  knownPathBlockedByUnbreakableIce: boolean;
  knownPathBlockedByMissingCoverage: boolean;
  knownPathBlockedByEtr: boolean;
  knownPathBlockedByHardUnbrokenEffect?: boolean;
  /** All known encounters were checked; only unbroken damage blocks this quote. */
  knownPathBlockedOnlyByDamage?: true;
  /** The unbroken source can deal Net damage at a later actual encounter. */
  deferredNextEncounterDamage?: DeferredNextEncounterDamage[];
  /** Already priced alternatives retained for the run owner's complete hand/reserve assessment. */
  damageBudgetAlternatives?: Array<
    Omit<KnownRezzedIcePathAssessment, "damageBudgetAlternatives">
  >;
  knownPathBlockedByUnavoidableTraceRunLock?: boolean;
  preventsFutureBreaking?: boolean;
  hardUnbrokenRunEffects?: HardUnbrokenRunEffectKind[];
  creditsAfterPath: number;
  /**
   * Full state-bound credit-ledger snapshot after the selected visible path.
   * Consumers must use this instead of reconstructing restricted spending
   * from the general-credit total.
   */
  creditBudgetAfterPath?: RunnerRunPathCreditBudget;
  /** Strength bought by this quoted path that survives its encounter boundary. */
  carriedBreakerStrengthAfterPath?: Record<string, number>;
  sourceStrainAfterPath?: Record<string, number>;
  canBreakNextIceButNotFullPath: boolean;
  unpayableIceIndex?: number;
  unbreakableIceIndex?: number;
  unbreakableIceTitle?: string;
  hardUnbrokenEffectIceIndex?: number;
  hardUnbrokenEffectIceTitle?: string;
  missingCoverage?: Array<
    "wall" | "code_gate" | "sentry" | "ap" | "trace" | "unknown_special"
  >;
  hasBypassOrSpecialAccessPlan: boolean;
  reachableAccessReason?: string;
  conditionalAccessReasons?: string[];
  conditionalRiskReasons?: string[];
  /** Exact Runner-main setup actions selected before the run. */
  preRunPreparation?: {
    credits: number;
    clicks: number;
    subtypeChanges?: Array<{
      sourceCardInstanceId: string;
      sourceDefinitionId: number;
      selectedSubtype: string;
    }>;
  };
  /**
   * Explicit continuations for a breaker whose post-encounter effect can
   * remove it from the rig.  The selected path remains the most favourable
   * legal continuation, while callers can inspect the failure branch.
   */
  postEncounterBreakerBranches?: Array<{
    outcome: "breaker_retained" | "breaker_trashed";
    blocked: boolean;
    canReachAccess: boolean;
  }>;
  noAccessReason?:
    | "known_path_unpayable"
    | "known_path_unbreakable"
    | "missing_breaker_coverage"
    | "known_etr_without_breaker"
    | "harmful_unbroken_run_effect";
  creditsSpentBeforeUnpayableIce: number;
  unpayableReason?:
    | "ice_unbreakable"
    | "ice_unaffordable"
    | "later_ice_unaffordable_after_prior_ice_cost";
  assessedKnownIceCount: number;
};
