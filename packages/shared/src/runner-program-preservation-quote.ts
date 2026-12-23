import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";
import type { VisibleRun } from "./visible-run";

/** Actual native continuation boundary and remaining Run payment pools. */
export type RunnerProgramPreservationRun = {
  runId: number;
  attackedServerId: VisibleRun["attackedServerId"];
  phase: "movement";
  timingPoint: "run.jack_out_window";
  position: NonNullable<VisibleRun["position"]>;
  badPublicityCredits: number;
  runnerRunTemporaryCredits?: NonNullable<
    VisibleRun["runnerRunTemporaryCredits"]
  >;
};
/** Current offered continuation, after native payment or every offered Corp trash.
 * Assumes completion of the source encounter's native pass, including its
 * fort-pass payment when owed; unsupported responses remain incomplete.
 * No future action ID, opponent choice or accessed card is predicted. */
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
      reason:
        | "response_required"
        | "projection_budget_exhausted"
        | "continuation_geometry_unmodeled";
    }
  | {
      complete: true;
      outcomes: Array<{
        lostProgramInstanceIds: string[];
        after: RunnerRunContinuationBoard;
        runAfter: RunnerProgramPreservationRun;
      }>;
    }
);
