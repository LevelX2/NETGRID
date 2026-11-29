import { iceRezDerezDiscountForAction } from "./corp-ice-rez-derez-discount";
import type {
  CardInstanceId,
  CorpIceRezPaymentQuote,
  CorpIceRezPaymentSource,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";

/** Read only the actual public finite sources. These credits never join Corp cash. */
export function corpIceRezPaymentSources(
  state: GameState,
): CorpIceRezPaymentSource[] {
  const result: CorpIceRezPaymentSource[] = [];
  const candidates = [
    ...state.corp.scoreArea,
    ...state.corp.servers.flatMap((s) => s.root),
  ];
  for (const id of [...new Set(candidates)].sort()) {
    const instance = state.cardInstances[id];
    if (!instance) throw new Error("corp_ice_rez_credit_source_missing");
    const source = cardImplementationForDefinitionId(
      instance.definitionId,
    )?.restrictedHostedCreditSource;
    if (
      !source?.availability ||
      instance.controller !== "corp" ||
      instance.maintenance
    )
      continue;
    if (
      source.counterType !== "bit" ||
      source.usableFor.length !== 1 ||
      source.usableFor[0] !== "rez_ice"
    )
      throw new Error("corp_ice_rez_credit_source_profile_invalid");
    const cardId = id as CardInstanceId;
    const active =
      source.availability === "corp_scored"
        ? instance.zone.side === "corp" &&
          instance.zone.zone === "scoreArea" &&
          state.corp.scoreArea.includes(cardId)
        : instance.rezzed === true &&
          instance.zone.side === "corp" &&
          instance.zone.zone === "serverRoot" &&
          state.corp.servers.some(
            (server) =>
              instance.zone.zone === "serverRoot" &&
              server.id === instance.zone.serverId &&
              server.root.includes(cardId),
          );
    if (!active) continue;
    const available = instance.counters?.bit ?? 0;
    if (!Number.isSafeInteger(available) || available < 0)
      throw new Error("corp_ice_rez_credit_source_amount_invalid");
    if (available > 0)
      result.push({
        sourceCardInstanceId: cardId,
        sourceDefinitionId: instance.definitionId,
        available,
        onEmpty: source.onEmpty,
      });
  }
  return result.sort((a, b) =>
    a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
  );
}

export function corpIceRezCreditsAvailable(state: GameState): number {
  const total = corpIceRezPaymentSources(state).reduce(
    (n, s) => n + s.available,
    0,
  );
  if (!Number.isSafeInteger(total))
    throw new Error("corp_ice_rez_credit_total_invalid");
  return total;
}

export function quoteCorpIceRezPayment(
  state: GameState,
  action: LegalAction,
  originActionId = action.actionId,
): CorpIceRezPaymentQuote | undefined {
  if (
    action.side !== "corp" ||
    action.type !== "rez_ice" ||
    action.payload?.rootRez === true
  )
    return undefined;
  const targetId = action.payload?.cardId;
  if (typeof targetId !== "string") return undefined;
  const target = state.cardInstances[targetId];
  if (
    !target ||
    target.rezzed ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce" ||
    definitionFor(state, target.instanceId).type !== "ice"
  )
    return undefined;
  const server = state.corp.servers.find(
    (s) =>
      target.zone.zone === "serverIce" &&
      s.id === target.zone.serverId &&
      s.ice.includes(target.instanceId),
  );
  if (!server) return undefined;
  const derezDiscount = iceRezDerezDiscountForAction(state, action);
  if (
    action.costs.some(
      (c) =>
        (c.clicks !== undefined && c.clicks !== 0) ||
        (c.maintenanceSourceCardId !== undefined &&
          c.maintenanceSourceCardId !== derezDiscount?.sourceCardInstanceId) ||
        (c.derezCardId !== undefined &&
          c.derezCardId !== derezDiscount?.donorIceInstanceId),
    )
  )
    return;

  const creditCost = action.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
  if (
    !Number.isSafeInteger(creditCost) ||
    creditCost < 0 ||
    !Number.isSafeInteger(state.corp.credits) ||
    state.corp.credits < 0
  )
    throw new Error("corp_ice_rez_payment_cost_invalid");
  const sources = corpIceRezPaymentSources(state);
  if (!derezDiscount && (creditCost === 0 || sources.length === 0))
    return undefined;
  return {
    schemaVersion: "corp-ice-rez-payment-v1",
    actionId: action.actionId,
    originActionId,
    stateVersion: state.stateVersion,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId,
    serverId: server.id,
    creditCost,
    regularCreditsAvailable: state.corp.credits,
    sources,
    ...(derezDiscount ? { derezDiscount } : {}),
  };
}

/** The operation's normal play price is paid before its distinct ICE-rez price. */
export function quoteCorpOperationIceRezPayment(
  state: GameState,
  action: LegalAction,
): CorpIceRezPaymentQuote | undefined {
  if (
    action.type !== "play_operation" ||
    action.side !== "corp" ||
    action.payload?.operationRezEffect !== true
  )
    return undefined;
  const target = action.payload.targetCardId,
    price = action.payload.operationRezCreditCost,
    actionId = action.payload.operationRezActionId;
  if (
    typeof target !== "string" ||
    typeof actionId !== "string" ||
    typeof price !== "number" ||
    !Number.isSafeInteger(price) ||
    price < 0
  )
    throw new Error("corp_operation_ice_rez_payment_binding_invalid");
  const playCost = action.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
  if (
    !Number.isSafeInteger(playCost) ||
    playCost < 0 ||
    state.corp.credits < playCost
  )
    throw new Error("corp_operation_ice_rez_play_cost_invalid");
  return quoteCorpIceRezPayment(
    {
      ...state,
      corp: { ...state.corp, credits: state.corp.credits - playCost },
    },
    {
      ...action,
      actionId,
      type: "rez_ice",
      source: target,
      costs: [{ credits: price }],
      payload: { ...action.payload, cardId: target },
    },
    action.actionId,
  );
}
