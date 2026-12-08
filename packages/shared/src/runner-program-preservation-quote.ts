import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";
/** Current offered continuation, after native payment or every offered Corp trash.
 * No future action, opponent choice or accessed card is predicted. */
export type RunnerProgramPreservationQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  runId: number;
  sourceCardInstanceId: string;
  payment: number;
} & (
  | {
      complete: false;
      reason: "response_required" | "projection_budget_exhausted";
    }
  | {
      complete: true;
      outcomes: Array<{
        lostProgramInstanceIds: string[];
        after: RunnerRunContinuationBoard;
      }>;
    }
);
