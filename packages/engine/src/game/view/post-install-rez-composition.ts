import { isChoiceSourceOf } from "@netgrid/shared";
import type {
  CardDefinition,
  CardDefinitionNumericFields,
  CardInstanceId,
  GameState,
  SubroutineDefinition,
  VisibleEffectiveSubroutine,
  VisibleCard,
  VisibleCorpIcePostInstallFortIce,
  VisibleCorpIcePostInstallRezComposition,
} from "@netgrid/shared";
import type {
  CardAccessCountModifierImplementation,
  CardAgendaDifficultyModifierImplementation,
  CardFortRunWindowImplementation,
  CardIceStrengthModifierImplementation,
  CardInstallCostModifierImplementation,
  CardLifecycleImplementation,
  CardRemainingReplacementLongtailImplementation,
  CardScoredAgendaImplementation,
  CardHiddenReplacementLongtailImplementation,
  CardRunnerUtilityLongtailImplementation,
  RestrictedHostedCreditSourceImplementation,
} from "../../ability-engine/definition-types";
import { cardSpecImplementationDefinitionIds } from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { CardImplementationDefinition } from "../../card-implementations/types";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { corpIceRezCreditsAvailable } from "../payment/corp-ice-rez-payment";

import { knownMaintenanceSource } from "./visible-maintenance-access-quote";
import { unchangedMaintenancePreparationRunWindow } from "./maintenance-matching-access-proof";

type Refusal = Extract<
  VisibleCorpIcePostInstallRezComposition,
  { status: "not_certified" }
>["reason"];
type Family =
  | "identity"
  | "static"
  | "local"
  | "modifiers"
  | "lifecycle"
  | "relative"
  | "variable"
  | "rez_cost"
  | "hosted_credits"
  | "scored_trigger"
  | "maintenance_reward"
  | "delayed_install"
  | "prep_credit_bonus"
  | "draw_replacement"
  | "fort_window"
  | "global";

// An omitted entry is canonical for definitions with no runtime family. The
// Cards projection explicitly lists every required entry; losing one of those
// must remain an error, rather than becoming an empty implementation.
const requiredRuntimeImplementations = new Set(
  cardSpecImplementationDefinitionIds(),
);
type SourceScope = {
  inFort: boolean;
  willRez: boolean;
  installedRunner: boolean;
  corpRoot: boolean;
  corpScored: boolean;
  corpDiscard: boolean;
  backgroundIce: boolean;
  approach?: boolean;
  foreignRoot?: boolean;
};

// Exhaustive by type, fail-closed at runtime too. Adding a mechanical family
// requires a deliberate decision here; an absent known family has no effect.
const FAMILIES = {
  cardDefinitionId: "identity",
  corpRootRezCreditOutcome: "local",
  // Loss recovery never changes the run path at installation or rez.
  creditLossRecovery: "local",
  advanceable: "static",
  rezRestriction: "local",
  runnerCorpOperationSurcharge: "local",
  runnerDiscardPriceRootTrash: "local",
  runnerHardwareCollateralOnTrash: "global",
  runnerLicenseCorpTrash: "global",
  runnerAgendaSubtypeLicense: "global",
  runnerAgendaScoreLicense: "global",
  runnerScoreBonusInterrupt: "local",
  runnerInstalledCorpTrashProhibition: "local",
  runnerHardwareTrashReplacement: "global",
  runnerProgramRipCounterSink: "global",
  runnerPlayTopOfHeap: "global",
  corpRunnerDrawDie: "global",
  runnerCentralPileShunt: "global",
  corpFortLastIceLoop: "local",
  corpEncounterRdExchange: "local",
  corpEncounterProfileCopy: "local",
  // This protection governs a Runner trash, not the rez of another card.
  corpFortTrashProtection: "static",
  corpDamageControl: "global",
  runnerRdTopTrashAfterSuccess: "global",
  runnerLicenseEncounterBreak: "global",
  runnerRunCreditAdvance: "local",
  runnerAgendaStealOptional: "local",
  runnerTerritory: "local",
  runnerDiscardHardwareSalvage: "local",
  runnerCorpTrashReward: "local",
  runnerCoreDamageRepair: "local",
  runnerDiscardPriceInspection: "local",
  runnerStartPrivateInspection: "local",
  runnerCentralRunCreditBanks: "local",
  runnerStartBoardIncome: "local",
  runnerConnectionRunProgramme: "local",
  runnerStartAdvancementDebit: "local",
  // Scoring legality never changes installation/rez/run behavior.
  scoreRestriction: "static",
  printedSubroutines: "local",
  selfRezCostModifiers: "rez_cost",
  selfRezAdditionalCosts: "rez_cost",
  selfRezWindows: "local",
  iceEncounter: "local",
  multiSubtypeIcePass: "local",
  icebreakerAbilities: "local",
  icebreakerCreditSourceRestriction: "local",
  orderedRunnerProgramHost: "local",
  hostedProgramCapacity: "local",
  hostedProgramModifiers: "global",
  maintenance: "global",
  maintenanceEntryCreditReward: "maintenance_reward",
  // Normal maintenance completion never fires on installation or rez.
  normalMaintenanceReward: "local",
  runnerInstallationReward: "local",
  firstDamageReward: "local",
  // Basic Advance rewards do not fire on installation or rez.
  normalAdvanceReward: "local",
  corpMaintenance: "local",
  modifiers: "modifiers",
  selfStealCosts: "local",
  abilities: "local",
  agendaAccessReplacement: "local",
  accessEffects: "local",
  accessHooks: "local",
  lifecycle: "lifecycle",
  runnerCounterEffects: "global",
  restrictedHostedCreditSource: "hosted_credits",
  installAdditionalCosts: "local",
  installTargetBinding: "local",
  rezTargetBinding: "local",
  icebreakerEncounterStrengthBonus: "local",
  icebreakerSubtypeChange: "local",
  runnerRunStrengthBoost: "local",
  runnerEventTargetedEffect: "local",
  corpIceReserve: "local",
  runnerProgramReserve: "local",
  runnerSparePartMemory: "local",
  runnerReserveTrade: "local",
  runnerDeckHost: "local",
  runnerProgramSwap: "local",
  corpBadPublicityDefense: "local",
  runnerDamageDeferral: "local",
  damagePreventionSources: "local",
  flatlineReplacementSources: "local",
  automaticTagAvoidance: "local",
  tagPreventionSources: "local",
  trashPreventionSources: "local",
  successfulRunFollowups: "local",
  fortRunWindows: "fort_window",
  runEncounterInterventions: "global",
  regionBaseline: "local",
  installCapabilities: "local",
  fortCapacityModifiers: "local",
  leavePlayCleanup: "global",
  variableRez: "variable",
  relativeIce: "relative",
  virusCounter: "global",
  scoredAgenda: "scored_trigger",
  corpUtility: "global",
  corpProgramInstallMarker: "global",
  corpTrashInstalledRunnerSource: "local",
  hiddenReplacementLongtail: "delayed_install",
  runnerUtilityLongtail: "prep_credit_bonus",
  runnerEventLongtail: "local",
  runnerRunCounterBypass: "local",
  corpArchivesIceHost: "local",
  corpStartIceConvoy: "local",
  encounterCompletionIceCounters: "local",
  uniqueDirectLongtail: "global",
  remainingReplacementLongtail: "draw_replacement",
  hardwareDeck: "static",
  unique: "static",
} as const satisfies Record<keyof CardImplementationDefinition, Family>;

// Other cards' lifecycle hooks run for that source or at their named turn/run
// boundary, not when an unrelated ICE is rezzed. Unknown future hooks refuse.
const LIFECYCLE = {
  on_rez: true,
  on_install: true,
  on_score: true,
  on_leave_play: true,
  on_own_runner_installation_departure_damage: true,
  on_corp_root_departure: true,
  on_first_other_corp_fort_card_trashed_during_run: true,
  on_other_runner_installation_leaves: true,
  start_of_corp_turn: true,
  start_of_runner_turn: true,
  end_of_runner_turn: true,
  on_runner_run_start: true,
  on_corp_start_optional_strain_repair: true,
  on_runner_start_corp_fort_income_bank: true,
  on_runner_normal_maintenance: true,
  on_runner_run_tag_receipt: true,
  can_rez_at_start_of_corp_turn: true,
} as const satisfies Record<keyof CardLifecycleImplementation, true>;

const SELF_STRENGTH_FIELDS = {
  kind: true,
  operation: true,
  amount: true,
  activeWhile: true,
  sourceZone: true,
  visibility: true,
  appliesTo: true,
  repeat: true,
  duringBoundTemporaryEncounter: true,
} as const satisfies Record<keyof CardIceStrengthModifierImplementation, true>;
type SelfStrengthRepeat = NonNullable<
  CardIceStrengthModifierImplementation["repeat"]
>;
const SELF_STRENGTH_REPEAT_FIELDS = {
  kind: true,
  scope: true,
  excludeSource: true,
} as const satisfies Record<
  keyof Extract<SelfStrengthRepeat, { kind: "for_each_installed_ice" }>,
  true
>;
const SELF_STRENGTH_COUNTER_REPEAT_FIELDS = {
  kind: true,
  counterType: true,
} as const satisfies Record<
  keyof Extract<
    SelfStrengthRepeat,
    { kind: "for_each_runner_icebreaker_counter" }
  >,
  true
>;
const SELF_STRENGTH_TARGET_FIELDS = {
  side: true,
  cardType: true,
  subtype: true,
  sameServerAsSource: true,
  encounteredOnly: true,
  sourceCardOnly: true,
  position: true,
  subroutineComposition: true,
} as const satisfies Record<
  keyof CardIceStrengthModifierImplementation["appliesTo"],
  true
>;

// Definition fields are another Engine input, even when no implementation
// family is emitted. Printed routine parameters must stay fixed during rez.
const DEFINITION_FIELDS = {
  id: true,
  title: true,
  side: true,
  type: true,
  subtypes: true,
  implementationStatus: true,
  abilityEnabled: true,
  cost: true,
  playCost: true,
  installCost: true,
  memoryCost: true,
  memoryLimitBonus: true,
  maxHandSizeBonus: true,
  strength: true,
  variableStrength: true,
  baseLink: true,
  rezCost: true,
  trashCost: true,
  advancementRequirement: true,
  agendaPoints: true,
  recurringCredits: true,
  rulesText: true,
  abilities: true,
  modifiers: true,
  subroutines: true,
  mechanics: true,
  markCounterDisplay: true,
  numeric: true,
  strengthModel: true,
} as const satisfies Record<
  keyof CardDefinition | "numeric" | "strengthModel",
  true
>;
const NUMERIC_FIELDS = {
  cost: true,
  installCost: true,
  memoryCost: true,
  strength: true,
  rezCost: true,
  trashCost: true,
  advancementRequirement: true,
  agendaPoints: true,
} as const satisfies Record<keyof CardDefinitionNumericFields, true>;
const FIXED_ROUTINE_FIELDS = {
  runnerIcebreakerCounter: false,
  programTarget: true,
  corpCreditsOnOtherResults: false,
  runnerSelectedTrashTargetType: false,
  trashCountByRunnerIcebreakerCounter: false,
  id: true,
  provenance: true,
  type: true,
  amount: true,
  derivedAmount: false,
  damageType: true,
  damagePerRunnerIcebreakerCounter: false,
  jackOutCostPerRunnerIcebreakerCounter: false,
  preventable: true,
  endRunAfterDamage: true,
  dieFaces: false,
  damageOnResults: false,
  creditOnResults: false,
  creditAmount: false,
  drawAmount: false,
  traceLimit: false,
  additionalCopiesPerRunnerIcebreakerCounter: false,
  dieEndRunCounterType: false,
  traceLimitPerRunnerIcebreakerCounter: false,
  traceSuccessEffect: false,
  runFutureStrengthCancelPaymentAmount: false,
  requiresSuccessfulTraceSubroutineIndex: false,
  deflectorTarget: false,
  deflectorCost: false,
  deflectorAutoBreakIfNoTarget: false,
  breakTags: false,
  modes: false,
} as const satisfies Record<keyof SubroutineDefinition, boolean>;
const NO_BREAK_ROUTINE_FIELDS = {
  ...FIXED_ROUTINE_FIELDS,
  endRunAfterDamage: false,
  amount: false,
  damageType: false,
} as const satisfies Record<keyof SubroutineDefinition, boolean>;

// Each of these routines executes only when fired. Its printed primitive
// parameters do not read the rez state of another ICE. New routine kinds,
// traces, redirects, other run-duration effects and random outcomes stay unknown.
const FIXED_ROUTINE_TYPES: ReadonlySet<SubroutineDefinition["type"]> = new Set([
  "end_the_run",
  "end_the_run_unless_runner_pays",
  "do_damage",
  "trash_installed_program",
  "set_next_encounter_no_break_subroutines",
]);
const NO_BREAK_VISIBLE_FIELDS = {
  textSource: true,
  runnerIcebreakerCounterConditionMet: false,
  firstOutermostRewindAvailable: false,
  publicHostedIceForProgramTrash: false,
  randomEndRunSuccesses: false,
  lastPassageCondition: false,
  dieReward: false,
  programTarget: false,
  eligibleProgramTargetCount: false,
  runnerSelectedTrashTargetType: false,
  modes: false,
  id: true,
  type: true,
  amount: false,
  damageType: false,
  preventable: false,
  endRunAfterDamage: false,
  traceLimit: false,
  additionalBreakCost: false,
  runnerBreakProhibited: false,
  runFutureStrengthCancelPaymentAmount: false,
  traceSuccessEffect: false,
  deflectorTarget: false,
  deflectorCost: false,
  deflectorAutoBreakIfNoTarget: false,
  breakTags: false,
  sourceDefinitionId: true,
  sourceTitle: true,
  dynamicSourceKind: false,
  unbrokenRunEffect: true,
} as const satisfies Record<keyof VisibleEffectiveSubroutine, boolean>;
const NO_BREAK_EFFECT_FIELDS = {
  addsFutureEndTheRunSubroutines: false,
  increasesFutureBreakCostPerSubroutine: false,
  increasesFutureIceStrength: false,
  preventsFutureBreaking: true,
  addsFutureEncounterCost: false,
  preventsJackOut: false,
  causesDamageOrProgramTrash: false,
  createsRunLockOrActionTax: false,
} as const satisfies Record<
  keyof NonNullable<VisibleEffectiveSubroutine["unbrokenRunEffect"]>,
  boolean
>;

const ACCESS_COUNT_FIELDS = {
  kind: true,
  sourceZone: true,
  activeWhile: true,
  server: true,
  amount: true,
  visibility: true,
} as const satisfies Record<keyof CardAccessCountModifierImplementation, true>;
const INSTALL_COST_FIELDS = {
  kind: true,
  operation: true,
  amount: true,
  activeWhile: true,
  sourceZone: true,
  visibility: true,
  appliesTo: true,
} as const satisfies Record<keyof CardInstallCostModifierImplementation, true>;
const INSTALL_COST_TARGET_FIELDS = {
  side: true,
  cardType: true,
  sameServerAsSource: true,
  selectedServerAsSource: true,
} as const satisfies Record<
  keyof CardInstallCostModifierImplementation["appliesTo"],
  true
>;
const AGENDA_DIFFICULTY_FIELDS = {
  kind: true,
  operation: true,
  amount: true,
  activeWhile: true,
  sourceZone: true,
  side: true,
  visibility: true,
  appliesTo: true,
} as const satisfies Record<
  keyof CardAgendaDifficultyModifierImplementation,
  true
>;
const AGENDA_DIFFICULTY_TARGET_FIELDS = {
  cardType: true,
  subtype: true,
  sameServerAsSource: true,
  corpScoredSameTitle: true,
} as const satisfies Record<
  keyof CardAgendaDifficultyModifierImplementation["appliesTo"],
  true
>;
const HOSTED_INSTALL_FIELDS = {
  availability: true,
  onEmpty: true,
  capacity: true,
  counterType: true,
  usableFor: true,
  refresh: true,
  allowUseWhileOverwritingSource: true,
  requireHostedBreakerForIcebreakerUse: true,
  requireSelfBreakerForIcebreakerUse: true,
} as const satisfies Record<
  keyof RestrictedHostedCreditSourceImplementation,
  true
>;
const HOSTED_REFRESH_FIELDS = {
  timing: true,
  mode: true,
} as const satisfies Record<
  keyof RestrictedHostedCreditSourceImplementation["refresh"],
  true
>;
const CAPABILITY_FIELDS = {
  capabilityKey: true,
  addressability: true,
  abilityKey: true,
} as const;
type OnScoreCredits = Extract<
  CardScoredAgendaImplementation,
  { kind: "gain_credits_on_score" }
>;
const ON_SCORE_CREDITS_FIELDS = {
  ...CAPABILITY_FIELDS,
  kind: true,
  recipient: true,
  amount: true,
  visibility: true,
} as const satisfies Record<keyof OnScoreCredits, true>;
type OnScoreShuffle = Extract<
  CardScoredAgendaImplementation,
  { kind: "shuffle_selected_hq_agendas_into_rd_gain_credits" }
>;
const ON_SCORE_SHUFFLE_FIELDS = {
  ...CAPABILITY_FIELDS,
  kind: true,
  creditPerAgendaPoint: true,
  shuffleSelectedIntoRnd: true,
  visibility: true,
} as const satisfies Record<keyof OnScoreShuffle, true>;
type DelayedInstall = Extract<
  CardHiddenReplacementLongtailImplementation,
  { kind: "delayed_install_with_counter_countdown" }
>;
const DELAYED_INSTALL_FIELDS = {
  ...CAPABILITY_FIELDS,
  kind: true,
  visibility: true,
} as const satisfies Record<keyof DelayedInstall, true>;
type PrepCreditBonus = Extract<
  CardRunnerUtilityLongtailImplementation,
  { kind: "first_prep_credit_gain_bonus" }
>;
const PREP_CREDIT_BONUS_FIELDS = {
  ...CAPABILITY_FIELDS,
  kind: true,
  amount: true,
  limit: true,
  visibility: true,
} as const satisfies Record<keyof PrepCreditBonus, true>;
type DrawReplacement = Extract<
  CardRemainingReplacementLongtailImplementation,
  { kind: "hidden_draw_keep_or_top_replacement" }
>;
const DRAW_REPLACEMENT_FIELDS = {
  ...CAPABILITY_FIELDS,
  kind: true,
  extraDraw: true,
  visibility: true,
} as const satisfies Record<keyof DrawReplacement, true>;
type PassedIceReturn = Extract<
  CardFortRunWindowImplementation,
  { kind: "corp_return_passed_ice_to_hq" }
>;
const PASSED_ICE_RETURN_FIELDS = {
  ...CAPABILITY_FIELDS,
  kind: true,
  timing: true,
  mode: true,
  paymentAmount: true,
  gainCredits: true,
  visibility: true,
} as const satisfies Record<keyof PassedIceReturn, true>;

function onlyKnownFields(value: object, fields: object): boolean {
  return Object.keys(value).every((key) => Object.hasOwn(fields, key));
}

function hasContent(value: unknown): boolean {
  return value !== undefined && (!Array.isArray(value) || value.length > 0);
}

function onlyAllowedDefinedFields(
  value: object,
  fields: Record<string, boolean>,
): boolean {
  return Object.entries(value).every(
    ([key, entry]) => entry === undefined || fields[key] === true,
  );
}

function fixedPrintedRoutine(routine: SubroutineDefinition): boolean {
  const fields =
    routine.type === "set_next_encounter_no_break_subroutines"
      ? NO_BREAK_ROUTINE_FIELDS
      : FIXED_ROUTINE_FIELDS;
  return (
    FIXED_ROUTINE_TYPES.has(routine.type) &&
    (routine.endRunAfterDamage === undefined ||
      (routine.type === "do_damage" && routine.endRunAfterDamage === true)) &&
    onlyAllowedDefinedFields(routine, fields)
  );
}

function fixedVisibleRoutine(routine: VisibleEffectiveSubroutine): boolean {
  if (
    !FIXED_ROUTINE_TYPES.has(routine.type) ||
    routine.dynamicSourceKind !== undefined ||
    (routine.endRunAfterDamage !== undefined &&
      (routine.type !== "do_damage" || routine.endRunAfterDamage !== true))
  )
    return false;
  if (routine.type !== "set_next_encounter_no_break_subroutines") return true;
  const effect = routine.unbrokenRunEffect;
  // This is a fixed future instruction, not an effect executed by rez. The
  // canonical Run projection and its consumer explicitly carry this marker.
  return (
    onlyAllowedDefinedFields(routine, NO_BREAK_VISIBLE_FIELDS) &&
    effect !== undefined &&
    effect !== null &&
    typeof effect === "object" &&
    !Array.isArray(effect) &&
    effect.preventsFutureBreaking === true &&
    onlyAllowedDefinedFields(effect, NO_BREAK_EFFECT_FIELDS)
  );
}

function fixedNonnegative(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function capabilityMetadataOnly(value: object): boolean {
  const metadata = value as Record<string, unknown>;
  return (
    (metadata.capabilityKey === undefined ||
      typeof metadata.capabilityKey === "string") &&
    (metadata.abilityKey === undefined ||
      typeof metadata.abilityKey === "string") &&
    (metadata.addressability === undefined ||
      (Array.isArray(metadata.addressability) &&
        metadata.addressability.every((entry) =>
          ["plan", "action", "choice", "quote", "debug"].includes(entry),
        )))
  );
}

function unchangedAccessCount(
  modifier: CardAccessCountModifierImplementation,
): boolean {
  return (
    onlyKnownFields(modifier, ACCESS_COUNT_FIELDS) &&
    modifier.sourceZone === "runner_installed" &&
    modifier.activeWhile === "installed" &&
    modifier.visibility === "public" &&
    (modifier.server === "hq" || modifier.server === "rd") &&
    fixedNonnegative(modifier.amount)
  );
}

function unchangedHostedCredits(
  source: RestrictedHostedCreditSourceImplementation,
): boolean {
  return (
    source.refresh !== undefined &&
    onlyKnownFields(source, HOSTED_INSTALL_FIELDS) &&
    onlyKnownFields(source.refresh, HOSTED_REFRESH_FIELDS) &&
    fixedNonnegative(source.capacity) &&
    source.counterType === "bit" &&
    source.usableFor.length === 1 &&
    (source.usableFor[0] === "install_programs" ||
      source.usableFor[0] === "using_icebreaker_during_run_non_noisy") &&
    source.refresh.timing === "start_of_runner_turn" &&
    source.refresh.mode === "refill_to_capacity_if_used" &&
    (source.allowUseWhileOverwritingSource === undefined ||
      source.allowUseWhileOverwritingSource === true) &&
    source.requireHostedBreakerForIcebreakerUse === undefined &&
    source.requireSelfBreakerForIcebreakerUse === undefined
  );
}

function finiteScoredRezCredits(
  source: RestrictedHostedCreditSourceImplementation,
): boolean {
  return (
    source.availability === "corp_scored" &&
    source.onEmpty === "retain" &&
    source.counterType === "bit" &&
    source.usableFor.length === 1 &&
    source.usableFor[0] === "rez_ice" &&
    (source.spendPolicy === undefined ||
      source.spendPolicy === "automatic_scoring_order") &&
    onlyKnownFields(source, {
      availability: true,
      onEmpty: true,
      counterType: true,
      usableFor: true,
      spendPolicy: true,
    })
  );
}

function unchangedScoredAgendaDifficulty(
  modifier: CardAgendaDifficultyModifierImplementation,
): boolean {
  return (
    onlyKnownFields(modifier, AGENDA_DIFFICULTY_FIELDS) &&
    onlyKnownFields(modifier.appliesTo, AGENDA_DIFFICULTY_TARGET_FIELDS) &&
    modifier.sourceZone === "corp_scored_agenda" &&
    modifier.activeWhile === "scored" &&
    modifier.side === "corp" &&
    modifier.visibility === "public" &&
    (modifier.operation === "increase" || modifier.operation === "reduce") &&
    fixedNonnegative(modifier.amount) &&
    modifier.appliesTo.cardType === "agenda" &&
    // The title-history predicate belongs to installed Runner sources, not
    // this closed class of unchanged scored-Corp sources.
    modifier.appliesTo.corpScoredSameTitle === undefined &&
    (modifier.appliesTo.subtype === undefined ||
      typeof modifier.appliesTo.subtype === "string") &&
    (modifier.appliesTo.sameServerAsSource === undefined ||
      typeof modifier.appliesTo.sameServerAsSource === "boolean")
  );
}

function unchangedScoreTrigger(
  source: CardScoredAgendaImplementation,
): boolean {
  if (!capabilityMetadataOnly(source)) return false;
  if (source.kind === "gain_credits_on_score")
    return (
      onlyKnownFields(source, ON_SCORE_CREDITS_FIELDS) &&
      source.recipient === "corp" &&
      fixedNonnegative(source.amount) &&
      source.visibility === "public"
    );
  return (
    source.kind === "shuffle_selected_hq_agendas_into_rd_gain_credits" &&
    onlyKnownFields(source, ON_SCORE_SHUFFLE_FIELDS) &&
    fixedNonnegative(source.creditPerAgendaPoint) &&
    source.shuffleSelectedIntoRnd === true &&
    source.visibility === "hidden_info_barrier"
  );
}

function unchangedDelayedInstall(
  source: CardHiddenReplacementLongtailImplementation,
): boolean {
  return (
    source.kind === "delayed_install_with_counter_countdown" &&
    onlyKnownFields(source, DELAYED_INSTALL_FIELDS) &&
    capabilityMetadataOnly(source) &&
    source.visibility === "hidden_info_barrier"
  );
}

function unchangedPrepCreditBonus(
  source: CardRunnerUtilityLongtailImplementation,
): boolean {
  return (
    source.kind === "first_prep_credit_gain_bonus" &&
    onlyKnownFields(source, PREP_CREDIT_BONUS_FIELDS) &&
    capabilityMetadataOnly(source) &&
    source.amount === 1 &&
    source.limit === "once_per_prep" &&
    source.visibility === "public"
  );
}

function unchangedRootInstallCost(
  modifier: CardInstallCostModifierImplementation,
): boolean {
  return (
    onlyKnownFields(modifier, INSTALL_COST_FIELDS) &&
    onlyKnownFields(modifier.appliesTo, INSTALL_COST_TARGET_FIELDS) &&
    modifier.sourceZone === "corp_root" &&
    modifier.activeWhile === "rezzed" &&
    modifier.visibility === "public" &&
    (modifier.operation === "reduce" || modifier.operation === "increase") &&
    fixedNonnegative(modifier.amount) &&
    modifier.appliesTo.side === "corp" &&
    modifier.appliesTo.cardType === "ice" &&
    (modifier.appliesTo.sameServerAsSource === undefined ||
      typeof modifier.appliesTo.sameServerAsSource === "boolean") &&
    (modifier.appliesTo.selectedServerAsSource === undefined ||
      typeof modifier.appliesTo.selectedServerAsSource === "boolean")
  );
}

function unchangedDrawReplacement(
  source: CardRemainingReplacementLongtailImplementation,
): boolean {
  return (
    source.kind === "hidden_draw_keep_or_top_replacement" &&
    onlyKnownFields(source, DRAW_REPLACEMENT_FIELDS) &&
    capabilityMetadataOnly(source) &&
    source.extraDraw === 1 &&
    source.visibility === "hidden_info_barrier"
  );
}

function unchangedOtherFortReturn(
  window: CardFortRunWindowImplementation,
): boolean {
  return (
    window.kind === "corp_return_passed_ice_to_hq" &&
    onlyKnownFields(window, PASSED_ICE_RETURN_FIELDS) &&
    capabilityMetadataOnly(window) &&
    window.timing === "after_runner_passes_this_ice" &&
    window.visibility === "public" &&
    (window.mode === "required_pay_or_return"
      ? fixedNonnegative(window.paymentAmount) &&
        window.gainCredits === undefined
      : window.mode === "optional_return_gain" &&
        fixedNonnegative(window.gainCredits) &&
        window.paymentAmount === undefined)
  );
}

function fixedSelfStrength(
  modifier: CardIceStrengthModifierImplementation,
): boolean {
  return (
    onlyKnownFields(modifier, SELF_STRENGTH_FIELDS) &&
    onlyKnownFields(modifier.appliesTo, SELF_STRENGTH_TARGET_FIELDS) &&
    modifier.sourceZone === "corp_installed" &&
    modifier.activeWhile === "rezzed" &&
    modifier.visibility === "public" &&
    (modifier.operation === "increase" || modifier.operation === "reduce") &&
    Number.isSafeInteger(modifier.amount) &&
    modifier.amount >= 0 &&
    modifier.appliesTo.side === "corp" &&
    modifier.appliesTo.cardType === "ice" &&
    modifier.appliesTo.sourceCardOnly === true &&
    modifier.appliesTo.subroutineComposition === undefined &&
    (modifier.appliesTo.subtype === undefined ||
      typeof modifier.appliesTo.subtype === "string") &&
    (modifier.appliesTo.sameServerAsSource === undefined ||
      typeof modifier.appliesTo.sameServerAsSource === "boolean") &&
    (modifier.appliesTo.encounteredOnly === undefined ||
      typeof modifier.appliesTo.encounteredOnly === "boolean") &&
    (modifier.appliesTo.position === undefined ||
      modifier.appliesTo.position === "outermost" ||
      modifier.appliesTo.position === "innermost" ||
      modifier.appliesTo.position === "only") &&
    // Rezzing an existing ICE changes no installed positions or counts.
    (modifier.repeat === undefined ||
      (onlyKnownFields(modifier.repeat, SELF_STRENGTH_REPEAT_FIELDS) &&
        modifier.repeat.kind === "for_each_installed_ice" &&
        modifier.repeat.scope === "outside_source_same_server" &&
        modifier.repeat.excludeSource === true &&
        modifier.appliesTo.position === undefined) ||
      (onlyKnownFields(modifier.repeat, SELF_STRENGTH_COUNTER_REPEAT_FIELDS) &&
        modifier.repeat.kind === "for_each_runner_icebreaker_counter" &&
        modifier.repeat.counterType === "rip" &&
        modifier.appliesTo.position === undefined))
  );
}

function implementationRefusal(
  implementation: CardImplementationDefinition,
  scope: SourceScope,
): Refusal | undefined {
  const { inFort, willRez } = scope;
  if (!onlyKnownFields(implementation, FAMILIES))
    return "unmodeled_card_mechanics";
  // This complete closed root contract changes only access-trash prices and
  // its own explicit maintenance/repair state. Foreign ICE rez executes none
  // of those operations; unknown nested fields still fail its shared proof.
  if (scope.corpRoot && knownMaintenanceSource(implementation)) return;
  // Preserve the specific causal diagnosis before inspecting printed routines.
  if (inFort && implementation.relativeIce) return "relative_ice_dependency";
  if (inFort && implementation.variableRez) return "non_fixed_run_facts";
  if (willRez && implementation.rezTargetBinding)
    return "rez_lifecycle_dependency";
  if (willRez && implementation.lifecycle?.on_rez?.length)
    return "rez_lifecycle_dependency";
  for (const key of Object.keys(
    implementation,
  ) as (keyof CardImplementationDefinition)[]) {
    const value = implementation[key];
    if (!hasContent(value)) continue;
    const family = FAMILIES[key];
    switch (family) {
      case "identity":
        break;
      case "static":
        if (
          (key === "advanceable" &&
            (!onlyKnownFields(implementation.advanceable!, { while: true }) ||
              ![
                "installed_before_and_after_rez",
                "installed_and_rezzed",
              ].includes(implementation.advanceable!.while))) ||
          (key === "scoreRestriction" &&
            (!onlyKnownFields(implementation.scoreRestriction!, {
              kind: true,
            }) ||
              implementation.scoreRestriction!.kind !==
                "not_installed_this_turn")) ||
          (key === "unique" &&
            (!onlyKnownFields(implementation.unique!, {
              kind: true,
              controller: true,
            }) ||
              implementation.unique!.kind !== "unique_by_title")) ||
          (key === "corpFortTrashProtection" &&
            (!onlyKnownFields(implementation.corpFortTrashProtection!, {
              kind: true,
            }) ||
              implementation.corpFortTrashProtection!.kind !==
                "other_cards_and_return_advanced_root_on_runner_trash")) ||
          (key === "hardwareDeck" && value !== true)
        )
          return "unmodeled_card_mechanics";
        break;
      case "modifiers":
        if (
          implementation.modifiers!.some(
            (modifier) =>
              !(
                modifier.kind === "ice_strength" && fixedSelfStrength(modifier)
              ) &&
              !(
                scope.foreignRoot &&
                modifier.kind === "break_subroutine_cost" &&
                modifier.visibility === "public" &&
                modifier.sameServerAsSource === true &&
                modifier.sourceZone === "corp_root" &&
                modifier.activeWhile === "rezzed" &&
                modifier.side === "corp" &&
                modifier.operation === "increase" &&
                fixedNonnegative(modifier.amount) &&
                modifier.appliesTo.cardType === "ice" &&
                onlyKnownFields(modifier.appliesTo, { cardType: true }) &&
                onlyKnownFields(modifier, {
                  kind: true,
                  sourceZone: true,
                  activeWhile: true,
                  visibility: true,
                  amount: true,
                  operation: true,
                  side: true,
                  appliesTo: true,
                  sameServerAsSource: true,
                })
              ) &&
              !(
                scope.approach &&
                scope.corpRoot &&
                (modifier.kind === "rez_cost" ||
                  modifier.kind === "ice_strength") &&
                modifier.sourceZone === "corp_root" &&
                modifier.activeWhile === "rezzed" &&
                modifier.visibility === "public" &&
                fixedNonnegative(modifier.amount) &&
                onlyKnownFields(modifier, {
                  kind: true,
                  sourceZone: true,
                  activeWhile: true,
                  visibility: true,
                  amount: true,
                  operation: true,
                  appliesTo: true,
                }) &&
                modifier.appliesTo.cardType === "ice" &&
                typeof modifier.appliesTo.subtype === "string" &&
                (modifier.kind === "rez_cost"
                  ? modifier.operation === "reduce" &&
                    onlyKnownFields(modifier.appliesTo, {
                      cardType: true,
                      subtype: true,
                    })
                  : modifier.operation === "increase" &&
                    modifier.appliesTo.side === "corp" &&
                    onlyKnownFields(modifier.appliesTo, {
                      cardType: true,
                      subtype: true,
                      side: true,
                    }))
              ) &&
              !(
                scope.installedRunner &&
                modifier.kind === "access_count" &&
                unchangedAccessCount(modifier)
              ) &&
              !(
                scope.corpRoot &&
                modifier.kind === "install_cost" &&
                unchangedRootInstallCost(modifier)
              ) &&
              !(
                scope.corpScored &&
                modifier.kind === "agenda_difficulty" &&
                unchangedScoredAgendaDifficulty(modifier)
              ),
          )
        )
          return "modifier_dependency";
        break;
      case "lifecycle":
        if (!onlyKnownFields(implementation.lifecycle!, LIFECYCLE))
          return "unmodeled_card_mechanics";
        if (
          willRez &&
          Object.values(implementation.lifecycle!).some(hasContent)
        )
          return "unmodeled_card_mechanics";
        break;
      case "relative":
      case "variable":
      case "local":
        // On an unchanged background card these source-owned mechanics do not
        // execute on another ICE's rez. They are unmodeled on a fort layer.
        if (inFort) return "unmodeled_card_mechanics";
        break;
      case "rez_cost":
        if (willRez) return "additional_rez_cost_dependency";
        break;
      case "hosted_credits": {
        const source = implementation.restrictedHostedCreditSource!;
        if (
          !(scope.installedRunner && unchangedHostedCredits(source)) &&
          !(
            scope.corpDiscard &&
            scope.corpScored &&
            finiteScoredRezCredits(source)
          )
        )
          return "unmodeled_card_mechanics";
        break;
      }
      case "maintenance_reward": {
        // The cost owner queues this exact income. Ordinary ICE rez pays no
        // maintenance entry; it cannot re-trigger a background scored source.
        const reward = implementation.maintenanceEntryCreditReward!;
        if (
          !scope.corpScored ||
          !onlyKnownFields(reward, {
            capabilityKey: true,
            abilityKey: true,
            addressability: true,
            availability: true,
            trigger: true,
            amount: true,
            visibility: true,
          }) ||
          reward.availability !== "corp_scored" ||
          reward.trigger !== "first_own_maintenance_entry_each_turn" ||
          reward.visibility !== "public" ||
          !Number.isSafeInteger(reward.amount) ||
          reward.amount <= 0
        )
          return "unmodeled_card_mechanics";
        break;
      }
      case "scored_trigger":
        // These exact score-time effects are not triggered again by ICE rez.
        if (
          !scope.corpScored ||
          !unchangedScoreTrigger(implementation.scoredAgenda!)
        )
          return "unmodeled_card_mechanics";
        break;
      case "delayed_install":
        // Only its public mechanism is inspected, never any prepared target.
        // Countdown/installation occurs at Runner start or explicit activation.
        if (
          !scope.installedRunner ||
          !unchangedDelayedInstall(implementation.hiddenReplacementLongtail!)
        )
          return "unmodeled_card_mechanics";
        break;
      case "prep_credit_bonus":
        // The bonus requires a Runner event credit effect, absent in this rez.
        if (
          !scope.installedRunner ||
          !unchangedPrepCreditBonus(implementation.runnerUtilityLongtail!)
        )
          return "unmodeled_card_mechanics";
        break;
      case "draw_replacement":
        // No draw happens: on-rez effects on a newly rezzed layer were denied.
        if (
          !scope.installedRunner ||
          !unchangedDrawReplacement(
            implementation.remainingReplacementLongtail!,
          )
        )
          return "unmodeled_card_mechanics";
        break;
      case "fort_window":
        // A different fort's own pass window cannot execute in this rez step.
        if (
          !(
            (scope.backgroundIce &&
              implementation.fortRunWindows!.every(unchangedOtherFortReturn)) ||
            (scope.corpRoot &&
              implementation.fortRunWindows!.every(
                unchangedMaintenancePreparationRunWindow,
              ))
          )
        )
          return "unmodeled_card_mechanics";
        break;
      case "global":
        return "unmodeled_card_mechanics";
    }
  }
  return undefined;
}

export function certifyPostInstallRezComposition(
  state: GameState,
  ice: readonly VisibleCorpIcePostInstallFortIce[],
): VisibleCorpIcePostInstallRezComposition {
  if (state.pendingChoice)
    return { status: "not_certified", reason: "unmodeled_state_dependency" };
  return certifyFixedRezComposition(state, ice);
}

/** The hand choices leave the installed board in place. At cleanup, seal the
 * finite funding bound separately from the independence of the ICE branches. */
export function quoteCorpArchivesFixedRezComposition(
  state: GameState,
  ice: readonly VisibleCard[],
) {
  const choice = state.pendingChoice;
  if (ice.length < 2 || ice.every((card) => card.rezzed === true))
    return undefined;
  if (choice?.side !== "corp" || choice.stateVersion !== state.stateVersion)
    return undefined;
  const cleanup =
    state.timingPoint === "corp_discard.select_cards" &&
    choice.source === "discard_phase";
  if (
    !cleanup &&
    !(
      state.activeSide === "runner" &&
      isChoiceSourceOf(
        choice.source,
        "runner.successful_hq_run_corp_pay_to_retain_hq",
      )
    )
  )
    return undefined;

  const layers = visibleFixedRezLayers(ice);
  if (
    !layers ||
    certifyFixedRezComposition(state, layers, "before_runner_run").status !==
      "independent_fixed_branches"
  )
    return undefined;
  const rezCreditCeiling = cleanup
    ? fixedArchivesRezCreditCeiling(state, layers)
    : undefined;
  return {
    stateVersion: state.stateVersion,
    iceOrder: layers.map((card) => card.instanceId),
    ...(rezCreditCeiling !== undefined ? { rezCreditCeiling } : {}),
  };
}

// Ordinary approaches only. Bind the remaining stack again after each passage.
const APPROACH_FIELDS = {
  runId: true,
  runnerActionOrdinal: true,
  attackedServerId: true,
  phase: true,
  startOfRunIceRepositionOpen: true,
  position: true,
  brokenSubroutineIndexes: true,
  resolvedSubroutineIndexes: true,
  ignoredSubroutineIndexes: true,
  bartmossUsedBreakerIdsThisEncounter: true,
  blinkUsedSubroutinesByBreakerThisEncounter: true,
  successful: true,
  accessCount: true,
  badPublicityCredits: true,
  approachedIceId: true,
  encounterPassageContext: true,
  executedSubroutineCountThisEncounter: true,
  fatalDamageActiveForEncounter: true,
  noBreakSubroutinesActive: true,
  jackOutLockedUntilEncounterEnds: true,
  traceSuccessBySubroutineIndex: true,
  usedIcebreakerIdsThisEncounter: true,
  nextEncounterFatalDamage: true,
  breakerState: true,
  fullyBrokenIceIds: true,
  lastIcePassage: true,
  hasPassedIce: true,
  lastPassedIceId: true,
} satisfies Partial<Record<keyof NonNullable<GameState["run"]>, true>>;

/** Independent fixed rez prices and encounter effects for any subset of
 * the remaining ICE. Conditional single-layer quotes keep their skip scope. */
export function quoteCorpApproachRezComposition(
  state: GameState,
  ice: readonly VisibleCard[],
) {
  const run = state.run;
  if (
    !run ||
    state.pendingChoice ||
    state.corpTemporaryInstallRezCredits ||
    state.timingPoint !== "run.approach_ice" ||
    run.phase !== "approach_ice" ||
    run.position.kind !== "ice" ||
    run.position.serverId !== run.attackedServerId ||
    run.position.iceIndex < 1 ||
    ice[run.position.iceIndex]?.instanceId !== run.approachedIceId ||
    !onlyAllowedDefinedFields(run, APPROACH_FIELDS) ||
    run.fatalDamageActiveForEncounter ||
    run.noBreakSubroutinesActive ||
    run.jackOutLockedUntilEncounterEnds ||
    run.nextEncounterFatalDamage ||
    run.breakerState?.pendingFreeBreaks.length ||
    Object.keys(run.breakerState?.strengthModifiersByBreakerInstanceId ?? {})
      .length
  )
    return;
  const layers = visibleFixedRezLayers(ice.slice(0, run.position.iceIndex + 1));
  if (
    !layers ||
    layers.at(-1)?.rezzed ||
    layers.filter((l) => !l.rezzed).length < 2
  )
    return;
  for (const [i, layer] of layers.entries()) {
    if (layer.rezzed) continue;
    const post = layer.effectivePostRezRunQuote;
    if (post.targetServerId !== run.attackedServerId) return;
    if (i === layers.length - 1) continue;
    const skip = post.unrezzedOuterContinuation;
    if (
      skip?.runId !== run.runId ||
      skip.skippedIceIds.length !== layers.length - i - 1 ||
      skip.skippedIceIds.some((id, j) => layers[i + j + 1]?.instanceId !== id)
    )
      return;
  }
  if (
    certifyFixedRezComposition(state, layers, "approach").status !==
    "independent_fixed_branches"
  )
    return;
  return {
    stateVersion: state.stateVersion,
    runId: run.runId,
    serverId: run.attackedServerId,
    layers: layers.map((l) => ({
      ice: l.instanceId,
      credits: l.rezzed ? null : l.effectiveRezCostQuote.finalCredits,
    })),
  };
}

export function visibleFixedRezLayers(
  ice: readonly VisibleCard[],
): VisibleCorpIcePostInstallFortIce[] | undefined {
  const layers: VisibleCorpIcePostInstallFortIce[] = [];
  for (const card of ice) {
    if (
      card.known !== true ||
      !card.definitionId ||
      card.type !== "ice" ||
      card.owner !== "corp" ||
      card.controller !== "corp"
    )
      return undefined;
    const knownIce = {
      ...card,
      known: true as const,
      definitionId: card.definitionId,
      type: "ice" as const,
    };
    if (card.rezzed === true && card.effectiveRunQuote) {
      layers.push({
        ...knownIce,
        rezzed: true,
        effectiveRunQuote: card.effectiveRunQuote,
      });
      continue;
    }
    const rez = card.effectiveRezCostQuote;
    const run = card.effectivePostRezRunQuote;
    if (
      card.rezzed !== false ||
      rez?.complete !== true ||
      rez.costKind !== "fixed" ||
      run?.complete !== true
    )
      return undefined;
    layers.push({
      ...knownIce,
      rezzed: false,
      effectiveRezCostQuote: rez,
      effectivePostRezRunQuote: run,
    });
  }
  return layers;
}

// Fixed branches prove run effects compose. A funding ceiling also needs
// every source to lack an income or new rez-payment path during this prefix.
const ARCHIVES_STABLE_REZ_FUNDING_FIELDS = {
  cardDefinitionId: true,
  advanceable: true,
  unique: true,
  modifiers: true,
  printedSubroutines: true,
  icebreakerAbilities: true,
  restrictedHostedCreditSource: true,
  scoredAgenda: true,
  lifecycle: true,
} as const satisfies Partial<Record<keyof CardImplementationDefinition, true>>;

function fixedArchivesRezCreditCeiling(
  state: GameState,
  ice: readonly VisibleCorpIcePostInstallFortIce[],
): number | undefined {
  if (
    state.delayedAccessEffects?.length ||
    state.runnerDelayedEffectInstances?.length ||
    ice.some((card) => {
      const run = card.rezzed
        ? card.effectiveRunQuote
        : card.effectivePostRezRunQuote.effectiveRunQuote;
      return run.subroutines.some(
        ({ type }) =>
          type !== "end_the_run" && type !== "end_the_run_unless_runner_pays",
      );
    })
  )
    return undefined;

  // Identities can act outside the installed-card registry. The two
  // identities must have no active implementation for this proof.
  for (const id of [state.corp.identity, state.runner.identity]) {
    const identity = state.cardInstances[id];
    const definition =
      identity && CARD_DEFINITIONS_BY_ID[identity.definitionId];
    if (
      !identity ||
      !definition ||
      definition.abilities?.length ||
      definition.modifiers?.length ||
      requiredRuntimeImplementations.has(identity.definitionId) ||
      cardImplementationForDefinitionId(identity.definitionId)
    )
      return undefined;
  }
  // The independence proof already verified these exact installed and scored
  // sources. Here their admitted mechanics must also preserve the money cap.
  for (const id of [
    ...state.corp.servers.flatMap(({ ice, root }) => [...ice, ...root]),
    ...state.corp.scoreArea,
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]) {
    const implementation = cardImplementationForDefinitionId(
      state.cardInstances[id]!.definitionId,
    );
    if (!implementation) continue;
    if (
      !onlyKnownFields(implementation, ARCHIVES_STABLE_REZ_FUNDING_FIELDS) ||
      (implementation.lifecycle &&
        (!state.corp.scoreArea.includes(id) ||
          !onlyKnownFields(implementation.lifecycle, { on_score: true })))
    )
      return undefined;
  }

  // The install/rez-only cash expires at Runner start. Stored ICE-only
  // credits are separate from regular cash and consumed by the native payer.
  const ceiling =
    corpGeneralCreditAvailability(state) + corpIceRezCreditsAvailable(state);
  return Number.isSafeInteger(ceiling) ? ceiling : undefined;
}

/** Static independence proof shared by install and current-board previews. */
function certifyFixedRezComposition(
  state: GameState,
  ice: readonly VisibleCorpIcePostInstallFortIce[],
  horizon: "current_board" | "before_runner_run" | "approach" = "current_board",
): VisibleCorpIcePostInstallRezComposition {
  const refuse = (
    reason: Refusal,
  ): VisibleCorpIcePostInstallRezComposition => ({
    status: "not_certified",
    reason,
  });
  if (
    (state.run && horizon !== "approach") ||
    state.trace ||
    state.pendingCorpCreditGainReplacement ||
    state.eventModificationHarness ||
    state.specialZoneHarness ||
    state.ambushHarness?.enabled ||
    state.purgeableRunnerVirusCounters
  )
    return refuse("unmodeled_state_dependency");

  const fortIds = new Set(ice.map((card) => card.instanceId));
  const backgroundIds = new Set<CardInstanceId>([
    ...state.corp.servers.flatMap((server) => [...server.ice, ...server.root]),
    ...state.corp.scoreArea,
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]);
  // Identity-neutral preflight before examining any concealed installed card's
  // definition. Opposing grip/stack/heap and other inactive zones are not read.
  if (hasUnprovenInstalledRunnerVisibility(state))
    return refuse("hidden_background_source");
  for (const id of backgroundIds) {
    const instance = state.cardInstances[id];
    const definition =
      instance && CARD_DEFINITIONS_BY_ID[instance.definitionId];
    const implementation =
      instance && cardImplementationForDefinitionId(instance.definitionId);
    if (
      !instance ||
      !definition ||
      (implementation &&
        implementation.cardDefinitionId !== instance.definitionId) ||
      (!implementation &&
        requiredRuntimeImplementations.has(instance.definitionId)) ||
      !onlyKnownFields(definition, DEFINITION_FIELDS) ||
      !onlyKnownFields(definition.numeric, NUMERIC_FIELDS) ||
      Object.values(definition.numeric).some(
        (value) =>
          value !== null &&
          (typeof value !== "number" || !Number.isFinite(value)),
      )
    )
      return refuse("unmodeled_card_mechanics");
    const inFort = fortIds.has(id);
    if (implementation) {
      const lifecycle = implementation.lifecycle;
      if (
        horizon === "before_runner_run" &&
        (lifecycle?.on_runner_run_start?.length ||
          (state.activeSide === "corp" &&
            lifecycle?.start_of_runner_turn?.length))
      )
        return refuse("unmodeled_state_dependency");
      const reason = implementationRefusal(implementation, {
        inFort,
        willRez: inFort && !instance.rezzed,
        corpDiscard:
          horizon === "before_runner_run" &&
          state.timingPoint === "corp_discard.select_cards",
        installedRunner:
          !inFort &&
          instance.controller === "runner" &&
          instance.zone.side === "runner" &&
          instance.zone.zone === "rig",
        corpRoot:
          !inFort &&
          instance.controller === "corp" &&
          instance.zone.side === "corp" &&
          instance.zone.zone === "serverRoot",
        corpScored:
          !inFort &&
          instance.controller === "corp" &&
          instance.zone.side === "corp" &&
          instance.zone.zone === "scoreArea" &&
          definition.type === "agenda",
        backgroundIce: !inFort && definition.type === "ice",
        approach: horizon === "approach",
        foreignRoot:
          horizon === "approach" &&
          state.corp.servers.some(
            (s) => s.id !== state.run?.attackedServerId && s.root.includes(id),
          ),
      });
      if (reason) return refuse(reason);
    }
    if (definition.modifiers?.length) return refuse("modifier_dependency");
    if (definition.abilities?.length) return refuse("unmodeled_card_mechanics");
  }
  for (const card of ice) {
    const definition = CARD_DEFINITIONS_BY_ID[card.definitionId]!;
    const run = card.rezzed
      ? card.effectiveRunQuote
      : card.effectivePostRezRunQuote.effectiveRunQuote;
    if (
      definition.strengthModel.kind !== "fixed" ||
      !onlyKnownFields(definition.strengthModel, { kind: true, value: true }) ||
      !Number.isSafeInteger(definition.strengthModel.value) ||
      definition.strengthModel.value < 0 ||
      [
        definition.memoryLimitBonus,
        definition.maxHandSizeBonus,
        definition.recurringCredits,
        definition.baseLink,
        definition.agendaPoints,
      ].some((amount) => amount !== undefined && amount !== 0) ||
      (definition.subroutines ?? []).some(
        (routine) => !fixedPrintedRoutine(routine),
      ) ||
      run.subroutines.some((routine) => !fixedVisibleRoutine(routine)) ||
      run.conditionalEncounterEffects?.length ||
      run.encounterTemporaryTraceCredits !== undefined
    )
      return refuse("non_fixed_run_facts");
    if (
      !card.rezzed &&
      card.effectiveRezCostQuote.mandatoryAdditionalCosts.agendaPoints !== 0
    )
      return refuse("additional_rez_cost_dependency");
  }
  return { status: "independent_fixed_branches" };
}
