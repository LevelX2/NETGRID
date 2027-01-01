import type { LegalAction } from "@netgrid/shared";

type PricedAction = Pick<LegalAction, "costs">;

export function actionClickCost(action: PricedAction): number {
  return action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0);
}

export function actionCreditCost(action: PricedAction): number {
  return action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0);
}
