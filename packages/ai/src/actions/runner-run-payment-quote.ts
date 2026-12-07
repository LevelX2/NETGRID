import {
  isRunId,
  type RunnerRunPaymentQuote,
  type Side,
} from "@netgrid/shared";
import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";

const count = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
/** Positive DTO reader shared with the current run owner's relational check. */
export function sanitizeRunnerRunPaymentQuote(
  value: RunnerRunPaymentQuote | undefined,
  binding: {
    side: Side;
    stateVersion: number;
    choiceId: string;
    optionId: string;
    amount?: number;
  },
): RunnerRunPaymentQuote | undefined {
  if (value === undefined) return;
  const q = value;
  if (
    binding.side !== "runner" ||
    q.schemaVersion !== 1 ||
    q.context !== "after_run_payment_before_effects" ||
    q.stateVersion !== binding.stateVersion ||
    q.choiceId !== binding.choiceId ||
    q.optionId !== binding.optionId ||
    !isRunId(q.runId) ||
    !count(q.amount) ||
    (binding.amount !== undefined && q.amount !== binding.amount)
  )
    throw Error("runner_run_payment_quote_invalid_binding");
  const base = {
    schemaVersion: 1 as const,
    context: q.context,
    stateVersion: q.stateVersion,
    runId: q.runId,
    choiceId: q.choiceId,
    optionId: q.optionId,
    amount: q.amount,
  };
  if (!q.complete) {
    if (
      q.complete !== false ||
      q.reason !== "payment_support_response" ||
      "payment" in q ||
      "after" in q
    )
      throw Error("runner_run_payment_quote_invalid_unknown");
    return { ...base, complete: false, reason: q.reason };
  }
  const p = q.payment;
  if (
    q.complete !== true ||
    !p ||
    Object.keys(p).length !== 5 ||
    !Object.values(p).every(count) ||
    !count(p.normalCreditsSpent) ||
    !count(p.hostedCreditsSpent) ||
    !count(p.recurringCreditsSpent) ||
    !count(p.badPublicityCreditsSpent) ||
    !count(p.temporaryRunCreditsSpent) ||
    p.recurringCreditsSpent > p.hostedCreditsSpent ||
    p.normalCreditsSpent +
      p.hostedCreditsSpent +
      p.badPublicityCreditsSpent +
      p.temporaryRunCreditsSpent !==
      q.amount ||
    !validRunnerRunContinuationBoard(q.after)
  )
    throw Error("runner_run_payment_quote_invalid_result");
  return {
    ...base,
    complete: true,
    payment: {
      normalCreditsSpent: p.normalCreditsSpent,
      hostedCreditsSpent: p.hostedCreditsSpent,
      recurringCreditsSpent: p.recurringCreditsSpent,
      badPublicityCreditsSpent: p.badPublicityCreditsSpent,
      temporaryRunCreditsSpent: p.temporaryRunCreditsSpent,
    },
    after: structuredClone(q.after),
  };
}
