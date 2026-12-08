import { runnerMaintenancePayment, type GameState } from "@netgrid/shared";
import type { RunnerMaintenanceDiscountOption } from "@netgrid/shared";
import {
  maintenanceRepairActions,
  executeMaintenanceAction,
} from "../access/maintenance-access-protection";
import { cloneGameStateForAction } from "../apply-action-state";
import { installationQuotePrivateBoundaryCrossed } from "../action-quote-projection";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Compare real paid normal-repair prefixes with and without the new source.
 * No later activation, hidden draw, future action or repeated-use income is asserted. */
export function maintenanceDiscountPreparations(
  before: GameState,
  installed: GameState,
) {
  const options: RunnerMaintenanceDiscountOption[] = [];
  let visits = 0;
  let interrupted = false;
  let exhausted = false;
  function visit(
    current: GameState,
    baseline: GameState,
    targets: string[],
    cost: { clicks: number; credits: number; poolCredits: number },
  ) {
    if (
      targets.length >= 3 ||
      current.runner.clicks === 0 ||
      current.pendingNormalMaintenanceRewards?.remaining.length
    )
      return;
    for (const repair of maintenanceRepairActions(current)) {
      if (targets.includes(repair.source)) continue;
      if (++visits > 64) {
        exhausted = true;
        return;
      }
      const ordinary = maintenanceRepairActions(baseline)
        .filter((a) => a.source === repair.source)
        .sort(
          (a, b) =>
            (runnerMaintenancePayment(a)?.poolCredits ??
              a.costs.reduce((n, c) => n + (c.credits ?? 0), 0)) -
            (runnerMaintenancePayment(b)?.poolCredits ??
              b.costs.reduce((n, c) => n + (c.credits ?? 0), 0)),
        )[0];
      // An unavailable baseline offers no proved native price/completion.
      if (!ordinary) continue;
      const paid = cloneGameStateForAction(current),
        normal = cloneGameStateForAction(baseline);
      if (
        !executeMaintenanceAction(paid, structuredClone(repair)) ||
        !executeMaintenanceAction(normal, structuredClone(ordinary))
      )
        throw Error("maintenance_discount_prefix_unbound");
      if (
        [paid, normal].some(
          (s) =>
            s.pendingChoice ||
            s.eventModificationWindow ||
            s.winner ||
            s.pendingNormalMaintenanceRewards?.remaining.length,
        ) ||
        installationQuotePrivateBoundaryCrossed(current, paid, repair.source) ||
        installationQuotePrivateBoundaryCrossed(
          baseline,
          normal,
          ordinary.source,
        )
      ) {
        interrupted = true;
        return;
      }
      const credits = repair.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
      const nextCost = {
        clicks:
          cost.clicks + repair.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
        credits: cost.credits + credits,
        poolCredits:
          cost.poolCredits +
          (runnerMaintenancePayment(repair)?.poolCredits ?? credits),
      };
      const next = [...targets, repair.source];
      const saved =
        before.runner.credits -
        normal.runner.credits -
        (installed.runner.credits - paid.runner.credits);
      if (saved > 0)
        options.push({
          boardStateVersion: paid.stateVersion,
          repairTargetIds: next,
          creditsSaved: saved,
          repairCost: nextCost,
          prepared: visibleRunnerRunContinuationBoard(paid),
          clicksAfterPreparation: paid.runner.clicks,
        });
      visit(paid, normal, next, nextCost);
      if (interrupted || exhausted) return;
    }
  }
  visit(installed, before, [], { clicks: 0, credits: 0, poolCredits: 0 });
  return exhausted
    ? {
        complete: false as const,
        reason: "preparation_budget_exhausted" as const,
      }
    : interrupted
      ? {
          complete: false as const,
          reason: "repair_response_required" as const,
        }
      : { complete: true as const, options };
}
