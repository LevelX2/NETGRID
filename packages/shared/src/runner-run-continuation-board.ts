import type { PlayerView } from "./index";

/** Fresh Engine board facts, without future actions, run receipts or access. */
export type RunnerRunContinuationBoard = {
  own: Pick<
    PlayerView["own"],
    | "credits"
    | "rig"
    | "memoryUsed"
    | "memoryLimit"
    | "maxHandSize"
    | "freeNetOrCoreDamagePreventionRemaining"
    | "runnerTraceSupportQuote"
  >;
  corpCredits: number;
  servers: PlayerView["servers"];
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
    serverId: PlayerView["servers"][number]["id"];
    entryIndex?: number;
    board: RunnerRunContinuationBoard;
  }>;
};
