import { isCorpVirusRezCostRule } from "./engine/virus-counter-rules";
import { runnerTrashCostReduction } from "./engine/runner-trash-cost-reduction";
import { stateDependentCreditEffect } from "./engine/state-dependent-credit";
import { isCorpRunRezSurchargeDefinition } from "./engine/run-rez-surcharge";
import { selectedHostedCreditEffect } from "./engine/hosted-credit-selection";
import type { ActivatedCardAbilityImplementation } from "./engine/definition-ability-contracts";
import {
  abilityKey,
  assertAbilityKeyAlias,
  cardDefinitionId,
  capabilityKey,
  type AddressableCapabilityContract,
  type CapabilityKey,
} from "./capability-identity";
import type { CardSpec, SetSpec } from "./contracts";
import type { CardMechanicalSpec } from "./engine/card-mechanical-contracts";
import { assertPlanningAnnotations } from "./planning-annotations";
import {
  deepFreezeSerializable,
  assertStrictlySerializable,
  type DeepReadonly,
} from "./serializable";

export type CardSpecValidationErrorCode =
  | "unknown_contract_field"
  | "invalid_contract_shape"
  | "duplicate_printing_id"
  | "duplicate_capability_key"
  | "missing_capability_key"
  | "missing_capability_text"
  | "orphan_planning_capability"
  | "orphan_capability_text"
  | "forbidden_runtime_identity";

export class CardSpecValidationError extends Error {
  readonly name = "CardSpecValidationError";

  constructor(
    readonly code: CardSpecValidationErrorCode,
    readonly path: string,
    message: string,
  ) {
    super(`${code} at ${path}: ${message}`);
  }
}

const ROOT_KEYS = new Set([
  "schemaVersion",
  "identity",
  "text",
  "rules",
  "engine",
  "planningAnnotations",
  "printings",
  "publication",
]);
const IDENTITY_KEYS = new Set([
  "cardDefinitionId",
  "title",
  "side",
  "cardType",
]);
const TEXT_CONTENT_KEYS = new Set([
  "rulesText",
  "subtitle",
  "flavorText",
  "reminderText",
  "markCounterDisplay",
  "capabilityText",
]);
const TEXT_KEYS = new Set([
  "schemaVersion",
  ...TEXT_CONTENT_KEYS,
  "localizations",
]);
const LOCALIZED_TEXT_KEYS = new Set(["title", ...TEXT_CONTENT_KEYS]);
const LOCALIZATION_KEYS = new Set(["de", "fr"]);
const MARK_COUNTER_DISPLAY_KEYS = new Set(["id", "label", "ariaLabelName"]);
const CAPABILITY_TEXT_KEYS = new Set(["capabilityKey", "actionLabel"]);
const RULES_KEYS = new Set(["schemaVersion", "references"]);
const RULE_REFERENCE_KEYS = new Set(["source", "reference", "note"]);
const ENGINE_KEY_LIST = [
  "schemaVersion",
  "characteristics",
  "abilities",
  "accessEffects",
  "accessHooks",
  "advanceable",
  "rezRestriction",
  "runnerStartAdvancementDebit",
  "runnerCentralRunCreditBanks",
  "runnerStartBoardIncome",
  "runnerConnectionRunProgramme",
  "runnerStartPrivateInspection",
  "runnerDiscardPriceRootTrash",
  "runnerHardwareCollateralOnTrash",
  "runnerLicenseCorpTrash",
  "runnerAgendaSubtypeLicense",
  "runnerAgendaScoreLicense",
  "runnerScoreBonusInterrupt",
  "runnerInstalledCorpTrashProhibition",
  "runnerHardwareTrashReplacement",
  "runnerProgramRipCounterSink",
  "runnerPlayTopOfHeap",
  "corpFortLastIceLoop",
  "corpEncounterRdExchange",
  "corpEncounterProfileCopy",
  "corpFortTrashProtection",
  "runnerCentralPileShunt",
  "corpRunnerDrawDie",
  "corpDamageControl",
  "runnerRdTopTrashAfterSuccess",
  "runnerLicenseEncounterBreak",
  "runnerRunCreditAdvance",
  "runnerAgendaStealOptional",
  "runnerTerritory",
  "runnerDiscardHardwareSalvage",
  "runnerCorpTrashReward",
  "runnerCoreDamageRepair",
  "runnerDiscardPriceInspection",
  "runnerCorpOperationSurcharge",
  "agendaAccessReplacement",
  "corpRootRezCreditOutcome",
  "creditLossRecovery",
  "corpProgramInstallMarker",
  "corpTrashInstalledRunnerSource",
  "corpUtility",
  "runnerDamageDeferral",
  "orderedRunnerProgramHost",
  "damagePreventionSources",
  "flatlineReplacementSources",
  "fortCapacityModifiers",
  "fortRunWindows",
  "hardwareDeck",
  "hiddenReplacementLongtail",
  "hostedProgramCapacity",
  "hostedProgramModifiers",
  "iceEncounter",
  "multiSubtypeIcePass",
  "icebreakerAbilities",
  "icebreakerCreditSourceRestriction",
  "icebreakerEncounterStrengthBonus",
  "icebreakerSubtypeChange",
  "installAdditionalCosts",
  "installCapabilities",
  "installTargetBinding",
  "rezTargetBinding",
  "leavePlayCleanup",
  "lifecycle",
  "maintenance",
  "maintenanceEntryCreditReward",
  "normalMaintenanceReward",
  "runnerInstallationReward",
  "firstDamageReward",
  "corpMaintenance",
  "normalAdvanceReward",
  "modifiers",
  "printedSubroutines",
  "corpArchivesIceHost",
  "corpStartIceConvoy",
  "encounterCompletionIceCounters",
  "regionBaseline",
  "relativeIce",
  "remainingReplacementLongtail",
  "restrictedHostedCreditSource",
  "corpIceReserve",
  "runEncounterInterventions",
  "runnerCounterEffects",
  "runnerEventLongtail",
  "runnerEventTargetedEffect",
  "runnerProgramReserve",
  "runnerSparePartMemory",
  "runnerReserveTrade",
  "runnerProgramSwap",
  "runnerDeckHost",
  "runnerRunStrengthBoost",
  "runnerRunCounterBypass",
  "runnerUtilityLongtail",
  "scoredAgenda",
  "corpBadPublicityDefense",
  "scoreRestriction",
  "selfRezAdditionalCosts",
  "selfRezCostModifiers",
  "selfRezWindows",
  "selfStealCosts",
  "successfulRunFollowups",
  "automaticTagAvoidance",
  "tagPreventionSources",
  "trashPreventionSources",
  "unique",
  "uniqueDirectLongtail",
  "variableRez",
  "virusCounter",
] as const satisfies readonly (keyof CardMechanicalSpec)[];
const ENGINE_KEYS = new Set<string>(ENGINE_KEY_LIST);
type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends <
    Value,
  >() => Value extends Right ? 1 : 2
    ? true
    : false;
type Assert<Condition extends true> = Condition;
type EngineKeyCoverage = Assert<
  Equal<keyof CardMechanicalSpec, (typeof ENGINE_KEY_LIST)[number]>
>;
const engineKeyCoverage: EngineKeyCoverage = true;
void engineKeyCoverage;
const CHARACTERISTIC_KEYS = new Set([
  "subtypes",
  "faction",
  "numeric",
  "playCost",
  "strength",
  "baseLink",
  "memoryLimitBonus",
  "maxHandSizeBonus",
  "recurringCredits",
]);
const NUMERIC_KEYS = new Set([
  "installCost",
  "memoryCost",
  "rezCost",
  "trashCost",
  "advancementRequirement",
  "agendaPoints",
]);
const PRINTING_KEYS = new Set([
  "schemaVersion",
  "printingId",
  "setId",
  "collectorNumber",
  "rarity",
  "variant",
  "faceTextOverride",
]);
const PUBLICATION_KEYS = new Set([
  "schemaVersion",
  "status",
  "blockReason",
  "catalogBlockReason",
]);
const SET_KEYS = new Set([
  "schemaVersion",
  "setId",
  "name",
  "code",
  "sortOrder",
  "displayNames",
  "cardPoolRole",
  "publication",
]);
const SET_PUBLICATION_KEYS = new Set(["status", "blockReason"]);
const ADDRESSABILITY = new Set(["plan", "action", "choice", "quote", "debug"]);
const ACTIVATED_ABILITY_TIMINGS = new Set([
  "runner_main",
  "runner_paid",
  "during_run",
  "runner_cost_penalty_support",
  "access_start",
  "corp_main",
  "corp_paid",
  "corp_encounter",
  "corp_during_run",
  "corp_trace_window",
  "corp_start_run_window",
  "trace_start_window",
  "trace_base_link_window",
  "trace_post_bid_link_window",
  "trace_success_cancel_window",
]);
const FORBIDDEN_RUNTIME_IDENTITIES = new Set([
  "actionId",
  "cardImplementationAbilityIndex",
]);
const FORBIDDEN_ENGINE_DISPLAY_FIELDS = new Set(["label", "text"]);
const ALWAYS_ADDRESSABLE_FAMILIES = new Set([
  "abilities",
  "accessEffects",
  "accessHooks",
  "agendaAccessReplacement",
  "corpProgramInstallMarker",
  "corpTrashInstalledRunnerSource",
  "corpUtility",
  "runnerDamageDeferral",
  "orderedRunnerProgramHost",
  "damagePreventionSources",
  "flatlineReplacementSources",
  "fortRunWindows",
  "hiddenReplacementLongtail",
  "iceEncounter",
  "multiSubtypeIcePass",
  "icebreakerAbilities",
  "icebreakerSubtypeChange",
  "installTargetBinding",
  "rezTargetBinding",
  "maintenanceEntryCreditReward",
  "normalMaintenanceReward",
  "runnerInstallationReward",
  "firstDamageReward",
  "corpMaintenance",
  "normalAdvanceReward",
  "runnerStartAdvancementDebit",
  "runnerCentralRunCreditBanks",
  "runnerStartBoardIncome",
  "runnerConnectionRunProgramme",
  "runnerStartPrivateInspection",
  "runnerDiscardPriceRootTrash",
  "runnerDiscardHardwareSalvage",
  "runnerCorpTrashReward",
  "runnerCoreDamageRepair",
  "runnerDiscardPriceInspection",
  "runnerCorpOperationSurcharge",
  "printedSubroutines",
  "relativeIce",
  "remainingReplacementLongtail",
  "corpIceReserve",
  "runEncounterInterventions",
  "runnerCounterEffects",
  "runnerEventLongtail",
  "runnerEventTargetedEffect",
  "runnerProgramReserve",
  "runnerSparePartMemory",
  "runnerReserveTrade",
  "runnerProgramSwap",
  "runnerDeckHost",
  "runnerRunStrengthBoost",
  "runnerRunCounterBypass",
  "runnerUtilityLongtail",
  "scoredAgenda",
  "selfRezWindows",
  "successfulRunFollowups",
  "automaticTagAvoidance",
  "tagPreventionSources",
  "trashPreventionSources",
  "uniqueDirectLongtail",
  "variableRez",
  "virusCounter",
  "end_of_runner_turn",
]);
const CONDITIONALLY_ADDRESSABLE_KINDS = new Set([
  "server_run_start_restriction",
  "successful_run_before_access_effect",
  "select_rezzed_ice_mark_modifier",
  "score_install_hq_cards_into_new_remote_then_rez",
]);
const FLATLINE_REPLACEMENT_SOURCE_BASE_KEYS = new Set([
  "capabilityKey",
  "abilityKey",
  "addressability",
  "kind",
  "replacement",
  "visibility",
]);
const FLATLINE_REPLACEMENT_SOURCE_KEYS = new Set([
  ...FLATLINE_REPLACEMENT_SOURCE_BASE_KEYS,
  "resolution",
  "cost",
  "damageType",
  "activeOnlyDuring",
  "badPublicity",
]);

const NUMERIC_REPLACEMENT_FIELDS = new Map<string, readonly string[]>([
  [
    "obligation_debt",
    [
      "agendaPointRezCost",
      "gainCreditsOnRez",
      "endTurnCreditDebt",
      "removeDebtCost",
      "agendaPointsOnRemove",
    ],
  ],
  [
    "basic_credit_diversion_to_recurring_credits",
    ["hostedCreditsPerDivertedCredit", "startTurnTakeCredits"],
  ],
  ["runner_draw_tax_tag", ["avoidTagCost"]],
  ["trace_bit_counter_pool_asset", ["addAfterTrace"]],
  ["link_reduction_counter_upgrade", ["linkReductionPerCounter"]],
]);

/**
 * Validates a compile-time typed CardSpec's envelope, authority boundaries,
 * identities, references, and strict serialization. It intentionally does
 * not claim that arbitrary JSON satisfies every deep mechanical union.
 */
export function assertCardSpecContract(spec: CardSpec): void {
  assertStrictlySerializable(spec, "$cardSpec");
  const root = closedObject(spec, ROOT_KEYS, "$cardSpec");
  if (root.schemaVersion !== "card-spec-v1")
    invalid("$cardSpec.schemaVersion", "invalid version");

  const identity = closedObject(
    root.identity,
    IDENTITY_KEYS,
    "$cardSpec.identity",
  );
  if (typeof identity.cardDefinitionId !== "number")
    invalid("$cardSpec.identity.cardDefinitionId", "must be a number");
  cardDefinitionId(identity.cardDefinitionId);
  assertNonEmptyString(identity.title, "$cardSpec.identity.title");
  enumValue(identity.side, ["corp", "runner"], "$cardSpec.identity.side");
  enumValue(
    identity.cardType,
    [
      "identity",
      "event",
      "program",
      "hardware",
      "resource",
      "agenda",
      "operation",
      "asset",
      "upgrade",
      "ice",
    ],
    "$cardSpec.identity.cardType",
  );

  const text = closedObject(root.text, TEXT_KEYS, "$cardSpec.text");
  if (text.schemaVersion !== "canonical-card-text-v1")
    invalid("$cardSpec.text.schemaVersion", "invalid version");
  const capabilityTextKeys = assertCardTextContent(text, "$cardSpec.text");
  if (text.localizations !== undefined)
    assertCardTextLocalizations(text, capabilityTextKeys);

  const rules = closedObject(root.rules, RULES_KEYS, "$cardSpec.rules");
  if (rules.schemaVersion !== "card-rules-v1")
    invalid("$cardSpec.rules.schemaVersion", "invalid version");
  denseArray(rules.references, "$cardSpec.rules.references").forEach(
    (reference, index) => {
      const path = `$cardSpec.rules.references[${index}]`;
      const record = closedObject(reference, RULE_REFERENCE_KEYS, path);
      enumValue(
        record.source,
        ["comprehensive_rules", "card_text", "project_ruling"],
        `${path}.source`,
      );
      assertNonEmptyString(record.reference, `${path}.reference`);
      optionalStringValue(record.note, `${path}.note`);
    },
  );

  const engine = closedObject(root.engine, ENGINE_KEYS, "$cardSpec.engine");
  if (engine.schemaVersion !== "card-mechanical-spec-v1")
    invalid("$cardSpec.engine.schemaVersion", "invalid version");
  const replacement = engine.remainingReplacementLongtail as
    | Record<string, unknown>
    | undefined;
  for (const field of NUMERIC_REPLACEMENT_FIELDS.get(
    String(replacement?.kind),
  ) ?? []) {
    const value = replacement?.[field];
    const minimum = field === "agendaPointRezCost" ? 1 : 0;
    if (!Number.isSafeInteger(value) || Number(value) < minimum)
      invalid(
        `$cardSpec.engine.remainingReplacementLongtail.${field}`,
        minimum === 1
          ? "must be a positive safe integer"
          : "must be a nonnegative safe integer",
      );
  }
  const eventRule = engine.runnerEventLongtail as
    | Record<string, unknown>
    | undefined;
  if (
    eventRule?.kind ===
      "search_stack_install_program_free_then_run_return_or_penalty" &&
    (!Number.isSafeInteger(eventRule.penaltyBase) ||
      Number(eventRule.penaltyBase) < 0)
  )
    invalid(
      "$cardSpec.engine.runnerEventLongtail.penaltyBase",
      "must be a nonnegative safe integer",
    );
  const searchRule = engine.scoredAgenda as Record<string, unknown> | undefined;
  if (
    searchRule?.kind === "paid_rd_search_with_persistent_hand_size_cost" &&
    (!Number.isSafeInteger(searchRule.randomHqDiscardCount) ||
      Number(searchRule.randomHqDiscardCount) < 0)
  )
    invalid(
      "$cardSpec.engine.scoredAgenda.randomHqDiscardCount",
      "must be a nonnegative safe integer",
    );
  const installRun = engine.runnerEventLongtail;
  if (
    installRun &&
    typeof installRun === "object" &&
    "kind" in installRun &&
    installRun.kind === "install_grip_then_central_run"
  ) {
    const path = "$cardSpec.engine.runnerEventLongtail";
    const rule = closedObject(
      installRun,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "additionalClicks",
        "allowedTypes",
        "installPayment",
        "allowedServers",
        "additionalAccesses",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "event" ||
      rule.additionalClicks !== 1 ||
      rule.additionalAccesses !== 2 ||
      rule.installPayment !== "normal" ||
      rule.visibility !== "hidden_info_barrier" ||
      !Array.isArray(rule.allowedTypes) ||
      rule.allowedTypes.join(",") !== "program,hardware" ||
      !Array.isArray(rule.allowedServers) ||
      rule.allowedServers.join(",") !== "hq,rd"
    )
      invalid(
        path,
        "requires a Double Runner event installing a paid program or hardware before a central run with two extra accesses",
      );
  }
  if (engine.automaticTagAvoidance !== undefined) {
    const path = "$cardSpec.engine.automaticTagAvoidance";
    const rule = closedObject(
      engine.automaticTagAvoidance,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "corpCostPerTag",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "hardware" ||
      rule.kind !== "automatic_tag_avoidance" ||
      rule.visibility !== "public" ||
      !Number.isSafeInteger(rule.corpCostPerTag) ||
      Number(rule.corpCostPerTag) < 1
    )
      invalid(
        path,
        "requires public Runner hardware avoidance with a positive Corp price per tag",
      );
  }
  if (engine.corpArchivesIceHost !== undefined) {
    const path = "$cardSpec.engine.corpArchivesIceHost";
    const rule = closedObject(engine.corpArchivesIceHost, new Set(["kind", "maximumPerRez", "strengthPerHostedIce", "visibility"]), path);
    if (identity.side !== "corp" || identity.cardType !== "ice" || rule.kind !== "faceup_archives_ice_at_rez" ||
        rule.visibility !== "public" || !Number.isSafeInteger(rule.maximumPerRez) || Number(rule.maximumPerRez) <= 0 ||
        !Number.isSafeInteger(rule.strengthPerHostedIce) || Number(rule.strengthPerHostedIce) <= 0)
      invalid(path, "requires installed Corp ICE, a positive per-rez limit and public strength per hosted ICE");
  }
  if (engine.corpStartIceConvoy !== undefined) {
    const path = "$cardSpec.engine.corpStartIceConvoy";
    const rule = closedObject(engine.corpStartIceConvoy, new Set(["kind", "strainPerMovedIce", "visibility"]), path);
    if (identity.side !== "corp" || identity.cardType !== "ice" || rule.kind !== "move_outermost_with_optional_inner_neighbor" ||
        rule.visibility !== "public" || !Number.isSafeInteger(rule.strainPerMovedIce) || Number(rule.strainPerMovedIce) <= 0)
      invalid(path, "requires installed Corp ICE movement and positive public strain");
  }
  if (engine.runnerRunCounterBypass !== undefined) {
    const path = "$cardSpec.engine.runnerRunCounterBypass";
    const rule = closedObject(
      engine.runnerRunCounterBypass,
      new Set([
        "counterType",
        "countersPerBypass",
        "excludedFort",
        "visibility",
        "capabilityKey",
        "addressability",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "program" ||
      rule.counterType !== "virus" ||
      rule.excludedFort !== "archives" ||
      rule.visibility !== "public" ||
      !Number.isSafeInteger(rule.countersPerBypass) ||
      Number(rule.countersPerBypass) <= 0
    )
      invalid(
        path,
        "requires a positive publicly paid virus counter group on a Runner program",
      );
  }
  const characteristics = closedObject(
    engine.characteristics,
    CHARACTERISTIC_KEYS,
    "$cardSpec.engine.characteristics",
  );
  assertNonEmptyString(
    characteristics.faction,
    "$cardSpec.engine.characteristics.faction",
  );
  stringArray(
    characteristics.subtypes,
    "$cardSpec.engine.characteristics.subtypes",
  );
  if (engine.encounterCompletionIceCounters !== undefined) {
    const path = "$cardSpec.engine.encounterCompletionIceCounters";
    const rule = closedObject(
      engine.encounterCompletionIceCounters,
      new Set(["when", "counterType", "amount", "sourceStrain", "visibility"]),
      path,
    );
    const sourceAllowed =
      (rule.when === "all_subroutines_broken" &&
        identity.side === "corp" &&
        identity.cardType === "ice") ||
      (rule.when === "all_subroutines_broken_by_source" &&
        identity.side === "runner" &&
        identity.cardType === "program");
    if (
      !sourceAllowed ||
      (rule.sourceStrain !== undefined &&
        (rule.when !== "all_subroutines_broken_by_source" ||
          !(characteristics.subtypes as readonly unknown[]).includes("icebreaker") ||
          !Number.isSafeInteger(rule.sourceStrain) ||
          Number(rule.sourceStrain) <= 0)) ||
      rule.counterType !== "strain" ||
      rule.visibility !== "public" ||
      !Number.isSafeInteger(rule.amount) ||
      Number(rule.amount) <= 0
    )
      invalid(
        path,
        "requires a public positive strain award from the appropriate ICE or breaker source",
      );
  }
  if (engine.runnerDeckHost !== undefined) {
    const path = "$cardSpec.engine.runnerDeckHost";
    const rule = closedObject(
      engine.runnerDeckHost,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "capacity",
        "switchActions",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "hardware" ||
      rule.kind !== "exclusive_deck_host" ||
      rule.capacity !== 2 ||
      rule.switchActions !== 1 ||
      rule.visibility !== "public"
    )
      invalid(
        path,
        "requires public Runner hardware, two Deck slots and a one-action switch",
      );
  }
  const numeric = closedObject(
    characteristics.numeric,
    NUMERIC_KEYS,
    "$cardSpec.engine.characteristics.numeric",
  );
  for (const key of NUMERIC_KEYS)
    nullableNonNegativeNumber(
      numeric[key],
      `$cardSpec.engine.characteristics.numeric.${key}`,
    );
  optionalNonNegativeNumber(
    characteristics.baseLink,
    "$cardSpec.engine.characteristics.baseLink",
  );
  optionalNonNegativeNumber(
    characteristics.memoryLimitBonus,
    "$cardSpec.engine.characteristics.memoryLimitBonus",
  );
  optionalNonNegativeNumber(
    characteristics.maxHandSizeBonus,
    "$cardSpec.engine.characteristics.maxHandSizeBonus",
  );
  optionalNonNegativeNumber(
    characteristics.recurringCredits,
    "$cardSpec.engine.characteristics.recurringCredits",
  );
  if (characteristics.playCost !== null)
    assertPlayCost(
      characteristics.playCost,
      "$cardSpec.engine.characteristics.playCost",
    );
  assertResolvedStrength(
    characteristics.strength,
    "$cardSpec.engine.characteristics.strength",
  );
  if (engine.scoreRestriction !== undefined) {
    const path = "$cardSpec.engine.scoreRestriction";
    const rule = closedObject(engine.scoreRestriction, new Set(["kind"]), path);
    if (
      identity.side !== "corp" ||
      identity.cardType !== "agenda" ||
      rule.kind !== "not_installed_this_turn"
    )
      invalid(path, "requires a Corp agenda and a supported score restriction");
  }
  if (engine.runnerReserveTrade !== undefined) {
    const path = "$cardSpec.engine.runnerReserveTrade";
    const rule = closedObject(
      engine.runnerReserveTrade,
      new Set([
        "capabilityKey",
        "addressability",
        "timing",
        "fromZone",
        "target",
        "capacity",
        "actions",
        "resolveAt",
        "saleCredits",
        "decline",
        "trashGripSubtype",
        "installDiscount",
        "installActions",
        "onSourceLeave",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      engine.runnerProgramReserve !== undefined ||
      engine.runnerSparePartMemory !== undefined ||
      (rule.timing !== "owner_main_outside_run" &&
        rule.timing !== "after_own_installed_program_trash") ||
      (rule.fromZone !== "grip" && rule.fromZone !== "heap") ||
      (rule.decline !== "keep" &&
        rule.decline !== "return" &&
        rule.decline !== "none") ||
      (rule.decline === "none" && rule.saleCredits === null) ||
      (rule.trashGripSubtype !== undefined &&
        (typeof rule.trashGripSubtype !== "string" ||
          !rule.trashGripSubtype.trim())) ||
      !Array.isArray(rule.target) ||
      !rule.target.length ||
      new Set(rule.target).size !== rule.target.length ||
      rule.target.some((t) => t !== "program" && t !== "hardware") ||
      (rule.timing === "after_own_installed_program_trash"
        ? rule.fromZone !== "heap" ||
          rule.target.length !== 1 ||
          rule.target[0] !== "program" ||
          !Number.isSafeInteger(rule.capacity) ||
          Number(rule.capacity) < 1 ||
          rule.actions !== 0 ||
          rule.saleCredits !== null ||
          rule.decline !== "keep" ||
          rule.trashGripSubtype !== undefined
        : rule.capacity !== 1 ||
          !Number.isSafeInteger(rule.actions) ||
          Number(rule.actions) < 1) ||
      rule.resolveAt !== "next_owner_turn_start" ||
      (rule.saleCredits !== null &&
        (!Number.isSafeInteger(rule.saleCredits) ||
          Number(rule.saleCredits) < 0)) ||
      !Number.isSafeInteger(rule.installDiscount) ||
      Number(rule.installDiscount) < 0 ||
      rule.installActions !== 0 ||
      rule.onSourceLeave !== "return_to_heap" ||
      rule.visibility !== "public"
    )
      invalid(path, "invalid delayed reserve trade");
  }
  if (engine.runnerSparePartMemory !== undefined) {
    const path = "$cardSpec.engine.runnerSparePartMemory";
    const reserve = closedObject(
      engine.runnerSparePartMemory,
      new Set([
        "capabilityKey",
        "addressability",
        "timing",
        "fromZone",
        "target",
        "capacity",
        "actions",
        "memoryBonus",
        "onSourceLeave",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      engine.runnerProgramReserve !== undefined ||
      reserve.timing !== "owner_main_outside_run" ||
      reserve.fromZone !== "heap" ||
      !["hardware", "program"].includes(String(reserve.target)) ||
      reserve.capacity !== 1 ||
      !Number.isSafeInteger(reserve.actions) ||
      Number(reserve.actions) <= 0 ||
      !Number.isSafeInteger(reserve.memoryBonus) ||
      Number(reserve.memoryBonus) <= 0 ||
      reserve.onSourceLeave !== "return_to_heap" ||
      reserve.visibility !== "public"
    )
      invalid(path, "invalid spare-part memory reserve");
  }
  if (engine.corpIceReserve !== undefined) {
    const path = "$cardSpec.engine.corpIceReserve";
    const reserve = closedObject(
      engine.corpIceReserve,
      new Set([
        "availability",
        "preparation",
        "capabilityKey",
        "addressability",
        "fromZone",
        "target",
        "capacity",
        "prepareActions",
        "installWindow",
        "installDiscount",
        "onSourceLeave",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "corp" ||
      !["archives", "hq", "hq_or_archives"].includes(
        String(reserve.fromZone),
      ) ||
      (reserve.fromZone === "hq_or_archives" &&
        (reserve.preparation !== "on_score" ||
          reserve.installWindow !== "start_of_owner_turn")) ||
      (reserve.fromZone === "hq" &&
        (reserve.availability !== "installed" ||
          reserve.preparation !== "action" ||
          reserve.installWindow !== "start_of_owner_turn" ||
          reserve.capacity !== 1 ||
          reserve.prepareActions !== 1)) ||
      reserve.target !== "ice" ||
      !["installed", "corp_score_area"].includes(
        String(reserve.availability),
      ) ||
      !["action", "on_score"].includes(String(reserve.preparation)) ||
      !Number.isSafeInteger(reserve.capacity) ||
      Number(reserve.capacity) < 1 ||
      !Number.isSafeInteger(reserve.prepareActions) ||
      Number(reserve.prepareActions) < 0 ||
      (reserve.preparation === "on_score" &&
        (reserve.availability !== "corp_score_area" ||
          identity.cardType !== "agenda" ||
          reserve.prepareActions !== 0)) ||
      ![
        "before_successful_run_finalizes_on_this_fort",
        "start_of_owner_turn",
      ].includes(String(reserve.installWindow)) ||
      (reserve.installWindow ===
        "before_successful_run_finalizes_on_this_fort" &&
        reserve.availability !== "installed") ||
      reserve.onSourceLeave !== "return_to_archives_faceup" ||
      reserve.visibility !== "public" ||
      !Number.isSafeInteger(reserve.installDiscount) ||
      Number(reserve.installDiscount) < 0
    )
      invalid(path, "invalid open ICE reserve");
  }
  if (engine.runnerProgramReserve !== undefined) {
    const path = "$cardSpec.engine.runnerProgramReserve";
    const reserve = closedObject(
      engine.runnerProgramReserve,
      new Set([
        "capabilityKey",
        "addressability",
        "trigger",
        "server",
        "fromZone",
        "target",
        "capacity",
        "wait",
        "installDiscount",
        "installActions",
        "onSourceLeave",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      reserve.trigger !== "successful_run" ||
      !["archives", "hq", "rd"].includes(String(reserve.server)) ||
      reserve.fromZone !== "heap" ||
      reserve.target !== "program" ||
      reserve.capacity !== 1 ||
      reserve.wait !== "before_current_turn" ||
      reserve.installActions !== 1 ||
      reserve.onSourceLeave !== "return_to_heap" ||
      reserve.visibility !== "public" ||
      !Number.isSafeInteger(reserve.installDiscount) ||
      Number(reserve.installDiscount) < 0
    )
      invalid(path, "invalid open program reserve");
  }
  if (engine.accessHooks !== undefined) {
    denseArray(engine.accessHooks, "$cardSpec.engine.accessHooks").forEach(
      (value, index) => {
        const hook = value as Record<string, unknown>;
        if (
          hook.kind !==
          "recover_other_node_or_upgrade_trashed_by_runner_during_access"
        )
          return;
        const path = `$cardSpec.engine.accessHooks[${index}]`;
        const cost = closedObject(
          hook.cost,
          new Set(["credits", "enterMaintenance"]),
          path + ".cost",
        );
        if (
          !Number.isSafeInteger(cost.credits) ||
          Number(cost.credits) < 0 ||
          cost.enterMaintenance !== true ||
          hook.destination !== "hq" ||
          hook.visibility !== "public"
        )
          invalid(
            path,
            "requires a non-negative safe credit price, source maintenance and public HQ recovery",
          );
      },
    );
  }
  if (engine.runnerRunStrengthBoost !== undefined) {
    const path = "$cardSpec.engine.runnerRunStrengthBoost";
    const boost = closedObject(
      engine.runnerRunStrengthBoost,
      new Set([
        "capabilityKey",
        "addressability",
        "timing",
        "cost",
        "target",
        "amount",
        "dieAlternative",
        "duration",
        "visibility",
      ]),
      path,
    );
    const cost = closedObject(
      boost.cost,
      new Set(["tap", "trashSelf"]),
      path + ".cost",
    );
    if (
      Object.values(cost).some((v) => v !== true) ||
      boost.timing !== "during_ice_encounter" ||
      boost.target !== "installed_runner_icebreaker" ||
      !Number.isSafeInteger(boost.amount) ||
      Number(boost.amount) <= 0 ||
      !["current_run", "current_encounter"].includes(String(boost.duration)) ||
      boost.visibility !== "public"
    )
      invalid(
        path,
        "requires active installed breaker support, positive amount and explicit duration",
      );
    if (boost.dieAlternative !== undefined) {
      const die = closedObject(
        boost.dieAlternative,
        new Set(["sides", "successAtLeast", "amount"]),
        path + ".dieAlternative",
      );
      if (
        die.sides !== 6 ||
        !Number.isSafeInteger(die.successAtLeast) ||
        Number(die.successAtLeast) < 1 ||
        Number(die.successAtLeast) > 6 ||
        !Number.isSafeInteger(die.amount) ||
        Number(die.amount) <= 0
      )
        invalid(
          path,
          "requires a positive W6 reward and a threshold from 1 to 6",
        );
    }
  }
  if (engine.maintenanceEntryCreditReward !== undefined) {
    const path = "$cardSpec.engine.maintenanceEntryCreditReward";
    const reward = closedObject(
      engine.maintenanceEntryCreditReward,
      new Set([
        "capabilityKey",
        "abilityKey",
        "addressability",
        "availability",
        "trigger",
        "amount",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "agenda" ||
      reward.availability !== "corp_scored" ||
      reward.trigger !== "first_own_maintenance_entry_each_turn" ||
      reward.visibility !== "public" ||
      !Number.isSafeInteger(reward.amount) ||
      Number(reward.amount) <= 0
    )
      invalid(
        path,
        "requires public first-entry income from a scored Corp agenda",
      );
  }
  if (engine.corpMaintenance !== undefined) {
    const path = "$cardSpec.engine.corpMaintenance";
    const reward = closedObject(
      engine.corpMaintenance,
      new Set([
        "capabilityKey",
        "addressability",
        "visibility",
        "kind",
        "discount",
        "draw",
        "amount",
      ]),
      path,
    );
    const positive = (n: unknown) => Number.isSafeInteger(n) && Number(n) > 0;
    if (
      identity.side !== "corp" ||
      reward.visibility !== "public" ||
      !(
        (reward.kind === "spend_advancement_for_normal_maintenance" &&
          identity.cardType === "asset" &&
          engine.advanceable &&
          positive(reward.discount) &&
          positive(reward.draw) &&
          reward.amount === undefined) ||
        (reward.kind === "first_normal_maintenance_repair_fort" &&
          identity.cardType === "ice" &&
          positive(reward.amount) &&
          reward.discount === undefined &&
          reward.draw === undefined)
      )
    )
      invalid(path, "invalid normal Corp maintenance reward");
  }
  if (engine.advanceable !== undefined) {
    const path = "$cardSpec.engine.advanceable";
    const rule = closedObject(engine.advanceable, new Set(["while"]), path);
    if (
      !["installed_before_and_after_rez", "installed_and_rezzed"].includes(
        String(rule.while),
      )
    )
      invalid(path, "invalid installed advancement window");
  }
  if (engine.rezRestriction !== undefined) {
    const path = "$cardSpec.engine.rezRestriction";
    const rule = closedObject(engine.rezRestriction, new Set(["kind"]), path);
    if (
      identity.side !== "corp" ||
      !["asset", "upgrade"].includes(String(identity.cardType)) ||
      rule.kind !== "runner_tagged"
    )
      invalid(path, "invalid Corp root rez restriction");
  }
  if (engine.runnerCorpOperationSurcharge !== undefined) {
    const path = "$cardSpec.engine.runnerCorpOperationSurcharge";
    const rule = closedObject(
      engine.runnerCorpOperationSurcharge,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "credits",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "additional_credits_to_play_corp_operation" ||
      !Number.isSafeInteger(rule.credits) ||
      Number(rule.credits) <= 0 ||
      rule.visibility !== "public"
    )
      invalid(path, "invalid public operation play fee");
  }
  if (engine.corpProgramInstallMarker !== undefined) {
    const path = "$cardSpec.engine.corpProgramInstallMarker";
    const rule = closedObject(
      engine.corpProgramInstallMarker,
      new Set([
        "kind",
        "markCredits",
        "trashCost",
        "visibility",
        "capabilityKey",
        "addressability",
      ]),
      path,
    );
    const cost = closedObject(
      rule.trashCost,
      new Set(["clicks", "credits"]),
      `${path}.trashCost`,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "asset" ||
      rule.kind !== "mark_installed_program_then_trash_when_tagged" ||
      !Number.isSafeInteger(rule.markCredits) ||
      Number(rule.markCredits) < 1 ||
      !Number.isSafeInteger(cost.clicks) ||
      Number(cost.clicks) < 1 ||
      !Number.isSafeInteger(cost.credits) ||
      Number(cost.credits) < 1 ||
      rule.visibility !== "public"
    )
      invalid(path, "invalid paid program install marker capability");
  }
  if (engine.corpEncounterProfileCopy !== undefined) {
    const path = "$cardSpec.engine.corpEncounterProfileCopy";
    const rule = closedObject(
      engine.corpEncounterProfileCopy,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "ice" ||
      rule.kind !== "copy_current_rezzed_ice_profile_for_half_rez"
    )
      invalid(path, "Invalid encounter profile copy.");
  }
  if (engine.corpEncounterRdExchange !== undefined) {
    const path = "$cardSpec.engine.corpEncounterRdExchange";
    const rule = closedObject(
      engine.corpEncounterRdExchange,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "ice" ||
      rule.kind !== "reveal_top_and_replace_installed_source_with_rezzed_ice"
    )
      invalid(path, "Invalid encounter R&D exchange.");
  }
  if (engine.corpFortTrashProtection !== undefined) {
    const path = "$cardSpec.engine.corpFortTrashProtection";
    const rule = closedObject(
      engine.corpFortTrashProtection,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "upgrade" ||
      rule.kind !== "other_cards_and_return_advanced_root_on_runner_trash"
    )
      invalid(path, "Invalid fort trash protection upgrade.");
  }
  if (engine.corpFortLastIceLoop !== undefined) {
    const path = "$cardSpec.engine.corpFortLastIceLoop";
    const rule = closedObject(
      engine.corpFortLastIceLoop,
      new Set(["hit", "extraJackOutCredits"]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "upgrade" ||
      rule.hit !== 1 ||
      rule.extraJackOutCredits !== 4
    )
      invalid(
        path,
        "The fort loop triggers only on one, with a four-credit jack-out surcharge.",
      );
  }
  if (engine.runnerCentralPileShunt !== undefined) {
    const path = "$cardSpec.engine.runnerCentralPileShunt";
    const rule = closedObject(
      engine.runnerCentralPileShunt,
      new Set(["from", "to"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "hardware" ||
      !(
        (rule.from === "hq" && rule.to === "rd") ||
        (rule.from === "rd" && rule.to === "hq")
      )
    )
      invalid(
        path,
        "An access shunt must replace one central pile with the other.",
      );
  }
  if (engine.corpRunnerDrawDie !== undefined) {
    const path = "$cardSpec.engine.corpRunnerDrawDie";
    const rule = closedObject(
      engine.corpRunnerDrawDie,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "asset" ||
      rule.kind !== "gain_one_or_tagged_discard_per_runner_draw"
    )
      invalid(path, "invalid paid response to an actual Runner draw");
  }
  if (engine.corpDamageControl !== undefined) {
    const path = "$cardSpec.engine.corpDamageControl";
    const rule = closedObject(
      engine.corpDamageControl,
      new Set(["preventRunnerIceTrashCredits", "runnerTrashBadPublicityLimit"]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "asset" ||
      rule.preventRunnerIceTrashCredits !== 4 ||
      rule.runnerTrashBadPublicityLimit !== 4
    )
      invalid(path, "invalid corp damage control node");
  }
  if (engine.runnerInstalledCorpTrashProhibition !== undefined) {
    const path = "$cardSpec.engine.runnerInstalledCorpTrashProhibition";
    const rule = closedObject(
      engine.runnerInstalledCorpTrashProhibition,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      ![
        "protect_installed_runner_hardware",
        "protect_other_installed_runner_resources",
      ].includes(String(rule.kind))
    )
      invalid(path, "invalid installed runner trash prohibition");
  }
  if (engine.runnerScoreBonusInterrupt !== undefined) {
    const path = "$cardSpec.engine.runnerScoreBonusInterrupt";
    const rule = closedObject(
      engine.runnerScoreBonusInterrupt,
      new Set(["kind", "creditCost"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "prevent_scored_agenda_bonus" ||
      rule.creditCost !== 6
    )
      invalid(path, "invalid scored agenda reaction");
  }
  if (engine.runnerAgendaScoreLicense !== undefined) {
    const path = "$cardSpec.engine.runnerAgendaScoreLicense";
    const rule = closedObject(
      engine.runnerAgendaScoreLicense,
      new Set(["kind", "scoreBadPublicity"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "bad_publicity_on_score_no_runner_agenda_win" ||
      rule.scoreBadPublicity !== 1
    )
      invalid(path, "invalid agenda score license");
  }
  if (engine.runnerAgendaSubtypeLicense !== undefined) {
    const path = "$cardSpec.engine.runnerAgendaSubtypeLicense";
    const rule = closedObject(
      engine.runnerAgendaSubtypeLicense,
      new Set([
        "kind",
        "choices",
        "retargetClicks",
        "retargetCredits",
        "bonusAgendaPoints",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "bonus_for_stealing_chosen_agenda_subtype" ||
      !Array.isArray(rule.choices) ||
      rule.choices.join(",") !== "black_ops,gray_ops,research" ||
      rule.retargetClicks !== 2 ||
      rule.retargetCredits !== 5 ||
      rule.bonusAgendaPoints !== 1
    )
      invalid(path, "invalid agenda subtype license");
  }
  if (engine.runnerLicenseEncounterBreak !== undefined) {
    const path = "$cardSpec.engine.runnerLicenseEncounterBreak";
    const rule = closedObject(
      engine.runnerLicenseEncounterBreak,
      new Set(["kind", "debt", "oncePerTurn"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "break_encounter_all_for_action_debt" ||
      rule.debt !== 1 ||
      rule.oncePerTurn !== true
    )
      invalid(path, "invalid licensed encounter break");
  }
  if (engine.runnerRdTopTrashAfterSuccess !== undefined) {
    const path = "$cardSpec.engine.runnerRdTopTrashAfterSuccess";
    const rule = closedObject(
      engine.runnerRdTopTrashAfterSuccess,
      new Set(["kind", "amount"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "trash_top_rd_facedown" ||
      rule.amount !== 1
    )
      invalid(path, "invalid licensed facedown R&D trash");
  }
  if (engine.runnerLicenseCorpTrash !== undefined) {
    const path = "$cardSpec.engine.runnerLicenseCorpTrash";
    const rule = closedObject(
      engine.runnerLicenseCorpTrash,
      new Set(["kind", "count", "amount"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      (rule.kind === "corp_may_trash_two_icebreakers" ||
      rule.kind === "corp_may_shuffle_archives_into_rd" ||
      rule.kind === "runner_may_install_hardware_from_grip_free"
        ? rule.count !== undefined || rule.amount !== undefined
        : rule.kind === "runner_forgo_actions"
          ? rule.amount !== 2 || rule.count !== undefined
          : rule.kind === "remove_corp_bad_publicity"
            ? rule.amount !== undefined || rule.count !== 3
            : rule.kind !== "runner_draw_cards" ||
              rule.amount !== undefined ||
              !Number.isSafeInteger(rule.count) ||
              Number(rule.count) <= 0)
    )
      invalid(path, "invalid Corp trash reaction for a Runner license");
  }
  if (engine.runnerProgramRipCounterSink !== undefined) {
    const path = "$cardSpec.engine.runnerProgramRipCounterSink";
    const rule = closedObject(
      engine.runnerProgramRipCounterSink,
      new Set(["kind", "trashThreshold"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "program" ||
      rule.kind !== "redirect_rip_counter_then_trash_at_run_end" ||
      !Number.isSafeInteger(rule.trashThreshold) ||
      Number(rule.trashThreshold) <= 0
    )
      invalid(path, "invalid installed program RIP placement replacement");
  }
  if (engine.runnerPlayTopOfHeap !== undefined) {
    const path = "$cardSpec.engine.runnerPlayTopOfHeap";
    const rule = closedObject(
      engine.runnerPlayTopOfHeap,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "play_top_as_from_grip_exile_prep"
    )
      invalid(path, "invalid top-of-heap play capability");
  }
  if (engine.runnerHardwareTrashReplacement !== undefined) {
    const path = "$cardSpec.engine.runnerHardwareTrashReplacement";
    const rule = closedObject(
      engine.runnerHardwareTrashReplacement,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "return_hardware_to_grip"
    )
      invalid(
        path,
        "invalid replacement for trashing installed Runner hardware",
      );
  }
  if (engine.runnerHardwareCollateralOnTrash !== undefined) {
    const path = "$cardSpec.engine.runnerHardwareCollateralOnTrash";
    const rule = closedObject(
      engine.runnerHardwareCollateralOnTrash,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "hardware" ||
      rule.kind !== "trash_decks_and_non_cybernetic_hardware"
    )
      invalid(path, "invalid runner hardware trash collateral rule");
  }
  if (engine.runnerRunCreditAdvance !== undefined) {
    const path = "$cardSpec.engine.runnerRunCreditAdvance";
    const rule = closedObject(
      engine.runnerRunCreditAdvance,
      new Set(["kind", "credits", "meatDamageAfterFirstRun"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "hardware" ||
      rule.kind !== "advance_and_repay_at_run_end" ||
      typeof rule.credits !== "number" ||
      !Number.isSafeInteger(rule.credits) ||
      rule.credits <= 0 ||
      typeof rule.meatDamageAfterFirstRun !== "number" ||
      !Number.isSafeInteger(rule.meatDamageAfterFirstRun) ||
      rule.meatDamageAfterFirstRun < 0
    )
      invalid(path, "invalid installed run advance rule");
  }
  if (engine.runnerAgendaStealOptional !== undefined) {
    const path = "$cardSpec.engine.runnerAgendaStealOptional";
    const rule = closedObject(
      engine.runnerAgendaStealOptional,
      new Set(["kind"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "hardware" ||
      rule.kind !== "allow_runner_to_decline_agenda_steal"
    )
      invalid(path, "invalid installed optional agenda steal rule");
  }
  if (engine.runnerTerritory !== undefined) {
    const path = "$cardSpec.engine.runnerTerritory";
    const rule = closedObject(
      engine.runnerTerritory,
      new Set(["kind", "immuneToCorpTrash", "upkeepCredits"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "replace_older_territories" ||
      rule.immuneToCorpTrash !== true ||
      (rule.upkeepCredits !== undefined &&
        (typeof rule.upkeepCredits !== "number" ||
          !Number.isSafeInteger(rule.upkeepCredits) ||
          rule.upkeepCredits < 1))
    )
      invalid(path, "invalid public Runner Territory family");
  }
  if (engine.runnerDiscardHardwareSalvage !== undefined) {
    const path = "$cardSpec.engine.runnerDiscardHardwareSalvage";
    const rule = closedObject(
      engine.runnerDiscardHardwareSalvage,
      new Set(["capabilityKey", "addressability", "kind", "visibility"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "discard_grip_gain_rounded_half_if_hardware" ||
      rule.visibility !== "public"
    )
      invalid(path, "invalid hand salvage income rule");
  }
  if (engine.runnerCorpTrashReward !== undefined) {
    const path = "$cardSpec.engine.runnerCorpTrashReward";
    const rule = closedObject(
      engine.runnerCorpTrashReward,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "creditsPerCard",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "gain_per_node_or_upgrade_trashed_by_runner" ||
      rule.visibility !== "public" ||
      typeof rule.creditsPerCard !== "number" ||
      !Number.isSafeInteger(rule.creditsPerCard) ||
      rule.creditsPerCard <= 0
    )
      invalid(path, "invalid paid Runner trash reward");
  }
  if (engine.runnerCoreDamageRepair !== undefined) {
    const path = "$cardSpec.engine.runnerCoreDamageRepair";
    const rule = closedObject(
      engine.runnerCoreDamageRepair,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "cost",
        "visibility",
      ]),
      path,
    );
    const cost = closedObject(
      rule.cost,
      new Set(["clicks", "credits"]),
      path + ".cost",
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "remove_one_core_damage" ||
      rule.visibility !== "public" ||
      cost.clicks !== 1 ||
      typeof cost.credits !== "number" ||
      !Number.isSafeInteger(cost.credits) ||
      cost.credits < 0
    )
      invalid(path, "invalid paid core damage recovery");
  }
  if (engine.runnerDiscardPriceInspection !== undefined) {
    const path = "$cardSpec.engine.runnerDiscardPriceInspection";
    const rule = closedObject(
      engine.runnerDiscardPriceInspection,
      new Set(["capabilityKey", "addressability", "kind", "visibility"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "discard_grip_then_corp_reveals_hq" ||
      rule.visibility !== "hidden_info_barrier"
    )
      invalid(path, "invalid discard-priced private inspection");
  }
  if (engine.runnerDiscardPriceRootTrash !== undefined) {
    const path = "$cardSpec.engine.runnerDiscardPriceRootTrash";
    const rule = closedObject(
      engine.runnerDiscardPriceRootTrash,
      new Set(["capabilityKey", "addressability", "kind", "visibility"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      (rule.kind !== "discard_grip_then_trash_cheaper_public_root" &&
        rule.kind !== "discard_grip_then_trash_public_black_ice") ||
      rule.visibility !== "public"
    )
      invalid(path, "invalid public root trash price test");
  }
  if (engine.runnerConnectionRunProgramme !== undefined) {
    const path = "$cardSpec.engine.runnerConnectionRunProgramme";
    const rule = closedObject(
      engine.runnerConnectionRunProgramme,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "tagAmount",
        "connectionsPerCredit",
        "playClicks",
        "playCredits",
        "runActions",
        "limit",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "connection_upkeep_distinct_fort_runs" ||
      rule.tagAmount !== 1 ||
      rule.connectionsPerCredit !== 2 ||
      rule.playClicks !== 2 ||
      rule.playCredits !== 1 ||
      rule.runActions !== 3 ||
      rule.limit !== "once_per_turn_by_title" ||
      rule.visibility !== "public"
    )
      invalid(
        path,
        "requires a public Runner Connection upkeep and three distinct paid runs with exact printed parameters",
      );
  }
  if (engine.runnerStartPrivateInspection !== undefined) {
    const path = "$cardSpec.engine.runnerStartPrivateInspection";
    const rule = closedObject(
      engine.runnerStartPrivateInspection,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "cardsPerSource",
        "corpShuffleCreditCost",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      ![
        "corp_select_hq_per_source",
        "look_runner_stack_per_source",
        "look_corp_rd_per_source",
      ].includes(String(rule.kind)) ||
      (rule.kind === "look_corp_rd_per_source"
        ? rule.corpShuffleCreditCost !== 1
        : rule.corpShuffleCreditCost !== undefined) ||
      rule.visibility !== "hidden_info_barrier" ||
      !Number.isSafeInteger(rule.cardsPerSource) ||
      Number(rule.cardsPerSource) <= 0
    )
      invalid(path, "invalid Runner start private inspection");
  }
  if (engine.runnerCentralRunCreditBanks !== undefined) {
    const path = "$cardSpec.engine.runnerCentralRunCreditBanks";
    const rule = closedObject(
      engine.runnerCentralRunCreditBanks,
      new Set(["capabilityKey", "addressability", "kind", "credits"]),
      path,
    );
    const credits = closedObject(rule.credits, new Set(["hq", "rd", "archives"]), path + ".credits");
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "refill_on_runner_start_take_on_matching_success" ||
      Object.values(credits).length === 0 ||
      !Object.values(credits).every((count) => Number.isSafeInteger(count) && Number(count) > 0)
    ) invalid(path, "public positive central-run credit banks require a Runner resource");
  }
  if (engine.runnerStartBoardIncome !== undefined) {
    const path = "$cardSpec.engine.runnerStartBoardIncome";
    const rule = closedObject(
      engine.runnerStartBoardIncome,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "creditsPerCard",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.kind !== "gain_credits_per_rezzed_corp_root" ||
      rule.visibility !== "public" ||
      !Number.isSafeInteger(rule.creditsPerCard) ||
      Number(rule.creditsPerCard) <= 0
    )
      invalid(path, "invalid Runner start income per rezzed Corp root");
  }
  if (engine.runnerStartAdvancementDebit !== undefined) {
    const path = "$cardSpec.engine.runnerStartAdvancementDebit";
    const rule = closedObject(
      engine.runnerStartAdvancementDebit,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "creditsPerAdvancement",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "corp" ||
      !["asset", "upgrade"].includes(String(identity.cardType)) ||
      rule.kind !== "lose_runner_credits_per_advancement" ||
      rule.visibility !== "public" ||
      !Number.isSafeInteger(rule.creditsPerAdvancement) ||
      Number(rule.creditsPerAdvancement) <= 0 ||
      !engine.advanceable
    )
      invalid(path, "invalid installed advancement debit");
  }
  if (engine.normalAdvanceReward !== undefined) {
    const path = "$cardSpec.engine.normalAdvanceReward";
    const reward = closedObject(
      engine.normalAdvanceReward,
      new Set([
        "capabilityKey",
        "abilityKey",
        "addressability",
        "availability",
        "trigger",
        "optional",
        "creditCost",
        "creditCostBasis",
        "amount",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "corp" ||
      reward.availability !== "corp_installed" ||
      reward.trigger !== "first_own_root_basic_advance_per_fort" ||
      (reward.creditCostBasis !== "fixed" &&
        reward.creditCostBasis !== "per_active_copy_in_fort") ||
      reward.optional !== true ||
      reward.visibility !== "public" ||
      !Number.isSafeInteger(reward.creditCost) ||
      Number(reward.creditCost) < 0 ||
      !Number.isSafeInteger(reward.amount) ||
      Number(reward.amount) <= 0
    )
      invalid(
        path,
        "requires optional paid counters after first own root basic Advance per fort",
      );
  }
  for (const key of [
    "normalMaintenanceReward",
    "firstDamageReward",
    "runnerInstallationReward",
  ] as const) {
    if (engine[key] === undefined) continue;
    const path = "$cardSpec.engine." + key;
    const reward = closedObject(
      engine[key],
      new Set([
        "capabilityKey",
        "abilityKey",
        "addressability",
        "availability",
        "trigger",
        "optional",
        "effect",
        "visibility",
      ]),
      path,
    );
    const effect = closedObject(
      reward.effect,
      new Set(["kind", "amount"]),
      path + ".effect",
    );
    if (
      identity.side !== "runner" ||
      reward.availability !== "runner_installed" ||
      reward.trigger !==
        (key === "normalMaintenanceReward"
          ? "first_own_normal_maintenance_completed"
          : key === "firstDamageReward"
            ? "first_runner_damage_suffered_each_turn"
            : "first_own_program_or_hardware_from_heap_or_spare_parts") ||
      reward.optional !== true ||
      reward.visibility !== "public" ||
      effect.kind !== "draw_cards" ||
      !Number.isSafeInteger(effect.amount) ||
      Number(effect.amount) <= 0
    )
      invalid(
        path,
        "requires optional draw after first own normal maintenance",
      );
  }
  if (engine.maintenance !== undefined) {
    const path = "$cardSpec.engine.maintenance";
    const m = closedObject(
      engine.maintenance,
      new Set(["repair", "accessProtection"]),
      path,
    );
    const repair = closedObject(
      m.repair,
      new Set(["actions", "credits", "timing"]),
      path + ".repair",
    );
    for (const key of ["actions", "credits"]) {
      if (!Number.isSafeInteger(repair[key]) || Number(repair[key]) < 0)
        invalid(path + ".repair." + key, "invalid cost");
    }
    if (repair.timing !== "owner_main_outside_run")
      invalid(path + ".repair.timing", "invalid timing");
    if (m.accessProtection !== undefined) {
      const a = closedObject(
        m.accessProtection,
        new Set(["timing", "targets", "cost", "contribution"]),
        path + ".accessProtection",
      );
      if (
        a.timing !== "before_runner_trash_decision" ||
        a.targets !== "other_installed_nodes_and_upgrades_on_source_fort"
      )
        invalid(path, "unsupported access scope");
      const cost = closedObject(
        a.cost,
        new Set(["kind"]),
        path + ".accessProtection.cost",
      );
      if (cost.kind !== "enter_maintenance")
        invalid(path, "invalid maintenance cost");
      const contribution = closedObject(
        a.contribution,
        new Set(["amount", "duration", "replacesOwnPassive"]),
        path + ".accessProtection.contribution",
      );
      if (
        !Number.isSafeInteger(contribution.amount) ||
        Number(contribution.amount) <= 0 ||
        contribution.duration !== "current_access" ||
        contribution.replacesOwnPassive !== true
      )
        invalid(path, "invalid contribution");
      if (
        identity.side !== "corp" ||
        !["asset", "upgrade"].includes(String(identity.cardType))
      )
        invalid(path, "access protection requires a Corp root card");
    }
    if (
      (identity.side === "runner" &&
        !["program", "hardware", "resource"].includes(
          String(identity.cardType),
        )) ||
      (identity.side === "corp" &&
        !["ice", "asset", "upgrade"].includes(String(identity.cardType)))
    )
      invalid(path, "maintenance requires an installed Runner or Corp card");
  }
  if (Array.isArray(engine.fortRunWindows)) {
    for (const [index, value] of engine.fortRunWindows.entries()) {
      if (
        typeof value !== "object" ||
        value === null ||
        !("kind" in value) ||
        value.kind !== "install_grip_program_before_encounter"
      )
        continue;
      const path = `$cardSpec.engine.fortRunWindows[${index}]`;
      const rule = closedObject(
        value,
        new Set([
          "capabilityKey",
          "addressability",
          "kind",
          "timing",
          "cost",
          "fromZone",
          "cardType",
          "installCost",
          "creditDiscount",
          "additionalActions",
          "visibility",
        ]),
        path,
      );
      const cost = closedObject(rule.cost, new Set(["kind"]), path + ".cost");
      if (
        identity.side !== "runner" ||
        engine.maintenance === undefined ||
        rule.timing !== "after_approach_rezzed_ice_before_encounter" ||
        cost.kind !== "enter_maintenance" ||
        rule.fromZone !== "grip" ||
        rule.cardType !== "program" ||
        rule.installCost !== "normal" ||
        (rule.creditDiscount !== undefined &&
          (!Number.isSafeInteger(rule.creditDiscount) ||
            Number(rule.creditDiscount) < 0)) ||
        rule.additionalActions !== 0 ||
        rule.visibility !== "public"
      )
        invalid(path, "unsupported pre-encounter installation contract");
    }
  }
  if (Array.isArray(engine.fortRunWindows))
    for (const [index, value] of engine.fortRunWindows.entries()) {
      if (
        typeof value !== "object" ||
        value === null ||
        !("kind" in value) ||
        value.kind !== "expose_unrezzed_ice_at_run_start"
      )
        continue;
      const path = `$cardSpec.engine.fortRunWindows[${index}]`;
      const rule = closedObject(
        value,
        new Set([
          "capabilityKey",
          "addressability",
          "kind",
          "timing",
          "costs",
          "min",
          "max",
          "target",
          "visibility",
        ]),
        path,
      );
      const costs = denseArray(rule.costs, `${path}.costs`);
      if (
        identity.side !== "runner" ||
        engine.maintenance === undefined ||
        rule.timing !== "run_start_before_first_approach" ||
        rule.target !== "unrezzed_ice_on_attacked_fort" ||
        rule.min !== 1 ||
        rule.max !== 2 ||
        rule.visibility !== "public" ||
        costs.length !== 2
      )
        invalid(path, "unsupported run-start exposure contract");
      const credit = closedObject(
        costs[0],
        new Set(["kind", "amount"]),
        `${path}.costs[0]`,
      );
      const maintenance = closedObject(
        costs[1],
        new Set(["kind", "amount"]),
        `${path}.costs[1]`,
      );
      if (
        credit.kind !== "credit" ||
        !Number.isSafeInteger(credit.amount) ||
        Number(credit.amount) <= 0 ||
        maintenance.kind !== "enter_maintenance" ||
        maintenance.amount !== 1
      )
        invalid(path, "requires credit and source maintenance costs");
    }
  if (Array.isArray(engine.printedSubroutines))
    for (const candidate of engine.printedSubroutines) {
      if (typeof candidate !== "object" || candidate === null) continue;
      const sub = candidate as Record<string, unknown>;
      if (sub.kind !== "corp_optional_paid_same_fort_advancement") continue;
      const path = "$cardSpec.engine.printedSubroutines";
      closedObject(
        sub,
        new Set([
          "capabilityKey",
          "addressability",
          "kind",
          "creditCost",
          "counterAmount",
          "target",
          "visibility",
        ]),
        path,
      );
      if (
        identity.cardType !== "ice" ||
        identity.side !== "corp" ||
        sub.target !== "installed_advanceable_same_fort" ||
        sub.visibility !== "public" ||
        sub.creditCost !== 1 ||
        sub.counterAmount !== 1
      )
        invalid(
          path,
          "requires a public optional one-credit one-counter advancement at this Fort",
        );
    }
  const passProfile = engine.multiSubtypeIcePass;
  if (passProfile !== undefined) {
    const path = "$cardSpec.engine.multiSubtypeIcePass";
    const profile = closedObject(
      passProfile,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "extraNonStrengthSubtypes",
        "ignoreStrengthIncreases",
        "corpCreditsAfterFullyBrokenPass",
        "visibility",
      ]),
      path,
    );
    if (
      identity.cardType !== "ice" ||
      identity.side !== "corp" ||
      profile.kind !== "multi_subtype_ice_fully_broken_pass" ||
      profile.visibility !== "public" ||
      profile.ignoreStrengthIncreases !== true ||
      profile.corpCreditsAfterFullyBrokenPass !== 1 ||
      !Array.isArray(profile.extraNonStrengthSubtypes) ||
      profile.extraNonStrengthSubtypes.join(",") !== "sentry,wall" ||
      !Array.isArray(characteristics.subtypes) ||
      characteristics.subtypes.join(",") !== "code_gate"
    )
      invalid(
        path,
        "requires printed Code Gate and a public bonus after passing completely broken ICE",
      );
  }
  if (engine.corpBadPublicityDefense !== undefined) {
    const path = "$cardSpec.engine.corpBadPublicityDefense";
    const rule = closedObject(
      engine.corpBadPublicityDefense,
      new Set([
        "kind",
        "responseRezCredits",
        "preventionCredits",
        "preventedPoints",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "asset" ||
      rule.kind !== "prevent_runner_bad_publicity_with_rezzed_sysop" ||
      rule.visibility !== "public" ||
      !Number.isSafeInteger(rule.responseRezCredits) ||
      Number(rule.responseRezCredits) < 0 ||
      !Number.isSafeInteger(rule.preventionCredits) ||
      Number(rule.preventionCredits) < 0 ||
      !Number.isSafeInteger(rule.preventedPoints) ||
      Number(rule.preventedPoints) <= 0
    )
      invalid(
        path,
        "requires a public Corp asset with independent non-negative response prices and a positive prevention amount",
      );
  }
  const encounter = engine.iceEncounter as Record<string, unknown> | undefined;
  if (encounter?.kind === "roll_paid_rez_value_dice_to_end_run") {
    const path = "$cardSpec.engine.iceEncounter";
    closedObject(
      encounter,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "visibility",
        "dieFaces",
        "runEndingResults",
        "afterEncounter",
      ]),
      path,
    );
    const after = closedObject(
      encounter.afterEncounter,
      new Set(["counterType", "amount", "ifInsufficient"]),
      `${path}.afterEncounter`,
    );
    const reserve = engine.variableRez as Record<string, unknown> | undefined;
    if (
      identity.cardType !== "ice" ||
      identity.side !== "corp" ||
      encounter.visibility !== "public" ||
      encounter.dieFaces !== 6 ||
      !Array.isArray(encounter.runEndingResults) ||
      !encounter.runEndingResults.length ||
      new Set(encounter.runEndingResults).size !==
        encounter.runEndingResults.length ||
      encounter.runEndingResults.some(
        (result) => !Number.isSafeInteger(result) || result < 1 || result > 6,
      ) ||
      reserve?.kind !== "x_counters" ||
      after.counterType !== reserve.counterType ||
      !Number.isSafeInteger(after.amount) ||
      Number(after.amount) <= 0 ||
      after.ifInsufficient !== "unpreventable_trash"
    )
      invalid(
        path,
        "requires a six-sided public paid-X encounter roll and bound counter decay",
      );
  }
  if (encounter?.kind === "roll_die_set_ice_subtype") {
    const path = "$cardSpec.engine.iceEncounter";
    closedObject(
      encounter,
      new Set([
        "capabilityKey",
        "abilityKey",
        "addressability",
        "kind",
        "visibility",
        "dieFaces",
        "defaultSubtype",
        "subtypesByPair",
      ]),
      path,
    );
    if (
      identity.cardType !== "ice" ||
      identity.side !== "corp" ||
      encounter.visibility !== "public" ||
      encounter.dieFaces !== 6 ||
      encounter.defaultSubtype !== "code_gate" ||
      !Array.isArray(encounter.subtypesByPair) ||
      encounter.subtypesByPair.join(",") !== "sentry,wall,code_gate" ||
      !Array.isArray(characteristics.subtypes) ||
      !characteristics.subtypes.includes("x")
    )
      invalid(
        path,
        "requires a six-sided public ICE-subtype roll and printed X",
      );
  }
  if (encounter?.kind === "installed_card_count_strength_and_subroutines") {
    const path = "$cardSpec.engine.iceEncounter";
    closedObject(
      encounter,
      new Set([
        "capabilityKey",
        "abilityKey",
        "addressability",
        "kind",
        "cardTypes",
        "divisor",
        "rounding",
        "subroutine",
        "visibility",
      ]),
      path,
    );
    closedObject(
      encounter.subroutine,
      new Set(["kind", "visibility"]),
      `${path}.subroutine`,
    );
    if (
      identity.cardType !== "ice" ||
      identity.side !== "corp" ||
      encounter.visibility !== "public" ||
      encounter.rounding !== "down" ||
      !Number.isSafeInteger(encounter.divisor) ||
      Number(encounter.divisor) <= 0 ||
      !Array.isArray(encounter.cardTypes) ||
      !encounter.cardTypes.length ||
      new Set(encounter.cardTypes).size !== encounter.cardTypes.length ||
      encounter.cardTypes.some(
        (type: unknown) => type !== "program" && type !== "hardware",
      ) ||
      (encounter.subroutine as Record<string, unknown> | undefined)?.kind !==
        "end_the_run" ||
      (encounter.subroutine as Record<string, unknown> | undefined)
        ?.visibility !== "public"
    )
      invalid(
        path,
        "requires a positive divisor, distinct installed card types and a public run-end subroutine",
      );
  }
  if (Array.isArray(engine.successfulRunFollowups)) {
    const limits = engine.successfulRunFollowups.filter(
      (r) => r?.kind === "corp_stored_access_limit",
    );
    if (limits.length > 1)
      invalid(
        "$cardSpec.engine.successfulRunFollowups",
        "requires one unambiguous stored-access ceiling per source",
      );
    engine.successfulRunFollowups.forEach((raw, index) => {
      if (raw?.kind !== "corp_stored_access_limit") return;
      const path = `$cardSpec.engine.successfulRunFollowups[${index}]`;
      const rule = closedObject(
        raw,
        new Set([
          "capabilityKey",
          "addressability",
          "kind",
          "timing",
          "target",
          "maximum",
          "upgradeAccess",
          "visibility",
        ]),
        path,
      );
      if (
        identity.side !== "corp" ||
        rule.timing !== "after_successful_run_before_first_access" ||
        rule.target !== "fort_contents" ||
        !Number.isSafeInteger(rule.maximum) ||
        Number(rule.maximum) < 1 ||
        rule.upgradeAccess !== "source_only" ||
        identity.cardType !== "upgrade" ||
        rule.visibility !== "public"
      )
        invalid(
          path,
          "requires a public Corp stored-access ceiling with positive maximum and source-only upgrade access before first access",
        );
    });
  }
  assertVirusCounterScope(engine.virusCounter);
  const hardwareTrashRun = engine.runnerUtilityLongtail as
    | Record<string, unknown>
    | undefined;
  if (hardwareTrashRun?.kind === "hardware_trash_restricted_run") {
    const path = "$cardSpec.engine.runnerUtilityLongtail";
    const rule = closedObject(
      hardwareTrashRun,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "restriction",
        "limit",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      rule.restriction !== "cannot_break_nontrace_damage_subroutines" ||
      rule.limit !== "once_during_own_turn" ||
      rule.visibility !== "public"
    )
      invalid(
        path,
        "requires a once-per-own-turn Runner resource restricted run",
      );
  }
  const installedDepartureDamage = (
    engine.lifecycle as Record<string, unknown> | undefined
  )?.on_own_runner_installation_departure_damage;
  if (installedDepartureDamage !== undefined) {
    const path =
      "$cardSpec.engine.lifecycle.on_own_runner_installation_departure_damage";
    const rule = closedObject(
      installedDepartureDamage,
      new Set(["packets", "visibility", "simultaneousResolution"]),
      path,
    );
    const order = closedObject(
      rule.simultaneousResolution,
      new Set(["kind"]),
      `${path}.simultaneousResolution`,
    );
    if (order.kind !== "order_independent_between_copies")
      invalid(path, "requires equivalent departure packets between copies");
    if (identity.side !== "runner" || rule.visibility !== "public")
      invalid(path, "requires a public Runner installation departure");
    const packets = denseArray(rule.packets, `${path}.packets`);
    if (packets.length === 0)
      invalid(path, "requires at least one damage packet");
    packets.forEach((value, index) => {
      const name = `${path}.packets[${index}]`;
      const packet = closedObject(
        value,
        new Set(["damageType", "amount"]),
        name,
      );
      if (
        !["core", "net", "meat"].includes(String(packet.damageType)) ||
        !Number.isSafeInteger(packet.amount) ||
        Number(packet.amount) <= 0
      )
        invalid(name, "requires a known damage type and a positive amount");
    });
  }
  assertAccessTrashCounterBindings(engine.accessEffects);
  assertAccessAdvancementCreditLoss(engine.accessEffects);
  assertPersistentFortRunLockBindings(
    engine.accessEffects,
    identity.side,
    identity.cardType,
  );
  assertBreakSubroutineCostBindings(
    engine.modifiers,
    identity.side,
    identity.cardType,
  );
  assertRunnerCorpTrashAndBreakAbilityModifiers(
    engine.modifiers,
    identity.side,
  );
  assertCorpScoredTitleDifficultyModifiers(
    engine.modifiers,
    identity.side,
    identity.cardType,
  );
  assertIceStrengthModifierBindings(engine.modifiers);
  assertIcebreakerStrengthModifiers(engine.modifiers, identity.side);
  assertConditionalSubroutineModifiers(
    engine.modifiers,
    identity.side,
    identity.cardType,
  );
  const bypass = engine.runnerUtilityLongtail as
    | Record<string, unknown>
    | undefined;
  if (bypass?.kind === "convert_just_passed_ice_subtype") {
    const path = "$cardSpec.engine.runnerUtilityLongtail";
    closedObject(
      bypass,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "timing",
        "from",
        "to",
        "credits",
        "trashSource",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "program" ||
      bypass.timing !== "after_passing_fully_broken_ice" ||
      bypass.visibility !== "public" ||
      !Array.isArray(bypass.from) ||
      bypass.from.join(",") !== "wall,sentry" ||
      bypass.to !== "code_gate" ||
      bypass.credits !== 3 ||
      bypass.trashSource !== true ||
      !(characteristics.subtypes as readonly unknown[]).includes("icebreaker")
    )
      invalid(
        path,
        "requires a native Icebreaker, source trash and bound Wall/Sentry conversion",
      );
  }
  const swap = engine.corpUtility as Record<string, unknown> | undefined;
  if (swap?.kind === "selective_virus_counter_removal") {
    const path = "$cardSpec.engine.corpUtility";
    closedObject(
      swap,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "maximum",
        "turnStartCredits",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "operation" ||
      swap.maximum !== 2 ||
      swap.turnStartCredits !== 6 ||
      swap.visibility !== "public"
    )
      invalid(
        path,
        "requires zero to two public virus counters and a six-credit turn-start alternative",
      );
  }
  if (swap?.kind === "return_installed_runner_title_copies") {
    const path = "$cardSpec.engine.corpUtility";
    closedObject(
      swap,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "minimumRunnerTags",
        "minimumLifetimeRuns",
        "creditPerCopy",
        "excludedProgramSubtypes",
        "excludedHardwareSubtypes",
        "visibility",
      ]),
      path,
    );
    if (
      identity.cardType !== "operation" ||
      identity.side !== "corp" ||
      swap.visibility !== "public" ||
      ![
        swap.minimumRunnerTags,
        swap.minimumLifetimeRuns,
        swap.creditPerCopy,
      ].every(
        (amount) =>
          typeof amount === "number" &&
          Number.isSafeInteger(amount) &&
          amount > 0,
      ) ||
      !Array.isArray(swap.excludedProgramSubtypes) ||
      !swap.excludedProgramSubtypes.every(
        (s) => s === "stealth" || s === "daemon",
      ) ||
      !Array.isArray(swap.excludedHardwareSubtypes) ||
      !swap.excludedHardwareSubtypes.every(
        (s) => s === "cybernetics" || s === "chip",
      )
    )
      invalid(
        path,
        "requires a tagged Runner, actual game run history, and a public title-copy price",
      );
  }
  if (swap?.kind === "swap_two_installed_ice_then_optional_rez") {
    const path = "$cardSpec.engine.corpUtility";
    closedObject(
      swap,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "targets",
        "optionalRez",
        "visibility",
      ]),
      path,
    );
    if (
      identity.cardType !== "operation" ||
      identity.side !== "corp" ||
      swap.targets !== 2 ||
      swap.optionalRez !== "swapped_ice_normal_cost" ||
      swap.visibility !== "hidden_info_barrier"
    )
      invalid(
        path,
        "requires two distinct installed ICE and optional normal-cost rezzes",
      );
  }
  if (
    swap?.kind === "corp_archives_to_hq" &&
    (swap.activatedRecovery !== undefined ||
      swap.installedIceTrashProtection !== undefined)
  ) {
    const path = "$cardSpec.engine.corpUtility";
    closedObject(
      swap,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "filter",
        "maxSelections",
        "revealToRunner",
        "visibility",
        "activatedRecovery",
        "installedIceTrashProtection",
      ]),
      path,
    );
    const filter = closedObject(
      swap.filter,
      new Set(["cardType"]),
      path + ".filter",
    );
    const amountValid = (value: unknown) =>
      typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
    if (
      identity.side !== "corp" ||
      !["asset", "upgrade"].includes(String(identity.cardType)) ||
      !["ice", "upgrade"].includes(String(filter.cardType)) ||
      swap.maxSelections !== 1 ||
      swap.revealToRunner !== true ||
      swap.visibility !== "hidden_info_barrier"
    )
      invalid(
        path,
        "requires a Corp installed source and reveal of one valid Archives card",
      );
    if (swap.activatedRecovery !== undefined) {
      const cost = closedObject(
        swap.activatedRecovery,
        new Set(["actions", "credits"]),
        path + ".activatedRecovery",
      );
      if (!amountValid(cost.actions) || !amountValid(cost.credits))
        invalid(path, "invalid paid Archives recovery costs");
    }
    if (swap.installedIceTrashProtection !== undefined) {
      const effect = closedObject(
        swap.installedIceTrashProtection,
        new Set(["credits", "mayRezOnAttempt"]),
        path + ".installedIceTrashProtection",
      );
      if (
        !amountValid(effect.credits) ||
        effect.mayRezOnAttempt !== true ||
        filter.cardType !== "ice"
      )
        invalid(
          path,
          "ICE trash protection requires a reaction rez and nonnegative payment",
        );
    }
  }
  const scoredHost = engine.scoredAgenda as Record<string, unknown> | undefined;
  if (scoredHost?.kind === "score_host_operations_per_excess_advancement") {
    const path = "$cardSpec.engine.scoredAgenda";
    closedObject(
      scoredHost,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "perExcessAdvancementCounters",
        "sourceZones",
        "revealWhenHosted",
        "playAsStoredInHq",
        "visibility",
      ]),
      path,
    );
    if (
      identity.side !== "corp" ||
      identity.cardType !== "agenda" ||
      typeof scoredHost.perExcessAdvancementCounters !== "number" ||
      !Number.isSafeInteger(scoredHost.perExcessAdvancementCounters) ||
      scoredHost.perExcessAdvancementCounters <= 0 ||
      !Array.isArray(scoredHost.sourceZones) ||
      scoredHost.sourceZones.join(",") !== "hq,archives" ||
      scoredHost.revealWhenHosted !== true ||
      scoredHost.playAsStoredInHq !== true ||
      scoredHost.visibility !== "hidden_info_barrier"
    )
      invalid(
        path,
        "requires a Corp scored agenda, positive overadvance ratio, typed private zones and public revelation",
      );
  }
  const chooser = engine.icebreakerSubtypeChange as
    | Record<string, unknown>
    | undefined;
  if (
    chooser?.fromRezzedIce !== undefined ||
    chooser?.timing === "runner_main_or_encounter"
  ) {
    const path = "$cardSpec.engine.icebreakerSubtypeChange";
    const contract = closedObject(
      chooser,
      new Set([
        "kind",
        "capabilityKey",
        "addressability",
        "timing",
        "limit",
        "cost",
        "choices",
        "fromRezzedIce",
        "visibility",
      ]),
      path,
    );
    const target = closedObject(
      contract.fromRezzedIce,
      new Set(["excludedKeywords", "resetOnLeave"]),
      path + ".fromRezzedIce",
    );
    const costs = closedObject(
      contract.cost,
      new Set(["credits", "clicks"]),
      path + ".cost",
    );
    if (
      identity.cardType !== "program" ||
      identity.side !== "runner" ||
      !(characteristics.subtypes as readonly unknown[]).includes(
        "icebreaker",
      ) ||
      contract.timing !== "runner_main_or_encounter" ||
      contract.limit !== "once_until_selected" ||
      contract.visibility !== "public" ||
      !Array.isArray(contract.choices) ||
      contract.choices.length ||
      costs.clicks !== 0 ||
      costs.credits !== 0 ||
      target.resetOnLeave !== true ||
      !Array.isArray(target.excludedKeywords) ||
      target.excludedKeywords.join(",") !== "ice,code_gate,wall,sentry"
    )
      invalid(
        path,
        "requires a free once-per-installation choice from public ICE using non-primary keywords",
      );
  }
  if (bypass?.kind === "central_stored_access_trash_and_grip_redraw") {
    const path = "$cardSpec.engine.runnerUtilityLongtail";
    const cost = bypass.redrawCost as Record<string, unknown> | undefined;
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      bypass.handSizeReduction !== 2 ||
      bypass.activation !== "once_per_own_turn" ||
      JSON.stringify(bypass.permittedServers) !== '["hq","rd"]' ||
      bypass.trashOneStoredCard !== true ||
      bypass.includeNormallyUntrashable !== true ||
      !cost ||
      cost.clicks !== 1 ||
      cost.credits !== 2 ||
      Object.keys(cost).length !== 2 ||
      bypass.redrawCount !== 2 ||
      bypass.visibility !== "public"
    )
      invalid(
        path,
        "requires the exact permanent hand-size central action, single free stored trash and paid two-card redraw",
      );
  }
  if (bypass?.kind === "optional_start_turn_hardware_credit_roll") {
    const path = "$cardSpec.engine.runnerUtilityLongtail";
    const reserve = engine.restrictedHostedCreditSource as
      | Record<string, unknown>
      | undefined;
    if (
      identity.side !== "runner" ||
      identity.cardType !== "program" ||
      bypass.dieFaces !== 6 ||
      bypass.expiry !== "end_of_runner_turn" ||
      bypass.visibility !== "public" ||
      JSON.stringify(bypass.amountByRoll) !== "[1,1,1,2,2,3]" ||
      reserve?.counterType !== "bit" ||
      reserve.availability !== "runner_installed" ||
      reserve.onEmpty !== "retain" ||
      JSON.stringify(reserve.usableFor) !== '["install_hardware"]'
    )
      invalid(
        path,
        "requires the exact optional six-sided credit table with a finite Hardware-only reserve",
      );
  }
  if (
    bypass?.kind === "end_turn_consecutive_run_pair" &&
    (identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      bypass.price !== 2 ||
      bypass.runCount !== 2 ||
      bypass.debtIfBothSuccessful !== 1 ||
      bypass.debtOtherwise !== 2 ||
      bypass.limit !== "once_per_turn" ||
      bypass.visibility !== "public")
  )
    invalid(
      "$cardSpec.engine.runnerUtilityLongtail",
      "requires the exact paid Runner end-turn pair and 1/2 action debt",
    );
  if (
    bypass?.kind === "end_turn_die_return_installed_program" &&
    (identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      bypass.visibility !== "public" ||
      bypass.dieFaces !== 6 ||
      bypass.returnOn !== 1)
  )
    invalid(
      "$cardSpec.engine.runnerUtilityLongtail",
      "requires a public Runner resource returning one installed program on a 1",
    );
  for (const candidate of (engine.abilities ?? []) as Array<
    Record<string, unknown>
  >) {
    const effects = candidate.effects as
      | Array<Record<string, unknown>>
      | undefined;
    const programBundle = effects?.find(
      (e) =>
        e.kind === "start_runner_program_install_action_bundle" &&
        e.actionCount === 3,
    );
    if (programBundle) {
      const costs = candidate.costs as
        | Array<Record<string, unknown>>
        | undefined;
      if (
        identity.side !== "runner" ||
        identity.cardType !== "resource" ||
        candidate.kind !== "activated" ||
        candidate.timing !== "runner_main" ||
        costs?.length !== 1 ||
        costs[0]?.kind !== "action" ||
        costs[0]?.amount !== 2 ||
        effects?.length !== 1 ||
        programBundle.temporaryCredit !== 0 ||
        programBundle.allowedActionKind !== "install_program" ||
        programBundle.visibility !== "public"
      )
        invalid(
          "$cardSpec.engine.abilities",
          "the three-install Runner resource profile spends two actions and contributes no credits",
        );
    }
    const random = effects?.find((e) => e.kind === "roll_die_for_base_link");
    if (!random) continue;
    const path = "$cardSpec.engine.abilities";
    const costs = candidate.costs as Array<Record<string, unknown>> | undefined;
    const limit = candidate.limit as Record<string, unknown> | undefined;
    if (
      identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      candidate.kind !== "activated" ||
      candidate.timing !== "trace_base_link_window" ||
      costs?.length !== 1 ||
      costs[0]?.kind !== "credit" ||
      costs[0]?.amount !== 0 ||
      effects?.length !== 1 ||
      random.dieFaces !== 6 ||
      random.visibility !== "public" ||
      random.rewardCreditsOnAvoidTrace !== 1 ||
      limit?.kind !== "one_base_link_card_per_trace_attempt" ||
      limit.scope !== "trace_attempt"
    )
      invalid(
        path,
        "a six-sided Base-Link roll requires its free once-per-trace Runner resource and one-credit avoid-only reward",
      );
  }
  const strengthBoundProgram = bypass?.kind === "strength_bound_stealth_bypass";
  if (strengthBoundProgram) {
    const subtype = characteristics.subtypes as readonly unknown[];
    if (
      identity.side !== "runner" ||
      identity.cardType !== "program" ||
      !subtype.includes("stealth") ||
      subtype.includes("icebreaker") ||
      engine.icebreakerCreditSourceRestriction !== "stealth"
    )
      invalid(
        "$cardSpec.engine.runnerUtilityLongtail",
        "strength-bound bypass requires a non-icebreaker stealth program",
      );
    for (const key of ["passCost", "strengthCost", "strengthGain"])
      if (
        typeof bypass[key] !== "number" ||
        !Number.isSafeInteger(bypass[key]) ||
        Number(bypass[key]) <= 0
      )
        invalid(
          `$cardSpec.engine.runnerUtilityLongtail.${key}`,
          "must be a positive integer",
        );
  }
  if (
    bypass?.kind === "reduce_runner_base_link_and_prohibit_trace_break" &&
    (identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      bypass.baseLinkReduction !== 2)
  )
    invalid(
      "$cardSpec.engine.runnerUtilityLongtail",
      "Invalid installed Runner Trace restriction.",
    );
  if (
    bypass?.kind === "hidden_resource_prevent_encountered_subroutine" &&
    (identity.side !== "runner" ||
      identity.cardType !== "resource" ||
      !(characteristics.subtypes as readonly unknown[]).includes("hidden") ||
      bypass.creditCost !== 2)
  )
    invalid(
      "$cardSpec.engine.runnerUtilityLongtail",
      "Invalid hidden-resource subroutine prevention.",
    );
  if (bypass?.kind === "strength_bound_die_bypass") {
    const subtype = characteristics.subtypes as readonly unknown[];
    if (
      identity.side !== "runner" ||
      identity.cardType !== "program" ||
      !subtype.includes("random") ||
      !subtype.includes("noisy") ||
      subtype.includes("icebreaker") ||
      engine.icebreakerCreditSourceRestriction !== undefined ||
      bypass.passCost !== 2 ||
      bypass.strengthCost !== 3 ||
      bypass.strengthGain !== 1 ||
      bypass.passOnOrBelow !== 4 ||
      bypass.failureCoreDamage !== 1
    )
      invalid(
        "$cardSpec.engine.runnerUtilityLongtail",
        "Invalid paid non-icebreaker dice bypass.",
      );
  }
  if (bypass?.kind === "strength_bound_stealth_trash") {
    const path = "$cardSpec.engine.runnerUtilityLongtail";
    if (
      identity.side !== "runner" ||
      identity.cardType !== "program" ||
      !(characteristics.subtypes as readonly unknown[]).includes(
        "icebreaker",
      ) ||
      engine.icebreakerCreditSourceRestriction !== "stealth"
    )
      invalid(
        path,
        "strength-bound ICE trash requires a Stealth-funded icebreaker",
      );
    if (
      !(
        engine.icebreakerAbilities as
          | readonly Record<string, unknown>[]
          | undefined
      )?.some((ability) => ability.kind === "increase_strength")
    )
      invalid(
        path,
        "strength-bound ICE trash requires a native strength increase",
      );
  }
  assertCharacteristicOwnership(
    identity.cardType,
    characteristics,
    numeric,
    strengthBoundProgram || bypass?.kind === "strength_bound_die_bypass",
  );
  assertCreditPoolConditions(engine, "$cardSpec.engine");
  assertPostPassIceMoveWindows(engine);
  if (engine.variableRez !== undefined) {
    const variableRez = closedObject(
      engine.variableRez,
      new Set([
        "capabilityKey",
        "abilityKey",
        "addressability",
        "kind",
        "additionalCost",
        "additionalCostPerValue",
        "additionalCostPerSubroutine",
        "alternateSubtypes",
        "baseSubtypes",
        "minValue",
        "maxValue",
        "minSubroutines",
        "traceLimitFromValue",
        "counterType",
        "visibility",
      ]),
      "$cardSpec.engine.variableRez",
    );
    if (variableRez.visibility !== "public")
      invalid("$cardSpec.engine.variableRez.visibility", "must be public");
    if (variableRez.kind === "x_strength") {
      for (const key of Object.keys(variableRez))
        if (
          ![
            "capabilityKey",
            "addressability",
            "kind",
            "additionalCostPerValue",
            "minValue",
            "maxValue",
            "traceLimitFromValue",
            "visibility",
          ].includes(key)
        )
          invalid(
            `$cardSpec.engine.variableRez.${key}`,
            "field is not valid for x-strength variable rez",
          );
      optionalNonNegativeNumber(
        variableRez.additionalCostPerValue,
        "$cardSpec.engine.variableRez.additionalCostPerValue",
      );
      optionalNonNegativeNumber(
        variableRez.minValue,
        "$cardSpec.engine.variableRez.minValue",
      );
      optionalNonNegativeNumber(
        variableRez.maxValue,
        "$cardSpec.engine.variableRez.maxValue",
      );
      if (
        variableRez.additionalCostPerValue !== 1 ||
        variableRez.minValue !== 0 ||
        variableRez.maxValue === undefined
      )
        invalid(
          "$cardSpec.engine.variableRez",
          "x-strength requires cost 1, minimum 0, and a maximum",
        );
      for (const key of ["traceLimitFromValue"])
        if (variableRez[key] !== undefined && variableRez[key] !== true)
          invalid(
            `$cardSpec.engine.variableRez.${key}`,
            "must be true when present",
          );
      const strength = closedObject(
        characteristics.strength,
        new Set(["kind", "minimumStrength", "maximumStrength"]),
        "$cardSpec.engine.characteristics.strength",
      );
      if (
        strength.kind !== "paid_x" ||
        strength.minimumStrength !== variableRez.minValue ||
        strength.maximumStrength !== variableRez.maxValue
      )
        invalid(
          "$cardSpec.engine.variableRez",
          "x_strength bounds must match paid_x strength bounds",
        );
    } else if (variableRez.kind === "x_counters") {
      for (const key of Object.keys(variableRez))
        if (
          ![
            "capabilityKey",
            "addressability",
            "kind",
            "additionalCostPerValue",
            "minValue",
            "counterType",
            "visibility",
          ].includes(key)
        )
          invalid(
            `$cardSpec.engine.variableRez.${key}`,
            "field is not valid for x-counters variable rez",
          );
      if (
        identity.cardType !== "ice" ||
        identity.side !== "corp" ||
        !Number.isSafeInteger(variableRez.additionalCostPerValue) ||
        Number(variableRez.additionalCostPerValue) <= 0 ||
        !Number.isSafeInteger(variableRez.minValue) ||
        Number(variableRez.minValue) < 0 ||
        variableRez.counterType !== "deus"
      )
        invalid(
          "$cardSpec.engine.variableRez",
          "x-counters requires positive unit cost, integer minimum and a public counter type",
        );
    } else if (variableRez.kind === "paid_end_the_run_subroutines") {
      for (const key of Object.keys(variableRez))
        if (
          ![
            "capabilityKey",
            "addressability",
            "kind",
            "additionalCostPerSubroutine",
            "minSubroutines",
            "visibility",
          ].includes(key)
        )
          invalid(
            `$cardSpec.engine.variableRez.${key}`,
            "field is not valid for paid subroutines variable rez",
          );
      if (
        variableRez.additionalCostPerSubroutine !== 2 ||
        variableRez.minSubroutines !== 0
      )
        invalid(
          "$cardSpec.engine.variableRez",
          "paid end-the-run subroutines require cost 2 and minimum 0",
        );
    } else if (variableRez.kind === "alternate_subtype") {
      for (const key of Object.keys(variableRez))
        if (
          ![
            "capabilityKey",
            "addressability",
            "kind",
            "additionalCost",
            "baseSubtypes",
            "alternateSubtypes",
            "visibility",
          ].includes(key)
        )
          invalid(
            `$cardSpec.engine.variableRez.${key}`,
            "field is not valid for alternate-subtype variable rez",
          );
      optionalNonNegativeNumber(
        variableRez.additionalCost,
        "$cardSpec.engine.variableRez.additionalCost",
      );
      stringArray(
        variableRez.baseSubtypes,
        "$cardSpec.engine.variableRez.baseSubtypes",
      );
      stringArray(
        variableRez.alternateSubtypes,
        "$cardSpec.engine.variableRez.alternateSubtypes",
      );
      if (
        variableRez.additionalCost === undefined ||
        !Array.isArray(variableRez.baseSubtypes) ||
        variableRez.baseSubtypes.length === 0 ||
        !Array.isArray(variableRez.alternateSubtypes) ||
        variableRez.alternateSubtypes.length === 0
      )
        invalid(
          "$cardSpec.engine.variableRez",
          "alternate subtype requires cost and both subtype sets",
        );
    } else {
      invalid("$cardSpec.engine.variableRez.kind", "unknown variable rez kind");
    }
  }
  if (engine.regionBaseline !== undefined) {
    const region = closedObject(
      engine.regionBaseline,
      new Set([
        "kind",
        "rezOnInstall",
        "installOnlyIfRezAffordable",
        "oneRegionPerFort",
        "trashOlderRegions",
      ]),
      "$cardSpec.engine.regionBaseline",
    );
    if (region.kind !== "region_baseline")
      invalid(
        "$cardSpec.engine.regionBaseline.kind",
        "must be region_baseline",
      );
    for (const key of [
      "rezOnInstall",
      "installOnlyIfRezAffordable",
      "oneRegionPerFort",
      "trashOlderRegions",
    ] as const)
      if (region[key] !== true)
        invalid(`$cardSpec.engine.regionBaseline.${key}`, "must be true");
  }
  if (engine.runnerDamageDeferral !== undefined) {
    const path = "$cardSpec.engine.runnerDamageDeferral";
    const deferral = closedObject(
      engine.runnerDamageDeferral,
      new Set([
        "damageType",
        "incomingController",
        "timing",
        "capabilityKey",
        "addressability",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      !["hardware", "program", "resource"].includes(
        String(identity.cardType),
      ) ||
      !["net", "meat", "core"].includes(String(deferral.damageType)) ||
      !["corp", "runner"].includes(String(deferral.incomingController)) ||
      deferral.timing !== "end_of_turn"
    )
      invalid(
        path,
        "requires a Runner permanent and a scoped turn-end damage packet",
      );
  }
  if (engine.orderedRunnerProgramHost !== undefined) {
    const path = "$cardSpec.engine.orderedRunnerProgramHost";
    const host = closedObject(
      engine.orderedRunnerProgramHost,
      new Set([
        "installExcludesSubtype",
        "rotateActions",
        "rotateCredits",
        "upkeepCredits",
        "capabilityKey",
        "addressability",
      ]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "hardware" ||
      typeof host.installExcludesSubtype !== "string" ||
      !/^[a-z_]+$/.test(host.installExcludesSubtype) ||
      ![host.rotateActions, host.rotateCredits, host.upkeepCredits].every(
        (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0,
      )
    )
      invalid(
        path,
        "requires a Runner hardware host with nonzero exact payable costs and an excluded subtype",
      );
  }
  if (engine.flatlineReplacementSources !== undefined)
    assertFlatlineReplacementSources(
      engine.flatlineReplacementSources,
      "$cardSpec.engine.flatlineReplacementSources",
    );
  for (const [index, raw] of (
    (engine.abilities ?? []) as Array<Record<string, unknown>>
  ).entries()) {
    const costs = raw.costs as Record<string, unknown> | undefined;
    if (
      !costs ||
      typeof costs !== "object" ||
      costs.additionalInstalledCardTrash === undefined
    )
      continue;
    const path = `$cardSpec.engine.abilities[${index}].costs.additionalInstalledCardTrash`;
    const cost = closedObject(
      costs.additionalInstalledCardTrash,
      new Set(["cardType", "amount"]),
      path,
    );
    if (
      identity.side !== "runner" ||
      identity.cardType !== "event" ||
      raw.kind !== "on_play" ||
      costs.kind !== "printed" ||
      cost.cardType !== "hardware" ||
      cost.amount !== 1
    )
      invalid(
        path,
        "requires one installed hardware as an additional Runner event play cost",
      );
  }
  assertDynamicDamageSubroutineBinding(engine);
  if (engine.modifiers !== undefined) {
    if (!Array.isArray(engine.modifiers))
      invalid("$cardSpec.engine.modifiers", "requires an array of modifiers");
    for (const modifier of engine.modifiers) {
      try {
        runnerTrashCostReduction(modifier);
      } catch {
        invalid(
          "$cardSpec.engine.modifiers",
          "requires an exact nonnegative Runner trash-cost reduction",
        );
      }
    }
  }
  if (engine.corpTrashInstalledRunnerSource !== undefined) {
    const rule = closedObject(
      engine.corpTrashInstalledRunnerSource,
      new Set([
        "capabilityKey",
        "addressability",
        "kind",
        "timing",
        "cost",
        "target",
        "trashCannotBePrevented",
        "visibility",
      ]),
      "$cardSpec.engine.corpTrashInstalledRunnerSource",
    );
    const cost = closedObject(
      rule.cost,
      new Set(["clicks", "credits"]),
      "$cardSpec.engine.corpTrashInstalledRunnerSource.cost",
    );
    if (
      typeof rule.trashCannotBePrevented !== "boolean" ||
      cost.clicks !== 1 ||
      typeof cost.credits !== "number" ||
      !Number.isSafeInteger(cost.credits) ||
      cost.credits < 0
    )
      invalid(
        "$cardSpec.engine.corpTrashInstalledRunnerSource",
        "requires explicit prevention semantics and valid independent costs",
      );
  }
  const assertCurrentCreditFormulas = (value: unknown, path: string): void => {
    if (!value || typeof value !== "object") return;
    try {
      stateDependentCreditEffect(value);
    } catch {
      invalid(
        path,
        "requires an exact nonnegative current-credit threshold and branch amounts",
      );
    }
    for (const [key, child] of Object.entries(value))
      assertCurrentCreditFormulas(child, `${path}.${key}`);
  };
  assertCurrentCreditFormulas(engine, "$cardSpec.engine");
  assertActivatedAbilityTimingExtensions(engine.abilities);
  for (const ability of (engine.abilities ??
    []) as ActivatedCardAbilityImplementation[])
    selectedHostedCreditEffect(ability);
  const selectedEffectsIn = (value: unknown): boolean => {
    if (!value || typeof value !== "object") return false;
    const record = value as Record<string, unknown>;
    return (
      (record.kind === "take_hosted_credits" &&
        record.mode === "chosen_up_to_amount") ||
      Object.values(record).some(selectedEffectsIn)
    );
  };
  for (const [key, value] of Object.entries(engine))
    if (key !== "abilities" && selectedEffectsIn(value))
      invalid(
        `$cardSpec.engine.${key}`,
        "selected hosted credits require an activated ability",
      );

  if (Array.isArray(engine.abilities)) {
    for (const [index, raw] of engine.abilities.entries()) {
      if (!raw || typeof raw !== "object") continue;
      const ability = raw as Record<string, unknown>;
      if (!Array.isArray(ability.effects)) continue;
      for (const rawEffect of ability.effects) {
        if ((rawEffect as Record<string, unknown>)?.kind !== "redistribute_installed_corp_ice") continue;
        const path = `$cardSpec.engine.abilities[${index}].effects[0]`;
        const effect = closedObject(rawEffect, new Set(["kind", "visibility", "maximumIce", "rezReduction"]), path);
        if (identity.side !== "corp" || identity.cardType !== "operation" ||
            ability.kind !== "on_play" || ability.costs !== "printed" ||
            ability.effects.length !== 1 || effect.visibility !== "hidden_info_barrier" ||
            !Number.isSafeInteger(effect.maximumIce) || Number(effect.maximumIce) <= 0 ||
            !Number.isSafeInteger(effect.rezReduction) || Number(effect.rezReduction) < 0)
          invalid(path, "requires a single paid Corp operation, a positive ICE limit and nonnegative rez reduction");
      }
    }
  }
  assertActivatedMaintenanceCosts(engine);
  assertTraceSuccessCancelEffects(engine.abilities);
  assertTraceStartFailureEffects(engine.abilities);
  assertConditionalDrawEffects(engine.abilities, identity.side);
  assertTraceInitiationEffects(engine.abilities, identity.side);
  assertCurrentEncounterIceStrengthEffects(engine.abilities, identity.side);
  assertPreparedIceEncounterEffects(engine.abilities, identity.side);
  if (engine.relativeIce !== undefined) {
    const relative = engine.relativeIce as Record<string, unknown>;
    if (
      relative.kind === "faceup_runner_controlled_programs_above_threshold" &&
      (!Number.isSafeInteger(relative.threshold) ||
        Number(relative.threshold) < 0 ||
        !Number.isSafeInteger(relative.strengthBonusPerCount) ||
        Number(relative.strengthBonusPerCount) <= 0 ||
        relative.dynamicDamageSubroutine !== undefined ||
        relative.dynamicTraceSubroutines !== undefined)
    )
      invalid(
        "$cardSpec.engine.relativeIce",
        "requires an exact current public program threshold and positive strength amount",
      );
  }
  for (const ability of (engine.abilities ?? []) as Array<
    Record<string, unknown>
  >) {
    for (const effect of (ability.effects ?? []) as Array<
      Record<string, unknown>
    >) {
      if (effect.successfulRunArchiveService !== undefined) {
        const path =
          "$cardSpec.engine.abilities.make_run.successfulRunArchiveService";
        const keys = [
          "counterAmount",
          "runnerTagAmount",
          "runnerCreditsPerCorpTrash",
          "corpRemovalClicks",
          "corpRemovalCredits",
        ];
        const rule = closedObject(
          effect.successfulRunArchiveService,
          new Set(keys),
          path,
        );
        const target = effect.target as Record<string, unknown> | undefined;
        if (
          identity.side !== "runner" ||
          identity.cardType !== "resource" ||
          ability.kind !== "activated" ||
          ability.timing !== "runner_main" ||
          effect.kind !== "make_run" ||
          effect.visibility !== "public" ||
          target?.kind !== "central_server" ||
          target.server !== "archives" ||
          effect.accessServerOverride !== undefined ||
          effect.successfulRunServerOverride !== undefined ||
          effect.successfulRunAccessReplacement !== undefined ||
          keys.some((key) => rule[key] !== 1)
        )
          invalid(
            path,
            "requires a public Runner Archives run with one counter, tag, credit per marker and exact removal price",
          );
      }
      if (
        effect.distinctTitleLimit !== undefined &&
        (effect.kind !== "search_stack_to_grip" ||
          !Number.isSafeInteger(effect.distinctTitleLimit) ||
          Number(effect.distinctTitleLimit) < 1)
      )
        invalid(
          "$cardSpec.engine.abilities.search_stack_to_grip.distinctTitleLimit",
          "requires a positive integer selection limit",
        );
      if (
        effect.successfulRunHardwareInstallMaxCost !== undefined &&
        (effect.kind !== "make_run" ||
          !Number.isSafeInteger(effect.successfulRunHardwareInstallMaxCost) ||
          Number(effect.successfulRunHardwareInstallMaxCost) < 0 ||
          effect.successfulRunMustMatchChosenTarget !== true)
      )
        invalid(
          "$cardSpec.engine.abilities.make_run.successfulRunHardwareInstallMaxCost",
          "requires a nonnegative printed price limit on a successful run at the chosen fort",
        );
      if (
        effect.kind !== "make_run" ||
        effect.corpRezCostSurcharge === undefined
      )
        continue;
      const surcharge = effect.corpRezCostSurcharge as Record<string, unknown>;
      if (!isCorpRunRezSurchargeDefinition(surcharge))
        invalid(
          "$cardSpec.engine.abilities.make_run.corpRezCostSurcharge",
          "requires a known surcharge with its exact nonnegative fixed amount or positive amount per other fort",
        );
      closedObject(
        surcharge,
        new Set([
          "kind",
          ...(surcharge.kind === "fixed" ? ["amount"] : []),
          ...(surcharge.kind === "per_other_fort_with_rezzed_ice"
            ? ["amountPerFort"]
            : []),
        ]),
        "$cardSpec.engine.abilities.make_run.corpRezCostSurcharge",
      );
    }
  }
  if (
    engine.icebreakerCreditSourceRestriction !== undefined &&
    engine.icebreakerCreditSourceRestriction !== "stealth"
  )
    invalid(
      "$cardSpec.engine.icebreakerCreditSourceRestriction",
      "requires the declared stealth payment restriction",
    );
  for (const ability of (engine.icebreakerAbilities ?? []) as Array<
    Record<string, unknown>
  >) {
    if (ability.additionalCost !== undefined) {
      const cost = closedObject(
        ability.additionalCost,
        new Set(["kind", "amount"]),
        "$cardSpec.engine.icebreakerAbilities.additionalCost",
      );
      if (
        ability.kind !== "break_subroutine" ||
        !["enter_maintenance", "trash_source"].includes(String(cost.kind)) ||
        cost.amount !== 1
      )
        invalid(
          "$cardSpec.engine.icebreakerAbilities.additionalCost",
          "requires one declared source cost on a break ability",
        );
    }
    for (const effect of (ability.onSuccessfulBreak ?? []) as Array<
      Record<string, unknown>
    >) {
      if (
        effect.kind === "add_source_credits_at_run_end" &&
        (!Number.isSafeInteger(effect.amount) || Number(effect.amount) <= 0)
      )
        invalid(
          "$cardSpec.engine.icebreakerAbilities.onSuccessfulBreak",
          "requires a positive exact run-end credit amount",
        );
    }
  }
  assertRunEndCounterAwards(engine);
  if (engine.icebreakerEncounterStrengthBonus !== undefined) {
    const bonus = closedObject(
      engine.icebreakerEncounterStrengthBonus,
      new Set(["kind", "amount", "visibility", "iceSubtype"]),
      "$cardSpec.engine.icebreakerEncounterStrengthBonus",
    );
    if (
      !Number.isSafeInteger(bonus.amount) ||
      Number(bonus.amount) <= 0 ||
      bonus.visibility !== "public" ||
      (bonus.kind !== "against_selected_installed_ice" &&
        bonus.kind !== "per_outer_ice_on_target_fort") ||
      (bonus.kind === "per_outer_ice_on_target_fort"
        ? typeof bonus.iceSubtype !== "string" || !bonus.iceSubtype
        : bonus.iceSubtype !== undefined)
    )
      invalid(
        "$cardSpec.engine.icebreakerEncounterStrengthBonus",
        "requires a positive public bonus and its exact target or current-position family",
      );
  }
  assertRunnerForcedRandomActionTable(engine.uniqueDirectLongtail);

  const capabilityKeys = assertCapabilityIdentities(engine, "$cardSpec.engine");
  for (const key of capabilityTextKeys)
    if (!capabilityKeys.has(key))
      throw new CardSpecValidationError(
        "orphan_capability_text",
        "$cardSpec.text.capabilityText",
        `capability text ${key} must bind an existing engine capability`,
      );
  assertActivatedCapabilityTextCoverage(engine, capabilityTextKeys);
  if (root.planningAnnotations !== undefined) {
    assertPlanningAnnotations(root.planningAnnotations);
    assertPlanningCapabilityReferences(
      root.planningAnnotations,
      capabilityKeys,
    );
  }

  const printingIds = new Set<string>();
  denseArray(root.printings, "$cardSpec.printings").forEach(
    (printing, index) => {
      const path = `$cardSpec.printings[${index}]`;
      const record = closedObject(printing, PRINTING_KEYS, path);
      if (record.schemaVersion !== "printing-spec-v1")
        invalid(`${path}.schemaVersion`, "invalid version");
      assertNonEmptyString(record.printingId, `${path}.printingId`);
      assertNonEmptyString(record.setId, `${path}.setId`);
      optionalStringValue(record.collectorNumber, `${path}.collectorNumber`);
      optionalStringValue(record.rarity, `${path}.rarity`);
      optionalStringValue(record.variant, `${path}.variant`);
      optionalStringValue(record.faceTextOverride, `${path}.faceTextOverride`);
      const printingId = requiredString(
        record.printingId,
        `${path}.printingId`,
      );
      if (printingIds.has(printingId))
        throw new CardSpecValidationError(
          "duplicate_printing_id",
          `${path}.printingId`,
          printingId,
        );
      printingIds.add(printingId);
    },
  );
  assertPublication(root.publication, "$cardSpec.publication");
}

function assertCardTextContent(
  text: Record<string, unknown>,
  path: string,
  requireComplete = false,
): ReadonlySet<CapabilityKey> {
  if (requireComplete)
    assertNonEmptyString(text.rulesText, `${path}.rulesText`);
  else stringValue(text.rulesText, `${path}.rulesText`);
  for (const key of ["subtitle", "flavorText", "reminderText"])
    if (text[key] !== undefined) {
      if (requireComplete || key === "subtitle")
        assertNonEmptyString(text[key], `${path}.${key}`);
      else stringValue(text[key], `${path}.${key}`);
    }
  if (text.markCounterDisplay !== undefined) {
    const displayPath = `${path}.markCounterDisplay`;
    const display = closedObject(
      text.markCounterDisplay,
      MARK_COUNTER_DISPLAY_KEYS,
      displayPath,
    );
    for (const key of MARK_COUNTER_DISPLAY_KEYS)
      assertNonEmptyString(display[key], `${displayPath}.${key}`);
  }
  const capabilityTextKeys = new Set<CapabilityKey>();
  if (text.capabilityText !== undefined)
    denseArray(text.capabilityText, `${path}.capabilityText`).forEach(
      (entry, index) => {
        const entryPath = `${path}.capabilityText[${index}]`;
        const record = closedObject(entry, CAPABILITY_TEXT_KEYS, entryPath);
        if (typeof record.capabilityKey !== "string")
          invalid(`${entryPath}.capabilityKey`, "must be a string");
        const key = capabilityKey(record.capabilityKey);
        if (capabilityTextKeys.has(key))
          invalid(
            `${entryPath}.capabilityKey`,
            "duplicate capability text key",
          );
        capabilityTextKeys.add(key);
        assertNonEmptyString(record.actionLabel, `${entryPath}.actionLabel`);
      },
    );
  return capabilityTextKeys;
}

function assertCardTextLocalizations(
  text: Record<string, unknown>,
  primaryCapabilityKeys: ReadonlySet<CapabilityKey>,
): void {
  const path = "$cardSpec.text.localizations";
  const localizations = closedObject(
    text.localizations,
    LOCALIZATION_KEYS,
    path,
  );
  for (const locale of [
    "de",
    ...(Object.hasOwn(localizations, "fr") ? ["fr"] : []),
  ]) {
    const dePath = `${path}.${locale}`;
    const de = closedObject(localizations[locale], LOCALIZED_TEXT_KEYS, dePath);
    assertNonEmptyString(de.title, `${dePath}.title`);
    assertCardTextContent(text, "$cardSpec.text", true);
    const deCapabilityKeys = assertCardTextContent(de, dePath, true);
    for (const key of TEXT_CONTENT_KEYS) {
      if (key === "rulesText") continue;
      if ((text[key] === undefined) !== (de[key] === undefined))
        invalid(
          de[key] === undefined ? `${dePath}.${key}` : `$cardSpec.text.${key}`,
          "must be present in English and every localized text",
        );
    }
    if (
      primaryCapabilityKeys.size !== deCapabilityKeys.size ||
      [...primaryCapabilityKeys].some((key) => !deCapabilityKeys.has(key))
    )
      invalid(
        `${dePath}.capabilityText`,
        "must translate every primary capability key exactly once",
      );
    if (
      text.markCounterDisplay !== undefined &&
      (text.markCounterDisplay as Record<string, unknown>).id !==
        (de.markCounterDisplay as Record<string, unknown>).id
    )
      invalid(
        `${dePath}.markCounterDisplay.id`,
        "must match the primary counter display identity",
      );
  }
}

function assertActivatedCapabilityTextCoverage(
  engine: Record<string, unknown>,
  capabilityTextKeys: ReadonlySet<CapabilityKey>,
): void {
  if (!Array.isArray(engine.abilities)) return;
  engine.abilities.forEach((ability, index) => {
    if (typeof ability !== "object" || ability === null) return;
    const record = ability as Record<string, unknown>;
    if (
      record.kind !== "activated" ||
      !Array.isArray(record.addressability) ||
      !record.addressability.includes("action") ||
      typeof record.capabilityKey !== "string"
    )
      return;
    const key = capabilityKey(record.capabilityKey);
    if (capabilityTextKeys.has(key)) return;
    throw new CardSpecValidationError(
      "missing_capability_text",
      `$cardSpec.engine.abilities[${index}].capabilityKey`,
      `activated action capability ${key} requires canonical capability text`,
    );
  });
}

function assertFlatlineReplacementSources(value: unknown, path: string): void {
  denseArray(value, path).forEach((entry, index) => {
    const sourcePath = `${path}[${index}]`;
    const source = closedObject(
      entry,
      FLATLINE_REPLACEMENT_SOURCE_KEYS,
      sourcePath,
    );
    const baseKeys = new Set(FLATLINE_REPLACEMENT_SOURCE_BASE_KEYS);
    if (source.kind === "flatline_replacement_from_grip") {
      baseKeys.add("resolution");
      assertExactKeys(source, baseKeys, sourcePath);
      if (source.replacement !== "flatline_tag_replacement")
        invalid(
          `${sourcePath}.replacement`,
          "must be flatline_tag_replacement",
        );
      assertFlatlineTagReplacementResolution(
        source.resolution,
        `${sourcePath}.resolution`,
      );
    } else if (source.kind === "flatline_replacement_installed") {
      baseKeys.add("resolution");
      baseKeys.add("cost");
      assertExactKeys(source, baseKeys, sourcePath);
      if (source.replacement !== "installed_flatline_prevention")
        invalid(
          `${sourcePath}.replacement`,
          "must be installed_flatline_prevention",
        );
      const cost = closedObject(
        source.cost,
        new Set(["kind"]),
        `${sourcePath}.cost`,
      );
      if (cost.kind !== "trash_source")
        invalid(`${sourcePath}.cost.kind`, "must be trash_source");
      assertInstalledFlatlinePreventionResolution(
        source.resolution,
        `${sourcePath}.resolution`,
      );
    } else if (source.kind === "damage_replacement_from_grip") {
      for (const key of ["damageType", "activeOnlyDuring", "badPublicity"])
        baseKeys.add(key);
      assertExactKeys(source, baseKeys, sourcePath);
      if (source.replacement !== "prevent_meat_damage_add_bad_publicity")
        invalid(
          `${sourcePath}.replacement`,
          "must be prevent_meat_damage_add_bad_publicity",
        );
      if (source.damageType !== "meat")
        invalid(`${sourcePath}.damageType`, "must be meat");
      if (source.activeOnlyDuring !== "corp_turn")
        invalid(`${sourcePath}.activeOnlyDuring`, "must be corp_turn");
      if (source.badPublicity !== 2)
        invalid(`${sourcePath}.badPublicity`, "must be 2");
    } else invalid(`${sourcePath}.kind`, "unknown flatline replacement kind");
    if (source.visibility !== "public")
      invalid(`${sourcePath}.visibility`, "must be public");
  });
}

function assertDynamicDamageSubroutineBinding(
  engine: Record<string, unknown>,
): void {
  const printed =
    engine.printedSubroutines === undefined
      ? []
      : denseArray(
          engine.printedSubroutines,
          "$cardSpec.engine.printedSubroutines",
        );
  const derivedDamage = printed.filter((entry) => {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry))
      return false;
    const record = entry as Record<string, unknown>;
    return (
      record.kind === "damage" &&
      record.amount !== null &&
      typeof record.amount === "object" &&
      !Array.isArray(record.amount)
    );
  });
  const relativeIce =
    engine.relativeIce === undefined
      ? undefined
      : closedObject(
          engine.relativeIce,
          new Set([
            "capabilityKey",
            "abilityKey",
            "addressability",
            "kind",
            "strengthBonusPerCount",
            "threshold",
            "dynamicDamageSubroutine",
            "dynamicTraceSubroutines",
          ]),
          "$cardSpec.engine.relativeIce",
        );
  if (relativeIce?.dynamicDamageSubroutine === undefined) {
    if (derivedDamage.length > 0)
      invalid(
        "$cardSpec.engine.printedSubroutines",
        "derived damage requires a relative ICE dynamic-damage owner",
      );
    return;
  }
  if (typeof relativeIce.capabilityKey !== "string")
    invalid(
      "$cardSpec.engine.relativeIce.capabilityKey",
      "must be a capability key",
    );
  const ownerCapabilityKey = capabilityKey(relativeIce.capabilityKey as string);
  const binding = closedObject(
    relativeIce.dynamicDamageSubroutine,
    new Set(["subroutineCapabilityKey", "amountPerCount", "visibility"]),
    "$cardSpec.engine.relativeIce.dynamicDamageSubroutine",
  );
  if (typeof binding.subroutineCapabilityKey !== "string")
    invalid(
      "$cardSpec.engine.relativeIce.dynamicDamageSubroutine.subroutineCapabilityKey",
      "must be a capability key",
    );
  const targetCapabilityKey = capabilityKey(
    binding.subroutineCapabilityKey as string,
  );
  if (
    !Number.isInteger(binding.amountPerCount) ||
    (binding.amountPerCount as number) <= 0
  )
    invalid(
      "$cardSpec.engine.relativeIce.dynamicDamageSubroutine.amountPerCount",
      "must be a positive integer",
    );
  if (binding.visibility !== "public")
    invalid(
      "$cardSpec.engine.relativeIce.dynamicDamageSubroutine.visibility",
      "must be public",
    );
  const targets = printed.filter((entry) => {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry))
      return false;
    return (
      (entry as Record<string, unknown>).capabilityKey === targetCapabilityKey
    );
  });
  if (targets.length !== 1)
    invalid(
      "$cardSpec.engine.relativeIce.dynamicDamageSubroutine.subroutineCapabilityKey",
      targets.length === 0
        ? "must reference exactly one printed subroutine"
        : "must not reference duplicate printed subroutines",
    );
  const target = targets[0] as Record<string, unknown>;
  if (target.kind !== "damage")
    invalid(
      "$cardSpec.engine.relativeIce.dynamicDamageSubroutine.subroutineCapabilityKey",
      "must reference a damage subroutine",
    );
  const amount = closedObject(
    target.amount,
    new Set(["kind", "source", "ownerCapabilityKey"]),
    "$cardSpec.engine.printedSubroutines.dynamicDamage.amount",
  );
  if (
    amount.kind !== "derived" ||
    amount.source !== "relative_ice_dynamic_damage"
  )
    invalid(
      "$cardSpec.engine.printedSubroutines.dynamicDamage.amount",
      "must declare the closed relative ICE derived source",
    );
  if (amount.ownerCapabilityKey !== ownerCapabilityKey)
    invalid(
      "$cardSpec.engine.printedSubroutines.dynamicDamage.amount.ownerCapabilityKey",
      "must reference the owning relative ICE capability",
    );
  if (derivedDamage.length !== 1 || derivedDamage[0] !== targets[0])
    invalid(
      "$cardSpec.engine.printedSubroutines",
      "must contain exactly one derived damage subroutine for the relative ICE owner",
    );
}

function assertFlatlineTagReplacementResolution(
  value: unknown,
  path: string,
): void {
  const resolution = closedObject(
    value,
    new Set([
      "trashSource",
      "removeAllCoreDamage",
      "refreshGripToMax",
      "gainCredits",
      "removeAllTags",
      "futureActionDebt",
      "futureAgendaPointForfeit",
    ]),
    path,
  );
  const required: Record<string, true | number> = {
    trashSource: true,
    removeAllCoreDamage: true,
    refreshGripToMax: true,
    gainCredits: 10,
    removeAllTags: true,
    futureActionDebt: 4,
    futureAgendaPointForfeit: 3,
  };
  for (const [key, expected] of Object.entries(required))
    if (resolution[key] !== expected)
      invalid(`${path}.${key}`, `must be ${String(expected)}`);
}

function assertInstalledFlatlinePreventionResolution(
  value: unknown,
  path: string,
): void {
  const resolution = closedObject(
    value,
    new Set([
      "trashAllGrip",
      "removeAllCoreDamage",
      "maxHandSizeModifier",
      "runnerActionsPerTurnOverride",
      "permanentMeatDamagePrevention",
    ]),
    path,
  );
  const required: Record<string, true | number> = {
    trashAllGrip: true,
    removeAllCoreDamage: true,
    maxHandSizeModifier: -1,
    runnerActionsPerTurnOverride: 3,
    permanentMeatDamagePrevention: true,
  };
  for (const [key, expected] of Object.entries(required))
    if (resolution[key] !== expected)
      invalid(`${path}.${key}`, `must be ${String(expected)}`);
}

function assertExactKeys(
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
): void {
  for (const key of Object.keys(value))
    if (!allowed.has(key))
      throw new CardSpecValidationError(
        "unknown_contract_field",
        `${path}.${key}`,
        "field is outside the closed CardSpec contract",
      );
}

function assertCharacteristicOwnership(
  cardType: unknown,
  characteristics: Record<string, unknown>,
  numeric: Record<string, unknown>,
  strengthBoundProgram = false,
): void {
  const type = requiredString(cardType, "$cardSpec.identity.cardType");
  const numericPath = "$cardSpec.engine.characteristics.numeric";
  const requireNumber = (key: string): void => {
    if (typeof numeric[key] !== "number")
      invalid(`${numericPath}.${key}`, `${type} cards require this value`);
  };
  const requireNull = (key: string): void => {
    if (numeric[key] !== null)
      invalid(
        `${numericPath}.${key}`,
        `${type} cards must not declare this value`,
      );
  };
  const allNumeric = [...NUMERIC_KEYS];
  const requiredNumeric: Record<string, readonly string[]> = {
    identity: [],
    event: [],
    operation: [],
    program: ["installCost", "memoryCost"],
    hardware: ["installCost"],
    resource: ["installCost"],
    agenda: ["advancementRequirement", "agendaPoints"],
    asset: ["rezCost", "trashCost"],
    upgrade: ["rezCost", "trashCost"],
    ice: ["rezCost"],
  };
  const required = requiredNumeric[type];
  if (required === undefined)
    invalid("$cardSpec.identity.cardType", `unknown card type ${type}`);
  for (const key of allNumeric)
    if (required.includes(key)) requireNumber(key);
    else requireNull(key);

  const played = type === "event" || type === "operation";
  if (played !== (characteristics.playCost !== null))
    invalid(
      "$cardSpec.engine.characteristics.playCost",
      played
        ? `${type} cards require a play cost`
        : `${type} cards must not declare a play cost`,
    );

  const strength = characteristics.strength as Record<string, unknown>;
  const strengthRequired =
    type === "ice" ||
    (type === "program" &&
      ((characteristics.subtypes as readonly unknown[]).includes(
        "icebreaker",
      ) ||
        strengthBoundProgram));
  if (strengthRequired && strength.kind === "not_applicable")
    invalid(
      "$cardSpec.engine.characteristics.strength",
      `${type} ice capabilities require fixed or variable strength`,
    );
  if (!strengthRequired && strength.kind !== "not_applicable")
    invalid(
      "$cardSpec.engine.characteristics.strength",
      `${type} cards must not declare strength`,
    );
}

export function assertSetSpecContract(spec: unknown): asserts spec is SetSpec {
  assertStrictlySerializable(spec, "$setSpec");
  const root = closedObject(spec, SET_KEYS, "$setSpec");
  if (root.schemaVersion !== "set-spec-v1")
    invalid("$setSpec.schemaVersion", "invalid version");
  assertNonEmptyString(root.setId, "$setSpec.setId");
  assertNonEmptyString(root.name, "$setSpec.name");
  const displayNames = closedObject(
    root.displayNames,
    new Set(["de", "en", "fr"]),
    "$setSpec.displayNames",
  );
  for (const locale of ["de", "en", "fr"])
    assertNonEmptyString(
      displayNames[locale],
      `$setSpec.displayNames.${locale}`,
    );
  enumValue(
    root.cardPoolRole,
    ["base", "addon", "internal"],
    "$setSpec.cardPoolRole",
  );
  optionalStringValue(root.code, "$setSpec.code");
  if (
    typeof root.sortOrder !== "number" ||
    !Number.isInteger(root.sortOrder) ||
    root.sortOrder < 0
  )
    invalid("$setSpec.sortOrder", "must be a non-negative integer");
  const publication = closedObject(
    root.publication,
    SET_PUBLICATION_KEYS,
    "$setSpec.publication",
  );
  assertEditorialPublication(publication, "$setSpec.publication");
}

export function finalizeCardSpec(spec: CardSpec): DeepReadonly<CardSpec> {
  assertCardSpecContract(spec);
  return deepFreezeSerializable(spec);
}

export function finalizeSetSpec(spec: SetSpec): DeepReadonly<SetSpec> {
  assertSetSpecContract(spec);
  return deepFreezeSerializable(spec);
}

function assertPublication(value: unknown, path: string): void {
  const publication = closedObject(value, PUBLICATION_KEYS, path);
  if (publication.schemaVersion !== "card-publication-v1")
    invalid(`${path}.schemaVersion`, "invalid version");
  assertEditorialPublication(publication, path);
}

function assertEditorialPublication(
  publication: Record<string, unknown>,
  path: string,
): void {
  enumValue(
    publication.status,
    ["active", "experimental", "disabled"],
    `${path}.status`,
  );
  if (publication.status === "disabled")
    assertNonEmptyString(publication.blockReason, `${path}.blockReason`);
  else if (publication.blockReason !== undefined)
    invalid(`${path}.blockReason`, "is allowed only for disabled publication");
  if (publication.catalogBlockReason !== undefined) {
    if (publication.status !== "experimental")
      invalid(
        `${path}.catalogBlockReason`,
        "is allowed only for experimental catalog entries",
      );
    assertNonEmptyString(
      publication.catalogBlockReason,
      `${path}.catalogBlockReason`,
    );
  }
}

function assertCreditPoolConditions(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      assertCreditPoolConditions(entry, `${path}[${index}]`),
    );
    return;
  }
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (
    record.kind === "corp_installed_ice_last_turn" ||
    record.kind === "corp_has_installed_unrezzed_ice" ||
    record.kind === "source_has_no_hosted_credits" ||
    record.kind === "runner_installed_program_or_hardware_this_turn" ||
    record.kind === "runner_accessed_unscored_agenda_this_turn" ||
    record.kind === "source_fort_no_successful_run_last_runner_turn"
  )
    closedObject(value, new Set(["kind"]), path);
  if (record.kind === "all_of") {
    const condition = closedObject(
      value,
      new Set(["kind", "conditions"]),
      path,
    );
    const conditions = denseArray(condition.conditions, `${path}.conditions`);
    if (conditions.length === 0)
      invalid(`${path}.conditions`, "must contain at least one condition");
    for (const [index, entry] of conditions.entries()) {
      const entryPath = `${path}.conditions[${index}]`;
      if (entry === null || typeof entry !== "object" || Array.isArray(entry))
        invalid(entryPath, "must be a condition object");
      assertNonEmptyString(
        (entry as Record<string, unknown>).kind,
        `${entryPath}.kind`,
      );
    }
  }
  if (
    record.kind === "corp_general_credits_at_most" ||
    record.kind === "credit_pool_at_least"
  ) {
    const condition = closedObject(
      value,
      new Set(
        record.kind === "credit_pool_at_least"
          ? ["kind", "side", "amount"]
          : ["kind", "amount"],
      ),
      path,
    );
    if (record.kind === "credit_pool_at_least")
      enumValue(condition.side, ["corp", "runner"], `${path}.side`);
    if (!Number.isSafeInteger(condition.amount) || Number(condition.amount) < 0)
      invalid(`${path}.amount`, "must be a non-negative safe integer");
  }
  for (const [key, entry] of Object.entries(record))
    assertCreditPoolConditions(entry, `${path}.${key}`);
}

function assertPostPassIceMoveWindows(engine: Record<string, unknown>): void {
  if (engine.fortRunWindows === undefined) return;
  for (const [i, entry] of denseArray(
    engine.fortRunWindows,
    "$cardSpec.engine.fortRunWindows",
  ).entries()) {
    if (
      (entry as Record<string, unknown>).kind ===
      "move_source_ice_to_rezzed_wall_fort_at_run_start"
    ) {
      const path = `$cardSpec.engine.fortRunWindows[${i}]`;
      const rule = closedObject(
        entry,
        new Set([
          "kind",
          "timing",
          "costs",
          "target",
          "revealSourceIfUnrezzed",
          "visibility",
          "capabilityKey",
          "addressability",
        ]),
        path,
      );
      const costs = denseArray(rule.costs, path + ".costs");
      const cost = closedObject(
        costs[0],
        new Set(["kind", "amount"]),
        path + ".costs[0]",
      );
      if (
        costs.length !== 1 ||
        cost.kind !== "credit" ||
        cost.amount !== 1 ||
        rule.timing !== "run_start_before_first_approach" ||
        rule.target !== "other_fort_with_rezzed_wall" ||
        rule.revealSourceIfUnrezzed !== true ||
        rule.visibility !== "hidden_info_barrier"
      )
        invalid(
          path,
          "requires an exact one-credit run-start self move to another Fort with rezzed Wall",
        );
      continue;
    }
    if (
      (entry as Record<string, unknown>).kind ===
      "gain_credits_after_unsuccessful_run_on_same_fort"
    ) {
      const path = `$cardSpec.engine.fortRunWindows[${i}]`;
      const rule = closedObject(
        entry,
        new Set([
          "kind",
          "timing",
          "amount",
          "limit",
          "visibility",
          "capabilityKey",
          "addressability",
        ]),
        path,
      );
      if (
        rule.timing !== "after_unsuccessful_run_on_this_fort" ||
        rule.visibility !== "public" ||
        !Number.isSafeInteger(rule.amount) ||
        Number(rule.amount) <= 0 ||
        (rule.limit !== undefined &&
          rule.limit !== "first_per_fort_per_runner_turn")
      )
        invalid(
          path,
          "requires a positive local run-end gain and a supported first-event limit",
        );
      continue;
    }
    if (
      (entry as Record<string, unknown>).kind ===
      "boost_other_fort_ice_at_run_start"
    ) {
      const path = `$cardSpec.engine.fortRunWindows[${i}]`;
      const rule = closedObject(
        entry,
        new Set([
          "kind",
          "timing",
          "costs",
          "target",
          "minimumTargets",
          "followFort",
          "amount",
          "duration",
          "visibility",
          "capabilityKey",
          "addressability",
        ]),
        path,
      );
      const costs = denseArray(rule.costs, `${path}.costs`);
      if (costs.length !== 1)
        invalid(path, "requires exactly one overload cost");
      const cost = closedObject(
        costs[0],
        new Set(["kind", "amount"]),
        `${path}.costs[0]`,
      );
      if (
        engine.maintenance === undefined ||
        rule.timing !== "run_start_before_first_approach" ||
        rule.target !== "all_other_ice_on_source_fort" ||
        (rule.minimumTargets !== 1 && rule.minimumTargets !== 0) ||
        (rule.followFort !== undefined && rule.followFort !== true) ||
        (rule.minimumTargets === 0 && rule.followFort !== true) ||
        rule.duration !== "run" ||
        rule.visibility !== "public" ||
        !Number.isSafeInteger(rule.amount) ||
        Number(rule.amount) <= 0 ||
        cost.kind !== "enter_maintenance" ||
        cost.amount !== 1
      )
        invalid(
          path,
          "requires source overload and a positive run-bound bonus to all other fort ICE",
        );
      continue;
    }
    if (
      (entry as Record<string, unknown>).kind ===
      "derez_other_fort_ice_for_rez_discount"
    ) {
      const path = `$cardSpec.engine.fortRunWindows[${i}]`;
      const w = closedObject(
        entry,
        new Set([
          "kind",
          "timing",
          "target",
          "donor",
          "maximumDiscount",
          "cost",
          "visibility",
          "capabilityKey",
          "addressability",
        ]),
        path,
      );
      const cost = closedObject(
        w.cost,
        new Set(["kind", "amount"]),
        `${path}.cost`,
      );
      if (
        engine.maintenance === undefined ||
        w.timing !== "during_runner_run" ||
        w.target !== "installed_own_ice" ||
        w.donor !== "active_rezzed_own_ice_on_other_target_fort" ||
        w.visibility !== "public" ||
        !Number.isSafeInteger(w.maximumDiscount) ||
        Number(w.maximumDiscount) <= 0 ||
        cost.kind !== "enter_maintenance" ||
        cost.amount !== 1
      )
        invalid(
          path,
          "requires a current public ICE rez with a bound legal donor and source maintenance cost",
        );
      continue;
    }
    if (
      (entry as Record<string, unknown>).kind ===
        "move_rezzed_ice_from_other_fort_to_outermost_at_run_start" ||
      (entry as Record<string, unknown>).kind ===
        "swap_rezzed_ice_between_forts_at_run_start"
    ) {
      const path = `$cardSpec.engine.fortRunWindows[${i}]`;
      const rule = closedObject(
        entry,
        new Set([
          "kind",
          "timing",
          "costs",
          "target",
          "visibility",
          "capabilityKey",
          "addressability",
        ]),
        path,
      );
      const costs = denseArray(rule.costs, `${path}.costs`);
      if (costs.length !== 1)
        invalid(`${path}.costs`, "requires exactly one credit payment");
      const cost = closedObject(
        costs[0],
        new Set(["kind", "amount"]),
        `${path}.costs[0]`,
      );
      if (
        rule.timing !== "run_start_before_first_approach" ||
        rule.target !==
          (rule.kind === "swap_rezzed_ice_between_forts_at_run_start"
            ? "rezzed_ice_pair_on_source_and_other_own_forts"
            : "rezzed_ice_on_other_own_fort") ||
        rule.visibility !== "public" ||
        cost.kind !== "credit" ||
        !Number.isSafeInteger(cost.amount) ||
        Number(cost.amount) < 0
      )
        invalid(
          path,
          "requires the exact public run-start movement window and non-negative credits",
        );
      continue;
    }
    if (
      (entry as Record<string, unknown>).kind !==
      "move_rezzed_ice_from_other_fort_to_innermost"
    )
      continue;
    const path = `$cardSpec.engine.fortRunWindows[${i}]`;
    const fortWindow = closedObject(
      entry,
      new Set([
        "kind",
        "timing",
        "costs",
        "target",
        "visibility",
        "capabilityKey",
        "addressability",
      ]),
      path,
    );
    if (
      engine.maintenance === undefined ||
      fortWindow.timing !== "pass_last_ice_on_this_fort" ||
      fortWindow.target !== "rezzed_non_maintenance_ice_on_other_own_fort" ||
      fortWindow.visibility !== "public"
    )
      invalid(
        path,
        "requires a maintenance source and the exact post-pass public movement window",
      );
    const costs = denseArray(fortWindow.costs, `${path}.costs`);
    if (costs.length !== 2)
      invalid(
        `${path}.costs`,
        "requires exactly credit and source maintenance costs",
      );
    const credit = closedObject(
      costs[0],
      new Set(["kind", "amount"]),
      `${path}.costs[0]`,
    );
    const maintenance = closedObject(
      costs[1],
      new Set(["kind", "amount"]),
      `${path}.costs[1]`,
    );
    if (
      credit.kind !== "credit" ||
      !Number.isSafeInteger(credit.amount) ||
      Number(credit.amount) < 0 ||
      maintenance.kind !== "enter_maintenance" ||
      maintenance.amount !== 1
    )
      invalid(
        `${path}.costs`,
        "requires non-negative exact credits and one source maintenance payment",
      );
  }
}

function assertActivatedMaintenanceCosts(
  engine: Record<string, unknown>,
): void {
  if (!Array.isArray(engine.abilities)) return;
  engine.abilities.forEach((entry, index) => {
    const ability = entry as Record<string, unknown>;
    const costs = Array.isArray(ability.costs) ? ability.costs : [];
    const maintenanceCosts = costs.filter(
      (c) => c && typeof c === "object" && c.kind === "enter_maintenance",
    );
    if (!maintenanceCosts.length) return;
    const path = `$cardSpec.engine.abilities[${index}].costs`;
    if (
      ability.kind !== "activated" ||
      maintenanceCosts.length !== 1 ||
      engine.maintenance === undefined
    )
      invalid(
        path,
        "one maintenance entry cost requires the source's maintenance contract",
      );
    const cost = closedObject(
      maintenanceCosts[0],
      new Set(["kind", "amount"]),
      path,
    );
    if (cost.amount !== 1)
      invalid(path, "maintenance entry is a unit source cost");
  });
}

function assertActivatedAbilityTimingExtensions(value: unknown): void {
  if (value === undefined) return;
  for (const [index, ability] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const path = `$cardSpec.engine.abilities[${index}]`;
    const record = ability as Record<string, unknown>;
    if (record.kind !== "activated" || record.additionalTimings === undefined)
      continue;
    const baseTiming = record.timing;
    if (
      typeof baseTiming !== "string" ||
      !ACTIVATED_ABILITY_TIMINGS.has(baseTiming)
    )
      invalid(`${path}.timing`, "must be a known activated ability timing");
    const seen = new Set<string>();
    for (const [timingIndex, timingEntry] of denseArray(
      record.additionalTimings,
      `${path}.additionalTimings`,
    ).entries()) {
      const timingPath = `${path}.additionalTimings[${timingIndex}]`;
      const timing = closedObject(
        timingEntry,
        new Set(["timing", "condition"]),
        timingPath,
      );
      if (
        typeof timing.timing !== "string" ||
        !ACTIVATED_ABILITY_TIMINGS.has(timing.timing)
      )
        invalid(
          `${timingPath}.timing`,
          "must be a known activated ability timing",
        );
      if (timing.timing === baseTiming)
        invalid(
          `${timingPath}.timing`,
          "must not duplicate the ordinary timing",
        );
      if (seen.has(timing.timing))
        invalid(
          `${timingPath}.timing`,
          "must not duplicate an additional timing",
        );
      seen.add(timing.timing);
    }
  }
}

function assertPreparedIceEncounterEffects(
  value: unknown,
  side: unknown,
): void {
  if (value === undefined) return;
  for (const [index, raw] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const ability = raw as Record<string, unknown>;
    const effects = Array.isArray(ability.effects) ? ability.effects : [];
    if (!effects.some((e) => e?.kind === "prepare_ice_encounter_strength"))
      continue;
    const path = `$cardSpec.engine.abilities[${index}]`;
    if (
      side !== "runner" ||
      ability.kind !== "activated" ||
      ability.timing !== "runner_main" ||
      ability.additionalTimings !== undefined ||
      effects.length !== 1
    )
      invalid(path, "prepared ICE requires one runner_main activated effect");
    const effect = closedObject(
      effects[0],
      new Set(["kind", "target", "amount", "exposeUnrezzed", "visibility"]),
      path + ".effects[0]",
    );
    if (
      effect.target !== "chosen_installed_ice" ||
      effect.visibility !== "public" ||
      !Number.isSafeInteger(effect.amount) ||
      effect.amount === 0 ||
      typeof effect.exposeUnrezzed !== "boolean"
    )
      invalid(
        path,
        "prepared ICE requires a nonzero signed amount and independent exposure flag",
      );
    const costs = denseArray(ability.costs, path + ".costs");
    if (
      costs.some(
        (c) =>
          !c ||
          typeof c !== "object" ||
          !["credit", "action"].includes(
            String((c as Record<string, unknown>).kind),
          ),
      )
    )
      invalid(path, "prepared ICE supports ordinary action and credit payment");
  }
}

function assertCurrentEncounterIceStrengthEffects(
  value: unknown,
  side: unknown,
): void {
  if (value === undefined) return;
  for (const [index, ability] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const record = ability as Record<string, unknown>;
    const effects = Array.isArray(record.effects) ? record.effects : [];
    if (
      !effects.some(
        (effect) =>
          (effect as Record<string, unknown>).kind ===
          "add_current_encounter_ice_strength",
      )
    )
      continue;
    const path = `$cardSpec.engine.abilities[${index}]`;
    const runnerTarget =
      (effects[0] as Record<string, unknown> | undefined)?.target ===
      "encountered_ice";
    if (
      record.kind !== "activated" ||
      side !== (runnerTarget ? "runner" : "corp") ||
      record.timing !== (runnerTarget ? "during_run" : "corp_encounter") ||
      record.additionalTimings !== undefined ||
      effects.length !== 1 ||
      (runnerTarget &&
        (record.condition as Record<string, unknown> | undefined)?.kind !==
          "current_encounter_ice")
    )
      invalid(
        path,
        "current-encounter strength requires one immediate activated corp_encounter effect",
      );
    const effect = closedObject(
      effects[0],
      new Set(
        (effects[0] as Record<string, unknown>).kind ===
          "ignore_runner_ice_strength_reductions"
          ? ["kind", "target", "expires", "visibility"]
          : [
              "kind",
              "target",
              "amount",
              "expires",
              "visibility",
              "encounterEndCounter",
            ],
      ),
      `${path}.effects[0]`,
    );
    if (
      (effect.target !== "encountered_ice_on_source_fort" &&
        effect.target !== "encountered_ice") ||
      effect.expires !== "encounter_end" ||
      effect.visibility !== "public" ||
      (effect.kind !== "ignore_runner_ice_strength_reductions" &&
        (!Number.isSafeInteger(effect.amount) ||
          (runnerTarget
            ? Number(effect.amount) === 0
            : Number(effect.amount) <= 0)))
    )
      invalid(
        `${path}.effects[0]`,
        "requires the current source-fort ICE, a positive fixed amount and encounter-end expiry",
      );
    if (effect.encounterEndCounter !== undefined) {
      const delayed = closedObject(
        effect.encounterEndCounter,
        new Set(["counterType", "amount", "counterEffect"]),
        `${path}.effects[0].encounterEndCounter`,
      );
      const counterEffect = closedObject(
        delayed.counterEffect,
        new Set(["kind", "amountPerCounter", "minimumStrength"]),
        `${path}.effects[0].encounterEndCounter.counterEffect`,
      );
      if (
        runnerTarget ||
        delayed.counterType !== "strain" ||
        !Number.isSafeInteger(delayed.amount) ||
        Number(delayed.amount) <= 0 ||
        counterEffect.kind !== "ice_strength" ||
        counterEffect.minimumStrength !== 0 ||
        !Number.isSafeInteger(counterEffect.amountPerCounter) ||
        Number(counterEffect.amountPerCounter) >= 0 ||
        (record.limit as Record<string, unknown> | undefined)?.kind !==
          "once_per_run_per_source"
      )
        invalid(
          path,
          "run-end ICE counters require a source-limited Corp encounter and negative counter strength",
        );
    }
  }
  for (const [index, ability] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const record = ability as Record<string, unknown>;
    const effects = Array.isArray(record.effects) ? record.effects : [];
    for (const raw of effects) {
      if (
        (raw as Record<string, unknown>).kind !==
          "remove_all_counters_from_own_same_fort_ice" &&
        (raw as Record<string, unknown>).kind !==
          "remove_all_counters_from_source_ice" &&
        (raw as Record<string, unknown>).kind !==
          "remove_all_counters_from_own_ice"
      )
        continue;
      const path = `$cardSpec.engine.abilities[${index}]`;
      const effect = closedObject(
        raw,
        new Set(["kind", "counterType", "visibility", "maxTargets"]),
        `${path}.effects[0]`,
      );
      if (
        side !== "corp" ||
        record.kind !== "activated" ||
        record.timing !== "corp_main" ||
        record.additionalTimings !== undefined ||
        effects.length !== 1 ||
        effect.counterType !== "strain" ||
        effect.visibility !== "public" ||
        (effect.maxTargets !== undefined &&
          effect.maxTargets !== 1 &&
          effect.maxTargets !== 2)
      )
        invalid(
          path,
          "ICE counter removal requires one immediate Corp main effect and one or two targets",
        );
    }
  }
}

function assertTraceSuccessCancelEffects(value: unknown): void {
  if (value === undefined) return;
  for (const [index, ability] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const path = `$cardSpec.engine.abilities[${index}]`;
    const record = ability as Record<string, unknown>;
    if (record.kind !== "activated") continue;
    const effects = Array.isArray(record.effects) ? record.effects : [];
    const cancelEffects = effects.filter(
      (effect) =>
        (effect as Record<string, unknown>).kind ===
        "cancel_successful_trace_effect",
    );
    const badPublicityEffects = effects.filter(
      (effect) =>
        (effect as Record<string, unknown>).kind ===
        "add_bad_publicity_if_cancelled_trace_has_non_tag_effect",
    );
    if (cancelEffects.length === 0 && badPublicityEffects.length === 0)
      continue;
    if (record.timing !== "trace_success_cancel_window")
      invalid(
        path,
        "trace-cancel effects require the trace success cancel timing",
      );
    if (cancelEffects.length !== 1)
      invalid(path, "trace-cancel abilities require exactly one cancel effect");
    if (badPublicityEffects.length > 1)
      invalid(
        path,
        "trace-cancel abilities permit at most one Bad Publicity consequence",
      );
    for (const effect of badPublicityEffects) {
      const effectPath = `${path}.effects[${effects.indexOf(effect)}]`;
      const amount = (effect as Record<string, unknown>).amount;
      if (!Number.isInteger(amount) || (amount as number) <= 0)
        invalid(`${effectPath}.amount`, "must be a positive integer");
    }
  }
}

function assertConditionalDrawEffects(value: unknown, side: unknown): void {
  if (value === undefined) return;
  for (const [index, ability] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const a = ability as Record<string, unknown>;
    const effects = Array.isArray(a.effects) ? a.effects : [];
    for (const [effectIndex, raw] of effects.entries()) {
      const effect = raw as Record<string, unknown>;
      if (effect.kind !== "draw_cards" || effect.condition === undefined)
        continue;
      const path = `$cardSpec.engine.abilities[${index}].effects[${effectIndex}].condition`;
      const condition = closedObject(effect.condition, new Set(["kind"]), path);
      if (
        condition.kind !== "corp_has_installed_overloaded_card" ||
        side !== "corp" ||
        a.kind !== "on_play" ||
        (effect.recipient !== "controller" && effect.recipient !== "corp")
      )
        invalid(
          path,
          "conditional overload draw requires a Corp on-play effect for the Corp",
        );
    }
  }
}

function assertTraceInitiationEffects(value: unknown, side: unknown): void {
  if (value === undefined) return;
  for (const [index, ability] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const a = ability as Record<string, unknown>;
    const effects = Array.isArray(a.effects) ? a.effects : [];
    for (const [effectIndex, raw] of effects.entries()) {
      const effect = raw as Record<string, unknown>;
      if (
        effect.kind !== "trace" ||
        (effect.optional === undefined && effect.condition === undefined)
      )
        continue;
      const path = `$cardSpec.engine.abilities[${index}].effects[${effectIndex}]`;
      if (side !== "corp" || !["on_play", "activated"].includes(String(a.kind)))
        invalid(
          path,
          "trace initiation options require a Corp on-play or activated ability",
        );
      if (
        effect.optional !== undefined &&
        (effect.optional !== true || effectIndex !== effects.length - 1)
      )
        invalid(
          path,
          "optional trace must be the final effect; continuation after a trace is not supported",
        );
      if (effect.condition !== undefined) {
        const condition = closedObject(
          effect.condition,
          new Set(["kind", "minimumRuns"]),
          `${path}.condition`,
        );
        if (
          !(
            (condition.kind === "corp_has_installed_ice_with_strain" &&
              !Object.hasOwn(condition, "minimumRuns")) ||
            (condition.kind === "runner_attempted_run_last_turn" &&
              Number.isSafeInteger(condition.minimumRuns) &&
              Number(condition.minimumRuns) > 0)
          )
        )
          invalid(
            `${path}.condition`,
            "requires a positive past-run count or installed ICE with strain",
          );
      }
    }
  }
}

function assertTraceStartFailureEffects(value: unknown): void {
  if (value === undefined) return;
  for (const [index, ability] of denseArray(
    value,
    "$cardSpec.engine.abilities",
  ).entries()) {
    const a = ability as Record<string, unknown>,
      path = `$cardSpec.engine.abilities[${index}]`;
    const effects = Array.isArray(a.effects) ? a.effects : [];
    if (
      a.timing !== "trace_start_window" &&
      !effects.some((e) =>
        [
          "finish_trace_unsuccessfully",
          "increase_trace_base_strength",
        ].includes(String((e as Record<string, unknown>).kind)),
      )
    )
      continue;
    closedObject(
      a,
      new Set([
        "kind",
        "timing",
        "costs",
        "effects",
        "label",
        "capabilityKey",
        "addressability",
      ]),
      path,
    );
    if (
      a.kind !== "activated" ||
      a.timing !== "trace_start_window" ||
      a.condition !== undefined ||
      a.additionalTimings !== undefined ||
      a.limit !== undefined ||
      !Array.isArray(a.costs) ||
      a.costs.length !== 1 ||
      effects.length !== 1
    )
      invalid(
        path,
        "trace-start final failure requires its sole exact self-trash cost, effect and window",
      );
    const cost = closedObject(
      (a.costs as unknown[])[0],
      new Set(["kind", "amount"]),
      `${path}.costs[0]`,
    );
    if (
      (effects[0] as Record<string, unknown>).kind ===
        "increase_trace_base_strength" ||
      (effects[0] as Record<string, unknown>).kind === "increase_trace_link"
    ) {
      const effect = closedObject(
        effects[0],
        new Set(["kind", "amount", "visibility"]),
        `${path}.effects[0]`,
      );
      if (
        cost.kind !== "enter_maintenance" ||
        cost.amount !== 1 ||
        !Number.isSafeInteger(effect.amount) ||
        (effect.amount as number) <= 0 ||
        effect.visibility !== "public"
      )
        invalid(
          path,
          effect.kind === "increase_trace_base_strength"
            ? "trace-start strength requires own overload and a positive public bonus"
            : "trace-start link requires own overload and a positive public contribution",
        );
      continue;
    }
    const effect = closedObject(
      effects[0],
      new Set(["kind", "priorityOver", "visibility"]),
      `${path}.effects[0]`,
    );
    if (
      cost.kind !== "trash_source" ||
      cost.amount !== 1 ||
      effect.kind !== "finish_trace_unsuccessfully" ||
      effect.priorityOver !== "trace_attempts_auto_success_add_tag" ||
      effect.visibility !== "public"
    )
      invalid(path, "invalid trace-start cost/result precedence");
  }
}

function assertRunnerForcedRandomActionTable(value: unknown): void {
  if (value === undefined) return;
  const record = value as Record<string, unknown>;
  if (record.kind !== "runner_start_turn_forced_random_action") return;
  if (record.mustTakeIfPossible !== true)
    invalid(
      "$cardSpec.engine.uniqueDirectLongtail.mustTakeIfPossible",
      "must be true for a forced random action",
    );
  const outcomes = denseArray(
    record.outcomes,
    "$cardSpec.engine.uniqueDirectLongtail.outcomes",
  );
  if (outcomes.length !== 6)
    invalid(
      "$cardSpec.engine.uniqueDirectLongtail.outcomes",
      "must declare exactly six die outcomes",
    );
  const allowedActions = new Set([
    "draw_card",
    "gain_credit",
    "make_run_rd",
    "make_run_hq",
    "make_run_remote",
    "reveal_random_grip_card_to_corp_and_play_or_install",
  ]);
  const seen = new Set<number>();
  for (const [index, outcome] of outcomes.entries()) {
    const path = `$cardSpec.engine.uniqueDirectLongtail.outcomes[${index}]`;
    const entry = closedObject(outcome, new Set(["dieRoll", "action"]), path);
    if (
      !Number.isInteger(entry.dieRoll) ||
      (entry.dieRoll as number) < 1 ||
      (entry.dieRoll as number) > 6
    )
      invalid(`${path}.dieRoll`, "must be a die result from 1 through 6");
    const dieRoll = entry.dieRoll as number;
    if (seen.has(dieRoll)) invalid(`${path}.dieRoll`, "must not be duplicated");
    seen.add(dieRoll);
    if (typeof entry.action !== "string" || !allowedActions.has(entry.action))
      invalid(`${path}.action`, "must be a known forced-action outcome");
  }
}

function assertVirusCounterScope(value: unknown): void {
  if (value === undefined) return;
  const virusCounter = value as Record<string, unknown>;
  if (virusCounter.iceRezCost !== undefined) {
    const path = "$cardSpec.engine.virusCounter.iceRezCost";
    const cost = closedObject(
      virusCounter.iceRezCost,
      new Set([
        "kind",
        "counterSource",
        "perCounters",
        "creditsPerGroup",
        "visibility",
      ]),
      path,
    );
    if (
      !isCorpVirusRezCostRule(cost) ||
      (
        virusCounter.addOnSuccessfulRun as
          | { counterScope?: { kind?: string } }
          | undefined
      )?.counterScope?.kind !== "shared_corp_pool"
    )
      invalid(
        path,
        "must consume positive complete counter groups at a nonnegative credit price from one shared Corp virus pool",
      );
  }
  if (virusCounter.addOnSuccessfulRun === undefined) return;
  const trigger = closedObject(
    virusCounter.addOnSuccessfulRun,
    new Set([
      "server",
      "counterScope",
      "amount",
      "visibility",
      "timing",
      "requiresPassedIce",
    ]),
    "$cardSpec.engine.virusCounter.addOnSuccessfulRun",
  );
  if (trigger.timing !== undefined)
    enumValue(
      trigger.timing,
      ["run_success"],
      "$cardSpec.engine.virusCounter.addOnSuccessfulRun.timing",
    );
  if (
    trigger.requiresPassedIce !== undefined &&
    trigger.requiresPassedIce !== true
  )
    invalid(
      "$cardSpec.engine.virusCounter.addOnSuccessfulRun.requiresPassedIce",
      "must be true when specified",
    );
  const scope = closedObject(
    trigger.counterScope,
    new Set(["kind"]),
    "$cardSpec.engine.virusCounter.addOnSuccessfulRun.counterScope",
  );
  enumValue(
    scope.kind,
    [
      "source_card",
      "shared_corp_pool",
      "attacked_server",
      "chosen_fully_broken_ice",
      "attacked_central_server_pool",
    ],
    "$cardSpec.engine.virusCounter.addOnSuccessfulRun.counterScope.kind",
  );
}

function assertConditionalSubroutineModifiers(
  value: unknown,
  side: unknown,
  cardType: unknown,
): void {
  if (value === undefined) return;
  denseArray(value, "$cardSpec.engine.modifiers").forEach((entry, index) => {
    if ((entry as Record<string, unknown>).kind !== "conditional_subroutine")
      return;
    const path = `$cardSpec.engine.modifiers[${index}]`;
    const rule = closedObject(
      entry,
      new Set([
        "kind",
        "activeWhile",
        "sourceZone",
        "target",
        "counterType",
        "minimumCounters",
        "append",
        "subroutine",
        "visibility",
      ]),
      path,
    );
    const subroutine = closedObject(
      rule.subroutine,
      new Set(["kind"]),
      `${path}.subroutine`,
    );
    if (
      side !== "corp" ||
      cardType !== "agenda" ||
      rule.activeWhile !== "scored" ||
      rule.sourceZone !== "corp_scored_agenda" ||
      rule.target !== "own_rezzed_active_ice" ||
      rule.counterType !== "strain" ||
      rule.minimumCounters !== 1 ||
      rule.append !== "after_all_other" ||
      rule.visibility !== "public" ||
      subroutine.kind !== "end_the_run"
    )
      invalid(
        path,
        "conditional subroutine requires a scored Corp agenda and an active rezzed worn ICE",
      );
  });
}

function assertIcebreakerStrengthModifiers(
  value: unknown,
  side: unknown,
): void {
  if (value === undefined) return;
  denseArray(value, "$cardSpec.engine.modifiers").forEach((entry, index) => {
    if ((entry as Record<string, unknown>).kind !== "icebreaker_strength")
      return;
    const path = `$cardSpec.engine.modifiers[${index}]`;
    const rule = closedObject(
      entry,
      new Set([
        "kind",
        "operation",
        "amount",
        "activeWhile",
        "sourceZone",
        "target",
        "condition",
        "visibility",
      ]),
      path,
    );
    const kind = (rule.condition as Record<string, unknown> | undefined)?.kind;
    const condition = closedObject(
      rule.condition,
      new Set(
        kind === "installed_card_this_turn"
          ? ["kind", "cardType", "triggerPerInstallation"]
          : ["kind", "counterType", "minimum"],
      ),
      `${path}.condition`,
    );
    const validCondition =
      kind === "installed_card_this_turn"
        ? ["program", "hardware", "resource"].includes(
            String(condition.cardType),
          ) &&
          (condition.triggerPerInstallation === undefined ||
            (condition.triggerPerInstallation === true &&
              rule.target === "source_active_installed_icebreaker"))
        : kind === "encountered_ice_counter_at_least" &&
          condition.counterType === "strain" &&
          Number.isSafeInteger(condition.minimum) &&
          Number(condition.minimum) > 0;
    if (
      side !== "runner" ||
      rule.operation !== "increase" ||
      !Number.isSafeInteger(rule.amount) ||
      Number(rule.amount) <= 0 ||
      rule.activeWhile !== "installed" ||
      rule.sourceZone !== "runner_installed" ||
      ![
        "own_active_installed_icebreakers",
        "source_active_installed_icebreaker",
      ].includes(String(rule.target)) ||
      rule.visibility !== "public" ||
      !validCondition
    )
      invalid(
        path,
        "requires active installed Runner icebreakers and a supported installation or encountered ICE condition",
      );
  });
}

function assertPersistentFortRunLockBindings(
  value: unknown,
  side: unknown,
  cardType: unknown,
): void {
  if (!Array.isArray(value)) return;
  for (const [effectIndex, effect] of value.entries()) {
    if (!Array.isArray(effect?.effects)) continue;
    for (const [index, raw] of effect.effects.entries()) {
      if (raw?.kind !== "lock_runs_to_accessed_fort_until_success") continue;
      const path = `$cardSpec.engine.accessEffects[${effectIndex}].effects[${index}]`;
      const step = closedObject(
        raw,
        new Set(["kind", "counterType", "visibility"]),
        path,
      );
      if (
        side !== "corp" ||
        !["asset", "upgrade", "agenda"].includes(String(cardType)) ||
        effect.kind !== "on_access" ||
        effect.installedSourceActivation !== "any_rez_state" ||
        !Array.isArray(effect.sourceZones) ||
        effect.sourceZones.length !== 1 ||
        effect.sourceZones[0] !== "installed" ||
        effect.cost !== undefined ||
        effect.optional === true ||
        step.counterType !== "jar" ||
        step.visibility !== "hidden_info_barrier"
      )
        invalid(
          path,
          "requires mandatory installed access and one persistent Jar counter",
        );
    }
  }
}

function assertAccessAdvancementCreditLoss(value: unknown): void {
  if (value === undefined) return;
  for (const [index, raw] of denseArray(
    value,
    "$cardSpec.engine.accessEffects",
  ).entries()) {
    const effect = raw as Record<string, unknown>;
    const effects = Array.isArray(effect.effects)
      ? (effect.effects as Record<string, unknown>[])
      : [];
    const cost = effect.cost as Record<string, unknown> | undefined;
    if (
      cost?.kind !== "remove_all_source_advancement" &&
      !effects.some(
        (step) =>
          step.kind === "lose_runner_credits_per_removed_source_advancement",
      )
    )
      continue;
    const path = `$cardSpec.engine.accessEffects[${index}]`;
    const step = effects[0];
    const condition = effect.condition as Record<string, unknown> | undefined;
    if (
      cost?.kind !== "remove_all_source_advancement" ||
      Object.keys(cost).length !== 1 ||
      condition?.kind !== "source_has_advancement_counters" ||
      condition.minimum !== 1 ||
      !Array.isArray(effect.sourceZones) ||
      effect.sourceZones.length !== 1 ||
      effect.sourceZones[0] !== "installed" ||
      effects.length !== 1 ||
      step?.kind !== "lose_runner_credits_per_removed_source_advancement" ||
      step.visibility !== "public" ||
      !Number.isSafeInteger(step.creditsPerCounter) ||
      Number(step.creditsPerCounter) < 1 ||
      Object.keys(step).some(
        (key) => !["kind", "creditsPerCounter", "visibility"].includes(key),
      )
    )
      invalid(
        path,
        "advancement credit loss needs one installed-only optional payment and a positive per-counter loss",
      );
  }
}

function assertAccessTrashCounterBindings(value: unknown): void {
  if (!Array.isArray(value)) return;
  for (const [effectIndex, effect] of value.entries()) {
    if (!Array.isArray(effect?.effects)) continue;
    for (const [index, step] of effect.effects.entries()) {
      if (
        step?.kind !== "trash_installed_runner_cards" ||
        step.requiredTargetCounter === undefined
      )
        continue;
      const path = `$cardSpec.engine.accessEffects[${effectIndex}].effects[${index}].requiredTargetCounter`;
      const counter = closedObject(
        step.requiredTargetCounter,
        new Set(["counterType", "minimum"]),
        path,
      );
      if (
        effect.kind !== "on_access" ||
        effect.installedSourceActivation !== "requires_rezzed" ||
        !Array.isArray(effect.sourceZones) ||
        effect.sourceZones.length !== 1 ||
        effect.sourceZones[0] !== "installed" ||
        step.target !== "program" ||
        counter.counterType !== "rip" ||
        !Number.isSafeInteger(counter.minimum) ||
        Number(counter.minimum) < 1
      )
        invalid(
          path,
          "requires installed rezzed access and a positive RIP counter threshold on programs",
        );
    }
  }
}

function assertBreakSubroutineCostBindings(
  value: unknown,
  side: unknown,
  cardType: unknown,
): void {
  if (value === undefined) return;
  denseArray(value, "$cardSpec.engine.modifiers").forEach((entry, index) => {
    const raw = entry as Record<string, unknown> | null;
    if (raw?.kind !== "break_subroutine_cost") return;
    if (raw.sourceZone === "corp_root" && raw.repeat === undefined) {
      if (raw.onlySubroutineType === undefined) return;
      if (
        raw.onlySubroutineType !== "initiate_trace" ||
        side !== "corp" ||
        cardType !== "upgrade" ||
        raw.side !== "corp" ||
        raw.sameServerAsSource !== true ||
        raw.activeWhile !== "rezzed" ||
        raw.visibility !== "public" ||
        raw.operation !== "increase" ||
        !Number.isSafeInteger(raw.amount) ||
        Number(raw.amount) <= 0 ||
        (raw.appliesTo as { cardType?: unknown } | undefined)?.cardType !==
          "ice"
      )
        invalid(
          `$cardSpec.engine.modifiers[${index}]`,
          "requires a positive public same-fort trace surcharge",
        );
      return;
    }
    const path = `$cardSpec.engine.modifiers[${index}]`;
    const modifier = closedObject(
      raw,
      new Set([
        "kind",
        "operation",
        "amount",
        "activeWhile",
        "sourceZone",
        "side",
        "visibility",
        "appliesTo",
        "repeat",
      ]),
      path,
    );
    const appliesTo = closedObject(
      modifier.appliesTo,
      new Set(["cardType"]),
      `${path}.appliesTo`,
    );
    const repeat = closedObject(
      modifier.repeat,
      new Set(["kind", "counterType"]),
      `${path}.repeat`,
    );
    if (
      side !== "corp" ||
      cardType !== "ice" ||
      modifier.side !== "corp" ||
      modifier.sourceZone !== "corp_installed" ||
      modifier.activeWhile !== "rezzed" ||
      modifier.visibility !== "public" ||
      modifier.operation !== "increase" ||
      appliesTo.cardType !== "ice" ||
      repeat.kind !== "for_each_runner_icebreaker_counter" ||
      repeat.counterType !== "rip" ||
      !Number.isSafeInteger(modifier.amount) ||
      Number(modifier.amount) <= 0
    )
      invalid(
        path,
        "requires a positive public break price per Runner icebreaker counter on this rezzed ICE",
      );
  });
}

function assertRunnerCorpTrashAndBreakAbilityModifiers(
  value: unknown,
  side: unknown,
): void {
  if (value === undefined) return;
  denseArray(value, "$cardSpec.engine.modifiers").forEach((entry, index) => {
    const raw = entry as Record<string, unknown> | null;
    const isTrash = raw?.kind === "runner_corp_trash_prohibition";
    const isMandatoryRun = raw?.kind === "runner_mandatory_run_action";
    const isBreak =
      raw?.kind === "break_ability_use_cost" &&
      raw?.sourceZone === "runner_installed";
    if (!isTrash && !isBreak && !isMandatoryRun) return;
    const path = `$cardSpec.engine.modifiers[${index}]`;
    const modifier = closedObject(
      raw,
      new Set([
        "kind",
        "activeWhile",
        "sourceZone",
        "side",
        "visibility",
        ...(isTrash ? ["accessOnly"] : []),
        ...(isBreak
          ? [
              "operation",
              "appliesTo",
              "amountsByDistinctInstalledBreakerTitleCount",
            ]
          : []),
      ]),
      path,
    );
    if (
      side !== "runner" ||
      modifier.side !== "runner" ||
      modifier.activeWhile !== "installed" ||
      modifier.sourceZone !== "runner_installed" ||
      modifier.visibility !== "public" ||
      (isTrash &&
        modifier.accessOnly !== undefined &&
        modifier.accessOnly !== true)
    )
      invalid(path, "requires a public installed Runner modifier");
    if (isBreak) {
      const applies = closedObject(
        modifier.appliesTo,
        new Set(["cardType"]),
        `${path}.appliesTo`,
      );
      const schedule = denseArray(
        modifier.amountsByDistinctInstalledBreakerTitleCount,
        `${path}.amountsByDistinctInstalledBreakerTitleCount`,
      );
      if (
        modifier.operation !== "increase" ||
        applies.cardType !== "ice" ||
        schedule.length === 0 ||
        schedule.some(
          (amount) => !Number.isSafeInteger(amount) || Number(amount) < 0,
        )
      )
        invalid(
          path,
          "requires a non-negative price for each declared count of installed breaker titles",
        );
    }
  });
}

/** Same title is a lifetime scoring predicate of a public installed Runner
 * resource. Do not silently interpret it as an unconditional modifier or a
 * same-fort condition. */
function assertCorpScoredTitleDifficultyModifiers(
  value: unknown,
  side: unknown,
  type: unknown,
): void {
  if (value === undefined) return;
  denseArray(value, "$cardSpec.engine.modifiers").forEach((raw, index) => {
    const modifier = raw as Record<string, unknown> | null;
    const target = modifier?.appliesTo as Record<string, unknown> | undefined;
    if (!target || target.corpScoredSameTitle === undefined) return;
    if (
      side !== "runner" ||
      type !== "resource" ||
      modifier?.kind !== "agenda_difficulty" ||
      modifier.operation !== "increase" ||
      modifier.activeWhile !== "installed" ||
      modifier.sourceZone !== "runner_installed" ||
      modifier.visibility !== "public" ||
      modifier.side !== "corp" ||
      !Number.isSafeInteger(modifier.amount) ||
      Number(modifier.amount) <= 0 ||
      target.cardType !== "agenda" ||
      target.corpScoredSameTitle !== true ||
      Object.keys(target).length !== 2
    )
      invalid(
        `$cardSpec.engine.modifiers[${index}]`,
        "requires a positive installed public Runner-resource agenda difficulty increase contingent on a real same-title Corp score",
      );
  });
}

function assertIceStrengthModifierBindings(value: unknown): void {
  if (value === undefined) return;
  denseArray(value, "$cardSpec.engine.modifiers").forEach((entry, index) => {
    const path = `$cardSpec.engine.modifiers[${index}]`;
    if (entry === null || typeof entry !== "object" || Array.isArray(entry))
      invalid(path, "must be a modifier object");
    const modifier = entry as Record<string, unknown>;
    if (modifier.kind !== "ice_strength") return;
    const appliesTo = closedObject(
      modifier.appliesTo,
      new Set([
        "side",
        "cardType",
        "subtype",
        "sameServerAsSource",
        "encounteredOnly",
        "sourceCardOnly",
        "position",
        "subroutineComposition",
      ]),
      `${path}.appliesTo`,
    );

    if (modifier.duringBoundTemporaryEncounter !== undefined) {
      const ownIce =
        modifier.activeWhile === "rezzed" &&
        modifier.sourceZone === "corp_installed" &&
        appliesTo.sourceCardOnly === true &&
        (modifier.repeat as Record<string, unknown> | undefined)?.kind !==
          "for_each_installed_ice";
      const runnerEncounter =
        modifier.activeWhile === "installed" &&
        modifier.sourceZone === "runner_installed" &&
        appliesTo.side === "corp" &&
        appliesTo.cardType === "ice" &&
        appliesTo.encounteredOnly === true &&
        appliesTo.sourceCardOnly === undefined &&
        modifier.repeat === undefined;
      if (
        modifier.duringBoundTemporaryEncounter !== true ||
        modifier.visibility !== "public" ||
        appliesTo.sameServerAsSource !== undefined ||
        appliesTo.position !== undefined ||
        !(ownIce || runnerEncounter)
      )
        invalid(
          path,
          "temporary strength requires a public own-ICE or installed Runner encounter modifier without installed geometry",
        );
    }
    if (
      appliesTo.sourceCardOnly !== undefined &&
      typeof appliesTo.sourceCardOnly !== "boolean"
    )
      invalid(`${path}.appliesTo.sourceCardOnly`, "must be a boolean");
    if (appliesTo.position !== undefined)
      enumValue(
        appliesTo.position,
        ["outermost", "innermost", "only"],
        `${path}.appliesTo.position`,
      );
    if (
      appliesTo.subroutineComposition !== undefined &&
      (appliesTo.subroutineComposition !== "all_trace" ||
        modifier.operation !== "increase" ||
        modifier.activeWhile !== "rezzed" ||
        modifier.sourceZone !== "corp_root" ||
        modifier.visibility !== "public" ||
        appliesTo.side !== "corp" ||
        appliesTo.cardType !== "ice" ||
        !Number.isSafeInteger(modifier.amount) ||
        Number(modifier.amount) <= 0 ||
        modifier.repeat !== undefined ||
        modifier.duringBoundTemporaryEncounter !== undefined)
    )
      invalid(
        path,
        "trace-only strength requires a public positive bonus from a rezzed Corp root",
      );
    if (modifier.repeat !== undefined) {
      const repeat = closedObject(
        modifier.repeat,
        new Set(["kind", "scope", "excludeSource", "counterType"]),
        `${path}.repeat`,
      );
      enumValue(
        repeat.kind,
        ["for_each_installed_ice", "for_each_runner_icebreaker_counter"],
        `${path}.repeat.kind`,
      );
      if (
        !Number.isSafeInteger(modifier.amount) ||
        Number(modifier.amount) < 0 ||
        modifier.sourceZone !== "corp_installed" ||
        appliesTo.side !== "corp" ||
        appliesTo.cardType !== "ice" ||
        appliesTo.sourceCardOnly !== true ||
        appliesTo.position !== undefined
      )
        invalid(
          path,
          "strength repeats require a nonnegative amount and a self-only installed Corp ICE source",
        );
      if (repeat.kind === "for_each_installed_ice") {
        enumValue(
          repeat.scope,
          ["outside_source_same_server"],
          `${path}.repeat.scope`,
        );
        if (repeat.excludeSource !== true || repeat.counterType !== undefined)
          invalid(
            `${path}.repeat`,
            "ICE-count strength repeats exclude their source",
          );
      } else {
        enumValue(repeat.counterType, ["rip"], `${path}.repeat.counterType`);
        if (repeat.scope !== undefined || repeat.excludeSource !== undefined)
          invalid(
            `${path}.repeat`,
            "icebreaker-counter strength repeats take only a counter type",
          );
      }
    }
    if (
      modifier.sourceZone === "corp_installed" &&
      (modifier.activeWhile !== "rezzed" || modifier.visibility !== "public")
    )
      invalid(
        path,
        "installed Corp ICE-strength sources require public rezzed activation",
      );
  });
}

function assertCapabilityIdentities(
  value: unknown,
  path: string,
): ReadonlySet<CapabilityKey> {
  const keys = new Set<CapabilityKey>();
  visit(value, path, false);

  function visit(
    current: unknown,
    currentPath: string,
    addressabilityRequired: boolean,
  ): void {
    if (current === null || typeof current !== "object") return;
    if (Array.isArray(current)) {
      current.forEach((entry, index) =>
        visit(entry, `${currentPath}[${index}]`, addressabilityRequired),
      );
      return;
    }
    const record = current as Record<string, unknown>;
    if (record.kind === "damage" && typeof record.preventable !== "boolean")
      invalid(`${currentPath}.preventable`, "must be an explicit boolean");
    if (
      record.endRunAfterDamage !== undefined &&
      (record.kind !== "damage" ||
        record.endRunAfterDamage !== true ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath))
    )
      invalid(
        `${currentPath}.endRunAfterDamage`,
        "must be true on a direct printed damage subroutine",
      );
    if (
      record.traceLimitPerRunnerIcebreakerCounter !== undefined &&
      (record.kind !== "trace" ||
        record.traceLimitPerRunnerIcebreakerCounter !== "rip" ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath))
    )
      invalid(
        `${currentPath}.traceLimitPerRunnerIcebreakerCounter`,
        "requires a direct RIP-counter-scaled printed trace",
      );
    if (
      record.additionalCopiesPerRunnerIcebreakerCounter !== undefined &&
      (record.kind !== "end_the_run" ||
        record.additionalCopiesPerRunnerIcebreakerCounter !== "rip" ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath))
    )
      invalid(
        `${currentPath}.additionalCopiesPerRunnerIcebreakerCounter`,
        "requires a direct RIP-counter-repeated printed run end",
      );
    if (
      record.kind === "add_icebreaker_counter_if_runner_icebreaker_counter" &&
      (record.counterType !== "rip" ||
        !Number.isSafeInteger(record.amount) ||
        (record.amount as number) <= 0 ||
        !Number.isSafeInteger(record.minimum) ||
        (record.minimum as number) <= 0 ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath))
    )
      invalid(
        currentPath,
        "requires a direct positive printed RIP counter binding",
      );
    if (
      record.kind === "runner_lose_stealth_credits_from_each_source" &&
      (!Number.isSafeInteger(record.amount) ||
        (record.amount as number) <= 0 ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath))
    )
      invalid(
        currentPath,
        "requires a positive direct printed stealth loss per source",
      );
    if (
      record.perRunnerIcebreakerCounter !== undefined &&
      (record.kind !== "run_duration_jack_out_cost" ||
        record.perRunnerIcebreakerCounter !== "rip" ||
        !Number.isSafeInteger(record.amount) ||
        (record.amount as number) <= 0 ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath))
    )
      invalid(
        currentPath,
        "requires a positive direct printed jack-out price per RIP",
      );
    if (record.countPerRunnerIcebreakerCounter !== undefined) {
      const count = closedObject(
        record.countPerRunnerIcebreakerCounter,
        new Set(["counterType", "multiplier"]),
        `${currentPath}.countPerRunnerIcebreakerCounter`,
      );
      if (
        record.kind !== "trash_program" ||
        record.programTarget !== "faceup_runner_controlled_programs" ||
        count.counterType !== "rip" ||
        !Number.isSafeInteger(count.multiplier) ||
        (count.multiplier as number) <= 0 ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath)
      )
        invalid(
          currentPath,
          "requires a positive public program-trash count per installed RIP counter",
        );
    }
    if (
      record.damagePerRunnerIcebreakerCounter !== undefined &&
      (record.kind !== "damage" ||
        record.damagePerRunnerIcebreakerCounter !== "rip" ||
        !Number.isSafeInteger(record.amount) ||
        (record.amount as number) <= 0 ||
        !/^\$cardSpec\.engine\.printedSubroutines\[\d+\]$/.test(currentPath))
    )
      invalid(
        `${currentPath}.damagePerRunnerIcebreakerCounter`,
        "requires a positive multiplier on direct RIP-counter-scaled printed damage",
      );
    for (const displayField of FORBIDDEN_ENGINE_DISPLAY_FIELDS)
      if (Object.hasOwn(record, displayField))
        throw new CardSpecValidationError(
          "unknown_contract_field",
          `${currentPath}.${displayField}`,
          "display copy belongs to CardSpec.text or a later public projection",
        );
    for (const forbidden of FORBIDDEN_RUNTIME_IDENTITIES)
      if (Object.hasOwn(record, forbidden))
        throw new CardSpecValidationError(
          "forbidden_runtime_identity",
          `${currentPath}.${forbidden}`,
          "future action IDs and legacy array indices are not CardSpec semantics",
        );

    const hasAddressability = Object.hasOwn(record, "addressability");
    const hasCapabilityKey = Object.hasOwn(record, "capabilityKey");
    const hasAbilityKey = Object.hasOwn(record, "abilityKey");
    const nodeRequiresAddressability =
      addressabilityRequired ||
      (typeof record.kind === "string" &&
        CONDITIONALLY_ADDRESSABLE_KINDS.has(record.kind));
    if (
      (nodeRequiresAddressability || hasAddressability || hasAbilityKey) &&
      !hasCapabilityKey
    )
      throw new CardSpecValidationError(
        "missing_capability_key",
        currentPath,
        "addressable nodes and abilityKey aliases require capabilityKey",
      );
    if (nodeRequiresAddressability && !hasAddressability)
      throw new CardSpecValidationError(
        "missing_capability_key",
        currentPath,
        "addressable capability nodes require an explicit addressability contract",
      );
    if (hasAddressability) {
      if (
        !Array.isArray(record.addressability) ||
        record.addressability.length === 0
      )
        invalid(`${currentPath}.addressability`, "must be a non-empty array");
      const addressabilityValues = new Set<string>();
      for (const [index, entry] of record.addressability.entries())
        if (typeof entry !== "string" || !ADDRESSABILITY.has(entry))
          invalid(
            `${currentPath}.addressability[${index}]`,
            "unknown addressability",
          );
        else if (addressabilityValues.has(entry))
          invalid(
            `${currentPath}.addressability[${index}]`,
            "duplicate addressability",
          );
        else addressabilityValues.add(entry);
    }
    if (hasCapabilityKey) {
      if (typeof record.capabilityKey !== "string")
        invalid(`${currentPath}.capabilityKey`, "must be a string");
      const key = capabilityKey(record.capabilityKey);
      if (keys.has(key))
        throw new CardSpecValidationError(
          "duplicate_capability_key",
          `${currentPath}.capabilityKey`,
          key,
        );
      keys.add(key);
      if (hasAbilityKey && typeof record.abilityKey !== "string")
        invalid(`${currentPath}.abilityKey`, "must be a string");
      const alias = hasAbilityKey
        ? abilityKey(record.abilityKey as string)
        : undefined;
      const identity: Pick<
        AddressableCapabilityContract,
        "capabilityKey" | "abilityKey"
      > =
        alias === undefined
          ? { capabilityKey: key }
          : { capabilityKey: key, abilityKey: alias };
      assertAbilityKeyAlias(identity, currentPath);
    }
    for (const [key, entry] of Object.entries(record))
      visit(
        entry,
        `${currentPath}.${key}`,
        ALWAYS_ADDRESSABLE_FAMILIES.has(key),
      );
  }
  return keys;
}

function assertPlanningCapabilityReferences(
  value: unknown,
  engineKeys: ReadonlySet<CapabilityKey>,
): void {
  const root = value as { capabilities?: readonly { capabilityKey: string }[] };
  for (const [index, capability] of (root.capabilities ?? []).entries()) {
    const key = capabilityKey(capability.capabilityKey);
    if (!engineKeys.has(key))
      throw new CardSpecValidationError(
        "orphan_planning_capability",
        `$cardSpec.planningAnnotations.capabilities[${index}].capabilityKey`,
        "planning annotations must bind an existing engine capability",
      );
  }
}

function closedObject(
  value: unknown,
  allowed: ReadonlySet<string>,
  path: string,
): Record<string, unknown> {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    invalid(path, "must be a plain object");
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record))
    if (!allowed.has(key))
      throw new CardSpecValidationError(
        "unknown_contract_field",
        `${path}.${key}`,
        "field is outside the closed CardSpec contract",
      );
  return record;
}

function assertNonEmptyString(
  value: unknown,
  path: string,
): asserts value is string {
  if (typeof value !== "string" || value.trim().length === 0)
    invalid(path, "must be a non-empty string");
}

function requiredString(value: unknown, path: string): string {
  assertNonEmptyString(value, path);
  return value;
}

function stringValue(value: unknown, path: string): void {
  if (typeof value !== "string") invalid(path, "must be a string");
}

function optionalStringValue(value: unknown, path: string): void {
  if (value !== undefined) stringValue(value, path);
}

function enumValue(
  value: unknown,
  allowed: readonly string[],
  path: string,
): void {
  if (typeof value !== "string" || !allowed.includes(value))
    invalid(path, `must be one of ${allowed.join(", ")}`);
}

function denseArray(value: unknown, path: string): readonly unknown[] {
  if (!Array.isArray(value)) invalid(path, "must be an array");
  for (let index = 0; index < value.length; index += 1)
    if (!Object.hasOwn(value, index))
      invalid(`${path}[${index}]`, "array hole");
  return value;
}

function stringArray(value: unknown, path: string): void {
  denseArray(value, path).forEach((entry, index) =>
    assertNonEmptyString(entry, `${path}[${index}]`),
  );
}

function nullableNonNegativeNumber(value: unknown, path: string): void {
  if (
    value !== null &&
    (typeof value !== "number" || !Number.isInteger(value) || value < 0)
  )
    invalid(path, "must be a non-negative integer or null");
}

function optionalNonNegativeNumber(value: unknown, path: string): void {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0)
    invalid(path, "must be a non-negative integer");
}

function assertPlayCost(value: unknown, path: string): void {
  const record = closedObject(
    value,
    new Set(["kind", "credits", "minimumX", "creditsPerX", "maximumX"]),
    path,
  );
  if (record.kind === "fixed") {
    for (const key of Object.keys(record))
      if (!["kind", "credits"].includes(key))
        invalid(`${path}.${key}`, "field is not valid for fixed play cost");
    optionalNonNegativeNumber(record.credits, `${path}.credits`);
    if (record.credits === undefined) invalid(`${path}.credits`, "is required");
    return;
  }
  if (record.kind !== "variable_x")
    invalid(`${path}.kind`, "unknown play cost");
  for (const key of Object.keys(record))
    if (!["kind", "minimumX", "creditsPerX", "maximumX"].includes(key))
      invalid(`${path}.${key}`, "field is not valid for variable-X play cost");
  optionalNonNegativeNumber(record.minimumX, `${path}.minimumX`);
  optionalNonNegativeNumber(record.creditsPerX, `${path}.creditsPerX`);
  if (record.minimumX === undefined || record.creditsPerX === undefined)
    invalid(path, "minimumX and creditsPerX are required");
  const maximum = closedObject(
    record.maximumX,
    new Set(["kind"]),
    `${path}.maximumX`,
  );
  if (maximum.kind !== "context")
    invalid(`${path}.maximumX.kind`, "must be context");
}

function assertResolvedStrength(value: unknown, path: string): void {
  const record = closedObject(
    value,
    new Set([
      "kind",
      "value",
      "minimumStrength",
      "maximumStrength",
      "dieSides",
    ]),
    path,
  );
  if (record.kind === "not_applicable") {
    if (Object.keys(record).length !== 1)
      invalid(path, "not_applicable strength has no additional fields");
    return;
  }
  if (record.kind === "fixed") {
    if (Object.keys(record).some((key) => !["kind", "value"].includes(key)))
      invalid(path, "fixed strength accepts only value");
    optionalNonNegativeNumber(record.value, `${path}.value`);
    if (record.value === undefined) invalid(`${path}.value`, "is required");
    return;
  }
  if (record.kind === "paid_x") {
    if (
      Object.keys(record).some(
        (key) => !["kind", "minimumStrength", "maximumStrength"].includes(key),
      )
    )
      invalid(path, "paid_x strength accepts only minimum and maximum");
    optionalNonNegativeNumber(
      record.minimumStrength,
      `${path}.minimumStrength`,
    );
    optionalNonNegativeNumber(
      record.maximumStrength,
      `${path}.maximumStrength`,
    );
    if (
      typeof record.minimumStrength !== "number" ||
      typeof record.maximumStrength !== "number"
    )
      invalid(path, "paid_x strength requires minimum and maximum");
    if (record.maximumStrength < record.minimumStrength)
      invalid(path, "paid_x maximumStrength must not be below minimumStrength");
    return;
  }
  if (record.kind !== "random_die")
    invalid(`${path}.kind`, "unknown strength model");
  if (Object.keys(record).some((key) => !["kind", "dieSides"].includes(key)))
    invalid(path, "random_die strength accepts only dieSides");
  optionalNonNegativeNumber(record.dieSides, `${path}.dieSides`);
  if (typeof record.dieSides !== "number" || record.dieSides < 2)
    invalid(`${path}.dieSides`, "must be an integer of at least 2");
}

function assertRunEndCounterAwards(engine: Record<string, unknown>): void {
  const source = engine.restrictedHostedCreditSource as
    | Record<string, unknown>
    | undefined;
  if (
    source?.requireSelfBreakerForIcebreakerUse !== undefined &&
    source.requireSelfBreakerForIcebreakerUse !== true
  )
    invalid(
      "$cardSpec.engine.restrictedHostedCreditSource.requireSelfBreakerForIcebreakerUse",
      "requires true when present",
    );
  let profile: string | undefined;
  for (const ability of (engine.icebreakerAbilities ?? []) as Array<
    Record<string, unknown>
  >) {
    for (const effect of (ability.onUse ?? []) as Array<
      Record<string, unknown>
    >) {
      if (effect.kind !== "drain_all_stealth_credits") continue;
      const path = "$cardSpec.engine.icebreakerAbilities.onUse";
      closedObject(effect, new Set(["kind"]), path);
      if (
        ability.kind !== "break_subroutine" ||
        ability.breakTarget !== "all_matching_subroutines"
      )
        invalid(path, "stealth drain requires a complete break action");
    }
    for (const effect of (ability.onSuccessfulBreak ?? []) as Array<
      Record<string, unknown>
    >) {
      if (effect.kind !== "mark_run_end_source_counter_award") continue;
      const path = "$cardSpec.engine.icebreakerAbilities.onSuccessfulBreak";
      closedObject(effect, new Set(["kind", "counterType", "amount"]), path);
      if (
        !["power", "bit"].includes(String(effect.counterType)) ||
        !Number.isSafeInteger(effect.amount) ||
        Number(effect.amount) <= 0
      )
        invalid(
          path,
          "requires a positive exact power or credit counter award",
        );
      const next = JSON.stringify([effect.counterType, effect.amount]);
      if (profile !== undefined && profile !== next)
        invalid(
          path,
          "all source run-end awards must share one counter type and amount",
        );
      profile = next;
    }
  }
}

function invalid(path: string, message: string): never {
  throw new CardSpecValidationError("invalid_contract_shape", path, message);
}
