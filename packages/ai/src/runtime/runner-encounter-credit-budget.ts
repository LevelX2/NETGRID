import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";

import {
  type RunnerRunPathCreditBudget,
  visibleRunnerRunPathCreditBudgetForRig,
} from "../visible-run-analysis";
import {
  eligibleStealthPaymentSources,
  runnerBreakerRequiresStealthCredits,
} from "../run-analysis/stealth-credit-payment";
import { actionCreditCost } from "./action-cost";
import { breakerIdForEncounterAction } from "./encounter-action";
import { serverBlocksStealthBitPayments } from "./server-target";
import {
  fundRunnerRunPathPayment,
  runnerPaymentSupportBudgetForRig,
  visibleRunnerRunOnlyCredits,
} from "../run-analysis/visible-run-credit-budget";

type EncounterCreditBudget = Omit<
  RunnerRunPathCreditBudget,
  "runOnlyCredits" | "traceEligibleCredits"
> & {
  runOnlyCredits?: number;
};

type MutableEncounterCreditBudget = Omit<
  Required<RunnerRunPathCreditBudget>,
  | "hostedIcebreakerCreditsByBreakerInstanceId"
  | "stealthCreditsBySourceId"
  | "stealthCreditSourceConstraints"
  | "paymentSupportSources"
  | "paymentSupportLiquidCredits"
  | "paymentSupportCreditsGained"
  | "traceEligibleCredits"
  | "runOnlyCredits"
> & {
  stealthCreditSourceConstraints?: NonNullable<
    RunnerRunPathCreditBudget["stealthCreditSourceConstraints"]
  >;
  paymentSupportSources?: NonNullable<
    RunnerRunPathCreditBudget["paymentSupportSources"]
  >;
  paymentSupportLiquidCredits?: number;
  paymentSupportCreditsGained?: number;
  hostedIcebreakerCreditsByBreakerInstanceId: Record<string, number>;
  stealthCreditsBySourceId: Record<string, number>;
  runOnlyCredits: number;
};

export type RunnerEncounterPaymentProjection = {
  affordable: boolean;
  totalCost: number;
  cashCost: number;
  restrictedSpent: number;
  creditsAfterPayment: number;
  budget: MutableEncounterCreditBudget;
};

export function runnerEncounterCreditBudgetForInput(
  input: AiDecisionInput,
): MutableEncounterCreditBudget {
  const visiblePools = visibleRunnerRunPathCreditBudgetForRig(
    input.playerView.own.rig ?? [],
  );
  const attackedServer = input.playerView.servers.find(
    (server) => server.id === input.playerView.run?.attackedServerId,
  );
  const excludeStealthCredits = serverBlocksStealthBitPayments(attackedServer);
  return {
    credits: normalizeCreditAmount(input.playerView.own.credits),
    ...runnerPaymentSupportBudgetForRig(
      input.playerView.own.credits,
      input.playerView.own.rig ?? [],
    ),
    runOnlyCredits: visibleRunnerRunOnlyCredits(input.playerView.run),
    icebreakerCredits: visiblePools.icebreakerCredits,
    nonNoisyIcebreakerCredits: excludeStealthCredits
      ? visiblePools.nonStealthNonNoisyIcebreakerCredits
      : visiblePools.nonNoisyIcebreakerCredits,
    nonStealthNonNoisyIcebreakerCredits:
      visiblePools.nonStealthNonNoisyIcebreakerCredits,
    killerCredits: visiblePools.killerCredits,
    stealthNonNoisyIcebreakerCredits: excludeStealthCredits
      ? 0
      : visiblePools.stealthNonNoisyIcebreakerCredits,
    stealthCreditsBySourceId: excludeStealthCredits
      ? {}
      : { ...visiblePools.stealthCreditsBySourceId },
    stealthCreditSourceConstraints: visiblePools.stealthCreditSourceConstraints,
    hostedIcebreakerCreditsByBreakerInstanceId: {
      ...visiblePools.hostedIcebreakerCreditsByBreakerInstanceId,
    },
  };
}

export function runnerEncounterPaymentForAction(
  input: AiDecisionInput,
  action: LegalAction,
): RunnerEncounterPaymentProjection {
  return spendRunnerEncounterActionCost({
    input,
    action,
    budget: runnerEncounterCreditBudgetForInput(input),
    cost: actionCreditCost(action),
  });
}

export function runnerEncounterPaymentForActions(
  input: AiDecisionInput,
  actions: readonly LegalAction[],
): RunnerEncounterPaymentProjection {
  let budget = runnerEncounterCreditBudgetForInput(input);
  let totalCost = 0;
  let cashCost = 0;
  let restrictedSpent = 0;
  let affordable = true;
  for (const action of actions) {
    const payment = spendRunnerEncounterActionCost({
      input,
      action,
      budget,
      cost: actionCreditCost(action),
    });
    budget = payment.budget;
    totalCost += payment.totalCost;
    cashCost += payment.cashCost;
    restrictedSpent += payment.restrictedSpent;
    affordable &&= payment.affordable;
  }
  return {
    affordable,
    totalCost,
    cashCost,
    restrictedSpent,
    creditsAfterPayment: budget.credits,
    budget,
  };
}

export function spendRunnerEncounterGeneralCost(
  budget: EncounterCreditBudget,
  cost: number,
): RunnerEncounterPaymentProjection {
  const nextBudget = normalizeBudget(budget);
  const totalCost = normalizeCreditAmount(cost);
  fundRunnerRunPathPayment(nextBudget, totalCost);
  let remaining = totalCost;
  const runOnlySpent = Math.min(nextBudget.runOnlyCredits, remaining);
  nextBudget.runOnlyCredits -= runOnlySpent;
  remaining -= runOnlySpent;
  const cashCost = Math.min(nextBudget.credits, remaining);
  nextBudget.credits -= cashCost;
  remaining -= cashCost;
  return {
    affordable: remaining === 0,
    totalCost,
    cashCost,
    restrictedSpent: runOnlySpent,
    creditsAfterPayment: nextBudget.credits,
    budget: nextBudget,
  };
}

/** A loss affects actual general money; it cannot spend run-only pools or
 * activate optional payment-support income. */
export function loseRunnerEncounterCredits(
  budget: EncounterCreditBudget,
  amount: number,
): MutableEncounterCreditBudget {
  const next = normalizeBudget(budget);
  next.credits = Math.max(0, next.credits - normalizeCreditAmount(amount));
  if (next.paymentSupportLiquidCredits !== undefined)
    next.paymentSupportLiquidCredits = Math.min(
      next.paymentSupportLiquidCredits,
      next.credits,
    );
  return next;
}

export function spendRunnerEncounterActionCost(params: {
  input: AiDecisionInput;
  action: LegalAction;
  budget: EncounterCreditBudget;
  cost: number;
}): RunnerEncounterPaymentProjection {
  return spendRunnerEncounterBreakerCost({
    input: params.input,
    breakerId: breakerIdForEncounterAction(params.action),
    budget: params.budget,
    cost: params.cost,
    actionType: params.action.type,
  });
}

export function spendRunnerEncounterBreakerCost(params: {
  input: AiDecisionInput;
  breakerId: string | undefined;
  budget: EncounterCreditBudget;
  cost: number;
  actionType?: LegalAction["type"];
}): RunnerEncounterPaymentProjection {
  const budget = normalizeBudget(params.budget);
  const totalCost = normalizeCreditAmount(params.cost);
  const payingBreaker = params.breakerId
    ? encounterBreakerForId(params.input, params.breakerId)
    : undefined;
  if (
    payingBreaker &&
    runnerBreakerRequiresStealthCredits(payingBreaker.definitionId)
  ) {
    let remaining = totalCost;
    for (const id of eligibleStealthPaymentSources(
      budget,
      payingBreaker.instanceId,
      payingBreaker.subtypes ?? [],
    )) {
      const spent = Math.min(
        budget.stealthCreditsBySourceId[id] ?? 0,
        remaining,
      );
      budget.stealthCreditsBySourceId[id] =
        (budget.stealthCreditsBySourceId[id] ?? 0) - spent;
      budget.stealthNonNoisyIcebreakerCredits -= spent;
      budget.nonNoisyIcebreakerCredits -= spent;
      remaining -= spent;
    }
    return {
      affordable: remaining === 0,
      totalCost,
      cashCost: 0,
      restrictedSpent: totalCost - remaining,
      creditsAfterPayment: budget.credits,
      budget,
    };
  }
  fundRunnerRunPathPayment(budget, totalCost);
  let remaining = totalCost;
  let restrictedSpent = 0;
  const runOnlySpent = Math.min(budget.runOnlyCredits, remaining);
  budget.runOnlyCredits -= runOnlySpent;
  remaining -= runOnlySpent;
  restrictedSpent += runOnlySpent;
  const breaker = params.breakerId
    ? encounterBreakerForId(params.input, params.breakerId)
    : undefined;
  if (
    breaker &&
    (params.actionType === undefined ||
      params.actionType === "break_subroutine" ||
      params.actionType === "pump_breaker")
  ) {
    const hostedCredits = Math.min(
      budget.hostedIcebreakerCreditsByBreakerInstanceId[
        params.breakerId ?? ""
      ] ?? 0,
      remaining,
    );
    if (params.breakerId) {
      budget.hostedIcebreakerCreditsByBreakerInstanceId[params.breakerId] =
        Math.max(
          0,
          (budget.hostedIcebreakerCreditsByBreakerInstanceId[
            params.breakerId
          ] ?? 0) - hostedCredits,
        );
    }
    remaining -= hostedCredits;
    restrictedSpent += hostedCredits;
    const spendRestricted = (key: "icebreakerCredits" | "killerCredits") => {
      const spent = Math.min(budget[key], remaining);
      budget[key] -= spent;
      remaining -= spent;
      restrictedSpent += spent;
    };
    if (breakerHasSubtype(breaker, "killer")) spendRestricted("killerCredits");
    {
      spendStealthAndNonNoisyCredits(
        budget,
        breaker,
        () => remaining,
        (spent) => {
          remaining -= spent;
          restrictedSpent += spent;
        },
      );
    }
    spendRestricted("icebreakerCredits");
  }
  const cashCost = Math.min(budget.credits, remaining);
  budget.credits -= cashCost;
  remaining -= cashCost;
  return {
    affordable: remaining === 0,
    totalCost,
    cashCost,
    restrictedSpent,
    creditsAfterPayment: budget.credits,
    budget,
  };
}

function encounterBreakerForId(
  input: AiDecisionInput,
  breakerId: string,
): VisibleCard | undefined {
  return (input.playerView.own.rig ?? []).find(
    (card) => card.instanceId === breakerId,
  );
}

function normalizeBudget(
  budget: EncounterCreditBudget,
): MutableEncounterCreditBudget {
  return {
    credits: normalizeCreditAmount(budget.credits),
    ...(budget.stealthCreditSourceConstraints
      ? {
          stealthCreditSourceConstraints: budget.stealthCreditSourceConstraints,
        }
      : {}),
    ...(budget.paymentSupportSources
      ? {
          paymentSupportSources: budget.paymentSupportSources.map((source) => ({
            ...source,
          })),
          ...(budget.paymentSupportLiquidCredits !== undefined
            ? {
                paymentSupportLiquidCredits: budget.paymentSupportLiquidCredits,
              }
            : {}),
          ...(budget.paymentSupportCreditsGained !== undefined
            ? {
                paymentSupportCreditsGained: budget.paymentSupportCreditsGained,
              }
            : {}),
        }
      : {}),
    runOnlyCredits: normalizeCreditAmount(budget.runOnlyCredits ?? 0),
    icebreakerCredits: normalizeCreditAmount(budget.icebreakerCredits ?? 0),
    nonNoisyIcebreakerCredits: normalizeCreditAmount(
      budget.nonNoisyIcebreakerCredits ?? 0,
    ),
    nonStealthNonNoisyIcebreakerCredits: normalizeCreditAmount(
      budget.nonStealthNonNoisyIcebreakerCredits ??
        Math.max(
          0,
          normalizeCreditAmount(budget.nonNoisyIcebreakerCredits ?? 0) -
            totalStealthCredits(budget.stealthCreditsBySourceId ?? {}),
        ),
    ),
    killerCredits: normalizeCreditAmount(budget.killerCredits ?? 0),
    stealthNonNoisyIcebreakerCredits: normalizeCreditAmount(
      budget.stealthNonNoisyIcebreakerCredits ?? 0,
    ),
    stealthCreditsBySourceId: Object.fromEntries(
      Object.entries(budget.stealthCreditsBySourceId ?? {}).map(
        ([sourceId, amount]) => [sourceId, normalizeCreditAmount(amount)],
      ),
    ),
    hostedIcebreakerCreditsByBreakerInstanceId: Object.fromEntries(
      Object.entries(
        budget.hostedIcebreakerCreditsByBreakerInstanceId ?? {},
      ).map(([breakerId, amount]) => [
        breakerId,
        normalizeCreditAmount(amount),
      ]),
    ),
  };
}

function spendStealthAndNonNoisyCredits(
  budget: MutableEncounterCreditBudget,
  breaker: VisibleCard,
  remaining: () => number,
  recordSpend: (spent: number) => void,
): void {
  const ordinarySpent = breakerHasSubtype(breaker, "noisy")
    ? 0
    : Math.min(budget.nonStealthNonNoisyIcebreakerCredits, remaining());
  budget.nonStealthNonNoisyIcebreakerCredits -= ordinarySpent;
  budget.nonNoisyIcebreakerCredits -= ordinarySpent;
  recordSpend(ordinarySpent);
  let stillNeeded = remaining();
  for (const sourceId of eligibleStealthPaymentSources(
    budget,
    breaker.instanceId,
    breaker.subtypes ?? [],
  )) {
    const spent = Math.min(
      budget.stealthCreditsBySourceId[sourceId] ?? 0,
      stillNeeded,
    );
    budget.stealthCreditsBySourceId[sourceId] =
      (budget.stealthCreditsBySourceId[sourceId] ?? 0) - spent;
    budget.stealthNonNoisyIcebreakerCredits -= spent;
    budget.nonNoisyIcebreakerCredits -= spent;
    recordSpend(spent);
    stillNeeded -= spent;
    if (stillNeeded === 0) break;
  }
}

function totalStealthCredits(
  sources: Readonly<Record<string, number>>,
): number {
  return Object.values(sources).reduce(
    (sum, amount) => sum + normalizeCreditAmount(amount),
    0,
  );
}

function breakerHasSubtype(breaker: VisibleCard, subtype: string): boolean {
  return (breaker.subtypes ?? []).some(
    (candidate) => subtypeKey(candidate) === subtype,
  );
}

function subtypeKey(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeCreditAmount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
