import { actionCreditCost } from "../../mechanics/action-cost";
import { iceRezDerezDiscountForAction } from "./corp-ice-rez-derez-discount";
import {
  corpIceRezPaymentBalance,
  type CardInstanceId,
  type CorpIceRezPaymentQuote,
  type CorpIceRezPaymentSource,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";

/** Read only the actual public finite sources. These credits never join Corp cash. */
export function corpIceRezPaymentSources(
  state: GameState,
  creditCost = Number.MAX_SAFE_INTEGER,
): CorpIceRezPaymentSource[] {
  if (!Number.isSafeInteger(creditCost) || creditCost < 0)
    throw new Error("corp_ice_rez_payment_cost_invalid");
  const result: CorpIceRezPaymentSource[] = [];
  const scoringVersions = new Map<CardInstanceId, number>();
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
      !source.usableFor.includes("rez_ice") ||
      instance.controller !== "corp" ||
      instance.maintenance
    )
      continue;
    if (
      source.counterType !== "bit" ||
      (source.availability !== "corp_scored" &&
        source.availability !== "corp_rezzed_root") ||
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
    if (
      "spendPolicy" in source &&
      source.spendPolicy === "automatic_scoring_order"
    ) {
      const scoredAt = instance.scoredAtStateVersion;
      if (
        source.availability !== "corp_scored" ||
        typeof scoredAt !== "number" ||
        !Number.isSafeInteger(scoredAt) ||
        scoredAt < 1 ||
        scoredAt > state.stateVersion
      )
        throw new Error(
          "corp_ice_rez_automatic_source_scoring_binding_invalid",
        );
      scoringVersions.set(cardId, scoredAt);
    }
    if (available > 0)
      result.push({
        sourceCardInstanceId: cardId,
        sourceDefinitionId: instance.definitionId,
        available,
        availability: source.availability,
        onEmpty: source.onEmpty,
      });
  }
  result.sort((a, b) => {
    const av = scoringVersions.get(a.sourceCardInstanceId);
    const bv = scoringVersions.get(b.sourceCardInstanceId);
    return (
      Number(bv !== undefined) - Number(av !== undefined) ||
      (av !== undefined && bv !== undefined ? av - bv : 0) ||
      (a.sourceCardInstanceId < b.sourceCardInstanceId ? -1 : 1)
    );
  });
  let remaining = creditCost;
  return result.map((source) => {
    if (!scoringVersions.has(source.sourceCardInstanceId)) return source;
    const automaticAmount = Math.min(remaining, source.available);
    remaining -= automaticAmount;
    return { ...source, automaticAmount };
  });
}

/** Only compulsory sources extend paths whose existing payment has no optional choice. */
export function corpAutomaticIceRezCreditsAvailable(state: GameState): number {
  const total = corpIceRezPaymentSources(state).reduce(
    (sum, source) => sum + (source.automaticAmount ?? 0),
    0,
  );
  if (!Number.isSafeInteger(total))
    throw new Error("corp_ice_rez_credit_total_invalid");
  return total;
}

export function corpIceRezPaymentRequiresChoice(
  quote: CorpIceRezPaymentQuote,
): boolean {
  const automatic = corpIceRezPaymentBalance(quote, []);
  if (!automatic) throw new Error("corp_ice_rez_automatic_payment_invalid");
  return (
    automatic.regularCredits > 0 &&
    quote.sources.some((source) => source.automaticAmount === undefined)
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
    // Reserve projections outside a run use rez_card. The installed ICE
    // and its server must still be bound below before any funds are quoted.
    (action.type !== "rez_ice" && action.type !== "rez_card") ||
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

  const creditCost = actionCreditCost(action);
  if (
    !Number.isSafeInteger(creditCost) ||
    creditCost < 0 ||
    !Number.isSafeInteger(state.corp.credits) ||
    state.corp.credits < 0
  )
    throw new Error("corp_ice_rez_payment_cost_invalid");
  const sources = corpIceRezPaymentSources(state, creditCost);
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
  const playCost = actionCreditCost(action);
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
