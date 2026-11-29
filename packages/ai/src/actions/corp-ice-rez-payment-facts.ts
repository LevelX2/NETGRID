import {
  isCardDefinitionId,
  type CorpIceRezPaymentQuote,
  type LegalAction,
} from "@netgrid/shared";

const integer = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const closed = (
  v: unknown,
  keys: readonly string[],
): v is Record<string, unknown> =>
  !!v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => keys.includes(k));

/** Validate the exact current contract. No historical aliases or estimated money. */
export function validateCorpIceRezPaymentFacts(
  value: unknown,
): CorpIceRezPaymentQuote | undefined {
  if (
    !closed(value, [
      "schemaVersion",
      "actionId",
      "originActionId",
      "stateVersion",
      "targetCardInstanceId",
      "targetDefinitionId",
      "serverId",
      "creditCost",
      "regularCreditsAvailable",
      "sources",
    ]) ||
    value.schemaVersion !== "corp-ice-rez-payment-v1" ||
    !text(value.actionId) ||
    !text(value.originActionId) ||
    !integer(value.stateVersion) ||
    !text(value.targetCardInstanceId) ||
    !isCardDefinitionId(value.targetDefinitionId) ||
    !text(value.serverId) ||
    value.serverId === "new_remote" ||
    !integer(value.creditCost) ||
    value.creditCost <= 0 ||
    !integer(value.regularCreditsAvailable) ||
    !Array.isArray(value.sources) ||
    value.sources.length === 0
  )
    return undefined;
  const sources = [];
  for (const source of value.sources) {
    if (
      !closed(source, [
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "available",
        "onEmpty",
      ]) ||
      !text(source.sourceCardInstanceId) ||
      !isCardDefinitionId(source.sourceDefinitionId) ||
      !integer(source.available) ||
      source.available <= 0 ||
      (source.onEmpty !== "retain" && source.onEmpty !== "trash_source")
    )
      return undefined;
    sources.push({
      sourceCardInstanceId: source.sourceCardInstanceId,
      sourceDefinitionId: source.sourceDefinitionId,
      available: source.available,
      onEmpty: source.onEmpty,
    });
  }
  if (
    new Set(sources.map((s) => s.sourceCardInstanceId)).size !== sources.length
  )
    return undefined;
  return { ...value, sources } as CorpIceRezPaymentQuote;
}

export function validateCorpIceRezPaymentQuote(
  action: LegalAction,
): CorpIceRezPaymentQuote | undefined {
  const q = validateCorpIceRezPaymentFacts(action.corpIceRezPaymentQuote);
  if (
    q &&
    action.side === "corp" &&
    action.type === "play_operation" &&
    action.payload?.operationRezEffect === true &&
    q.originActionId === action.actionId &&
    q.actionId === action.payload.operationRezActionId &&
    q.stateVersion === action.expiresAtStateVersion &&
    q.targetCardInstanceId === action.payload.targetCardId &&
    q.targetDefinitionId === action.payload.targetDefinitionId &&
    q.creditCost === action.payload.operationRezCreditCost
  )
    return q;
  return q &&
    action.side === "corp" &&
    action.type === "rez_ice" &&
    q.actionId === action.actionId &&
    q.originActionId === action.actionId &&
    q.stateVersion === action.expiresAtStateVersion &&
    q.targetCardInstanceId === action.source &&
    q.targetCardInstanceId === action.payload?.cardId &&
    action.costs.every((c) => !c.clicks && !c.maintenanceSourceCardId) &&
    action.costs.reduce((n, c) => n + (c.credits ?? 0), 0) === q.creditCost
    ? q
    : undefined;
}

/** Maximum currently offered purpose payment, still bound and selected by Defense. */
export function corpIceRezHostedCreditCost(
  action: LegalAction,
): number | undefined {
  const q = validateCorpIceRezPaymentQuote(action);
  if (action.corpIceRezPaymentQuote !== undefined && !q)
    throw new Error("invalid_current_corp_ice_rez_payment_quote");
  if (!q) return undefined;
  const amount = q.sources.reduce((n, s) => n + s.available, 0);
  if (!Number.isSafeInteger(amount))
    throw new Error("invalid_current_corp_ice_rez_payment_total");
  return Math.min(q.creditCost, amount);
}
