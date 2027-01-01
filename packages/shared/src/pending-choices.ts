import type {
  RestrictedActionGrantState,
  TurnBoundExtraActionGrant,
} from "./turn-state";
import type { ChoiceSource } from "./choice-source";
import type { InstalledIceTrashAttempt } from "./installed-ice-trash-attempt";
import type { PaidBreakCountertraceChoiceQuote } from "./paid-break-countertrace-choice";
import type {
  RUNNER_RUN_START_EXPOSURE_SOURCE,
  RunnerRunStartExposureQuote,
} from "./runner-run-start-exposure";
import type {
  CardInstanceId,
  CardDefinitionId,
  RunId,
  CanonicalCapabilityId,
  PublicInstallationRef,
} from "./identifiers";
import type { ServerId } from "./server-ids";
import type {
  VisibleEffectiveIceRunQuote,
  VisibleEffectiveSubroutine,
} from "./ice-quotes";
import type { LegalAction } from "./legal-actions";
import type { PublicCounterMutationScope } from "./events";
import type {
  Cost,
  LegalActionPayload,
  RunnerDrawProjection,
  CorpRootRezCreditOutcomeQuote,
} from "./action-payload";
import type {
  MaintenanceEntryCostDefinition,
  SubroutineType,
  SubroutineDefinition,
  TraceSuccessEffect,
} from "./card-definitions";
import type {
  TraceCorpPaymentSourceOffer,
  TraceCorpPaymentChoice,
} from "./trace-state";
import type { CounterType, Side } from "./game-types";
import type { EventVisibilityClass } from "./event-windows";
import type { CardCreditGainContinuation } from "./pending-effects";

export type CorpMulticompileStep = {
  cardId: CardInstanceId;
  definitionId: CardDefinitionId;
  destinationId: ServerId;
  placedServerId: Exclude<ServerId, "new_remote">;
  replacementId?: CardInstanceId;
  installCredits: number;
  rezCredits: number;
  rezSignature: string;
  funding?: import("./corp-ice-rez-payment").CorpIceRezPaymentSelection[];
};

export type ChoiceKind =
  | "select_option"
  | "select_cards"
  | "bid_amount"
  | "confirm";

export const SELECTIVE_VIRUS_REMOVAL_CHOICE =
  "corp.selective_virus_counter_removal";
/** Four actor-bound steps of the mandatory no-access counter sabotage Prep. */
export const COUNTER_SABOTAGE_CHOICES = {
  source: "successful_run.counter_sabotage_source",
  ice: "successful_run.counter_sabotage_ice",
  destination: "successful_run.counter_sabotage_destination",
  fallback: "successful_run.counter_sabotage_fallback",
} as const;

export const RUNNER_RUN_COUNTER_BYPASS_ALLOCATE =
  "runner_run.counter_bypass_allocate";
export const RUNNER_RUN_COUNTER_BYPASS_APPROACH =
  "runner_run.counter_bypass_approach";

export const DECK_HOST_SWITCH_CHOICE = "runner.deck_host_switch";

export const AUTOMATIC_TAG_AVOIDANCE_CHOICE =
  "v120.event_modification.automatic_tag_avoidance";

export const DISCARD_PRICE_HQ_SELECT = "runner.discard_price_hq_select";
export const DISCARD_PRICE_HQ_VIEW = "runner.discard_price_hq_view";
export const SUCCESSFUL_RUN_HQ_OPERATION_REVIEW =
  "successful_run.hq_operation_review";

export const ACCESSED_ICE_INSTALLATION = "runner.accessed_ice_installation";

export type ChoicePresentationKey =
  | "run_counter_bypass_allocate"
  | "run_counter_bypass_approach"
  | "runner_connection_upkeep"
  | "accessed_ice_installation"
  | "successful_run_counter_sabotage"
  | "paid_break_countertrace"
  | "installed_ice_trash_protection"
  | "scored_agenda_host_operations"
  | "negotiated_exchange_amount"
  | "negotiated_exchange_targets"
  | "negotiated_exchange_response"
  | "negotiated_exchange_agenda_targets"
  | "negotiated_exchange_agenda_response"
  | "negotiated_exchange_exposure_targets"
  | "negotiated_exchange_exposure_response"
  | "negotiated_exchange_virus_amount"
  | "negotiated_exchange_virus_targets"
  | "negotiated_exchange_virus_response"
  | "negotiated_exchange_publicity_amount"
  | "negotiated_exchange_publicity_response"
  | "negotiated_exchange_scored_amount"
  | "negotiated_exchange_scored_response"
  | "corp_run_start_self_move"
  | "corp_swapped_ice_rez"
  | "corp_printed_fort_advance"
  | "corp_paid_rd_maintenance_search"
  | "corp_paid_multicompile"
  | "corp_root_support_install"
  | "corp_root_support_rez"
  | "corp_paid_run_subroutine"
  | "runner_bad_publicity_response"
  | "random_fort_or_jack_out"
  | "bad_publicity_trade_amount"
  | "runner_hardware_reserve_roll"
  | "runner_ordered_program_upkeep"
  | "runner_uninstall_two_programs"
  | "runner_reserved_program_search"
  | "runner_temporary_connection_search"
  | "unique_cleanup"
  | "hosted_credit_withdrawal"
  | "turn_start_order"
  | "scored_agenda_runner_response"
  | "runner_stack_recall"
  | "selective_virus_counter_removal"
  | "damage_control_virus_choice"
  | "damage_control_ice_trash"
  | "damage_control_bad_publicity"
  | "corp_install_hq_in_sequence"
  | "local_install_then_die_install"
  | "local_install_then_die_advance"
  | "corp_scored_ice_install"
  | "corp_score_draw_or_install"
  | "corp_upgrade_exchange"
  | "corp_hq_upgrade_install"
  | "corp_archives_root_rez"
  | "corp_ice_rez_payment"
  | "successful_run_credit_replacement"
  | "successful_run_tag_toll"
  | "successful_run_tags_for_credits"
  | "ice_reserve"
  | "ice_reserve_prepare"
  | "ice_reserve_prepare_hq_or_archives"
  | "ice_reserve_turn"
  | "program_reserve"
  | "stack_hardware_search"
  | "stack_hardware_install"
  | "corp_maintenance_draw"
  | "corp_start_overload_advance"
  | "corp_maintenance_repair"
  | "corp_maintenance_pair_strain_repair"
  | "spare_part_lock"
  | "spare_part_return"
  | "spare_part_salvage"
  | "fort_trash_damage"
  | "reserve_trade"
  | "trashed_program_reserve"
  | "corp_hand_archive_discard"
  | "corp_root_departure_discard"
  | "card_effect_discard_from_grip"
  | "matched_runner_hand_discard"
  | "advancement_run_credits"
  | "matched_corp_hand_discard"
  | "private_hq_operation_review"
  | "runner_territory_upkeep"
  | "corp_shuffle_rd_after_runner_inspection"
  | "scored_run_start_tag_toll"
  | "corp_run_start_counter_rez"
  | "trash_cybernetics_before_meat_damage"
  | "discard_price_hq_select"
  | "discard_price_hq_view"
  | "corp_hand_archive_bottom"
  | "corp_hand_archive_hq"
  | "corp_root_to_hq"
  | "corp_start_subtype_strain_repair"
  | "corp_successful_run_ice_strain"
  | "corp_hand_archive_recovery"
  | "delayed_install_destination"
  | "access_ability"
  | "generic_bid_amount"
  | "classic_runner_bid_without_base_link"
  | "generic_confirm"
  | "run_start_exposure"
  | "generic_select_cards"
  | "trash_rip_marked_programs"
  | "trash_own_installed_cards"
  | "corp_draw_extra_then_bottom_one"
  | "scored_agenda_hq_shuffle_credits"
  | "trash_installed_program"
  | "trash_installed_hardware"
  | "installed_breaker_strength_counter"
  | "resource_control_discard"
  | "murphy_program_counter_target"
  | "corp_program_install_software_marker"
  | "installed_breaker_rip_counter"
  | "generic_select_option"
  | "runner_license_breaker_trash"
  | "runner_license_hardware_install"
  | "runner_license_archives_shuffle"
  | "encounter_counter_subroutine"
  | "encounter_strength_counter"
  | "normal_maintenance_draw"
  | "runner_installation_draw"
  | "first_damage_draw"
  | "normal_advance_reward"
  | "runner_hardware_install_bundle"
  | "runner_start_install_overload"
  | "runner_draw_install"
  | "runner_grip_install_required"
  | "runner_install_then_central_run"
  | "on_play_remove_tags"
  | "on_play_free_maintenance"
  | "run_tag_receipt_removal"
  | "normal_maintenance_ice_wear"
  | "on_play_hardware_reveal"
  | "printed_subroutine_mode"
  | "printed_subroutine_payment"
  | "aardvark_rez"
  | "advancement_move"
  | "advancement_placement"
  | "black_ice_or_bad_publicity"
  | "credit_loss_spend"
  | "corp_economy_credit_choice"
  | "corp_start_rez"
  | "counter_prevention"
  | "crash_draw"
  | "deck_host_switch"
  | "damage_prevention"
  | "trash_prevention_targets"
  | "damage_replacement"
  | "delayed_success"
  | "expose_fort"
  | "expose_prevention"
  | "extra_draw"
  | "franchise_mandatory_draw"
  | "encounter_strength_copy"
  | "encounter_profile_copy"
  | "printed_subroutine_draw"
  | "free_rez_ice"
  | "gypsy_reveal"
  | "hidden_resource_after_meat_damage"
  | "incubator_transform"
  | "investment_firm_redirect"
  | "jack_out_after_rez"
  | "paid_source_return"
  | "runner_departure_order"
  | "corp_run_start_marker_order"
  | "pdca_damage_replacement"
  | "playful_ai_split"
  | "rd_cut"
  | "resource_trash_for_credits"
  | "review_card"
  | "review_installed_corp_cards"
  | "rez_or_trash_ice"
  | "run_bit_spend"
  | "runner_draw_tax"
  | "runner_draw_tax_rez"
  | "satellite_monitors"
  | "security_purge_targets"
  | "setup_mulligan"
  | "shuffle_grip"
  | "start_run_redirect"
  | "trace_base_link"
  | "trace_corp_payment"
  | "trace_post_bid_link"
  | "trace_link_payment"
  | "trace_start_reaction"
  | "trace_start_boost"
  | "optional_trace"
  | "trace_success_cancel"
  | "corp_ice_redistribution_select"
  | "corp_ice_redistribution_place"
  | "corp_ice_redistribution_rez"
  | "corp_archives_ice_host_rez"
  | "corp_hosted_ice_program_trash"
  | "corp_start_ice_convoy"
  | "first_outermost_rewind"
  | "vacuum_link";

/** Corp-private facts for one mandatory, variable ICE rez option. */
export type CorpForcedIceRezChoiceQuote = {
  schemaVersion: 1;
  choiceId: string;
  choiceSource: string;
  optionId: string;
  stateVersion: number;
  iceInstanceId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  serverId: ServerId;
  rezActionId: string;
  rezCredits: number;
  mandatoryAgendaPointCost: number;
  creditsBeforeRez: number;
  creditsAfterRez: number;
  agendaPointsBeforeRez: number;
  agendaPointsAfterRez: number;
  effectiveSubtypes: string[];
  effectiveRunQuote: VisibleEffectiveIceRunQuote;
};

/** Corp-private payment facts when the choice cannot promise a pool-only result. */
export type CorpForcedIceRezPaymentOption = {
  choiceId: string;
  choiceSource: string;
  optionId: "rez_ice" | `rez_ice_${number}`;
  payment: import("./corp-ice-rez-payment").CorpIceRezPaymentQuote;
};

export type ChoiceOption = {
  /** Private native price bound to the current scored-agenda target/variant. */
  agendaPurgeInstallQuote?: import("./chronicle-sequence").AgendaPurgePayment;
  /** Native install binding. Views receive only the public ICE position. */
  installIceId?: CardInstanceId;
  forcedIceRezPayment?: CorpForcedIceRezPaymentOption;
  /** Actor-private replacement-aware count facts for one current draw option. */
  corpDrawChoiceQuote?: import("./corp-draw-choice-quote").CorpDrawChoiceQuote;
  /** Actor-private ordinary install route offered by a paid card effect. */
  runnerInstallAction?: LegalAction;
  /** Actor-private bounded draw facts for an exact optional draw offer. */
  runnerDrawProjection?: RunnerDrawProjection;
  /** Exact public mechanics of an option in a committed ICE subroutine choice. */
  subroutineModeQuote?: {
    schemaVersion: 1;
    choiceId: string;
    optionId: string;
    stateVersion: number;
    runId: RunId;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    subroutineIndex: number;
    costs: readonly MaintenanceEntryCostDefinition[];
    subroutine: VisibleEffectiveSubroutine;
    runnerCanPay?: boolean;
    /** Exact still-open encounter packet after committing this payment mode.
     * Required for a payment choice; an empty packet is an explicit fact. */
    encounterRemainingSubroutineIds?: string[];
    fixedTagsOnAutomaticSuccess?: number;
    runnerHasTraceStartFailureResponse?: boolean;
    outcomeQuote?: import("./printed-subroutine-mode-quote").VisiblePrintedSubroutineModeOutcomeQuote;
  };
  corpArchivesRootRezQuote?: {
    targetCardId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    targetServerId: Exclude<ServerId, "new_remote">;
    expiresAtStateVersion: number;
    regularCreditsAvailable: number;
    costs: Cost[];
    costPayload: Record<string, string | number | boolean>;
    creditOutcome?: Pick<
      CorpRootRezCreditOutcomeQuote,
      "resolution" | "grossCreditGain" | "netCreditGain"
    >;
  };
  id: string;
  label: string;
  publicLabel?: string;
  value?: string | number | boolean;
  selectable?: boolean;
  forcedIceRezQuote?: CorpForcedIceRezChoiceQuote;
  paidBreakCountertraceQuote?: PaidBreakCountertraceChoiceQuote;
  metadata?: {
    /** Current HQ-discard reward if this option belongs to the selected batch.
     * Nonadditive: the batch receives the maximum once. Choice/source/version
     * bind these actor-visible facts; an unresolved credit replacement has no number. */
    discardCreditGain?: number;
    licenseTrashTargetDefinitionIds?: string;
    licenseTrashPrintedInstallCredits?: number;
    licenseTrashTargetCount?: number;
    licenseFreeHardwareDefinitionId?: CardDefinitionId;
    licenseFreeHardwarePrintedCost?: number;
    discardCreditGainUnknown?: true;
    creditCost?: number;
    /** Number of advancement counters removed by this access option. */
    accessAdvancementCost?: number;
    /** Exact public same-encounter stopping alternative to this Corp payment. */
    corpPaidRunDeclineOutcome?:
      | "free_stop"
      | "cheaper_paid_stop"
      | "no_certified_stop";
    /** Current install-option pool debit quoted by the native payment owner; funding opens with zero debit. */
    installPoolCreditCost?: number;
    maintenanceSourceCardId?: CardInstanceId;
    targetDefinitionId?: CardDefinitionId;
    preventionSourceIndex?: number;
    /** Current pool debit if this paid trash-prevention target is confirmed; hosted/run credits and payment-support boundaries are already accounted for. */
    preventionPoolCreditCost?: number;
    deckHostInstallAgendaPointCost?: number;
    deckHostNewMemoryBonus?: number;
    damagePreventionSurcharge?: number;
    damagePreventionCostSourceDefinitionId?: CardDefinitionId;
    damagePreventionCostTargetPosition?: number;
    damagePreventionTapsSource?: true;
    tagAvoidanceDrawAmount?: number;
    tagAvoidanceEndsRun?: true;
    /** Corp-private source of an ICE offered for preparation at scoring. */
    iceReserveSourceZone?: "hq" | "archives";
    /** Exact public reserve offer: current successful server and later install discount. */
    successfulRunServerId?: Exclude<ServerId, "new_remote">;
    installDiscount?: number;
    /** Optional successful-run exchange, both independently Engine-bound. */
    tagAmount?: number;
    creditAmount?: number;
    scoreBonusOptionalDraw?: number;
    /** Runner-private targets of an exact installed-trash prevention offer. */
    runnerRecallProtectTargetIds?: CardInstanceId[];
    /** Corp-private certificate: this exact paid access effect has no target or other effect. False makes no optimality claim. */
    accessPaymentNoOpCertified?: boolean;
    /** Runner-private fact on an offered tag reaction. This choice trashes a usable meat-prevention source and cannot leave the Runner untagged. */
    tagAvoidanceSpendsMeatProtectionWhileTagged?: true;
    amount?: number;
    /** Public optional encounter strength bonus; amount carries its delayed strain. */
    strength?: number;
    secondaryAmount?: number;
    cardTitle?: string;
    sourceTitle?: string;
    sourceDefinitionId?: CardDefinitionId;
    targetTitle?: string;
    firstTargetTitle?: string;
    secondTargetTitle?: string;
    optionKind?: string;
    counterSabotagePosition?: `ice:${number}` | `root:${number}`;
    counterSabotageCounterType?: import("./game-types").CounterType;
    placements?: Array<{
      definitionId: CardDefinitionId;
      title: string;
      amount: number;
      serverId?: ServerId;
      rootPosition?: number;
    }>;
    traceCorpPaymentSource?: TraceCorpPaymentSourceOffer;
    corpIceRezPaymentSource?: import("./corp-ice-rez-payment").CorpIceRezPaymentSource;
    postBidTraceLinkDelta?: number;
    /** Runner-private Engine value of this due, previously accessed agenda in the current start-order choice. */
    runnerStartDelayedAgendaPoints?: number;
    delayedInstallRemainingCounters?: number;
    /** Engine fact for this exact delayed-install destination; no program is displaced when false. */
    delayedInstallRequiresProgramTrash?: boolean;
    /** Public initial breaker mode bound to this exact destination. */
    delayedInstallSubtype?: string;
    installIceDefinitionId?: CardDefinitionId;
    /** Corp-private facts on an exact temporary HQ-ICE encounter option. */
    temporaryEncounterSubroutineTypes?: SubroutineType[];
    temporaryEncounterHasAdditionalMechanics?: boolean;
    /** Corp-private Engine response for an exact temporary HQ encounter. */
    temporaryEncounterBreakQuoteJson?: string;
    /** Actor-private exact permanent successful-run install and immediate rez facts. */
    permanentEncounterInstallQuoteJson?: string;
    targetServerId?: ServerId;
    /** Zero-based insertion gap in the destination ICE array: 0 is innermost,
     * the existing ICE count is outermost. Shared by reserve and scored installs. */
    iceInstallIndex?: number;
    targetIcePosition?: number;
    /** Actual previously paid, unspent uses belonging to this run. */
    runCounterBypassUsesRemaining?: number;
    /** Corp-private complete target set for one offered run-start overload. */
    targetCardIds?: string;
    targetIceCount?: number;
    strengthBonus?: number;
    /** Public origin binding for an exact installed-ICE movement option. */
    sourceServerId?: Exclude<ServerId, "new_remote">;
    sourceIcePosition?: number;
    /** Second installed rezzed ICE in a simultaneous cross-fort position swap. */
    exchangedCardInstanceId?: CardInstanceId;
    exchangedDefinitionId?: CardDefinitionId;
    sourceRootPosition?: number;
    /** Exact root-rez expense in this paid marker branch; not a future LegalAction. */
    targetRezQuoteComplete?: boolean;
    targetRezCredits?: number;
    sourceCardInstanceId?: CardInstanceId;
    targetCardInstanceId?: CardInstanceId;
  };
};

export type StackSearchResolution = {
  reveal: "public" | "hidden";
  destination: "grip" | "install_program";
  shuffleAfter: boolean;
  publicRevealKind?: string;
};

export type CardSearchPresentation = Omit<
  StackSearchResolution,
  "destination"
> & {
  destination:
    | StackSearchResolution["destination"]
    | "install_hardware"
    | "install_resource";
  /** The result, not another hand card, may be installed after the shuffle. */
  installFoundCard?: true;
  distinctTitleLimit?: number;
  sourceZone: "stack" | "heap";
  selectableFilter:
    | "program"
    | "non_icebreaker_program"
    | "cyberpunk_resource"
    | "connection"
    | "faceup_program"
    | "any_card"
    | "event"
    | "resource"
    | "hardware"
    | "matching_cards";
  showNonMatchingCards: boolean;
  /** Engine-bound price for each card taken into the grip, including zero. */
  costPerTaken?: number;
  temporaryReturnAtEndOfTurn?: boolean;
};

/** Actual paid temporary-install Play; private continuation authority. */
export type TemporaryProgramInstallOrigin = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceAbilityId: CanonicalCapabilityId;
  actionId: string;
  turnSerial: number;
  originStateVersion: number;
  paidCredits: number;
  paidClicks: number;
  disposition: {kind: "played_heap"} | {kind: "played_grant"; grantSourceId: CardInstanceId; grantDefinitionId: CardDefinitionId};
};

export type TemporaryProgramInstallReturn = {
  cardId: CardInstanceId;
  sourceCardDefinitionId: CardDefinitionId;
  /** Native installation context; the actual cardId remains the mechanical return obligation. */
  chronicle?: {sourceDefinitionId:CardDefinitionId;sourceAbilityId:CanonicalCapabilityId;installationOriginStateVersion:number;installedStateVersion:number;turnSerial:number;definitionId:CardDefinitionId};
};

export type AdvancementDistributionParameters = {
  amount: number;
  distribution:
    | "single_target"
    | "any_combination"
    | "exactly_two_targets"
    | "up_to_distinct_targets_one_each";
  installedSinceTurnStart?: true;
  /** Restricts targets to the source fort captured before costs. */
  sameServerAsSource?: true;
};

/** The current native authority of a bounded inspection, independent of presentation. */
export type StackInspectionAuthority =
  | { kind: "activated" | "on_play"; sourceAbilityId: CanonicalCapabilityId; effectIndex: number }
  | { kind: "on_install"; effectIndex: number };
export type StackInspectionProfile = {
  count: number;
  allowedTypes: readonly ("program" | "event" | "hardware" | "resource")[];
  costPerTaken: number;
  maxTaken?: number;
  shuffleRemainder: boolean;
};
export type StackInspectionOrigin = StackInspectionProfile & {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  authority: StackInspectionAuthority;
  openedAtStateVersion: number;
  lookedCount: number;
};

export type AgendaPurgeOrigin = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  scoreStateVersion: number;
  turnSerial: number;
  scoreActionId: string;
  revealedIds: CardInstanceId[];
};
/** Private, actual play provenance. Native scope selection and all responses
 * remain tied to this single batch, not to an exposed card definition. */
export type ScopedExposureOrigin = {
  profile: import("./chronicle-sequence").ScopedExposureProfile;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  turnSerial: number;
  actionId: string;
  originStateVersion: number;
  paidCredits: number;
  /** Present together only for an actually granted Heap play; retained while
   * its publicly removed Prep is the native continuation source. */
  heapPlayGrantSourceId?: CardInstanceId;
  heapPlayGrantDefinitionId?: CardDefinitionId;
};
export type ScopedExposureSlot = { cardId: CardInstanceId; serverId: ServerId; area: "ice" | "root"; index: number };
export type ChoiceRequest = {
  /** Private exact score and R&D prefix bound by the native Agenda Purge owner. */
  agendaPurgeOrigin?: AgendaPurgeOrigin;
  agendaPurgeChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  /** Current mechanical binding; retained across the private remainder choice. */
  stackInspectionOrigin?: StackInspectionOrigin;
  /** Presentation-only cursor of the actual native inspection; never a live output context. */
  stackInspectionChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  /** Presentation-only continuation bound to the existing public Stack reveal choice. */
  revealedStackInstallChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  /** Private program selected before the mandatory install target. */
  installProgramId?: CardInstanceId;
  advancementRunCredits?: {
    serverId: Exclude<ServerId, "new_remote">;
    runId: RunId;
    capabilityKey: string;
    resumeSide: "corp" | "runner";
  };
  /** Native install binding. Views receive only the public ICE position. */
  installIceId?: CardInstanceId;
  /** Internal single-exposure provenance, preserved through prevention/review. */
  exposureChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  /** Native HQ exposure review origin, not public choice metadata. */
  hqBreachExposure?: import("./run-state").HqBreachExposureOrigin;
  /** Private run and source/approach binding; public options carry no hidden ICE identity. */
  runnerRunCounterBypass?: {
    runId: RunId;
    sourceId: CardInstanceId;
    stage: "allocate" | "approach";
    targetId?: CardInstanceId;
  };
  /** Private proof of the two restored installations, bound to the played operation. */
  maintenancePairStrainRepair?: {
    sourceAbilityId: import("./identifiers").CanonicalCapabilityId;
    restoredIds: [CardInstanceId, CardInstanceId];
  };
  selectiveVirusRemoval?: {
    sourceId: CardInstanceId;
    paidCredits: number;
    mode: "main" | "turn_start";
    options: { id: string; key: string; count: number }[];
  };
  /** Engine-only selected scope; the actor view includes only current safe options. */
  counterSabotageSourceTargets?: CardInstanceId[];
  counterSabotage?: {
    runId: import("./identifiers").RunId;
    targetId: CardInstanceId;
    amount?: number;
    selected?: Partial<Record<import("./game-types").CounterType, number>>;
  };
  damageControlVirus?: {
    sourceId: CardInstanceId;
    paidCredits: 2;
    options: { id: string; key: string; count: number }[];
  };
  damageControlReaction?: import("./damage-control").DamageControlReaction;
  corpHqInstallSequence?: {
    sourceId: CardInstanceId;
    installedIds: CardInstanceId[];
    remaining: number;
    optionActions: LegalAction[];
  };
  /** Engine-only scoring receipt; views expose only the scored agenda and
   * the actor's current choices, never any concealed resource instance. */
  scoredAgendaRunnerResponse?: {
    agendaBefore: import("./card-zones").CardInstance;
    requiredDifficulty: number;
    scoredAgendaSubtypesBefore: string[];
    scoreAction: LegalAction;
  };
  /** Server-side only. Counterparty offers carry only explicitly made public terms. */
  negotiatedExchange?: {
    initiator: Side;
    originActionId: string;
    sourceAbilityId: CanonicalCapabilityId;
    turnSerial: number;
    stage: "amount" | "targets" | "response";
    amount?: number;
    unit:
      | "credits"
      | "agenda_point"
      | "exposure"
      | "virus"
      | "publicity"
      | "scored_point";
    scoredPointShares?: {
      sourceId: CardInstanceId;
      definitionId: CardDefinitionId;
      before: number;
      paid: number;
    }[];
    badPublicityBefore?: number;
    virusCounters?: {
      backingKey: string;
      type: CounterType;
      scope: PublicCounterMutationScope;
      mandatoryDrawReduction: number;
    }[];

    exposurePositions?: {
      serverId: ServerId;
      area: "root" | "ice";
      index: number;
    }[];
    agendaFunding?:
      | { kind: "corp_bonus" }
      | { kind: "scored_card"; instanceId: CardInstanceId };
    targets?: {
      instanceId: CardInstanceId;
      definitionId: CardDefinitionId;
      zoneKey: string;
    }[];
  };
  runnerConnectionUpkeep?: {
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    turnSerial: number;
    eligibleConnectionIds: CardInstanceId[];
  };
  source: ChoiceSource;
  discardPriceHqInspection?: {
    /** Mandatory provenance of the current paid inspection; presentation-only hash scope. */
    chronicle: import("./chronicle-sequence").ChronicleFlowCursor;
    originActionId: string;
    turnSerial: number;
    discardedId: CardInstanceId;
    price: number;
    count: number;
  };
  /** Engine-private attempt. The opponent sees no protector IDs or hidden ICE. */
  installedIceTrashAttempt?: InstalledIceTrashAttempt;
  /** Scoring-time authority for the private Operation search. */
  scoredAgendaHostOperations?: {
    agendaId: CardInstanceId;
    agendaDefinitionId: CardDefinitionId;
    scoreVersion: number;
    scoreDifficulty: number;
    advancementCounters: number;
    maximum: number;
  };
  privateHqOperationReview?: {
    runId: RunId;
    hqIds: CardInstanceId[];
    availableCredits: number;
  };
  /** Engine-private receipt; the public choice exposes only its bound count. */
  matchedHandDiscard?: {
    sourceAbilityId: CanonicalCapabilityId;
    turnSerial: number;
    stage: "runner" | "corp";
    maximum: number;
    runnerDiscarded?: number;
  };
  runnerRunStartExposure?: import("./runner-run-start-exposure").RunnerRunStartExposureQuote;
  /** Exact actor receipt for the temporary Runner purge-preservation window. */
  virusPurgePreservation?: {
    originActionId: string;
    createdAtStateVersion: number;
    returnActiveSide: Side;
  };
  /** Requests a conditional Engine projection of each selectable program removal. */
  runnerProgramTrashProjection?: true;
  scopedExposureOrigin?: ScopedExposureOrigin;
  /** Independent mirror of the originally selected private native slots. */
  scopedExposureSelection?: {slots:ScopedExposureSlot[];fortId?:ServerId};
  scopedExposureTargets?: {
    turnSerial: number;
    targets: Array<{
      optionId: string;
      cardId: CardInstanceId;
      serverId: ServerId;
      area: "ice" | "root";
      index: number;
    }>;
  };
  corpPaidRunSubroutine?: {
    runId: RunId;
    fortId: ServerId;
    subroutineIndex: number;
    originalSubroutine: SubroutineDefinition;
  };
  paidRdMaintenanceSearch?: {
    sourceInstanceId: CardInstanceId;
    mode: "click" | "credits";
    handLimit: number;
    rdCount: number;
  };
  corpMulticompile?: { sourceId: CardInstanceId; rows: CorpMulticompileStep[] };
  corpRootSupport?: {
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    runId?: RunId;
    movedTargetId?: CardInstanceId;
    movedTargetDefinitionId?: CardDefinitionId;
    movedServerId?: Exclude<ServerId, "new_remote">;
  };
  printedFortAdvance?: {
    runId: RunId;
    subroutineIndex: number;
    originalSubroutine: SubroutineDefinition;
    fortId: ServerId;
  };
  /** Private receipt for the already paid, exactly bound distribution effect. */
  advancementDistribution?: {
    originActionId: string;
    sourceAbilityId: number;
    effectIndex: number;
    effect: AdvancementDistributionParameters;
    sourceServerId?: Exclude<ServerId, "new_remote">;
  };
  corpScoredIceInstall?: {
    /** Captured before scoring; never recomputed during continuation. */
    allowAnyPosition: boolean;
    remaining: number;
    usedServerIds: Exclude<ServerId, "new_remote">[];
  };
  corpIceRezPayment?: import("./corp-ice-rez-payment").CorpIceRezPaymentQuote;
  /** Already rolled optional draw; resolving it never consumes randomness again. */
  printedSubroutineDraw?: {
    runId: RunId;
    subroutineIndex: number;
    originalSubroutine: SubroutineDefinition;
    returnActiveSide: Side;
  };
  /** Server-owned receipt: a paid mode survives the source's maintenance. */
  printedSubroutineResolution?: {
    phase: "mode" | "payment";
    runId: RunId;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    subroutineIndex: number;
    originalSubroutine: SubroutineDefinition;
    selectedModeId?: string;
    committedSubroutine?: SubroutineDefinition;
  };
  choiceId: string;
  side: Side;
  sourceCardInstanceId?: CardInstanceId;
  sourceCardDefinitionId?: CardDefinitionId;
  continuation?: ChoiceContinuation;
  /** Server-only authority captured by the private-look producer, never a view quote. */
  runnerPrivateLookOrigin?: RunnerPrivateLookOrigin;
  prompt: string;
  presentationKey?: ChoicePresentationKey;
  resolutionKind?: "corp_credit_gain_allocation";
  kind: ChoiceKind;
  options: ChoiceOption[];
  minSelections: number;
  maxSelections: number;
  selectionOrdering?: "ordered" | "unordered";
  /** Position 1 is drawn first within the ordered group; default placement is top. */
  deckTopOrderPresentation?: {
    deck: "rd" | "stack";
    drawCount: number;
    placement?: "bottom";
  };
  stateVersion: number;
  visibility: EventVisibilityClass;
  stackSearchResolution?: StackSearchResolution;
  cardSearchPresentation?: CardSearchPresentation;
  /** Temporary free installation continuation: never public choice data. */
  corpArchivesRecoveryOrigin?: {sourceCardId:CardInstanceId;sourceCapability:string;openingActionId:string;originStateVersion:number;origin:import("./chronicle-sequence").CorpArchivesRecoveryOrigin;hostCardId?:CardInstanceId;installedServerId?:Exclude<ServerId,"new_remote">;paidCredits:number;paidClicks:number};
  corpArchivesRecoveryChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  temporaryProgramInstallOrigin?: TemporaryProgramInstallOrigin;
  temporaryProgramInstallChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  temporaryProgramInstallZone?: "heap" | "stack";
  temporaryProgramInstallSelection?: {programId: CardInstanceId; definitionId: CardDefinitionId; originalChoiceId: string; originalChoiceSource: ChoiceSource};
  /** Native private direct Stack-to-Rig authority, including original Play even across MU/target choices. */
  directStackInstallOrigin?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceAbilityId: CanonicalCapabilityId;
    actionId: string;
    turnSerial: number;
    sourceDisposition: "activation_trash" | "played_heap" | "played_grant";
    originStateVersion: number;
    installCost: "normal" | "two_reserved_credits";
    reserve: number;
    paidCredits: number;
    paidClicks: number;
    heapPlayGrantSourceId?: CardInstanceId;
    heapPlayGrantDefinitionId?: CardDefinitionId;
  };
  directStackInstallChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  directStackInstallSelection?: { programId: CardInstanceId; definitionId: CardDefinitionId; fullPrice: number; originalChoiceId?: string; originalChoiceSource?: ChoiceSource };
  /** Current public search presentation provenance only. */
  revealedSearchInstallChronicle?: import("./chronicle-sequence").ChronicleFlowCursor;
  /** Current native search authority; hashed as mechanics, never a public receipt. */
  revealedSearchOrigin?: {
    installFoundCard?: true;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceActionType: "play_event" | "activated_card_ability";
    sourceAbilityId: CanonicalCapabilityId;
    filter: NonNullable<CardSearchPresentation["selectableFilter"]>;
    openedAtStateVersion: number;
    maxSelections: number;
    /** Actual prerequisite movement, produced before the dependent search. */
    gripTrashedCount?: number;
    searchVisibility?: "private";
    searchSourceZone?: "heap";
    shuffleAfterwards?: false;
    optional?: true;
    selectionCount?: number;
    distinctTitleLimit?: number;
  };
  traceCorpPayment?: TraceCorpPaymentChoice;
  corpStartDrawQuote?: {
    sourceCardInstanceId: CardInstanceId;
    observedAtStateVersion: number;
    additionalDrawCount: number;
    committedDrawCount: number;
    mandatoryDrawCount: number;
    franchiseCounters?: number;
  };
};

export type RunnerPrivateLookOrigin = {
  openedAtStateVersion: number;
  runId?: RunId;
} & (
  | {
      kind: "installed";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      installation: PublicInstallationRef;
    }
  | {
      kind: "paid_source_trash";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      paidByActionId: string;
      sourceAbilityId: CanonicalCapabilityId;
    }
  | {
      kind: "definition";
      sourceDefinitionId: CardDefinitionId;
      /** Shared virus counters still due this turn. No sampled cards. */
      remainingVirusLookSources?: CardDefinitionId[];
    }
);

export type CardEffectDiscardContinuation = {
  kind: "card_effect_on_play" | "card_effect_activated";
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceAbilityId: CanonicalCapabilityId;
  discardEffectIndex: number;
  nextEffectIndex: number;
  creditGainOrdinal: number;
  originalActionPayload: LegalActionPayload;
};

export type ChoiceContinuation =
  | {
      family: "temporary_named_ice_rez";
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      targetServerId: Exclude<ServerId, "new_remote">;
      targetIcePosition: number;
      createdAtStateVersion: number;
    }
  | {
      family: "card_effect_discard_from_grip";
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      createdAtStateVersion: number;
    }
  | {
      family: "optional_trace";
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      traceLimit: number;
      successEffect: TraceSuccessEffect;
      returnActiveSide: Side;
      createdAtStateVersion: number;
    }
  | {
      family: "corp_rez_subtype";
      sourceCardInstanceId: CardInstanceId;
      originActionId: string;
      createdAtStateVersion: number;
      after: "complete" | "hq_install_rez" | "run_root_rez";
    }
  | {
      family: "corp_ice_rez_payment";
      originActionId: string;
      createdAtStateVersion: number;
      rezAction: LegalAction;
      runContinuation: "default" | "none";
    }
  | {
      family: "corp_archives_root_install_rez";
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      sourceCapabilityKey: string;
      targetCardInstanceId: CardInstanceId;
      targetCardDefinitionId: CardDefinitionId;
      targetServerId: Exclude<ServerId, "new_remote">;
      createdAtStateVersion: number;
    }
  | {
      family: "corp_fort_capacity_cleanup";
      paidActivatedAbility?: Extract<
        CardCreditGainContinuation,
        { kind: "card_effect_activated" }
      > & { sourceServerId?: Exclude<ServerId, "new_remote"> };
      originActionId: string;
      sourceCardDefinitionId: CardDefinitionId;
      serverId: Exclude<ServerId, "new_remote">;
      candidateCardInstanceIds: CardInstanceId[];
      createdAtStateVersion: number;
    }
  | {
      family: "corp_advancement_counter";
      mode: "place" | "move" | "reward";
      sourceCapabilityId?: CanonicalCapabilityId;
      sourceServerId?: Exclude<ServerId, "new_remote">;
      originActionId: string;
      createdAtStateVersion: number;
    }
  | {
      family: "corp_start_turn_tag_roll";
      originActionId: string;
      createdAtStateVersion: number;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      runAttempts: number;
      dieFaces: 6;
      tagOn: number;
    }
  | {
      family: "corp_scored_agenda_hq_shuffle";
      originActionId: string;
      agendaInstanceId: CardInstanceId;
      creditPerAgendaPoint: number;
      createdAtStateVersion: number;
    }
  | {
      family: "corp_hq_agenda_reveal_credits";
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      creditPerRevealedAgenda: number;
      createdAtStateVersion: number;
    }
  | {
      family: "runner_grip_install_with_temporary_credits";
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      sourceCapabilityKey: string;
      temporaryCredits: number;
      allowedTypes: Array<"hardware" | "program">;
      createdAtStateVersion: number;
    }
  | {
      family: "runner_hidden_draw_keep_or_top_replacement";
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      drawnCardInstanceIds: CardInstanceId[];
      createdAtStateVersion: number;
    }
  | {
      family: "runner_program_trash_before_install";
      installActionGrant?: TurnBoundExtraActionGrant;
      restrictedInstallGrant?: Pick<
        RestrictedActionGrantState,
        | "sourceCardInstanceId"
        | "sourceDefinitionId"
        | "costProfile"
        | "remainingActions"
      >;
      heapTopPlayGrantSourceId?: CardInstanceId;
      hostOnCardId?: CardInstanceId;
      preEncounterInstallOriginActionId?: string;
      programSwapOriginActionId?: string;
      programReserve?: {
        sourceCardId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        preparedTurnSerial: number;
        installDiscount: number;
      };
      originActionId: string;
      sourceCardInstanceId: CardInstanceId;
      sourceCardDefinitionId: CardDefinitionId;
      selectedCardId?: CardInstanceId;
      selectedSubtype?: string;
      createdAtStateVersion: number;
    }
  | {
      family: "runner_post_break_stealth_loss";
      originActionId: string;
      breakerInstanceId: CardInstanceId;
      requiredLoss: number;
      sourceMode: "single_stealth_card" | "any_stealth_cards";
      createdAtStateVersion: number;
    };

export type PendingChoice = ChoiceRequest;

export type RunnerRunStartExposureChoice = ChoiceRequest & {
  source: typeof RUNNER_RUN_START_EXPOSURE_SOURCE;
  runnerRunStartExposure: RunnerRunStartExposureQuote;
};
