import type { ExecutionFrame } from "./execution-stack";
import type { ChronicleFlowCursor } from "./chronicle-sequence";
import type { MatchRandomAlgorithm } from "./random-algorithm";
import type { CardToGripSearchFilter } from "./visible-choices";
import type {
  CardInstanceId,
  CardDefinitionId,
  RunId,
  CanonicalCapabilityId,
  TraceId,
  RunnerPaymentWindowId,
} from "./identifiers";
import type { ServerId } from "./server-ids";
import type {
  CardType,
  Side,
  TraceRulesProfile,
  Phase,
  TimingPointId,
  Winner,
  GameEndReason,
  CounterType,
  DamageType,
} from "./game-types";
import type { LegalAction } from "./legal-actions";
import type {
  CardEffectDiscardContinuation,
  ChoiceRequest,
  PendingChoice,
  TemporaryProgramInstallReturn,
} from "./pending-choices";
import type { RulesBaseline } from "./baselines";
import type { RandomDrawRecord } from "./random-purpose";
import type {
  CorpState,
  RunnerState,
  SpecialZoneState,
  CardInstance,
} from "./card-zones";
import type { GameJournalEvent } from "./events";
import type { SetupState, DeckPublicMetadata } from "./game-setup";
import type {
  PreparedIceEncounter,
  HqInstallRezSequenceState,
  PendingAddTagContinuation,
  TagAvoidanceDrawFrame,
  CardCreditGainContinuation,
  RunnerDrawSequence,
  RunnerDelayedEffectInstance,
} from "./pending-effects";
import type {
  PurgeableRunnerVirusCounterType,
  RestrictedActionGrantBucket,
  PurgeableRunnerVirusCounterState,
  CorpActionDebtState,
  ActionEconomyState,
  TurnBoundExtraActionGrant,
  RunnerVirusPurgeWindowState,
} from "./turn-state";
import type {
  CorpDrawTransaction,
  CardEffectDrawContinuation,
} from "./draw-state";
import type {
  ImminentEvent,
  TraceHardwareOrigin,
  EventModificationWindow,
  ReplacementWindow,
  EventModificationTestHarness,
  SpecialZoneTestHarness,
} from "./event-windows";
import type { RunState, MultiServerSuccessSequenceState } from "./run-state";
import type { TraceState } from "./trace-state";

import type { ArchiveServiceState } from "./archive-service";

/** Private, actual play provenance. Native scope selection and all responses
 * remain tied to this single batch, not to an exposed card definition. */
export type ScopedExposureOrigin = {
  profile: import("./chronicle-sequence").ScopedExposureProfile;
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  turnSerial: number;
  actionId: string;
  originStateVersion: number;
  paidCredits: number;
  /** Present together only for an actually granted Heap play; retained while
   * its publicly removed Prep is the native continuation source. */
  heapPlayGrantSourceId?: CardInstanceId;
  heapPlayGrantDefinitionId?: CardDefinitionId;
};
export type ScopedExposureSlot = { cardId: CardInstanceId; serverId: ServerId; area: "ice" | "root"; index: number };
export type ScopedExposureBatch = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  remaining: ScopedExposureSlot[];
  revealed: CardInstanceId[];
  current?: CardInstanceId;
  /** Optional for deserialized old states; the native owner rejects missing bindings. */
  origin?: ScopedExposureOrigin;
  chronicle?: ChronicleFlowCursor;
  stage?: "selection" | "prevention" | "review";
  candidates?: ScopedExposureSlot[];
  forts?: ServerId[];
  selected?: ScopedExposureSlot[];
  selectedFortId?: ServerId;
  processed?: Array<"revealed" | "prevented" | "known">;
};

// Scope continuation mirrors are private JSON objects. Equality checks the
// complete closed shape, not just selected fields: unknown or contradictory
// data must not disappear from the state hash or pass the native owner.
const scopeInteger=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
function scopeFields(value:unknown,keys:readonly string[]):value is Record<string,unknown>{
  return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
}
function equalScopeFields(a:unknown,b:unknown,keys:readonly string[]):boolean{
  return scopeFields(a,keys)&&scopeFields(b,keys)&&keys.every(key=>a[key]===b[key]);
}
const originFields=["profile","sourceCardId","sourceDefinitionId","turnSerial","actionId","originStateVersion","paidCredits"] as const;
export function sameScopedExposureOrigin(a:ScopedExposureOrigin|undefined,b:ScopedExposureOrigin|undefined):boolean{
  if (!a || !b) return false;
  const granted=Object.hasOwn(a,"heapPlayGrantSourceId")||Object.hasOwn(a,"heapPlayGrantDefinitionId");
  const keys=granted?[...originFields,"heapPlayGrantSourceId","heapPlayGrantDefinitionId"]:originFields;
  return equalScopeFields(a,b,keys)&&
    (!granted || typeof a.heapPlayGrantSourceId==="string"&&!!a.heapPlayGrantSourceId&&scopeInteger(a.heapPlayGrantDefinitionId)&&a.heapPlayGrantDefinitionId>0)&&
    (a.profile==="all_ice_single_fort"||a.profile==="one_card_each_of_distinct_forts")&&
    typeof a.sourceCardId==="string"&&!!a.sourceCardId&&scopeInteger(a.sourceDefinitionId)&&scopeInteger(a.turnSerial)&&
    typeof a.actionId==="string"&&!!a.actionId&&scopeInteger(a.originStateVersion)&&scopeInteger(a.paidCredits);
}
const cursorFields=["originStateVersion","startId","step","lastReportedStateVersion"] as const;
export function sameScopedExposureCursor(a:ChronicleFlowCursor|undefined,b:ChronicleFlowCursor|undefined):boolean{
  return !!a&&!!b&&equalScopeFields(a,b,cursorFields)&&scopeInteger(a.originStateVersion)&&scopeInteger(a.startId)&&scopeInteger(a.step)&&scopeInteger(a.lastReportedStateVersion);
}
const slotFields=["cardId","serverId","area","index"] as const;
export function sameScopedExposureSlot(a:ScopedExposureSlot|undefined,b:ScopedExposureSlot|undefined):boolean{
  return !!a&&!!b&&equalScopeFields(a,b,slotFields)&&typeof a.cardId==="string"&&!!a.cardId&&typeof a.serverId==="string"&&!!a.serverId&&
    (a.area==="ice"||a.area==="root")&&scopeInteger(a.index);
}
export function sameScopedExposureSlots(a:readonly ScopedExposureSlot[]|undefined,b:readonly ScopedExposureSlot[]|undefined):boolean{
  return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&Object.keys(a).length===a.length&&Object.keys(b).length===b.length&&
    a.every((slot,i)=>sameScopedExposureSlot(slot,b[i]));
}
export function sameScopedExposureSelection(slots:readonly ScopedExposureSlot[]|undefined,fortId:ServerId|undefined,mirror:{slots:ScopedExposureSlot[];fortId?:ServerId}|undefined):boolean{
  return !!mirror&&scopeFields(mirror,fortId===undefined?["slots"]:["slots","fortId"])&&mirror.fortId===fortId&&sameScopedExposureSlots(slots,mirror.slots);
}

/** Captured at the native effect, before later movement or protection choices. */
export type RunnerTagAvoidanceSource = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceCapabilityKey: string;
  controller: Side;
  effectIndex: number;
};

export type RunnerTagAvoidanceGrant = RunnerTagAvoidanceSource & {
  grantedAtStateVersion: number;
  ordinal: number;
};

export type RunnerTagAvoidanceState = {
  /** Identity only: stock is derived exclusively from the outstanding grants. */
  lastGrantOrdinal: number;
  grants: RunnerTagAvoidanceGrant[];
};

export type GameState = {
  /** Private, oldest caller first. Absent outside a suspended execution. */
  executionStack?: ExecutionFrame[];
  /** Private execution policy captured at the preceding real action. */
  reinforcedWindowHold?: Partial<Record<Side, boolean>>;
  archiveService?: ArchiveServiceState;
  pendingCorpIceRedistribution?: {
    sourceId: CardInstanceId;
    selected: CardInstanceId[];
    placements: { iceId: CardInstanceId; serverId: Exclude<ServerId, "new_remote">; index: number }[];
    stage: "select" | "place" | "rez";
  };
  /** Private queue of independent Runner-caused bad-publicity receipts. */
  runnerBadPublicityAttempts?: {
    attempts: Array<{
      amount: number;
      remaining: number;
      sourceDefinitionId?: CardDefinitionId;
    }>;
    response?: { resumeSide: Side; choiceId: string };
  };
  /** Engine-private reactions ordered by the actual Runner trash events. */
  corpHqInstallSequence?: {
    sourceId: CardInstanceId;
    installedIds: CardInstanceId[];
    remaining: number;
    localDie?: {
      serverId: Exclude<import("./server-ids").ServerId, "new_remote">;
      roll?: 1 | 2;
    };
  };
  damageControlReactions?: import("./damage-control").DamageControlReaction[];
  pendingRunnerHackCounterDecay?: number;
  /** Captured pass effect: source departure never cancels its pending result. */
  strengthCounterTransfer?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    runId: RunId;
    serverId: Exclude<ServerId, "new_remote">;
    sourcePosition: number;
    usedBreakerIds: CardInstanceId[];
    targetId?: CardInstanceId;
    returnActiveSide: Side;
  };
  rulesFormatId: import("./rules-format").RulesFormatId;
  rulesFormatRevision: string;
  uniqueCleanup?: {
    originActionId: string;
    originAction: LegalAction;
    side: Side;
    definitionId: CardDefinitionId;
    candidateIds: CardInstanceId[];
    suspendedChoice?: ChoiceRequest;
  };
  /** Private, action-local provenance when a mandatory rule checkpoint resumes a choice. Cleared before commit. */
  choiceContinuationOriginAction?: LegalAction;
  /** Persists through immediate run cleanup and pending success reactions. */
  lastSuccessfulRunId?: RunId;
  /** Fort successes in the current and last completed Runner turn.
   * Null distinguishes a turn that does not exist from one without successes.
   * Collapsed forts are removed before their IDs can be reused.
   */
  runnerTurnRunHistory: {
    current: Array<Exclude<ServerId, "new_remote">> | null;
    previous: Array<Exclude<ServerId, "new_remote">> | null;
  };
  matchId: string;
  baseline: RulesBaseline;
  traceRulesProfile?: TraceRulesProfile;
  stateVersion: number;
  turnSerial?: number;
  /** Number of public installation references issued so far. */
  publicInstallationCount?: number;
  seed: string;
  randomAlgorithm?: MatchRandomAlgorithm;
  /** Actual basic advances and uninterrupted installations since the Corp turn began. */
  corpDevelopment: {
    turnSerial: number;
    basicAdvanceCount: number;
    continuouslyInstalledCardIds: CardInstanceId[];
  };
  /** First failed run per fort in this Runner turn, independent of reward sources. */
  unsuccessfulRunnerTurnRuns?: {
    turnSerial: number;
    serverIds: Array<Exclude<ServerId, "new_remote">>;
  };
  /** Captured run-end gains survive run deletion and sequential gain replacement. */
  pendingRunEndCreditRewards?: {
    remaining: Array<{
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      sourceTitle: string;
      amount: number;
      runId: RunId;
      serverId: Exclude<ServerId, "new_remote">;
      serverLabel?: string;
    }>;
    returnActiveSide?: Side;
    suspendedChoice?: ChoiceRequest;
  };
  /** Completed Runner installations, independent of surviving cards or bonus sources. */
  runnerInstalledCardTypesThisTurn?: {
    turnSerial: number;
    cardTypes: Array<Extract<CardType, "program" | "hardware" | "resource">>;
  };
  /** Actual positive receipt, even when no scored reaction source exists yet. */
  runnerTagReceiptTurnSerial?: number;
  pendingRunTagReceiptRemoval?: { runId: RunId; returnActiveSide?: Side; remaining: CardInstanceId[] };
  pendingTagDamageReactions?: {
    remaining: Array<{
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      damageType: "net";
      amount: number;
    }>;
    resolving?: {
      damageId: string;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      damageType: "net";
      amount: number;
    };
  };
  /** A public fort counter, not an installed source or a turn flag. */
  runnerRunDestinationLock?: {
    serverId: Exclude<ServerId, "new_remote">;
    sourceDefinitionId: CardDefinitionId;
    sourceAbilityId: string;
    counterType: Extract<CounterType, "jar">;
    placedDuringRunId: RunId;
  };
  /** Paid/resolved fort restrictions survive their source, but never their turn. */
  turnServerRunRestrictions?: Array<{
    turnSerial: number;
    serverId: Exclude<ServerId, "new_remote">;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    sourceAbilityId: string;
  }>;
  /** First maintenance entry is tracked even before a reward agenda is scored. */
  maintenanceEntryThisTurn?: { turnSerial: number; controllers: Side[] };
  /** Damage already prevented, due as separate Runner-owned packets this turn. */
  deferredRunnerDamage?: {
    turnSerial: number;
    debts: Array<{
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      damageType: DamageType;
      amount: number;
    }>;
    endingSide?: Side;
  };
  /** First actual damage event, including turns without an active reward source. */
  firstRunnerDamageThisTurn?: { turnSerial: number; damageId: string };
  /** Private engine history for cards that distinguish the first point by damage type. */
  runnerFirstTakenDamagePoints?: { turnSerial: number; types: DamageType[] };
  pendingFirstDamageRewards?: {
    turnSerial: number;
    damageId: string;
    sourceOrder: CardInstanceId[];
    answered: number;
    drawing?: { sourceCardId: CardInstanceId; drawSequenceId?: number; drawnCount: number };
    /** Unfinished first-tag effects. The child owns the active draw slots. */
    tagReturn?: {
      callerKind: PendingAddTagContinuation["kind"] | "none";
      sourceCardId: CardInstanceId;
      remaining: NonNullable<GameState["pendingTagDamageReactions"]>["remaining"];
      continuation?: PendingAddTagContinuation;
      draw?: RunnerDrawSequence;
      removal?: NonNullable<GameState["pendingRunTagReceiptRemoval"]>;
    };
    /** A nested reward must retain its caller across offer, draw and reload. */
    returnTo: "standalone" | "tag_damage" | "draw_tax_damage" | Exclude<ExecutionFrame["kind"], "first_damage_draw">;
    returnActiveSide: Side;
    resumeTurn?: "runner_start" | "runner_end";
    remaining: Array<{
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      amount: number;
      /** One cursor, transferred to the draw frame after answering. */
      chronicle?: ChronicleFlowCursor;
    }>;
  };
  /** The first completed program install from grip on the Runner’s own turn. */
  firstRunnerGripProgramInstallTurnSerial?: number;
  /** First completed qualifying install, recorded even without reward sources. */
  firstRunnerReinstallationThisTurn?: {
    turnSerial: number;
    stateVersion: number;
    targetCardId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    origin: "heap" | "spare_parts";
  };
  pendingRunnerInstallationRewards?: NonNullable<
    GameState["pendingNormalMaintenanceRewards"]
  >;
  /** Completed normal maintenance, including turns with no reward source. */
  normalMaintenanceThisTurn?: {
    turnSerial: number;
    controllers: Side[];
    postPassUsedDefinitionIds?: number[];
  };
  pendingCorpMaintenanceRewards?: {
    sourceId: CardInstanceId;
    kind: "draw" | "repair";
    amount: number;
  }[];
  /** First actual basic Advance inside each fort, regardless of reward sources. */
  normalRootAdvanceThisTurn?: {
    turnSerial: number;
    serverIds: Array<Exclude<ServerId, "new_remote">>;
  };
  pendingNormalAdvanceRewards?: {
    originActionId: string;
    turnSerial: number;
    serverId: Exclude<ServerId, "new_remote">;
    targetCardId: CardInstanceId;
    /** Optional advance-menu decision, valid until an intervening choice or reaction. */
    selectedSourceCardIds?: CardInstanceId[];
    remaining: Array<{
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      creditCost: number;
      amount: number;
    }>;
  };
  /** Paid Runner on-play effects resume after draw windows or a later tag choice. */
  pendingRunnerOnPlay?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    originAction: LegalAction;
    freeMaintenanceChronicle?: ChronicleFlowCursor;
    turnSerial: number;
    nextEffectIndex: number;
    creditGainOrdinal: number;
    stage: "effects" | "tag_choice" | "free_maintenance_choice" | "hardware_reveal_choice";
    selectedGripHardwareId?: CardInstanceId;
    selectedTagAmount?: number;
  };
  /** Bound, completed own program trashes awaiting an optional reserve decision. */
  pendingTrashedProgramReserve?: {
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    turnSerial: number;
  }[];
  trashedProgramReserveUsed?: Record<CardInstanceId, number>;
  /** Next-turn reserve choice and its exact, possibly suspended installation. */
  pendingRunnerReserveTrade?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetCardId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    preparedTurnSerial: number;
    turnSerial: number;
    originActionId: string;
    stage: "choosing" | "installing" | "complete";
    normalInstallActionId?: string;
    installAction?: LegalAction;
  };
  /** Optional hand installations without another action, following acquisition or a printed bundle grant. */
  /** Paid Deck host switch. The parked Deck is out of play even during an intervening response. */
  pendingRunnerDeckHostSwitch?: {
    hostId: CardInstanceId;
    parkedId: CardInstanceId;
    memoryLimitBefore: number;
    stage: "choosing" | "installing";
    selectedId?: CardInstanceId;
  };
  pendingRunnerStartGripInstall?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    turnSerial: number;
    stage: "installing" | "overload_ready" | "overload_choosing" | "resume";
  };
  pendingRunnerDrawInstall?: {
    /** Present for the true draw/install profile; other granted-install profiles have their own results. */
    chronicle?: ChronicleFlowCursor;
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    originActionId: string;
    turnSerial: number;
    stage: "drawing" | "choosing" | "installing" | "choosing_run";
    drawnCount: number;
    installThenRun?: { completed: boolean };
    hardwareBundle?: {
      remaining: number;
      discountAvailable: boolean;
    };
    searchResult?: {
      /** Present on the revealed Stack-to-Grip optional-install profile. */
      chronicle?: ChronicleFlowCursor;
      resolvedAtStateVersion?: number;
      targetCardIds: CardInstanceId[];
      filter: CardToGripSearchFilter;
    };
    drawSequenceId?: number;
    normalInstallActionId?: string;
    installAction?: LegalAction;
  };
  pendingRunnerLicenseCorpTrash?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    drawSequenceId?: number;
    drawnCount?: number;
  }>;
  pendingRunnerHardwareTrashCollateral?: Array<{
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
  }>;
  /** A direct run whose resource has already been paid. No selectable second grant. */
  pendingResourceSacrificeRun?: {
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    paidResourceId: CardInstanceId;
    paidResourceDefinitionId: CardDefinitionId;
    serverId: import("./server-ids").RemoteServerId;
    turnSerial: number;
  };
  /** Proceeds held until the last departure and its reactions finish. */
  pendingRunnerSale?: {
    sourceCardId: CardInstanceId;
    trashedCardIds: CardInstanceId[];
  };
  /** Concurrent leave-play payments awaiting the Runner's order with damage. */
  pendingRunnerDeparturePayments?: {
    sources: Array<{ sourceCardId: CardInstanceId; sourceDefinitionId: CardDefinitionId }>;
    next?: "payment" | "damage";
  };
  pendingRunnerOwnDepartureDamage?: Array<{
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    nextPacket: number;
  }>;
  pendingRunnerDepartureReactions?: Array<{
    watcherId: CardInstanceId;
    watcherDefinitionId: CardDefinitionId;
    departedId: CardInstanceId;
    departedDefinitionId: CardDefinitionId;
    departedType: "program" | "hardware" | "resource";
    departedWasHidden?: true;
  }>;
  pendingNormalMaintenanceFollowup?: {
    turnSerial: number;
    wearSources: CardInstanceId[];
    bonusRunSource?: CardInstanceId;
  };
  pendingNormalMaintenanceRewards?: {
    returnActiveSide?: Side;
    turnSerial: number;
    targetCardId: CardInstanceId;
    remaining: Array<{
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      amount: number;
      chronicle?: ChronicleFlowCursor;
    }>;
    drawing?: {
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      amount: number;
      chronicle: ChronicleFlowCursor;
      drawnCount: number;
      drawSequenceId?: number;
    };
  };
  /** Automatic scored-agenda gains; an ordinary replacement may suspend them. */
  pendingMaintenanceEntryCreditRewards?: {
    returnActiveSide?: Side;
    remaining: Array<{
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      amount: number;
    }>;
    suspendedChoice?: PendingChoice;
  };
  randomCounter: number;
  randomDrawRecords: RandomDrawRecord[];
  aiTurnPlanRandomCounter?: number;
  aiTurnPlanRandomDrawRecords?: AiTurnPlanRandomDrawRecord[];
  activeSide: Side;
  phase: Phase;
  timingPoint: TimingPointId;
  corp: CorpState;
  runner: RunnerState;
  specialZones?: SpecialZoneState;
  cardInstances: Record<CardInstanceId, CardInstance>;
  eventLog: GameJournalEvent[];
  winner: Winner | null;
  gameEndReason?: GameEndReason;
  agendaPointsToWin: number;
  setup?: SetupState;
  /** An exchange has already paid its costs; resume only its bound normal install. */
  pendingRunnerProgramSwap?: {
    originActionId: string;
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    capabilityId: CanonicalCapabilityId;
    returnedProgramId: CardInstanceId;
    programCardId: CardInstanceId;
    normalInstallActionId: string;
    installAction: LegalAction;
  };
  pendingChoice?: PendingChoice;
  pendingCorpRootDepartures?: Array<{
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    cause: "overwrite" | "runner_trash";
    advancement: number;
    amount: number;
    resumeSide?: Side;
  }>;
  pendingAardvarkBreakerContinuation?: {
    aardvarkId: CardInstanceId;
    breakerId: CardInstanceId;
    encounteredIceId: CardInstanceId;
    originalLegalAction: LegalAction;
    createdAtStateVersion: number;
  };
  corpUpgradeExchange?: {
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    predecessorId: CardInstanceId;
    predecessorDefinitionId: CardDefinitionId;
    serverId: Exclude<ServerId, "new_remote">;
    stage: "search" | "install" | "complete";
    replacementId?: CardInstanceId;
    replacementRezzed?: boolean;
    creditsPaid: number;
  };
  hqUpgradeInstallSequence?: {
    originActionId: string;
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    eligibleCardIds: CardInstanceId[];
    installedCardIds: CardInstanceId[];
    serverId?: Exclude<ServerId, "new_remote">;
    maxCards: number;
    drawCount: number;
    creditsPaid: number;
    stage: "install" | "drawing";
    handSizeBeforeDraw?: number;
  };
  hqInstallRezSequence?: HqInstallRezSequenceState;
  pendingAddTagContinuation?: PendingAddTagContinuation;
  tagAvoidanceDrawFrames?: TagAvoidanceDrawFrame[];
  corpHandArchiveSequence?:
    | {
        kind: "draw_bottom";
        sourceId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        stage: "drawing" | "choose";
      }
    | {
        kind: "rd_reorder_draw";
        sourceId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        maxLookCount: number;
        drawCount: number;
        topCardIds: CardInstanceId[];
        stage: "arrange" | "drawing";
      }
    | {
        kind: "draw_discard";
        sourceId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        discardCount: number;
        iceDiscardCreditBonus?: number;
        /** HQ snapshot across the exclusive native draw/replacement transaction. */
        hqCountBeforeDraw: number;
        drawTransaction: { transactionId: number; drawnCount: number };
        stage: "drawing" | "choose";
      }
    | {
        kind: "discard_gain_draw";
        sourceId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        sourceAbilityId: CanonicalCapabilityId;
        turnSerial: number;
      }
    | {
        kind: "archives_bottom";
        sourceId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
      }
    | {
        kind: "hq_before_access";
        sourceId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        runId: RunId;
        stage: "choose" | "drawing";
      }
    | {
        kind: "access_recovery";
        runId: RunId;
        sourceId: CardInstanceId;
        sourceDefinitionId: CardDefinitionId;
        targets: Array<{
          cardId: CardInstanceId;
          definitionId: CardDefinitionId;
        }>;
        decidedSources: CardInstanceId[];
        completeCurrentAccess: boolean;
      };
  pendingTraceProgramTrashContinuation?: {
    traceId: TraceId;
    traceStep: "start_reaction" | "runner_bid" | "post_bid_link";
    additionalTagAmount?: number;
  };
  pendingTraceHardwareWreckerContinuation?: {
    origin: TraceHardwareOrigin;
    sourceCardInstanceId: CardInstanceId;
  } & (
    | { stage: "select_hardware" }
    | {
        stage: "trash_prevention";
        targetHardwareId: CardInstanceId;
        publicTargetDefinitionId: CardDefinitionId | null;
        /** The hardware was settled before the rest of the trash event or the hit. */
        trashReported?: true;
      }
  );
  pendingCorpCreditGainReplacement?: {
    /** Preserved after an unsuccessful run has left the board. */
    runId?: RunId;
    requestedAmount: number;
    baseAmount: number;
    bonusAmount: number;
    creditsBefore: number;
    modifierSourceDefinitionIds: CardDefinitionId[];
    investmentFirmSourceIds: CardInstanceId[];
    sourceDefinitionId?: CardDefinitionId;
    sourceCardId?: CardInstanceId;
    sourceKind: string;
    sourceReason: string;
    serverId?: Exclude<ServerId, "new_remote">;
    serverLabel?: string;
    continuation?: CardCreditGainContinuation;
  };
  pendingRunStartSourceOrder?: {
    runId: RunId;
    remaining: Array<{
      kind: "card_implementation" | "random_strength";
      sourceCardId: CardInstanceId;
    }>;
  };
  pendingPreventableTrashCostContinuation?: {
    kind: "runner_run_strength_boost";
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetCardId: CardInstanceId;
    runId: RunId;
    amount: number;
    duration: "current_run" | "current_encounter";
    mode: "safe" | "die";
    dieAlternative?: { sides: 6; successAtLeast: number; amount: number };
  };
  pendingRevealedStackProgramInstall?: {
    choice: ChoiceRequest;
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    selectedProgramId: CardInstanceId;
    runId: RunId;
    trashResolved: boolean;
    sourceTrashed?: boolean;
    backedUpOnDefinitionId?: CardDefinitionId;
    prevention?: {
      sourceDefinitionId: CardDefinitionId;
      disposition: "trashed" | "returned" | "retained";
      preventedCount: number;
      paidCredits?: number;
    };
  };
  pendingMurphyProgramChecks?: Array<{
    programId: CardInstanceId;
    programDefinitionId: CardDefinitionId;
    markerCount: number;
    paidAtStateVersion: number;
  }>;
  pendingCorpProgramInstallMarkers?: Array<{
    programId: CardInstanceId;
    programDefinitionId: CardDefinitionId;
    sources: CardInstanceId[];
    resumeSide?: Side;
  }>;
  pendingRunEndTrashContinuation?: {
    runId: RunId;
    deferActionDebtConsumption: boolean;
    remainingSourceCardIds: CardInstanceId[];
    activeSourceCardId?: CardInstanceId;
    activeSourceDefinitionId?: CardDefinitionId;
    activeRipThresholdCount?: number;
    effectCount: number;
    preventedOrReplacedCount: number;
    trashedDefinitionIds: CardDefinitionId[];
  };
  pendingBrokenIceVirusCounterChoice?: {
    /** Actual originating run captured before the assignment choice opens. */
    runId: RunId;
    counterType: "pattel";
    sources: Array<{
      sourceCardId: CardInstanceId;
      amount: number;
    }>;
    targetIceIds: CardInstanceId[];
  };
  pendingCorpHardwareTrashThenDamage?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    stage: "selecting" | "trashing" | "damage";
    selectedTargetIds: CardInstanceId[];
    trashedDefinitionIds: CardDefinitionId[];
  };
  pendingRunnerInstalledMultiTrash?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    effectKind:
      | "trash_runner_resources_if_tagged"
      | "trash_runner_resources"
      | "trash_cybernetics_then_unpreventable_meat_damage"
      | "installed_hardware_trash_by_counter"
      | "access_hardware_trash_by_advancement"
      | "access_program_trash_by_advancement"
      | "access_daemon_trash";
    targetCardType: "resource" | "hardware" | "program" | "daemon";
    chooser?: "corp" | "runner";
    usesAdvancement?: boolean;
    accessTargetCounter?: {
      effectIndex: number;
      counterType: "rip";
      minimum: number;
    };
    minimumTargets: number;
    maximumTargets: number;
    selectionOrdering: "ordered" | "unordered";
    excludesSubtype?: string;
    requiresSubtype?: string;
    eligibleTargets: Array<{
      cardInstanceId: CardInstanceId;
      choiceValue: string;
    }>;
  };
  pendingVirusCounterPrevention?: {
    targets: Array<
      | {
          kind: "card";
          cardId: CardInstanceId;
          counterType: Exclude<CounterType, "pattel">;
          successfulRunSource?: never;
        }
      | {
          kind: "card";
          cardId: CardInstanceId;
          counterType: "pattel";
          /** Captured at successful-run assignment, before any prevention suspension. */
          successfulRunSource: {
            runId: RunId;
            sourceCardInstanceId: CardInstanceId;
            sourceDefinitionId: CardDefinitionId;
            sourceTitle: string;
            targetScope: Extract<import("./events").PublicCounterMutationScope, { kind: "installed_corp_card" }>;
            targetDefinitionId?: CardDefinitionId;
          };
        }
      | {
          kind: "corp_pool";
          counterType: PurgeableRunnerVirusCounterType;
        }
      | {
          kind: "server_pool";
          serverId: Exclude<ServerId, "new_remote">;
          counterType: PurgeableRunnerVirusCounterType;
        }
      | {
          kind: "pox_server" | "fait_server";
          serverId: Exclude<ServerId, "new_remote">;
          runId: RunId;
          sourceCardInstanceId: CardInstanceId;
          sourceDefinitionId: CardDefinitionId;
          sourceTitle: string;
        }
    >;
  };
  pendingCorpDraw?: CorpDrawTransaction;
  /** Ordered card effects resume only after the actual Runner draw and its choices. */
  pendingCardEffectDrawContinuation?: CardEffectDrawContinuation;
  pendingCardEffectDiscardContinuation?: CardEffectDiscardContinuation;
  runnerDrawSequence?: RunnerDrawSequence;
  resourceControlDrawReceipts?: import("./events").ResolvedGameEffect[];
  imminentEvent?: ImminentEvent;
  temporaryProgramInstallReturns?: TemporaryProgramInstallReturn[];
  /** Cancelled on the first departure, even if the same physical card is installed again. */
  temporaryRunnerConnectionReturns?: {
    cardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
  }[];
  eventModificationWindow?: EventModificationWindow;
  replacementWindow?: ReplacementWindow;
  runnerTagAvoidance?: RunnerTagAvoidanceState;
  runnerActionsPerTurnOverride?: number;
  runnerPermanentMeatDamagePrevention?: boolean;
  eventModificationHarness?: EventModificationTestHarness;
  runnerCostPenaltySupportWindow?: {
    windowId: RunnerPaymentWindowId;
    originalActionId: string;
    amountDue: number;
    kind: "cost" | "penalty";
    createdAtStateVersion: number;
    runnerCreditTarget?: number;
    installActionGrant?: TurnBoundExtraActionGrant;
    revealedSearchInstallOrigin?: {
      cursor: ChronicleFlowCursor;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      originActionId: string;
      selectedCardId: CardInstanceId;
      foundDefinitionIds: CardDefinitionId[];
    };
    prepaidRunContinuation?: {
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      sourceAbilityId: CanonicalCapabilityId;
      targetServerId: Exclude<ServerId, "new_remote">;
      paidActivationStateVersion: number;
    };
    paymentContext?:
      | "runner_pool"
      | "runner_install"
      | "runner_program_install"
      | "runner_run"
      | "runner_run_start"
      | "runner_access_trash"
      | "runner_steal_agenda"
      | "runner_trace_bid"
      | "runner_activated_ability";
  };
  specialZoneHarness?: SpecialZoneTestHarness;
  deckMetadata?: {
    runner: DeckPublicMetadata;
    corp: DeckPublicMetadata;
  };
  pendingScopedExposure?: ScopedExposureBatch;
  pendingCorpMulticompile?: {
    sourceId: CardInstanceId;
    rows: import("./pending-choices").CorpMulticompileStep[];
    nextIndex: number;
    subtypeCardId: CardInstanceId;
    executed: {
      definitionId: CardDefinitionId;
      serverId: ServerId;
      installCredits: number;
      rezCredits: number;
    }[];
    chargedInstallCredits: number;
    interrupted?: true;
  };
  pendingSwappedIceRez?: {
    sourceId: CardInstanceId;
    currentlyResolving?: CardInstanceId;
    remaining: CardInstanceId[];
  };
  run?: RunState;
  trace?: TraceState;
  paidScoredFortIceStrength?: Array<{
    serverId: Exclude<ServerId, "new_remote">;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    turnSerial: number;
  }>;
  temporaryFortIceStrengthModifiersUntilEndOfTurn?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    serverId: "rd";
    amount: number;
    turnSerial: number;
  }>;
  temporaryIceStrengthModifiersUntilEndOfTurn?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetIceId: CardInstanceId;
    amount: number;
    turnSerial: number;
    expires: "turn_end";
  }>;
  temporaryBreakerStrengthModifiersUntilEndOfTurn?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetBreakerId: CardInstanceId;
    amount: number;
    turnSerial: number;
    expires: "turn_end";
  }>;
  temporaryRunnerMemoryLimitModifiersUntilEndOfTurn?: Array<{
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    amount: number;
    turnSerial: number;
    expires: "turn_end";
  }>;
  secretSpendComparison?: {
    source: "secret_spend_compare";
    runId: RunId;
    sourceIceId: CardInstanceId;
    subroutineIndex: number;
    corpSpend?: number;
  };
  secretSpendGuessRunSecret?: {
    sourceCardId: CardInstanceId;
    hiddenAmount: number;
  };
  delayedAccessEffects?: Array<{
    kind: "delayed_agenda_access_replacement";
    agendaId: CardInstanceId;
    serverId: Exclude<ServerId, "new_remote">;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    resolveAt: "runner_start_turn";
  }>;
  runnerDelayedEffectInstances?: RunnerDelayedEffectInstance[];
  /** Cleared by real installation loss, never by position changes or turn refresh. */
  preparedIceEncounters?: PreparedIceEncounter[];
  activeObligationDebtCount?: number;
  corpTemporaryInstallRezCredits?: {
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    remaining: number;
    usableFor: "corp_install_or_rez";
    returnUnusedAtTurnEnd: true;
  };
  exposePreventionWindow?: {
    targetCardId: CardInstanceId;
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    scope: "inside_data_fort" | "any_installed";
    createdAtStateVersion: number;
  };
  corpBonusAgendaPoints?: number;
  /** Agenda points received by transfer, not attached to any scored card. */
  runnerBonusAgendaPoints?: number;
  identityAbilityUsage?: Partial<
    Record<
      Side,
      { setupAbilities: string[]; turn: number; usedThisTurn: string[] }
    >
  >;
  runnerTurnFlags?: {
    /** Pause remaining start effects until an ordered-program MU checkpoint clears. */
    orderedProgramStartMemoryPending?: true;
    stoleAgendaThisTurn: boolean;
    stoleAgendaLastTurn: boolean;
    stolenAgendaIdsThisTurn?: CardInstanceId[];
    /** Private identities of agendas truly accessed during this Runner turn. */
    accessedAgendaIdsThisTurn?: CardInstanceId[];
    stolenAgendaAdvancementCountersThisTurn?: number;
    stolenAgendaAdvancementCountersLastTurn?: number;
    runnerReceivedTagThisTurn?: boolean;
    stoleResearchAgendaThisTurn?: boolean;
    stoleGrayOpsAgendaThisTurn?: boolean;
    stoleBlackOpsAgendaThisTurn?: boolean;
    runAttemptsThisTurn?: number;
    runnerRunQuotaResolvedThisTurn?: true;
    /** The Runner has committed to turn end. Only closing abilities and the final pass remain. */
    runnerEndTurnCommitted?: true;
    runAttemptsLastTurn?: number;
    runAttemptsThisGame?: number;
    trashedNodeThisTurn?: boolean;
    trashedNodeLastTurn?: boolean;
    trashedAdvertisementThisTurn?: boolean;
    trashedTransactionsThisTurn?: boolean;
    distinctFortRunSequence?: import("./run-state").RunnerDistinctFortRunSequence;
    distinctFortRunSequenceUsedDefinitions?: CardDefinitionId[];
    pendingSequences?: MultiServerSuccessSequenceState[];
    /** Receipt for two consecutive no-click runs already paid for at this turn's end. */
    runnerEndRunPair?: {
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      sourceAbilityId: CanonicalCapabilityId;
      turnSerial: number;
      outcomes: [boolean] | [boolean, boolean] | [];
      activeRunId?: RunId;
    };
    runnerEndRunPairUsedTurnSerial?: number;

    installedResourceIdsThisTurn?: CardInstanceId[];
    installedResourceIdsLastTurn?: CardInstanceId[];
    successfulHqRunThisTurn?: boolean;
    successfulRdRunThisTurn?: boolean;
    successfulRunThisTurn?: boolean;
    lastSuccessfulRunServerId?: Exclude<ServerId, "new_remote">;
    blackOpsLiberatedOrTrashedDuringSuccessfulHqOrRdRunThisTurn?: boolean;
    damagePreventionUsage?: Record<CardInstanceId, number>;
    /** Continuous across turns; each spent runner action advances the ordinal. */
    runnerActionOrdinal?: number;
    /** Present only while the root runner action is being initiated. */
    currentRunnerActionOrdinal?: number;
    lastDamageRunnerActionOrdinal?: number;
    abilityUsedSourceIdsByLimitKey?: Record<string, CardInstanceId[]>;
    restrictedActionGrants?: RestrictedActionGrantBucket;
    strengthMarkerCentralRunUsedSourceIds?: CardInstanceId[];
    resourceSacrificeRemoteRunUsedSourceIds?: CardInstanceId[];
    storedAccessTrashRunUsedDefinitionIds?: CardDefinitionId[];
    hardwareTrashRestrictedRunUsed?: {
      turnSerial: number;
      sourceIds: CardInstanceId[];
    };
    restrictedRunGrants?: import("./restricted-run-grant").RunnerRestrictedRunGrant[];
    startOfTurnFloatingCreditsApplied?: boolean;
    incubatorPendingTransforms?: number;
    maintenanceBonusRunSource?: CardDefinitionId;
    /** Public grant kept until the decision, independent of the run's later cleanup. */
    runEndBonusRun?: {
      sourceDefinitionId: CardDefinitionId;
      openedAtStateVersion?: number;
    };
    bonusRunPending?: boolean;
    requiredInstallRuns?: {
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
    }[];
    forgoNextActionPending?: boolean;
    forgoNextActionsPending?: number;
    /** Public causes retained until the deferred action debt is actually consumed. */
    futureActionDebtSources?: Array<{
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      amount: number;
      precedingActions: number;
      reason?: "start_of_turn";
    }>;
    runLockActionsPending?: number;
    runnerRunLockCreditCost?: number;
    delayedInstallStartTurnResolvedSourceIds?: CardInstanceId[];
    runnerStartOfTurnResolvedSourceIds?: CardInstanceId[];
    temporaryNamedIceDerez?: {
      target: CardInstanceId;
      targetDefinitionId: CardDefinitionId;
      sourceDefinitionId: CardDefinitionId;
    }[];
    runnerEndProgramRollResolvedSourceIds?: CardInstanceId[];
    privateRdPreview?: {
      cardIds: CardInstanceId[];
      stateVersion: number;
      rngCursor: number;
    };
    privateStackPreview?: {
      cardIds: CardInstanceId[];
      stateVersion: number;
      actionOrdinal: number;
      rngCursor: number;
    };
    successfulRunExtraRunPending?: boolean;
    successfulRunExtraRunUsedThisTurn?: boolean;
    delayedEndTurnEffects?: Array<{
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      abilityKey: string;
      kind: "damage";
      damageType: DamageType;
      amount: number;
      preventable: boolean;
    }>;
    delayedCorpInstalledCardTrashAtTurnEndIds?: CardInstanceId[];
    persistentModifiers?: Array<{
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      kind: "runner_extra_actions_per_turn";
      amount: number;
    }>;
    corpRezzedIceThisTurn?: number;
    lastRezzedBlackIceThisTurn?: {
      cardId: CardInstanceId;
      definitionId: CardDefinitionId;
      serverId: Exclude<ServerId, "new_remote">;
    };
    runOnlyActionUsedSourceIdsThisTurn?: CardInstanceId[];
  };
  corpTurnFlags?: {
    paidFortIceStrengthEndWindow?: true;
    /** Completed ICE installations during the Corp turn, irrespective of later zone changes. */
    installedIceThisTurn: boolean;
    /** Snapshot of the last completed Corp turn; false before the first one. */
    installedIceLastTurn: boolean;
    scoredBlackOpsAgendaThisTurn: boolean;
    scoredBlackOpsAgendaLastTurn: boolean;
    restrictedActionGrants?: RestrictedActionGrantBucket;
    counterPreventionUsedSourceIdsThisTurn?: CardInstanceId[];
    corpMandatoryBaseDrawSkipped?: true;
    scoredAgendaStartDrawChoiceResolvedSourceIds?: CardInstanceId[];
    scoredAgendaStartDrawChoiceSelectedSourceIds?: CardInstanceId[];
    corpStartOfTurnResolvedSourceIds?: CardInstanceId[];
    pdcaUsedSourceIdsThisTurn?: CardInstanceId[];
    fortActivityServerIdsSinceCorpTurnStart?: Array<
      Exclude<ServerId, "new_remote">
    >;
  };
  ambushHarness?: {
    enabled: boolean;
    triggerDefinitionId?: CardDefinitionId;
  };
  poxCountersByServer?: Partial<
    Record<Exclude<ServerId, "new_remote">, number>
  >;
  serverAgendaCostCountersByServer?: Partial<
    Record<Exclude<ServerId, "new_remote">, number>
  >;
  spyCountersByServer?: Partial<
    Record<Exclude<ServerId, "new_remote">, number>
  >;
  /** Persistent Runner status, independent of the operation's current zone. */
  runnerRunQuota?: { sourceDefinitionId: CardDefinitionId; markers: number };
  runnerCyberPsychosis?: {
    sourceDefinitionId: CardDefinitionId;
    markers: number;
  };
  purgeableRunnerVirusCounters?: PurgeableRunnerVirusCounterState;
  corpRunnerVirusCounterPreventionCharges?: number;
  corpActionDebt?: CorpActionDebtState;
  actionEconomy?: ActionEconomyState;
  runnerVirusPurgeWindow?: RunnerVirusPurgeWindowState;
  runnerAgendaPointsToForfeit?: number;
  cancelledDamagePreventionSourceIdsUntilEndOfTurn?: CardInstanceId[];
};

export type AiTurnPlanRandomDrawRecord = RandomDrawRecord & {
  domain: "ai_turn_plan_selection";
};
