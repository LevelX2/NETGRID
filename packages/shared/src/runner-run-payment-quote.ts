import type { RunId } from "./identifiers";
import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Actor-private current option, after the real run-payment owner and before effects. */
export type RunnerRunPaymentQuote = {
  schemaVersion: 1;
  context: "after_run_payment_before_effects";
  stateVersion: number;
  runId: RunId;
  choiceId: string;
  optionId: string;
  amount: number;
} & (
  | { complete: false; reason: "payment_support_response" }
  | {
      complete: true;
      payment: {
        normalCreditsSpent: number;
        hostedCreditsSpent: number;
        recurringCreditsSpent: number;
        badPublicityCreditsSpent: number;
        temporaryRunCreditsSpent: number;
      };
      after: RunnerRunContinuationBoard;
    }
);
