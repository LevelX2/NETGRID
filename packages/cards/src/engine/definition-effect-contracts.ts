import type { AdvancementDistributionParameters } from "@netgrid/shared";
/**
 * Defines serializable effect commands interpreted by the Rules Engine.
 *
 * This module is declarative only: it must not execute effects, query
 * GameState, or contain concrete card IDs.
 */
import type {
  CardType,
  CounterType,
  DamageType,
  EventVisibilityClass,
  PurgeableRunnerVirusCounterType,
  ServerId,
} from "@netgrid/shared";
import type { CardSubroutineImplementation } from "./definition-core-contracts";

/** The owning activation pays its action; ordinary installation and rez costs remain due. */
export type InstallCorpRootFromFaceupArchivesEffectImplementation = {
  kind: "install_corp_root_from_faceup_archives";
  allowedTypes: readonly ["asset", "upgrade"];
  installPayment: "normal";
  optionalRez: "normal";
  visibility: "private_to_side";
};

/** One paid activation, sequential normal installations on a shared fort, then one draw batch. */
export type InstallHqUpgradesThenDrawEffectImplementation = {
  kind: "install_hq_upgrades_same_fort_then_draw";
  maxCards: number;
  drawCount: number;
  installPayment: "normal";
  visibility: "hidden_info_barrier";
};

/** An offer binds its exact consideration before the other side responds. */
export type NegotiatedExchangeEffectImplementation = {
  kind: "negotiated_exchange";
  minimumTargets: number;
  maximumTargets: number;
  visibility: "hidden_info_barrier";
} & (
  | {
      transfer:
        | "initiator_credits_to_responder"
        | "initiator_agenda_point_to_responder";
      consideration: "remove_installed_non_agenda";
    }
  | {
      transfer: "bank_credits_per_exposure_to_initiator";
      consideration: "expose_installed_corp_cards";
      creditsPerExposure: number;
    }
  | {
      transfer: "counterparty_credits_to_initiator";
      consideration:
        | "remove_bound_corp_virus_counters"
        | "remove_one_corp_bad_publicity";
    }
  | {
      transfer: "initiator_scored_points_to_responder";
      consideration: "trash_top_corp_rd_facedown";
      maximumTrash: number;
    }
);

export type CardEffectImplementation =
  | NegotiatedExchangeEffectImplementation
  | InstallHqUpgradesThenDrawEffectImplementation
  | CorpHandArchiveEffectImplementation
  | RepairMaintainedCardsEffectImplementation
  | { kind: "optional_free_maintenance"; visibility: "public" }
  | {
      kind: "optional_reveal_grip_hardware_for_reward";
      credits: number;
      drawCount: number;
      visibility: "hidden_info_barrier";
    }
  | InstallCorpRootFromFaceupArchivesEffectImplementation
  | GainCreditsEffectImplementation
  | {
      kind: "gain_runner_credits_per_last_corp_score";
      requiresSubtype: "asset";
      amountPerAgendaPoint: 3;
      maxPerRunnerTurn: 2;
      visibility: "public";
    }
  | {
      kind: "refresh_runner_stealth_credits_as_turn_start";
      visibility: "public";
    }
  | GainCreditsForRunnerTrashHistoryEffectImplementation
  | {
      kind: "gain_credits_per_runner_run_this_turn";
      amountPerRun: number;
      visibility: "public";
    }
  | AddBadPublicityEffectImplementation
  | AddBadPublicityFromFrameUpHistoryEffectImplementation
  | IncreaseTraceBaseStrengthEffectImplementation
  | FinishTraceUnsuccessfullyEffectImplementation
  | CancelSuccessfulTraceEffectImplementation
  | AddBadPublicityIfCancelledTraceHasNonTagEffectImplementation
  | DrawCardsEffectImplementation
  | {
      kind: "discard_from_grip";
      amount: number;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "runner_discard_then_corp_match";
      maximum: number;
      visibility: "hidden_info_barrier";
    }
  | LoseCreditsEffectImplementation
  | { kind: "forgo_runner_actions"; amount: number; visibility: "public" }
  | {
      kind: "trade_bad_publicity";
      mode: "corp_agenda_points" | "runner_gain_credits";
      visibility: "public";
    }
  | AddTagsEffectImplementation
  | RemoveTagsEffectImplementation
  | AvoidNextTagEffectImplementation
  | ReturnSourceToGripIfPaidEffectImplementation
  | AddCountersToSourceEffectImplementation
  | {
      kind: "mutate_chosen_runner_icebreaker_counter";
      counterType: "rip" | "breaker_strength_bonus";
      delta: -1 | 1;
      visibility: "public";
    }
  | AddCorpPurgeableRunnerVirusCounterEffectImplementation
  | { kind: "remove_one_public_virus_counter"; visibility: "public" }
  | { kind: "runner_choose_public_virus_counter"; visibility: "public" }
  | {
      kind: "corp_install_hq_in_sequence";
      count: 3;
      sameFortThenRoll?: never;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "corp_install_hq_in_sequence";
      count: 1;
      sameFortThenRoll: true;
      visibility: "hidden_info_barrier";
    }
  | DamageEffectImplementation
  | TraceEffectImplementation
  | MakeRunEffectImplementation
  | EndRunEffectImplementation
  | AlternateHostedCreditAtTurnStartEffectImplementation
  | AddHostedCreditsEffectImplementation
  | TakeHostedCreditsEffectImplementation
  | TransferHostedCreditsEffectImplementation
  | TrashSourceWhenEmptyEffectImplementation
  | GrantRunnerHardwareInstallActionEffectImplementation
  | GainActionsEffectImplementation
  | TrashSourceEffectImplementation
  | PayCreditsOrLoseGameEffectImplementation
  | UseBaseLinkEffectImplementation
  | {
      kind: "roll_die_for_base_link";
      dieFaces: 6;
      rewardCreditsOnAvoidTrace: 1;
      visibility: "public";
    }
  | IncreaseTraceLinkEffectImplementation
  | {
      kind: "shuffle_runner_pile";
      pile: "stack" | "heap";
      visibility: "hidden_info_barrier" | "public";
    }
  | PrivateLookEffectImplementation
  | { kind: "expose_concealed_runner_resource"; visibility: "public" }
  | ExposeInstalledCardEffectImplementation
  | ExposeInstalledCardsEffectImplementation
  | ExposeOutermostIceEachFortEffectImplementation
  | ShowHqAgendasForCreditsEffectImplementation
  | {
      kind: "install_faceup_heap_program";
      installDiscount: number;
      visibility: "public";
    }
  | SearchTrashToGripEffectImplementation
  | SearchStackToGripEffectImplementation
  | MoveTopTrashToGripEffectImplementation
  | MoveTopHostedProgramToGripEffectImplementation
  | SearchStackInstallEffectImplementation
  | {
      kind: "install_temporary_stack_connection";
      installCost: "free";
      shuffleAfterwards: true;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "uninstall_programs_search_stack_install";
      uninstallCount: 2;
      installCreditsRestrictedToSelectedProgram: 2;
      visibility: "hidden_info_barrier";
    }
  | ChooseStackOrTrashProgramInstallEffectImplementation
  | LookTopStackShowToCorpThenInstallMatchingEffectImplementation
  | LookTopStackTakeMatchingEffectImplementation
  | LookTopStackTakeOneArrangeRestEffectImplementation
  | TrashOwnInstalledCardsForCreditsEffectImplementation
  | TrashCardsFromGripForCreditsEffectImplementation
  | ShuffleGripTrashAndStackThenDrawEffectImplementation
  | MarkPrearrangedDropEffectImplementation
  | MarkNextAgendaAccessAgendaPointEffectImplementation
  | ScoreSourceAsAgendaEffectImplementation
  | MakeRunEachDataFortSequenceEffectImplementation
  | PayRezCostToTrashRezzedIceEffectImplementation
  | TrashRezzedIceOnLastSuccessfulRunFortEffectImplementation
  | TrashUnrezzedIceEffectImplementation
  | CorpChoiceRezOrTrashIceEffectImplementation
  | CorpChoiceDerezLastRezzedBlackIceOrBadPublicityEffectImplementation
  | GainCreditsPerAdvancementCounterOnSourceEffectImplementation
  | AddCounterToAllInstalledRunnerIcebreakersEffectImplementation
  | GainRunnerEventAgendaPointEffectImplementation
  | GainRunnerEventAgendaPointIfLiberatedAgendaSubtypeEffectImplementation
  | ShuffleSourceIntoCorpRdEffectImplementation
  | TrashCorpInstalledCardsInSourceServerEffectImplementation
  | CorpRandomDiscardFromHqEffectImplementation
  | CorpDiscardHqWithRetainPaymentEffectImplementation
  | DerezRezzedBlackIceEffectImplementation
  | AddCurrentEncounterAdditionalSubroutineEffectImplementation
  | AddCurrentRunAccessCountEffectImplementation
  | PassCurrentEncounteredIceEffectImplementation
  | StartRunnerHardwareInstallBundleEffectImplementation
  | StartRunnerProgramInstallActionBundleEffectImplementation
  | DistributeAdvancementCountersEffectImplementation
  | MoveAdvancementCountersEffectImplementation
  | GainTemporaryCorpCreditsEffectImplementation
  | GainTemporaryCorpRunCreditsEffectImplementation
  | GainTemporaryTraceCreditsEffectImplementation
  | RemoveSameFortAdvancementCountersForRunCreditsEffectImplementation
  | CopySameFortIceSubroutineForRunEffectImplementation
  | TrashOwnRezzedIceForCreditsEffectImplementation
  | FreeRezInstalledIceWithCountersEffectImplementation
  | { kind: "redistribute_installed_corp_ice"; maximumIce: number; rezReduction: number; visibility: "hidden_info_barrier" }
  | RezInstalledIceWithCreditReductionEffectImplementation
  | ReplaceFortCardsFromHqEffectImplementation
  | DoubleChosenIceStrengthUntilEndOfTurnEffectImplementation
  | AddCurrentEncounterIceStrengthEffectImplementation
  | PrepareIceEncounterStrengthEffectImplementation
  | RemoveIceCountersEffectImplementation
  | IgnoreRunnerIceStrengthReductionsEffectImplementation;

/** The owning action pays its ordinary costs; target repair actions are omitted. */
export type RepairMaintainedCardsEffectImplementation = {
  kind: "repair_maintained_cards";
  minTargets: 1 | 2;
  /** After exactly two selected installations were restored, offer one free strain removal. */
  optionalIceRepairAfterTwo?: true;
  alternativeIceRepair?: { counterType: "strain"; maxCounters: number };
  maxTargets: 1 | 2;
  excludeSource: boolean;
  payment:
    | { kind: "fixed_per_target"; credits: number; modifiers: "ignore" }
    | {
        kind: "printed_repair_credits";
        reductionPerTarget: number;
        minimumPerTarget: number;
        modifiers: "ignore";
      };
  visibility: "public";
};

export type CorpHandArchiveEffectImplementation =
  | {
      kind: "corp_rd_top_reorder_then_draw";
      maxLookCount: number;
      drawCount: number;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "corp_draw_then_discard";
      drawCount: number;
      discardCount: number;
      /** Nonnegative credits, once per actual discard batch containing ICE. */
      iceDiscardCreditBonus?: number;
      visibility: "hidden_info_barrier";
    }
  | {
      /** A required HQ choice, then ordinary income, then an optional draw count. */
      kind: "corp_discard_then_gain_draw";
      target: "any_hq_card" | "ice_in_hq";
      gainCredits: number;
      drawCount: number;
      visibility: "hidden_info_barrier";
    }
  | {
      kind: "corp_faceup_archives_card_to_rd_bottom";
      excludeAgendas: true;
      visibility: "hidden_info_barrier";
    };

export type GainCreditsEffectImplementation = {
  kind: "gain_credits";
  recipient: "controller" | "runner" | "corp";
  amount: number;
  condition?:
    | {
        kind: "controller_has_installed_unrezzed_ice";
        /** Unspecified: the printed amount is an optional additional gain. */
        amountIfMet?: number;
      }
    | { kind: "per_installed_runner_resource_subtype"; subtype: string }
    | { kind: "controller_completed_normal_maintenance"; amountIfMet: number }
    | {
        kind: "controller_credits_at_most";
        maximumCredits: number;
        amountIfMet: number;
      };
  visibility: EventVisibilityClass;
};

export type GainCreditsForRunnerTrashHistoryEffectImplementation = {
  kind: "gain_credits_for_runner_trash_history";
  recipient: "controller";
  advertisementAmount: number;
  transactionsAmount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type AddBadPublicityEffectImplementation = {
  kind: "add_bad_publicity";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
  sourceVisibility?: "public" | "redacted";
};

export type AddBadPublicityFromFrameUpHistoryEffectImplementation = {
  kind: "add_bad_publicity_from_frame_up_history";
  baseAmount: 1;
  additionalAmount: 1;
  visibility: Extract<EventVisibilityClass, "public">;
};

/** A paid contribution to this trace, independent of subsequent source activity. */
export type IncreaseTraceBaseStrengthEffectImplementation = {
  kind: "increase_trace_base_strength";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

/** Final unsuccessful result in the dedicated pre-payment begin window.
 * Only this named automatic-result family is explicitly overridden. */
export type FinishTraceUnsuccessfullyEffectImplementation = {
  kind: "finish_trace_unsuccessfully";
  priorityOver: "trace_attempts_auto_success_add_tag";
  visibility: Extract<EventVisibilityClass, "public">;
};

/** Cancels the current successful trace effect in its dedicated timing window. */
export type CancelSuccessfulTraceEffectImplementation = {
  kind: "cancel_successful_trace_effect";
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

/**
 * A consequence of cancelling the current trace, evaluated against that
 * trace's declarative success effect rather than against a card identity.
 */
export type AddBadPublicityIfCancelledTraceHasNonTagEffectImplementation = {
  kind: "add_bad_publicity_if_cancelled_trace_has_non_tag_effect";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type GainCreditsPerAdvancementCounterOnSourceEffectImplementation = {
  kind: "gain_credits_per_advancement_counter_on_source";
  recipient: "controller" | "corp";
  amountPerCounter: number;
  visibility: EventVisibilityClass;
};

export type AddCounterToAllInstalledRunnerIcebreakersEffectImplementation = {
  kind: "add_counter_to_all_installed_runner_icebreakers";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
} & (
  | {
      counterType: Extract<
        CounterType,
        "militech" | "pattel" | "breaker_strength_penalty"
      >;
      counterEffect: {
        kind: "icebreaker_strength_modifier_per_counter";
        amountPerCounter: number;
      };
    }
  | { counterType: Extract<CounterType, "rip">; counterEffect?: never }
);

export type AddCorpPurgeableRunnerVirusCounterEffectImplementation = {
  kind: "add_corp_purgeable_runner_virus_counter";
  counterType: Extract<PurgeableRunnerVirusCounterType, "pipe">;
  amount: 1;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type ShuffleSourceIntoCorpRdEffectImplementation = {
  kind: "shuffle_source_into_corp_rd";
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type TrashCorpInstalledCardsInSourceServerEffectImplementation = {
  kind: "trash_corp_installed_cards_in_source_server";
  include: "root_and_ice";
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type GainRunnerEventAgendaPointEffectImplementation = {
  kind: "gain_runner_event_agenda_point";
  amount: 1;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type GainRunnerEventAgendaPointIfLiberatedAgendaSubtypeEffectImplementation =
  {
    kind: "gain_runner_event_agenda_point_if_liberated_agenda_subtype";
    subtype: "black_ops";
    amount: 1;
    visibility: Extract<EventVisibilityClass, "public">;
  };

export type CorpRandomDiscardFromHqEffectImplementation = {
  kind: "corp_random_discard_from_hq";
  count: number;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type CorpDiscardHqWithRetainPaymentEffectImplementation = {
  kind: "corp_discard_hq_with_retain_payment";
  retainCostPerCard: number;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type DerezRezzedBlackIceEffectImplementation = {
  kind: "derez_rezzed_black_ice";
  target: "chosen_rezzed_black_ice";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type AddCurrentEncounterAdditionalSubroutineEffectImplementation = {
  kind: "add_current_encounter_additional_subroutine";
  target: "encountered_ice_self";
  append: "after_existing";
  subroutine: CardSubroutineImplementation;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type AddCurrentRunAccessCountEffectImplementation = {
  kind: "add_current_run_access_count";
  server: Extract<ServerId, "hq" | "rd">;
  amount: number;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type PassCurrentEncounteredIceEffectImplementation = {
  kind: "pass_current_encountered_ice";
  subtypeRequired?: "ap";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type StartRunnerHardwareInstallBundleEffectImplementation = {
  kind: "start_runner_hardware_install_bundle";
  limit: number;
  singleInstallDiscount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type StartRunnerProgramInstallActionBundleEffectImplementation = {
  kind: "start_runner_program_install_action_bundle";
  allowedActionKind: "install_program";
  mayStopEarly: true;
  visibility: Extract<EventVisibilityClass, "public">;
} & (
  | { actionCount: 5; temporaryCredit: 1 }
  | { actionCount: 3; temporaryCredit: 0 }
);

export type DistributeAdvancementCountersEffectImplementation =
  AdvancementDistributionParameters & {
    kind: "distribute_advancement_counters";
    target: "installed_advanceable_cards";
    visibility: Extract<EventVisibilityClass, "public">;
  };

export type MoveAdvancementCountersEffectImplementation = {
  kind: "move_advancement_counters";
  source: "chosen_card" | "source_card";
  target: "chosen_installed_advanceable_card";
  maxAmount: number | "all";
  minimumAmount?: 0 | 1;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type GainTemporaryCorpCreditsEffectImplementation = {
  kind: "gain_temporary_corp_credits";
  recipient: "corp";
  amount: number;
  usableFor: "install_or_rez";
  cleanup: "end_of_turn";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type GainTemporaryCorpRunCreditsEffectImplementation = {
  kind: "gain_temporary_corp_run_credits";
  recipient: "corp";
  amount: number;
  usableFor: "corp_costs_during_this_run";
  cleanup: "run_end";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type GainTemporaryTraceCreditsEffectImplementation = {
  kind: "gain_temporary_trace_credits";
  recipient: "corp";
  amount: number;
  usableFor: "unrestricted_during_current_trace";
  cleanup: "trace_end";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type RemoveSameFortAdvancementCountersForRunCreditsEffectImplementation =
  {
    kind: "remove_same_fort_advancement_counters_for_run_credits";
    creditsPerCounter: number;
    maxAmount: "all";
    cleanup: "run_end";
    visibility: Extract<EventVisibilityClass, "public">;
  };

export type CopySameFortIceSubroutineForRunEffectImplementation = {
  kind: "copy_same_fort_ice_subroutine_for_run";
  target: "chosen_same_fort_ice_subroutine";
  append: "immediately_after_original";
  cleanup: "run_end";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type TrashOwnRezzedIceForCreditsEffectImplementation = {
  kind: "trash_own_rezzed_ice_for_credits";
  target: "chosen_own_rezzed_ice";
  gainCredits: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type FreeRezInstalledIceWithCountersEffectImplementation = {
  kind: "free_rez_installed_ice_with_counters";
  target: "chosen_installed_ice";
  counterType: Extract<CounterType, "kludge" | "term">;
  amount:
    | { kind: "bounded_x_by_rez_cost_min_one" }
    | { kind: "chosen_x_min_one" }
    | { kind: "target_rez_cost" };
  lifecycle:
    | "remove_one_counter_start_corp_turn_trash_on_last"
    | "rent_to_own_start_corp_turn";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type RezInstalledIceWithCreditReductionEffectImplementation = {
  kind: "rez_installed_ice_with_credit_reduction";
  target: "chosen_own_unrezzed_installed_ice";
  reduction: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type ReplaceFortCardsFromHqEffectImplementation = {
  kind: "replace_source_fort_cards_from_hq";
  include: "root";
  installCost: "free";
  rezTiming: "after_last_ice_or_unprotected_run_declaration";
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type DoubleChosenIceStrengthUntilEndOfTurnEffectImplementation = {
  kind: "double_chosen_ice_strength_until_end_of_turn";
  target: "chosen_installed_ice";
  maxStrength: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

/** One installed source binds one ICE until its first encounter in the next run. */
export type PrepareIceEncounterStrengthEffectImplementation = {
  kind: "prepare_ice_encounter_strength";
  target: "chosen_installed_ice";
  amount: number;
  exposeUnrezzed: boolean;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type AddCurrentEncounterIceStrengthEffectImplementation = {
  kind: "add_current_encounter_ice_strength";
  target: "encountered_ice_on_source_fort" | "encountered_ice";
  amount: number;
  expires: "encounter_end";
  encounterEndCounter?: {
    counterType: Extract<CounterType, "strain">;
    amount: number;
    counterEffect: {
      kind: "ice_strength";
      amountPerCounter: number;
      minimumStrength: 0;
    };
  };
  visibility: Extract<EventVisibilityClass, "public">;
};

export type RemoveIceCountersEffectImplementation = {
  kind:
    | "remove_all_counters_from_source_ice"
    | "remove_all_counters_from_own_same_fort_ice"
    | "remove_all_counters_from_own_ice";
  /** One target unless the card explicitly allows a pair. Always at least one. */
  maxTargets?: 1 | 2;
  counterType: Extract<CounterType, "strain">;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type IgnoreRunnerIceStrengthReductionsEffectImplementation = {
  kind: "ignore_runner_ice_strength_reductions";
  target: "encountered_ice_on_source_fort";
  expires: "encounter_end";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type DrawCardsEffectImplementation = {
  kind: "draw_cards";
  deckEnd?: "bottom";
  condition?: { kind: "corp_has_installed_overloaded_card" };
  recipient: "controller" | "runner" | "corp";
  amount: number;
  visibility: EventVisibilityClass;
};

export type ExposeInstalledCardEffectImplementation = {
  kind: "expose_installed_card";
  target: "chosen_installed_corp_card";
  scope: "inside_data_fort" | "any_installed";
  cardType?: "ice";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type ExposeInstalledCardsEffectImplementation = {
  kind: "expose_installed_cards";
  targets: "chosen_installed_corp_cards";
  scope?:
    | "any_installed"
    | "single_data_fort"
    | "all_ice_single_fort"
    | "one_card_each_of_distinct_forts";
  min: number;
  max: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type ExposeOutermostIceEachFortEffectImplementation = {
  kind: "expose_outermost_ice_each_fort";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type ShowHqAgendasForCreditsEffectImplementation = {
  kind: "show_hq_agendas_for_credits";
  creditPerAgenda: number;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type SearchTrashToGripEffectImplementation = {
  kind: "search_trash_to_grip";
  filter: "program" | "faceup_program" | "any_card";
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type SearchStackToGripEffectImplementation = {
  kind: "search_stack_to_grip";
  filter:
    | "program"
    | "non_icebreaker_program"
    | "hardware"
    | "cyberpunk_resource"
    | "resource"
    | "any_card";
  selectionCount?: number;
  optional?: true;
  /** Offer only the found program/hardware for a normal, optional clickless install. */
  installFoundCard?: true;
  distinctTitleLimit?: number;
  revealToCorp: boolean;
  shuffleAfterwards: true;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type MoveTopTrashToGripEffectImplementation = {
  kind: "move_top_trash_to_grip";
  recipient: "runner";
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type MoveTopHostedProgramToGripEffectImplementation = {
  kind: "move_top_hosted_program_to_grip";
  recipient: "runner";
  host: "source";
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type SearchStackInstallEffectImplementation = {
  kind: "search_stack_install";
  filter: "program";
  installCost: "normal" | "free";
  shuffleAfterwards: true;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type ChooseStackOrTrashProgramInstallEffectImplementation = {
  kind: "choose_stack_or_trash_program_install";
  installCost: "free";
  shuffleStackAfterwards: true;
  returnInstalledCardToGripAtEndOfTurn: true;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type LookTopStackShowToCorpThenInstallMatchingEffectImplementation = {
  kind: "look_top_stack_show_to_corp_then_install_matching";
  count: 5;
  allowedTypes: readonly Extract<CardType, "program">[];
  installCost: "free";
  trashSourceIfInstalled: true;
  shuffleAfterwards: true;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type LookTopStackTakeMatchingEffectImplementation = {
  kind: "look_top_stack_take_matching";
  count: number;
  allowedTypes: readonly Extract<
    CardType,
    "program" | "event" | "hardware" | "resource"
  >[];
  costPerTaken: number;
  revealTakenToCorp: true;
  /** false: put the inspected remainder on the stack bottom in controller order. */
  shuffleRemainder: boolean;
  /** Optional independent cap, before the affordability limit. */
  maxTaken?: number;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type LookTopStackTakeOneArrangeRestEffectImplementation = {
  kind: "look_top_stack_take_one_arrange_rest";
  count: 5;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type TrashOwnInstalledCardsForCreditsEffectImplementation = {
  kind: "trash_own_installed_cards_for_credits";
  target: "chosen_installed_runner_cards";
  min: 0 | 1;
  max: "any";
  gainPerTrashed: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type TrashCardsFromGripForCreditsEffectImplementation = {
  kind: "trash_cards_from_grip_for_credits";
  target: "chosen_runner_grip_cards";
  max: number;
  gainPerTrashed: number;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type ShuffleGripTrashAndStackThenDrawEffectImplementation = {
  kind: "shuffle_grip_trash_and_stack_then_draw";
  drawCount: number;
  removePlayedCardFromGame: true;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type LoseCreditsEffectImplementation = {
  kind: "lose_credits";
  recipient: "controller" | "runner" | "corp";
  amount?: number;
  mode?: "amount" | "all";
  visibility: EventVisibilityClass;
};

export type AddTagsEffectImplementation = {
  kind: "add_tags";
  recipient: "runner";
  amount: number;
  visibility: EventVisibilityClass;
};

export type RemoveTagsEffectImplementation = {
  kind: "remove_tags";
  recipient: "runner";
  mode: "amount" | "up_to_amount" | "all";
  amount?: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type AvoidNextTagEffectImplementation = {
  kind: "avoid_next_tag";
  recipient: "runner";
  amount: 1;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type ReturnSourceToGripIfPaidEffectImplementation = {
  kind: "return_source_to_grip_if_paid";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type AddCountersToSourceEffectImplementation = {
  kind: "add_counters_to_source";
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
  >;
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type DamageEffectImplementation = {
  kind: "damage";
  recipient: "runner";
  damageType: Extract<DamageType, "meat" | "net" | "core">;
  amount: number;
  preventable: boolean;
  visibility: EventVisibilityClass;
};

export type CardTraceSuccessEffectImplementation =
  | {
      kind: "lose_credits";
      recipient: "runner";
      amount: number;
      visibility: EventVisibilityClass;
    }
  | {
      kind: "add_tags";
      recipient: "runner";
      amount: number;
      visibility: EventVisibilityClass;
    }
  | {
      kind: "add_tags_by_trace_margin_over_runner_link";
      recipient: "runner";
      visibility: EventVisibilityClass;
    }
  | {
      kind: "add_counter";
      recipient: "runner";
      counterType: Extract<
        CounterType,
        "trace_tag_counter" | "baskerville" | "cerberus" | "mastiff"
      >;
      amount: number;
      visibility: EventVisibilityClass;
    }
  | {
      kind: "end_run";
      visibility: EventVisibilityClass;
    }
  | {
      kind: "trash_hardware";
      target: "installed_runner_hardware";
      visibility: EventVisibilityClass;
    }
  | {
      kind: "unpreventable_meat_damage";
      recipient: "runner";
      amount: number;
      visibility: EventVisibilityClass;
    }
  | {
      kind: "preventable_damage";
      recipient: "runner";
      damageType: Extract<DamageType, "net" | "core">;
      amount: number;
      visibility: EventVisibilityClass;
    }
  | {
      kind: "runner_run_lock_until_action_paid";
      amount: number;
      visibility: EventVisibilityClass;
    }
  | {
      kind: "trash_program";
      target: "installed_runner_program";
      visibility: EventVisibilityClass;
    }
  | {
      kind: "trash_runner_resource_and_add_tag";
      target: "runner_resource_installed_last_turn";
      visibility: EventVisibilityClass;
    };

export type TraceEffectImplementation = {
  kind: "trace";
  traceLimit: number;
  /** Evaluated at this effect, never as a restriction on playing the card. */
  condition?:
    | { kind: "runner_attempted_run_last_turn"; minimumRuns: number }
    | { kind: "corp_has_installed_ice_with_strain" };
  /** A separate decision before the ordinary trace lifecycle; must be the final effect. */
  optional?: true;
  additionalPlayCostPerTraceLimitPointAboveZero?: number;
  onSuccess: readonly CardTraceSuccessEffectImplementation[];
  onFailure?: readonly CardTraceSuccessEffectImplementation[];
  visibility: EventVisibilityClass;
};

export type MakeRunEffectImplementation = {
  kind: "make_run";
  target:
    | {
        kind: "central_server";
        server: Extract<ServerId, "hq" | "rd" | "archives">;
      }
    | {
        kind: "chosen_server";
        remoteOnly?: true;
        allowedServers?: readonly Extract<ServerId, "hq" | "rd" | "archives">[];
      };
  accessCount?: number;
  successfulRunMustMatchChosenTarget?: true;
  successfulRunAllowedServers?: readonly Extract<
    ServerId,
    "hq" | "rd" | "archives"
  >[];
  encounterIceStrengthDelta?: number;
  setEncounterIceBaseStrengthToZeroForChosenSubtype?: true;
  ignoreApSubroutinesAndNetCoreDamage?: true;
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
  /** Independent, once-only reward before constructing the breach. */
  successfulRunArchiveService?: import("@netgrid/shared").ArchiveServiceRule;
  successfulRunBeforeAccessCreditGain?: number;
  /** Optional free install from the stack before access, capped at the printed hardware price. */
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
  visibility: EventVisibilityClass;
};

export type CardBadPublicityRunAftermathImplementation =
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
    }
  | {
      kind: "trashed_card_subtype_during_run";
      badPublicityPerTrashedCardSubtype: {
        subtype: "advertisement";
        amount: number;
      };
    };

export type EndRunEffectImplementation = {
  kind: "end_run";
  successful: boolean;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type PayRezCostToTrashRezzedIceEffectImplementation = {
  kind: "pay_rez_cost_to_trash_rezzed_ice";
  target: "chosen_rezzed_ice";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type MarkPrearrangedDropEffectImplementation = {
  kind: "mark_next_agenda_access_credit_gain";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type MarkNextAgendaAccessAgendaPointEffectImplementation = {
  kind: "mark_next_agenda_access_agenda_point";
  amount: 1;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type ScoreSourceAsAgendaEffectImplementation = {
  kind: "score_source_as_agenda";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type MakeRunEachDataFortSequenceEffectImplementation = {
  kind: "make_run_each_data_fort_sequence";
  onAllSuccessful: "gain_runner_event_agenda_point";
  onAnyUnsuccessful: "forgo_next_action";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type TrashRezzedIceOnLastSuccessfulRunFortEffectImplementation = {
  kind: "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags";
  tagAmount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type TrashUnrezzedIceEffectImplementation = {
  kind: "trash_unrezzed_ice";
  target: "chosen_unrezzed_ice";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CorpChoiceRezOrTrashIceEffectImplementation = {
  kind: "corp_choice_rez_or_trash_ice";
  target: "chosen_installed_ice";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CorpChoiceDerezLastRezzedBlackIceOrBadPublicityEffectImplementation =
  {
    kind: "corp_choice_derez_last_rezzed_black_ice_or_bad_publicity";
    badPublicity: 2;
    visibility: Extract<EventVisibilityClass, "public">;
  };

export type PrivateLookEffectImplementation = {
  kind: "private_look";
  zone: Extract<ServerId, "rd" | "hq"> | "runner_stack";
  count: number | "all";
  /** Replace the entire successful run breach, only in its access-start window. */
  insteadOfAccess?: true;
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

/** Exactly one public bit alternates between its source and the controller's pool. */
export type AlternateHostedCreditAtTurnStartEffectImplementation = {
  kind: "alternate_hosted_credit_at_turn_start";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type AddHostedCreditsEffectImplementation = {
  // Hosted credits currently model public on-card bits only; this is not a
  // named-counter, virus-counter, or advancement-counter abstraction.
  kind: "add_hosted_credits";
  target: "source";
  amount: number;
  /** Multiply amount by complete groups in the controller pool after all costs. */
  perControllerCredits?: number;
  visibility: EventVisibilityClass;
};

export type TakeHostedCreditsEffectImplementation = {
  kind: "take_hosted_credits";
  source: "source";
  recipient: "controller";
  amount?: number;
  mode?: "up_to_amount_if_available" | "all" | "chosen_up_to_amount";
  visibility: EventVisibilityClass;
};

export type TransferHostedCreditsEffectImplementation = {
  kind: "transfer_hosted_credits";
  direction: "controller_to_source" | "source_to_controller";
  amount: {
    kind: "x_value";
    min: 1;
  };
  visibility: Extract<EventVisibilityClass, "public">;
};

export type TrashSourceWhenEmptyEffectImplementation = {
  kind: "trash_source_when_empty";
  source: "source";
  visibility: EventVisibilityClass;
};

export type GrantRunnerHardwareInstallActionEffectImplementation = {
  kind: "grant_runner_hardware_install_action";
  visibility: Extract<EventVisibilityClass, "public">;
};

export type GainActionsEffectImplementation = {
  kind: "gain_actions";
  recipient: "controller" | "runner" | "corp";
  amount: number;
  sourceBoundUntilUsed?: boolean;
  visibility: EventVisibilityClass;
};

export type TrashSourceEffectImplementation = {
  kind: "trash_source";
  /** Explicit rules trash, never a preventable/card-trash offer. */
  preventable?: false;
  visibility: EventVisibilityClass;
};

export type PayCreditsOrLoseGameEffectImplementation = {
  kind: "pay_credits_or_lose_game";
  payer: "controller" | "runner" | "corp";
  amount: number;
  loseSide: "controller" | "runner" | "corp";
  reason: "source_left_play";
  visibility: EventVisibilityClass;
};

export type UseBaseLinkEffectImplementation = {
  kind: "use_base_link";
  baseLink: number;
  rewardCreditsOnAvoidTrace?: number;
  visibility: EventVisibilityClass;
};

export type IncreaseTraceLinkEffectImplementation = {
  kind: "increase_trace_link";
  amount: number;
  rewardCreditsOnAvoidTrace?: number;
  visibility: EventVisibilityClass;
};
