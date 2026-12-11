import type {
  CardInstanceId,
  Cost,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { RuntimeIcebreakerAbility } from "../../ability-engine/icebreaker-abilities";
import {
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";

type SourceCost = RuntimeIcebreakerAbility["additionalCost"];

/** One bound source cost shared by single/group offers and paid continuations. */
export function breakerSourceCosts(
  cost: SourceCost,
  source: CardInstanceId,
): Cost[] {
  if (!cost) return [];
  return cost.kind === "enter_maintenance"
    ? [{ maintenanceSourceCardId: source }]
    : [{ trashInstalledCardId: source }];
}

export function canPayBreakerSourceCost(
  state: GameState,
  source: CardInstanceId,
  cost: SourceCost,
): boolean {
  if (!cost) return true;
  if (cost.kind === "enter_maintenance")
    return canPayMaintenanceEntryCost(state, source);
  const card = state.cardInstances[source];
  return (
    !!card &&
    card.owner === "runner" &&
    card.controller === "runner" &&
    card.maintenance !== true &&
    state.runner.rig.programs.includes(source)
  );
}

export function assertBreakerSourceCost(
  state: GameState,
  source: CardInstanceId | undefined,
  cost: SourceCost,
  action: LegalAction,
  paid = false,
): void {
  if (!cost) return;
  if (!source || cost.amount !== 1)
    throw Error("breaker_source_cost_binding_invalid");
  const expected = breakerSourceCosts(cost, source);
  const actual = action.costs.filter(
    (c) =>
      c.maintenanceSourceCardId !== undefined ||
      c.trashInstalledCardId !== undefined,
  );
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw Error("breaker_source_cost_binding_invalid");
  if (
    paid &&
    cost.kind === "trash_source" &&
    action.payload?.breakerTrashedAsCost !== true
  )
    throw Error("breaker_source_cost_receipt_missing");
  if (!paid && !canPayBreakerSourceCost(state, source, cost))
    throw Error("breaker_source_cost_unavailable");
}

/** Credits have already completed; the normal zone owner also releases hosts/MU. */
export function payBreakerSourceCost(
  state: GameState,
  source: CardInstanceId,
  cost: SourceCost,
  action: LegalAction,
  trash: (source: CardInstanceId, action: LegalAction) => void,
): void {
  assertBreakerSourceCost(state, source, cost, action);
  if (!cost) return;
  if (cost.kind === "enter_maintenance") {
    payMaintenanceEntryCost(state, source);
    action.payload = {
      ...action.payload,
      cardImplementationMaintenanceSourceCost: true,
      maintenanceSourceCardId: source,
    };
  } else {
    const selectedSubtype = state.cardInstances[source]?.selectedSubtype;
    if (selectedSubtype !== undefined)
      action.payload = {
        ...action.payload,
        breakerPaidSelectedSubtype: selectedSubtype,
      };
    trash(source, action);
    if (!state.runner.heap.includes(source))
      throw Error("breaker_source_trash_not_paid");
    action.payload = { ...action.payload, breakerTrashedAsCost: true };
  }
}
