import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type {
  CardDefinitionId,
  GameState,
  LegalAction,
  PlayerView,
} from "@netgrid/shared";
import { corpGeneralCreditAvailability } from "./corp-general-credit-availability";

export function corpOperationSurcharge(state: GameState) {
  const sources: CardDefinitionId[] = [];
  for (const id of state.runner.rig.resources.slice().sort()) {
    const card = state.cardInstances[id];
    if (card?.faceup && card.controller === "runner")
      sources.push(card.definitionId);
  }
  return surchargeForResources(sources);
}

/** Price a prospective operation using just the public resources on this board.
 * Only the actual offer can authorize a play or resolve a payment. */
export function visibleCorpOperationSurcharge(
  view: Pick<PlayerView, "side" | "opponent">,
) {
  if (view.side !== "corp") throw Error("corp_operation_surcharge_wrong_side");
  const sources: CardDefinitionId[] = [];
  for (const card of view.opponent.rig ?? []) {
    if (
      card.known &&
      card.faceup &&
      card.controller === "runner" &&
      card.type === "resource" &&
      card.definitionId !== undefined
    )
      sources.push(card.definitionId);
  }
  return surchargeForResources(sources).amount;
}

function surchargeForResources(resources: readonly CardDefinitionId[]) {
  let amount = 0;
  const definitionIds: CardDefinitionId[] = [];
  const sources: { definitionId: CardDefinitionId; amount: number }[] = [];
  const titles = new Set<string>();
  for (const id of resources) {
    const rule =
      cardImplementationForDefinitionId(id)?.runnerCorpOperationSurcharge;
    if (!rule) continue;
    if (!Number.isSafeInteger(rule.credits) || rule.credits < 1)
      throw Error("corp_operation_surcharge_invalid_rule");
    // Unique copies are cleared by the existing checkpoint; the quote binds the one active definition.
    const key = String(id);
    if (titles.has(key)) continue;
    titles.add(key);
    amount += rule.credits;
    definitionIds.push(id);
    sources.push({ definitionId: id, amount: rule.credits });
  }
  return { amount, definitionIds, sources };
}
export const corpOperationCreditAvailability = (state: GameState) =>
  Math.max(
    0,
    corpGeneralCreditAvailability(state) - corpOperationSurcharge(state).amount,
  );

export function bindCorpOperationSurchargeOffers(
  state: GameState,
  actions: LegalAction[],
): LegalAction[] {
  const current = corpOperationSurcharge(state);
  if (!current.amount) return actions;
  const available = corpGeneralCreditAvailability(state);
  return actions.flatMap((a) => {
    if (a.type !== "play_operation" || a.side !== "corp") return [a];
    const entry = a.costs[0];
    if (
      !entry ||
      typeof entry.credits !== "number" ||
      !Number.isSafeInteger(entry.credits)
    )
      throw Error("corp_operation_surcharge_base_offer_unbound");
    if (entry.credits + current.amount > available) return [];
    return [
      {
        ...a,
        costs: [
          { ...entry, credits: entry.credits + current.amount },
          ...a.costs.slice(1),
        ],
        payload: {
          ...a.payload,
          corpOperationSurchargeAmount: current.amount,
          corpOperationSurchargeBase: entry.credits,
          corpOperationSurchargeDefinitionIds: current.definitionIds.join(","),
        },
      },
    ];
  });
}
export function assertCorpOperationSurchargeOffer(
  state: GameState,
  action: LegalAction,
) {
  const current = corpOperationSurcharge(state);
  const p = action.payload;
  if (!current.amount) {
    if (p?.corpOperationSurchargeAmount !== undefined)
      throw Error("corp_operation_surcharge_stale");
    return current;
  }
  if (
    p?.corpOperationSurchargeAmount !== current.amount ||
    p?.corpOperationSurchargeDefinitionIds !==
      current.definitionIds.join(",") ||
    typeof p?.corpOperationSurchargeBase !== "number" ||
    !Number.isSafeInteger(p.corpOperationSurchargeBase) ||
    action.costs[0]?.credits !== p.corpOperationSurchargeBase + current.amount
  )
    throw Error("corp_operation_surcharge_offer_unbound");
  return current;
}
