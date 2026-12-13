import type {
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
  RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION,
} from "./action-payload";
import type { RunId, CardInstanceId } from "./identifiers";
import type { RemoteServerId, ServerId } from "./server-ids";

/** Actor-private assessment of one conditional run. Only the current action is addressable. */
export type RunnerReserveRunQuote = {
  stateVersion: number;
  choiceId: string;
  actionId: string;
  optionId: string;
  targetId: CardInstanceId;
  frameVersion: number;
  terminalRemote: boolean;
  reachable: boolean;
  funded: boolean;
  positiveValue: boolean;
} & (
  | {
      kind: "central_multiaccess";
      eventId: CardInstanceId;
      serverId: "hq" | "rd";
      accessDepth: number;
      multiaccess: boolean;
    }
  | {
      kind: "remote_contest";
      serverId: RemoteServerId;
      remainingAfterInstall: number;
      remainingAfterKeep: number;
    }
);

/** Runner-private binding of a mandatory, currently active run replacement. */
export type RunnerSuccessfulRunFortIceTrashQuote = {
  schemaVersion: typeof RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION;
  runId: RunId;
  stateVersion: number;
  serverId: Exclude<ServerId, "new_remote">;
  sourceCardInstanceId: CardInstanceId;
  rezzedIceCount: number;
  tagsAdded: number;
};

/** Complete actor-private on-play Grip/Heap/Stack recycling, excluding the played source. */
export type RunnerRecycleDrawProjection = {
  schemaVersion: typeof RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION;
  gripBefore: number;
  heapBefore: number;
  stackBefore: number;
  sourceConsumption: 1;
  grossDrawCount: number;
  netHandDelta: number;
  netStackDelta: number;
};

/** Runner-private outcome of scoring an installed card. Continuations name
 * visible sources, never future action IDs. */
export type RunnerInstalledAgendaScoreQuote = {
  stateVersion: number;
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  agendaPoints: number;
  winningSources: CardInstanceId[];
};

/** Actor-private native completion facts for a prepared hardware target. */
export type RunnerDelayedInstallHardwareQuote = {
  stateVersion: number;
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  targetCardInstanceId: CardInstanceId;
  optionId?: string;
  outcome: "complete" | "boundary";
  memoryLimitAfter?: number;
};
