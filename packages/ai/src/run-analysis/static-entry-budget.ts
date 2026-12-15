import type { MaintenanceEntryFacts, VisibleCard } from "@netgrid/shared";
import {
  cloneRunnerRunPathCreditBudget,
  normalizeRunnerRunPathCreditBudget,
  runnerGeneralCreditsAfterCompletedPath,
  runnerRunPathCreditBudgetWithVisiblePools,
  spendGeneralCredits,
  staticBreakerPaymentAlternatives,
} from "./visible-run-credit-budget";
import type { MutableRunnerRunPathCreditBudget } from "./visible-run-analysis-contracts";

export type StaticEntryBudgetAssessment =
  | { complete: false; reason: string }
  | {
      complete: true;
      condition: "same_prepared_board_rig_and_cash_no_intervening_actions";
      futureRunnerActions: "not_evaluated";
      profiles: Array<{
        kind: "current" | "fixed_rez";
        rezIceInstanceId: string | null;
        additionalRezCredits: number;
        frames: Array<{
          horizon: "current" | "next_runner_turn";
          status: "conditionally_reachable" | "blocked_in_static_model";
          maximumRemainingNormalCredits: number | null;
          /** Complete supported payment/hand frontier, never one best path. */
          frontier: Array<{
            normalCredits: number;
            remainingHandCount: number;
          }>;
        }>;
      }>;
    };
const LIMIT = 8192;
type Path = {
  budget: MutableRunnerRunPathCreditBudget;
  hand: number;
  nextNoBreak: boolean;
};
const key = (p: Path) => JSON.stringify([p.hand, p.budget, p.nextNoBreak]);
const bits = (mask: number) => {
  let count = 0;
  for (; mask; mask &= mask - 1) count++;
  return count;
};
/** Mixed fixed pump options are priced completely, not by one greedy option.
 * All are encounter-only, with the same Engine-certified payment eligibility. */
function minimumStaticPumpCredits(
  gap: number,
  pumps: Array<{ creditCost: number; strengthGain: number }>,
): number | null | "limit" {
  if (gap === 0) return 0;
  if (!pumps.length) return null;
  if (gap > 128) return "limit";
  const costs = Array<number>(gap + 1).fill(Infinity);
  costs[0] = 0;
  for (let strength = 0; strength < gap; strength++) {
    if (!Number.isFinite(costs[strength])) continue;
    for (const p of pumps) {
      const next = Math.min(gap, strength + p.strengthGain);
      const cost = costs[strength]! + p.creditCost;
      if (!Number.isSafeInteger(cost)) return "limit";
      costs[next] = Math.min(costs[next]!, cost);
    }
  }
  return Number.isFinite(costs[gap]) ? costs[gap]! : null;
}

/** Shared visible Run/ledger model; no private hand identities, action choice
 * or extra strategy authority. Every group/partial break and pool allocation
 * of the explicitly closed domain is retained. Unbroken fixed damage is an
 * alternative only while the public remaining hand can survive it. */
export function assessStaticEntryBudget(
  facts: MaintenanceEntryFacts,
  visibleRig: readonly VisibleCard[],
  normalCredits: number,
): StaticEntryBudgetAssessment {
  if (!facts.complete) return { complete: false, reason: facts.reason };
  if (!Number.isSafeInteger(normalCredits + facts.badPublicityCredits))
    return { complete: false, reason: "static_entry_arithmetic_limit" };
  const profiles: Extract<
    StaticEntryBudgetAssessment,
    { complete: true }
  >["profiles"] = [];
  for (const profile of facts.profiles) {
    const frames: (typeof profiles)[number]["frames"] = [];
    for (const horizon of ["current", "next_runner_turn"] as const) {
      const initial = runnerRunPathCreditBudgetWithVisiblePools(
        normalCredits + facts.badPublicityCredits,
        visibleRig,
        { liquidCredits: normalCredits, creditPoolHorizon: horizon },
      );
      if (
        [
          initial.credits,
          initial.traceEligibleCredits,
          initial.icebreakerCredits,
          initial.nonNoisyIcebreakerCredits,
          initial.killerCredits,
          ...Object.values(initial.stealthCreditsBySourceId ?? {}),
        ].some((n) => n !== undefined && (!Number.isSafeInteger(n) || n < 0))
      )
        return { complete: false, reason: "static_entry_arithmetic_limit" };
      let paths: Path[] = [
        {
          budget: normalizeRunnerRunPathCreditBudget(initial),
          hand: facts.runnerHandCount,
          nextNoBreak: false,
        },
      ];
      for (const ice of facts.ice) {
        if (!ice.currentRezzed && ice.instanceId !== profile.rezIceInstanceId)
          continue;
        if (ice.breakers.length > 30)
          return { complete: false, reason: "static_breaker_domain_limit" };
        const pumps = ice.breakers.map((b) =>
          minimumStaticPumpCredits(
            Math.max(0, ice.runQuote.effectiveStrength - b.effectiveStrength),
            b.pumps,
          ),
        );
        if (pumps.includes("limit"))
          return { complete: false, reason: "static_strength_domain_limit" };
        // The pending marker is consumed by an actual encounter only. Skipped
        // unrezzed layers above cannot consume it; the final marker has no
        // invented future encounter in this bounded fort.
        const queue = paths.map((p) => ({
          ...p,
          nextNoBreak: false,
          breaksLocked: p.nextNoBreak,
          mask: 0,
          pumped: 0,
        }));
        const seen = new Set<string>(),
          exits = new Map<string, Path>();
        for (let index = 0; index < queue.length; index++) {
          const current = queue[index]!;
          const stateKey = JSON.stringify([
            current.mask,
            current.pumped,
            current.breaksLocked,
            key(current),
          ]);
          if (seen.has(stateKey)) continue;
          seen.add(stateKey);
          if (seen.size > LIMIT || queue.length > LIMIT * 4)
            return { complete: false, reason: "static_entry_frontier_limit" };
          let blocked = false,
            damage = 0,
            pay = 0,
            remainingHand = current.hand,
            hiddenDamageResponse = false,
            nextNoBreak = false;
          ice.runQuote.subroutines.forEach((s, i) => {
            if (current.mask & (1 << i)) return;
            if (s.type === "end_the_run") blocked = true;
            else if (s.type === "do_damage") {
              // The normative damage replacement owner can offer a response
              // from a nonempty private grip to preventable lethal damage. Its
              // absence must never be inferred from the Corp's public hand
              // count. The Engine skips that window for unpreventable damage;
              // omitted legacy flags retain its preventable default.
              if (
                s.preventable !== false &&
                s.amount! > remainingHand &&
                remainingHand > 0
              )
                hiddenDamageResponse = true;
              remainingHand = Math.max(0, remainingHand - s.amount!);
              damage += s.amount!;
            } else if (s.type === "end_the_run_unless_runner_pays")
              pay += s.amount!;
            else if (s.type === "set_next_encounter_no_break_subroutines")
              nextNoBreak = true;
          });
          if (!Number.isSafeInteger(pay) || !Number.isSafeInteger(damage))
            return { complete: false, reason: "static_entry_arithmetic_limit" };
          if (!blocked && pay <= current.budget.credits && hiddenDamageResponse)
            return {
              complete: false,
              reason: "hidden_hand_damage_replacement_not_evaluated",
            };
          if (
            !blocked &&
            damage <= current.hand &&
            pay <= current.budget.credits
          ) {
            const budget = cloneRunnerRunPathCreditBudget(current.budget);
            spendGeneralCredits(budget, pay, false);
            const exit = { budget, hand: current.hand - damage, nextNoBreak };
            exits.set(key(exit), exit);
          }
          if (current.breaksLocked) continue;
          for (const [bIndex, b] of ice.breakers.entries()) {
            const pump = pumps[bIndex];
            if (pump === null || pump === "limit") continue;
            for (const option of b.breaks) {
              const available =
                option.indexes.reduce((mask, i) => mask | (1 << i), 0) &
                ~current.mask;
              for (
                let subset = available;
                subset;
                subset = (subset - 1) & available
              ) {
                if (bits(subset) > option.maximumSubroutinesPerUse) continue;
                const cost =
                  option.creditCost +
                  (current.pumped & (1 << bIndex) ? 0 : pump!);
                if (!Number.isSafeInteger(cost))
                  return {
                    complete: false,
                    reason: "static_entry_arithmetic_limit",
                  };
                const payments = staticBreakerPaymentAlternatives(
                  current.budget,
                  cost,
                  { breakerSubtypes: b.subtypes },
                );
                if (!payments.complete) return payments;
                for (const budget of payments.budgets)
                  queue.push({
                    ...current,
                    budget,
                    hand: current.hand,
                    mask: current.mask | subset,
                    pumped: current.pumped | (1 << bIndex),
                  });
              }
            }
          }
        }
        paths = [...exits.values()];
      }
      const frontier = paths.map((p) => ({
        normalCredits: runnerGeneralCreditsAfterCompletedPath(p.budget),
        remainingHandCount: p.hand,
      }));
      frames.push({
        horizon,
        status: paths.length
          ? "conditionally_reachable"
          : "blocked_in_static_model",
        maximumRemainingNormalCredits: paths.length
          ? Math.max(...frontier.map((p) => p.normalCredits))
          : null,
        frontier,
      });
    }
    profiles.push({ ...profile, frames });
  }
  return {
    complete: true,
    condition: facts.condition,
    futureRunnerActions: "not_evaluated",
    profiles,
  };
}
