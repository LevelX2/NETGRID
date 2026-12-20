import type {
  PlayCostDefinition,
  ResolvedStrengthDefinition,
} from "@netgrid/shared";
import type { AddressableCapabilityContract } from "../capability-identity";
import type {
  CardAbilityImplementation,
  CardAccessEffectImplementation,
  CardAccessHookImplementation,
  CardAgendaAccessReplacementImplementation,
  CardCorpUtilityImplementation,
  CardCorpTrashInstalledRunnerSourceImplementation,
  CardDamagePreventionSourceImplementation,
  CardFortRunWindowImplementation,
  CardFortCapacityModifierImplementation,
  CardHiddenReplacementLongtailImplementation,
  CardFlatlineReplacementSourceImplementation,
  CardInstallCapabilityImplementation,
  CardLeavePlayCleanupImplementation,
  CardIcebreakerAbilityImplementation,
  CardIceEncounterImplementation,
  CardInstallAdditionalCostImplementation,
  CardInstallTargetBindingImplementation,
  CardRezTargetBindingImplementation,
  CardLifecycleImplementation,
  CardLifecycleTriggeredAbilityImplementation,
  CardModifierImplementation,
  CardPrintedSubroutineImplementation,
  CardRegionBaselineImplementation,
  CardRemainingReplacementLongtailImplementation,
  CardRelativeIceImplementation,
  CardRunEncounterInterventionImplementation,
  CardRunnerEventLongtailImplementation,
  CardRunnerUtilityLongtailImplementation,
  CardScoredAgendaImplementation,
  CardSelfRezAdditionalCostImplementation,
  CardSelfRezCostModifierImplementation,
  CardSelfRezWindowImplementation,
  CardSelfStealCostImplementation,
  CardSuccessfulRunFollowupImplementation,
  CardTagPreventionSourceImplementation,
  CardAutomaticTagAvoidanceImplementation,
  CardTrashPreventionSourceImplementation,
  CardUniqueDirectLongtailImplementation,
  CardVariableRezImplementation,
  CardVirusCounterImplementation,
  HostedProgramCapacityImplementation,
  HostedProgramModifierImplementation,
  RestrictedHostedCreditSourceImplementation,
  RunnerTraceCounterEffectImplementation,
} from "./definition-types";

/**
 * Declares a Corp root-card credit outcome that resolves only after the
 * Runner's post-rez jack-out intervention window.
 *
 * This intentionally is not lifecycle.on_rez: the generic on-rez lifecycle
 * executes immediately, while this outcome can still be prevented by the
 * Runner leaving before the card effect resolves.
 */
export type CorpRootRezCreditOutcomeImplementation = {
  timing: "after_runner_rez_interrupt_window";
  effect: {
    kind: "gain_credits";
    recipient: "corp";
    amount: number;
    visibility: "public";
  };
};

/**
 * Transitional legacy registry shape. Engine may consume it while the sets
 * migrate, but new CardSpecs must use only the explicit canonical field list
 * below. Remove this container after the final set cutover.
 */
export type CardMechanicalDefinition = {
  runnerRunCounterBypass?: {
    counterType: "virus";
    countersPerBypass: number;
    excludedFort: "archives";
    visibility: "public";
  };
  corpArchivesIceHost?: { kind: "faceup_archives_ice_at_rez"; maximumPerRez: number; strengthPerHostedIce: number; visibility: "public" };
  corpStartIceConvoy?: { kind: "move_outermost_with_optional_inner_neighbor"; strainPerMovedIce: number; visibility: "public" };
  /** Award strain after a full break. Only a sole breaker can also wear itself. */
  encounterCompletionIceCounters?: {
    sourceStrain?: number;
    when: "all_subroutines_broken" | "all_subroutines_broken_by_source";
    counterType: "strain";
    amount: number;
    visibility: "public";
  };
  /** Persistent installed-card maintenance with an explicit state-action repair. */
  maintenance?: {
    repair: {
      actions: number;
      credits: number;
      timing: "owner_main_outside_run";
    };
    accessProtection?: {
      timing: "before_runner_trash_decision";
      targets: "other_installed_nodes_and_upgrades_on_source_fort";
      cost: { kind: "enter_maintenance" };
      contribution: {
        amount: number;
        duration: "current_access";
        replacesOwnPassive: true;
      };
    };
  };
  corpRootRezCreditOutcome?: CorpRootRezCreditOutcomeImplementation;
  /** Bank credits placed on each active source after actual forced pool loss. */
  creditLossRecovery?: {
    availability: "corp_installed_rezzed";
    cause: "runner_card_effect";
    destination: "source_hosted_credits";
    amount: "actual_loss";
    visibility: "public";
  };
  /** Automatic income from the controller's first maintenance entry each turn. */
  maintenanceEntryCreditReward?: {
    availability: "corp_scored";
    trigger: "first_own_maintenance_entry_each_turn";
    amount: number;
    visibility: "public";
  };
  /** Optional per-copy reward for the first normal maintenance completed in the owner's turn. */
  normalMaintenanceReward?: {
    availability: "runner_installed";
    trigger: "first_own_normal_maintenance_completed";
    optional: true;
    effect: { kind: "draw_cards"; amount: number };
    visibility: "public";
  };
  /** One shared first event across both card types and immediate origins. */
  runnerInstallationReward?: {
    availability: "runner_installed";
    trigger: "first_own_program_or_hardware_from_heap_or_spare_parts";
    optional: true;
    effect: { kind: "draw_cards"; amount: number };
    visibility: "public";
  };
  /** Optional per-copy draw after the first actual Runner damage event of either turn. */
  firstDamageReward?: {
    availability: "runner_installed";
    trigger: "first_runner_damage_suffered_each_turn";
    optional: true;
    effect: { kind: "draw_cards"; amount: number };
    visibility: "public";
  };
  /** Per-copy paid placement after the first own basic Advance inside a fort. */
  corpMaintenance?: (
    | {
        kind: "spend_advancement_for_normal_maintenance";
        discount: number;
        draw: number;
      }
    | { kind: "first_normal_maintenance_repair_fort"; amount: number }
  ) & { visibility: "public" };
  normalAdvanceReward?: {
    availability: "corp_installed";
    trigger: "first_own_root_basic_advance_per_fort";
    creditCostBasis: "fixed" | "per_active_copy_in_fort";
    optional: true;
    creditCost: number;
    amount: number;
    visibility: "public";
  };
  advanceable?: {
    while: "installed_before_and_after_rez" | "installed_and_rezzed";
  };
  rezRestriction?: { kind: "runner_tagged" };
  runnerCorpOperationSurcharge?: {
    kind: "additional_credits_to_play_corp_operation";
    credits: number;
    visibility: "public";
  };
  corpProgramInstallMarker?: {
    kind: "mark_installed_program_then_trash_when_tagged";
    markCredits: number;
    trashCost: { clicks: number; credits: number };
    visibility: "public";
  };
  corpFortLastIceLoop?: { hit: 1; extraJackOutCredits: 4 };
  corpEncounterRdExchange?: { kind: "reveal_top_and_replace_installed_source_with_rezzed_ice" };
  corpEncounterProfileCopy?: { kind: "copy_current_rezzed_ice_profile_for_half_rez" };
  corpFortTrashProtection?: { kind: "other_cards_and_return_advanced_root_on_runner_trash" };
  runnerCentralPileShunt?: { from: "rd"; to: "hq" } | { from: "hq"; to: "rd" };
  corpRunnerDrawDie?: { kind: "gain_one_or_tagged_discard_per_runner_draw" };
  corpDamageControl?: {
    preventRunnerIceTrashCredits: 4;
    runnerTrashBadPublicityLimit: 4;
  };
  runnerInstalledCorpTrashProhibition?: {
    kind: "protect_installed_runner_hardware" | "protect_other_installed_runner_resources";
  };
  runnerScoreBonusInterrupt?: {
    kind: "prevent_scored_agenda_bonus";
    creditCost: 6;
  };
  runnerAgendaScoreLicense?: {
    kind: "bad_publicity_on_score_no_runner_agenda_win";
    scoreBadPublicity: 1;
  };
  runnerAgendaSubtypeLicense?: {
    kind: "bonus_for_stealing_chosen_agenda_subtype";
    choices: readonly ("black_ops" | "gray_ops" | "research")[];
    retargetClicks: 2;
    retargetCredits: 5;
    bonusAgendaPoints: 1;
  };
  runnerLicenseEncounterBreak?: {
    kind: "break_encounter_all_for_action_debt";
    debt: 1;
    oncePerTurn: true;
  };
  runnerRdTopTrashAfterSuccess?: { kind: "trash_top_rd_facedown"; amount: 1 };
  runnerLicenseCorpTrash?:
    | { kind: "corp_may_trash_two_icebreakers" }
    | { kind: "corp_may_shuffle_archives_into_rd" }
    | { kind: "runner_forgo_actions"; amount: 2 }
    | { kind: "runner_draw_cards"; count: number }
    | { kind: "runner_may_install_hardware_from_grip_free" }
    | { kind: "remove_corp_bad_publicity"; count: 3 };
  runnerProgramRipCounterSink?: {
    kind: "redirect_rip_counter_then_trash_at_run_end";
    trashThreshold: number;
  };
  runnerPlayTopOfHeap?: { kind: "play_top_as_from_grip_exile_prep" };
  runnerHardwareTrashReplacement?: { kind: "return_hardware_to_grip" };
  runnerHardwareCollateralOnTrash?: {
    kind: "trash_decks_and_non_cybernetic_hardware";
  };
  runnerCentralRunCreditBanks?: {
    kind: "refill_on_runner_start_take_on_matching_success";
    credits: Readonly<Partial<Record<"hq" | "rd" | "archives", number>>>;
  };
  runnerRunCreditAdvance?: {
    kind: "advance_and_repay_at_run_end";
    credits: number;
    meatDamageAfterFirstRun: number;
  };
  runnerAgendaStealOptional?: { kind: "allow_runner_to_decline_agenda_steal" };
  runnerTerritory?: {
    kind: "replace_older_territories";
    immuneToCorpTrash: true;
    upkeepCredits?: number;
  };
  runnerDiscardHardwareSalvage?: {
    kind: "discard_grip_gain_rounded_half_if_hardware";
    visibility: "public";
  };
  runnerCorpTrashReward?: {
    kind: "gain_per_node_or_upgrade_trashed_by_runner";
    creditsPerCard: number;
    visibility: "public";
  };
  runnerCoreDamageRepair?: {
    kind: "remove_one_core_damage";
    cost: { clicks: 1; credits: number };
    visibility: "public";
  };
  runnerDiscardPriceInspection?: {
    kind: "discard_grip_then_corp_reveals_hq";
    visibility: "hidden_info_barrier";
  };
  runnerDiscardPriceRootTrash?: {
    kind:
      | "discard_grip_then_trash_cheaper_public_root"
      | "discard_grip_then_trash_public_black_ice";
    visibility: "public";
  };
  runnerConnectionRunProgramme?: {
    kind: "connection_upkeep_distinct_fort_runs";
    tagAmount: 1;
    connectionsPerCredit: 2;
    playClicks: 2;
    playCredits: 1;
    runActions: 3;
    limit: "once_per_turn_by_title";
    visibility: "public";
  };
  runnerStartPrivateInspection?:
    | {
        kind: "corp_select_hq_per_source" | "look_runner_stack_per_source";
        cardsPerSource: number;
        visibility: "hidden_info_barrier";
      }
    | {
        kind: "look_corp_rd_per_source";
        cardsPerSource: number;
        visibility: "hidden_info_barrier";
        corpShuffleCreditCost: 1;
      };
  runnerStartBoardIncome?: {
    kind: "gain_credits_per_rezzed_corp_root";
    creditsPerCard: number;
    visibility: "public";
  };
  runnerStartAdvancementDebit?: {
    kind: "lose_runner_credits_per_advancement";
    creditsPerAdvancement: number;
    visibility: "public";
  };
  /** Restricts Corp scoring only; accessing and stealing remain independent. */
  /** Public Corp response to impending Runner-caused bad publicity. */
  corpBadPublicityDefense?: {
    kind: "prevent_runner_bad_publicity_with_rezzed_sysop";
    responseRezCredits: number;
    preventionCredits: number;
    preventedPoints: number;
    visibility: "public";
  };
  scoreRestriction?: {
    kind: "not_installed_this_turn";
  };
  printedSubroutines?: readonly CardPrintedSubroutineImplementation[];
  selfRezCostModifiers?: readonly CardSelfRezCostModifierImplementation[];
  selfRezAdditionalCosts?: readonly CardSelfRezAdditionalCostImplementation[];
  selfRezWindows?: readonly CardSelfRezWindowImplementation[];
  iceEncounter?: CardIceEncounterImplementation;
  multiSubtypeIcePass?: AddressableCapabilityContract & {
    kind: "multi_subtype_ice_fully_broken_pass";
    extraNonStrengthSubtypes: readonly ["sentry", "wall"];
    ignoreStrengthIncreases: true;
    corpCreditsAfterFullyBrokenPass: 1;
    visibility: "public";
  };
  icebreakerAbilities?: readonly CardIcebreakerAbilityImplementation[];
  /** Applies to the complete price of every use, including pump and break taxes. */
  icebreakerCreditSourceRestriction?: "stealth";
  /** Only the top ordinary-memory program on this host is in play. */
  orderedRunnerProgramHost?: {
    installExcludesSubtype: string;
    rotateActions: number;
    rotateCredits: number;
    upkeepCredits: number;
  };
  hostedProgramCapacity?: HostedProgramCapacityImplementation;
  hostedProgramModifiers?: readonly HostedProgramModifierImplementation[];
  modifiers?: readonly CardModifierImplementation[];
  selfStealCosts?: readonly CardSelfStealCostImplementation[];
  abilities?: CardAbilityImplementation[];
  agendaAccessReplacement?: CardAgendaAccessReplacementImplementation;
  accessEffects?: readonly CardAccessEffectImplementation[];
  accessHooks?: readonly CardAccessHookImplementation[];
  lifecycle?: CardLifecycleImplementation;
  runnerCounterEffects?: readonly RunnerTraceCounterEffectImplementation[];
  restrictedHostedCreditSource?: RestrictedHostedCreditSourceImplementation;
  installAdditionalCosts?: readonly CardInstallAdditionalCostImplementation[];
  installTargetBinding?: CardInstallTargetBindingImplementation;
  rezTargetBinding?: CardRezTargetBindingImplementation;
  icebreakerEncounterStrengthBonus?:
    | {
        kind: "against_selected_installed_ice";
        amount: number;
        visibility: "public";
      }
    | {
        kind: "per_outer_ice_on_target_fort";
        amount: number;
        iceSubtype: string;
        visibility: "public";
      };
  icebreakerSubtypeChange?: Partial<AddressableCapabilityContract> & {
    timing:
      | "runner_main"
      | "during_run"
      | "runner_cost_penalty_support"
      | "access_start"
      | "runner_main_or_encounter";
    cost: { clicks: 0 | 1; credits: number };
    choices: readonly ("code_gate" | "sentry" | "wall")[];
    fromRezzedIce?: {
      excludedKeywords: readonly ["ice", "code_gate", "wall", "sentry"];
      resetOnLeave: true;
    };
    limit?: "once_until_selected";
    visibility: "public";
  };
  runnerRunStrengthBoost?: {
    timing: "during_ice_encounter";
    cost: { tap?: true; trashSelf?: true };
    target: "installed_runner_icebreaker";
    amount: number;
    /** Both alternatives share one use per physical source and run. */
    dieAlternative?: { sides: 6; successAtLeast: number; amount: number };
    duration: "current_run" | "current_encounter";
    visibility: "public";
  };
  /** Public inactive ICE bound to an installed or scored source. */
  corpIceReserve?: {
    fromZone: "archives" | "hq" | "hq_or_archives";
    target: "ice";
    availability: "installed" | "corp_score_area";
    preparation: "action" | "on_score";
    capacity: number;
    prepareActions: number;
    installWindow:
      | "before_successful_run_finalizes_on_this_fort"
      | "start_of_owner_turn";
    installDiscount: number;
    onSourceLeave: "return_to_archives_faceup";
    visibility: "public";
  };
  /** Open, inactive, source-bound reserve; normal program installation after a turn boundary. */
  runnerProgramReserve?: {
    trigger: "successful_run";
    server: "archives" | "hq" | "rd";
    fromZone: "heap";
    target: "program";
    capacity: 1;
    wait: "before_current_turn";
    installDiscount: number;
    installActions: 1;
    onSourceLeave: "return_to_heap";
    visibility: "public";
  };
  /** An action binds an inactive heap card; the installed source supplies its MU. */
  runnerSparePartMemory?: {
    timing: "owner_main_outside_run";
    fromZone: "heap";
    target: "hardware" | "program";
    capacity: 1;
    actions: number;
    memoryBonus: number;
    onSourceLeave: "return_to_heap";
    visibility: "public";
  };
  /** Open spare with independent acquisition cost and next-turn settlement options. */
  runnerReserveTrade?: {
    timing: "owner_main_outside_run" | "after_own_installed_program_trash";
    fromZone: "grip" | "heap";
    /** Optional cost: trash one different card of this subtype from the grip. */
    trashGripSubtype?: string;
    target: readonly ("program" | "hardware")[];
    capacity: number;
    actions: number;
    resolveAt: "next_owner_turn_start";
    /** null disables selling; zero is a legal sale with no base income. */
    saleCredits: number | null;
    /** Without a decline option, a sale must always be available. */
    decline: "return" | "keep" | "none";
    installDiscount: number;
    installActions: 0;
    onSourceLeave: "return_to_heap";
    visibility: "public";
  };
  runnerProgramSwap?: {
    kind: "return_installed_program_then_install_grip_program";
    timing: "owner_main_outside_run";
    cost: { actions: 1; credits: 0 };
    additionalCost: "return_installed_program_to_grip";
    installCost: "normal";
    additionalActions: 0;
    visibility: "hidden_info_barrier";
  };
  runnerEventTargetedEffect?:
    | {
        kind: "temporarily_derez_rezzed_ice_by_title";
        prerequisite: "successful_hq_run_this_turn";
        targetCost: "target_rez_cost";
        expiry: "runner_turn_end_optional_free_rez";
        visibility: "public";
      }
    | ({
        kind: "add_strength_counter_to_installed_icebreaker";
        visibility: "public";
      } & (
        | {
            counterType: "power";
            amount: number;
            requireEmpty?: never;
            decayAfterRun?: never;
          }
        | {
            counterType: "hack";
            amount: 3;
            requireEmpty: true;
            decayAfterRun: 1;
          }
      ))
    | {
        kind: "return_installed_program_then_install_grip_program";
        timing: "owner_main_outside_run";
        additionalCost: "return_installed_program_to_grip";
        installCost: "normal";
        additionalActions: 0;
        visibility: "hidden_info_barrier";
      }
    | {
        kind: "return_and_reinstall_same_program";
        timing: "owner_main_outside_run";
        installCost: "free";
        additionalActions: 0;
        tagsAfterInstall: 1;
        visibility: "public";
      };
  /** Prevent the residual damage now and create a source-owned turn-end packet. */
  runnerDamageDeferral?: {
    damageType: "net" | "meat" | "core";
    incomingController: "corp" | "runner";
    timing: "end_of_turn";
  };
  damagePreventionSources?: readonly CardDamagePreventionSourceImplementation[];
  flatlineReplacementSources?: readonly CardFlatlineReplacementSourceImplementation[];
  automaticTagAvoidance?: CardAutomaticTagAvoidanceImplementation;
  tagPreventionSources?: readonly CardTagPreventionSourceImplementation[];
  trashPreventionSources?: readonly CardTrashPreventionSourceImplementation[];
  successfulRunFollowups?: readonly CardSuccessfulRunFollowupImplementation[];
  fortRunWindows?: readonly CardFortRunWindowImplementation[];
  runEncounterInterventions?: readonly CardRunEncounterInterventionImplementation[];
  /**
   * Declarative authoring evidence for the generic region rules. It is not a
   * CardImplementation runtime family: the Engine owns that baseline once
   * for every region, rather than once per projected card.
   */
  regionBaseline?: CardRegionBaselineImplementation;
  installCapabilities?: readonly CardInstallCapabilityImplementation[];
  fortCapacityModifiers?: readonly CardFortCapacityModifierImplementation[];
  leavePlayCleanup?: readonly CardLeavePlayCleanupImplementation[];
  variableRez?: CardVariableRezImplementation;
  relativeIce?: CardRelativeIceImplementation;
  virusCounter?: CardVirusCounterImplementation;
  scoredAgenda?: CardScoredAgendaImplementation;
  corpUtility?: CardCorpUtilityImplementation;
  corpTrashInstalledRunnerSource?: CardCorpTrashInstalledRunnerSourceImplementation;
  hiddenReplacementLongtail?: CardHiddenReplacementLongtailImplementation;
  runnerUtilityLongtail?: CardRunnerUtilityLongtailImplementation;
  runnerEventLongtail?: CardRunnerEventLongtailImplementation;
  uniqueDirectLongtail?: CardUniqueDirectLongtailImplementation;
  remainingReplacementLongtail?: CardRemainingReplacementLongtailImplementation;
  runnerDeckHost?: {
    kind: "exclusive_deck_host";
    capacity: 2;
    switchActions: 1;
    visibility: "public";
  };
  hardwareDeck?: true;
  unique?: {
    kind: "unique_by_title";
    controller: "runner" | "corp";
    onlyInFormats?: readonly import("@netgrid/shared").RulesFormatId[];
  };
};

export type CardMechanicalCharacteristicsSpec = {
  /** Deck/influence-relevant faction identity; public values are derived later. */
  faction: string;
  subtypes: readonly string[];
  numeric: {
    installCost: number | null;
    memoryCost: number | null;
    rezCost: number | null;
    trashCost: number | null;
    advancementRequirement: number | null;
    agendaPoints: number | null;
  };
  /** Sole canonical source for the card's play/install/rez cost. */
  playCost: PlayCostDefinition | null;
  /** Sole canonical source for fixed, variable, random, or absent strength. */
  strength: ResolvedStrengthDefinition;
  baseLink?: number;
  memoryLimitBonus?: number;
  maxHandSizeBonus?: number;
  recurringCredits?: number;
};

/** The only mechanical section of a canonical CardSpec. */
export type AddressableCardCapability<Capability extends object> =
  Capability extends unknown
    ? Omit<
        MechanicsOnly<Capability>,
        "abilityKey" | "capabilityKey" | "addressability"
      > &
        AddressableCapabilityContract
    : never;

/** Removes author-facing display copy from the canonical mechanical graph. */
export type MechanicsOnly<Value> = Value extends readonly (infer Element)[]
  ? readonly MechanicsOnly<Element>[]
  : Value extends object
    ? {
        [Key in keyof Value as Key extends "label" | "text"
          ? never
          : Key]: MechanicsOnly<Value[Key]>;
      }
    : Value;

export type CanonicalAbilityAlias<Capability> = Capability extends object
  ? Capability extends { abilityKey?: string }
    ? AddressableCardCapability<Capability>
    : Capability
  : Capability;

type AddressableMechanicalFamilyKey =
  | "abilities"
  | "accessEffects"
  | "accessHooks"
  | "agendaAccessReplacement"
  | "corpTrashInstalledRunnerSource"
  | "corpProgramInstallMarker"
  | "corpUtility"
  | "runnerDamageDeferral"
  | "orderedRunnerProgramHost"
  | "damagePreventionSources"
  | "flatlineReplacementSources"
  | "fortRunWindows"
  | "hiddenReplacementLongtail"
  | "iceEncounter"
  | "multiSubtypeIcePass"
  | "icebreakerAbilities"
  | "icebreakerSubtypeChange"
  | "installTargetBinding"
  | "rezTargetBinding"
  | "maintenanceEntryCreditReward"
  | "normalMaintenanceReward"
  | "runnerInstallationReward"
  | "firstDamageReward"
  | "corpMaintenance"
  | "normalAdvanceReward"
  | "runnerStartAdvancementDebit"
  | "runnerCentralRunCreditBanks"
  | "runnerStartBoardIncome"
  | "runnerConnectionRunProgramme"
  | "runnerStartPrivateInspection"
  | "runnerDiscardPriceRootTrash"
  | "runnerDiscardHardwareSalvage"
  | "runnerCorpTrashReward"
  | "runnerCoreDamageRepair"
  | "runnerDiscardPriceInspection"
  | "runnerCorpOperationSurcharge"
  | "printedSubroutines"
  | "relativeIce"
  | "remainingReplacementLongtail"
  | "runEncounterInterventions"
  | "runnerCounterEffects"
  | "runnerEventLongtail"
  | "runnerEventTargetedEffect"
  | "corpIceReserve"
  | "runnerProgramReserve"
  | "runnerSparePartMemory"
  | "runnerReserveTrade"
  | "runnerProgramSwap"
  | "runnerDeckHost"
  | "runnerRunStrengthBoost"
  | "runnerRunCounterBypass"
  | "runnerUtilityLongtail"
  | "scoredAgenda"
  | "successfulRunFollowups"
  | "automaticTagAvoidance"
  | "tagPreventionSources"
  | "trashPreventionSources"
  | "uniqueDirectLongtail"
  | "variableRez"
  | "virusCounter";

type AddressableMechanicalFamily<Value> = Value extends readonly (infer Entry)[]
  ? [Entry] extends [object]
    ? readonly AddressableCardCapability<Extract<Entry, object>>[]
    : never
  : Value extends object
    ? AddressableCardCapability<Value>
    : never;

type CanonicalAddressableMechanicalFamilies = {
  [Key in AddressableMechanicalFamilyKey]?: AddressableMechanicalFamily<
    NonNullable<MechanicsOnly<CardMechanicalDefinition>[Key]>
  >;
};

type CanonicalMechanicalFamilies = Omit<
  Pick<
    MechanicsOnly<CardMechanicalDefinition>,
    | "corpRootRezCreditOutcome"
    | "corpArchivesIceHost"
    | "corpStartIceConvoy"
    | "encounterCompletionIceCounters"
    | "creditLossRecovery"
    | "advanceable"
    | "rezRestriction"
    | "corpBadPublicityDefense"
    | "scoreRestriction"
    | "printedSubroutines"
    | "selfRezCostModifiers"
    | "selfRezAdditionalCosts"
    | "selfRezWindows"
    | "iceEncounter"
    | "orderedRunnerProgramHost"
    | "hostedProgramCapacity"
    | "hostedProgramModifiers"
    | "maintenance"
    | "maintenanceEntryCreditReward"
    | "normalMaintenanceReward"
    | "runnerInstallationReward"
    | "firstDamageReward"
    | "corpMaintenance"
    | "normalAdvanceReward"
    | "runnerStartAdvancementDebit"
    | "runnerStartBoardIncome"
    | "runnerConnectionRunProgramme"
  | "runnerStartPrivateInspection"
    | "runnerDiscardPriceRootTrash"
    | "runnerDiscardHardwareSalvage"
    | "runnerCorpTrashReward"
    | "runnerCoreDamageRepair"
    | "runnerDiscardPriceInspection"
    | "runnerCorpOperationSurcharge"
    | "modifiers"
    | "selfStealCosts"
    | "agendaAccessReplacement"
    | "accessEffects"
    | "accessHooks"
    | "runnerCounterEffects"
    | "restrictedHostedCreditSource"
    | "installAdditionalCosts"
    | "installTargetBinding"
    | "rezTargetBinding"
    | "icebreakerCreditSourceRestriction"
    | "icebreakerEncounterStrengthBonus"
    | "icebreakerSubtypeChange"
    | "runnerRunStrengthBoost"
    | "runnerRunCounterBypass"
    | "runnerEventTargetedEffect"
    | "corpIceReserve"
    | "runnerProgramReserve"
    | "runnerSparePartMemory"
    | "runnerReserveTrade"
    | "runnerProgramSwap"
  | "runnerDeckHost"
    | "runnerDamageDeferral"
    | "damagePreventionSources"
    | "flatlineReplacementSources"
    | "automaticTagAvoidance"
    | "tagPreventionSources"
    | "trashPreventionSources"
    | "runEncounterInterventions"
    | "regionBaseline"
    | "fortCapacityModifiers"
    | "leavePlayCleanup"
    | "variableRez"
    | "relativeIce"
    | "virusCounter"
    | "scoredAgenda"
    | "corpUtility"
    | "corpTrashInstalledRunnerSource"
    | "hiddenReplacementLongtail"
    | "runnerUtilityLongtail"
    | "runnerEventLongtail"
    | "uniqueDirectLongtail"
    | "remainingReplacementLongtail"
    | "hardwareDeck"
    | "runnerHardwareCollateralOnTrash"
    | "runnerLicenseCorpTrash"
    | "runnerAgendaSubtypeLicense"
    | "runnerAgendaScoreLicense"
    | "runnerScoreBonusInterrupt"
    | "runnerInstalledCorpTrashProhibition"
    | "runnerHardwareTrashReplacement"
    | "runnerProgramRipCounterSink"
    | "runnerPlayTopOfHeap"
    | "corpFortLastIceLoop"
    | "corpEncounterRdExchange"
    | "corpEncounterProfileCopy"
    | "corpFortTrashProtection"
    | "runnerCentralPileShunt"
    | "corpRunnerDrawDie"
    | "corpDamageControl"
    | "runnerRdTopTrashAfterSuccess"
    | "runnerLicenseEncounterBreak"
    | "runnerCentralRunCreditBanks"
    | "runnerRunCreditAdvance"
    | "runnerAgendaStealOptional"
    | "runnerTerritory"
    | "unique"
  >,
  AddressableMechanicalFamilyKey | "lifecycle"
>;

export type CanonicalCardLifecycleSpec = Omit<
  MechanicsOnly<CardLifecycleImplementation>,
  "end_of_runner_turn"
> & {
  /** End-turn choices materialize LegalActions and therefore require keys. */
  end_of_runner_turn?: readonly AddressableCardCapability<CardLifecycleTriggeredAbilityImplementation>[];
};

export type CardMechanicalSpec = CanonicalMechanicalFamilies &
  CanonicalAddressableMechanicalFamilies & {
    schemaVersion: "card-mechanical-spec-v1";
    characteristics: CardMechanicalCharacteristicsSpec;
    lifecycle?: CanonicalCardLifecycleSpec;
    installCapabilities?: readonly CanonicalAbilityAlias<
      MechanicsOnly<CardInstallCapabilityImplementation>
    >[];
  };
