import {
  isCardDefinitionId,
  isRunId,
  type CorpPrintedModeFollowupQuote,
} from "@netgrid/shared";
import {
  sanitizeVisibleEffectiveIceRunQuote,
  sanitizeVisibleEffectiveSubroutine,
} from "./visible-effective-ice-run-quote";
import {
  modeFactClosed as closed,
  modeFactId as id,
  modeFactIds as ids,
  modeFactNatural as natural,
  modeFactRecord as record,
  modeFactRepair as repair,
} from "./printed-mode-fact-validation";

function payments(
  value: unknown,
): value is Array<{ sourceCardInstanceId: string; amount: number }> {
  return (
    Array.isArray(value) &&
    value.every(
      (p) =>
        record(p) &&
        closed(p, ["sourceCardInstanceId", "amount"]) &&
        id(p.sourceCardInstanceId) &&
        natural(p.amount) &&
        p.amount > 0,
    ) &&
    new Set(value.map((p) => p.sourceCardInstanceId)).size === value.length
  );
}
function source(value: unknown): boolean {
  return (
    record(value) &&
    closed(value, [
      "instanceId",
      "definitionId",
      "rezzed",
      "maintenance",
      "repairCost",
    ]) &&
    id(value.instanceId) &&
    isCardDefinitionId(value.definitionId) &&
    typeof value.rezzed === "boolean" &&
    typeof value.maintenance === "boolean" &&
    (value.repairCost === undefined || repair(value.repairCost))
  );
}
function reserve(value: unknown): boolean {
  return (
    record(value) &&
    closed(value, [
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "available",
      "onEmpty",
      "automaticAmount",
    ]) &&
    id(value.sourceCardInstanceId) &&
    isCardDefinitionId(value.sourceDefinitionId) &&
    natural(value.available) &&
    ["retain", "trash_source"].includes(String(value.onEmpty)) &&
    (value.automaticAmount === undefined ||
      (natural(value.automaticAmount) &&
        value.automaticAmount <= value.available))
  );
}
function encounter(value: unknown): boolean {
  if (
    !record(value) ||
    !closed(value, [
      "instanceId",
      "definitionId",
      "strength",
      "subtypes",
      "rez",
      "rezPayment",
      "mode",
      "effectiveRunQuote",
    ]) ||
    !id(value.instanceId) ||
    !isCardDefinitionId(value.definitionId) ||
    typeof value.strength !== "number" ||
    !Number.isSafeInteger(value.strength) ||
    !Array.isArray(value.subtypes) ||
    !value.subtypes.every(id) ||
    !["already_rezzed", "conditional_rez"].includes(String(value.rez))
  )
    return false;
  const q = sanitizeVisibleEffectiveIceRunQuote(value.effectiveRunQuote);
  if (
    !q ||
    q.iceInstanceId !== value.instanceId ||
    q.iceDefinitionId !== value.definitionId
  )
    return false;
  const payment = value.rezPayment;
  if (
    value.rez === "conditional_rez"
      ? !record(payment) ||
        !closed(payment, [
          "totalCreditCost",
          "regularCredits",
          "restrictedPayments",
        ]) ||
        !natural(payment.totalCreditCost) ||
        !natural(payment.regularCredits) ||
        !payments(payment.restrictedPayments) ||
        payment.regularCredits +
          payment.restrictedPayments.reduce((n, p) => n + p.amount, 0) !==
          payment.totalCreditCost
      : payment !== undefined
  )
    return false;
  const mode = value.mode;
  if (mode === undefined) return true;
  if (
    !record(mode) ||
    !closed(mode, [
      "subroutineIndex",
      "id",
      "costs",
      "subroutine",
      "sourceMaintenance",
      "repairCost",
    ]) ||
    !natural(mode.subroutineIndex) ||
    !id(mode.id) ||
    !Array.isArray(mode.costs) ||
    mode.costs.length > 1 ||
    !mode.costs.every(
      (c) =>
        record(c) &&
        closed(c, ["kind", "amount"]) &&
        c.kind === "enter_maintenance" &&
        c.amount === 1,
    ) ||
    mode.sourceMaintenance !== (mode.costs.length === 1) ||
    (mode.sourceMaintenance
      ? !repair(mode.repairCost)
      : mode.repairCost !== undefined)
  )
    return false;
  const selected = sanitizeVisibleEffectiveSubroutine(mode.subroutine);
  const printed = q.subroutines[mode.subroutineIndex];
  const original =
    printed?.type === "choose_mode"
      ? printed.modes?.find((m) => m.id === mode.id)
      : undefined;
  return (
    !!selected &&
    !!original &&
    JSON.stringify(original.costs) === JSON.stringify(mode.costs) &&
    JSON.stringify(original.subroutine) === JSON.stringify(selected)
  );
}
function route(value: unknown): boolean {
  if (
    !record(value) ||
    !closed(value, [
      "routeId",
      "condition",
      "encounters",
      "regularCreditsAfterRoute",
      "remainingRestrictedSources",
      "reserveClaims",
      "sourcesBefore",
      "sourcesAfter",
      "maintenanceSources",
    ]) ||
    !id(value.routeId) ||
    !record(value.condition) ||
    !closed(value.condition, [
      "traceResponseId",
      "corpBid",
      "runnerContinues",
      "unbrokenSubroutines",
    ]) ||
    value.condition.runnerContinues !== true ||
    value.condition.unbrokenSubroutines !== true ||
    (value.condition.traceResponseId === undefined
      ? value.condition.corpBid !== undefined
      : !id(value.condition.traceResponseId) ||
        !natural(value.condition.corpBid)) ||
    !natural(value.regularCreditsAfterRoute) ||
    !Array.isArray(value.encounters) ||
    !value.encounters.every(encounter) ||
    !Array.isArray(value.remainingRestrictedSources) ||
    !value.remainingRestrictedSources.every(reserve) ||
    !payments(value.reserveClaims) ||
    !Array.isArray(value.sourcesBefore) ||
    !value.sourcesBefore.every(source) ||
    !Array.isArray(value.sourcesAfter) ||
    !value.sourcesAfter.every(source) ||
    !Array.isArray(value.maintenanceSources) ||
    !value.maintenanceSources.every(
      (s) =>
        record(s) &&
        closed(s, ["instanceId", "repairCost"]) &&
        id(s.instanceId) &&
        repair(s.repairCost),
    )
  )
    return false;
  return (
    [
      value.encounters,
      value.sourcesBefore,
      value.sourcesAfter,
      value.maintenanceSources,
    ].every(
      (items) => new Set(items.map((s) => s.instanceId)).size === items.length,
    ) &&
    new Set(value.remainingRestrictedSources.map((s) => s.sourceCardInstanceId))
      .size === value.remainingRestrictedSources.length
  );
}

/** Retain only the Corp actor's closed, bound, Engine-certified route facts. */
export function sanitizePrintedModeFollowupQuote(
  value: unknown,
): CorpPrintedModeFollowupQuote | undefined {
  if (
    !record(value) ||
    !closed(value, [
      "schemaVersion",
      "stateVersion",
      "choiceId",
      "optionId",
      "runId",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "serverId",
      "iceOrder",
      "status",
      "scope",
      "routes",
      "reason",
    ]) ||
    value.schemaVersion !== 1 ||
    !natural(value.stateVersion) ||
    !id(value.choiceId) ||
    !id(value.optionId) ||
    !isRunId(value.runId) ||
    !id(value.sourceCardInstanceId) ||
    !isCardDefinitionId(value.sourceDefinitionId) ||
    !id(value.serverId) ||
    value.serverId === "new_remote" ||
    !ids(value.iceOrder)
  )
    return undefined;
  if (value.status === "known") {
    if (
      value.scope !== "conditional_fixed_rez_and_paystop_modes" ||
      value.reason !== undefined ||
      !Array.isArray(value.routes) ||
      value.routes.length === 0 ||
      !value.routes.every(route) ||
      new Set(value.routes.map((r) => r.routeId)).size !== value.routes.length
    )
      return undefined;
  } else if (value.status === "unknown") {
    if (
      value.scope !== undefined ||
      value.routes !== undefined ||
      ![
        "current_mode_projection_unavailable",
        "trace_response_projection_unavailable",
        "credit_gain_replacement_choice_required",
        "hidden_runner_support",
        "rez_projection_unavailable",
        "rez_lifecycle_projection_required",
        "source_leave_play_projection_required",
        "following_mode_projection_unavailable",
        "runner_payment_projection_unavailable",
        "route_scope_exceeded",
      ].includes(String(value.reason))
    )
      return undefined;
  } else return undefined;
  return structuredClone(value) as CorpPrintedModeFollowupQuote;
}
