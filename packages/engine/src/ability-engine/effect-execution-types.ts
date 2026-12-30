import type { DistributeAdvancementCountersEffectImplementation } from "./definition-types";
import type {
  CardToGripSearchFilter,
  CardDefinitionId,
  CardInstanceId,
  CounterType,
  DamageType,
  PurgeableRunnerVirusCounterType,
  MultiServerSuccessSequenceState,
  ResolvedGameEffect,
  RunnerTagAvoidanceSource,
  ServerId,
  Side,
} from "@netgrid/shared";
import type {
  CardBadPublicityRunAftermathImplementation,
  CardTraceSuccessEffectImplementation,
  TraceEffectImplementation,
} from "./definition-types";
import type { EncounterIceStrengthBinding } from "./encounter-ice-strength";

export type CardEffectExecutionContext = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId?: CardDefinitionId;
  sourceTitle?: string;
  sourceCapabilityKey?: string;
  /** Captured before a trash-source cost moves the source out of its fort. */
  sourceServerId?: Exclude<ServerId, "new_remote">;
  /** Fully validated before costs; retained if the source trashes itself. */
  encounterIceStrengthBinding?: EncounterIceStrengthBinding;
  /** Captured before costs can move or clear counters from the source. */
  sourceAdvancementCountersBeforeCosts?: number;
  targetCardId?: CardInstanceId;
  /** Complete counter-removal selection, validated before the single payment. */
  iceCounterRemovalTargets?: CardInstanceId[];
  xValue?: number;
  /** Activation fee already paid, separate from the deposit's xValue. */
  depositActivationFee?: number;
  /** Bound payout quantity; independent of variable payment costs. */
  selectedHostedCreditAmount?: number;
  targetRezCost?: number;
  controller: Side;
  installCorpRootFromFaceupArchives?: () => CardEffectHiddenInfoResult;
  reason?: string;
  effectIndexOffset?: number;
  creditGainOrdinalOffset?: number;
  gainCredits?: (
    side: Side,
    amount: number,
    gainOrdinal: number,
    kind: "standard" | "temporary_grant",
  ) => CardEffectCreditGainResult;
  grantSourceBoundActions?: (side: Side, amount: number) => number;
  forgoRunnerActions?: (amount: number) => ResolvedGameEffect[];
  addRunnerTagsWithPrevention?: (amount: number) => boolean;
  suspendForBadPublicity?: () => void;
  isEffectSuspended?: () => boolean;
  drawCards?: (
    side: Side,
    amount: number,
    deckEnd?: "bottom",
  ) => CardEffectDrawCardsResult;
  discardFromGrip?: (amount: number) => CardEffectHiddenInfoResult;
  startMatchedHandDiscard?: (maximum: number) => void;
  startNegotiatedExchange?: (
    effect: import("./definition-types").NegotiatedExchangeEffectImplementation,
  ) => void;
  damageRunner?: (
    damageType: Extract<DamageType, "meat" | "net" | "core">,
    amount: number,
  ) => CardEffectDamageResult;
  unpreventableDamageRunner?: (
    damageType: Extract<DamageType, "meat" | "net" | "core">,
    amount: number,
  ) => CardEffectDamageResult;
  addHostedCredits?: (
    sourceCardId: CardInstanceId,
    amount: number,
  ) => CardEffectHostedCreditsResult;
  addCountersToSource?: (
    sourceCardId: CardInstanceId,
    counterType: Extract<
      CounterType,
      | "ablative"
      | "trauma"
      | "boon"
      | "puzzle"
      | "acid"
      | "leech"
      | "quality"
      | "emergency_power"
    >,
    amount: number,
  ) => CardEffectCounterResult;
  addCorpPurgeableRunnerVirusCounter?: (
    counterType: Extract<PurgeableRunnerVirusCounterType, "pipe">,
    amount: 1,
  ) => CardEffectCounterResult;
  removeRunnerTags?: (
    mode: "amount" | "up_to_amount" | "all",
    amount?: number,
  ) => CardEffectRemoveTagsResult;
  avoidNextTag?: (amount: 1, source: RunnerTagAvoidanceSource) => CardEffectAvoidTagResult;
  returnSourceToGripIfPaid?: (
    sourceCardId: CardInstanceId,
    amount: number,
  ) => CardEffectReturnSourceResult;
  takeHostedCredits?: (
    sourceCardId: CardInstanceId,
    recipient: Side,
    amount: number | "all",
  ) => CardEffectHostedCreditsResult;
  trashSourceWhenEmpty?: (
    sourceCardId: CardInstanceId,
  ) => CardEffectTrashSourceResult;
  trashSource?: (sourceCardId: CardInstanceId) => CardEffectTrashSourceResult;
  startTrace?: (
    sourceCardId: CardInstanceId,
    traceLimit: number,
    successEffects: readonly CardTraceSuccessEffectImplementation[],
    initiation?: Pick<TraceEffectImplementation, "condition" | "optional">,
  ) => CardEffectTraceResult;
  startRun?: (
    serverId: Exclude<ServerId, "new_remote">,
    options: CardEffectMakeRunOptions,
  ) => CardEffectMakeRunResult;
  endRun?: (successful: boolean) => CardEffectHiddenInfoResult;
  addCounterToAllInstalledRunnerIcebreakers?: (
    counterType: CounterType,
    amount: number,
  ) => CardEffectCounterResult;
  shuffleSourceIntoCorpRd?: (
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  trashCorpInstalledCardsInSourceServer?: (
    sourceCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  trashCorpInstalledCardToArchives?: (
    targetCardId: CardInstanceId,
  ) => CardEffectHiddenInfoResult;
  gainRunnerEventAgendaPoint?: (amount: 1) => CardEffectHiddenInfoResult;
  scoreSourceAsAgenda?: () => CardEffectHiddenInfoResult;
  runnerLiberatedAgendaSubtypeThisTurn?: (
    subtype: "research" | "gray_ops" | "black_ops",
  ) => boolean;
  corpRandomDiscardFromHq?: (count: number) => CardEffectHiddenInfoResult;
  startCorpDiscardHqWithRetainPayment?: (
    retainCostPerCard: number,
  ) => CardEffectHiddenInfoResult;
  startDerezRezzedBlackIceChoice?: () => CardEffectHiddenInfoResult;
  startRunnerHardwareInstallBundle?: (
    limit: number,
    singleInstallDiscount: number,
  ) => void;
  startRunnerProgramInstallActionBundle?: (
    actionCount: 3 | 5,
    temporaryCredit: 0 | 1,
  ) => CardEffectHiddenInfoResult;
  chosenRunIceStrengthSubtype?: () => "code_gate" | "wall" | undefined;
  chosenRunServerId?: () => Exclude<ServerId, "new_remote">;
  shuffleRunnerPile?: (pile: "stack" | "heap") => CardEffectHiddenInfoResult;
  startPrivateLook?: (
    zone: Extract<ServerId, "rd" | "hq"> | "runner_stack",
    count: number | "all",
    insteadOfAccess?: true,
  ) => CardEffectPrivateLookResult;
  startRunnerTemporaryConnectionChoice?: () => CardEffectHiddenInfoResult;
  startRunnerUninstallForStackInstall?: () => CardEffectHiddenInfoResult;
  startBadPublicityTrade?: (
    mode: "corp_agenda_points" | "runner_gain_credits",
  ) => CardEffectHiddenInfoResult;
  exposeConcealedRunnerResource?: () => CardEffectHiddenInfoResult;
  exposeInstalledCard?: (
    scope: "inside_data_fort" | "any_installed",
  ) => CardEffectHiddenInfoResult;
  startExposeInstalledCards?: (
    min: number,
    max: number,
    scope?:
      | "any_installed"
      | "single_data_fort"
      | "all_ice_single_fort"
      | "one_card_each_of_distinct_forts",
  ) => CardEffectHiddenInfoResult;
  exposeOutermostIceEachFort?: () => CardEffectHiddenInfoResult;
  startShowHqAgendasForCredits?: (
    creditPerAgenda: number,
  ) => CardEffectHiddenInfoResult;
  startSearchTrashToGrip?: (
    filter: CardToGripSearchFilter,
  ) => CardEffectHiddenInfoResult;
  startSearchStackToGrip?: (
    filter: CardToGripSearchFilter,
    revealToCorp: boolean,
    shuffleAfterwards: true,
    optional?: true,
    installFoundCard?: true,
    selectionCount?: number,
    distinctTitleLimit?: number,
  ) => CardEffectHiddenInfoResult;
  moveTopTrashToGrip?: () => CardEffectHiddenInfoResult;
  moveTopHostedProgramToGrip?: () => CardEffectHiddenInfoResult;
  startSearchStackInstall?: (
    filter: "program",
    installCost: "normal" | "free",
    shuffleAfterwards: true,
  ) => CardEffectHiddenInfoResult;
  startChooseStackOrTrashProgramInstall?: (
    installCost: "free",
    shuffleStackAfterwards: true,
    returnInstalledCardToGripAtEndOfTurn: true,
  ) => CardEffectHiddenInfoResult;
  startLookTopStackShowToCorpThenInstallMatching?: (
    count: 5,
    allowedTypes: readonly "program"[],
    installCost: "free",
    trashSourceIfInstalled: true,
    shuffleAfterwards: true,
  ) => CardEffectHiddenInfoResult;
  startLookTopStackTakeMatching?: (
    count: number,
    allowedTypes: readonly ("program" | "event" | "hardware" | "resource")[],
    costPerTaken: number,
    revealTakenToCorp: true,
    shuffleRemainder: boolean,
    maxTaken: number | undefined,
    effectIndex: number,
  ) => StackInspectionStartResult;
  startLookTopStackTakeOneArrangeRest?: (
    count: 5,
  ) => CardEffectHiddenInfoResult;
  startTrashOwnInstalledCardsForCredits?: (
    min: 0 | 1,
    max: "any",
    gainPerTrashed: number,
  ) => CardEffectHiddenInfoResult;
  startTrashCardsFromGripForCredits?: (
    max: number,
    gainPerTrashed: number,
  ) => CardEffectHiddenInfoResult;
  shuffleGripTrashAndStackThenDraw?: (
    drawCount: number,
    removePlayedCardFromGame: true,
  ) => CardEffectHiddenInfoResult;
  startPayRezCostToTrashRezzedIceChoice?: () => CardEffectHiddenInfoResult;
  startTrashUnrezzedIceChoice?: () => CardEffectHiddenInfoResult;
  startCorpChoiceRezOrTrashIceChoice?: () => CardEffectHiddenInfoResult;
  startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice?: () => CardEffectHiddenInfoResult;
  startDistributeAdvancementCounters?: (
    effect: DistributeAdvancementCountersEffectImplementation,
  ) => CardEffectAdvancementChoiceResult;
  startMoveAdvancementCounters?: (
    source: "chosen_card" | "source_card",
    maxAmount: number | "all",
    minimumAmount: 0 | 1,
  ) => CardEffectAdvancementChoiceResult;
  addCurrentEncounterAdditionalSubroutine?: (input: {
    subroutineKind: "end_the_run" | "end_the_run_unless_runner_pays";
    amount?: number;
  }) => CardEffectHiddenInfoResult;
  copySameFortIceSubroutineForRun?: () => CardEffectHiddenInfoResult;
  addCurrentRunAccessCount?: (
    server: Extract<ServerId, "hq" | "rd">,
    amount: number,
  ) => CardEffectHiddenInfoResult;
  passCurrentEncounteredIce?: (
    subtypeRequired?: "ap",
  ) => CardEffectHiddenInfoResult;
  rezInstalledIceWithLifecycleCounters?: (input: {
    counterType: Extract<CounterType, "kludge" | "term">;
    amount: number;
    amountKind:
      | "bounded_x_by_rez_cost_min_one"
      | "chosen_x_min_one"
      | "target_rez_cost";
    lifecycle:
      | "remove_one_counter_start_corp_turn_trash_on_last"
      | "rent_to_own_start_corp_turn";
  }) => CardEffectHiddenInfoResult;
  startCorpIceRedistribution?: () => void;
  rezInstalledIceWithCreditReduction?: (
    reduction: number,
  ) => CardEffectHiddenInfoResult;
  replaceFortCardsFromHq?: () => CardEffectHiddenInfoResult;
  doubleChosenIceStrengthUntilEndOfTurn?: (
    targetIceId: CardInstanceId,
    maxStrength: number,
  ) => CardEffectHiddenInfoResult;
};

export type CardEffectExecutionResult = {
  publicPayload: Record<string, string | number | boolean>;
  resolvedEffects: ResolvedGameEffect[];
  creditGainOrdinal: number;
  suspendedAtEffectIndex?: number;
};

export type CardEffectCreditGainResult = {
  creditedAmount: number;
  creditsAfter: number;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectDrawCardsResult = {
  drawnCount: number;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectDamageResult = {
  resolved: boolean;
  damageType: DamageType;
  amount: number;
  cardsTrashed: number;
  flatline: boolean;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectHostedCreditsResult = {
  amount: number;
  hostedCreditsAfter: number;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectCounterResult = {
  amount: number;
  counterType: Extract<
    CounterType,
    | "ablative"
    | "trauma"
    | "boon"
    | "militech"
    | "pattel"
    | "breaker_strength_penalty"
    | "puzzle"
    | "acid"
    | "leech"
    | "quality"
    | "emergency_power"
    | "pipe"
  >;
  countersAfter: number;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectRemoveTagsResult = {
  removedTags: number;
  runnerTagsAfter: number;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectAvoidTagResult = {
  amount: number;
  receipt: ResolvedGameEffect;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectReturnSourceResult = {
  choiceOpened: boolean;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectTrashSourceResult = {
  sourceTrashed: boolean;
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectTraceResult = {
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectMakeRunOptions = {
  successfulRunEffectTargetServerId?: Exclude<ServerId, "new_remote">;
  successfulRunAllowedServers?: readonly Extract<
    ServerId,
    "hq" | "rd" | "archives"
  >[];
  encounterIceStrengthDelta?: number;
  encounterIceBaseStrengthZeroSubtype?: "code_gate" | "wall";
  ignoreApSubroutinesAndNetCoreDamage?: true;
  accessCount?: number;
  freeTrashAccessZones?: readonly Extract<ServerId, "hq" | "rd">[];
  /** In-play Cyberpunk count at the start of the matching central breach. */
  cyberpunkBreach?: { accessSubtype: "cop" | "tech" };
  accessServerOverride?: Extract<ServerId, "hq" | "rd" | "archives">;
  successfulRunServerOverride?: Extract<ServerId, "hq" | "rd" | "archives">;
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
  runnerCreditRepaymentAtRunEnd?: {
    credits: number;
    unpreventableMeatDamage: number;
  };
  successfulRunFortIceStrengthReduction?: { serverId: "rd"; amount: number };
  conditionalAccessBonus?: {
    kind: "no_noisy_icebreaker_or_trace" | "runner_overloaded_before_success";
    amount: number;
  };
  corpRezCostSurcharge?: import("@netgrid/shared").CorpRunRezSurchargeDefinition;
  crewOccurrencePayout?: {
    creditsPerResource: number;
    eligibleResourceSubtypes: readonly ("media" | "rockerboy")[];
  };
  successfulRunCreditLoss?: number;
  successfulRunRunnerTagGain?: number;
  successfulRunRunnerCreditGain?: number;
  successfulRunArchiveService?: import("@netgrid/shared").ArchiveServiceRule;
  successfulRunBeforeAccessCreditGain?: number;
  successfulRunHardwareInstallMaxCost?: number;
  lockSparePartOnRun?: true;
  successfulRunReturnSparePart?:
    | true
    | { kind: "salvage_public_spare_part"; credits: number };
  successfulRunRequiresCorpCredits?: boolean;
  successfulRunPrivateLookCount?: number;
  successfulRunRdTopReorderCount?: number;
  successfulRunArchivesMoveCount?: number;
  followupRunOnEnd?: "optional";
  bypassFirstIce?: boolean;
  lockChosenIceRezForRun?: true;
  runTraceLinkBonus?: number;
  runTemporaryCredits?: {
    side: "runner";
    amount: number;
    usableFor: "any_runner_cost_during_this_run";
    returnUnusedAtRunEnd: true;
  };
  afterRunCompletedUnpreventableCoreDamage?: number;
  prohibitNoisyIcebreakers?: boolean;
  eventApproachIceExposeBeforeRez?: boolean;
  runnerCreditGainOnCorpRez?: number;
  damagePreventionPool?: number;
  badPublicityRunAftermath?: CardBadPublicityRunAftermathImplementation;
  activeSequence?: MultiServerSuccessSequenceState;
};

export type CardEffectMakeRunResult = {
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectPrivateLookResult = {
  publicPayload?: Record<string, string | number | boolean>;
};

export type StackInspectionStartResult = CardEffectHiddenInfoResult & {
  openingEffect: ResolvedGameEffect;
};

export type CardEffectHiddenInfoResult = {
  publicPayload?: Record<string, string | number | boolean>;
};

export type CardEffectAdvancementChoiceResult = {
  publicPayload?: Record<string, string | number | boolean>;
};
