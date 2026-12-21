import type { CardInstanceId, RunId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { VisibleCard } from "./visible-card";

/** Corp-private current-board facts, never a promise of future actions. */
export type CorpBoardRunProjection = {
  runnerRig: VisibleCard[];
  servers: Array<{
    id: Exclude<ServerId, "new_remote">;
    root: VisibleCard[];
    /** Installed root cards for Archives; root itself contains its discard pile. */
    archivesInstalledRoot?: VisibleCard[];
    ice: VisibleCard[];
  }>;
};

/** Actor-private. Every branch starts at the same legal offer and ends
 * after one conditional sale. No future commands are published. */
export type CorpIceSaleQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceId: CardInstanceId;
  sourceDefinitionId: number;
  stage: "install" | "rez" | "sell";
  targetServerId: string;
  saleClicks: number;
  proceeds: number;
} & (
  | {
      complete: false;
      reason: "response" | "setup_unavailable" | "unproven_visibility";
    }
  | {
      complete: true;
      setupClicks: number;
      setupCredits: number;
      choices: Array<{
        ice: CardInstanceId;
        server: Exclude<ServerId, "new_remote">;
        credits: number;
        clicks: number;
        board: CorpBoardRunProjection;
      }>;
    }
);

/** Exact current move/swap binding, shared by Engine facts and Defense. */
export type CorpRunStartIceMoveTarget = {
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  iceInstanceId: string;
  iceDefinitionId: number;
  sourceServerId: string;
  sourceIcePosition: number;
  targetServerId: string;
  targetIcePosition: number;
  creditCost: number;
  exchangedIceInstanceId?: string;
  exchangedIceDefinitionId?: number;
  sourceRootPosition?: number;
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
} & (
  | {
      targetCardIds: CardInstanceId[];
      strengthBonus: number;
      movement?: never;
      corpCreditsAfter?: never;
    }
  | {
      movement: CorpRunStartIceMoveTarget;
      corpCreditsAfter: number;
      targetCardIds?: never;
      strengthBonus?: never;
    }
) &
  (
    | {
        complete: false;
        reason:
          | "unproven_runner_visibility"
          | "unresolved_automatic_credit_gain";
      }
    | {
        complete: true;
        before: CorpBoardRunProjection;
        after: CorpBoardRunProjection;
      }
  );
