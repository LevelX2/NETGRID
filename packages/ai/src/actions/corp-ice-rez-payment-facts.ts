import {
  isCardDefinitionId,
  type CorpIceRezPaymentQuote,
  type CorpIceRezDerezDiscount,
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

function derezDiscountFacts(
  value: unknown,
): CorpIceRezDerezDiscount | undefined {
  if (
    !closed(value, [
      "runId",
      "sourceCardInstanceId",
      "sourceDefinitionId",
      "sourceServerId",
      "sourceCapabilityKey",
      "donorIceInstanceId",
      "donorDefinitionId",
      "donorServerId",
      "donorPrintedRezCredits",
      "discountCredits",
    ]) ||
    !integer(value.runId) ||
    value.runId <= 0 ||
    !isCardDefinitionId(value.sourceDefinitionId) ||
    !isCardDefinitionId(value.donorDefinitionId) ||
    ![
      "sourceCardInstanceId",
      "sourceServerId",
      "sourceCapabilityKey",
      "donorIceInstanceId",
      "donorServerId",
    ].every((k) => text(value[k])) ||
    value.sourceServerId === "new_remote" ||
    value.donorServerId === "new_remote" ||
    value.sourceCardInstanceId === value.donorIceInstanceId ||
    !integer(value.donorPrintedRezCredits) ||
    value.donorPrintedRezCredits <= 0 ||
    !integer(value.discountCredits) ||
    value.discountCredits <= 0 ||
    value.discountCredits > value.donorPrintedRezCredits
  )
    return undefined;
  return { ...value } as CorpIceRezDerezDiscount;
}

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
      "derezDiscount",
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
    !integer(value.regularCreditsAvailable) ||
    !Array.isArray(value.sources)
  )
    return undefined;
  const derezDiscount =
    value.derezDiscount === undefined
      ? undefined
      : derezDiscountFacts(value.derezDiscount);
  if (
    (value.derezDiscount !== undefined && !derezDiscount) ||
    (!derezDiscount &&
      (value.creditCost === 0 || value.sources.length === 0)) ||
    derezDiscount?.donorServerId === value.serverId ||
    derezDiscount?.donorIceInstanceId === value.targetCardInstanceId
  )
    return undefined;
  const sources = [];
  for (const source of value.sources) {
    if (
      !closed(source, [
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "available",
        "availability",
        "onEmpty",
        "automaticAmount",
      ]) ||
      !text(source.sourceCardInstanceId) ||
      !isCardDefinitionId(source.sourceDefinitionId) ||
      !integer(source.available) ||
      source.available <= 0 ||
      (source.availability !== "corp_scored" &&
        source.availability !== "corp_rezzed_root") ||
      (source.onEmpty !== "retain" && source.onEmpty !== "trash_source") ||
      (source.automaticAmount !== undefined &&
        (!integer(source.automaticAmount) ||
          source.automaticAmount > source.available))
    )
      return undefined;
    sources.push({
      sourceCardInstanceId: source.sourceCardInstanceId,
      sourceDefinitionId: source.sourceDefinitionId,
      available: source.available,
      availability: source.availability,
      onEmpty: source.onEmpty,
      ...(source.automaticAmount !== undefined
        ? { automaticAmount: source.automaticAmount }
        : {}),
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
    action.costs.every(
      (c) =>
        !c.clicks &&
        Object.keys(c).every((k) =>
          [
            "credits",
            "clicks",
            "maintenanceSourceCardId",
            "derezCardId",
          ].includes(k),
        ) &&
        (c.maintenanceSourceCardId === undefined ||
          c.maintenanceSourceCardId ===
            q.derezDiscount?.sourceCardInstanceId) &&
        (c.derezCardId === undefined ||
          c.derezCardId === q.derezDiscount?.donorIceInstanceId),
    ) &&
    (q.derezDiscount === undefined
      ? action.payload?.iceRezDerezSourceCardId === undefined &&
        action.payload?.iceRezDerezDonorIceId === undefined
      : action.payload?.iceRezDerezSourceCardId ===
          q.derezDiscount.sourceCardInstanceId &&
        action.payload?.iceRezDerezDonorIceId ===
          q.derezDiscount.donorIceInstanceId &&
        action.costs.filter((c) => c.maintenanceSourceCardId !== undefined)
          .length === 1 &&
        action.costs.filter((c) => c.derezCardId !== undefined).length === 1) &&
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
