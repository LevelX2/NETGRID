import type { OwnPlayerView } from "./player-board";
import type { VisibleServers } from "./server-view";

/** Fresh Engine board facts, without future actions, run receipts or access. */
export type RunnerRunContinuationBoard = {
  own: Pick<
    OwnPlayerView,
    | "credits"
    | "rig"
    | "memoryUsed"
    | "memoryLimit"
    | "maxHandSize"
    | "freeNetOrCoreDamagePreventionRemaining"
    | "runnerTraceSupportQuote"
  >;
  corpCredits: number;
  servers: VisibleServers;
};

/** Runner-visible board after paying and changing forts, before any new ICE
 * entry effects. The current Continue offer binds the hypothetical branch. */
export type RunnerClassicDeflectionQuote = {
  stateVersion: number;
  actionId: string;
  sourceIceInstanceId: string;
  subroutineId: string;
  /** Post-prefix general pools for a Continue that resolves credits first. */
  prefix?: {
    subroutineIds: string[];
    runnerCredits: number;
    corpCredits: number;
  };
  costCredits: number;
  destinations: Array<{
    serverId: VisibleServers[number]["id"];
    entryIndex?: number;
    board: RunnerRunContinuationBoard;
  }>;
};
