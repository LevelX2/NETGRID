import { isCardDefinitionId, type CounterDisplay } from "@netgrid/shared";
import { isNonEmptyString, isNonNegativeSafeInteger } from "./values";

export function sanitizeCounterDisplay(
  display: CounterDisplay,
): CounterDisplay {
  return {
    id: display.id,
    amount: display.amount,
    displayKind: display.displayKind,
    label: display.label,
    ariaLabel: display.ariaLabel,
    ...(display.counterType !== undefined
      ? { counterType: display.counterType }
      : {}),
    ...(display.usageHint !== undefined
      ? { usageHint: display.usageHint }
      : {}),
    ...(display.creditPool !== undefined
      ? { creditPool: sanitizeCounterCreditPool(display.creditPool) }
      : {}),
  };
}

function sanitizeRunStartCreditPoolQuote(
  quote: NonNullable<
    NonNullable<CounterDisplay["creditPool"]>["runStartQuote"]
  >,
): typeof quote {
  if (
    !isNonEmptyString(quote.sourceCardInstanceId) ||
    !isCardDefinitionId(quote.sourceDefinitionId) ||
    !isNonNegativeSafeInteger(quote.stateVersion) ||
    !isNonNegativeSafeInteger(quote.amount) ||
    (quote.assumption !== "next_run_starts_with_source_active" &&
      (quote.assumption !== "next_run_starts_with_accumulating_source_active" ||
        !isNonNegativeSafeInteger(quote.creditGain)))
  )
    throw new Error("runner_run_start_credit_quote_invalid");
  return {
    sourceCardInstanceId: quote.sourceCardInstanceId,
    sourceDefinitionId: quote.sourceDefinitionId,
    stateVersion: quote.stateVersion,
    amount: quote.amount,
    ...(quote.assumption === "next_run_starts_with_accumulating_source_active"
      ? { assumption: quote.assumption, creditGain: quote.creditGain }
      : { assumption: quote.assumption }),
  };
}

function sanitizeCounterCreditPool(
  creditPool: NonNullable<CounterDisplay["creditPool"]>,
): NonNullable<CounterDisplay["creditPool"]> {
  return {
    kind: creditPool.kind,
    ...(creditPool.expires === "run_end"
      ? { expires: "run_end" as const }
      : {}),
    ...(creditPool.runStartQuote !== undefined
      ? {
          runStartQuote: sanitizeRunStartCreditPoolQuote(
            creditPool.runStartQuote,
          ),
        }
      : {}),
    ...(creditPool.reserved ? { reserved: true as const } : {}),
    ...(creditPool.capacity !== undefined
      ? { capacity: creditPool.capacity }
      : {}),
    ...(creditPool.uses !== undefined ? { uses: creditPool.uses.slice() } : {}),
    ...(creditPool.requireSelfBreakerForIcebreakerUse
      ? { requireSelfBreakerForIcebreakerUse: true as const }
      : {}),
    ...(creditPool.requireHostedBreakerForIcebreakerUse
      ? { requireHostedBreakerForIcebreakerUse: true as const }
      : {}),
    ...(creditPool.refresh !== undefined
      ? {
          refresh: {
            timing: creditPool.refresh.timing,
            behavior: creditPool.refresh.behavior,
            ...(creditPool.refresh.pendingReplacement !== undefined
              ? { pendingReplacement: creditPool.refresh.pendingReplacement }
              : {}),
          },
        }
      : {}),
  };
}
