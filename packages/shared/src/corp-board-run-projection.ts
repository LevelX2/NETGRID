import type { CardInstanceId, RunId, ServerId, VisibleCard } from "./index";

/** Corp-private current-board facts, never a promise of future actions. */
export type CorpBoardRunProjection = {
  runnerRig: VisibleCard[];
  servers: Array<{
    id: Exclude<ServerId, "new_remote">;
    root: VisibleCard[];
    ice: VisibleCard[];
  }>;
};

export type CorpRunStartOptionQuote = {
  schemaVersion: 1;
  scope: "after_run_start_option_before_responses";
  actionId: string;
  choiceId: string;
  optionId: string;
  stateVersion: number;
  runId: RunId;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: number;
  targetServerId: Exclude<ServerId, "new_remote">;
  targetCardIds: CardInstanceId[];
  strengthBonus: number;
} & (
  | {
      complete: false;
      reason: "unproven_runner_visibility" | "unresolved_automatic_credit_gain";
    }
  | {
      complete: true;
      before: CorpBoardRunProjection;
      after: CorpBoardRunProjection;
    }
);
