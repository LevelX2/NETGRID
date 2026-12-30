import { knownExactInstallRouteCreditCost } from "./ice-install-facts";
import {
  isRemoteServerId,
  isRunId,
  isTraceId,
  isBoundChoiceSource,
} from "@netgrid/shared";
import { isCardDefinitionId } from "@netgrid/shared";
import { parseOptionalCardDefinitionIdCsv } from "../../card-definition-id-input";
import type { AiDecisionInput, VisibleCorpRezCostQuote } from "@netgrid/shared";
import { validCorpRezOrTrashChoiceResolution } from "./rez-or-trash-choice";
import { centralPairBudget } from "./corp-defense-domain-signals";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { sameStructure } from "./current-encounter-strength-quote";
import { validDefenseIceRezPayment } from "./ice-rez-payment";
import {
  CorpDefenseSignal,
  CorpGenericDefenseSignal,
  CorpScoreProtectionDrawSignal,
  CorpScoreProtectionInstallSignal,
  CorpScoreProtectionStagingInstallSignal,
  CorpTerminalProtectionInstallSignal,
} from "../../plans/corp-defense-contracts";
import { CorpScorePriorityClass } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import { type KnownCorpFundedIceInstallRouteProjection } from "../../runtime/corp-funded-score-protection";
import { type ExactProbability } from "../../runtime/corp-score-protection-assessment";

export function selectedRezCostsAreUnique(
  costs: KnownCorpFundedIceInstallRouteProjection["selectedRezCosts"],
): boolean {
  return (
    costs.length > 0 &&
    new Set(costs.map((cost) => cost.iceInstanceId)).size === costs.length
  );
}

export function selectedRezCostSetsEqual(
  left: KnownCorpFundedIceInstallRouteProjection["selectedRezCosts"],
  right: KnownCorpFundedIceInstallRouteProjection["selectedRezCosts"],
): boolean {
  if (left.length !== right.length) return false;
  const rightByInstanceId = new Map(
    right.map((cost) => [cost.iceInstanceId, cost] as const),
  );
  return (
    rightByInstanceId.size === right.length &&
    new Set(left.map((cost) => cost.iceInstanceId)).size === left.length &&
    left.every((cost) => {
      const matching = rightByInstanceId.get(cost.iceInstanceId);
      return (
        matching?.iceDefinitionId === cost.iceDefinitionId &&
        matching.credits === cost.credits &&
        (matching.agendaPoints ?? 0) === (cost.agendaPoints ?? 0) &&
        matching.source === cost.source &&
        variableRezChoicesEqual(
          matching.variableRezChoice,
          cost.variableRezChoice,
        )
      );
    })
  );
}

function variableRezChoicesEqual(left: unknown, right: unknown): boolean {
  const leftKey = variableRezChoiceKey(left);
  return leftKey !== undefined && leftKey === variableRezChoiceKey(right);
}

function variableRezChoiceKey(value: unknown): string | undefined {
  if (value === undefined) return "fixed";
  const choice = defenseRecord(value);
  switch (choice?.kind) {
    case "x_strength":
      return knownNonNegativeInteger(choice.value)
        ? `x_strength:${choice.value}`
        : undefined;
    case "x_counters":
      return knownNonNegativeInteger(choice.value)
        ? `x_counters:${choice.value}`
        : undefined;
    case "paid_end_the_run_subroutines":
      return knownPositiveInteger(choice.subroutineCount)
        ? `paid_end_the_run_subroutines:${choice.subroutineCount}`
        : undefined;
    case "alternate_subtype": {
      const subtypes = canonicalSubtypeArray(choice.selectedSubtypes);
      return subtypes ? `alternate_subtype:${subtypes.join(",")}` : undefined;
    }
    default:
      return undefined;
  }
}

const POST_INSTALL_VARIABLE_REZ_FIELDS = [
  "postInstallRezQuoteVariableRezKind",
  "postInstallRezQuoteVariableAdditionalCreditsPerValue",
  "postInstallRezQuoteVariableMinValue",
  "postInstallRezQuoteVariableMaxValue",
  "postInstallRezQuoteVariableMinValueFinalCredits",
  "postInstallRezQuoteVariableMaxValueFinalCredits",
  "postInstallRezQuoteVariableCounterType",
  "postInstallRezQuoteVariableEffectiveStrengthFromValue",
  "postInstallRezQuoteVariableTraceLimitFromValue",
  "postInstallRezQuoteVariableTraceLimitFromValue",
  "postInstallRezQuoteVariableAdditionalCreditsPerSubroutine",
  "postInstallRezQuoteVariableMinSubroutines",
  "postInstallRezQuoteVariableMinSubroutinesFinalCredits",
  "postInstallRezQuoteVariableFirstEndTheRunSubroutineCount",
  "postInstallRezQuoteVariableFirstEndTheRunFinalCredits",
  "postInstallRezQuoteVariableBaseSubtypes",
  "postInstallRezQuoteVariableBaseSubtypesFinalCredits",
  "postInstallRezQuoteVariableAlternateSubtypes",
  "postInstallRezQuoteVariableAlternateSubtypesAdditionalCredits",
  "postInstallRezQuoteVariableAlternateSubtypesFinalCredits",
] as const;

export function selectedPostInstallRezCreditsFromCurrentQuote(
  payload: NonNullable<AiDecisionInput["legalActions"][number]["payload"]>,
): number | undefined {
  const finalBaseCredits = payload.postInstallRezQuoteFinalCredits;
  if (!knownNonNegativeInteger(finalBaseCredits)) return undefined;
  if (payload.postInstallRezQuoteCostKind === "fixed") {
    return postInstallVariableRezFieldsAreAbsent(payload)
      ? finalBaseCredits
      : undefined;
  }
  if (payload.postInstallRezQuoteCostKind !== "variable") return undefined;
  const kind = payload.postInstallRezQuoteVariableRezKind;
  if (kind === "x_strength") {
    const additional =
      payload.postInstallRezQuoteVariableAdditionalCreditsPerValue;
    const min = payload.postInstallRezQuoteVariableMinValue;
    const max = payload.postInstallRezQuoteVariableMaxValue;
    const minCredits = payload.postInstallRezQuoteVariableMinValueFinalCredits;
    const maxCredits = payload.postInstallRezQuoteVariableMaxValueFinalCredits;
    return postInstallVariableRezFieldsMatchFamily(payload, [
      "postInstallRezQuoteVariableRezKind",
      "postInstallRezQuoteVariableAdditionalCreditsPerValue",
      "postInstallRezQuoteVariableMinValue",
      "postInstallRezQuoteVariableMaxValue",
      "postInstallRezQuoteVariableMinValueFinalCredits",
      "postInstallRezQuoteVariableMaxValueFinalCredits",
      "postInstallRezQuoteVariableEffectiveStrengthFromValue",
    ]) &&
      knownPositiveInteger(additional) &&
      knownNonNegativeInteger(min) &&
      knownNonNegativeInteger(max) &&
      max >= min &&
      payload.postInstallRezQuoteVariableEffectiveStrengthFromValue === true &&
      knownNonNegativeInteger(minCredits) &&
      knownNonNegativeInteger(maxCredits) &&
      minCredits === safeRezCreditTotal(finalBaseCredits, min, additional) &&
      maxCredits === safeRezCreditTotal(finalBaseCredits, max, additional)
      ? minCredits
      : undefined;
  }
  if (kind === "x_counters") {
    const additional =
      payload.postInstallRezQuoteVariableAdditionalCreditsPerValue;
    const minValue = payload.postInstallRezQuoteVariableMinValue;
    const minValueFinalCredits =
      payload.postInstallRezQuoteVariableMinValueFinalCredits;
    return postInstallVariableRezFieldsMatchFamily(payload, [
      "postInstallRezQuoteVariableRezKind",
      "postInstallRezQuoteVariableAdditionalCreditsPerValue",
      "postInstallRezQuoteVariableMinValue",
      "postInstallRezQuoteVariableMinValueFinalCredits",
      "postInstallRezQuoteVariableCounterType",
    ]) &&
      knownPositiveInteger(additional) &&
      knownNonNegativeInteger(minValue) &&
      knownNonNegativeInteger(minValueFinalCredits) &&
      payload.postInstallRezQuoteVariableCounterType === "deus" &&
      minValueFinalCredits ===
        safeRezCreditTotal(finalBaseCredits, minValue, additional)
      ? minValueFinalCredits
      : undefined;
  }
  if (kind === "paid_end_the_run_subroutines") {
    if (
      !postInstallVariableRezFieldsMatchFamily(payload, [
        "postInstallRezQuoteVariableRezKind",
        "postInstallRezQuoteVariableAdditionalCreditsPerSubroutine",
        "postInstallRezQuoteVariableMinSubroutines",
        "postInstallRezQuoteVariableMinSubroutinesFinalCredits",
        "postInstallRezQuoteVariableFirstEndTheRunSubroutineCount",
        "postInstallRezQuoteVariableFirstEndTheRunFinalCredits",
      ])
    ) {
      return undefined;
    }
    return selectedVariableRezCredits(
      {
        kind,
        additionalCreditsPerSubroutine:
          payload.postInstallRezQuoteVariableAdditionalCreditsPerSubroutine,
        minSubroutines: payload.postInstallRezQuoteVariableMinSubroutines,
        minSubroutinesFinalCredits:
          payload.postInstallRezQuoteVariableMinSubroutinesFinalCredits,
        firstEndTheRunSubroutineCount:
          payload.postInstallRezQuoteVariableFirstEndTheRunSubroutineCount,
        firstEndTheRunFinalCredits:
          payload.postInstallRezQuoteVariableFirstEndTheRunFinalCredits,
      },
      finalBaseCredits,
    );
  }
  if (kind !== "alternate_subtype") return undefined;
  if (
    !postInstallVariableRezFieldsMatchFamily(payload, [
      "postInstallRezQuoteVariableRezKind",
      "postInstallRezQuoteVariableBaseSubtypes",
      "postInstallRezQuoteVariableBaseSubtypesFinalCredits",
      "postInstallRezQuoteVariableAlternateSubtypes",
      "postInstallRezQuoteVariableAlternateSubtypesAdditionalCredits",
      "postInstallRezQuoteVariableAlternateSubtypesFinalCredits",
    ])
  ) {
    return undefined;
  }
  return selectedVariableRezCredits(
    {
      kind,
      baseSubtypes: canonicalSubtypeCsv(
        payload.postInstallRezQuoteVariableBaseSubtypes,
      ),
      baseSubtypesFinalCredits:
        payload.postInstallRezQuoteVariableBaseSubtypesFinalCredits,
      alternateSubtypes: canonicalSubtypeCsv(
        payload.postInstallRezQuoteVariableAlternateSubtypes,
      ),
      alternateSubtypesAdditionalCredits:
        payload.postInstallRezQuoteVariableAlternateSubtypesAdditionalCredits,
      alternateSubtypesFinalCredits:
        payload.postInstallRezQuoteVariableAlternateSubtypesFinalCredits,
    },
    finalBaseCredits,
  );
}

export function selectedInstalledRezCreditsFromCurrentQuote(
  quote: VisibleCorpRezCostQuote,
): number | undefined {
  if (quote.complete !== true || !knownNonNegativeInteger(quote.finalCredits)) {
    return undefined;
  }
  if (quote.costKind === "fixed") return quote.finalCredits;
  return selectedVariableRezCredits(
    quote.variableParameter,
    quote.finalCredits,
  );
}

function selectedVariableRezCredits(
  value: unknown,
  finalBaseCredits: number,
): number | undefined {
  if (
    !value ||
    typeof value !== "object" ||
    !knownNonNegativeInteger(finalBaseCredits)
  ) {
    return undefined;
  }
  const parameter = value as Record<string, unknown>;
  if (parameter.kind === "x_strength") return undefined;
  if (parameter.kind === "x_counters") {
    const {
      additionalCreditsPerValue,
      minValue,
      minValueFinalCredits,
      counterType,
    } = parameter;
    return knownPositiveInteger(additionalCreditsPerValue) &&
      knownNonNegativeInteger(minValue) &&
      knownNonNegativeInteger(minValueFinalCredits) &&
      counterType === "deus" &&
      minValueFinalCredits ===
        safeRezCreditTotal(
          finalBaseCredits,
          minValue,
          additionalCreditsPerValue,
        )
      ? minValueFinalCredits
      : undefined;
  }
  if (parameter.kind === "paid_end_the_run_subroutines") {
    const additionalCreditsPerSubroutine =
      parameter.additionalCreditsPerSubroutine;
    const minSubroutines = parameter.minSubroutines;
    const minSubroutinesFinalCredits = parameter.minSubroutinesFinalCredits;
    const firstEndTheRunSubroutineCount =
      parameter.firstEndTheRunSubroutineCount;
    const firstEndTheRunFinalCredits = parameter.firstEndTheRunFinalCredits;
    return knownPositiveInteger(additionalCreditsPerSubroutine) &&
      knownNonNegativeInteger(minSubroutines) &&
      knownNonNegativeInteger(minSubroutinesFinalCredits) &&
      minSubroutinesFinalCredits ===
        safeRezCreditTotal(
          finalBaseCredits,
          minSubroutines,
          additionalCreditsPerSubroutine,
        ) &&
      knownPositiveInteger(firstEndTheRunSubroutineCount) &&
      firstEndTheRunSubroutineCount === Math.max(1, minSubroutines) &&
      knownNonNegativeInteger(firstEndTheRunFinalCredits) &&
      firstEndTheRunFinalCredits ===
        safeRezCreditTotal(
          finalBaseCredits,
          firstEndTheRunSubroutineCount,
          additionalCreditsPerSubroutine,
        )
      ? firstEndTheRunFinalCredits
      : undefined;
  }
  if (parameter.kind !== "alternate_subtype") return undefined;
  const baseSubtypes = canonicalSubtypeArray(parameter.baseSubtypes);
  const alternateSubtypes = canonicalSubtypeArray(parameter.alternateSubtypes);
  const baseSubtypesFinalCredits = parameter.baseSubtypesFinalCredits;
  const alternateSubtypesAdditionalCredits =
    parameter.alternateSubtypesAdditionalCredits;
  const alternateSubtypesFinalCredits = parameter.alternateSubtypesFinalCredits;
  return baseSubtypes &&
    alternateSubtypes &&
    baseSubtypes.join(",") !== alternateSubtypes.join(",") &&
    knownNonNegativeInteger(baseSubtypesFinalCredits) &&
    baseSubtypesFinalCredits === finalBaseCredits &&
    knownPositiveInteger(alternateSubtypesAdditionalCredits) &&
    knownNonNegativeInteger(alternateSubtypesFinalCredits) &&
    alternateSubtypesFinalCredits ===
      safeRezCreditTotal(
        finalBaseCredits,
        1,
        alternateSubtypesAdditionalCredits,
      )
    ? alternateSubtypesFinalCredits
    : undefined;
}

function postInstallVariableRezFieldsAreAbsent(
  payload: NonNullable<AiDecisionInput["legalActions"][number]["payload"]>,
): boolean {
  return POST_INSTALL_VARIABLE_REZ_FIELDS.every(
    (field) => payload[field] === undefined,
  );
}

function postInstallVariableRezFieldsMatchFamily(
  payload: NonNullable<AiDecisionInput["legalActions"][number]["payload"]>,
  allowedFields: readonly (typeof POST_INSTALL_VARIABLE_REZ_FIELDS)[number][],
): boolean {
  const allowed = new Set(allowedFields);
  return POST_INSTALL_VARIABLE_REZ_FIELDS.every(
    (field) => payload[field] === undefined || allowed.has(field),
  );
}

export function canonicalSubtypeCsv(value: unknown): string[] | undefined {
  return typeof value === "string"
    ? canonicalSubtypeArray(value.split(","))
    : undefined;
}

export function canonicalSubtypeArray(value: unknown): string[] | undefined {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some(
      (subtype, index) =>
        typeof subtype !== "string" ||
        !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(subtype) ||
        (index > 0 && value[index - 1]! >= subtype),
    )
  ) {
    return undefined;
  }
  return value as string[];
}

function safeRezCreditTotal(
  baseCredits: number,
  quantity: number,
  creditsPerUnit: number,
): number | undefined {
  const additionalCredits = quantity * creditsPerUnit;
  const totalCredits = baseCredits + additionalCredits;
  return knownNonNegativeInteger(additionalCredits) &&
    knownNonNegativeInteger(totalCredits)
    ? totalCredits
    : undefined;
}

function knownPositiveInteger(value: unknown): value is number {
  return knownNonNegativeInteger(value) && value > 0;
}

export function validMandatoryInstalledRezCosts(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const costs = value as Record<string, unknown>;
  return (
    Object.keys(costs).length === 1 &&
    knownNonNegativeInteger(costs.agendaPoints)
  );
}

export function selectedRezAgendaPointCost(
  costs: KnownCorpFundedIceInstallRouteProjection["selectedRezCosts"],
): number | undefined {
  let total = 0;
  for (const cost of costs) {
    // The selected-cost contract omits agendaPoints only for a zero cost.
    const points = cost.agendaPoints ?? 0;
    if (!knownNonNegativeInteger(points)) return undefined;
    total += points;
    if (!knownNonNegativeInteger(total)) return undefined;
  }
  return total;
}

export function definitionIdListsAreDisjoint(
  left: readonly number[],
  right: readonly number[],
): boolean {
  const leftIds = new Set(left);
  return right.every((id) => !leftIds.has(id));
}

export function validPostInstallRezQuoteModifiers(
  payload: NonNullable<AiDecisionInput["legalActions"][number]["payload"]>,
): boolean {
  const reductionIds = parseOptionalCardDefinitionIdCsv(
    payload.postInstallRezQuoteReductionSourceDefinitionIds,
  );
  const increaseIds = parseOptionalCardDefinitionIdCsv(
    payload.postInstallRezQuoteIncreaseSourceDefinitionIds,
  );
  if (reductionIds === undefined || increaseIds === undefined) return false;
  return (
    definitionIdListsAreDisjoint(reductionIds, increaseIds) &&
    (payload.postInstallRezQuoteBaseCredits ===
      payload.postInstallRezQuoteFinalCredits ||
      reductionIds.length + increaseIds.length > 0)
  );
}

export function knownNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

export function validDefenseSignals(
  signals: readonly CorpDefenseSignal[],
  context: PlanSchedulerContext,
  allocation?: CorpCentralDefenseAllocation,
): CorpDefenseSignal[] {
  const invalidIndex = signals.findIndex(
    (signal) =>
      !isValidDefenseSignal(signal) ||
      (signal.kind === "generic" &&
        signal.centralPair !== undefined &&
        !sameStructure(
          signal.centralPair,
          centralPairBudget(
            context.input,
            signal.serverId,
            allocation,
            signal.installRoute!,
          ),
        )) ||
      (signal.kind === "generic" &&
        signal.handArchiveDrawHorizon !== undefined &&
        signal.handArchiveDrawHorizon.observedAtStateVersion !==
          context.input.playerView.stateVersion),
  );
  if (invalidIndex === -1) return [...signals];
  const invalid = signals[invalidIndex]!;
  throw new PlanResolutionFailure("missing_plan_module_coverage", {
    side: context.input.side,
    stateVersion: context.input.playerView.stateVersion,
    timingPoint: context.input.playerView.timingPoint,
    legalActionTypes: context.input.legalActions.map((action) => action.type),
    unresolvedActionIds: defenseSignalActionIds(invalid),
    owner: "plan_module",
    removalCondition: `Replace incomplete or legacy Corp defense signal ${String(
      defenseRecord(invalid)?.defenseId ?? "unknown",
    )} with a complete discriminated defense contract.`,
  });
}

export function validAgendaPurgeDefenseChoiceResolution(
  resolutionValue: unknown,
  signalValue: Record<string, unknown>,
): boolean {
  if (!resolutionValue || typeof resolutionValue !== "object") return false;
  const resolution = resolutionValue as Record<string, unknown>;
  const revealedCardIds = resolution.revealedCardIds;
  const targets = resolution.targets;
  const actionIds = signalValue.actionIds;
  if (
    !hasOnlyKeys(
      resolution,
      new Set([
        "kind",
        "choiceId",
        "sourceAgendaId",
        "sourceStateVersion",
        "revealedCardIds",
        "targets",
      ]),
    ) ||
    resolution.kind !== "agenda_purge_install_targets" ||
    !nonEmptyString(resolution.choiceId) ||
    !nonEmptyString(resolution.sourceAgendaId) ||
    !knownNonNegativeInteger(resolution.sourceStateVersion) ||
    !Array.isArray(revealedCardIds) ||
    revealedCardIds.length === 0 ||
    !revealedCardIds.every(nonEmptyString) ||
    new Set(revealedCardIds).size !== revealedCardIds.length ||
    !Array.isArray(targets) ||
    targets.length === 0 ||
    !Array.isArray(actionIds) ||
    actionIds.length !== 1 ||
    !nonEmptyString(actionIds[0])
  ) {
    return false;
  }
  const targetRecords = targets as Array<Record<string, unknown>>;
  return (
    targetRecords.every(
      (target) =>
        target !== null &&
        typeof target === "object" &&
        hasOnlyKeys(target, new Set(["cardId", "serverId", "optionId"])) &&
        nonEmptyString(target.cardId) &&
        revealedCardIds.includes(target.cardId) &&
        nonEmptyString(target.serverId) &&
        nonEmptyString(target.optionId),
    ) &&
    new Set(targetRecords.map((target) => target.cardId)).size ===
      targetRecords.length &&
    new Set(targetRecords.map((target) => target.optionId)).size ===
      targetRecords.length &&
    signalValue.serverId === targetRecords[0]?.serverId
  );
}

export function validClassicDeflectorDefenseChoiceResolution(
  resolutionValue: unknown,
  signalValue: Record<string, unknown>,
): boolean {
  if (!resolutionValue || typeof resolutionValue !== "object") return false;
  const resolution = resolutionValue as Record<string, unknown>;
  const actionIds = signalValue.actionIds;
  const disposition = resolution.disposition;
  const selectedServerId = resolution.selectedServerId;
  return (
    hasOnlyKeys(
      resolution,
      new Set([
        "kind",
        "choiceId",
        "sourceStateVersion",
        "runId",
        "sourceIceInstanceId",
        "sourceDefinitionId",
        "subroutineIndex",
        "subroutineId",
        "targetProfile",
        "creditCost",
        "autoBreakIfNoTarget",
        "selectedOptionId",
        "disposition",
        "selectedServerId",
      ]),
    ) &&
    resolution.kind === "classic_deflector_redirect" &&
    nonEmptyString(resolution.choiceId) &&
    knownNonNegativeInteger(resolution.sourceStateVersion) &&
    isRunId(resolution.runId) &&
    nonEmptyString(resolution.sourceIceInstanceId) &&
    isCardDefinitionId(resolution.sourceDefinitionId) &&
    knownNonNegativeInteger(resolution.subroutineIndex) &&
    nonEmptyString(resolution.subroutineId) &&
    (resolution.targetProfile === "archives" ||
      resolution.targetProfile === "any_data_fort" ||
      resolution.targetProfile === "subsidiary_data_fort") &&
    knownNonNegativeInteger(resolution.creditCost) &&
    typeof resolution.autoBreakIfNoTarget === "boolean" &&
    nonEmptyString(resolution.selectedOptionId) &&
    (disposition === "redirect" || disposition === "decline") &&
    (disposition === "redirect"
      ? nonEmptyString(selectedServerId) &&
        resolution.selectedOptionId === `server_${selectedServerId}` &&
        signalValue.serverId === selectedServerId
      : selectedServerId === undefined &&
        resolution.selectedOptionId === "decline") &&
    Array.isArray(actionIds) &&
    actionIds.length === 1 &&
    nonEmptyString(actionIds[0])
  );
}

export function isGenericDefenseSignal(
  signal: CorpDefenseSignal,
): signal is CorpGenericDefenseSignal {
  return signal.kind === "generic";
}

export function isScoreProtectionInstallSignal(
  signal: CorpDefenseSignal,
): signal is CorpScoreProtectionInstallSignal {
  return signal.kind === "score_protection_install";
}

export function isScoreProtectionStagingInstallSignal(
  signal: CorpDefenseSignal,
): signal is CorpScoreProtectionStagingInstallSignal {
  return signal.kind === "score_protection_staging_install";
}

export function isTerminalProtectionInstallSignal(
  signal: CorpDefenseSignal,
): signal is CorpTerminalProtectionInstallSignal {
  return signal.kind === "score_protection_terminal_install";
}

export function isScoreProtectionDrawSignal(
  signal: CorpDefenseSignal,
): signal is CorpScoreProtectionDrawSignal {
  return signal.kind === "score_protection_draw";
}

function validArchivesRecoveryBinding(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const binding = value as Record<string, unknown>;
  return (
    hasOnlyKeys(
      binding,
      new Set(["stateVersion", "sourceCardId", "recoveredCardId"]),
    ) &&
    knownNonNegativeInteger(binding.stateVersion) &&
    nonEmptyString(binding.sourceCardId) &&
    nonEmptyString(binding.recoveredCardId) &&
    binding.sourceCardId !== binding.recoveredCardId
  );
}

export function genericDefensePhase(
  value: unknown,
): value is CorpGenericDefenseSignal["phase"] {
  return (
    value === "install_ice" ||
    value === "install_defense_support" ||
    value === "prepare_access_protection" ||
    value === "resolve_install_targets" ||
    value === "resolve_trace_boost" ||
    value === "resolve_rez_subtype" ||
    value === "resolve_encounter_augmentation" ||
    value === "resolve_root_to_hq" ||
    value === "resolve_maintenance_pair_strain_repair" ||
    value === "resolve_global_ice_strain" ||
    value === "resolve_successful_run_grip_shuffle" ||
    value === "resolve_start_subtype_strain_repair" ||
    value === "resolve_corp_maintenance" ||
    value === "resolve_ice_reserve" ||
    value === "resolve_archives_root_rez" ||
    value === "resolve_sysop_root_support" ||
    value === "deploy_sysop_root_support" ||
    value === "remove_selective_virus" ||
    value === "deploy_multicompile" ||
    value === "resolve_multicompile" ||
    value === "prepare_critical_path" ||
    value === "resolve_critical_path" ||
    value === "resolve_run_redirect" ||
    value === "resolve_rez_or_trash" ||
    value === "resolve_temporary_named_ice_rez" ||
    value === "resolve_ice_rez_payment" ||
    value === "resolve_program_trash" ||
    value === "resolve_breaker_counter" ||
    value === "resolve_hardware_trash" ||
    value === "resolve_subroutine_mode" ||
    value === "resolve_paid_break_countertrace" ||
    value === "resolve_marker_order" ||
    value === "resolve_aardvark_interception" ||
    value === "resolve_runner_bad_publicity" ||
    value === "resolve_ice_protection_or_recovery" ||
    value === "recover_defense_card_from_archives" ||
    value === "resolve_scored_ice_install" ||
    value === "resolve_post_pass_ice_lifecycle" ||
    value === "resolve_strength_counter_transfer" ||
    value === "draw_for_ice" ||
    value === "fund_rez_reserve" ||
    value === "rez_response" ||
    value === "activate_run_defense" ||
    value === "repair_ice_counters" ||
    value === "purchase_paid_fort_ice_strength" ||
    value === "prepare_maintenance" ||
    value === "repair_ice_maintenance" ||
    value === "recover_exposed_agenda" ||
    value === "pass_encounter" ||
    value === "decline_rez"
  );
}

export function validCorpRezReserveNeed(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const reserve = value as Record<string, unknown>;
  return (
    hasOnlyKeys(
      reserve,
      new Set([
        "observedAtStateVersion",
        "currentCredits",
        "requiredCredits",
        "fundingGap",
        "storedRestrictedCredits",
      ]),
    ) &&
    knownNonNegativeInteger(reserve.observedAtStateVersion) &&
    knownNonNegativeInteger(reserve.currentCredits) &&
    knownNonNegativeInteger(reserve.requiredCredits) &&
    knownNonNegativeInteger(reserve.fundingGap) &&
    (reserve.storedRestrictedCredits === undefined ||
      knownNonNegativeInteger(reserve.storedRestrictedCredits)) &&
    (reserve.fundingGap as number) > 0 &&
    (reserve.requiredCredits as number) -
      (reserve.currentCredits as number) -
      ((reserve.storedRestrictedCredits as number | undefined) ?? 0) ===
      reserve.fundingGap
  );
}

export function scorePriorityClass(
  value: unknown,
): value is CorpScorePriorityClass {
  return value === "P1" || value === "P2" || value === "P3" || value === "P4";
}

export function validExactProbability(
  value: unknown,
): value is ExactProbability {
  if (!value || typeof value !== "object") return false;
  const probability = value as Record<string, unknown>;
  return (
    knownNonNegativeInteger(probability.numerator) &&
    knownNonNegativeInteger(probability.denominator) &&
    probability.denominator > 0 &&
    probability.numerator <= probability.denominator
  );
}

export function validKnownInstallProjection(
  value: unknown,
): value is KnownCorpFundedIceInstallRouteProjection {
  if (!value || typeof value !== "object") return false;
  const projection = value as Record<string, unknown>;
  const before = projection.before as Record<string, unknown> | undefined;
  const after = projection.after as Record<string, unknown> | undefined;
  const afterProtection = after?.protection as
    | Record<string, unknown>
    | undefined;
  return (
    projection.knowledge === "known" &&
    (projection.effect === "no_progress" ||
      projection.effect === "progress" ||
      projection.effect === "satisfied") &&
    nonEmptyString(projection.actionId) &&
    nonEmptyString(projection.sourceCardInstanceId) &&
    isCardDefinitionId(projection.sourceDefinitionId) &&
    nonEmptyString(projection.targetServerId) &&
    before?.knowledge === "known" &&
    after?.knowledge === "known" &&
    afterProtection?.knowledge === "known" &&
    validExactProbability(afterProtection.runnerAccessSuccessProbability) &&
    knownNonNegativeInteger(projection.installCredits) &&
    knownNonNegativeInteger(projection.installClicks) &&
    (projection.installCostSource === "legal_action_agreed_projection" ||
      projection.installCostSource === "engine_choice_agreed_projection") &&
    Array.isArray(projection.selectedRezCosts) &&
    projection.selectedRezCosts.every((selected) => {
      if (!selected || typeof selected !== "object") return false;
      const rezCost = selected as Record<string, unknown>;
      return (
        nonEmptyString(rezCost.iceInstanceId) &&
        isCardDefinitionId(rezCost.iceDefinitionId) &&
        knownNonNegativeInteger(rezCost.credits) &&
        (rezCost.agendaPoints === undefined ||
          knownNonNegativeInteger(rezCost.agendaPoints)) &&
        rezCost.source === "engine_rez_cost_quote" &&
        variableRezChoiceKey(rezCost.variableRezChoice) !== undefined
      );
    }) &&
    knownNonNegativeInteger(projection.creditsAfterDefense) &&
    knownNonNegativeInteger(projection.clicksAfterDefense) &&
    typeof projection.preservesScoreCreditReserve === "boolean" &&
    typeof projection.preservesHardClickReserve === "boolean" &&
    typeof projection.preservesReserves === "boolean" &&
    typeof projection.funded === "boolean" &&
    knownNonNegativeInteger(after.totalSelectedRezCost) &&
    exactInstallRouteCreditCost(
      value as KnownCorpFundedIceInstallRouteProjection,
    ) ===
      knownExactInstallRouteCreditCost(
        value as KnownCorpFundedIceInstallRouteProjection,
      )
  );
}

export function validExactIceRezRoute(value: unknown): boolean {
  const route = defenseRecord(value);
  if (!route) return false;
  if (
    route.iceRezPayment !== undefined &&
    !validDefenseIceRezPayment(route.iceRezPayment)
  )
    return false;
  const quote = defenseRecord(route.quote);
  const before = defenseRecord(route.before);
  const after = defenseRecord(route.after);
  const resourceExchange = defenseRecord(route.resourceExchange);
  const hasKnownHolisticAssessment =
    before?.knowledge === "known" &&
    after?.knowledge === "known" &&
    validExactProbability(before.runnerAccessSuccessProbability) &&
    validExactProbability(after.runnerAccessSuccessProbability);
  const hasExactResourceExchange =
    resourceExchange !== undefined &&
    knownNonNegativeInteger(resourceExchange.runnerRequiredCredits) &&
    knownNonNegativeInteger(resourceExchange.runnerPumpCredits) &&
    knownNonNegativeInteger(resourceExchange.runnerBreakCredits) &&
    knownNonNegativeInteger(resourceExchange.runnerBreakUses) &&
    knownNonNegativeInteger(resourceExchange.runnerNormalCreditsRequired) &&
    knownNonNegativeInteger(
      resourceExchange.runnerNonNormalRunCreditsApplied,
    ) &&
    knownNonNegativeInteger(
      resourceExchange.runnerNormalCreditsLostOnAccessPath,
    ) &&
    nonEmptyString(resourceExchange.runnerBreakerInstanceId) &&
    isCardDefinitionId(resourceExchange.runnerBreakerDefinitionId) &&
    Array.isArray(resourceExchange.runnerConsumedCardInstanceIds) &&
    resourceExchange.runnerConsumedCardInstanceIds.every(nonEmptyString) &&
    (resourceExchange.layeredCentralPathTax === undefined ||
      (resourceExchange.layeredCentralPathTax === true &&
        knownNonNegativeInteger(resourceExchange.otherRezzedIceCount) &&
        (resourceExchange.otherRezzedIceCount as number) > 0)) &&
    (resourceExchange.runnerRandomConsequences === undefined ||
      (Array.isArray(resourceExchange.runnerRandomConsequences) &&
        resourceExchange.runnerRandomConsequences.every((entry) => {
          if (!entry || typeof entry !== "object") return false;
          const consequence = entry as Record<string, unknown>;
          return (
            consequence.kind === "post_encounter_self_trash_check" &&
            nonEmptyString(consequence.cardId) &&
            isCardDefinitionId(consequence.definitionId) &&
            knownNonNegativeInteger(consequence.numerator) &&
            (consequence.numerator as number) > 0 &&
            knownNonNegativeInteger(consequence.denominator) &&
            (consequence.denominator as number) >=
              (consequence.numerator as number)
          );
        })));
  const accessBlock = defenseRecord(route.accessBlock);
  const hasExactAccessBlock =
    accessBlock !== undefined &&
    knownNonNegativeInteger(accessBlock.hardEndTheRunSubroutineCount) &&
    (accessBlock.hardEndTheRunSubroutineCount as number) > 0 &&
    (accessBlock.reason === "no_visible_eligible_breaker" ||
      accessBlock.reason === "visible_break_route_unaffordable");
  const trace = defenseRecord(route.traceAccessBlock);
  const hasExactTraceBlock =
    trace !== undefined &&
    trace.actionId === route.actionId &&
    trace.sourceCardInstanceId === route.sourceCardInstanceId &&
    trace.targetServerId === route.targetServerId &&
    trace.stateVersion === quote?.expiresAtStateVersion &&
    isRunId(trace.runId) &&
    trace.rezCredits === quote?.finalCredits &&
    (quote?.costKind === "variable"
      ? knownNonNegativeInteger(trace.variableValue)
      : quote?.costKind === "fixed" && trace.variableValue === undefined) &&
    trace.corpBid === 0 &&
    knownNonNegativeInteger(trace.corpTraceStrength) &&
    knownNonNegativeInteger(trace.maximumRunnerTraceStrength) &&
    trace.corpTraceStrength > trace.maximumRunnerTraceStrength &&
    trace.runnerCanBreak === false &&
    trace.guaranteedRunEnd === true;
  const bluff = defenseRecord(route.bluffDefenseNeed);
  const hasBoundBluffDefense =
    bluff !== undefined &&
    bluff.serverId === route.targetServerId &&
    bluff.iceInstanceId === route.sourceCardInstanceId &&
    bluff.observedAtStateVersion === quote?.expiresAtStateVersion &&
    nonEmptyString(bluff.sourceInstanceId) &&
    knownNonNegativeInteger(bluff.requiredCredits) &&
    knownNonNegativeInteger(bluff.encounterCredits) &&
    bluff.fundingGap === 0 &&
    (bluff.outcome === "access_cost" ||
      bluff.outcome === "visible_stop" ||
      bluff.outcome === "paid_encounter_opportunity");
  const currentEncounterDefense = defenseRecord(route.currentEncounterDefense);
  const hasExactCurrentEncounterDefense =
    currentEncounterDefense?.effect ===
      "meaningful_tax_or_damage_or_disruption" &&
    currentEncounterDefense.evidenceSource ===
      "visible_corp_ice_defense_profile" &&
    knownNonNegativeInteger(currentEncounterDefense.activationCredits);
  const routeKind = route.routeKind;
  if (
    ((route.before !== undefined || route.after !== undefined) &&
      !hasKnownHolisticAssessment) ||
    (route.resourceExchange !== undefined &&
      (routeKind !== "exact_resource_exchange" || !hasExactResourceExchange)) ||
    (route.accessBlock !== undefined &&
      (routeKind !== "access_reduction" || !hasExactAccessBlock)) ||
    (route.traceAccessBlock !== undefined &&
      (routeKind !== "trace_access_block" || !hasExactTraceBlock)) ||
    (route.currentEncounterDefense !== undefined &&
      (routeKind !== "qualitative_encounter_defense" ||
        !hasExactCurrentEncounterDefense)) ||
    (route.knownAccessPathTax !== undefined &&
      (routeKind !== "known_access_path_tax" ||
        !knownPositiveInteger(route.knownAccessPathTax))) ||
    (route.bluffDefenseNeed !== undefined && !hasBoundBluffDefense) ||
    (route.marginalDefenseThreat !== undefined &&
      route.marginalDefenseThreat !== "visible_agenda_remote" &&
      route.marginalDefenseThreat !== "terminal_central_access") ||
    (route.immediateCorpCreditGain !== undefined &&
      (!knownPositiveInteger(route.immediateCorpCreditGain) ||
        route.totalRezCredits !== 0)) ||
    (route.continuationRezCredits !== undefined &&
      !knownPositiveInteger(route.continuationRezCredits))
  ) {
    return false;
  }

  let hasRouteEvidence: boolean;
  switch (routeKind) {
    case "access_reduction":
      hasRouteEvidence = hasExactAccessBlock || hasKnownHolisticAssessment;
      break;
    case "exact_resource_exchange":
      hasRouteEvidence = hasExactResourceExchange;
      break;
    case "trace_access_block":
      hasRouteEvidence = hasExactTraceBlock && route.effect === "satisfied";
      break;
    case "qualitative_encounter_defense":
      hasRouteEvidence = hasExactCurrentEncounterDefense;
      break;
    case "known_access_path_tax":
      hasRouteEvidence =
        hasKnownHolisticAssessment &&
        knownPositiveInteger(route.knownAccessPathTax);
      break;
    case "free_persistent_defense":
      hasRouteEvidence =
        hasKnownHolisticAssessment && route.totalRezCredits === 0;
      break;
    case "costless_immediate_credit_gain":
      hasRouteEvidence =
        knownPositiveInteger(route.immediateCorpCreditGain) &&
        route.totalRezCredits === 0 &&
        route.effect === "progress";
      break;
    default:
      return false;
  }

  return (
    hasRouteEvidence &&
    nonEmptyString(route.actionId) &&
    nonEmptyString(route.sourceCardInstanceId) &&
    isCardDefinitionId(route.sourceDefinitionId) &&
    nonEmptyString(route.targetServerId) &&
    quote?.context === "installed" &&
    quote.complete === true &&
    quote.cardId === route.sourceCardInstanceId &&
    quote.targetServerId === route.targetServerId &&
    knownNonNegativeInteger(quote.expiresAtStateVersion) &&
    knownNonNegativeInteger(quote.finalCredits) &&
    (route.effect === "progress" || route.effect === "satisfied") &&
    knownNonNegativeInteger(route.totalRezCredits) &&
    quote.finalCredits === route.totalRezCredits
  );
}

export function exactProbabilityValuesEqual(
  left: unknown,
  right: ExactProbability,
): boolean {
  if (!left || typeof left !== "object") return false;
  const probability = left as Record<string, unknown>;
  return (
    probability.numerator === right.numerator &&
    probability.denominator === right.denominator
  );
}

export function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function validRezReserveAssessment(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const reserve = value as Record<string, unknown>;
  const opportunity = reserve.opportunity as
    | Record<string, unknown>
    | undefined;
  const strings = (value: unknown) =>
    Array.isArray(value) && value.every(nonEmptyString);
  return (
    typeof reserve.preservesReserve === "boolean" &&
    (reserve.scoreTiming === undefined ||
      (reserve.scoreTiming !== null &&
        typeof reserve.scoreTiming === "object" &&
        "pass" in reserve.scoreTiming &&
        "rez" in reserve.scoreTiming &&
        [reserve.scoreTiming.pass, reserve.scoreTiming.rez].every(
          (turn) => turn === "next" || turn === "second" || turn === "outside",
        ))) &&
    knownNonNegativeInteger(reserve.requiredCreditsAfterRez) &&
    Number.isSafeInteger(reserve.availableCreditsAfterRez) &&
    strings(reserve.scoreProjectIds) &&
    strings(reserve.immediateRezIceIds) &&
    Boolean(
      opportunity &&
      typeof opportunity.preservesReserve === "boolean" &&
      knownNonNegativeInteger(opportunity.requiredCredits) &&
      [
        "no_followup_click_run",
        "current_terminal_access",
        "defer_empty_fort",
        "cheaper_inner_stop",
        "terminal_access_unchanged",
        "current_access_preferred",
        "no_certified_alternative",
        "all_alternatives_funded",
        "funded_alternative_protection",
        "assessment_unknown",
      ].includes(String(opportunity.reason)) &&
      strings(opportunity.unknownServerIds) &&
      Array.isArray(opportunity.claims) &&
      opportunity.claims.every(
        (claim: Record<string, unknown>) =>
          claim &&
          nonEmptyString(claim.serverId) &&
          knownNonNegativeInteger(claim.observedAtStateVersion) &&
          typeof claim.expectedPoints === "number" &&
          Number.isFinite(claim.expectedPoints) &&
          claim.expectedPoints >= 0 &&
          typeof claim.terminal === "boolean" &&
          knownNonNegativeInteger(claim.credits) &&
          strings(claim.iceIds),
      ),
    )
  );
}

export const GENERIC_DEFENSE_SIGNAL_KEYS = new Set([
  "independentIceComparison",
  "kind",
  "defenseId",
  "serverId",
  "phase",
  "sourceDefinitionIds",
  "parentKind",
  "parentProjectId",
  "parentNeedId",
  "sourceCardInstanceId",
  "actionIds",
  "targetIceInstanceId",
  "followupIceInstanceId",
  "urgent",
  "visibleAgendaExposureDefense",
  "centralPressure",
  "installedAccessReceiver",
  "protectedCentralServerId",
  "immediateInstallSupport",
  "handArchiveDrawHorizon",
  "iceInstallCostSupportActionId",
  "rezWindowVerdict",
  "blocksCurrentTerminalSteal",
  "installRoute",
  "centralPair",
  "rezReserveNeed",
  "rezRoute",
  "rezReserveAssessment",
  "restrictedRezFunding",
  "iceRezReserveSourceSupport",
  "value",
  "evidenceCode",
  "choiceResolution",
  "drawAttemptState",
  "archivesRecovery",
]);

function validHandArchiveDrawHorizon(value: unknown): boolean {
  const horizon = defenseRecord(value);
  return (
    !!horizon &&
    hasOnlyKeys(
      horizon,
      new Set([
        "observedAtStateVersion",
        "sourceCardInstanceId",
        "requiredDrawCount",
        "currentDeckCount",
        "recyclingActions",
        "remainingArchiveTargets",
        "preparationClicks",
        "preparationCredits",
      ]),
    ) &&
    knownNonNegativeInteger(horizon.observedAtStateVersion) &&
    nonEmptyString(horizon.sourceCardInstanceId) &&
    knownPositiveInteger(horizon.requiredDrawCount) &&
    knownNonNegativeInteger(horizon.currentDeckCount) &&
    horizon.currentDeckCount < Math.max(2, horizon.requiredDrawCount) &&
    knownPositiveInteger(horizon.recyclingActions) &&
    horizon.recyclingActions ===
      Math.max(1, horizon.requiredDrawCount - horizon.currentDeckCount) &&
    knownNonNegativeInteger(horizon.remainingArchiveTargets) &&
    horizon.remainingArchiveTargets >= horizon.recyclingActions &&
    knownNonNegativeInteger(horizon.preparationClicks) &&
    knownNonNegativeInteger(horizon.preparationCredits)
  );
}

export const SCORE_PROTECTION_INSTALL_SIGNAL_KEYS = new Set([
  "kind",
  "defenseId",
  "serverId",
  "phase",
  "parentProjectId",
  "parentNeedId",
  "delegatedPriorityClass",
  "actionId",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "effect",
  "runnerAccessSuccessProbability",
  "totalInstallAndRezCredits",
  "projection",
  "evidenceCode",
]);

export const SCORE_PROTECTION_STAGING_INSTALL_SIGNAL_KEYS = new Set([
  "kind",
  "defenseId",
  "serverId",
  "phase",
  "parentProjectId",
  "parentNeedId",
  "delegatedPriorityClass",
  "actionId",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "developmentRisk",
  "evidenceCode",
]);

export const SCORE_PROTECTION_DRAW_SIGNAL_KEYS = new Set([
  "kind",
  "defenseId",
  "serverId",
  "phase",
  "parentProjectId",
  "parentNeedId",
  "delegatedPriorityClass",
  "actionId",
  "cleanupReplacementDraw",
  "drawAttemptState",
  "evidenceCode",
]);

export const SCORE_PROTECTION_DRAW_ATTEMPT_KEYS = new Set([
  "turnKey",
  "remainingAttempts",
  "selectedAtStateVersion",
]);

export function validGenericDrawAttemptState(value: unknown): boolean {
  if (value === undefined) return true;
  if (!value || typeof value !== "object") return false;
  const attempt = value as Record<string, unknown>;
  return (
    hasOnlyKeys(attempt, SCORE_PROTECTION_DRAW_ATTEMPT_KEYS) &&
    nonEmptyString(attempt.turnKey) &&
    (attempt.remainingAttempts === 0 || attempt.remainingAttempts === 1) &&
    (attempt.selectedAtStateVersion === undefined ||
      knownNonNegativeInteger(attempt.selectedAtStateVersion))
  );
}

export function hasOnlyKeys(
  value: Readonly<Record<string, unknown>>,
  allowedKeys: ReadonlySet<string>,
): boolean {
  return Object.keys(value).every((key) => allowedKeys.has(key));
}

export function technicalCompare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function exactInstallRouteCreditCost(
  projection: KnownCorpFundedIceInstallRouteProjection,
): number | undefined {
  let total = projection.installCredits;
  if (!knownNonNegativeInteger(total)) return undefined;
  for (const selected of projection.selectedRezCosts) {
    if (!knownNonNegativeInteger(selected.credits)) return undefined;
    total += selected.credits;
    if (!Number.isSafeInteger(total)) return undefined;
  }
  return total;
}

export function defenseSignalActionIds(signal: CorpDefenseSignal): string[] {
  const value = defenseRecord(signal);
  if (!value) return [];
  if (
    (value.kind === "score_protection_terminal_install" ||
      value.kind === "score_protection_install" ||
      value.kind === "score_protection_staging_install" ||
      value.kind === "score_protection_draw") &&
    nonEmptyString(value.actionId)
  ) {
    return [value.actionId];
  }
  return Array.isArray(value.actionIds)
    ? value.actionIds.filter(nonEmptyString)
    : [];
}

export function isValidDefenseSignal(
  signal: CorpDefenseSignal,
): signal is CorpDefenseSignal {
  const value = defenseRecord(signal);
  if (
    !value ||
    !nonEmptyString(value.defenseId) ||
    !nonEmptyString(value.serverId) ||
    !nonEmptyString(value.evidenceCode)
  ) {
    return false;
  }
  if (value.kind === "generic") {
    const installRoute = value.installRoute as
      | Record<string, unknown>
      | undefined;
    const validatesInstallRoute =
      value.phase === "install_ice" ||
      (value.phase === "install_defense_support" && installRoute !== undefined);
    return (
      hasOnlyKeys(value, GENERIC_DEFENSE_SIGNAL_KEYS) &&
      (value.independentIceComparison === undefined ||
        (() => {
          const comparison = defenseRecord(value.independentIceComparison);
          return (
            !!comparison &&
            hasOnlyKeys(
              comparison,
              new Set([
                "actionId",
                "stateVersion",
                "sourceCardInstanceId",
                "targetServerId",
                "installCredits",
                "conditionalRezCredits",
              ]),
            ) &&
            value.phase === "install_defense_support" &&
            value.urgent === false &&
            comparison.targetServerId === value.serverId &&
            Array.isArray(value.actionIds) &&
            value.actionIds.length === 1 &&
            value.actionIds[0] === comparison.actionId &&
            nonEmptyString(comparison.sourceCardInstanceId) &&
            knownNonNegativeInteger(comparison.stateVersion) &&
            knownNonNegativeInteger(comparison.installCredits) &&
            knownNonNegativeInteger(comparison.conditionalRezCredits)
          );
        })()) &&
      (value.centralPair === undefined ||
        (() => {
          const pair = value.centralPair as Record<string, unknown> | null;
          return (
            !!pair &&
            typeof pair === "object" &&
            hasOnlyKeys(
              pair,
              new Set([
                "fort",
                "ice",
                "credits",
                "target",
                "gap",
                "stateVersion",
              ]),
            ) &&
            value.phase === "install_ice" &&
            value.centralPressure === "material" &&
            value.urgent === false &&
            installRoute?.disposition === "productive" &&
            ((pair.fort === "hq" && value.serverId === "rd") ||
              (pair.fort === "rd" && value.serverId === "hq")) &&
            nonEmptyString(pair.ice) &&
            knownNonNegativeInteger(pair.credits) &&
            knownNonNegativeInteger(pair.target) &&
            knownNonNegativeInteger(pair.gap) &&
            knownNonNegativeInteger(pair.stateVersion)
          );
        })()) &&
      (value.handArchiveDrawHorizon === undefined ||
        (value.phase === "install_defense_support" &&
          value.urgent === false &&
          validHandArchiveDrawHorizon(value.handArchiveDrawHorizon) &&
          Array.isArray(value.actionIds) &&
          value.actionIds.length === 1 &&
          Array.isArray(value.sourceDefinitionIds) &&
          value.sourceDefinitionIds.length === 1)) &&
      (value.iceRezReserveSourceSupport === undefined ||
        (() => {
          const support = defenseRecord(value.iceRezReserveSourceSupport);
          return (
            !!support &&
            hasOnlyKeys(
              support,
              new Set([
                "context",
                "sourceStateVersion",
                "needId",
                "targetIceInstanceId",
              ]),
            ) &&
            (support.context === "rez"
              ? value.phase === "rez_response"
              : support.context === "install_then_rez" &&
                value.phase === "install_defense_support") &&
            knownNonNegativeInteger(support.sourceStateVersion) &&
            nonEmptyString(support.needId) &&
            nonEmptyString(support.targetIceInstanceId) &&
            support.targetIceInstanceId === value.followupIceInstanceId &&
            nonEmptyString(value.sourceCardInstanceId) &&
            Array.isArray(value.actionIds) &&
            value.actionIds.length === 1 &&
            Array.isArray(value.sourceDefinitionIds) &&
            value.sourceDefinitionIds.length === 1
          );
        })()) &&
      genericDefensePhase(value.phase) &&
      (value.installedAccessReceiver === undefined ||
        (isRemoteServerId(value.serverId) &&
          ((value.phase === "install_defense_support" &&
            (value.installedAccessReceiver === "agenda" ||
              value.installedAccessReceiver === "funded_trap")) ||
            (value.phase === "prepare_access_protection" &&
              value.installedAccessReceiver === "agenda")) &&
          Array.isArray(value.actionIds) &&
          value.actionIds.length === 1 &&
          Array.isArray(value.sourceDefinitionIds) &&
          value.sourceDefinitionIds.length === 1)) &&
      (value.protectedCentralServerId === undefined ||
        ((value.protectedCentralServerId === "hq" ||
          value.protectedCentralServerId === "rd") &&
          value.phase === "install_defense_support" &&
          value.centralPressure !== undefined &&
          (value.serverId === "new_remote" ||
            isRemoteServerId(value.serverId)) &&
          Array.isArray(value.actionIds) &&
          value.actionIds.length === 1 &&
          Array.isArray(value.sourceDefinitionIds) &&
          value.sourceDefinitionIds.length === 1)) &&
      (value.visibleAgendaExposureDefense === undefined ||
        (value.visibleAgendaExposureDefense === true &&
          value.serverId === "archives" &&
          validatesInstallRoute &&
          installRoute?.disposition === "productive" &&
          value.urgent === true)) &&
      (value.phase === "recover_exposed_agenda"
        ? validArchivesRecoveryBinding(value.archivesRecovery)
        : value.archivesRecovery === undefined) &&
      (value.iceInstallCostSupportActionId === undefined ||
        (value.phase === "rez_response" &&
          value.immediateInstallSupport === true &&
          nonEmptyString(value.iceInstallCostSupportActionId) &&
          nonEmptyString(value.followupIceInstanceId))) &&
      (value.restrictedRezFunding === undefined ||
        (value.phase === "rez_response" &&
          value.rezWindowVerdict === "productive" &&
          signal.kind === "generic" &&
          signal.restrictedRezFunding !== undefined &&
          knownNonNegativeInteger(signal.restrictedRezFunding.gap) &&
          signal.restrictedRezFunding.gap > 0 &&
          Array.isArray(signal.restrictedRezFunding.quotes) &&
          signal.restrictedRezFunding.quotes.length > 0 &&
          signal.restrictedRezFunding.quotes.every(
            (quote) =>
              quote.consumer?.actionType === "rez_ice" &&
              quote.consumer.currentRunAccessBlock !== undefined &&
              quote.consumer.availableBeforePayout === false &&
              quote.consumer.sourceCardInstanceId ===
                signal.targetIceInstanceId &&
              quote.consumer.serverId === signal.serverId,
          ) &&
          signal.actionIds?.length === 0)) &&
      Array.isArray(value.sourceDefinitionIds) &&
      value.sourceDefinitionIds.every(isCardDefinitionId) &&
      (value.actionIds === undefined ||
        (Array.isArray(value.actionIds) &&
          value.actionIds.every(nonEmptyString))) &&
      typeof value.urgent === "boolean" &&
      (value.centralPressure === undefined ||
        value.centralPressure === "material" ||
        value.centralPressure === "acute" ||
        value.centralPressure === "terminal") &&
      typeof value.value === "number" &&
      Number.isFinite(value.value) &&
      (validatesInstallRoute
        ? installRoute !== undefined &&
          hasOnlyKeys(
            installRoute,
            new Set([
              "disposition",
              "progressKind",
              "rezFundingGap",
              "projection",
            ]),
          ) &&
          (installRoute.disposition === "productive" ||
            installRoute.disposition === "funding_only") &&
          (installRoute.progressKind === undefined ||
            installRoute.progressKind === "engine_certified_access" ||
            installRoute.progressKind === "funded_structured_central_defense" ||
            installRoute.progressKind === "scoreline_central_tax_allocation" ||
            installRoute.progressKind === "staged_central_defense" ||
            installRoute.progressKind === "score_material_capacity_release" ||
            installRoute.progressKind ===
              "agenda_capacity_defense_conversion" ||
            installRoute.progressKind === "funding_required") &&
          (installRoute.rezFundingGap === undefined ||
            knownNonNegativeInteger(installRoute.rezFundingGap)) &&
          validKnownInstallProjection(installRoute.projection)
        : installRoute === undefined) &&
      (value.phase === "fund_rez_reserve"
        ? validCorpRezReserveNeed(value.rezReserveNeed) &&
          nonEmptyString(value.targetIceInstanceId) &&
          value.centralPressure === "terminal" &&
          value.urgent === true
        : value.rezReserveNeed === undefined) &&
      validDefenseChoiceResolution(value) &&
      (value.phase !== "resolve_post_pass_ice_lifecycle" ||
        (value.sourceDefinitionIds.length === 1 &&
          Array.isArray(value.actionIds) &&
          value.actionIds.length > 0 &&
          nonEmptyString(value.targetIceInstanceId))) &&
      (value.blocksCurrentTerminalSteal === undefined ||
        (value.blocksCurrentTerminalSteal === true &&
          value.phase === "rez_response" &&
          value.serverId === "hq" &&
          value.urgent === true &&
          value.rezWindowVerdict === "productive" &&
          value.actionIds?.length === 1 &&
          value.rezRoute === undefined)) &&
      (value.rezRoute === undefined ||
        (value.phase === "rez_response" &&
          validExactIceRezRoute(value.rezRoute))) &&
      (value.rezReserveAssessment === undefined ||
        (value.phase === "rez_response" &&
          validRezReserveAssessment(value.rezReserveAssessment))) &&
      (value.parentKind === undefined
        ? value.parentProjectId === undefined &&
          value.parentNeedId === undefined &&
          (value.phase === "resolve_strength_counter_transfer" ||
          value.phase === "prepare_access_protection" ||
          value.phase === "repair_ice_counters" ||
          value.phase === "purchase_paid_fort_ice_strength" ||
          value.phase === "prepare_maintenance" ||
          value.phase === "repair_ice_maintenance" ||
          value.iceRezReserveSourceSupport !== undefined
            ? nonEmptyString(value.sourceCardInstanceId) &&
              Array.isArray(value.actionIds) &&
              value.actionIds.length === 1 &&
              value.sourceDefinitionIds.length === 1
            : value.sourceCardInstanceId === undefined)
        : value.parentKind === "remote" &&
          value.phase === "install_defense_support" &&
          nonEmptyString(value.parentProjectId) &&
          nonEmptyString(value.parentNeedId) &&
          nonEmptyString(value.sourceCardInstanceId)) &&
      validGenericDrawAttemptState(value.drawAttemptState)
    );
  }
  if (value.kind === "score_protection_install") {
    return (
      hasOnlyKeys(value, SCORE_PROTECTION_INSTALL_SIGNAL_KEYS) &&
      value.phase === "install_ice" &&
      nonEmptyString(value.parentProjectId) &&
      nonEmptyString(value.parentNeedId) &&
      scorePriorityClass(value.delegatedPriorityClass) &&
      nonEmptyString(value.actionId) &&
      nonEmptyString(value.sourceCardInstanceId) &&
      isCardDefinitionId(value.sourceDefinitionId) &&
      (value.effect === "progress" || value.effect === "satisfied") &&
      validExactProbability(value.runnerAccessSuccessProbability) &&
      knownNonNegativeInteger(value.totalInstallAndRezCredits) &&
      validKnownInstallProjection(value.projection) &&
      knownExactInstallRouteCreditCost(value.projection) ===
        value.totalInstallAndRezCredits &&
      (value.projection as KnownCorpFundedIceInstallRouteProjection)
        .actionId === value.actionId &&
      (value.projection as KnownCorpFundedIceInstallRouteProjection)
        .sourceCardInstanceId === value.sourceCardInstanceId &&
      (value.projection as KnownCorpFundedIceInstallRouteProjection)
        .sourceDefinitionId === value.sourceDefinitionId &&
      (value.projection as KnownCorpFundedIceInstallRouteProjection)
        .targetServerId === value.serverId &&
      (value.projection as KnownCorpFundedIceInstallRouteProjection).effect ===
        value.effect &&
      exactProbabilityValuesEqual(
        value.runnerAccessSuccessProbability,
        (value.projection as KnownCorpFundedIceInstallRouteProjection).after
          .protection.runnerAccessSuccessProbability,
      )
    );
  }
  if (
    value.kind === "score_protection_staging_install" ||
    value.kind === "score_protection_terminal_install"
  ) {
    return (
      hasOnlyKeys(value, SCORE_PROTECTION_STAGING_INSTALL_SIGNAL_KEYS) &&
      (value.developmentRisk === undefined ||
        (value.kind === "score_protection_staging_install" &&
          value.developmentRisk === "unmodeled_access_path")) &&
      (value.phase === "install_ice" ||
        (value.kind === "score_protection_terminal_install" &&
          value.phase === "install_defense_support")) &&
      nonEmptyString(value.serverId) &&
      nonEmptyString(value.parentProjectId) &&
      nonEmptyString(value.parentNeedId) &&
      scorePriorityClass(value.delegatedPriorityClass) &&
      nonEmptyString(value.actionId) &&
      nonEmptyString(value.sourceCardInstanceId) &&
      isCardDefinitionId(value.sourceDefinitionId)
    );
  }
  if (value.kind === "score_protection_draw") {
    const attempt = value.drawAttemptState as
      | Record<string, unknown>
      | undefined;
    return (
      hasOnlyKeys(value, SCORE_PROTECTION_DRAW_SIGNAL_KEYS) &&
      value.phase === "draw_for_ice" &&
      nonEmptyString(value.parentProjectId) &&
      nonEmptyString(value.parentNeedId) &&
      scorePriorityClass(value.delegatedPriorityClass) &&
      nonEmptyString(value.actionId) &&
      (value.cleanupReplacementDraw === undefined ||
        typeof value.cleanupReplacementDraw === "boolean") &&
      attempt !== undefined &&
      hasOnlyKeys(attempt, SCORE_PROTECTION_DRAW_ATTEMPT_KEYS) &&
      nonEmptyString(attempt.turnKey) &&
      attempt.remainingAttempts === 1 &&
      (attempt.selectedAtStateVersion === undefined ||
        knownNonNegativeInteger(attempt.selectedAtStateVersion))
    );
  }
  return false;
}

function validDefenseChoiceResolution(
  signal: Record<string, unknown>,
): boolean {
  const resolution = signal.choiceResolution;
  switch (signal.phase) {
    case "resolve_scored_ice_install": {
      const r = defenseRecord(resolution),
        s = defenseRecord(r?.selection);
      return (
        !!r &&
        !!s &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "sourceCardId",
            "selection",
          ]),
        ) &&
        r.kind === "scored_ice_install" &&
        [r.choiceId, r.choiceSource, r.sourceCardId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1 &&
        ((s.kind === "decline" && hasOnlyKeys(s, new Set(["kind"]))) ||
          (s.kind === "install" &&
            hasOnlyKeys(
              s,
              new Set([
                "kind",
                "optionId",
                "cardId",
                "definitionId",
                "serverId",
                "credits",
              ]),
            ) &&
            [s.optionId, s.cardId, s.serverId].every(nonEmptyString) &&
            isCardDefinitionId(s.definitionId) &&
            knownNonNegativeInteger(s.credits)))
      );
    }
    case "resolve_runner_bad_publicity": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        r.kind === "runner_bad_publicity" &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "sourceStateVersion",
            "selectedOptionId",
          ]),
        ) &&
        [r.choiceId, r.selectedOptionId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_ice_protection_or_recovery": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        r.kind === "ice_protection_or_recovery" &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "sourceStateVersion",
            "selectedOptionId",
          ]),
        ) &&
        [r.choiceId, r.selectedOptionId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_marker_order": {
      const r = defenseRecord(resolution);
      return !!r && r.kind === "marker_order" &&
        hasOnlyKeys(r, new Set(["kind", "choiceId", "sourceStateVersion", "runId", "offer", "selectedOptionId"])) &&
        [r.choiceId, r.offer, r.selectedOptionId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) && isRunId(r.runId) &&
        Array.isArray(signal.actionIds) && signal.actionIds.length === 1;
    }
    case "resolve_aardvark_interception": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        r.kind === "aardvark_interception" &&
        hasOnlyKeys(r, new Set([
          "kind", "choiceId", "sourceStateVersion", "runId", "sourceId",
          "breakerId", "iceId", "rezCredits", "selectedOptionId",
        ])) &&
        [r.choiceId, r.sourceId, r.breakerId, r.iceId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        knownNonNegativeInteger(r.rezCredits) &&
        isRunId(r.runId) &&
        (r.selectedOptionId === "rez_trash_worm" || r.selectedOptionId === "decline") &&
        Array.isArray(signal.actionIds) && signal.actionIds.length === 1
      );
    }
    case "resolve_paid_break_countertrace": {
      const r = defenseRecord(resolution);
      if (
        !r ||
        r.kind !== "paid_break_countertrace" ||
        !hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "sourceStateVersion",
            "runId",
            "iceId",
            "selectedOptionId",
            "played",
          ]),
        ) ||
        ![r.choiceId, r.iceId, r.selectedOptionId].every(nonEmptyString) ||
        !knownNonNegativeInteger(r.sourceStateVersion) ||
        !isRunId(r.runId) ||
        !Array.isArray(signal.actionIds) ||
        signal.actionIds.length !== 1
      )
        return false;
      if (r.played === undefined) return r.selectedOptionId === "decline";
      const paid = defenseRecord(r.played);
      return (
        !!paid &&
        r.selectedOptionId !== "decline" &&
        hasOnlyKeys(
          paid,
          new Set([
            "sourceDefinitionId",
            "bidCredits",
            "traceLimit",
            "traceProfile",
          ]),
        ) &&
        isCardDefinitionId(paid.sourceDefinitionId) &&
        knownNonNegativeInteger(paid.bidCredits) &&
        knownNonNegativeInteger(paid.traceLimit) &&
        ["modern_open", "classic_blind", "classic_blind_corp_ties"].includes(
          String(paid.traceProfile),
        )
      );
    }
    case "resolve_subroutine_mode": {
      const r = defenseRecord(resolution);
      return (
        r !== undefined &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "runId",
            "sourceIceInstanceId",
            "sourceDefinitionId",
            "subroutineIndex",
            "selectedOptionId",
            "traceBidCredits",
            "traceRulesProfile",
          ]),
        ) &&
        ((r.kind === "subroutine_mode" &&
          r.choiceSource === "printed_subroutine.mode") ||
          (r.kind === "corp_paid_run_subroutine" &&
            r.choiceSource === "printed_subroutine.corp_paid_run" &&
            (r.selectedOptionId === "pay" ||
              r.selectedOptionId === "decline") &&
            r.traceBidCredits === undefined)) &&
        [r.choiceId, r.sourceIceInstanceId, r.selectedOptionId].every(
          nonEmptyString,
        ) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        knownNonNegativeInteger(r.subroutineIndex) &&
        isRunId(r.runId) &&
        isCardDefinitionId(r.sourceDefinitionId) &&
        (r.traceBidCredits === undefined
          ? r.traceRulesProfile === undefined
          : knownNonNegativeInteger(r.traceBidCredits) &&
            [
              "modern_open",
              "classic_blind",
              "classic_blind_corp_ties",
            ].includes(String(r.traceRulesProfile))) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_corp_maintenance": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "sourceCardId",
            "sourceStateVersion",
            "selectedOptionId",
          ]),
        ) &&
        r.kind === "corp_maintenance" &&
        [r.choiceId, r.sourceCardId, r.selectedOptionId].every(
          nonEmptyString,
        ) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_ice_reserve": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "sourceCardId",
            "runId",
            "selectedOptionIds",
            "paidCredits",
          ]),
        ) &&
        r.kind === "ice_reserve" &&
        [r.choiceId, r.choiceSource, r.sourceCardId].every(nonEmptyString) &&
        Array.isArray(r.selectedOptionIds) &&
        r.selectedOptionIds.every(nonEmptyString) &&
        new Set(r.selectedOptionIds).size === r.selectedOptionIds.length &&
        (r.choiceSource === "corp.ice_reserve_score"
          ? r.runId === null
          : r.selectedOptionIds.length === 1 &&
            (r.choiceSource === "corp_start.ice_reserve"
              ? r.runId === null
              : isRunId(r.runId))) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        knownNonNegativeInteger(r.paidCredits) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_maintenance_pair_strain_repair": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(r, new Set(["kind", "choiceId", "choiceSource", "sourceStateVersion", "sourceCardId", "selectedOptionId"])) &&
        r.kind === "maintenance_pair_strain_repair" &&
        r.choiceSource === "corp.maintenance_pair_strain_repair" &&
        [r.choiceId, r.sourceCardId, r.selectedOptionId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_start_subtype_strain_repair": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(r, new Set(["kind", "choiceId", "choiceSource", "sourceStateVersion", "sourceCardId", "selectedOptionId"])) &&
        r.kind === "start_subtype_strain_repair" &&
        r.choiceSource === "corp_start.subtype_strain_repair" &&
        [r.choiceId, r.sourceCardId, r.selectedOptionId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_successful_run_grip_shuffle": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(r, new Set(["kind", "choiceId", "choiceSource", "sourceStateVersion", "sourceCardId", "runId", "selectedOptionId"])) &&
        r.kind === "successful_run_grip_shuffle" &&
        nonEmptyString(r.choiceId) &&
        nonEmptyString(r.sourceCardId) &&
        ["decline", "shuffle_grip"].includes(String(r.selectedOptionId)) &&
        isRunId(r.runId) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        typeof r.choiceSource === "string" &&
        isBoundChoiceSource(
          r.choiceSource,
          "classic.indiscriminate_response_team",
          {
            sourceCardId: r.sourceCardId,
            runId: r.runId,
            stateVersion: r.sourceStateVersion,
          },
        ) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_global_ice_strain": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(r, new Set(["kind", "choiceId", "choiceSource", "sourceStateVersion", "sourceCardId", "runId", "selectedOptionId"])) &&
        r.kind === "global_ice_strain" &&
        r.choiceSource === "successful_run.corp_ice_strain" &&
        [r.choiceId, r.sourceCardId, r.selectedOptionId].every(nonEmptyString) &&
        isRunId(r.runId) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_root_to_hq": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "paidCredits",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "sourceCardId",
            "runId",
            "selectedOptionIds",
          ]),
        ) &&
        r.kind === "root_to_hq" &&
        knownNonNegativeInteger(r.paidCredits) &&
        r.choiceSource === "successful_run.corp_root_to_hq" &&
        [r.choiceId, r.sourceCardId].every(nonEmptyString) &&
        isRunId(r.runId) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(r.selectedOptionIds) &&
        r.selectedOptionIds.length <= 1 &&
        r.selectedOptionIds.every(nonEmptyString) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_encounter_augmentation": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "sourceCardId",
            "runId",
            "selectedOptionId",
          ]),
        ) &&
        r.kind === "encounter_augmentation" &&
        (r.choiceSource === "ice_encounter.optional_counter_subroutine" ||
          r.choiceSource === "ice_encounter.optional_strength_counter" ||
          r.choiceSource === "ice_encounter.copy_rezzed_strength") &&
        [r.choiceId, r.sourceCardId].every(nonEmptyString) &&
        isRunId(r.runId) &&
        (r.selectedOptionId === "decline" ||
          (r.choiceSource === "ice_encounter.copy_rezzed_strength"
            ? typeof r.selectedOptionId === "string" &&
              r.selectedOptionId.startsWith("copy_ice_")
            : r.selectedOptionId === "use")) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_trace_boost": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "sourceCardId",
            "traceId",
            "selectedOptionId",
          ]),
        ) &&
        r.kind === "trace_boost" &&
        isTraceId(r.traceId) &&
        typeof r.choiceSource === "string" &&
        isBoundChoiceSource(r.choiceSource, "trace_start_boost", {
          traceId: r.traceId,
        }) &&
        [r.choiceId, r.sourceCardId].every(nonEmptyString) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        (r.selectedOptionId === "boost" || r.selectedOptionId === "pass") &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_rez_subtype": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "sourceCardId",
            "selectedOptionId",
          ]),
        ) &&
        r.kind === "rez_subtype" &&
        r.choiceSource === "corp.rez_ice_subtype" &&
        [r.choiceId, r.sourceCardId, r.selectedOptionId].every(
          nonEmptyString,
        ) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_ice_rez_payment": {
      const value = defenseRecord(resolution);
      return (
        !!value &&
        hasOnlyKeys(
          value,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "targetIceInstanceId",
            "payment",
          ]),
        ) &&
        value.kind === "ice_rez_payment" &&
        nonEmptyString(value.choiceId) &&
        value.choiceSource === "corp.ice_rez_payment" &&
        knownNonNegativeInteger(value.sourceStateVersion) &&
        nonEmptyString(value.targetIceInstanceId) &&
        validDefenseIceRezPayment(value.payment) &&
        value.payment.quote.stateVersion === value.sourceStateVersion &&
        value.payment.quote.targetCardInstanceId ===
          value.targetIceInstanceId &&
        value.payment.quote.serverId === signal.serverId
      );
    }
    case "resolve_critical_path": {
      const row = defenseRecord(resolution);
      return Boolean(row && hasOnlyKeys(row, new Set(["kind", "choiceId", "choiceSource", "sourceStateVersion", "sourceCardInstanceId", "sourceDefinitionId", "selectedOptionId"])) &&
        row.kind === "corp_paid_rd_maintenance" && row.choiceSource === "corp.paid_rd_maintenance_search" &&
        nonEmptyString(row.choiceId) && knownNonNegativeInteger(row.sourceStateVersion) &&
        nonEmptyString(row.sourceCardInstanceId) && knownNonNegativeInteger(row.sourceDefinitionId) &&
        nonEmptyString(row.selectedOptionId) && Array.isArray(signal.actionIds) && signal.actionIds.length === 1);
    }
    case "resolve_multicompile": {
      const row = defenseRecord(resolution);
      return Boolean(row && hasOnlyKeys(row, new Set(["kind", "choiceId", "choiceSource", "sourceStateVersion", "sourceCardInstanceId", "sourceDefinitionId", "selectedOptionId"])) &&
        row.kind === "corp_paid_multicompile" && row.choiceSource === "corp.paid_same_title_multicompile" &&
        nonEmptyString(row.choiceId) && knownNonNegativeInteger(row.sourceStateVersion) &&
        nonEmptyString(row.sourceCardInstanceId) && knownNonNegativeInteger(row.sourceDefinitionId) &&
        nonEmptyString(row.selectedOptionId) && Array.isArray(signal.actionIds) && signal.actionIds.length === 1);
    }
    case "resolve_sysop_root_support": {
      const r = defenseRecord(resolution);
      return Boolean(r && hasOnlyKeys(r, new Set([
        "kind", "choiceId", "choiceSource", "sourceStateVersion",
        "sourceCardInstanceId", "sourceDefinitionId", "selectedOptionId",
      ])) && r.kind === "corp_sysop_root_support" &&
        (r.choiceSource === "corp.root_support_install" || r.choiceSource === "corp.root_support_rez") &&
        nonEmptyString(r.choiceId) && knownNonNegativeInteger(r.sourceStateVersion) &&
        nonEmptyString(r.sourceCardInstanceId) && knownNonNegativeInteger(r.sourceDefinitionId) &&
        nonEmptyString(r.selectedOptionId) &&
        (r.selectedOptionId === "decline" ||
          (r.choiceSource === "corp.root_support_rez" ? r.selectedOptionId === "rez" : r.selectedOptionId.startsWith("install:"))) &&
        Array.isArray(signal.actionIds) && signal.actionIds.length === 1
      );
    }
    case "resolve_archives_root_rez": {
      const value = defenseRecord(resolution);
      return (
        value !== undefined &&
        hasOnlyKeys(
          value,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "selectedOptionId",
            "targetCardInstanceId",
          ]),
        ) &&
        value.kind === "archives_root_rez" &&
        nonEmptyString(value.choiceId) &&
        value.choiceSource === "corp.archives_root_install_rez" &&
        knownNonNegativeInteger(value.sourceStateVersion) &&
        (value.selectedOptionId === "rez" ||
          value.selectedOptionId === "decline") &&
        nonEmptyString(value.targetCardInstanceId) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_temporary_named_ice_rez": {
      const r = defenseRecord(resolution);
      return Boolean(
        r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "targetIceInstanceId",
            "selectedOptionId",
          ]),
        ) &&
        r.kind === "temporary_named_ice_rez" &&
        r.choiceSource === "runner_end.rez_temporarily_derezzed_ice" &&
        nonEmptyString(r.choiceId) &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        nonEmptyString(r.targetIceInstanceId) &&
        r.targetIceInstanceId === signal.targetIceInstanceId &&
        nonEmptyString(r.selectedOptionId) &&
        (r.selectedOptionId === "decline" ||
          r.selectedOptionId.startsWith("rez:")) &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1,
      );
    }
    case "resolve_rez_or_trash":
      return validCorpRezOrTrashChoiceResolution(resolution, signal);
    case "resolve_hardware_trash":
      return validTraceHardwareTrashResolution(resolution);
    case "resolve_breaker_counter": {
      const r = defenseRecord(resolution);
      return (
        !!r &&
        hasOnlyKeys(
          r,
          new Set([
            "kind",
            "choiceId",
            "choiceSource",
            "sourceStateVersion",
            "selectedOptionId",
            "targetCardInstanceId",
          ]),
        ) &&
        r.kind === "breaker_counter" &&
        knownNonNegativeInteger(r.sourceStateVersion) &&
        [
          r.choiceId,
          r.choiceSource,
          r.selectedOptionId,
          r.targetCardInstanceId,
        ].every(nonEmptyString) &&
        r.selectedOptionId === `card_${r.targetCardInstanceId}` &&
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1
      );
    }
    case "resolve_program_trash":
      return (
        Array.isArray(signal.actionIds) &&
        signal.actionIds.length === 1 &&
        validProgramTrashResolution(resolution)
      );
    case "resolve_install_targets":
      return validAgendaPurgeDefenseChoiceResolution(resolution, signal);
    case "resolve_run_redirect": {
      const resolution = defenseRecord(signal.choiceResolution);
      if (resolution?.kind === "start_run_ice_strength") {
        const target = defenseRecord(resolution.target);
        return (
          hasOnlyKeys(
            resolution,
            new Set([
              "kind",
              "choiceId",
              "sourceStateVersion",
              "runId",
              "originalServerId",
              "selectedOptionId",
              "target",
            ]),
          ) &&
          nonEmptyString(resolution.choiceId) &&
          knownNonNegativeInteger(resolution.sourceStateVersion) &&
          isRunId(resolution.runId) &&
          nonEmptyString(resolution.originalServerId) &&
          Array.isArray(signal.actionIds) &&
          signal.actionIds.length === 1 &&
          nonEmptyString(signal.actionIds[0]) &&
          target !== undefined &&
          hasOnlyKeys(
            target,
            new Set([
              "sourceCardInstanceId",
              "sourceDefinitionId",
              "sourceIcePosition",
              "targetServerId",
              "targetCardIds",
              "targetIceCount",
              "strengthBonus",
            ]),
          ) &&
          nonEmptyString(target.sourceCardInstanceId) &&
          isCardDefinitionId(target.sourceDefinitionId) &&
          knownNonNegativeInteger(target.sourceIcePosition) &&
          target.targetServerId === resolution.originalServerId &&
          signal.serverId === target.targetServerId &&
          nonEmptyString(target.targetCardIds) &&
          knownNonNegativeInteger(target.targetIceCount) &&
          target.targetIceCount > 0 &&
          target.targetCardIds.split(",").length === target.targetIceCount &&
          knownNonNegativeInteger(target.strengthBonus) &&
          target.strengthBonus > 0 &&
          nonEmptyString(resolution.selectedOptionId) &&
          resolution.selectedOptionId.startsWith(
            `ice_strength_${target.sourceCardInstanceId}_`,
          )
        );
      }
      if (resolution?.kind === "start_run_ice_move") {
        const target = defenseRecord(resolution.target);
        return (
          hasOnlyKeys(
            resolution,
            new Set([
              "kind",
              "choiceId",
              "sourceStateVersion",
              "runId",
              "originalServerId",
              "selectedOptionId",
              "target",
            ]),
          ) &&
          nonEmptyString(resolution.choiceId) &&
          knownNonNegativeInteger(resolution.sourceStateVersion) &&
          isRunId(resolution.runId) &&
          nonEmptyString(resolution.originalServerId) &&
          Array.isArray(signal.actionIds) &&
          signal.actionIds.length === 1 &&
          nonEmptyString(signal.actionIds[0]) &&
          target !== undefined &&
          hasOnlyKeys(
            target,
            new Set([
              "sourceCardInstanceId",
              "sourceDefinitionId",
              "iceInstanceId",
              "iceDefinitionId",
              "sourceServerId",
              "sourceIcePosition",
              "targetServerId",
              "targetIcePosition",
              "creditCost",
              "exchangedIceInstanceId",
              "exchangedIceDefinitionId",
              "sourceRootPosition",
            ]),
          ) &&
          nonEmptyString(target.sourceCardInstanceId) &&
          isCardDefinitionId(target.sourceDefinitionId) &&
          nonEmptyString(target.iceInstanceId) &&
          isCardDefinitionId(target.iceDefinitionId) &&
          nonEmptyString(target.sourceServerId) &&
          target.sourceServerId !== target.targetServerId &&
          target.targetServerId === resolution.originalServerId &&
          signal.serverId === target.targetServerId &&
          knownNonNegativeInteger(target.sourceIcePosition) &&
          knownNonNegativeInteger(target.targetIcePosition) &&
          knownNonNegativeInteger(target.creditCost) &&
          nonEmptyString(resolution.selectedOptionId) &&
          resolution.selectedOptionId.startsWith(
            `ice_move_${target.sourceCardInstanceId}_`,
          ) &&
          (target.exchangedIceInstanceId === undefined
            ? target.exchangedIceDefinitionId === undefined &&
              target.sourceRootPosition === undefined &&
              resolution.selectedOptionId.endsWith(`_${target.iceInstanceId}`)
            : nonEmptyString(target.exchangedIceInstanceId) &&
              target.exchangedIceInstanceId !== target.iceInstanceId &&
              isCardDefinitionId(target.exchangedIceDefinitionId) &&
              knownNonNegativeInteger(target.sourceRootPosition) &&
              resolution.selectedOptionId.endsWith(
                `_${target.iceInstanceId}_${target.exchangedIceInstanceId}`,
              ))
        );
      }
      if (resolution?.kind === "start_run_redirect") {
        const target = defenseRecord(resolution.target);
        return (
          hasOnlyKeys(
            resolution,
            new Set([
              "kind",
              "choiceId",
              "sourceStateVersion",
              "runId",
              "originalServerId",
              "selectedOptionId",
              "target",
            ]),
          ) &&
          nonEmptyString(resolution.choiceId) &&
          knownNonNegativeInteger(resolution.sourceStateVersion) &&
          isRunId(resolution.runId) &&
          nonEmptyString(resolution.originalServerId) &&
          Array.isArray(signal.actionIds) &&
          signal.actionIds.length === 1 &&
          nonEmptyString(signal.actionIds[0]) &&
          (resolution.target === undefined
            ? resolution.selectedOptionId === "pass" &&
              signal.serverId === resolution.originalServerId
            : target !== undefined &&
              hasOnlyKeys(
                target,
                new Set([
                  "sourceCardInstanceId",
                  "sourceDefinitionId",
                  "serverId",
                  "creditCost",
                ]),
              ) &&
              nonEmptyString(target.sourceCardInstanceId) &&
              isCardDefinitionId(target.sourceDefinitionId) &&
              nonEmptyString(target.serverId) &&
              target.serverId !== resolution.originalServerId &&
              target.serverId === signal.serverId &&
              knownNonNegativeInteger(target.creditCost) &&
              resolution.selectedOptionId ===
                `redirect_${target.sourceCardInstanceId}`)
        );
      }
      return validClassicDeflectorDefenseChoiceResolution(resolution, signal);
    }
    default:
      return resolution === undefined;
  }
}

function defenseRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function validTraceHardwareTrashResolution(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  return (
    hasOnlyKeys(
      r,
      new Set([
        "kind",
        "choiceId",
        "choiceSource",
        "sourceStateVersion",
        "traceId",
        "runId",
        "sourceIceInstanceId",
        "sourceDefinitionId",
        "subroutineIndex",
        "selectedOptionId",
        "targetCardInstanceId",
      ]),
    ) &&
    r.kind === "trace_hardware_trash" &&
    knownNonNegativeInteger(r.sourceStateVersion) &&
    knownNonNegativeInteger(r.subroutineIndex) &&
    isRunId(r.runId) &&
    isTraceId(r.traceId) &&
    isCardDefinitionId(r.sourceDefinitionId) &&
    [
      r.choiceId,
      r.sourceIceInstanceId,
      r.selectedOptionId,
      r.targetCardInstanceId,
    ].every(nonEmptyString) &&
    typeof r.choiceSource === "string" &&
    isBoundChoiceSource(r.choiceSource, "trace_success.hardware_wrecker", {
      traceId: r.traceId,
    }) &&
    r.choiceId ===
      `trace_hardware_wrecker_${r.traceId}_${r.sourceStateVersion}` &&
    r.selectedOptionId === `hardware_${r.targetCardInstanceId}`
  );
}

function validProgramTrashResolution(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  const origin = r.origin as Record<string, unknown> | undefined;
  return (
    r.kind === "program_trash" &&
    !!origin &&
    ((origin.kind === "encounter" && isRunId(origin.runId)) ||
      (origin.kind === "trace_success" && isTraceId(origin.traceId))) &&
    knownNonNegativeInteger(r.sourceStateVersion) &&
    [
      r.choiceId,
      r.choiceSource,
      r.sourceIceInstanceId,
      r.selectedOptionId,
      r.targetCardInstanceId,
    ].every(nonEmptyString) &&
    r.selectedOptionId === `card_${r.targetCardInstanceId}`
  );
}
