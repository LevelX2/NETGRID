import type { VisibleRun } from "./visible-run";
import type { RunnerRunContinuationBoard } from "./runner-run-continuation-board";
import type { VisibleCard } from "./visible-card";
/** Actor-private native alternatives. Target identities are current own cards;
 * neither future actions nor private draws are projected. */
export type RunnerTrashPreventionQuote = {
  schemaVersion: 1;
  stateVersion: number;
  runId: number;
  choiceId: string;
  optionId: string;
} & (
  | {
      complete: false;
      reason: "response_required" | "projection_budget_exhausted";
    }
  | {
      complete: true;
      outcomes: Array<{
        protectedTargetId: string | null;
        lostProgramInstanceIds: string[];
        after: RunnerRunContinuationBoard;
        currentEncounterIce?: VisibleCard;
        runEnded: boolean;
        runCredits: {
          badPublicityCredits: number;
          runnerRunTemporaryCredits?: NonNullable<
            VisibleRun["runnerRunTemporaryCredits"]
          >;
        };
      }>;
    }
);
