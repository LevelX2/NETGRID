import type { CardInstanceId, CardDefinitionId, RunId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { Side } from "./game-types";

/** One already-paid Runner trash attempt; pending reaction windows retain its exact origin. */
export type InstalledIceTrashAttempt = {
  turnSerial: number;
  targetId: CardInstanceId;
  serverId: ServerId;
  position: number;
  runId?: RunId;
  temporary?: true;
  remainingIds: CardInstanceId[];
  actor: Side;
  originDefinitionId: CardDefinitionId;
  after: "none" | "continue_encounter" | "finish_successful_run";
  printedTagAfter?: number;
};
