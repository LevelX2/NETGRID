import {
  runnerMaintenancePayment,
  type GameState,
  type LegalAction,
  type RunnerMaintenanceFundingOption,
} from "@netgrid/shared";
import {
  maintenanceRepairActions,
  executeMaintenanceAction,
} from "../access/maintenance-access-protection";
import { cloneGameStateForAction } from "../apply-action-state";
import { installationQuotePrivateBoundaryCrossed } from "../action-quote-projection";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";
export type MaintenanceRestoredFunctionQuoter = (
  before: GameState,
  repair: LegalAction,
  paid: GameState,
) => RunnerMaintenanceFundingOption["derez"];
/** Bounded native repair prefixes. Internal offers never leave this producer. */
export function maintenanceFundingPreparations(
  prepared: GameState,
  sourceId: string,
  alreadyFunded: ReadonlySet<string>,
  quoteFunction: MaintenanceRestoredFunctionQuoter | undefined,
):
  | { complete: true; options: RunnerMaintenanceFundingOption[] }
  | {
      complete: false;
      reason: "repair_response_required" | "preparation_budget_exhausted";
    } {
  const options: RunnerMaintenanceFundingOption[] = [];
  let visits = 0,
    interrupted = false,
    exhausted = false;
  type Step = { before: GameState; action: LegalAction };
  function visit(
    current: GameState,
    path: Step[],
    funding: number,
    cost: { clicks: number; credits: number; poolCredits: number },
  ) {
    if (
      path.length >= 3 ||
      current.runner.clicks === 0 ||
      current.pendingChoice ||
      current.eventModificationWindow ||
      current.winner ||
      current.pendingNormalMaintenanceRewards?.remaining.length
    )
      return;
    for (const repair of maintenanceRepairActions(current)) {
      if (path.some((s) => s.action.source === repair.source)) continue;
      if (++visits > 64) {
        exhausted = true;
        return;
      }
      const paid = cloneGameStateForAction(current);
      if (!executeMaintenanceAction(paid, structuredClone(repair)))
        throw Error("maintenance_funding_prefix_unbound");
      if (
        paid.pendingChoice ||
        paid.eventModificationWindow ||
        paid.winner ||
        installationQuotePrivateBoundaryCrossed(current, paid, repair.source)
      ) {
        interrupted = true;
        return;
      }
      const payment = runnerMaintenancePayment(repair),
        gross = repair.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
      const nextCost = {
        clicks:
          cost.clicks + repair.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
        credits: cost.credits + gross,
        poolCredits: cost.poolCredits + (payment ? payment.poolCredits : gross),
      };
      const nextFunding =
        funding +
        (payment?.sources
          .filter((s) => s.sourceCardId === sourceId)
          .reduce((n, s) => n + s.amount, 0) ?? 0);
      const next = [...path, { before: current, action: repair }];
      if (nextFunding > 0) {
        const board = visibleRunnerRunContinuationBoard(paid);
        for (const step of next) {
          // Individually funded receivers can still need the new pool together:
          // the native paid prefix proves their shared consumption.
          if (next.length === 1 && alreadyFunded.has(step.action.source))
            continue;
          const derez = quoteFunction?.(step.before, step.action, paid);
          options.push({
            boardStateVersion: paid.stateVersion,
            targetCardId: step.action.source,
            repairTargetIds: next.map((s) => s.action.source),
            fundingSourceCredits: nextFunding,
            repairCost: nextCost,
            prepared: board,
            clicksAfterPreparation: paid.runner.clicks,
            ...(derez ? { derez } : {}),
          });
        }
      }
      visit(paid, next, nextFunding, nextCost);
      if (interrupted || exhausted) return;
    }
  }
  visit(prepared, [], 0, { clicks: 0, credits: 0, poolCredits: 0 });
  return exhausted
    ? { complete: false, reason: "preparation_budget_exhausted" }
    : interrupted
      ? { complete: false, reason: "repair_response_required" }
      : { complete: true, options };
}
