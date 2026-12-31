import type { PaidBreakerActionReceipt } from "./action-binding";
import type {
  CardInstanceId,
  CardDefinitionId,
  RunId,
  CanonicalCapabilityId,
  SubroutineProvenance,
} from "./identifiers";
import type { CardType, CounterType, Side } from "./game-types";
import type { EventVisibilityClass } from "./event-windows";
import type { ServerId } from "./server-ids";
import type { PurgeableRunnerVirusCounterType } from "./turn-state";
import type { SubroutineType, SubroutineDefinition } from "./card-definitions";

/** Public native receipt; positions are zero-based, and no physical card IDs cross the boundary. */
export type RezzedIceRewindBinding = {
  runId: RunId;
  serverId: Exclude<ServerId, "new_remote">;
  sourceDefinitionId: CardDefinitionId;
  sourcePosition: { kind: "temporary" } | { kind: "installed"; iceIndex: number };
};
export type RezzedIceRewindChoiceReceipt = RezzedIceRewindBinding & {
  die: 1 | 2 | 3;
  choiceId: string;
  choiceStateVersion: number;
  target: { kind: "no_installed_ice" } |
    { kind: "installed"; iceIndex: number; definitionId?: CardDefinitionId };
};
export type RezzedIceRewindReceipt =
  | (RezzedIceRewindBinding & { stage: "miss"; die: 4 | 5 | 6 })
  | (RezzedIceRewindChoiceReceipt & { stage: "choice_opened" })
  | (RezzedIceRewindChoiceReceipt & {
      stage: "resolved";
      outcome: "jack_out" | "repositioned" | "continued_without_installed_ice";
    });

export type AccessStealCostModifierSnapshot = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceTitle: string;
  amount: number;
  appliesToCardType: Extract<CardType, "agenda">;
  visibility: EventVisibilityClass;
};

/** A previously active contribution, bound to the run and its former fort.
 * Target membership is evaluated at quotation time, never frozen on trash. */
export type RunTrashCostModifierSnapshot = {
  runId: RunId;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceTitle: string;
  serverId: Exclude<ServerId, "new_remote">;
  amount: number;
  appliesToCardType: Extract<CardType, "asset" | "upgrade">;
  targetScope: "installed" | "stored_and_installed";
  includeSource: boolean;
};

export type RunnerDistinctFortRunSequence = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  turnSerial: number;
  activationStateVersion: number;
  usedServerIds: Exclude<ServerId, "new_remote">[];
};

export type MultiServerSuccessSequenceState = {
  kind: "multi_server_success_sequence";
  sequence: "run_each_data_fort";
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceTitle: string;
  pendingServerIds: Exclude<ServerId, "new_remote">[];
  successfulServerIds: Exclude<ServerId, "new_remote">[];
  anyUnsuccessful: boolean;
  onAllSuccessful: "gain_runner_event_agenda_point";
  onAnyUnsuccessful: "forgo_next_action";
  advanceAfterEachRun: true;
  resolveAfterAllRuns: true;
};

export type NextApproachRezDiscount = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetIceId: CardInstanceId;
  serverId: Exclude<ServerId, "new_remote">;
  runId: RunId;
  createdAtStateVersion: number;
  amount: number;
};

export type PublicNextApproachRezDiscountChange = {
  status:
    | "prepared"
    | "no_target"
    | "consumed"
    | "approach_ended"
    | "run_ended"
    | "target_left";
  sourceDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  /** Zero-based current public position; omitted once the target has left. */
  iceIndex?: number;
  targetDefinitionId?: CardDefinitionId;
  amount: number;
  applied?: number;
};

export type IcePassageReceipt = {
  runId: RunId;
  passageNumber: number;
  /** Physical innermost slot at passage, before mandatory encounter cleanup. */
  innermostServerId?: Exclude<ServerId, "new_remote">;
  iceId: CardInstanceId;
  stateVersion: number;
  kind: "encounter" | "unrezzed" | "bypassed";
  executedSubroutineCount: number;
};

export type LastIcePassageConditionQuote = {
  stateVersion: number;
  iceInstanceId: CardInstanceId;
  runId: RunId | null;
} & (
  | { status: "unknown"; assumption: "unresolved_prior_passage" }
  | {
      status: "met" | "not_met";
      assumption: "current_encounter" | "next_encounter" | "first_ice";
      passageNumber: number | null;
    }
);

export type RunState = {
  /** Private run-start snapshot while choosing a marker or waiting for its result. */
  startDamage?: {
    windowAmount?: number;
    damageId: string;
    order: { counterType: CounterType; count: number; completed?: number }[];
  };
  /** Own fort's public retaliation is spent even if the Corp declines. */
  fortTrashDamageUsedDefinitionIds?: CardDefinitionId[];
  fortTrashSeenCardIdsByServer?: Partial<Record<Exclude<ServerId, "new_remote">, CardInstanceId[]>>;
  pendingFortTrashDamage?: {
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote">;
    creditCost: number;
    netDamage: number;
    stage: "pending" | "choosing" | "damage";
    resumeSide?: Side;
    finishSuccessful?: boolean;
  };
  /** Runs once after an already-bound event prevention has resolved completely. */
  endAfterPrevention?: { runId: RunId; sourceDefinitionId: CardDefinitionId };
  /** A private paid-action receipt, never included in the run projection. */
  paidBreakerTraceInterruption?: {
    iceId: CardInstanceId;
    originalAction: PaidBreakerActionReceipt;
    indexes: number[];
    openedAtStateVersion: number;
    playedSource?: { cardId: CardInstanceId; definitionId: CardDefinitionId };
  };
  /** Once-per-run use follows the printed operation title, not a particular copy. */
  paidBreakerTracePlayedTitles?: string[];
  /** A successful operation trace binds a retry surcharge and mandatory ICE departure. */
  paidBreakerTracePrevention?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    iceId: CardInstanceId;
    preventedIndex: number;
    retryAdditionalCreditCost: number;
    corpActionDebt: number;
  };
  /** A run already counted for the beginning-of-run credit sources. */
  corpRunStartRootSupportSourceIds?: CardInstanceId[];
  corpRunStartCounterHandled?: true;
  /** Private queue for the Corp's one-shot opening rez choices; never projected. */
  corpRunStartCounterRezWindow?: {
    options: CardInstanceId[];
    offeredSourceId?: CardInstanceId;
  };

  nextApproachRezDiscounts?: NextApproachRezDiscount[];
  lastIcePassage?: IcePassageReceipt;
  encounterPassageContext?: {
    runId: RunId;
    iceId: CardInstanceId;
    startedAtStateVersion: number;
    previousPassage: IcePassageReceipt | null;
  };
  executedSubroutineCountThisEncounter?: number;
  /** Private debts recorded only after paying for effective damage prevention. */
  damagePreventionRunEndBreakerPenalties?: Record<CardInstanceId, number>;
  bypassedCurrentIce?: true;
  /** Installed sources captured at the actual run initiation, never at approach. */
  runStartExposure?: {
    stage: "awaiting_start_effects" | "optional_exposure";
    remaining: {
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      capabilityId: number;
    }[];
    paid?: {
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      targets: CardInstanceId[];
    };
  };
  /** An approached rezzed ICE is held before encounter entry; paid installation retains its exact source. */
  preEncounterInstallWindow?: {
    iceId: CardInstanceId;
    closing?: true;
    installation?: {
      originActionId: string;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      programCardId: CardInstanceId;
      capabilityId: CanonicalCapabilityId;
      creditDiscount?: number;
    };
  };
  accessProtectionDecisions?: {
    accessId: string;
    sourceCardIds: CardInstanceId[];
  };
  corpHqBeforeAccessDecidedSourceIds?: CardInstanceId[];
  corpRootToHqDecidedSourceIds?: CardInstanceId[];
  successfulRunCorpIceStrain?: {
    /** Sources are captured at the success checkpoint, not when each choice resolves. */
    sourceIds: CardInstanceId[];
    decidedSourceIds: CardInstanceId[];
    tracePending?: true;
  };
  storedAccessLimits?: Array<{
    runId: RunId;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote" | "archives">;
    maximum: number;
  }>;
  storedCardsAccessed?: Partial<Record<"hq" | "rd", number>>;
  /** Active local sources captured at success; each obligation survives its source. */
  successfulRunTagTolls?: Array<{
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote">;
    creditCost: number;
    tags: number;
  }>;
  accessTrashContributions?: Array<{
    accessId: string;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceTitle: string;
    targetCardInstanceId: CardInstanceId;
    serverId: Exclude<ServerId, "new_remote">;
    amount: number;
  }>;
  runId: RunId;
  /** Continuous runner action ordinal that initiated this run, if any. */
  runnerActionOrdinal?: number;
  attackedServerId: Exclude<ServerId, "new_remote">;
  /** Fixed fort required by the initiating effect's successful-run benefits. */
  successfulRunEffectTargetServerId?: Exclude<ServerId, "new_remote">;
  successfulAttackedFortAccessBonus?: number;
  successfulAttackedFortInitialInstalledBonus?: number;
  successfulRunAllowedServers?: readonly Extract<
    ServerId,
    "hq" | "rd" | "archives"
  >[];
  encounterIceStrengthDelta?: number;
  encounterIceBaseStrengthZeroSubtype?: "code_gate" | "wall";
  ignoreApSubroutinesAndNetCoreDamage?: true;
  accessServerOverride?: Exclude<ServerId, "new_remote">;
  cyberPsychosisQuoteBoundary?: true;
  /** A pile-only replacement never changes run success or the installed root. */
  centralPileShunt?: {
    from: "hq" | "rd";
    to: "hq" | "rd";
    sourceDefinitionId: CardDefinitionId;
  };
  successfulRunServerOverride?: Exclude<ServerId, "new_remote">;
  freeTrashAccessZones?: Array<"rd" | "hq">;
  /** A once-per-run privilege for the stored pile of the bound central only. */
  storedAccessTrashRunGrant?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    serverId: "hq" | "rd";
    used?: true;
  };
  /** Restriction is bound to this run, even if its access destination changes. */
  accessedCardTrashProhibitedBy?: CardDefinitionId;
  nontraceDamageBreakRestriction?: {
    sourceDefinitionId: CardDefinitionId;
    sourceAbilityId: CanonicalCapabilityId;
  };
  /** A source-bound run paid with a breaker penalty; no steal/trash of accessed cards. */
  accessedIceInstallation?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    used?: true;
  };
  /** One central breach; counts are committed only when that breach opens. */
  cyberpunkBreach?: {
    serverId: "hq" | "rd";
    accessSubtype: "cop" | "tech";
    sourceDefinitionId: CardDefinitionId;
    accessBonus?: number;
    initialFreeTrashes?: number;
    freeTrashesRemaining?: number;
  };
  virusAccessTrashCounterUses?: Array<{
    counterType: Extract<PurgeableRunnerVirusCounterType, "garbage">;
    removeAtRunEnd: number;
    sourceDefinitionId: CardDefinitionId;
  }>;
  grantBonusRunOnFinish?: boolean;
  successfulRunAccessReplacement?:
    | "successful_run_counter_sabotage"
    | "optional_runner_gain_credits"
    | "corp_lose_credits"
    | "runner_spend_corp_lose_credits"
    | "private_look_top_rd"
    | "private_hq_operation_review"
    | "archives_faceup_to_rd"
    | "trash_rezzed_ice_on_fort_and_tag_runner"
    | "runner_gain_agenda_point"
    | "reveal_rd_until_agenda_store_in_hq"
    | "reduce_fort_ice_strength_for_turn";
  successfulRunFortIceStrengthReduction?: { serverId: "rd"; amount: number };
  conditionalAccessBonus?: {
    kind: "no_noisy_icebreaker_or_trace" | "runner_overloaded_before_success";
    amount: number;
    sourceDefinitionId: CardDefinitionId;
  };
  conditionalAccessBonusApplied?: boolean;
  /** A real, paid overload of an owned installed Runner source in this run. */
  runnerMaintenanceEntryThisRun?: true;
  /** Frozen at success, before post-success reactions; never inferred from markers. */
  runnerMaintenanceEntryAtSuccess?: boolean;
  corpRezCostSurcharge?: import("./corp-run-rez-surcharge").CorpRunRezSurcharge;
  /** Program-independent payout bound to one played Prep and one run. */
  crewOccurrencePayout?: {
    sourceDefinitionId: CardDefinitionId;
    creditsPerResource: number;
    eligibleResourceSubtypes: readonly ("media" | "rockerboy")[];
    gainCount: number;
  };
  traceAttemptedThisRun?: boolean;
  badPublicityRunAftermath?:
    | {
        kind: "successful_run_counted_subtypes";
        runnerTagsOnSuccess: number;
        badPublicityPerEncounteredIceSubtype: {
          subtype: "black_ice";
          amount: number;
        };
        badPublicityPerRezzedCardSubtype: {
          subtype: "black_ops";
          amount: number;
        };
        badPublicityPerLiberatedAgendaSubtype: {
          subtype: "black_ops";
          amount: number;
        };
        sourceCardId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        sourceTitle: string;
      }
    | {
        kind: "trashed_card_subtype_during_run";
        badPublicityPerTrashedCardSubtype: {
          subtype: "advertisement";
          amount: number;
        };
        sourceCardId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        sourceTitle: string;
      };
  successfulRunSourceCardId?: CardInstanceId;
  successfulRunSourceDefinitionId?: CardDefinitionId;
  successfulRunSourceTitle?: string;
  successfulRunCreditLoss?: number;
  successfulRunRunnerTagGain?: number;
  successfulRunCorpDraw?: number;
  successfulRunRunnerCreditGain?: number;
  successfulRunArchiveService?: import("./archive-service").ArchiveServiceRule;
  successfulRunBeforeAccessCreditGain?: number;
  successfulRunHardwareInstallMaxCost?: number;
  hardwareSearchStage?: "offer" | "select" | "resume";
  lockSparePartOnRun?: true;
  lockedSparePart?: { id: string; hostId: string; serverId: ServerId };
  successfulRunReturnSparePart?:
    | true
    | { kind: "salvage_public_spare_part"; credits: number };
  successfulRunRequiresCorpCredits?: boolean;
  successfulRunPrivateLookCount?: number;
  /** Private Runner permutation before breach construction; consumed once. */
  successfulRunRdTopReorderCount?: number;
  successfulRunArchivesMoveCount?: number;
  phase: "approach_ice" | "encounter_ice" | "movement" | "access";
  position:
    | {
        kind: "ice";
        serverId: Exclude<ServerId, "new_remote">;
        iceIndex: number;
      }
    | { kind: "server"; serverId: Exclude<ServerId, "new_remote"> };
  approachedIceId?: CardInstanceId;
  encounteredIceId?: CardInstanceId;
  /** Paid/actually used abilities, including pumps and unsuccessful random breaks. */
  usedIcebreakerIdsThisEncounter?: CardInstanceId[];
  /** Active printed beginning triggers, closed by the first pass/Runner action. */
  encounterStartSources?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote">;
    targetIceId: CardInstanceId;
  }>;
  encounterIceRunnerReductionProtection?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetIceId: CardInstanceId;
    runId: RunId;
    activationStateVersion: number;
    expires: "encounter_end";
  };
  /** One receipt per actual encounter; zero is a resolved value, not absence. */
  encounterInstalledCardSnapshot?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    runId: RunId;
    stateVersion: number;
    installedCount: number;
    value: number;
  };
  /** Resolved bonuses owned by this encounter, not by a still-installed source. */
  encounterIceStrengthBonuses?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetIceId: CardInstanceId;
    runId: RunId;
    activationStateVersion: number;
    amount: number;
    expires: "encounter_end";
  }>;
  /** Current-encounter aftermath; independent of source activity. Cleared on target departure. */
  encounterReserveDecay?: {
    sourceId: CardInstanceId;
    definitionId: CardDefinitionId;
    temporary: boolean;
  };
  encounterEndIceCounters?: Array<{
    runId: RunId;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetIceId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    activationStateVersion: number;
    counterType: Extract<CounterType, "strain">;
    amount: number;
  }>;
  /** Corp passed the paid encounter window for this exact next action state. */
  corpEncounterPassStateVersion?: number;
  pendingEncounterEntryIceId?: CardInstanceId;
  encounteredBlackIceCount?: number;
  rezzedBlackOpsCount?: number;
  liberatedBlackOpsAgendaCount?: number;
  trashedBlackOpsCount?: number;
  trashedAdvertisementCount?: number;
  approachIceExposeUsedSourceIdsThisRun?: CardInstanceId[];
  approachIceExposeSkippedIceIdsThisRun?: CardInstanceId[];
  approachIceExposeViewingIceId?: CardInstanceId;
  approachIceExposeViewingSourceCardId?: CardInstanceId;
  eventApproachIceExposeBeforeRez?: boolean;
  prohibitNoisyIcebreakers?: boolean;
  usedNoisyIcebreakerThisRun?: boolean;
  runnerCreditGainOnCorpRez?: number;
  damagePreventionPool?: {
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
  };
  brokenSubroutineIndexes: number[];
  resolvedSubroutineIndexes: number[];
  ignoredSubroutineIndexes?: number[];
  successful: boolean;
  accessedCardId?: CardInstanceId;
  pendingSuccessBonusCredits?: number;
  accessCount?: number;
  preAccessTopRdReorderResolved?: boolean;
  hiddenRunnerResourceAccessStartServerId?: Exclude<ServerId, "new_remote">;
  hiddenRunnerResourceAccessStartWindowClosed?: boolean;
  badPublicityCredits?: number;
  /** Fixed nominal repayments, never limited to the unspent advance. */
  runnerCreditRepaymentsAtRunEnd?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    credits: number;
    unpreventableMeatDamage: number;
  }[];
  runnerRunTemporaryCredits?: {
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
    returnUnusedAtRunEnd: true;
  };
  testSpinTemporaryInstall?: {
    cardId: CardInstanceId;
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    installCostPenalty: number;
  };
  corpRunTemporaryCredits?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
    usableFor: "corp_costs_during_this_run";
    returnUnusedAtRunEnd: true;
  };
  unpreventableCoreDamageAtRunEnd?: {
    sourceDefinitionId: CardDefinitionId;
    amount: number;
  };
  runTraceLinkBonus?: number;
  runTraceLinkBonusSourceDefinitionId?: CardDefinitionId;
  bypassFirstIceRemaining?: boolean;
  /** Exact paid bypass uses belong to this run, not to the live installation. */
  runnerRunCounterBypass?: {
    decisions: CardInstanceId[];
    budgets: Array<{
      sourceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      remaining: number;
    }>;
  };
  /** This installation alone cannot be rezzed during the current run. */
  rezLockedIceId?: CardInstanceId;
  /** One next-approach receipt per resolution, scoped to this run and target installation. */
  nextApproachBypasses?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetIceId: CardInstanceId;
    serverId: Exclude<ServerId, "new_remote">;
  }>;
  encounterTaxForFutureIce?: number;
  encounterTaxSourceDefinitionId?: CardDefinitionId;
  /** Each actually resolved surcharge remains independently in force until run end. */
  runBreakSubroutineCostModifiers?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
  }>;
  /** Each resolved subroutine is independently in force until this run ends. */
  runRipBreakCostModifiers?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
  }>;
  runUnbrokenSubroutineDamageSources?: Array<{
    sourceDefinitionId: CardDefinitionId;
    sourceCardInstanceId: CardInstanceId;
    amount: number;
  }>;
  /** Number of the already-started damage packets per subroutine in this encounter. */
  encounterUnbrokenSubroutineDamageProgress?: Record<number, number>;
  runDurationAdditionalSubroutineModifiers?: Array<{
    modifierId: string;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    subroutineKind: "end_the_run";
    append: "after_existing";
  }>;
  turbeauAccessTraceConsumedByServer?: Partial<
    Record<Exclude<ServerId, "new_remote">, CardInstanceId[]>
  >;
  activeIceProgramTrashSourceIceId?: CardInstanceId;
  activeIceProgramTrashPendingPassedIceId?: CardInstanceId;
  passRezzedIceProgramTrashModifiers?: Array<{
    modifierId: string;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
  }>;
  passRezzedIceProgramTrashPending?: {
    passedIceId: CardInstanceId;
    remainingModifierIds: string[];
  };
  jackOutAdditionalCostForRun?: number;
  fortTrashProtectionAfterSourceTrash?: {
    serverId: Exclude<ServerId, "new_remote">;
    sourceId: CardInstanceId;
  }[];
  encounterRdExchangeQuoteBoundary?: true;
  strengthBoundPassQuoteBoundary?: true;
  encounterIceProfileCopy?: {
    sourceIceId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    subtypes: readonly string[];
    subroutines: readonly SubroutineDefinition[];
  };
  lastIceLoopSurchargeSourceIds?: CardInstanceId[];
  lastIceLoopQuoteBoundary?: true;
  jackOutRipMultiplierForRun?: number;
  /** Only cards with the first-encounter rewind use this per-run record. */
  firstOutermostRewindEncounteredIds?: CardInstanceId[];
  firstOutermostRewindCurrentSourceId?: CardInstanceId;
  firstOutermostRewindChoice?: {
    sourceIceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    subroutineIndex: number;
    targetIceId: CardInstanceId;
    targetIceIndex: number;
  };
  vacuumLinkRewindChoice?: {
    sourceIceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    rezzedIceBack: number;
    targetIceId?: CardInstanceId;
    targetIceIndex?: number;
  };
  encounterTemporaryTraceCredits?: {
    sourceIceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
    usableFor: "this_ice_printed_trace_subroutines";
  };
  encounterTemporaryIceStrengthModifiers?: Array<{
    sourceIceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    expires: "encounter_end";
  }>;
  encounterAdditionalSubroutines?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceTitle: string;
    targetIceId?: CardInstanceId;
    originalSubroutineProvenance?: SubroutineProvenance;
    subroutineKind: SubroutineType;
    position?: "before_existing" | "after_all_other";
    programTarget?: "faceup_runner_controlled_programs";
    amount?: number;
    copiedSubroutine?: SubroutineDefinition;
  }>;
  /** True only after actually passing existing ICE during this run. */
  hasPassedIce?: true;
  /** Snapshot at the first successful-run event, before any success reactions. */
  successfulRunTagCreditSources?: Array<{
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    tagAmount: number;
    creditAmount: number;
  }>;
  successfulRunCounterTriggersApplied?: true;
  successfulRunCounterPreventionPending?: true;
  lastPassedIceId?: CardInstanceId;
  fortPassWindowUsedSourceIdsThisRun?: CardInstanceId[];
  postPassPayOrEndRun?: {
    sourceCardInstanceIds: CardInstanceId[];
    sourceDefinitionIds: CardDefinitionId[];
    passedIceId: CardInstanceId;
    serverId: Exclude<ServerId, "new_remote">;
    amount: number;
  };
  postPassCancellableFutureIceStrength?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    passedIceId: CardInstanceId;
    serverId: Exclude<ServerId, "new_remote">;
    amount: number;
    paymentAmount: number;
  };
  corpPostPassIceReturnToHq?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    passedIceId: CardInstanceId;
    serverId: Exclude<ServerId, "new_remote">;
    mode: "required_pay_or_return" | "optional_return_gain";
    paymentAmount?: number;
    gainCredits?: number;
  };
  runStartRandomStrengthSourceCardId?: CardInstanceId;
  runStartRandomStrength?: number;
  runStartRandomStrengthByBreaker?: Partial<Record<CardInstanceId, number>>;
  futureEncounterIceStrengthBonus?: number;
  nextEncounterNoBreakSubroutines?: boolean;
  nextEncounterJackOutLock?: boolean;
  noBreakSubroutinesActive?: boolean;
  jackOutLockedUntilEncounterEnds?: boolean;
  jackOutLockedForRun?: boolean;
  nextEncounterFatalDamage?: number;
  nextEncounterFatalDamageSourceDefinitionId?: CardDefinitionId;
  fatalDamageActiveForEncounter?: boolean;
  fatalDamageAmountForEncounter?: number;
  fatalDamageSourceDefinitionId?: CardDefinitionId;
  fullyBrokenIceIds?: CardInstanceId[];
  fullyBrokenPassedIcePendingId?: CardInstanceId;
  fullyBrokenByOneBreakerPending?: {
    iceId: CardInstanceId;
    breakerId: CardInstanceId;
  };
  /** Successful counter activations, independently limited per installed source and run. */
  fullyBrokenPassCounterUsedSourceIdsThisRun?: CardInstanceId[];
  fullyBrokenPassedIceTrashPendingId?: CardInstanceId;
  forceJackOutAfterEncounterSourceId?: CardInstanceId;
  runEndCounterAwardBreakerIds?: CardInstanceId[];
  /** Earned by completed breaks in this run; canceled when the source leaves play. */
  pendingBreakerHostedCredits?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
  }[];
  runOnceBreakTagAndStealthLossUsedBreakerIds?: CardInstanceId[];
  runEndTrashUsedBreakerIdsThisRun?: CardInstanceId[];
  bartmossUsedBreakerIdsThisEncounter?: CardInstanceId[];
  blinkUsedSubroutinesByBreakerThisEncounter?: Partial<
    Record<CardInstanceId, number[]>
  >;
  /** Generic state for breaker effects that persists only for this run. */
  breakerState?: {
    strengthModifiersByBreakerInstanceId: Partial<
      Record<
        CardInstanceId,
        Array<{
          amount: number;
          duration: "current_encounter" | "current_run";
          source: string;
        }>
      >
    >;
    brokenSubroutineCountByBreakerInstanceId: Partial<
      Record<CardInstanceId, number>
    >;
    brokenSubroutineBreakerByIndex?: Partial<Record<number, CardInstanceId>>;
    pendingFreeBreaks: Array<{
      sourceBreakerInstanceId: CardInstanceId;
      sourceAbilityId: CanonicalCapabilityId;
      iceSubtype: "sentry";
      remainingUses: number;
      mustBeNextEncounteredIce: true;
      targetIceId?: CardInstanceId;
    }>;
  };
  remainderStrengthBonusByBreaker?: Partial<Record<CardInstanceId, number>>;
  runStrengthBoostUsedSourceIds?: CardInstanceId[];
  runDurationEffects?: Array<{
    kind: "delayed_agenda_access_replacement";
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote">;
    replacementWindow: "agenda_access";
    delayUntil: "runner_next_turn_start";
  }>;
  traceSuccessBySubroutineIndex?: Partial<Record<number, boolean>>;
  accessStealCostModifierSnapshotsByServer?: Partial<
    Record<Exclude<ServerId, "new_remote">, AccessStealCostModifierSnapshot[]>
  >;
  trashCostModifierSnapshots?: RunTrashCostModifierSnapshot[];
  hqIceSwapUsedSourceIdsThisRun?: CardInstanceId[];
  iceRepositionUsedSourceIdsThisRun?: CardInstanceId[];
  /** Present only before the first encounter/pass of the current run. */
  startOfRunIceRepositionOpen?: true;
  /** Only until the opening server window closes or the Runner approaches ICE. */
  unprotectedDeclarationServerId?: Exclude<ServerId, "new_remote">;
  scoredRunStartToll?: {
    stage: "pending" | "settled";
    paidSourceIds: CardInstanceId[];
  };
  discountedRezUsedSourceIdsThisRun?: CardInstanceId[];
  temporaryDiscountedRezzedIceIds?: CardInstanceId[];
  successfulRunInterventionUsedSourceIds?: CardInstanceId[];
  successfulRunInterventionWindowClosed?: boolean;
  successfulRunInterventionDeclinedSourceIds?: CardInstanceId[];
  secretSpendGuessRunAutoPassIceId?: CardInstanceId;
  delayedSuccessfulRun?: {
    originalServerId: Exclude<ServerId, "new_remote">;
    interventionSourceId: CardInstanceId;
    pendingMode:
      | "temporary_hq_ice_encounter"
      | "installed_ice_immediate_approach";
    temporaryIceId?: CardInstanceId;
    installedIceId?: CardInstanceId;
  };
  breach?: BreachState;
  successfulRunAbilityUsedSourceIds?: CardInstanceId[];
  /** A successful-run effect draws cards; access waits for its decisions. */
  accessAwaitsRunnerDraw?: true;
  /** Captured open-reserve reactions; each copy resolves at most once per success. */
  programReservePendingSourceIds?: CardInstanceId[];
  fortPassWindowPassedKeys?: string[];
  rootRezWindowPendingPassKeys?: string[];
  rootRezWindowPassedKeys?: string[];
  rezInterruptPendingRezCardId?: CardInstanceId;
  rezInterruptPendingRezTimingPoint?: string;
  rezInterruptPendingRezActiveSide?: Side;
  runActionSpendingCap?: {
    sourceCardInstanceId: CardInstanceId;
    limit: number;
    spent: number;
  };
  runCreditSpendCap?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    announcedSpendCap: number;
    spentDuringRun: number;
  };
  nextAgendaAccessAgendaPointBonus?: {
    sourceEffectInstanceIds: string[];
    sourceDefinitionIds: CardDefinitionId[];
    sourceTitles: string[];
    amount: number;
    cardId?: CardInstanceId;
  };
  activeSequence?: MultiServerSuccessSequenceState;
  /** Original fort attempted by the active sequence, retained only after a redirect. */
  activeSequenceRedirectedFromServerId?: Exclude<ServerId, "new_remote">;
  /** Paid contributions survive source shutdown/loss; fort auras follow the current members. */
  runIceStrengthBonuses?: Array<
    {
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      runId: RunId;
      amount: number;
      activationStateVersion: number;
    } & (
      | { targetIceId: CardInstanceId; targetFortId?: never }
      | { targetIceId?: never; targetFortId: Exclude<ServerId, "new_remote"> }
    )
  >;
  runStartIceStrengthWindow?: {
    serverId: Exclude<ServerId, "new_remote">;
    sources: Array<{
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      capabilityKey: string;
    }>;
  };
  /** Unresolved optional triggers captured at this run's actual beginning. */
  runStartIceMoveWindow?: {
    serverId: Exclude<ServerId, "new_remote">;
    sources: Array<{
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      capabilityKey: string;
    }>;
  };
  runStartInterventions?: Array<{
    kind: "start_run_redirect_to_source_fort";
    originalServerId: Exclude<ServerId, "new_remote">;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetServerId: Exclude<ServerId, "new_remote">;
    costCredits: number;
  }>;
};

export type AccessQueueEntry = {
  entryId: string;
  cardInstanceId: CardInstanceId;
  serverId: Exclude<ServerId, "new_remote">;
  zone: "rd" | "hq" | "archives" | "remote_root";
  status:
    | "pending"
    | "accessed"
    | "stolen"
    | "trashed"
    | "declined"
    | "skipped";
  hiddenInfo: boolean;
};

export type BreachState = {
  breachId: string;
  serverId: Exclude<ServerId, "new_remote">;
  pileServerId?: "hq" | "rd";
  accessMode: "single" | "multi";
  queue: AccessQueueEntry[];
  currentIndex: number;
  completed: boolean;
  accessedSummaries: Array<{
    entryId: string;
    status: AccessQueueEntry["status"];
    cardDefinitionId?: CardDefinitionId;
  }>;
};

/** Native review origin. The exact actual breach fort and optional redirected
 * pile are part of the authority, not inferred from its effective HQ label. */
export type HqBreachExposureOrigin = Pick<BreachState,"breachId"|"serverId"|"pileServerId"> & {runId: RunId};
export function matchesHqBreachExposureOrigin(origin: HqBreachExposureOrigin | undefined, run: RunState | undefined): boolean {
  const breach=run?.breach;
  return !!origin && !!run && !!breach &&
    Object.keys(origin).length === (breach.pileServerId === undefined ? 3 : 4) &&
    origin.runId === run.runId && origin.breachId === breach.breachId &&
    origin.serverId === breach.serverId && origin.pileServerId === breach.pileServerId;
}

/** Public access positions by origin, without queue entries or hidden card types. */
export type AccessProgress = {
  serverCardOrigin: "rd" | "hq" | "archives" | "remote_root";
  currentAccessGroup: "server_cards" | "installed_upgrades";
  serverCardsAccessed: number;
  serverCardsTotal: number;
  installedUpgradesAccessed: number;
  installedUpgradesTotal: number;
};
