/**
 * Defines serializable cost, strength, prevention, trace, and encounter modifiers.
 *
 * This module is declarative only: it must not execute effects, query
 * GameState, or contain concrete card IDs.
 */
import type {
  CardType,
  CardDefinitionId,
  CounterType,
  DamageType,
  EventVisibilityClass,
  ServerId,
  Side,
  MaintenanceEntryCostDefinition,
} from "@netgrid/shared";
import type {
  CardAccessZone,
  CardSubroutineImplementation,
} from "./definition-core-contracts";
import type {
  AddCurrentEncounterIceStrengthEffectImplementation,
  CardTraceSuccessEffectImplementation,
} from "./definition-effect-contracts";
import type { CapabilityKey } from "../capability-identity";

export type CardPrintedDamageAmount =
  | number
  | {
      kind: "derived";
      source: "relative_ice_dynamic_damage";
      ownerCapabilityKey: CapabilityKey;
    };

export type CardRezCostModifierImplementation = {
  kind: "rez_cost";
  operation: "reduce";
  amount: number;
  visibility: EventVisibilityClass;
} & (
  | {
      activeWhile: "rezzed";
      sourceZone: "corp_root";
      appliesTo: {
        cardType: "ice" | "asset" | "upgrade";
        subtype?: string;
        selectedSubtypeAsSource?: true;
        sameServerAsSource?: boolean;
        noRezzedIceWithSamePrintedName?: never;
      };
    }
  | {
      activeWhile: "scored";
      sourceZone: "corp_scored_agenda";
      appliesTo: {
        cardType: "ice";
        selectedSubtypeAsSource?: never;
        sameServerAsSource?: never;
      } & (
        | { subtype: string; noRezzedIceWithSamePrintedName?: true }
        | { subtype?: never; noRezzedIceWithSamePrintedName: true }
      );
    }
);

export type CardRunnerInstallCostModifierImplementation =
  | {
      kind: "runner_install_cost";
      operation: "reduce";
      amount: number;
      activeWhile: "installed";
      sourceZone: "runner_installed";
      appliesTo:
        | {
            cardType: "program";
            fromZone: "grip";
            oncePerOwnTurnFirstInstall?: true;
          }
        | {
            cardType: "hardware";
            requiredSubtype: string;
            excludedSubtype?: string;
          };
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "runner_install_cost";
      operation: "increase";
      amount: number;
      activeWhile: "rezzed";
      sourceZone: "corp_root";
      appliesTo: { cardType: "resource"; runnerTagged: true };
      visibility: Extract<EventVisibilityClass, "public">;
    };

export type CardBasicAdvanceCostModifierImplementation = {
  kind: "basic_advance_cost";
  operation: "reduce";
  amount: number;
  firstActionsPerTurn: number;
  hostedCreditCapacity?: number;
  activeWhile: "rezzed";
  sourceZone: "corp_root";
  visibility: "public";
};

export type CardMaintenanceRepairCostModifierImplementation = {
  kind: "maintenance_repair_cost";
  operation: "reduce";
  amount: number;
  minimum: number;
  target: "other_own_installed_cards";
  activeWhile: "installed";
  sourceZone: "runner_installed";
  appliesTo: { side: "runner"; repairAction: "normal"; cardType?: never };
  visibility: "public";
};

export type CardInstallCostModifierImplementation = {
  kind: "install_cost";
  operation: "increase" | "reduce";
  amount: number;
  activeWhile: "installed" | "rezzed";
  sourceZone: "corp_root" | "runner_installed";
  visibility: EventVisibilityClass;
  appliesTo: {
    side: Extract<Side, "corp">;
    cardType: Extract<CardType, "ice">;
    sameServerAsSource?: boolean;
    selectedServerAsSource?: boolean;
  };
};

export type CardNewDataFortCreationLockModifierImplementation = {
  corpTrashSourceCannotBePrevented: true;
  kind: "new_data_fort_creation_lock";
  activeWhile: "installed";
  sourceZone: "runner_installed";
  side: Extract<Side, "corp">;
  visibility: Extract<EventVisibilityClass, "public">;
  blocks: "corp_new_remote_installs";
  corpTrashSourceCost: {
    clicks: 1;
    credits: number;
  };
};

export type CardStealCostModifierImplementation = {
  kind: "steal_cost";
  operation: "increase";
  amount: number;
  activeWhile: "rezzed";
  sourceZone: "corp_root";
  side: Extract<Side, "corp">;
  visibility: EventVisibilityClass;
  appliesTo: {
    cardType: Extract<CardType, "agenda">;
  };
  sameServerAsSource: true;
  persistsForCurrentAccessIfSourceTrashed: true;
};

export type CardSelfStealCostImplementation = {
  kind: "current_access_self_steal_cost";
  amount: number;
  sourceZones: readonly CardAccessZone[];
  ignoreIfAccessedFrom?: readonly CardAccessZone[];
  visibility: Extract<EventVisibilityClass, "hidden_info_barrier">;
};

export type CardIceStrengthModifierImplementation = {
  kind: "ice_strength";
  operation: "increase" | "reduce";
  amount: number;
  activeWhile: "installed" | "rezzed" | "scored";
  sourceZone:
    | "runner_installed"
    | "corp_root"
    | "corp_installed"
    | "corp_scored_agenda";
  visibility: EventVisibilityClass;
  duringBoundTemporaryEncounter?: true;
  appliesTo: {
    side: Extract<Side, "corp">;
    cardType: Extract<CardType, "ice">;
    subtype?: string;
    sameServerAsSource?: boolean;
    encounteredOnly?: boolean;
    sourceCardOnly?: boolean;
    /** Requires a nonempty effective sequence consisting entirely of trace subroutines. */
    subroutineComposition?: "all_trace";
    /** Uses installed ICE order, including unrezzed and unidentified ICE. */
    position?: "outermost" | "innermost" | "only";
  };
  repeat?:
    | {
        kind: "for_each_installed_ice";
        scope: "outside_source_same_server";
        excludeSource: true;
      }
    | {
        kind: "for_each_runner_icebreaker_counter";
        counterType: Extract<CounterType, "rip">;
      };
};

/** Recomputed continuously, including temporary encounters and hosted programs. */
export type CardIcebreakerStrengthModifierImplementation = {
  kind: "icebreaker_strength";
  operation: "increase";
  amount: number;
  activeWhile: "installed";
  sourceZone: "runner_installed";
  target:
    | "own_active_installed_icebreakers"
    | "source_active_installed_icebreaker";
  condition:
    | {
        kind: "encountered_ice_counter_at_least";
        counterType: Extract<CounterType, "strain">;
        minimum: number;
      }
    | {
        kind: "installed_card_this_turn";
        cardType: Extract<CardType, "hardware" | "program" | "resource">;
        /** Award to this active source per completed install, not retroactively. */
        triggerPerInstallation?: true;
      };
  visibility: "public";
};

export type CardAdditionalSubroutineModifierImplementation = {
  kind: "additional_subroutine";
  activeWhile: "rezzed";
  sourceZone: "corp_root" | "corp_installed";
  visibility: EventVisibilityClass;
  appliesTo: {
    side: Extract<Side, "corp">;
    cardType: Extract<CardType, "ice">;
    subtype?: string;
    subtypeAnyOf?: readonly string[];
    sourceCardOnly?: boolean;
    sameServerAsSource?: boolean;
  };
  append: "after_existing";
  subroutine: CardSubroutineImplementation;
  repeat?: {
    kind: "for_each_rezzed_installed_ice";
    scope: "outside_source_same_server";
    subtypeMatch: "effective_current_subtypes";
    subtypeAnyOf: readonly string[];
    excludeSource: true;
  };
};

/** Recomputed continuously from the scored source and current ICE counters. */
export type CardConditionalSubroutineModifierImplementation = {
  kind: "conditional_subroutine";
  activeWhile: "scored";
  sourceZone: "corp_scored_agenda";
  target: "own_rezzed_active_ice";
  counterType: "strain";
  minimumCounters: 1;
  append: "after_all_other";
  subroutine: { kind: "end_the_run" };
  visibility: "public";
};

export type CardScoredRunStartTagTollModifier = {
  kind: "scored_run_start_tag_toll";
  operation: "pay_or_end_run";
  activeWhile: "scored";
  sourceZone: "corp_scored_agenda";
  creditsPerTag: 1;
  visibility: "public";
};

export type CardHandSizeModifierImplementation = {
  kind: "hand_size";
  operation: "increase" | "decrease";
  amount: number;
  activeWhile: "installed" | "scored" | "rezzed";
  sourceZone: "runner_installed" | "corp_scored_agenda" | "corp_root";
  side: "runner" | "corp";
  visibility: EventVisibilityClass;
};

export type CardMemoryUnitsModifierImplementation = {
  kind: "memory_units";
  operation: "increase";
  amount: number;
  activeWhile: "installed";
  sourceZone: "runner_installed";
  side: "runner";
  visibility: EventVisibilityClass;
};

export type CardAgendaDifficultyModifierImplementation = {
  kind: "agenda_difficulty";
  operation: "increase" | "reduce";
  amount: number;
  activeWhile: "installed" | "scored" | "rezzed";
  sourceZone: "runner_installed" | "corp_scored_agenda" | "corp_root";
  side: "corp";
  visibility: EventVisibilityClass;
  appliesTo: {
    cardType: Extract<CardType, "agenda">;
    subtype?: string;
    sameServerAsSource?: boolean;
    /** A real, previously completed Corp score of this exact agenda title. */
    corpScoredSameTitle?: true;
  };
};

export type CardTrashCostModifierImplementation = {
  kind: "trash_cost";
  amount: number;
  visibility: EventVisibilityClass;
  appliesTo: {
    cardType: Extract<CardType, "asset" | "upgrade">;
  };
  /** Omitted: other installed cards only. Stored cards retain their physical
   * HQ/R&D/Archives origin; the attacked fort is not a substitute. */
  targetScope?: "installed" | "stored_and_installed";
  includeSource?: boolean;
} & (
  | {
      operation: "increase";
      activeWhile: "rezzed";
      sourceZone: "corp_root";
      side: "corp";
      sameServerAsSource: true;
      persistsUntilRunEndIfSourceTrashed?: boolean;
    }
  | {
      operation: "increase";
      activeWhile: "rezzed";
      sourceZone: "corp_root";
      side: "corp";
      sameServerAsSource: false;
      appliesTo: { cardType: "asset" };
      targetScope: "stored_and_installed";
      persistsUntilRunEndIfSourceTrashed?: never;
    }
  | {
      operation: "decrease";
      activeWhile: "installed";
      sourceZone: "runner_installed";
      side: "runner";
      sameServerAsSource: false;
      targetScope: "stored_and_installed";
      includeSource?: never;
      persistsUntilRunEndIfSourceTrashed?: never;
    }
);

export type CardBreakSubroutineCostModifierImplementation = {
  kind: "break_subroutine_cost";
  operation: "increase";
  amount: number;
  activeWhile: "rezzed";
  side: "corp";
  visibility: EventVisibilityClass;
  appliesTo: {
    cardType: Extract<CardType, "ice">;
  };
} & (
  | {
      sourceZone: "corp_root";
      appliesToRunner?: {
        cardType: Extract<CardType, "program">;
        subtype: string;
      };
      sameServerAsSource: true;
      repeat?: never;
      onlySubroutineType?: "initiate_trace";
    }
  | {
      sourceZone: "corp_installed";
      appliesToRunner?: never;
      sameServerAsSource?: never;
      /** This ICE only, including its bound public temporary encounter.
       * Amount is a credit rate, not a quoted cost. */
      repeat: {
        kind: "for_each_runner_icebreaker_counter";
        counterType: "rip";
      };
    }
);

/** A tax on one icebreaker ability activation, regardless of its break count. */
export type CardBreakAbilityUseCostModifierImplementation = {
  kind: "break_ability_use_cost";
  operation: "increase";
  appliesTo: { cardType: Extract<CardType, "ice"> };
  visibility: EventVisibilityClass;
} & (
  | {
      amount: number;
      activeWhile: "rezzed";
      sourceZone: "corp_root";
      side: "corp";
      appliesToRunner?: {
        cardType: Extract<CardType, "program">;
        subtype: string;
      };
      sameServerAsSource: true;
    }
  | {
      activeWhile: "installed";
      sourceZone: "runner_installed";
      side: "runner";
      /** Cost by the number of distinct installed breaker titles. */
      amountsByDistinctInstalledBreakerTitleCount: readonly number[];
      amount?: never;
      appliesToRunner?: never;
      sameServerAsSource?: never;
    }
);

/** An absolute prohibition on direct Runner trash of Corp-owned cards. */
export type CardRunnerCorpTrashProhibition = {
  kind: "runner_corp_trash_prohibition";
  accessOnly?: true;
  activeWhile: "installed";
  sourceZone: "runner_installed";
  side: "runner";
  visibility: "public";
};

/** Once each Runner turn, a compulsory but otherwise normal run action. */
export type CardRunnerMandatoryRunAction = {
  kind: "runner_mandatory_run_action";
  activeWhile: "installed";
  sourceZone: "runner_installed";
  side: "runner";
  visibility: "public";
};

export type CardAccessCountModifierImplementation = {
  kind: "access_count";
  sourceZone: "runner_installed";
  activeWhile: "installed";
  server: Extract<ServerId, "hq" | "rd">;
  amount: number;
  visibility: EventVisibilityClass;
};

type CardIcebreakerBreakMultiplicity = {
  count?: number;
  breakTarget?: "all_matching_subroutines" | "one_or_more_matching_subroutines";
  /** Paid once before resolving the complete bound group. */
  additionalCost?:
    | MaintenanceEntryCostDefinition
    | { kind: "trash_source"; amount: 1 };
};

export type CardIcebreakerAbilityImplementation =
  | ({
      kind: "break_subroutine";
      cost: {
        kind: "credit";
        amount: number;
      };
      matches: CardIcebreakerBreakMatcherImplementation;
      strengthRequirement?: "ignore" | "equal";
      onSuccessfulBreak?: readonly CardIcebreakerBreakSideEffectImplementation[];
      special?: CardIcebreakerBreakSpecialImplementation;
      onUse?: readonly (
        | CardIcebreakerUseSideEffectImplementation
        | { kind: "drain_all_stealth_credits" }
      )[];
      visibility: Extract<EventVisibilityClass, "public">;
    } & CardIcebreakerBreakMultiplicity)
  | {
      kind: "increase_strength";
      cost: {
        kind: "credit";
        amount: number;
      };
      amount: number;
      duration: "current_encounter" | "current_run" | "current_turn";
      variableAmount?: {
        kind: "paid_amount";
        min: number;
      };
      consequences?: readonly CardIcebreakerPumpConsequenceImplementation[];
      onUse?: readonly CardIcebreakerUseSideEffectImplementation[];
      visibility: Extract<EventVisibilityClass, "public">;
    };

export type CardIcebreakerPumpConsequenceImplementation = {
  kind: "lose_future_clicks";
  amountPerStrength: number;
};

export type CardIcebreakerBreakMatcherImplementation =
  | { kind: "any" }
  | { kind: "ice_subtype"; subtype: string }
  | { kind: "selected_ice_subtype" }
  | { kind: "ice_subtype_any_of"; subtypes: readonly string[] }
  | {
      kind: "ice_definition_any_of";
      definitionIds: readonly CardDefinitionId[];
    }
  | { kind: "subroutine_tag"; tag: string }
  | { kind: "subroutine_tag_any_of"; tags: readonly string[] }
  | { kind: "subroutine_traces" };

export type CardIcebreakerBreakSideEffectImplementation =
  | { kind: "return_source_to_grip" }
  | { kind: "add_source_credits_at_run_end"; amount: number }
  | {
      kind: "lose_bits_from_stealth_sources";
      amount: number;
      sourceMode: "single_stealth_card" | "any_stealth_cards";
      optionalIfUnavailable: boolean;
      trigger: "per_subroutine" | "per_ability_use";
    }
  | {
      kind: "mark_run_end_source_counter_award";
      counterType: Extract<CounterType, "power" | "bit">;
      amount: number;
    };

export type CardIcebreakerUseSideEffectImplementation =
  | { kind: "end_run" }
  | {
      kind: "reset_source_counter_on_fort_change";
      counterType: Extract<CounterType, "power">;
    };

export type CardIcebreakerBreakSpecialImplementation =
  | { kind: "run_start_random_strength_bonus" }
  | { kind: "blink_random_break_or_net_damage" }
  | { kind: "bartmoss_post_encounter_self_trash_check" }
  | { kind: "snowball_run_strength_per_successful_break" }
  | { kind: "once_per_run_break_tag_and_all_stealth_loss" }
  | { kind: "run_end_trash_source_if_used" }
  | { kind: "set_next_sentry_free_break_after_fully_breaking_wall" };

export type RestrictedHostedCreditUse =
  | "using_icebreaker_during_run"
  | "using_icebreaker_during_run_non_noisy"
  | "using_killer_during_run"
  | "increase_link"
  | "trash_nodes"
  | "trash_upgrades"
  | "install_programs"
  | "install_decks"
  | "install_hardware"
  | "remove_tags"
  | "play_events"
  | "normal_maintenance"
  | "rez_ice";

export type RestrictedHostedCreditSourceImplementation = {
  counterType: Extract<CounterType, "bit">;
  usableFor: readonly RestrictedHostedCreditUse[];
  allowUseWhileOverwritingSource?: true;
  requireHostedBreakerForIcebreakerUse?: true;
  /** Only this physical source may use its reserve, independent of availability/refresh. */
  requireSelfBreakerForIcebreakerUse?: true;
} & (
  | {
      capacity: number;
      refresh: {
        timing: "start_of_runner_turn";
        mode: "refill_to_capacity_if_used" | "replace_spent_credits";
      };
      availability?: never;
      onEmpty?: never;
    }
  | {
      /** A fresh, source-bound reserve for each run, never an installation refill. */
      capacity: number;
      refresh: {
        timing: "run_start";
        mode: "reset_to_capacity";
      };
      expires: "run_end";
      availability?: never;
      onEmpty?: never;
    }
  | {
      /** Finite public credits; loading remains with the normal lifecycle. */
      availability: "corp_scored" | "corp_rezzed_root";
      onEmpty: "retain" | "trash_source";
      /** Mandatory maximal ICE-rez payment, ordered by score transition then instance ID. */
      spendPolicy?: "automatic_scoring_order";
      capacity?: never;
      refresh?: never;
    }
  | {
      availability: "runner_installed";
      onEmpty: "retain" | "trash_source";
      drawAfterLastMaintenanceCredit?: number;
      capacity?: never;
      refresh?: never;
    }
);

export type CardInstallAdditionalCostImplementation = {
  kind: "agenda_point";
  amount: number;
};

export type CardAutomaticTagAvoidanceImplementation = {
  kind: "automatic_tag_avoidance";
  corpCostPerTag: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardDamagePreventionSourceImplementation = {
  kind: "damage_prevention";
  /** A public, free per-turn shield applies before optional prevention. */
  application?: "automatic";
  /** Reserve the first actual point of the packet’s type before using this shield. */
  leaveFirstDamagePointEachTurn?: true;
  activeOnlyDuring?: "own_run";
  additionalCost?: MaintenanceEntryCostDefinition;
  damageTypes: readonly Extract<DamageType, "net" | "meat" | "core">[];
  amount: number | "all";
  /** One persistent penalty on the same installed breaker when that run ends. */
  onRunEndAfterUse?: {
    kind: "add_source_breaker_strength_penalty";
    amount: number;
  };
  /** A source that says "up to" offers every positive amount through amount. */
  amountMode?: "exact" | "up_to";
  corpMayPayToBypass?: {
    costPerDamage: 1;
  };
  corpMayCancelUntilEndOfTurn?: {
    agendaPointCost: 1;
  };
  limit?:
    | {
        kind: "per_turn";
        amount: number;
      }
    | undefined;
  cost:
    | {
        kind: "none";
      }
    | {
        kind: "source_counter";
        counterType: Extract<CounterType, "ablative" | "trauma">;
        amount: 1;
        trashSourceWhenEmpty?: true;
      }
    | {
        kind: "trash_source";
      }
    | {
        kind: "credit";
        amount: number;
      }
    | {
        kind: "tap_source";
      }
    | {
        kind: "trash_connection_and_tap_source";
      }
    | {
        kind: "credit_and_tap_source";
        amount: number;
      };
  priority: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardFlatlineReplacementSourceImplementation =
  | {
      kind: "flatline_replacement_from_grip";
      replacement: "flatline_tag_replacement";
      resolution: CardFlatlineTagReplacementResolution;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "damage_replacement_from_grip";
      replacement: "prevent_meat_damage_add_bad_publicity";
      damageType: Extract<DamageType, "meat">;
      activeOnlyDuring: "corp_turn";
      badPublicity: 2;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "flatline_replacement_installed";
      replacement: "installed_flatline_prevention";
      resolution: CardInstalledFlatlinePreventionResolution;
      cost: { kind: "trash_source" };
      visibility: Extract<EventVisibilityClass, "public">;
    };

/** Complete fixed outcome for Arasaka Owns You-style grip replacements. */
export type CardFlatlineTagReplacementResolution = {
  trashSource: true;
  removeAllCoreDamage: true;
  refreshGripToMax: true;
  gainCredits: 10;
  removeAllTags: true;
  futureActionDebt: 4;
  futureAgendaPointForfeit: 3;
};

/** Complete fixed outcome for Emergency Self-Construct-style replacements. */
export type CardInstalledFlatlinePreventionResolution = {
  trashAllGrip: true;
  removeAllCoreDamage: true;
  maxHandSizeModifier: -1;
  runnerActionsPerTurnOverride: 3;
  permanentMeatDamagePrevention: true;
};

export type CardTagPreventionSourceImplementation = {
  kind: "avoid_tag";
  activeOnlyDuring?: "own_run" | "during_run";
  onAvoid?:
    | { kind: "draw_cards"; recipient: "runner"; amount: number }
    | { kind: "end_run" };
  amount: 1;
  cost:
    | {
        kind: "trash_source";
      }
    | {
        kind: "credit";
        amount: number;
      }
    | {
        kind: "credit_and_tap_source";
        amount: number;
      }
    | {
        kind: "credit_and_trash_source";
        amount: number;
      }
    | {
        kind: "credit_and_forgo_next_action";
        amount: number;
      };
  priority: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardTrashPreventionSourceImplementation = {
  kind: "prevent_installed_card_trash";
  protectsCardTypes: readonly Extract<
    CardType,
    "program" | "hardware" | "resource"
  >[];
  excludesSelf?: true;
  activeOnlyDuring?: "corp_turn" | "own_run" | "ice_encounter";
  protectsProgramSubtype?: "icebreaker";
  eventSourceType?: "ice";
  additionalCost?: { kind: "enter_maintenance"; amount: 1 };
  endRunOnPrevent?: true;
  mode: "one_card" | "one_or_more_simultaneous";
  cost:
    | { kind: "credit"; amount: number }
    | {
        kind: "remove_source_counter";
        counterType: Extract<CounterType, "emergency_power">;
        amount: number;
      }
    | {
        kind: "trash_source";
      }
    | {
        kind: "tap_source";
      }
    | {
        kind: "credit_return_source_to_grip";
        amount: number;
      };
  priority: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardResolvedPrintedSubroutineImplementation =
  | { kind: "corp_optional_draw"; amount: number; text: string }
  | { kind: "corp_burn_hosted_ice_trash_program" }
  | { kind: "first_encounter_outermost_rewind" }
  | {
      kind: "corp_optional_paid_same_fort_advancement";
      creditCost: 1;
      counterAmount: 1;
      target: "installed_advanceable_same_fort";
      visibility: "public";
    }
  | {
      kind: "roll_below_runner_icebreaker_counter_to_end_run";
      dieFaces: 6;
      counterType: "rip";
    }
  | { kind: "end_the_run_if_last_passage_resolved"; text: string }
  | {
      kind: "end_the_run_if_runner_icebreaker_counter";
      counterType: CounterType;
      minimum: number;
    }
  | {
      /** Bind the immediate inner neighbour; next rez only in its next approach this run. */
      kind: "reduce_next_inner_ice_rez_cost";
      amount: number;
      text: string;
    }
  | {
      kind: "gain_credits_and_bypass_inner_ice";
      amount: number;
      text: string;
    }
  | {
      kind: "roll_die_credit_or_optional_draw";
      dieFaces: 6;
      creditOnResults: readonly number[];
      creditAmount: number;
      drawAmount: number;
      text: string;
    }
  | {
      kind: "end_the_run";
      additionalCopiesPerRunnerIcebreakerCounter?: "rip";
      text: "*End the run.";
    }
  | {
      kind: "corp_gain_credit";
      amount: number;
      text: string;
    }
  | {
      kind: "runner_lose_credits";
      amount: number;
      text: string;
    }
  | {
      kind: "runner_lose_actions";
      amount: number;
      text: string;
    }
  | {
      kind: "give_runner_tag";
      amount: number;
      text: string;
    }
  | {
      kind: "end_the_run_and_trash_source_at_end_of_turn";
      text: string;
    }
  | {
      kind: "corp_pay_to_end_run" | "corp_pay_to_redirect_or_jack_out";
      amount: number;
    }
  | {
      kind: "end_the_run_unless_runner_pays";
      amount: number;
      text: `*End the run unless Runner pays [${number}].`;
    }
  | {
      kind: "add_icebreaker_counter_if_runner_icebreaker_counter";
      counterType: "rip";
      minimum: number;
      amount: number;
    }
  | {
      kind: "add_icebreaker_strength_penalty";
      amount: number;
      text: string;
    }
  | {
      kind: "trash_program";
      programTarget?: "faceup_runner_controlled_programs";
      countPerRunnerIcebreakerCounter?: {
        counterType: "rip";
        multiplier: number;
      };
      text: "*Trash a program.";
    }
  | {
      kind: "runner_select_installed_trash";
      targetType: "program" | "hardware";
      text: string;
    }
  | {
      kind: "trash_program_unless_runner_pays";
      amount: number;
      text: `*Trash a program unless Runner pays [${number}].`;
    }
  | {
      kind: "damage";
      damageType: "net" | "brain";
      amount: CardPrintedDamageAmount;
      damagePerRunnerIcebreakerCounter?: "rip";
      preventable: boolean;
      endRunAfterDamage?: true;
      text: string;
    }
  | {
      kind: "random_damage";
      dieFaces: 6;
      damageOnResults: readonly number[];
      damageType: "brain" | "net";
      corpCreditsOnOtherResults?: number;
      amount: number;
      preventable: true;
      text: string;
    }
  | {
      kind: "prohibit_break_next_ice";
      text: "*Runner cannot break any subroutines of the next piece of ice encountered during the run.";
      breakTags?: readonly string[];
    }
  | {
      kind: "prohibit_break_and_jack_out_next_ice";
      text: "*Runner cannot break any subroutines of the next piece of ice encountered during the run, and cannot jack out until after that encounter.";
      breakTags?: readonly string[];
    }
  | {
      kind: "runner_lose_stealth_credits_from_each_source";
      amount: number;
    }
  | {
      kind: "run_duration_ice_strength";
      amount: number;
      runnerMayCancelOnPassingSource?: { amount: number };
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "run_duration_additional_subroutine";
      subroutine: CardSubroutineImplementation;
      append: "after_existing";
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "run_duration_break_subroutine_cost";
      amount: number;
      whileRunnerIcebreakerHasCounter?: "rip";
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "run_duration_damage_per_unbroken_subroutine";
      damageType: "net";
      amount: number;
      breakTags?: readonly string[];
    }
  | {
      kind: "run_duration_cannot_jack_out";
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "run_duration_encounter_cost_or_end_run";
      amount: number;
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "run_duration_jack_out_cost";
      amount: number;
      perRunnerIcebreakerCounter?: "rip";
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "run_duration_trash_program_after_passing_rezzed_ice_unless_jack_out";
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "secret_spend_compare_end_run_unless_corp_spent_at_least_runner";
      allowedAmounts: readonly [0, 1, 2];
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "random_resume_from_rezzed_ice_back_or_jack_out";
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "next_encounter_unless_fully_break_damage";
      damageType: "net";
      amount: number;
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "runner_run_lock_actions";
      amount: number;
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "runner_forgoes_next_action";
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "end_the_run_and_runner_forgoes_next_action";
      sequence: readonly ["end_the_run", "runner_forgoes_next_action"];
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "trace";
      traceLimit: number;
      traceLimitPerRunnerIcebreakerCounter?: "rip";
      onSuccess: readonly CardTraceSuccessEffectImplementation[];
      text: string;
      breakTags?: readonly string[];
    }
  | {
      kind: "deflect_run";
      target: "archives" | "any_data_fort" | "subsidiary_data_fort";
      cost?: { kind: "credit"; amount: number };
      autoBreakIfNoTarget?: true;
      text: string;
      breakTags?: readonly string[];
    };

export type CardPrintedSubroutineImplementation =
  | CardResolvedPrintedSubroutineImplementation
  | {
      kind: "choose_mode";
      modes: readonly {
        id: string;
        costs: readonly MaintenanceEntryCostDefinition[];
        subroutine: Extract<
          CardResolvedPrintedSubroutineImplementation,
          {
            kind:
              | "runner_lose_credits"
              | "runner_lose_actions"
              | "end_the_run"
              | "trace"
              | "end_the_run_unless_runner_pays";
          }
        >;
      }[];
      text: string;
      breakTags?: readonly string[];
    };

export type CardIceEncounterImplementation =
  | {
      kind: "copy_current_rezzed_ice_strength";
      credits: number;
      visibility: "public";
    }
  | {
      /** Freeze floor(installed matching Runner cards / divisor) at each entry.
       * The same value adds strength and repeats the declared subroutine.
       * Installed hosted/inactive cards count; later rig changes do not. */
      kind: "installed_card_count_strength_and_subroutines";
      cardTypes: readonly ("program" | "hardware")[];
      divisor: number;
      rounding: "down";
      subroutine: { kind: "end_the_run"; visibility: "public" };
      visibility: "public";
    }
  | {
      kind: "optional_strength_with_encounter_end_counter";
      effect: AddCurrentEncounterIceStrengthEffectImplementation & {
        target: "encountered_ice";
        encounterEndCounter: NonNullable<
          AddCurrentEncounterIceStrengthEffectImplementation["encounterEndCounter"]
        >;
      };
      visibility: "public";
    }
  | {
      kind: "optional_counter_for_subroutine";
      counterType: "strain";
      amount: number;
      counterEffect: {
        kind: "ice_strength";
        amountPerCounter: -1;
        minimumStrength: 0;
      };
      position: "before_existing";
      subroutine: {
        kind: "trash_installed_program";
        programTarget: "faceup_runner_controlled_programs";
        visibility: "public";
      };
      visibility: "public";
    }
  | {
      kind: "add_encounter_temporary_credits";
      side: "corp";
      amount: number;
      usableFor: "this_ice_printed_trace_subroutines";
      returnUnusedAtEncounterEnd: true;
      visibility: Extract<EventVisibilityClass, "public">;
    }
  | {
      kind: "roll_paid_rez_value_dice_to_end_run";
      dieFaces: 6;
      runEndingResults: readonly number[];
      afterEncounter: {
        counterType: "deus";
        amount: number;
        ifInsufficient: "unpreventable_trash";
      };
      visibility: "public";
    }
  | {
      kind: "roll_die_set_ice_subtype";
      dieFaces: 6;
      defaultSubtype: "code_gate";
      subtypesByPair: readonly ["sentry", "wall", "code_gate"];
      visibility: "public";
    }
  | {
      kind: "roll_die_strength_or_derez_auto_pass";
      dieFaces: 6;
      successValue: 6;
      strengthDuration: "current_encounter";
      visibility: Extract<EventVisibilityClass, "public">;
    };

export type RunnerTraceCounterEffectImplementation = {
  counterType: Extract<
    CounterType,
    | "trace_tag_counter"
    | "baskerville"
    | "cerberus"
    | "mastiff"
    | "crying"
    | "doppelganger"
    | "link_reduction_counter"
    | "yank"
    | "tangle"
    | "obsolescence"
  >;
  memoryLimitReduction?: { countersPerGroup: number; amountPerGroup: number };
  startOfRunnerTurn?:
    | {
        kind: "add_tags";
        amountPerCounter: number;
        visibility: EventVisibilityClass;
      }
    | {
        kind: "lose_credits";
        amountPerCounter: number;
        visibility: EventVisibilityClass;
      };
  runStart?: {
    kind: "damage";
    damageType: "net" | "brain";
    amountPerCounter: number;
    preventable: true;
    visibility: EventVisibilityClass;
  };
} & (
  | { removeCost: number; expiresAtTurnEnd?: true }
  | { removeCost?: never; expiresAtTurnEnd: true }
);

export type CardSelfRezCostModifierImplementation = {
  kind: "self_rez_cost_reduction_during_run_after_noisy_icebreaker";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};

export type CardSelfRezAdditionalCostImplementation = {
  kind: "agenda_point";
  amount: number;
  visibility: Extract<EventVisibilityClass, "public">;
};
