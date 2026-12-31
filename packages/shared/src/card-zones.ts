import type { ServerId } from "./server-ids";
import type { Side, CounterType, CardType } from "./game-types";
import type {
  CardInstanceId,
  CardDefinitionId,
  PublicInstallationRef,
} from "./identifiers";

export type SpecialZoneKind = "set_aside" | "removed_from_game";

export type SpecialZoneVisibility =
  | "public"
  | "side_private"
  | "hidden"
  | "replay_only";

export type NormalZoneRef =
  | { side: "corp"; zone: "hq" | "rd" | "archives" | "scoreArea" }
  | {
      side: "corp";
      zone: "serverIce" | "serverRoot";
      serverId: Exclude<ServerId, "new_remote">;
    }
  | { side: "runner"; zone: "grip" | "stack" | "heap" | "scoreArea" | "rig" };

export type ZoneRef =
  | NormalZoneRef
  | {
      side: "special";
      zone: SpecialZoneKind;
      visibility: SpecialZoneVisibility;
      visibilitySide?: Side;
      returnZone?: NormalZoneRef;
    };

export type CardInstance = {
  /** Public set-aside Corp ICE used as an installed ICE host resource. */
  corpHostedArchivesIce?: true;
  /** Public Prep source retained for an already-bound continuation after removal. */
  playedFromHeapTurnSerial?: number;
  /** Private current paid Prep continuation. Cleared on completion or departure. */
  temporaryProgramInstallOriginVersion?: number;
  /** Private actual temporary installation authority; ends on native departure. */
  temporaryProgramReturnAnchor?: {originStateVersion:number;installedStateVersion:number};
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  owner: Side;
  controller: Side;
  zone: ZoneRef;
  faceup: boolean;
  rezzed: boolean;
  advancementCounters: number;
  strengthModifier: number;
  agendaPointsSpent?: number;
  /** Authoritative scoring transition; simultaneous scores share this value. */
  /** Actual Corp scoring provenance; survives leaving the Corp score area. */
  scoredAtStateVersion?: number;
  /** Private receipt for scoring restrictions, reset by each actual installation. */
  installedAtTurnSerial?: number;
  /** Public name of the current installation. It ends with the
   * installation or with a concealed rearrangement of the board. */
  publicInstallation?: PublicInstallationRef;
  counters?: Partial<Record<CounterType, number>>;
  /** Public cashable fields tied to this installation, not a payment budget. */
  runnerCentralRunCreditBanks?: Partial<Record<"hq" | "rd" | "archives", number>>;
  /** Credits actually paid by this installation, due at its next Runner turn start. */
  hostedCreditsSpentSinceRefresh?: number;
  /** Replacements owed for actually spent Corp quality counters on this installation. */
  spentQualityCountersAwaitingRefresh?: number;
  /** Installed finite credit source excluded from automatic payments until released. */
  hostedCreditsReserved?: true;
  /** Public installed state; repair is independent of active card text. */
  maintenance?: true;
  tapped?: boolean;
  hostedOn?: CardInstanceId;
  /** A face-down Operation playable only while its exact Corp scored agenda is current. */
  scoredAgendaHostedOperation?: true;
  /** Top-first direct program list; children below the top are out of play. */
  orderedHostedProgramIds?: CardInstanceId[];
  /** Identifies the public ordered host of this inactive program/subtree. */
  inactiveOrderedProgramHost?: CardInstanceId;
  /** Public, non-installed ICE; leaves this binding on deployment or source departure. */
  iceReserve?: { sourceCardId: CardInstanceId; preparedTurnSerial?: number };
  /** Public identity retained for this installation, without rezzing or turning face up. */
  publiclyKnownInstallation?: true;
  /** Open inactive reserve. This binding ends on installation or source departure. */
  programReserve?: {
    sourceCardId: CardInstanceId;
    preparedTurnSerial: number;
  };
  /** Bottom-to-top order for cards placed faceup on Microtech Backup Drive. */
  microtechBackupOrder?: number;
  fortIceStrengthPaidForTurnSerial?: number;
  selectedServerId?: Exclude<ServerId, "new_remote">;
  selectedCardId?: CardInstanceId;
  selectedSubtype?: string;
  installedAsRunnerProgram?: {
    memoryCost: number;
    scoreAsAgendaAction?: true;
    removeFromGameOnLeavePlay?: true;
    originalType?: CardType;
  };
  /** Last public encounter assignment; a fresh installation starts undefined. */
  installedIceSubtypeConversions?: Array<"wall" | "sentry">;
  encounterRolledIceSubtype?: "sentry" | "wall" | "code_gate";
  variableIceState?: {
    family:
      | "x_strength"
      | "x_counters"
      | "paid_end_the_run_subroutines"
      | "alternate_subtype";
    additionalCostPaid: number;
    value: number;
    cap?: number;
    strength?: number;
    subroutineCount?: number;
    selectedSubtypes?: string[];
    traceLimit?: number;
  };
};

export type CorpServer = {
  id: Exclude<ServerId, "new_remote">;
  kind: "hq" | "rd" | "archives" | "remote";
  label: string;
  ice: CardInstanceId[];
  root: CardInstanceId[];
};

export type CorpState = {
  identity: CardInstanceId;
  credits: number;
  clicks: number;
  maxHandSize: number;
  /** Permanent, cumulative costs survive their scored source. */
  permanentHandSizeLoss?: number;
  badPublicity: number;
  hq: CardInstanceId[];
  rd: CardInstanceId[];
  archives: CardInstanceId[];
  scoreArea: CardInstanceId[];
  servers: CorpServer[];
};

export type SpecialZoneState = {
  setAside: CardInstanceId[];
  removedFromGame: CardInstanceId[];
};

export type RunnerRig = {
  programs: CardInstanceId[];
  hardware: CardInstanceId[];
  resources: CardInstanceId[];
};

export type RunnerState = {
  identity: CardInstanceId;
  credits: number;
  clicks: number;
  maxHandSize: number;
  /** Cumulative permanent reductions survive the resource that paid them. */
  permanentHandSizeLoss?: number;
  coreDamage: number;
  tags: number;
  memoryUsed: number;
  memoryLimit: number;
  grip: CardInstanceId[];
  stack: CardInstanceId[];
  heap: CardInstanceId[];
  scoreArea: CardInstanceId[];
  rig: RunnerRig;
};
