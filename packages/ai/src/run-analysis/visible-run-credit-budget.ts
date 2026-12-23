import type {
  AiDecisionInput,
  CounterDisplay,
  CounterCreditUse,
  VisibleCard,
} from "@netgrid/shared";
import type {
  BreakAssessment,
  CreditPaymentProjection,
  MutableRunnerRunPathCreditBudget,
  RunnerRunPathCreditBudget,
  RunnerRunPathCreditBudgetInput,
} from "./visible-run-analysis-contracts";
import { subtypeKey } from "./visible-run-subtype-key";
import {
  breakerCreditUsesAllow,
  eligibleStealthPaymentSources,
  runnerBreakerRequiresStealthCredits,
} from "./stealth-credit-payment";

/** Current Engine pools usable for run payments, but never for Trace or access costs. */
export function visibleRunnerRunOnlyCredits(
  run: AiDecisionInput["playerView"]["run"],
): number {
  const badPublicity = run?.badPublicityCredits ?? 0;
  const temporary = run?.runnerRunTemporaryCredits;
  const remaining = temporary?.remaining ?? 0;
  if (
    !Number.isSafeInteger(badPublicity) ||
    badPublicity < 0 ||
    !Number.isSafeInteger(remaining) ||
    remaining < 0 ||
    (temporary && !temporary.sourceDefinitionId) ||
    !Number.isSafeInteger(badPublicity + remaining)
  )
    throw new Error("runner_current_run_invalid_run_only_credit_pool");
  return badPublicity + remaining;
}

export function runnerPaymentSupportBudgetForRig(
  liquidCredits: number,
  rigCards: readonly VisibleCard[],
): Pick<
  RunnerRunPathCreditBudget,
  "paymentSupportSources" | "paymentSupportLiquidCredits"
> {
  const sources = rigCards
    .filter((card) => card.known !== false)
    .flatMap((card) =>
      (card.runnerPaymentSupportAbilities ?? [])
        .filter(
          (ability) =>
            ability.timing === "runner_cost_penalty_support" &&
            ability.trashesSource &&
            ability.gainCredits > ability.creditCost,
        )
        .map((ability) => ({
          cardInstanceId: card.instanceId,
          sourceAbilityId: ability.sourceAbilityId,
          creditCost: ability.creditCost,
          gainCredits: ability.gainCredits,
        })),
    );
  return sources.length > 0
    ? {
        paymentSupportSources: sources,
        paymentSupportLiquidCredits: normalizeCreditAmount(liquidCredits),
      }
    : {};
}

/** Existential funding quote: withdraw once, before the first paid step.
 * The run owner must bind those withdrawals to actual Engine payment windows.
 * Multiple abilities on a trashed source are alternatives, never extra pools.
 */
export function fundRunnerRunPathPayment(
  budget: Pick<
    RunnerRunPathCreditBudget,
    | "credits"
    | "traceEligibleCredits"
    | "paymentSupportSources"
    | "paymentSupportLiquidCredits"
    | "paymentSupportCreditsGained"
  >,
  cost: number,
): void {
  if (cost <= 0 || !budget.paymentSupportSources?.length) return;
  if (budget.paymentSupportLiquidCredits === undefined)
    throw new Error("runner_payment_support_missing_liquid_credit_basis");
  let liquid = budget.paymentSupportLiquidCredits;
  const sources = budget.paymentSupportSources;
  for (const cardId of [
    ...new Set(sources.map((entry) => entry.cardInstanceId)),
  ].sort()) {
    const ability = sources
      .filter(
        (entry) =>
          entry.cardInstanceId === cardId && entry.creditCost <= liquid,
      )
      .sort(
        (a, b) =>
          b.gainCredits - b.creditCost - (a.gainCredits - a.creditCost) ||
          a.sourceAbilityId - b.sourceAbilityId,
      )[0];
    if (!ability) continue;
    const net = ability.gainCredits - ability.creditCost;
    liquid += net;
    budget.credits += net;
    if (budget.traceEligibleCredits !== undefined)
      budget.traceEligibleCredits += net;
    budget.paymentSupportCreditsGained =
      (budget.paymentSupportCreditsGained ?? 0) + net;
  }
  // The quoted sequence has passed its first payment window. Sources that
  // could not be activated there do not become a recurring source of money.
  budget.paymentSupportSources = [];
  budget.paymentSupportLiquidCredits = liquid;
}

export function runnerRunPathCreditBudgetWithVisiblePools(
  credits: number,
  rigCards: readonly VisibleCard[],
  options: {
    excludeStealthCredits?: boolean;
    liquidCredits?: number;
    creditPoolHorizon?: "current" | "next_runner_turn";
  } = {},
): RunnerRunPathCreditBudget {
  const rigBudget = visibleRunnerRunPathCreditBudgetForRig(rigCards, options);
  const stealthCreditsBySourceId = options.excludeStealthCredits
    ? {}
    : rigBudget.stealthCreditsBySourceId;
  const stealthNonNoisyIcebreakerCredits = options.excludeStealthCredits
    ? 0
    : rigBudget.stealthNonNoisyIcebreakerCredits;
  const nonNoisyIcebreakerCredits =
    rigBudget.nonStealthNonNoisyIcebreakerCredits +
    stealthNonNoisyIcebreakerCredits;
  return {
    credits: normalizeCreditAmount(credits),
    stealthCreditSourceConstraints: rigBudget.stealthCreditSourceConstraints,
    traceEligibleCredits: traceEligibleCreditAmount(
      normalizeCreditAmount(credits),
      options.liquidCredits,
    ),
    ...(options.liquidCredits !== undefined
      ? runnerPaymentSupportBudgetForRig(options.liquidCredits, rigCards)
      : {}),
    ...(rigBudget.icebreakerCredits > 0
      ? { icebreakerCredits: rigBudget.icebreakerCredits }
      : {}),
    ...(nonNoisyIcebreakerCredits > 0 ? { nonNoisyIcebreakerCredits } : {}),
    ...(rigBudget.nonStealthNonNoisyIcebreakerCredits > 0
      ? {
          nonStealthNonNoisyIcebreakerCredits:
            rigBudget.nonStealthNonNoisyIcebreakerCredits,
        }
      : {}),
    ...(rigBudget.killerCredits > 0
      ? { killerCredits: rigBudget.killerCredits }
      : {}),
    ...(stealthNonNoisyIcebreakerCredits > 0
      ? {
          stealthNonNoisyIcebreakerCredits,
        }
      : {}),
    ...(Object.keys(stealthCreditsBySourceId).length > 0
      ? { stealthCreditsBySourceId }
      : {}),
    ...(Object.keys(rigBudget.hostedIcebreakerCreditsByBreakerInstanceId)
      .length > 0
      ? {
          hostedIcebreakerCreditsByBreakerInstanceId:
            rigBudget.hostedIcebreakerCreditsByBreakerInstanceId,
        }
      : {}),
  };
}

export function visibleRunnerRunPathCreditBudgetForRig(
  rigCards: readonly VisibleCard[],
  options: { creditPoolHorizon?: "current" | "next_runner_turn" } = {},
): Omit<
  Required<RunnerRunPathCreditBudget>,
  | "runOnlyCredits"
  | "credits"
  | "traceEligibleCredits"
  | "paymentSupportSources"
  | "paymentSupportLiquidCredits"
  | "paymentSupportCreditsGained"
> {
  const budget = {
    icebreakerCredits: 0,
    nonNoisyIcebreakerCredits: 0,
    nonStealthNonNoisyIcebreakerCredits: 0,
    killerCredits: 0,
    stealthNonNoisyIcebreakerCredits: 0,
    stealthCreditSourceConstraints: {} as NonNullable<
      RunnerRunPathCreditBudget["stealthCreditSourceConstraints"]
    > as Record<
      string,
      NonNullable<
        RunnerRunPathCreditBudget["stealthCreditSourceConstraints"]
      >[string]
    >,
    stealthCreditsBySourceId: {} as Record<string, number>,
    hostedIcebreakerCreditsByBreakerInstanceId: {} as Record<string, number>,
  };
  for (const card of rigCards) {
    if (card.known === false) continue;
    for (const display of card.counterDisplays ?? []) {
      const use = runPathCreditPoolUse(display.creditPool?.uses ?? []);
      if (!use) continue;
      const quote = display.creditPool?.runStartQuote;
      if (
        quote &&
        (quote.sourceCardInstanceId !== card.instanceId ||
          quote.sourceDefinitionId !== card.definitionId)
      )
        throw new Error("runner_run_start_credit_quote_source_mismatch");
      const amount = visibleRunCreditPoolAmount(
        display,
        options.creditPoolHorizon,
      );
      if (amount <= 0) continue;
      const pool = display.creditPool!;
      const boundBreakers = pool.requireSelfBreakerForIcebreakerUse
        ? pool.requireHostedBreakerForIcebreakerUse
          ? []
          : [card.instanceId]
        : pool.requireHostedBreakerForIcebreakerUse
          ? rigCards
              .filter((candidate) => candidate.hostedOn === card.instanceId)
              .map((candidate) => candidate.instanceId)
          : undefined;
      if (card.subtypes?.some((subtype) => subtypeKey(subtype) === "stealth")) {
        const creditUses = (pool.uses ?? []).filter(
          (entry) =>
            entry === "using_icebreaker_during_run" ||
            entry === "using_icebreaker_during_run_non_noisy" ||
            entry === "using_killer_during_run",
        );
        if (
          boundBreakers ||
          creditUses.length !== 1 ||
          creditUses[0] !== "using_icebreaker_during_run_non_noisy" ||
          pool.expires === "run_end" ||
          !pool.refresh
        )
          budget.stealthCreditSourceConstraints[card.instanceId] = {
            ...(boundBreakers ? { breakerInstanceIds: boundBreakers } : {}),
            uses: creditUses,
            renewable: Boolean(pool.refresh),
            ...(pool.expires === "run_end"
              ? { expiresAtRunEnd: true as const }
              : {}),
          };
        budget.stealthCreditsBySourceId[card.instanceId] =
          (budget.stealthCreditsBySourceId[card.instanceId] ?? 0) + amount;
        budget.stealthNonNoisyIcebreakerCredits += amount;
        budget.nonNoisyIcebreakerCredits += amount;
        continue;
      }
      if (boundBreakers) {
        for (const id of boundBreakers) {
          const recipient = rigCards.find(
            (candidate) => candidate.instanceId === id,
          );
          if (
            !recipient ||
            !breakerCreditUsesAllow(pool.uses ?? [], recipient.subtypes ?? [])
          )
            continue;
          budget.hostedIcebreakerCreditsByBreakerInstanceId[id] =
            (budget.hostedIcebreakerCreditsByBreakerInstanceId[id] ?? 0) +
            amount;
        }
        continue;
      }
      budget[use] += amount;
      if (use === "nonNoisyIcebreakerCredits")
        budget.nonStealthNonNoisyIcebreakerCredits += amount;
    }
  }
  return budget;
}

/** Only an explicit future horizon may consume the Engine's public refill quote. */
function visibleRunCreditPoolAmount(
  display: CounterDisplay,
  horizon: "current" | "next_runner_turn" | undefined,
): number {
  const pool = display.creditPool;
  if (pool?.reserved) return 0;
  // This conditional result is emitted by the Engine only outside a run.
  // Active-run views carry actual counters, including an exhausted zero.
  if (pool?.runStartQuote) {
    const quote = pool.runStartQuote;
    const validAccumulation =
      quote.assumption === "next_run_starts_with_accumulating_source_active" &&
      pool.refresh === undefined &&
      pool.expires === undefined &&
      pool.capacity === undefined &&
      Number.isSafeInteger(quote.creditGain) &&
      quote.creditGain >= 0 &&
      quote.amount === display.amount + quote.creditGain;
    const validReset =
      quote.assumption === "next_run_starts_with_source_active" &&
      pool.expires === "run_end" &&
      pool.refresh?.timing === "run_start" &&
      pool.refresh.behavior === "reset_to_capacity" &&
      quote.amount === pool.capacity;
    if (
      (!validAccumulation && !validReset) ||
      !Number.isSafeInteger(quote.amount) ||
      quote.amount < 0
    )
      throw new Error("runner_run_start_credit_quote_invalid");
    return quote.amount;
  }
  if (pool?.refresh?.timing === "run_start")
    return normalizeCreditAmount(display.amount);
  if (horizon !== "next_runner_turn" || !pool?.refresh)
    return normalizeCreditAmount(display.amount);
  if (pool.refresh.behavior === "replace_spent_credits") {
    const pending = pool.refresh.pendingReplacement;
    if (
      pool.refresh.timing !== "start_of_runner_turn" ||
      !Number.isSafeInteger(pending) ||
      pending! < 0 ||
      !Number.isSafeInteger(display.amount) ||
      display.amount < 0
    )
      throw new Error(
        "runner_future_run_credit_pool_invalid_replacement_receipt",
      );
    return display.amount + pending!;
  }
  const capacity = pool.capacity;
  if (
    pool.refresh.timing !== "start_of_runner_turn" ||
    pool.refresh.behavior !== "refill_to_capacity_if_used" ||
    (pool.kind !== "restricted_credit" && pool.kind !== "recurring_credit") ||
    capacity === undefined ||
    !Number.isSafeInteger(capacity) ||
    capacity < 0 ||
    !Number.isSafeInteger(display.amount) ||
    display.amount < 0
  )
    throw new Error("runner_future_run_credit_pool_invalid_refresh_quote");
  return Math.max(display.amount, capacity);
}

export function runPathCreditPoolUse(
  uses: readonly CounterCreditUse[],
):
  | "icebreakerCredits"
  | "nonNoisyIcebreakerCredits"
  | "killerCredits"
  | undefined {
  if (uses.includes("using_icebreaker_during_run")) {
    return "icebreakerCredits";
  }
  if (uses.includes("using_icebreaker_during_run_non_noisy")) {
    return "nonNoisyIcebreakerCredits";
  }
  if (uses.includes("using_killer_during_run")) return "killerCredits";
  return undefined;
}

/** Convert general-only encounter cash and its separate run pool into a total path ledger. */
export function runnerRunPathCreditBudgetAfterEncounter(
  budget: Omit<
    RunnerRunPathCreditBudget,
    "traceEligibleCredits" | "runOnlyCredits"
  > & { runOnlyCredits: number },
): RunnerRunPathCreditBudget {
  const { runOnlyCredits, ...generalBudget } = budget;
  const credits = generalBudget.credits + runOnlyCredits;
  if (
    ![generalBudget.credits, runOnlyCredits, credits].every(
      (amount) => Number.isSafeInteger(amount) && amount >= 0,
    )
  )
    throw new Error("runner_encounter_path_projection_invalid_credit_pool");
  return {
    ...generalBudget,
    credits,
    traceEligibleCredits: generalBudget.credits,
  };
}

/** Exact general remainder of a completed shared path; never infer it from its total pool. */
export function runnerGeneralCreditsAfterCompletedPath(
  budget: RunnerRunPathCreditBudget | undefined,
): number {
  const general = budget?.traceEligibleCredits;
  if (
    !budget ||
    !Number.isSafeInteger(budget.credits) ||
    general === undefined ||
    !Number.isSafeInteger(general) ||
    general < 0 ||
    general > budget.credits
  )
    throw new Error(
      "runner_completed_path_missing_valid_general_credit_ledger",
    );
  return general;
}

export function normalizeRunnerRunPathCreditBudget(
  budget: RunnerRunPathCreditBudgetInput,
): MutableRunnerRunPathCreditBudget {
  if (typeof budget === "number") {
    return {
      credits: normalizeCreditAmount(budget),
      traceEligibleCredits: normalizeCreditAmount(budget),
      icebreakerCredits: 0,
      nonNoisyIcebreakerCredits: 0,
      nonStealthNonNoisyIcebreakerCredits: 0,
      killerCredits: 0,
      stealthNonNoisyIcebreakerCredits: 0,
      stealthCreditsBySourceId: {},
      hostedIcebreakerCreditsByBreakerInstanceId: {},
    };
  }
  if ("runOnlyCredits" in budget)
    throw new Error("runner_encounter_budget_requires_run_path_projection");
  const stealthCreditsBySourceId = Object.fromEntries(
    Object.entries(budget.stealthCreditsBySourceId ?? {}).map(
      ([sourceId, amount]) => [sourceId, normalizeCreditAmount(amount)],
    ),
  );
  const stealthNonNoisyIcebreakerCredits = totalStealthCredits(
    stealthCreditsBySourceId,
  );
  const declaredStealthCredits = normalizeCreditAmount(
    budget.stealthNonNoisyIcebreakerCredits ?? 0,
  );
  if (
    declaredStealthCredits > 0 &&
    declaredStealthCredits !== stealthNonNoisyIcebreakerCredits
  ) {
    throw new Error(
      "Stealth-Credit-Ledger stimmt nicht mit seinen Quellkonten ueberein.",
    );
  }
  const declaredNonNoisyCredits = normalizeCreditAmount(
    budget.nonNoisyIcebreakerCredits ?? 0,
  );
  const nonStealthNonNoisyIcebreakerCredits = normalizeCreditAmount(
    budget.nonStealthNonNoisyIcebreakerCredits ??
      Math.max(0, declaredNonNoisyCredits - stealthNonNoisyIcebreakerCredits),
  );
  const nonNoisyIcebreakerCredits =
    nonStealthNonNoisyIcebreakerCredits + stealthNonNoisyIcebreakerCredits;
  if (
    budget.nonStealthNonNoisyIcebreakerCredits !== undefined &&
    declaredNonNoisyCredits > 0 &&
    declaredNonNoisyCredits !== nonNoisyIcebreakerCredits
  ) {
    throw new Error(
      "Non-Noisy-Credit-Ledger stimmt nicht mit seinen Teilpools ueberein.",
    );
  }
  return {
    credits: normalizeCreditAmount(budget.credits),
    ...(budget.stealthCreditSourceConstraints
      ? {
          stealthCreditSourceConstraints: budget.stealthCreditSourceConstraints,
        }
      : {}),
    traceEligibleCredits: traceEligibleCreditAmount(
      normalizeCreditAmount(budget.credits),
      budget.traceEligibleCredits,
    ),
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
    icebreakerCredits: normalizeCreditAmount(budget.icebreakerCredits ?? 0),
    nonNoisyIcebreakerCredits,
    nonStealthNonNoisyIcebreakerCredits,
    killerCredits: normalizeCreditAmount(budget.killerCredits ?? 0),
    stealthNonNoisyIcebreakerCredits,
    stealthCreditsBySourceId,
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

export function cloneRunnerRunPathCreditBudget(
  budget: MutableRunnerRunPathCreditBudget,
): MutableRunnerRunPathCreditBudget {
  return {
    ...budget,
    ...(budget.paymentSupportSources
      ? {
          paymentSupportSources: budget.paymentSupportSources.map((source) => ({
            ...source,
          })),
        }
      : {}),
    hostedIcebreakerCreditsByBreakerInstanceId: {
      ...budget.hostedIcebreakerCreditsByBreakerInstanceId,
    },
    stealthCreditsBySourceId: { ...budget.stealthCreditsBySourceId },
  };
}

export function normalizeCreditAmount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function traceEligibleCreditAmount(credits: number, eligible?: number): number {
  if (eligible === undefined) return credits;
  if (!Number.isInteger(eligible) || eligible < 0 || eligible > credits)
    throw new Error("runner_run_path_invalid_trace_eligible_credit_subset");
  return eligible;
}

export function projectGeneralCreditPayment(
  budget: MutableRunnerRunPathCreditBudget,
  cost: number,
): CreditPaymentProjection {
  const normalizedCost = normalizeCreditAmount(cost);
  const projected = cloneRunnerRunPathCreditBudget(budget);
  fundRunnerRunPathPayment(projected, normalizedCost);
  const creditsAfterPath = projected.credits - normalizedCost;
  return {
    affordable: creditsAfterPath >= 0,
    cost: normalizedCost,
    cashSpent: normalizedCost,
    creditsAfterPath,
  };
}

export function spendGeneralCredits(
  budget: MutableRunnerRunPathCreditBudget,
  cost: number,
  allowPaymentSupport = true,
): void {
  if (allowPaymentSupport) fundRunnerRunPathPayment(budget, cost);
  budget.credits -= normalizeCreditAmount(cost);
  budget.traceEligibleCredits = Math.min(
    budget.traceEligibleCredits,
    Math.max(0, budget.credits),
  );
  if (budget.paymentSupportLiquidCredits !== undefined)
    budget.paymentSupportLiquidCredits = Math.min(
      budget.paymentSupportLiquidCredits,
      Math.max(0, budget.credits),
    );
}

/** Trace bids and Link/cancel activation consume general money, never run-only money. */
export function spendTraceEligibleCredits(
  budget: MutableRunnerRunPathCreditBudget,
  cost: number,
): void {
  if (!Number.isInteger(cost))
    throw new Error("runner_run_path_invalid_trace_payment");
  if (cost > budget.traceEligibleCredits)
    throw new Error("runner_run_path_trace_payment_exceeds_eligible_credits");
  // The exact support quote may include a reward paid after successful avoidance.
  budget.credits -= cost;
  budget.traceEligibleCredits -= cost;
  if (budget.paymentSupportLiquidCredits !== undefined)
    budget.paymentSupportLiquidCredits = budget.traceEligibleCredits;
}

export function projectBreakerCreditPayment(
  budget: MutableRunnerRunPathCreditBudget,
  breakAssessment: BreakAssessment,
): CreditPaymentProjection {
  const cost = normalizeCreditAmount(breakAssessment.cost);
  const restrictedCredits = applicableRestrictedBreakerCredits(
    budget,
    breakAssessment,
  );
  const cashNeeded = Math.max(0, cost - restrictedCredits);
  const budgetAfterPayment = cloneRunnerRunPathCreditBudget(budget);
  if (!runnerBreakerRequiresStealthCredits(breakAssessment.breakerDefinitionId))
    fundRunnerRunPathPayment(budgetAfterPayment, cost);
  const creditsAfterPath = budgetAfterPayment.credits - cashNeeded;
  const affordable = runnerBreakerRequiresStealthCredits(
    breakAssessment.breakerDefinitionId,
  )
    ? restrictedCredits >= cost
    : creditsAfterPath >= 0;
  if (affordable) spendBreakerCredits(budgetAfterPayment, breakAssessment);
  return {
    affordable:
      affordable &&
      applyPostBreakStealthLosses(budgetAfterPayment, breakAssessment),
    cost,
    cashSpent: runnerBreakerRequiresStealthCredits(
      breakAssessment.breakerDefinitionId,
    )
      ? 0
      : Math.min(budget.credits, cashNeeded),
    creditsAfterPath: runnerBreakerRequiresStealthCredits(
      breakAssessment.breakerDefinitionId,
    )
      ? budget.credits
      : creditsAfterPath,
  };
}

export function spendBreakerCredits(
  budget: MutableRunnerRunPathCreditBudget,
  breakAssessment: BreakAssessment,
): void {
  if (
    runnerBreakerRequiresStealthCredits(breakAssessment.breakerDefinitionId)
  ) {
    let remaining = normalizeCreditAmount(breakAssessment.cost);
    for (const sourceId of eligibleStealthPaymentSources(
      budget,
      breakAssessment.breakerInstanceId,
      breakAssessment.breakerSubtypes,
    )) {
      const spent = Math.min(
        budget.stealthCreditsBySourceId[sourceId] ?? 0,
        remaining,
      );
      spendStealthCreditsFromSource(budget, sourceId, spent);
      remaining -= spent;
    }
    if (remaining > 0) throw new Error("stealth_breaker_payment_unaffordable");
    return;
  }
  fundRunnerRunPathPayment(budget, breakAssessment.cost);
  let remainingCost = normalizeCreditAmount(breakAssessment.cost);
  const hostedCredits = Math.min(
    budget.hostedIcebreakerCreditsByBreakerInstanceId[
      breakAssessment.breakerInstanceId
    ] ?? 0,
    remainingCost,
  );
  budget.hostedIcebreakerCreditsByBreakerInstanceId[
    breakAssessment.breakerInstanceId
  ] = Math.max(
    0,
    (budget.hostedIcebreakerCreditsByBreakerInstanceId[
      breakAssessment.breakerInstanceId
    ] ?? 0) - hostedCredits,
  );
  remainingCost -= hostedCredits;
  const spend = (key: "icebreakerCredits" | "killerCredits") => {
    const amount = Math.min(budget[key] ?? 0, remainingCost);
    budget[key] -= amount;
    remainingCost -= amount;
  };
  if (breakerCanUseKillerCredits(breakAssessment)) spend("killerCredits");
  if (breakerCanUseNonNoisyCredits(breakAssessment)) {
    const nonStealthSpend = Math.min(
      budget.nonStealthNonNoisyIcebreakerCredits,
      remainingCost,
    );
    budget.nonStealthNonNoisyIcebreakerCredits -= nonStealthSpend;
    remainingCost -= nonStealthSpend;
  }
  for (const sourceId of eligibleStealthPaymentSources(
    budget,
    breakAssessment.breakerInstanceId,
    breakAssessment.breakerSubtypes,
  )) {
    const spent = Math.min(
      budget.stealthCreditsBySourceId[sourceId] ?? 0,
      remainingCost,
    );
    spendStealthCreditsFromSource(budget, sourceId, spent);
    remainingCost -= spent;
  }
  refreshNonNoisyCreditTotals(budget);
  spend("icebreakerCredits");
  const cash = Math.min(budget.credits, remainingCost);
  spendGeneralCredits(budget, cash, false);
}

export function spendBreakerCreditsAndApplySideEffects(
  budget: MutableRunnerRunPathCreditBudget,
  breakAssessment: BreakAssessment,
): void {
  if (!breakAssessment.postBreakStealthLosses?.length) {
    spendBreakerCredits(budget, breakAssessment);
    return;
  }
  const projected = cloneRunnerRunPathCreditBudget(budget);
  spendBreakerCredits(projected, breakAssessment);
  if (!applyPostBreakStealthLosses(projected, breakAssessment))
    throw new Error(
      "Verpflichtender Stealth-Credit-Verlust ist nicht bezahlbar.",
    );
  Object.assign(budget, projected);
}

function applyPostBreakStealthLosses(
  budget: MutableRunnerRunPathCreditBudget,
  breakAssessment: BreakAssessment,
): boolean {
  for (const loss of breakAssessment.postBreakStealthLosses ?? []) {
    for (let occurrence = 0; occurrence < loss.occurrences; occurrence += 1) {
      const amount = loss.fullDrain
        ? totalStealthCredits(budget.stealthCreditsBySourceId)
        : normalizeCreditAmount(loss.amount);
      if (loss.sourceMode === "single_stealth_card") {
        const source = Object.keys(budget.stealthCreditsBySourceId)
          .sort()
          .find(
            (sourceId) =>
              (budget.stealthCreditsBySourceId[sourceId] ?? 0) >= amount,
          );
        if (source === undefined) {
          if (!loss.optionalIfUnavailable) return false;
          continue;
        }
        spendStealthCreditsFromSource(budget, source, amount);
      } else {
        if (
          !loss.optionalIfUnavailable &&
          totalStealthCredits(budget.stealthCreditsBySourceId) < amount
        )
          return false;
        spendStealthCredits(budget, amount);
      }
    }
  }
  return true;
}

function spendStealthCredits(
  budget: MutableRunnerRunPathCreditBudget,
  amount: number,
): void {
  let remaining = normalizeCreditAmount(amount);
  for (const sourceId of Object.keys(budget.stealthCreditsBySourceId).sort()) {
    const spent = Math.min(
      budget.stealthCreditsBySourceId[sourceId] ?? 0,
      remaining,
    );
    spendStealthCreditsFromSource(budget, sourceId, spent);
    remaining -= spent;
    if (remaining === 0) break;
  }
}

function spendStealthCreditsFromSource(
  budget: MutableRunnerRunPathCreditBudget,
  sourceId: string,
  amount: number,
): void {
  const spent = Math.min(
    budget.stealthCreditsBySourceId[sourceId] ?? 0,
    normalizeCreditAmount(amount),
  );
  budget.stealthCreditsBySourceId[sourceId] =
    (budget.stealthCreditsBySourceId[sourceId] ?? 0) - spent;
  refreshNonNoisyCreditTotals(budget);
}

function refreshNonNoisyCreditTotals(
  budget: MutableRunnerRunPathCreditBudget,
): void {
  budget.stealthNonNoisyIcebreakerCredits = totalStealthCredits(
    budget.stealthCreditsBySourceId,
  );
  budget.nonNoisyIcebreakerCredits =
    budget.nonStealthNonNoisyIcebreakerCredits +
    budget.stealthNonNoisyIcebreakerCredits;
}

function totalStealthCredits(
  stealthCreditsBySourceId: Readonly<Record<string, number>>,
): number {
  return Object.values(stealthCreditsBySourceId).reduce(
    (total, amount) => total + normalizeCreditAmount(amount),
    0,
  );
}

export function applicableRestrictedBreakerCredits(
  budget: MutableRunnerRunPathCreditBudget,
  breakAssessment: BreakAssessment,
): number {
  const stealth = eligibleStealthPaymentSources(
    budget,
    breakAssessment.breakerInstanceId,
    breakAssessment.breakerSubtypes,
  ).reduce((sum, id) => sum + (budget.stealthCreditsBySourceId[id] ?? 0), 0);
  if (runnerBreakerRequiresStealthCredits(breakAssessment.breakerDefinitionId))
    return stealth;
  return (
    (budget.hostedIcebreakerCreditsByBreakerInstanceId[
      breakAssessment.breakerInstanceId
    ] ?? 0) +
    budget.icebreakerCredits +
    stealth +
    (breakerCanUseNonNoisyCredits(breakAssessment)
      ? budget.nonStealthNonNoisyIcebreakerCredits
      : 0) +
    (breakerCanUseKillerCredits(breakAssessment) ? budget.killerCredits : 0)
  );
}

export function breakerCanUseNonNoisyCredits(
  breakAssessment: Pick<BreakAssessment, "breakerSubtypes">,
): boolean {
  return !breakAssessment.breakerSubtypes.some(
    (subtype) => subtypeKey(subtype) === "noisy",
  );
}

export function breakerCanUseKillerCredits(
  breakAssessment: Pick<BreakAssessment, "breakerSubtypes">,
): boolean {
  return breakAssessment.breakerSubtypes.some(
    (subtype) => subtypeKey(subtype) === "killer",
  );
}

/** Complete payment alternatives for the closed static entry domain. The
 * normal/eligible run subset uses the existing ledger mutation. Different
 * restricted pools must remain alternatives: greedy spending can starve a
 * later breaker. A capacity limit is explicit incomplete coverage, not a
 * truncated frontier or a replacement budget. */
export function staticBreakerPaymentAlternatives(
  budget: MutableRunnerRunPathCreditBudget,
  cost: number,
  breaker: Pick<BreakAssessment, "breakerSubtypes">,
):
  | { complete: true; budgets: MutableRunnerRunPathCreditBudget[] }
  | {
      complete: false;
      reason:
        | "static_payment_frontier_limit"
        | "unsupported_static_payment_source";
    } {
  if (
    budget.paymentSupportSources?.length ||
    Object.keys(budget.stealthCreditSourceConstraints ?? {}).length > 0 ||
    Object.values(budget.hostedIcebreakerCreditsByBreakerInstanceId).some(
      (n) => n !== 0,
    )
  )
    return { complete: false, reason: "unsupported_static_payment_source" };
  if (!Number.isSafeInteger(cost) || cost < 0)
    throw Error("invalid_static_entry_payment_cost");
  const keys = [
    ...(breakerCanUseKillerCredits(breaker) ? ["killerCredits" as const] : []),
    ...(breakerCanUseNonNoisyCredits(breaker)
      ? ["nonNoisyIcebreakerCredits" as const]
      : []),
    "icebreakerCredits" as const,
  ];
  const results: MutableRunnerRunPathCreditBudget[] = [];
  let limited = false,
    visited = 0;
  const walk = (
    current: MutableRunnerRunPathCreditBudget,
    index: number,
    remaining: number,
  ) => {
    if (limited) return;
    if (++visited > 8192) {
      limited = true;
      return;
    }
    if (index === keys.length) {
      if (remaining > current.credits) return;
      const paid = cloneRunnerRunPathCreditBudget(current);
      spendGeneralCredits(paid, remaining, false);
      results.push(paid);
      return;
    }
    const key = keys[index]!;
    const maximum = Math.min(current[key], remaining);
    if (maximum > 8192) {
      limited = true;
      return;
    }
    for (let amount = 0; amount <= maximum; amount++) {
      const paid = cloneRunnerRunPathCreditBudget(current);
      if (key === "nonNoisyIcebreakerCredits") {
        const ordinary = Math.min(
          amount,
          paid.nonStealthNonNoisyIcebreakerCredits,
        );
        paid.nonStealthNonNoisyIcebreakerCredits -= ordinary;
        spendStealthCredits(paid, amount - ordinary);
        refreshNonNoisyCreditTotals(paid);
      } else paid[key] -= amount;
      walk(paid, index + 1, remaining - amount);
    }
  };
  walk(budget, 0, cost);
  return limited
    ? { complete: false, reason: "static_payment_frontier_limit" }
    : { complete: true, budgets: results };
}

export function bestAccessPreservingPayment(
  budget: MutableRunnerRunPathCreditBudget,
  payCost: number,
  breakAssessment: BreakAssessment | undefined,
): CreditPaymentProjection & { breakAssessment?: BreakAssessment } {
  const paymentOptions: Array<
    CreditPaymentProjection & { breakAssessment?: BreakAssessment }
  > = [projectGeneralCreditPayment(budget, payCost)];
  if (breakAssessment) {
    paymentOptions.push({
      ...projectBreakerCreditPayment(budget, breakAssessment),
      breakAssessment,
    });
  }
  const bestPayment = paymentOptions.sort((left, right) => {
    const affordabilityDelta =
      Number(right.affordable) - Number(left.affordable);
    if (affordabilityDelta !== 0) return affordabilityDelta;
    if (!left.affordable && !right.affordable) {
      return left.cost - right.cost || left.cashSpent - right.cashSpent;
    }
    return left.cashSpent - right.cashSpent || left.cost - right.cost;
  })[0];
  return bestPayment ?? projectGeneralCreditPayment(budget, payCost);
}
