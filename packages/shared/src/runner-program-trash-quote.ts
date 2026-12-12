import type { CardInstanceId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { VisibleCard } from "./visible-card";

/** Conditional on removal succeeding; prevention and subsequent effects remain unchosen. */
export type RunnerProgramTrashQuote = {
  schemaVersion: 1;
  context: "after_program_removal_before_followup";
  choiceId: string;
  choiceSource: string;
  optionId: string;
  stateVersion: number;
  targetProgramInstanceId: CardInstanceId;
} & (
  | { status: "unknown"; reason: "unproven_runner_visibility" }
  | {
      status: "complete";
      runnerRig: VisibleCard[];
      servers: Array<{
        id: Exclude<ServerId, "new_remote">;
        root: VisibleCard[];
        ice: VisibleCard[];
      }>;
    }
);
