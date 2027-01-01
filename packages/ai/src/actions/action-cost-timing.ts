import { validateRunnerInstalledCardCostQuote } from "./runner-installed-card-cost-quote";
import { validateRunnerRunActionQuote } from "./runner-run-action-quote";
import { corpInstalledCardCostQuote } from "@netgrid/shared";
import { exactCostDimension } from "../runtime/action-cost";
import { runnerDelayedActionDamage } from "./runner-delayed-action-damage";
import { operationIceRezCreditCost } from "./operation-ice-rez-cost";
import {
  corpIceRezHostedCreditCost,
  validateCorpIceRezPaymentQuote,
} from "./corp-ice-rez-payment-facts";
import { runnerMaintenancePayment, type LegalAction } from "@netgrid/shared";
import type {
  ActionCostProfile,
  ActionGateResult,
  ActionProjectionIssue,
  ActionSemanticCandidate,
  ActionTimingProfile,
} from "../action-semantic-candidate-types";

export function applyCostAndTimingProfiles(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const costProfile = costProfileForAction(action);
  const timingProfile = timingProfileForAction(action);
  const projectionIssues = reconcileCostTimingIssues(
    candidate.projectionIssues,
    costProfile,
    timingProfile,
  );

  return {
    ...candidate,
    costProfile,
    timingProfile,
    projectionIssues,
    hardGates: updateCostTimingGates(
      candidate.hardGates,
      costProfile,
      timingProfile,
    ),
    evidence: [...candidate.evidence, "AI040 cost/timing profile normalized"],
  };
}

export function costProfileForAction(action: LegalAction): ActionCostProfile {
  const runActionQuote = validateRunnerRunActionQuote(action);
  // The transfer window advertises the price of paying to avoid the marker
  // on all alternatives. Only the exact native action quote binds payment.
  const boundTransfer =
    runActionQuote?.complete === true &&
    runActionQuote.condition ===
      "after_current_action_costs_and_effects_before_run_continuation"
      ? runActionQuote
      : undefined;
  const clickCostDimension = exactCostDimension(action, "clicks");
  const creditCostDimension = exactCostDimension(action, "credits");
  if (
    clickCostDimension.status === "invalid" ||
    creditCostDimension.status === "invalid"
  ) {
    throw Object.assign(new Error("invalid_legal_action_cost"), {
      name: "ActionCostProjectionError",
      code: "invalid_legal_action_cost",
      owner: "action_semantics",
      actionId: action.actionId,
      invalidDimensions: [
        ...(clickCostDimension.status === "invalid" ? ["clicks"] : []),
        ...(creditCostDimension.status === "invalid" ? ["credits"] : []),
      ],
    });
  }
  const clickCost =
    clickCostDimension.status === "known"
      ? clickCostDimension.value
      : undefined;
  const payloadCreditCost =
    numberPayload(action, "accessTrashTotalCost") ??
    numberPayload(action, "stealCost") ??
    (boundTransfer ? undefined : numberPayload(action, "paymentAmount")) ??
    numberPayload(action, "rezCostPaid") ??
    numberPayload(action, "corpCreditsSpent") ??
    numberPayload(action, "runnerCreditsSpent");
  const printedCreditCost =
    boundTransfer?.price ??
    (creditCostDimension.status === "known"
      ? creditCostDimension.explicit
        ? creditCostDimension.value
        : (payloadCreditCost ?? creditCostDimension.value)
      : payloadCreditCost);
  const operationRezCreditCost = operationIceRezCreditCost(action);
  if (operationRezCreditCost !== undefined && printedCreditCost === undefined)
    throw new Error("Operation play cost is not known.");
  const grossCreditCost =
    operationRezCreditCost === undefined
      ? printedCreditCost
      : printedCreditCost! + operationRezCreditCost;
  const hostedCreditCost =
    (runActionQuote?.complete
      ? runActionQuote.price - runActionQuote.payment.normalCreditsSpent
      : undefined) ??
    corpIceRezHostedCreditCost(action) ??
    runnerMaintenancePayment(action)?.hostedCredits ??
    runnerInstallHostedCreditCost(action, grossCreditCost);
  const creditCost =
    hostedCreditCost === undefined
      ? grossCreditCost
      : grossCreditCost! - hostedCreditCost;
  const trashCost = numberPayload(action, "accessTrashTotalCost");
  const agendaPointCost =
    numberPayload(action, "agendaPointCost") ??
    numberPayload(action, "agendaPointCostPaid");
  const temporaryCredits = temporaryCreditsForAction(action);
  const tapCost = tapCostForAction(action);
  const revealCost = revealCostForAction(action);
  const selfDamage = selfDamageForAction(action);
  const selfTag = selfTagForAction(action);
  const xValue = xValueForAction(action);
  const variableCost = variableCostForAction(action);
  const hasKnownCost =
    clickCost !== undefined ||
    creditCost !== undefined ||
    trashCost !== undefined ||
    agendaPointCost !== undefined ||
    temporaryCredits !== undefined ||
    tapCost ||
    revealCost ||
    selfDamage.length > 0 ||
    selfTag !== undefined ||
    xValue !== undefined ||
    variableCost !== undefined;

  return {
    ...(clickCost !== undefined ? { clickCost } : {}),
    ...(creditCost !== undefined ? { creditCost } : {}),
    ...(hostedCreditCost !== undefined ? { hostedCreditCost } : {}),
    ...(trashCost !== undefined ? { trashCost } : {}),
    ...(agendaPointCost !== undefined ? { agendaPointCost } : {}),
    ...(temporaryCredits !== undefined ? { temporaryCredits } : {}),
    ...(tapCost ? { tapCost } : {}),
    ...(revealCost ? { revealCost } : {}),
    ...(selfDamage.length > 0 ? { selfDamage } : {}),
    ...(selfTag !== undefined ? { selfTag } : {}),
    ...(xValue !== undefined ? { xValue } : {}),
    paidBy: action.side,
    beneficiary: beneficiaryForAction(action),
    costKnownStatus: hasKnownCost
      ? "known"
      : action.costs.length === 0
        ? "not_applicable"
        : "unknown",
    ...(variableCost !== undefined ? { variableCost } : {}),
    additionalCosts: [
      ...additionalCostFields(action, grossCreditCost).filter(
        (field) => !boundTransfer || field !== "paymentAmount",
      ),
      ...maintenanceCostFields(action),
      ...(validateRunnerInstalledCardCostQuote(action) ||
      corpInstalledCardCostQuote(action) ||
      (action.type === "break_subroutine" && runActionQuote)
        ? ["trashInstalledCardId"]
        : []),
      ...derezCostFields(action),
      ...programReturnCostFields(action),
    ],
  };
}

function programReturnCostFields(action: LegalAction): string[] {
  const costs = action.costs.filter(
    (c) => c.returnProgramToGripCardId !== undefined,
  );
  if (!costs.length) return [];
  if (
    costs.length !== 1 ||
    typeof costs[0]!.returnProgramToGripCardId !== "string" ||
    !costs[0]!.returnProgramToGripCardId.length ||
    costs[0]!.returnProgramToGripCardId !== action.payload?.targetCardId
  )
    throw Error("invalid_program_return_cost_source");
  return ["returnProgramToGripCardId"];
}

function maintenanceCostFields(action: LegalAction): string[] {
  const costs = action.costs.filter(
    (c) => c.maintenanceSourceCardId !== undefined,
  );
  if (!costs.length) return [];
  if (
    costs.length !== 1 ||
    typeof costs[0]!.maintenanceSourceCardId !== "string" ||
    !costs[0]!.maintenanceSourceCardId.length ||
    (costs[0]!.maintenanceSourceCardId !== action.source &&
      costs[0]!.maintenanceSourceCardId !==
        validateCorpIceRezPaymentQuote(action)?.derezDiscount
          ?.sourceCardInstanceId)
  )
    throw Error("invalid_maintenance_cost_source");
  return ["maintenanceSourceCardId"];
}

function derezCostFields(action: LegalAction): string[] {
  const costs = action.costs.filter((c) => c.derezCardId !== undefined);
  if (!costs.length) return [];
  if (
    costs.length !== 1 ||
    costs[0]!.derezCardId !==
      validateCorpIceRezPaymentQuote(action)?.derezDiscount?.donorIceInstanceId
  )
    throw Error("invalid_ice_rez_derez_cost_source");
  return ["derezCardId"];
}

function runnerInstallHostedCreditCost(
  action: LegalAction,
  grossCreditCost: number | undefined,
): number | undefined {
  const ids = action.payload?.runnerInstallPaymentSourceIds;
  const amounts = action.payload?.runnerInstallPaymentSourceAmounts;
  const total = action.payload?.runnerInstallPaymentHostedCredits;
  if (ids === undefined && amounts === undefined && total === undefined)
    return undefined;
  const fail = (): never => {
    throw Object.assign(
      new Error(
        "AI040: Invalid Engine-bound program-install payment projection.",
      ),
      {
        name: "ActionCostProjectionError",
        code: "invalid_runner_install_payment",
        owner: "action_semantics",
        actionId: action.actionId,
      },
    );
  };
  if (
    action.side !== "runner" ||
    action.type !== "install_card" ||
    typeof ids !== "string" ||
    typeof amounts !== "string" ||
    typeof total !== "number" ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    grossCreditCost === undefined ||
    !Number.isSafeInteger(grossCreditCost) ||
    total > grossCreditCost
  )
    return fail();
  const sourceIds = ids.split(",");
  const sourceAmounts = amounts.split(",");
  if (
    sourceIds.length !== sourceAmounts.length ||
    sourceIds.some((id) => id.length === 0) ||
    new Set(sourceIds).size !== sourceIds.length ||
    sourceAmounts.some(
      (amount) =>
        !/^(0|[1-9][0-9]*)$/.test(amount) ||
        !Number.isSafeInteger(Number(amount)),
    )
  )
    return fail();
  const sum = sourceAmounts.reduce((sum, amount) => sum + Number(amount), 0);
  if (!Number.isSafeInteger(sum) || sum !== total) return fail();
  return total;
}

function stringPayload(action: LegalAction, key: string): string | undefined {
  const value = action.payload?.[key];
  return typeof value === "string" ? value : undefined;
}

function booleanPayload(action: LegalAction, key: string): boolean | undefined {
  const value = action.payload?.[key];
  return typeof value === "boolean" ? value : undefined;
}

function xValueForAction(
  action: LegalAction,
): ActionCostProfile["xValue"] | undefined {
  const value = action.payload?.xValue;
  if (typeof value === "number") return value;
  if (value === "choice" || value === "unknown") return value;
  if (action.payload !== undefined && "xValue" in action.payload)
    return "unknown";
  return undefined;
}

function variableCostForAction(
  action: LegalAction,
): ActionCostProfile["variableCost"] | undefined {
  const xValue = xValueForAction(action);
  const variableRezKind = stringPayload(action, "variableRezKind");
  const variableRezValue = numberPayload(action, "variableRezValue");
  const variableRezAdditionalCost = numberPayload(
    action,
    "variableRezAdditionalCost",
  );
  const min =
    numberPayload(action, "xMinValue") ??
    numberPayload(action, "xMinimum") ??
    variableRezAdditionalCost;
  const max =
    numberPayload(action, "xMaxValue") ??
    numberPayload(action, "xMaximum") ??
    numberPayload(action, "variableRezCap");
  const chosen = typeof xValue === "number" ? xValue : variableRezValue;
  const postActionReserve =
    numberPayload(action, "creditsRemainingAfterCost") ??
    numberPayload(action, "postActionCredits");
  if (
    xValue === undefined &&
    variableRezKind === undefined &&
    variableRezValue === undefined &&
    variableRezAdditionalCost === undefined &&
    min === undefined &&
    max === undefined
  ) {
    return undefined;
  }
  return {
    kind:
      xValue !== undefined && variableRezKind === undefined ? "x" : "rez_cost",
    ...(chosen !== undefined ? { chosen } : {}),
    ...(min !== undefined ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
    ...(postActionReserve !== undefined ? { postActionReserve } : {}),
    source: "legal_action_payload",
  };
}

function selfDamageForAction(
  action: LegalAction,
): NonNullable<ActionCostProfile["selfDamage"]> {
  if (action.side !== "runner" || hasOpposingDamageRecipient(action)) return [];
  const delayed = runnerDelayedActionDamage(action);
  if (delayed)
    return [
      { type: delayed.delayedDamageType, amount: delayed.delayedDamageAmount },
    ];
  const amount = numberPayload(action, "damageAmount");
  if (amount === undefined || amount <= 0) return [];
  return [
    {
      type: damageTypePayload(action),
      amount: Math.floor(amount),
    },
  ];
}

function hasOpposingDamageRecipient(action: LegalAction): boolean {
  const recipient = action.payload?.damageRecipient;
  return (
    (recipient === "runner" || recipient === "corp") &&
    recipient !== action.side
  );
}

function damageTypePayload(
  action: LegalAction,
): NonNullable<ActionCostProfile["selfDamage"]>[number]["type"] {
  const value = stringPayload(action, "damageType");
  if (value === "net" || value === "meat" || value === "brain") return value;
  if (value === "core") return "core";
  return "unknown";
}

function selfTagForAction(action: LegalAction): number | undefined {
  if (action.side !== "runner") return undefined;
  const amount = numberPayload(action, "tagAmount");
  if (amount === undefined || amount <= 0) return undefined;
  return Math.floor(amount);
}

function temporaryCreditsForAction(
  action: LegalAction,
): ActionCostProfile["temporaryCredits"] | undefined {
  const temporaryCredits = {
    budget: numberPayload(action, "cardImplementationTemporaryCreditBudget"),
    provided: numberPayload(action, "temporaryCreditsProvided"),
    spent: numberPayload(action, "temporaryCreditsSpent"),
    remaining: numberPayload(action, "temporaryCreditsRemaining"),
    returned: numberPayload(action, "temporaryCreditsReturned"),
  };
  if (Object.values(temporaryCredits).every((value) => value === undefined)) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(temporaryCredits).filter(([, value]) => value !== undefined),
  ) as NonNullable<ActionCostProfile["temporaryCredits"]>;
}

function tapCostForAction(action: LegalAction): boolean {
  const costKind = cardImplementationCostKind(action);
  return (
    booleanPayload(action, "cardImplementationTapSourceCost") === true ||
    booleanPayload(action, "sourceTapped") === true ||
    costKind === "tap_source" ||
    costKind === "credit_and_tap_source" ||
    costKind === "reveal_and_tap_source"
  );
}

function revealCostForAction(action: LegalAction): boolean {
  const costKind = cardImplementationCostKind(action);
  return (
    costKind === "reveal_and_tap_source" ||
    (tapCostForAction(action) &&
      (stringPayload(action, "publicRevealKind") !== undefined ||
        stringPayload(action, "revealKind") !== undefined))
  );
}

function cardImplementationCostKind(action: LegalAction): string | undefined {
  return (
    stringPayload(action, "cardImplementationCostKind") ??
    stringPayload(action, "cardImplementationCost")
  );
}

function beneficiaryForAction(
  action: LegalAction,
): NonNullable<ActionCostProfile["beneficiary"]> {
  if (action.type === "gain_credit" || action.type === "draw_card") {
    return action.side;
  }
  if (action.type === "remove_tag") return "runner";
  return "unknown";
}

function additionalCostFields(
  action: LegalAction,
  normalizedGrossCredits: number | undefined,
): string[] {
  const printedXFields = new Set([
    "xValue",
    "xMinimum",
    "xMaximum",
    "xUpperBound",
    "xCreditsPerUnit",
    "variableCostKind",
  ]);
  const p = action.payload;
  const engineCreditCost = exactCostDimension(action, "credits");
  const exactAlternateSubtypeRez =
    action.side === "corp" &&
    action.type === "rez_ice" &&
    p?.variableRezKind === "alternate_subtype" &&
    [p.baseRezCost, p.variableRezAdditionalCost, p.rezCostPaid].every(
      (value) =>
        typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    ) &&
    (p.variableRezValue === 0 || p.variableRezValue === 1) &&
    (p.variableRezValue !== 0 || p.variableRezAdditionalCost === 0) &&
    typeof p.selectedSubtypesAfterRez === "string" &&
    p.selectedSubtypesAfterRez.trim().length > 0 &&
    Number.isSafeInteger(
      Number(p.baseRezCost) + Number(p.variableRezAdditionalCost),
    ) &&
    Number(p.baseRezCost) + Number(p.variableRezAdditionalCost) ===
      p.rezCostPaid &&
    p.rezCostPaid === normalizedGrossCredits &&
    engineCreditCost.status === "known" &&
    engineCreditCost.value === normalizedGrossCredits;
  const alternateSubtypeFields = new Set([
    "variableRezKind",
    "variableRezAdditionalCost",
    "variableRezValue",
  ]);
  // X binds the printed amount. A public surcharge is already included
  // in the Engine total and cannot change the number of targets.
  const surcharge = p?.corpOperationSurchargeAmount;
  const printedCredits =
    surcharge === undefined && p?.corpOperationSurchargeBase === undefined
      ? normalizedGrossCredits
      : action.side === "corp" &&
          action.type === "play_operation" &&
          typeof surcharge === "number" &&
          Number.isSafeInteger(surcharge) &&
          surcharge > 0 &&
          typeof p?.corpOperationSurchargeBase === "number" &&
          p.corpOperationSurchargeBase + surcharge === normalizedGrossCredits &&
          engineCreditCost.status === "known" &&
          engineCreditCost.value === normalizedGrossCredits
        ? p.corpOperationSurchargeBase
        : undefined;
  const exactPrintedX =
    (action.type === "play_operation" || action.type === "play_event") &&
    p?.variableCostKind === "printed_play_cost" &&
    [p.xValue, p.xMinimum, p.xMaximum, p.xUpperBound, p.xCreditsPerUnit].every(
      (value) =>
        typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    ) &&
    Number(p.xCreditsPerUnit) > 0 &&
    Number(p.xMinimum) <= Number(p.xValue) &&
    Number(p.xValue) <= Number(p.xMaximum) &&
    p.xMaximum === p.xUpperBound &&
    Number(p.xValue) * Number(p.xCreditsPerUnit) === printedCredits;
  const normalizedCreditFields = new Set([
    "accessTrashTotalCost",
    "stealCost",
    "paymentAmount",
    "rezCostPaid",
    "corpCreditsSpent",
    "runnerCreditsSpent",
  ]);
  const fields = [
    "accessTrashTotalCost",
    "stealCost",
    "paymentAmount",
    "rezCostPaid",
    "corpCreditsSpent",
    "runnerCreditsSpent",
    "agendaPointCost",
    "agendaPointCostPaid",
    "cardImplementationTemporaryCreditBudget",
    "temporaryCreditsProvided",
    "temporaryCreditsSpent",
    "temporaryCreditsRemaining",
    "temporaryCreditsReturned",
    "cardImplementationCostKind",
    "cardImplementationCost",
    "cardImplementationTapSourceCost",
    "cardImplementationSourceCounterType",
    "cardImplementationSourceCounterCost",
    "sourceTapped",
    "publicRevealKind",
    "revealKind",
    "damageType",
    "damageAmount",
    "preventableDamage",
    "unpreventableDamage",
    "tagAmount",
    "badPublicityAdded",
    "variableRezKind",
    "variableRezAdditionalCost",
    "variableRezValue",
    "variableRezCap",
    "xValue",
    "xMinValue",
    "xMinimum",
    "xMaxValue",
    "xMaximum",
    "xUpperBound",
    "xCreditsPerUnit",
    "variableCostKind",
    "creditsRemainingAfterCost",
    "postActionCredits",
  ];
  return fields.filter((field) => {
    const value = action.payload?.[field];
    if (value === undefined) return false;
    if (
      hasOpposingDamageRecipient(action) &&
      [
        "damageType",
        "damageAmount",
        "preventableDamage",
        "unpreventableDamage",
      ].includes(field)
    )
      return false;
    // The fully bound printed X contract is the same cash payment, not an
    // extra unresolved cost. Other variables and conflicting quotes remain.
    if (exactPrintedX && printedXFields.has(field)) return false;
    // A selected subtype's surcharge is already in the exact Engine payment.
    // The 0/1 subtype selector is not another credit amount or open choice.
    if (exactAlternateSubtypeRez && alternateSubtypeFields.has(field))
      return false;
    // Keep unsupported or conflicting facts explicit. A matching Engine cash
    // quote is already represented by creditCost, not an additional payment.
    return !(
      normalizedCreditFields.has(field) &&
      typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0 &&
      value === normalizedGrossCredits
    );
  });
}

function numberPayload(action: LegalAction, key: string): number | undefined {
  const value = action.payload?.[key];
  if (typeof value !== "number") return undefined;
  return value;
}

export function timingProfileForAction(
  action: LegalAction,
): ActionTimingProfile {
  const timingPoint = action.timingPoint;
  const turnSide = turnSideForTimingPoint(timingPoint);
  const duration = durationForAction(action);
  return {
    phase: phaseForTimingPoint(timingPoint),
    ...(turnSide !== undefined ? { turnSide } : {}),
    window: timingPoint,
    ...(timingPoint.startsWith("run.") ? { runPhase: timingPoint } : {}),
    ...(timingPoint === "run.encounter_ice"
      ? { encounterPhase: "encounter_ice" }
      : {}),
    ...(timingPoint.startsWith("access.") ? { accessPhase: true } : {}),
    ...(scoreWindowForAction(action) ? { scoreWindow: true } : {}),
    ...(action.type === "rez_ice" ||
    action.type === "rez_card" ||
    action.type === "decline_rez"
      ? { rezWindow: true }
      : {}),
    ...(action.type === "trigger_ability" ||
    action.type === "activated_card_ability"
      ? { responseWindow: true }
      : {}),
    ...(duration ? { duration } : {}),
  };
}

function durationForAction(
  action: LegalAction,
): ActionTimingProfile["duration"] | undefined {
  if (action.type === "forgo_action") {
    return {
      kind: "action_debt",
      source: "action_type",
      actions:
        numberPayload(action, "forgoActionsPending") ??
        numberPayload(action, "durationActions") ??
        1,
    };
  }
  const rawDuration =
    stringPayload(action, "duration") ??
    stringPayload(action, "cardImplementationDuration") ??
    stringPayload(action, "modifierDuration");
  const expiresAt = action.payload?.expiresAt;
  if (rawDuration === undefined && expiresAt === undefined) return undefined;
  return {
    kind: normalizeDuration(rawDuration),
    source: "legal_action_payload",
    ...(typeof expiresAt === "string" || typeof expiresAt === "number"
      ? { expiresAt }
      : {}),
  };
}

function normalizeDuration(
  value: string | undefined,
): NonNullable<ActionTimingProfile["duration"]>["kind"] {
  if (value === undefined) return "unknown";
  const normalized = value.toLowerCase();
  if (normalized === "current_action" || normalized === "action") {
    return "current_action";
  }
  if (normalized === "current_encounter" || normalized === "encounter") {
    return "current_encounter";
  }
  if (normalized === "current_run" || normalized === "run") {
    return "current_run";
  }
  if (
    normalized === "current_turn" ||
    normalized === "turn" ||
    normalized === "until_end_of_turn"
  ) {
    return "current_turn";
  }
  if (normalized === "next_action") return "next_action";
  if (normalized === "action_debt") return "action_debt";
  if (normalized === "persistent" || normalized === "game") {
    return "persistent";
  }
  return "unknown";
}

function scoreWindowForAction(action: LegalAction): boolean {
  const primitiveKind = stringPayload(
    action,
    "cardImplementationPrimitiveKind",
  );
  const abilityKey = stringPayload(action, "cardImplementationAbilityKey");
  const hiddenZoneAction = stringPayload(action, "hiddenZoneAction");
  return (
    action.type === "score_agenda" ||
    primitiveKind === "score_install_hq_cards_into_new_remote_then_rez" ||
    primitiveKind === "select_rezzed_ice_mark_modifier" ||
    abilityKey === "hq_to_new_remote_install_rez:0" ||
    abilityKey === "scored_ice_mark:0" ||
    hiddenZoneAction?.startsWith("v1922_data_fort_reclamation_") === true ||
    hiddenZoneAction === "v162_priority_requisition_free_rez"
  );
}

function phaseForTimingPoint(timingPoint: LegalAction["timingPoint"]): string {
  if (timingPoint.startsWith("corp_draw.")) return "corp_draw_phase";
  if (timingPoint.startsWith("corp_action.")) return "corp_action_phase";
  if (timingPoint.startsWith("corp_discard.")) return "corp_discard_phase";
  if (timingPoint.startsWith("runner_action.")) return "runner_action_phase";
  if (timingPoint.startsWith("runner_discard.")) return "runner_discard_phase";
  if (timingPoint.startsWith("run.")) return "run";
  if (timingPoint.startsWith("access.")) return "run";
  return "setup";
}

function turnSideForTimingPoint(
  timingPoint: LegalAction["timingPoint"],
): "runner" | "corp" | undefined {
  if (timingPoint.startsWith("corp_")) return "corp";
  if (timingPoint.startsWith("runner_")) return "runner";
  return undefined;
}

function reconcileCostTimingIssues(
  currentIssues: readonly ActionProjectionIssue[],
  costProfile: ActionCostProfile,
  timingProfile: ActionTimingProfile,
): ActionProjectionIssue[] {
  const issues = new Set(currentIssues);
  if (
    costProfile.costKnownStatus === "known" ||
    costProfile.costKnownStatus === "not_applicable"
  ) {
    issues.delete("cost_unknown");
  } else {
    issues.add("cost_unknown");
  }

  if (timingProfile.window !== undefined) {
    issues.delete("timing_unknown");
  } else {
    issues.add("timing_unknown");
  }
  return [...issues];
}

function updateCostTimingGates(
  hardGates: ActionGateResult[],
  costProfile: ActionCostProfile,
  timingProfile: ActionTimingProfile,
): ActionGateResult[] {
  return hardGates.map((gate) => {
    if (gate.gateId === "cost_known") {
      const costKnown =
        costProfile.costKnownStatus === "known" ||
        costProfile.costKnownStatus === "not_applicable";
      return {
        ...gate,
        status: costKnown ? "pass" : "unknown",
        severity: costKnown ? "info" : "warning",
        reason: `Cost status is ${costProfile.costKnownStatus}.`,
      };
    }
    if (gate.gateId === "timing_known") {
      const timingKnown = timingProfile.window !== undefined;
      return {
        ...gate,
        status: timingKnown ? "pass" : "unknown",
        severity: timingKnown ? "info" : "warning",
        reason: timingKnown
          ? `Timing point ${timingProfile.window} normalized.`
          : "Timing point unavailable.",
      };
    }
    return gate;
  });
}
