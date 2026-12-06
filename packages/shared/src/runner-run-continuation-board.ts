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
