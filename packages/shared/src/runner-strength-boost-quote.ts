import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Conditional outcomes, never the seed's next result or future legal actions. */
export type RunnerStrengthBoostQuote = {
  schemaVersion: "runner-strength-boost-quote-v1";
  condition: "declared_outcome_after_source_cost";
  visibility: "runner_private";
  actionId: string;
  stateVersion: number;
  runId: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  targetCardInstanceId: string;
  mode: "safe" | "die";
  duration: "current_run" | "current_encounter";
} & (
  | { complete: false; reason: "source_cost_response_projection_required" }
  | {
      complete: true;
      outcomes: {
        dieResults: number[];
        amount: number;
        after: RunnerRunContinuationBoard;
      }[];
    }
);
