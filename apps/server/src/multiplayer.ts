import type { ApiMatchInterruptionPolicy, ApiMatchPauseRequest } from "@netgrid/shared";
import { beginMatchInterruption, canAbortAbsentOpponent, dateAfter, matchInterruptionFor, matchInterruptionHidden, type StoredMatchInterruption, type StoredMatchDecisionActivity } from "./match-interruption";
import { matchInterruptionPolicy } from "./match-interruption-policy";
import { hasHumanAiRegularAction, humanAiPlayerSide, humanAiInterruptionFor, humanAiNextDeadline, humanAiResumeDeadline, humanAiOfflineExpired } from "./human-ai-interruption";
import { CORP_AI_VARIANTS, corpBotDisplayName, isCorpAiVariant, type CorpAiVariant, isPortraitId } from "@netgrid/shared";
import { performanceListHash } from "@netgrid/ai/deck-performance";
import type { MatchDeckPerformanceBinding } from "./deck-performance-reader";
import type { captureDeckVersions } from "./deck-performance";
import type { LobbyOptions } from "@netgrid/shared";
import {
  createLobbyAccess,
  checkLobbyPin,
  type LobbyPinVerifier,
} from "./lobby-access";
import { seriesDecisionFor } from "./series-result";
import { historicalActorView } from "./historical-actor-view";
import {
  PrivateDiagnosticCaptureStore,
  type DiagnosticCapturedPosition,
} from "./private-diagnostic-capture";
import { aiFailureSite } from "./ai-failure-site";
import { createIssueReference, isIssueReference, type IssueReference } from "./issue-reporter";
import {
  DEFAULT_RULES_FORMAT,
  MATCH_RANDOM_ALGORITHM,
  RULES_FORMAT_REVISION,
  isRulesFormatId,
  type RulesFormatId,
} from "@netgrid/shared";
import { validLobbySnapshot } from "./deck-setup";
import {
  advanceCardOrders,
  changeCardOrder,
  type StoredCardOrders,
} from "./board-card-order";
import {
  isMatchEventId,
  type BoardCardOrderSubmission,
  type CardDefinitionId,
  type MatchEventId,
  type RandomPurpose,
} from "@netgrid/shared";
import { createHash, randomBytes } from "node:crypto";
import {
  containsSeed,
  drawLobbySideSwap,
  MatchSeedError,
  newMatchSeed,
} from "./match-seed";
import { assignedDeckSnapshot, type PrivateSealedSolo } from "./sealed-solo-decks";
import { SealedSessionError } from "./sealed-sessions";
import { isDeepStrictEqual } from "node:util";
import { setTimeout as yieldToEventLoop } from "node:timers/promises";
import { UpdateAdmission } from "./update-admission";
import type { AiDecisionWorkerPool } from "./ai-decision-worker-pool";
import {
  chooseLiveAiAction,
  type LiveAiDecision,
  type LiveAiQuotes,
} from "./ai-decision-worker";
import { probeHistoricalEngineState } from "./maintenance-engine-probe";
import {
  AiDecisionChronicle,
  AiDeckSnapshotRuntimeError,
  assertValidAiDeckSnapshotForRuntime,
  beliefStateInvariantSignature,
  buildAiDecisionInput,
  createAiDecisionInputJob,
  createMaestroQuote,
  isMaestroWindow,
  buildCorpStrategicIntentProfile,
  buildPlanningStateIdentity,
  buildRunnerStrategicIntentProfile,
  chooseAiAction,
  lateCorpCampaignRezActions,
  exportAiRuntimeCheckpoint,
  isAiDeckSnapshotRuntimeError,
  residentPlanPortfolioSnapshot,
  reconstructBeliefState,
  releaseAiMatchRuntime,
  restoreAiRuntimeCheckpoint,
  restoreResidentPlanPortfolioMemorySnapshot,
  deferredNormalAdvanceActions,
  withDecisionLocalCorpPunishRouteQuotes,
  type AiDeckSnapshotRuntimeErrorCode,
  type AiDeckSnapshotRuntimeExpectation,
  type AiDecisionInputWithDeckCapabilities,
  type AiRuntimeCheckpointV1,
  type ResidentPlanPortfolio,
  type RunnerOpponentModel,
} from "@netgrid/ai";
import { sharedReplayAccess, type ReplaySharing } from "@netgrid/shared";
import { renderGamebook } from "./gamebook-export";
import type { GamebookLocale } from "./gamebook-localization";
import { handFor, sideValue, stringValue } from "./match-state-readers";
import { buildEngineDeck, type DeckSnapshot } from "@netgrid/decks";
import {
  applyAction,
  applyMatchActionOffer,
  applyRandomizedIceInstallSelection,
  applyRandomizedTurnPlanSelection,
  applyRandomizedTraceBidSelection,
  createGame,
  getLegalActions,
  getPlayerView,
  hashState,
  stateHashRulesContextFingerprint,
  isHiddenInfoBarrierEvent,
  normalizeTraceRulesProfile,
  replayEvents,
  quoteCorpPunishRoute,
  playerRuleQueries,
  CARD_DEFINITIONS_BY_ID,
} from "@netgrid/engine";
import {
  AI_DECISION_DEBUG_SCHEMA_VERSION,
  CURRENT_RULES_BASELINE,
  isAccountMatchStatus,
  isApiMatchCardPool,
  sanitizeAiDecisionDebug,
  type ApiAiPacingMode,
  type ApiAiTurnPresentationState,
  type ApiConnectionQuality,
  type ApiGameResultReason,
  type ApiGameResultSummary,
  type ApiLifecycleResultSummary,
  type ApiLobbyChatMessage,
  type ApiLobbyParticipantPayload,
  type ApiLobbyPayload,
  type ApiMatchCardPool,
  type ApiMatchFormat,
  type ApiMatchMode,
  type ApiMatchDeckMode,
  type ApiMatchResultSnapshot,
  type ApiMatchStartLobbyPayload,
  type ApiMatchStatus,
  type ApiSeriesPlayerSlot,
  type ApiRecentGameResult,
  type ApiRecentResultEntry,
  type ApiRecentSeriesGameResult,
  type ApiRecentSeriesResult,
  type ApiSeriesResultSummary,
  type ApiSeriesMode,
  type ApiSeriesStatus,
  type ApiSidePayload,
  type ApiPlayerClockConfig,
  type PlayerClockGraceReset,
  DEFAULT_PLAYER_CLOCK_GRACE_RESET,
  type ApiPlayerClockSnapshot,
  type ApiPlayerClockUpdate,
  PLAYER_CLOCK_VISIBILITY_LEASE_MS,
  type ApiPendingUndoRequest,
  type ApiPlayerIdentityKind,
  type PortraitId,
  type ApiPublicMatchListEntry,
  type ApiAccountActiveMatch,
  type ApiReplayAnalysisFrame,
  type ApiSpectatorView,
  type AiDecision,
  type AiDifficulty,
  type AiDecisionDebug,
  type AiDecisionInput,
  type ApplyActionOptions,
  type CorpPunishRouteQuoteSet,
  type DeckPublicMetadata,
  type EngineError,
  type EngineResult,
  type GameEvent,
  type GameState,
  type LegalAction,
  type MatchActionSubmission,
  type PlayerAction,
  type PlayerController,
  type PlayerView,
  type PublicGameEvent,
  type RulesBaseline,
  type Side,
  type StandardDeckGuideRef,
  type TraceRulesProfile,
  type Winner,
} from "@netgrid/shared";
import {
  deckSetupForParticipants,
  resolveParticipantDeckSetup,
  resolveParticipantDeckPair,
  standardDeckGuideRefForSnapshot,
  type AiDeckPolicy,
  type MatchDeckSelectionInput,
  type ParticipantDeckPairInput,
  type ResolvedDeckSetup,
  type ResolvedParticipantDeckPair,
  type ResolvedParticipantDeckSetup,
} from "./deck-setup";
import {
  projectEngineEventToServerRecord,
  projectEngineEventToPublicEvent,
  projectReplayEventsForPerspective,
  type ReplayPerspective,
  type ConnectionGripReveal,
  type ServerEventRecord,
} from "./event-projection";
import {
  envValue,
  LOCAL_DEFAULT_SERVER_BASE_URL,
  LOCAL_DEFAULT_TOKEN_SALT,
  LOCAL_DEFAULT_WEB_BASE_URL,
  trimTrailingSlash,
} from "./internet-hardening";
import {
  buildSidePayload,
  chronicleEventWithoutAiDebug,
  visibleEventTail,
  allowsMatchChat,
  playerSlotForSession,
  portraitForSide,
} from "./multiplayer-payload";
import {
  buildOpenHandPlayerViews,
  buildSpectatorPlayerViews,
  spectatorEvent,
} from "./spectator-view";
import { chronicleTurnNumberForEvent } from "./chronicle-turn-context";
import {
  currentSideOffers,
  lateCorpCampaignWindowActions,
  runnerPaidWindowForPacing,
} from "./current-side-offers";
import {
  publicEventHistorySummary,
  type PublicEventHistorySummary,
  type StoredPublicEventHistory,
} from "./public-event-history";
import type {
  BackupManifest,
  StorageHealth,
  StorageMaintenanceCleanupApplyInput,
  StorageMaintenanceCleanupApplyResult,
  StorageMaintenanceCleanupFilters,
  StorageMaintenanceCleanupPolicy,
  StorageMaintenanceCleanupPolicyInput,
  StorageMaintenanceCleanupPolicyRunResult,
  StorageMaintenanceCleanupPreview,
  StorageMaintenanceAiDecisionTraceDetail,
  StorageMaintenanceAiDecisionTraceIndexEntry,
  StorageMaintenanceAiDecisionTraceMatchEntry,
  StorageMaintenanceMatchAnalysisBundle,
  StorageMaintenanceMatchAnalysisFilters,
  StorageMaintenanceDecisionAnalysisSource,
  StorageMaintenanceMatchDetail,
  StorageMaintenanceMatchEntry,
  StorageMaintenanceMatchFilters,
  StorageMaintenanceOptimizeResult,
  StorageMaintenanceSnapshotCompactionResult,
  StorageMaintenanceSummary,
} from "./storage-sqlite";
import {
  aiAttemptStateSnapshotId,
  INITIAL_STATE_SNAPSHOT_ID,
  preActionStateSnapshotId,
  type StateSnapshotId,
} from "./state-snapshot-id";
import { maintenancePrivateReplayProof } from "./maintenance-private-replay-proof";

export type MatchStatus = ApiMatchStatus;
export type HostSideSelection = Side | "random";
export type MatchMode = ApiMatchMode;
export type MatchFormat = ApiMatchFormat;
export type MatchCardPool = ApiMatchCardPool;
export type AiPacingMode = ApiAiPacingMode;
export type AiDecisionTraceMode = "off" | "summary" | "detailed";
export type TokenKind = "join" | "session" | "reconnect" | "recovery";
export type UndoStatus = "requested" | "accepted" | "declined" | "blocked";
export type SeriesPlayerSlot = ApiSeriesPlayerSlot;
export type SeriesStatus = ApiSeriesStatus;
export type ConnectionQuality = ApiConnectionQuality;

const AI_DECISION_DETAIL_SECTION_TRACE_LIMIT = 8;
const AI_DECISION_DETAIL_SECTION_PRIORITY_IDS = [
  "runner_run_plan",
  "plan_execution",
  "plan_portfolio",
  "plan_action_routes",
] as const;

export type MatchSettings = {
  rulesFormatId: RulesFormatId;
  agendaPointsToWin: number;
  matchFormat: MatchFormat;
  seriesGamesPlanned?: number;
  cardPool?: MatchCardPool;
  playerClock?: ApiPlayerClockConfig;
  traceRulesProfile?: TraceRulesProfile;
};

const RULE_AGENDA_POINTS_TO_WIN = 7;
const SERIES_WIN_MATCH_POINTS = 10;

export type GameResultReason = ApiGameResultReason;

export type SeriesGameResult = {
  matchId: string;
  gameNumber: number;
  winner: Side | "draw";
  reason?: GameResultReason;
  runnerPlayer: SeriesPlayerSlot;
  corpPlayer: SeriesPlayerSlot;
  runnerAgendaPoints: number;
  corpAgendaPoints: number;
  finishedAt: string;
  finalStateHash: string;
};

export type MatchSeriesState = {
  forfeitedBy?: SeriesPlayerSlot;
  noShow?: true;
  endedByInactivity?: true;
  waitingUntil?: string;
  inactivityUntil?: string;
  offlineDeadline?: string;
  postponedUntil?: string;
  seriesId: string;
  mode: ApiSeriesMode;
  status: SeriesStatus;
  gameNumber: number;
  gamesPlanned: number;
  runnerPlayer: SeriesPlayerSlot;
  corpPlayer: SeriesPlayerSlot;
  results: SeriesGameResult[];
  previousMatchId?: string;
  nextMatchId?: string;
};

export type SeriesResultSummary = ApiSeriesResultSummary;
export type GameResultSummary = ApiGameResultSummary;
export type LifecycleResultSummary = ApiLifecycleResultSummary;
export type LobbyParticipantPayload = ApiLobbyParticipantPayload;
export type LobbyChatMessage = ApiLobbyChatMessage;

export type MatchStartLobbyState = {
  rulesFormatId: RulesFormatId;
  hostReady: boolean;
  joinerReady: boolean;
  countdownSeconds: 3 | 5 | 10;
  countdownStartedAt?: string;
  countdownEndsAt?: string;
  agendaPointsToWin: number;
  matchFormat: MatchFormat;
  seriesGamesPlanned?: number;
  cardPool: MatchCardPool;
  traceRulesProfile: TraceRulesProfile;
  preselectedDecks?: boolean;
  sideAssignmentMode?: "fixed" | "random_pending";
  sideAssignment: {
    runnerPlayer: SeriesPlayerSlot;
    corpPlayer: SeriesPlayerSlot;
  };
  chatMessages: LobbyChatMessage[];
};

export type MatchStartLobbyPayload = ApiMatchStartLobbyPayload;

const HOST_RETURN_MS = 5 * 60 * 1000;
const SERIES_JOIN_MS = 5 * 60 * 1000;
const SERIES_OFFLINE_MS = 5 * 60 * 1000;
const SERIES_INACTIVITY_MS = 5 * 60 * 1000;

export type MatchRecord = {
  seriesJoinDeadline?: string;
  seriesInactivityDeadline?: string;
  hostReturnDeadline?: string;
  humanAiConnectionEstablished?: true;
  humanAiOfflineSince?: string;
  humanAiHideAt?: string;
  humanAiExpireAt?: string;
  humanAiInterrupted?: true;
  humanAiRegularActionStarted?: boolean;
  matchInterruption?: StoredMatchInterruption;
  /** Private durable evidence of the actual last saved-match resumption. */
  lastStorageResumeAt?: string;
  matchPauseRequest?: ApiMatchPauseRequest;
  matchResumePending?: { deadline: string; expectedSides: Side[] };
  matchDecisionActivity?: StoredMatchDecisionActivity;
  matchId: string;
  status: MatchStatus;
  mode: MatchMode;
  matchVersion: number;
  seed?: string;
  randomAlgorithm?: GameState["randomAlgorithm"];
  randomSide?: "pending" | "assigned" | "swapped";
  baseline: RulesBaseline;
  settings: MatchSettings;
  deckSetup: {
    runnerSnapshotId: string;
    corpSnapshotId: string;
    runner: DeckPublicMetadata;
    corp: DeckPublicMetadata;
    assignment?: {
      runnerPlayer: SeriesPlayerSlot;
      corpPlayer: SeriesPlayerSlot;
    };
    participants?: Record<
      SeriesPlayerSlot,
      {
        runnerSnapshotId: string;
        corpSnapshotId: string;
        runner: DeckPublicMetadata;
        corp: DeckPublicMetadata;
      }
    >;
    aiDeckPolicy?: AiDeckPolicy;
  };
  aiControllers?: Partial<Record<Side, PlayerController>>;
  corpAiVariant?: CorpAiVariant;
  hideAiDeck?: true;
  aiPacingMode?: AiPacingMode;
  aiTraceMode?: AiDecisionTraceMode;
  participantIdentities?: Partial<
    Record<SeriesPlayerSlot, Exclude<ApiPlayerIdentityKind, "ai">>
  >;
  participantPortraits?: Partial<Record<SeriesPlayerSlot, PortraitId>>;
  lobbyOptions?: LobbyOptions;
  isPublic: boolean;
  hostReplaySharing?: ReplaySharing;
  replaySharing?: ReplaySharing;
  /** Set when the host of a public match excludes spectators. */
  spectatorsAllowed?: false;
  series?: MatchSeriesState;
  retentionProtection?: {
    protected: boolean;
    protectedAt?: string;
    protectedBySide?: Side;
  };
  playerClock?: PlayerClockState;
  createdAt: string;
  updatedAt: string;
  winner?: Side | "draw";
};

export type PlayerClockActivityState = {
  key: string;
  decisionOwnerSide: Side;
  startedAtMs: number;
  chargedMs: number;
  pausedAtMs?: number;
};

export type PlayerClockBaseState = {
  consumedMs: { runner: number; corp: number };
  activity?: PlayerClockActivityState;
  visibilityExpiresAtMs?: number;
};

export type PlayerClockState = PlayerClockBaseState &
  (
    | {
        mode: "none";
      }
    | {
        mode: "player_clock";
        startingTimeMs: number;
        gracePeriodMs: number;
        graceReset: PlayerClockGraceReset;
        remainingMs: { runner: number; corp: number };
        expiredSide?: Side;
      }
  );

export type SessionRecord = {
  sessionId: string;
  matchId: string;
  side: Side;
  displayName: string;
  sessionTokenHash: string;
  reconnectTokenHash: string;
  connected: boolean;
  createdAt: string;
  lastSeenAt: string;
};

export type TokenRecord = {
  tokenId: string;
  matchId: string;
  kind: TokenKind;
  allowedSide: Side;
  tokenHash: string;
  createdAt: string;
  expiresAt?: string;
  revokedAt?: string;
  usedAt?: string;
};

export type StateSnapshot = {
  snapshotId: StateSnapshotId;
  matchId: string;
  stateVersion: number;
  matchVersion: number;
  stateHash: string;
  gameState: GameState;
  createdAt: string;
  hiddenInfoBarrier: boolean;
};

export type EventRecord = ServerEventRecord & {
  /** Server-private continuation and context persisted alongside this event. */
  history?: StoredPublicEventHistory;
};

export type ActionReceipt = {
  idempotencyKey: string;
  matchId: string;
  side: Side;
  accepted: boolean;
  stateVersionBefore: number;
  stateVersionAfter: number;
  stateHashAfter: string;
  errorCode?: string;
};

export type UndoSnapshot = {
  undoRequestId: string;
  matchId: string;
  targetEventId: MatchEventId;
  snapshotId: StateSnapshotId | null;
  requestedBy: Side;
  status: UndoStatus;
  hiddenInfoSafe: boolean;
};

export type PendingUndoRequest = ApiPendingUndoRequest;

export type ActionPersistenceBaseline = {
  expectedMatchVersion: number;
  expectedStateVersion: number;
  publicEventCount: number;
  engineEventCount: number;
  engineEventGeneration: number;
  actionReceiptCount: number;
  aiDecisionTraceCount: number;
  loadedPublicEventCount: number;
  loadedEngineEventCount: number;
  loadedActionReceiptCount: number;
  loadedAiDecisionTraceCount: number;
};

export type ActionPersistenceLoadInput = {
  side: Side;
  idempotencyKey?: string;
};

export type ConnectionPersistenceInput = {
  sessionId: string;
  kind: "heartbeat" | "time_expired" | "countdown_cancelled" | "lobby_host" | "series_pause" | "human_ai_presence";
};

export type StoredMatch = {
  /** Private controller preferences; independent of game snapshots and undo. */
  windowHoldModes?: Partial<Record<Side, WindowHoldMode>>;
  cardOrders?: StoredCardOrders;
  lobbyPinVerifier?: LobbyPinVerifier;
  match: MatchRecord;
  sessions: SessionRecord[];
  tokens: TokenRecord[];
  gameState: GameState;
  lifecycleResult?: LifecycleResultSummary;
  resultSnapshot?: ApiMatchResultSnapshot;
  startLobby?: MatchStartLobbyState;
  /** The fixed-side Sealed encounter owns precisely its two played snapshots. */
  privateSealedSolo?: PrivateSealedSolo;
  privateDeckSnapshots?: {
    participants: Record<
      SeriesPlayerSlot,
      { runner: DeckSnapshot; corp: DeckSnapshot }
    >;
  };
  eventLog: EventRecord[];
  actionReceipts: ActionReceipt[];
  undoSnapshots: UndoSnapshot[];
  /** Identifies the current branch even when an undo is followed by identical state. */
  spectatorHistoryRevision?: number;
  stateSnapshots: StateSnapshot[];
  aiDecisionTraces?: AiDecisionTraceRecord[];
  /**
   * Server-private, state-bound AI runtime data. It never enters PlayerViews,
   * events, replays, or public projections.
   */
  aiPlanRuntime?: {
    runnerWindowVersion?: number;
    residentPlanPortfolioBySide?: Partial<Record<Side, ResidentPlanPortfolio>>;
  };
  pendingUndo?: PendingUndoRequest;
  actionPersistenceBaseline?: ActionPersistenceBaseline;
  /** Prefix preceding the SQL-bounded public tail; never part of player payloads. */
  publicHistoryPrefix?: PublicEventHistorySummary;
  /** Recipient receipts for the current connection window only. */
  connectionGripReveals?: Map<MatchEventId, ConnectionGripReveal>;
};

export type AiDecisionTraceRecord = {
  matchId: string;
  eventId: MatchEventId;
  stateVersion: number;
  matchVersion: number;
  side: Side;
  turn: number;
  decisionIndex: number;
  selectedActionId?: string;
  selectedActionType?: string;
  planKind?: string;
  score?: number;
  confidence?: number;
  createdAt: string;
  schemaVersion: string;
  traceJson: Record<string, unknown>;
};

type AiDecisionFailurePhase = "input" | "choose" | "apply";

export type HistoricalAuditAvailability = {
  status: "persisted" | "reconstructed" | "unavailable";
  schemaVersion?: string;
  reason?: string;
};

export type AiDecisionHistoricalLegalAction = {
  actionId: string;
  actionType: LegalAction["type"];
  source: {
    kind: "card" | "basic_action" | "game_rule";
    sourceCardInstanceId?: string;
    sourceDefinitionId?: CardDefinitionId;
  };
  timingPoint: LegalAction["timingPoint"];
  costs: LegalAction["costs"];
  targetRequirements: LegalAction["targetRequirements"];
  choiceRequirements?: LegalAction["choiceRequirements"];
  abilityRef?: LegalAction["abilityRef"];
  effectRef?: string;
  resolvedEffects?: LegalAction["resolvedEffects"];
  visibility: LegalAction["visibility"];
  expiresAtStateVersion: number;
  payload?: LegalAction["payload"];
  bindings: {
    lifecycle?: Record<string, string | number | boolean>;
    parentOrContinuation?: Record<string, string | number | boolean>;
  };
};

export type AiDecisionHistoricalAudit = {
  schemaVersion: "ai-decision-historical-audit-v1";
  capture: "persisted";
  actor: Side;
  legalActions: {
    schemaVersion: "netgrid-historical-legal-actions-v1";
    actions: AiDecisionHistoricalLegalAction[];
    selectedActionId?: string;
    actionSetSha256: string;
  };
  engineEvidence: {
    schemaVersion: "netgrid-decision-engine-evidence-v1";
    stateHash: string;
    stateVersion: number;
    matchVersion: number;
    rulesBaseline: RulesBaseline;
    outcome?: "applied" | "failed_before_apply" | "rejected";
    decisionEventId?: MatchEventId;
    eventAnchorId?: MatchEventId;
    selectedActionId?: string;
    validation: {
      actor: Side;
      actionWasInHistoricalLegalActions: true | "not_applicable";
      engineApplyActionValidated: boolean;
      bindingFields: Array<
        | "side"
        | "actionId"
        | "stateVersion"
        | "timingPoint"
        | "costs"
        | "targets"
        | "choices"
        | "lifecycle"
        | "parentOrContinuation"
      >;
    };
  };
  analysisSnapshot: {
    schemaVersion: "netgrid-actor-analysis-snapshot-v1";
    snapshotId: StateSnapshotId;
    stateHash: string;
    stateVersion: number;
    matchVersion: number;
    verification: {
      status: "verified_at_capture";
      algorithm: "engine_hash_state";
    };
    actorState: Omit<PlayerView, "legalActions" | "publicEvents">;
  };
  checkpointCapture?: {
    schemaVersion: "netgrid-ai-decision-checkpoint-capture-v2";
    provenance: "persisted_at_decision";
    actor: Side;
    stateVersion: number;
    stateHash: string;
    stateHashRulesContextFingerprint?: string;
    inputProjection: AiDecisionCheckpointInputProjection;
    runtime: AiRuntimeCheckpointV1;
    validation: {
      sideSafeInput: true;
      inputMatchesActor: true;
      inputMatchesStateVersion: true;
      legalActionSetMatchesHistoricalAudit: true;
      humanPrivateHandExcluded: true;
    };
  };
  beliefState: AiDecisionBeliefCapture;
  runAndEncounterProjection:
    | {
        schemaVersion: "netgrid-run-encounter-projection-v1";
        status: "persisted";
        run: NonNullable<PlayerView["run"]>;
        attackedServer?: PlayerView["servers"][number];
        ownRig?: PlayerView["own"]["rig"];
        selectedActionEffects?: LegalAction["resolvedEffects"];
      }
    | {
        schemaVersion: "netgrid-run-encounter-projection-v1";
        status: "unavailable";
        reason: "not_in_run_at_decision";
      };
};

export type AiDecisionCheckpointInputProjection = {
  schemaVersion: "netgrid-ai-decision-input-projection-v1";
  side: Side;
  stateVersion: number;
  timingPoint: string;
  actionNumber: number;
  profileId?: string;
  deckConsumers: {
    deckCapabilities?: NonNullable<
      AiDecisionInputWithDeckCapabilities["ownDeckCapabilities"]
    >;
    deckStrategyProfile?: NonNullable<
      AiDecisionInputWithDeckCapabilities["ownDeckStrategyProfile"]
    >;
    deckDoctrineDiagnostic?: NonNullable<
      AiDecisionInputWithDeckCapabilities["ownDeckDoctrineV2Diagnostic"]
    >;
  };
};

export type AiDecisionCheckpointReplayArtifact =
  | {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1";
      provenance: "reconstructed_from_persisted_decision_sources";
      actor: Side;
      stateVersion: number;
      stateHash: string;
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
      decisionLocalEngineQuotes: {
        schemaVersion: "netgrid-decision-local-engine-quotes-v1";
        provenance: "reconstructed_from_bound_engine_checkpoint";
        actor: Side;
        stateVersion: number;
        stateHash: string;
        availability: "available" | "not_applicable" | "unavailable";
        corpPunishRouteQuoteSet?: CorpPunishRouteQuoteSet;
        requestCount: number;
        reason?:
          | "no_corp_punish_request"
          | "corp_punish_quotes_not_materialized";
      };
      validation: {
        snapshotHashMatches: true;
        sideSafeInput: true;
        inputMatchesActor: true;
        inputMatchesStateVersion: true;
        legalActionSetMatchesHistoricalAudit: true;
        actorStateMatchesHistoricalSnapshot: true;
        publicEventPrefixComplete: true;
        deckConsumersMatchPersistedProjection: true;
        humanPrivateHandExcluded: true;
      };
    }
  | {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1";
      provenance: "unavailable";
      reason:
        | "historical_checkpoint_capture_not_persisted"
        | "historical_checkpoint_replay_context_unavailable"
        | "historical_checkpoint_replay_binding_mismatch"
        | "historical_checkpoint_rules_context_mismatch"
        | "historical_checkpoint_state_hash_mismatch"
        | NonNullable<
            StorageMaintenanceDecisionAnalysisSource["snapshotIssue"]
          >;
      bindingFailures?: string[];
    };

export type DeckConsumerAuditName =
  | "deckCapabilities"
  | "deckStrategyProfile"
  | "deckDoctrineDiagnostic";

export type DeckConsumerAudit =
  | {
      schemaVersion: "netgrid-deck-consumer-audit-v1";
      provenance: "persisted_at_decision";
      actor: Side;
      stateVersion: number;
      deckCapabilities: NonNullable<
        AiDecisionInputWithDeckCapabilities["ownDeckCapabilities"]
      >;
      deckStrategyProfile: NonNullable<
        AiDecisionInputWithDeckCapabilities["ownDeckStrategyProfile"]
      >;
      deckDoctrineDiagnostic: NonNullable<
        AiDecisionInputWithDeckCapabilities["ownDeckDoctrineV2Diagnostic"]
      >;
      validation: {
        inputMatchesActor: true;
        consumerSidesMatchActor: true;
        allConsumersPersisted: true;
      };
    }
  | {
      schemaVersion: "netgrid-deck-consumer-audit-v1";
      provenance: "unavailable";
      reason:
        | "historical_deck_consumer_audit_not_persisted"
        | "historical_deck_consumer_audit_binding_mismatch";
      missingConsumers: DeckConsumerAuditName[];
      invalidConsumers: DeckConsumerAuditName[];
    };

export type AiDecisionBeliefCapture = {
  schemaVersion: "netgrid-ai-belief-capture-v1";
  provenance: "persisted";
  actor: Side;
  runtimeVersion: string;
  invariantSignature: string;
  stateVersion: number;
  lastEventIndex: number;
  hqHandMemory?: RunnerOpponentModel["hqHandMemory"];
  rndTopFreshness?: RunnerOpponentModel["rndTopFreshness"];
  knownPositionMemory?: RunnerOpponentModel["knownPositionMemory"];
  hiddenRemoteCandidateMemory?: RunnerOpponentModel["hiddenRemoteCandidateMemory"];
  invalidationLog: string[];
};

export type MultiplayerStorage = {
  load(
    matchId: string,
    options?: { includeStateSnapshots?: boolean },
  ): Promise<StoredMatch | undefined>;
  save(record: StoredMatch): Promise<void>;
  createSeriesSuccessor?(record: StoredMatch): Promise<boolean>;
  loadForAction?(
    matchId: string,
    input: ActionPersistenceLoadInput,
  ): Promise<StoredMatch | undefined>;
  saveActionDelta?(record: StoredMatch): Promise<void>;
  loadForConnection?(matchId: string): Promise<StoredMatch | undefined>;
  loadPerformanceDeckVersions?(
    matchId: string,
  ): ReturnType<typeof captureDeckVersions> | undefined;
  saveCardOrders?(record: StoredMatch): Promise<void>;
  saveWindowHoldModes?(record: StoredMatch): Promise<void>;
  saveConnection?(
    record: StoredMatch,
    input: ConnectionPersistenceInput,
  ): Promise<void>;
  list?(): Promise<StoredMatch[]>;
  betaRunningMatchCounts?(): Promise<{
    aiMatches: number;
    humanMatches: number;
  }>;
  listStartupReconciliationMetadata?(
    matchIds: readonly string[],
  ): Promise<MatchStartupReconciliationMetadata[]>;
  listHumanAiPresenceMatches?(): Promise<string[]>;
  listSeriesIntermissions?(): Promise<{ matchId: string; deadline: string | null }[]>;
  listLobbyDeadlines?(): Promise<{ matchId: string; deadline: string | null; seriesWait: number }[]>;
  listOpenMatchCandidates?(): Promise<StoredMatch[]>;
  listPublicMatchCandidates?(): Promise<StoredMatch[]>;
  listPublicMatchSummaries?(): Promise<PublicMatchListCandidate[]>;
  listActiveMatchSummariesByMatchIds?(
    matchIds: readonly string[],
  ): Promise<Pick<StoredMatch, "match" | "sessions">[]>;
  listResultSnapshotCandidates?(): Promise<StoredMatch[]>;
  listResultSnapshotCandidatesByMatchIds?(
    matchIds: readonly string[],
  ): Promise<StoredMatch[]>;
  health?(): Promise<StorageHealth>;
  backup?(
    reason?: BackupManifest["reason"],
  ): Promise<{ backupDir: string; manifest: BackupManifest }>;
  maintenanceSummary?(): Promise<StorageMaintenanceSummary>;
  maintenanceMatches?(
    filters?: StorageMaintenanceMatchFilters,
  ): Promise<StorageMaintenanceMatchEntry[]>;
  maintenanceMatchDetail?(
    matchId: string,
  ): Promise<StorageMaintenanceMatchDetail | undefined>;
  maintenanceAiDecisionTraceMatches?(): Promise<
    StorageMaintenanceAiDecisionTraceMatchEntry[]
  >;
  maintenanceAiDecisionTraceIndex?(
    matchId: string,
    filters?: { afterDecisionIndex?: number },
  ): Promise<StorageMaintenanceAiDecisionTraceIndexEntry[]>;
  maintenanceAiDecisionTraceDetail?(
    matchId: string,
    decisionIndex: number,
  ): Promise<StorageMaintenanceAiDecisionTraceDetail | undefined>;
  maintenanceMatchAnalysis?(
    matchId: string,
    filters?: StorageMaintenanceMatchAnalysisFilters,
  ): Promise<StorageMaintenanceMatchAnalysisBundle | undefined>;
  maintenanceDecisionAnalysisSource?(
    matchId: string,
    decisionIndex: number,
  ): Promise<StorageMaintenanceDecisionAnalysisSource | undefined>;
  maintenanceCleanupPreview?(
    filters: StorageMaintenanceCleanupFilters,
  ): Promise<StorageMaintenanceCleanupPreview>;
  maintenanceCleanupApply?(
    input: StorageMaintenanceCleanupApplyInput,
  ): Promise<StorageMaintenanceCleanupApplyResult>;
  maintenanceCleanupPolicy?(): Promise<StorageMaintenanceCleanupPolicy>;
  setMaintenanceCleanupPolicy?(
    policy: StorageMaintenanceCleanupPolicyInput,
  ): Promise<StorageMaintenanceCleanupPolicy>;
  runMaintenanceCleanupPolicy?(): Promise<StorageMaintenanceCleanupPolicyRunResult>;
  maintenanceCompactSnapshots?(): Promise<StorageMaintenanceSnapshotCompactionResult>;
  maintenanceOptimize?(): Promise<StorageMaintenanceOptimizeResult>;
  maintenanceSetRetentionProtection?(
    matchId: string,
    protectedValue: boolean,
  ): Promise<StorageMaintenanceMatchDetail | undefined>;
  close?(): void;
};

export type MatchPersistenceObserver = (record: StoredMatch) => Promise<void>;

export type MatchStartupReconciliationMetadata = {
  matchId: string;
  status: MatchStatus;
  stateVersion?: number;
  updatedAt: string;
  seriesNextMatchId?: string;
};

export type StartupReconciliationReport = {
  queryDurationMs: number;
  candidateCount: number;
  repairedMatchCount: number;
  metadata: MatchStartupReconciliationMetadata[];
};

export type StartupReconciliationInput = {
  metadataMatchIds: readonly string[];
  terminalResultMatchIds: readonly string[];
};

export type SidePayload = Omit<ApiSidePayload, "playerView"> & {
  playerView: PlayerView;
};
export type AiTurnPresentationState = ApiAiTurnPresentationState;
export type LobbyPayload = ApiLobbyPayload;
export type ServicePayload = SidePayload | LobbyPayload;

export type { ReplayPerspective } from "./event-projection";

export type ReplayIndexEntry = {
  replayId: string;
  matchId: string;
  status: MatchStatus;
  baseline: RulesBaseline;
  matchMode: MatchMode;
  matchFormat: MatchFormat;
  createdAt: string;
  updatedAt: string;
  winner?: Side | "draw";
  finalStateHash: string;
  replayCheckStatus: "unchecked" | "verified";
  replayOk?: boolean;
  participantNames: {
    runner?: string;
    corp?: string;
  };
  participantSides: Record<SeriesPlayerSlot, Side>;
};

export type OpenMatchListEntry = {
  lobbyOptions?: LobbyOptions;
  matchId: string;
  hostDisplayName: string;
  mode: "human_vs_human";
  status: "pending";
  createdAt: string;
  ageSeconds: number;
};

export type PublicMatchListEntry = ApiPublicMatchListEntry;

export type RecentGameResultEntry = ApiRecentResultEntry;

export type ReplayStateHashCheck = {
  ok: boolean;
  expected: string;
  actual?: string;
  reason?: string;
};

export type ReplayTimelineStep = {
  eventId: MatchEventId;
  index: number;
  side?: Side;
  actionType: string;
  timingPoint: string;
  label: string;
  serverLabel?: string;
  stateVersionBefore: number;
  stateVersionAfter: number;
  stateHashAfter: string;
  stateHashCheck: ReplayStateHashCheck;
  visibilityClass: PublicGameEvent["visibilityClass"] | "public";
  hiddenInfoBarrier: boolean;
  randomDrawCounters: number[];
  eventFamily: string;
  learningHint: string;
  decisionDebug?: Record<string, unknown>;
};

export type ReplayRandomDrawEntry = {
  domain: "engine" | "ai_turn_plan_selection";
  counter: number;
  purpose: RandomPurpose[0];
  valueHash: string;
};

export type ReplayExploitSuggestion = {
  candidateId: string;
  eventId: MatchEventId;
  reason: string;
  status: "review_suggestion";
};

export type ReplayView = {
  openHands: boolean;
  replayId: string;
  matchId: string;
  perspective: ReplayPerspective;
  metadata: ReplayIndexEntry;
  publicEvents: PublicGameEvent[];
  timeline: ReplayTimelineStep[];
  frames: ApiReplayAnalysisFrame[];
  replayErrors: string[];
  randomDrawRecords: ReplayRandomDrawEntry[];
  exploitSuggestions: ReplayExploitSuggestion[];
  localAnalysis: boolean;
};

export type ReplayAccessInput = {
  /** Set only after server-side authentication and match binding lookup. */
  participantAccount?: boolean;
  side?: Side;
  sessionToken?: string;
};

export type ReplayExportArtifact = {
  version: "1.5.0";
  exportedAt: string;
  baseline: RulesBaseline;
  perspective: Side;
  replay: ReplayView;
};

export type GamebookExportArtifact = {
  version: "gamebook-v1";
  exportedAt: string;
  locale: GamebookLocale;
  markdown: string;
};

export type SafeErrorPayload = {
  code: string;
  message: string;
  diagnosticCode?: string;
  currentStateVersion?: number;
  playerView?: PlayerView;
};

export type CreateMatchResult = {
  humanAiInterruption?: ApiSidePayload["humanAiInterruption"];
  matchInterruption?: ApiSidePayload["matchInterruption"];
  matchResumePending?: true;
  matchPauseRequest?: ApiSidePayload["matchPauseRequest"];
  matchInactivityWarning?: ApiSidePayload["matchInactivityWarning"];
  canAbortWithoutRating?: true;
  seriesJoinDeadline?: string;
  seriesWaitPaused?: true;
  seriesGame?: NonNullable<ApiSidePayload["seriesGame"]>;
  cardOrders?: NonNullable<ApiSidePayload["cardOrders"]>;
  opponentStatus: ApiSidePayload["opponentStatus"];
  deckIcons?: NonNullable<ApiSidePayload["deckIcons"]>;
  ownPortrait?: NonNullable<ApiSidePayload["ownPortrait"]>;
  matchId: string;
  matchStatus: MatchStatus;
  isPublic: boolean;
  pendingDeckHandshake?: boolean;
  hostSide: Side;
  hostSessionToken: string;
  hostReconnectToken: string;
  joinUrl?: string;
  webSocketUrl: string;
  mode: MatchMode;
  baseline: RulesBaseline;
  playerView?: PlayerView;
  matchVersion: number;
  lobby?: MatchStartLobbyPayload;
  playerClock?: ApiPlayerClockSnapshot;
  aiTurnPresentation?: AiTurnPresentationState;
  winner?: Side | "draw";
  finalStateHash?: string;
  resultSummary?: GameResultSummary;
};

export type JoinMatchResult = {
  mode?: MatchMode;
  humanAiInterruption?: ApiSidePayload["humanAiInterruption"];
  matchInterruption?: ApiSidePayload["matchInterruption"];
  matchResumePending?: true;
  matchPauseRequest?: ApiSidePayload["matchPauseRequest"];
  matchInactivityWarning?: ApiSidePayload["matchInactivityWarning"];
  canAbortWithoutRating?: true;
  seriesJoinDeadline?: string;
  seriesWaitPaused?: true;
  seriesGame?: NonNullable<ApiSidePayload["seriesGame"]>;
  cardOrders?: NonNullable<ApiSidePayload["cardOrders"]>;
  opponentStatus: ApiSidePayload["opponentStatus"];
  deckIcons?: NonNullable<ApiSidePayload["deckIcons"]>;
  ownPortrait?: NonNullable<ApiSidePayload["ownPortrait"]>;
  matchId: string;
  isPublic: boolean;
  sessionToken: string;
  reconnectToken: string;
  side: Side;
  webSocketUrl: string;
  playerView?: PlayerView;
  matchVersion: number;
  matchStatus?: MatchStatus;
  lobby?: MatchStartLobbyPayload;
  pendingUndo?: PendingUndoRequest & { needsResponse: boolean };
  aiTurnPresentation?: AiTurnPresentationState;
  playerClock?: ApiPlayerClockSnapshot;
  winner?: Side | "draw";
  finalStateHash?: string;
  resultSummary?: GameResultSummary;
};

export type ReconnectResult = JoinMatchResult & {
  previousLobbySide?: Side;
  eventTail?: PublicGameEvent[];
};

export type MaintenanceRecoveryAccessResult = {
  matchId: string;
  side: Side;
  access: string;
  displayName: string;
  webSocketUrl: string;
  matchStatus: MatchStatus;
  matchVersion: number;
  issuedAt: string;
};

export type LobbyActionResult =
  | {
      ok: true;
      actorPayload: LobbyPayload | SidePayload;
      opponentPayload?: LobbyPayload | SidePayload;
      activated?: boolean;
      sidesSwapped?: boolean;
    }
  | {
      ok: false;
      error: SafeErrorPayload;
      payload?: LobbyPayload | SidePayload;
    };

export type LifecycleActionResult =
  | {
      ok: true;
      actorPayload: LobbyPayload | SidePayload;
      opponentPayload?: LobbyPayload | SidePayload;
      newMatch?: CreateMatchResult;
    }
  | {
      ok: false;
      error: SafeErrorPayload;
      payload?: LobbyPayload | SidePayload;
    };

export type SubmitActionResult =
  | {
      ok: true;
      receipt: ActionReceipt;
      actorPayload: SidePayload;
      opponentPayload: SidePayload;
      publicEvent?: PublicGameEvent;
    }
  | {
      ok: false;
      receipt?: ActionReceipt;
      error: SafeErrorPayload;
      payload?: SidePayload;
    };

export type UndoResult =
  | {
      ok: true;
      requesterPayload: SidePayload;
      opponentPayload: SidePayload;
      undoRequest?: PendingUndoRequest;
    }
  | {
      ok: false;
      error: SafeErrorPayload;
      payload?: SidePayload;
    };

export type AdvanceAiResult =
  | {
      ok: true;
      requesterPayload: SidePayload;
      opponentPayload: SidePayload;
      publicEvent?: PublicGameEvent;
    }
  | {
      ok: false;
      error: SafeErrorPayload;
      payload?: SidePayload;
    };

/** Prepared for the next server AI step and consumed while its state version matches. */
export type PreparedAiDecisionDebug = {
  matchId: string;
  matchVersion: number;
  stateVersion: number;
  side: Side;
  preparedAt: string;
  actionId: string;
  actionType: LegalAction["type"];
  actionLabel: string;
  detail: Record<string, unknown>;
};

export type PrepareAiDecisionDebugResult =
  | { ok: true; prepared: PreparedAiDecisionDebug }
  | { ok: false; error: SafeErrorPayload };

const AI_EVENT_LOOP_YIELD_MS = 5;

type AiDecisionChooser = typeof chooseAiAction;
type AiDecisionInputBuilder = typeof buildAiDecisionInput;
type EngineActionApplier = typeof applyAction;
type EngineRandomizedIceInstallSelectionApplier =
  typeof applyRandomizedIceInstallSelection;
type EngineRandomizedTurnPlanSelectionApplier =
  typeof applyRandomizedTurnPlanSelection;
type EngineRandomizedTraceBidSelectionApplier =
  typeof applyRandomizedTraceBidSelection;
type AiStepFailureCode =
  | "ai_no_action"
  | "ai_decision_failed"
  | "ai_decision_action_not_legal"
  | "ai_engine_action_rejected"
  | AiDeckSnapshotRuntimeErrorCode;
type AiStepResult =
  | { ok: true }
  | {
      ok: false;
      code: AiStepFailureCode;
      engineErrorCode?: EngineError["code"];
      diagnosticCode?: string;
    };

type PreparedAiDecision = {
  // A voluntary preview cannot advance memory before the human releases it.
  lateRuntime?: AiRuntimeCheckpointV1;
  stateVersion: number;
  side: Side;
  decision: AiDecision;
  input: AiDecisionInputWithDeckCapabilities;
};

export class InMemoryMatchStorage implements MultiplayerStorage {
  private readonly records = new Map<string, StoredMatch>();

  async load(
    matchId: string,
    _options: { includeStateSnapshots?: boolean } = {},
  ): Promise<StoredMatch | undefined> {
    const record = this.records.get(matchId);
    return record ? clone(record) : undefined;
  }

  async save(record: StoredMatch): Promise<void> {
    this.records.set(record.match.matchId, clone(record));
  }

  async createSeriesSuccessor(record: StoredMatch): Promise<boolean> {
    if (this.records.has(record.match.matchId)) return false;
    if ([...this.records.values()].some((candidate) => candidate.match.series?.previousMatchId === record.match.series?.previousMatchId)) throw new Error("series_next_exists");
    const previous = this.records.get(record.match.series?.previousMatchId ?? "");
    if (!previous?.match.series || previous.match.series.seriesId !== record.match.series?.seriesId ||
        previous.privateSealedSolo?.sessionId !== record.privateSealedSolo?.sessionId)
      throw new Error("sealed_series_predecessor_invalid");
    previous.match.series.nextMatchId = record.match.matchId;
    previous.match.matchVersion += 1;
    this.records.set(record.match.matchId, clone(record));
    return true;
  }

  async list(): Promise<StoredMatch[]> {
    return [...this.records.values()].map((record) => clone(record));
  }

  async listStartupReconciliationMetadata(
    matchIds: readonly string[],
  ): Promise<MatchStartupReconciliationMetadata[]> {
    const wanted = new Set(matchIds);
    return [...this.records.values()]
      .filter((record) => wanted.has(record.match.matchId))
      .map((record) => ({
        matchId: record.match.matchId,
        status: record.match.status,
        ...(record.gameState
          ? { stateVersion: record.gameState.stateVersion }
          : {}),
        updatedAt: record.match.updatedAt,
        ...(record.match.series?.nextMatchId
          ? { seriesNextMatchId: record.match.series.nextMatchId }
          : {}),
      }));
  }

  async health(): Promise<StorageHealth> {
    return { ok: true, kind: "memory", matchCount: this.records.size };
  }
}

type PrivateDiagnosticSeat = {
  matchId: string;
  side: Side;
  sessionToken: string;
  resolveAccountSlot?: () => Promise<SeriesPlayerSlot | undefined>;
};

export class MultiplayerService {
  private matchInterruptionPolicyProvider: () => ApiMatchInterruptionPolicy = () => matchInterruptionPolicy();

  configureMatchInterruptionPolicy(provider: () => ApiMatchInterruptionPolicy): void {
    this.matchInterruptionPolicyProvider = provider;
  }

  interruptionPolicy(): ApiMatchInterruptionPolicy {
    return matchInterruptionPolicy(this.matchInterruptionPolicyProvider());
  }

  serverTime(): string { return this.now(); }

  private beginHumanAiOffline(record: StoredMatch, now: string): void {
    const { match } = record;
    if (match.humanAiOfflineSince || match.matchInterruption?.reason === "agreed_pause") return;
    this.noteHumanAiProgress(record);
    const policy = this.interruptionPolicy();
    const at = Date.parse(now);
    match.humanAiOfflineSince = now;
    match.humanAiHideAt = new Date(at + policy.matchInterruptVisibilityMs).toISOString();
    match.humanAiExpireAt = new Date(at + (match.humanAiRegularActionStarted === false
      ? policy.humanAiPreparationTimeoutMs : policy.humanAiRegularTimeoutMs)).toISOString();
    match.matchInterruption = beginMatchInterruption(now, "offline", policy, true, match.humanAiRegularActionStarted !== false);
    delete match.matchDecisionActivity;
  }

  private matchStorageQuota: (match: MatchRecord, options?: { reserve?: boolean; deadline?: string }) => Promise<boolean> = async () => true;
  private consciousStorage: {
    durationMs: () => number;
    reserve: (record: StoredMatch, deadline: string) => Promise<boolean>;
    release: (record: StoredMatch) => Promise<void>;
    markActive: (record: StoredMatch) => Promise<void>;
    rollback: (record: StoredMatch) => Promise<void>;
  } = {
    durationMs: () => this.interruptionPolicy().consciousStorageDays * 86_400_000,
    reserve: async () => true,
    release: async () => {},
    markActive: async () => {},
    rollback: async () => {},
  };

  configureConsciousStorage(storage: typeof this.consciousStorage): void {
    this.consciousStorage = storage;
  }

  private sealedSeries?: {
    openNextRound: (sessionId: string, previousMatchId: string, nextInitialSide: Side) => void;
    prepareNextRound: (sessionId: string, previousMatchId: string, nextInitialSide: Side) => PrivateSealedSolo;
    recoverNextRound: (sessionId: string, previousMatchId: string, nextInitialSide: Side) => PrivateSealedSolo;
    confirmNextRoundCreated: (sessionId: string, previousMatchId: string, matchId: string) => void;
    confirmRetryCreated: (sessionId: string, previousMatchId: string, matchId: string) => void;
    confirmRoundPostponed: (sessionId: string, previousMatchId: string) => void;
    bindNext: (previous: StoredMatch, next: StoredMatch) => Promise<void>;
  };

  configureSealedSeries(series: NonNullable<typeof this.sealedSeries>): void {
    this.sealedSeries = series;
  }

  private async releaseEncounterIfTerminal(record: StoredMatch): Promise<void> {
    if (isTerminalStatus(record.match.status) &&
      (!record.match.series || record.match.series.status === "finished" || record.match.series.status === "abandoned"))
      await this.consciousStorage.release(record);
  }
  private storageQuotaTail: Promise<void> = Promise.resolve();

  configureMatchStorageQuota(check: (match: MatchRecord, options?: { reserve?: boolean; deadline?: string }) => Promise<boolean>): void {
    this.matchStorageQuota = check;
  }

  private async withStorageQuota<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.storageQuotaTail;
    let release!: () => void;
    this.storageQuotaTail = new Promise(resolve => { release = resolve; });
    await previous;
    try { return await fn(); } finally { release(); }
  }

  private humanConnectionPresent(record: StoredMatch, side: Side): boolean {
    const { match } = record;
    if (match.mode === "human_vs_human")
      return this.liveHumanConnections.has(match.matchId + ":" + side);
    return humanAiPlayerSide(match.mode) === side &&
      this.liveHumanAiConnections.has(match.matchId) && !this.humanAiConnectionClosing(record);
  }

  private syncMatchDecisionActivity(record: StoredMatch, now = this.now(), reset = false): boolean {
    const { match, gameState } = record;
    if (match.status !== "active" || match.mode === "ai_vs_ai" || match.matchInterruption || !gameState) {
      if (!match.matchDecisionActivity) return false;
      delete match.matchDecisionActivity;
      return true;
    }
    const previous = match.matchDecisionActivity;
    if (!reset && previous?.stateVersion === gameState.stateVersion &&
        this.humanConnectionPresent(record, previous.side)) return false;
    const owner = this.playerClockDecision(gameState)?.side;
    if (!owner || !this.humanConnectionPresent(record, owner)) {
      if (!previous) return false;
      delete match.matchDecisionActivity;
      return true;
    }
    const policy = this.interruptionPolicy();
    match.matchDecisionActivity = {
      side: owner, stateVersion: gameState.stateVersion,
      warningAt: dateAfter(now, policy.matchInactivityWarningMs),
      deadline: dateAfter(now, policy.matchInactivityTimeoutMs),
    };
    return true;
  }

  private readonly heldStorageIds = new Set<string>();
  private readonly savedStorageIds = new Set<string>();
  private trackStorageAssignment(match:MatchRecord): void {
    const saved=match.status==="active"&&match.matchInterruption?.storage==="saved";
    if(saved)this.savedStorageIds.add(match.matchId);
    const released=!saved&&this.savedStorageIds.delete(match.matchId);
    if(match.status==="active"&&match.matchInterruption?.hiddenPublished&&match.matchInterruption.storage==="active_hold")this.heldStorageIds.add(match.matchId);
    else this.heldStorageIds.delete(match.matchId);
    if(released)for(const id of this.heldStorageIds) void this.advanceHumanAiPresence(id,false,true).catch(error=>console.error("match_storage_recheck_failed",error instanceof Error?error.name:"unknown"));
  }
  private readonly diagnosticCaptures = new PrivateDiagnosticCaptureStore();
  private readonly updateAdmission = new UpdateAdmission();
  private readonly locks = new Map<string, Promise<void>>();
  // Socket presence belongs to this process. Persist only the joint deadline.
  private readonly liveHumanConnections = new Map<string, object | string>();
  private readonly liveHumanAiConnections = new Map<string, object | string>();
  private readonly closingHumanAiConnections = new WeakSet<object>();
  private readonly liveSeriesSeats = new Map<string, Set<string>>();
  private readonly tokenSalt: string;
  private readonly webBaseUrl: string;
  private readonly serverBaseUrl: string;
  private readonly allowHiddenInfoUndo: boolean;
  private readonly allowTestCards: boolean | undefined;
  private readonly now: () => string;
  private readonly chooseAiAction: AiDecisionChooser;
  private readonly buildAiDecisionInput: AiDecisionInputBuilder;
  private readonly applyEngineAction: EngineActionApplier;
  private readonly applyEngineRandomizedIceInstallSelection: EngineRandomizedIceInstallSelectionApplier;
  private readonly applyEngineRandomizedTurnPlanSelection: EngineRandomizedTurnPlanSelectionApplier;
  private readonly applyEngineRandomizedTraceBidSelection: EngineRandomizedTraceBidSelectionApplier;
  private readonly persistenceObservers = new Set<MatchPersistenceObserver>();
  /**
   * Deliberately process-local: this binds a visible, prepared decision to the
   * immediately following AI step without persisting diagnostic material.
   * A restart or state-version change simply discards it and recomputes.
   */
  private readonly preparedAiDecisions = new Map<string, PreparedAiDecision>();
  private readonly aiRuntimeMatchIds = new Set<string>();
  /** Current unresolved AI failures. A retry after a restart records them anew. */
  private readonly aiFailures = new Map<
    string,
    { stateVersion: number; site: string }
  >();
  private readonly aiChronicle = new AiDecisionChronicle();
  private readonly aiInputInWorker: boolean;
  private readonly aiDecisionWorkers: AiDecisionWorkerPool | undefined;

  constructor(
    private readonly storage: MultiplayerStorage,
    options: {
      tokenSalt?: string;
      publicWebBaseUrl?: string;
      publicServerBaseUrl?: string;
      allowHiddenInfoUndo?: boolean;
      allowTestCards?: boolean;
      now?: () => string;
      chooseAiAction?: AiDecisionChooser;
      aiDecisionWorkers?: AiDecisionWorkerPool;
      buildAiDecisionInput?: AiDecisionInputBuilder;
      applyAction?: EngineActionApplier;
      applyRandomizedIceInstallSelection?: EngineRandomizedIceInstallSelectionApplier;
      applyRandomizedTurnPlanSelection?: EngineRandomizedTurnPlanSelectionApplier;
      applyRandomizedTraceBidSelection?: EngineRandomizedTraceBidSelectionApplier;
    } = {},
  ) {
    this.tokenSalt =
      options.tokenSalt ??
      envValue(process.env, "NETGRID_TOKEN_SALT") ??
      LOCAL_DEFAULT_TOKEN_SALT;
    this.webBaseUrl = trimTrailingSlash(
      (
        options.publicWebBaseUrl ??
        envValue(process.env, "NETGRID_WEB_BASE_URL") ??
        LOCAL_DEFAULT_WEB_BASE_URL
      ).trim(),
    );
    this.serverBaseUrl = trimTrailingSlash(
      (
        options.publicServerBaseUrl ??
        envValue(process.env, "NETGRID_SERVER_BASE_URL") ??
        LOCAL_DEFAULT_SERVER_BASE_URL
      ).trim(),
    );
    this.allowHiddenInfoUndo = options.allowHiddenInfoUndo ?? false;
    this.allowTestCards = options.allowTestCards;
    this.now = options.now ?? (() => new Date().toISOString());
    this.chooseAiAction = options.chooseAiAction ?? chooseAiAction;
    this.aiDecisionWorkers = options.aiDecisionWorkers;
    this.aiInputInWorker =
      options.aiDecisionWorkers !== undefined &&
      options.buildAiDecisionInput === undefined;
    this.buildAiDecisionInput =
      options.buildAiDecisionInput ?? buildAiDecisionInput;
    this.applyEngineAction = options.applyAction ?? applyAction;
    this.applyEngineRandomizedIceInstallSelection =
      options.applyRandomizedIceInstallSelection ??
      applyRandomizedIceInstallSelection;
    this.applyEngineRandomizedTurnPlanSelection =
      options.applyRandomizedTurnPlanSelection ??
      applyRandomizedTurnPlanSelection;
    this.applyEngineRandomizedTraceBidSelection =
      options.applyRandomizedTraceBidSelection ??
      applyRandomizedTraceBidSelection;
  }

  addPersistenceObserver(observer: MatchPersistenceObserver): () => void {
    this.persistenceObservers.add(observer);
    return () => this.persistenceObservers.delete(observer);
  }

  async reconcilePersistedMatches(
    observer: MatchPersistenceObserver,
    input: StartupReconciliationInput,
  ): Promise<StartupReconciliationReport> {
    if (!this.storage.listStartupReconciliationMetadata)
      throw new Error("startup_reconciliation_metadata_unsupported");
    const queryStartedAt = performance.now();
    const metadata = await this.storage.listStartupReconciliationMetadata(
      input.metadataMatchIds,
    );
    const queryDurationMs = performance.now() - queryStartedAt;
    const candidateMatchIds = new Set(input.terminalResultMatchIds);
    const terminalCandidates = metadata.filter(
      (candidate) =>
        candidateMatchIds.has(candidate.matchId) &&
        (candidate.status === "finished" || candidate.status === "forfeited"),
    );
    for (const candidate of terminalCandidates) {
      const record = await this.storage.load(candidate.matchId);
      if (!record)
        throw new Error(
          `startup_reconciliation_candidate_missing:${candidate.matchId}`,
        );
      await observer(record);
    }
    return {
      queryDurationMs,
      candidateCount: terminalCandidates.length,
      repairedMatchCount: terminalCandidates.length,
      metadata,
    };
  }

  private async persist(
    record: StoredMatch,
    options: { rewound?: boolean; createSealedSuccessor?: boolean } = {},
  ): Promise<void> {
    this.noteHumanAiProgress(record);
    this.syncMatchDecisionActivity(record);
    ensureMatchResultSnapshot(record);
    if (options.createSealedSuccessor) {
      if (!this.storage.createSeriesSuccessor) throw new Error("sealed_series_storage_unsupported");
      if (!(await this.storage.createSeriesSuccessor(record))) throw new SealedSessionError("sealed_start_already_created");
    } else await this.storage.save(record);
    this.trackStorageAssignment(record.match);
    await this.releaseEncounterIfTerminal(record);
    if (options.rewound) this.releaseAiRuntimeFor(record.match.matchId);
    else this.releaseTerminalAiRuntime(record);
    for (const observer of this.persistenceObservers) await observer(record);
  }

  private async persistAction(record: StoredMatch): Promise<void> {
    this.noteHumanAiProgress(record);
    this.syncMatchDecisionActivity(record);
    ensureMatchResultSnapshot(record);
    if (record.actionPersistenceBaseline && this.storage.saveActionDelta) {
      await this.storage.saveActionDelta(record);
    } else {
      await this.storage.save(record);
    }
    await this.releaseEncounterIfTerminal(record);
    this.releaseTerminalAiRuntime(record);
    for (const observer of this.persistenceObservers) await observer(record);
  }

  private async persistConnection(
    record: StoredMatch,
    input: ConnectionPersistenceInput,
  ): Promise<void> {
    if (!this.storage.loadForConnection || !this.storage.saveConnection) {
      await this.persist(record);
      return;
    }
    ensureMatchResultSnapshot(record);
    await this.storage.saveConnection(record, input);
    this.trackStorageAssignment(record.match);
    await this.releaseEncounterIfTerminal(record);
    this.releaseTerminalAiRuntime(record);
    for (const observer of this.persistenceObservers) await observer(record);
  }

  private releaseTerminalAiRuntime(record: StoredMatch): void {
    if (isTerminalStatus(record.match.status)) {
      this.liveHumanAiConnections.delete(record.match.matchId);
      this.liveHumanConnections.delete(record.match.matchId + ":corp");
      this.liveHumanConnections.delete(record.match.matchId + ":runner");
      this.releaseAiRuntimeFor(record.match.matchId);
    }
  }

  private releaseAiRuntimeFor(matchId: string): void {
    releaseAiMatchRuntime(matchId);
    this.aiChronicle.release(matchId);
    this.preparedAiDecisions.delete(matchId);
    this.aiFailures.delete(matchId);
    this.aiRuntimeMatchIds.delete(matchId);
  }

  private hasLateCorpCampaignScheduling(record: StoredMatch): boolean {
    return (
      record.match.mode === "human_runner_vs_corp_ai" &&
      record.match.corpAiVariant === "maestro"
    );
  }

  private pendingRunnerWindow(record: StoredMatch): boolean {
    return (
      record.aiPlanRuntime?.runnerWindowVersion === record.gameState.stateVersion &&
      this.hasLateCorpCampaignScheduling(record) &&
      runnerPaidWindowForPacing(record.gameState)
    );
  }

  private withCampaignScheduling(
    record: StoredMatch,
    input: AiDecisionInputWithDeckCapabilities,
  ): AiDecisionInputWithDeckCapabilities {
    return input.side === "corp" && this.hasLateCorpCampaignScheduling(record)
      ? { ...input, corpLateCampaignWindowAvailable: true }
      : input;
  }

  /** Corp inputs project many successive states and can take seconds. The
   * per-match lock is held, so the state cannot change while a worker reads
   * its copy, and other matches keep running meanwhile. */
  private async buildMatchAiInput(
    record: StoredMatch,
    state: GameState,
    side: Side,
  ): Promise<AiDecisionInputWithDeckCapabilities> {
    const ownDeckSnapshot = recordAiDeckSnapshot(
      record,
      side,
      this.buildAiDecisionInput,
    );
    const controller = record.match.aiControllers?.[side];
    const difficulty = controller?.difficulty ?? "normal";
    this.aiRuntimeMatchIds.add(record.match.matchId);
    const options = {
      difficulty,
      profileId:
        controller?.profileId ?? `${side}-server-ai-v0.9-${difficulty}`,
      decisionId: `${record.match.matchId}:${state.stateVersion}:${side}`,
      actionNumber: state.stateVersion,
      ownDeckSnapshot,
      expectedDeckSnapshot: aiDeckSnapshotExpectationFor(record, side),
    };
    if (!this.aiInputInWorker)
      return this.withCampaignScheduling(
        record,
        this.buildAiDecisionInput(state, side, {
          ...options,
          chronicle: this.aiChronicle,
        }),
      );
    try {
      return this.withCampaignScheduling(
        record,
        await this.aiDecisionWorkers!.buildInput(
          createAiDecisionInputJob(state, side, options),
        ),
      );
    } catch (error) {
      // Worker messages preserve the error code but lose the Error prototype.
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        isAiDeckSnapshotErrorCode(error.code)
      )
        throw new AiDeckSnapshotRuntimeError(
          error.code,
          aiDeckSnapshotErrorMessage(error.code),
        );
      throw error;
    }
  }

  private async chooseMatchAiAction(
    record: StoredMatch,
    input: AiDecisionInputWithDeckCapabilities,
    state: GameState,
  ): Promise<AiDecision> {
    this.aiRuntimeMatchIds.add(record.match.matchId);
    const quotes: LiveAiQuotes = {
      ...(record.match.corpAiVariant === "maestro" && isMaestroWindow(input)
        ? { quoteMaestro: createMaestroQuote(state, input, recordAiDeckSnapshot(record, "corp")) }
        : {}),
      ...playerRuleQueries(state, input.side),
    };
    if (!this.aiDecisionWorkers)
      return chooseLiveAiAction(input, quotes, true, this.chooseAiAction);

    const deckSnapshotId = requiredCheckpointDeckSnapshotId(input);
    const result = await this.aiDecisionWorkers.choose(
      input,
      exportAiRuntimeCheckpoint(input, deckSnapshotId),
      quotes,
    );
    // The per-match lock is held while the worker decides. The Engine
    // applies the result to the admitted state when a move is submitted.
    restoreAiRuntimeCheckpoint(input, deckSnapshotId, result.runtime, {
      preserveLiveCommitment: true,
    });
    return result.decision;
  }

  /**
   * The plan portfolio is the authority for the next plan-first decision.
   * Process-local AI memory alone would silently replace it after a server
   * restart, even though the match state has not changed.
   */
  private restoreResidentPlanPortfolioFor(
    record: StoredMatch,
    input: AiDecisionInput,
  ): void {
    this.aiRuntimeMatchIds.add(record.match.matchId);
    const snapshot =
      record.aiPlanRuntime?.residentPlanPortfolioBySide?.[input.side];
    if (!snapshot) return;
    const runtimeRestarted = !residentPlanPortfolioSnapshot(input);
    const restored = structuredClone(snapshot);
    // A server restart restores the resident plans, but never reuses the
    // previous process's turn commitment or execution lease. The current
    // state must select and rematerialize a fresh authoritative route.
    if (runtimeRestarted) {
      delete restored.turnPlanCommitment;
      delete restored.turnPlanExecutionLease;
    }
    restoreResidentPlanPortfolioMemorySnapshot(input, restored);
  }

  private captureResidentPlanPortfolioFor(
    record: StoredMatch,
    input: AiDecisionInput,
  ): boolean {
    const snapshot = residentPlanPortfolioSnapshot(input);
    if (!snapshot) return false;
    const previous =
      record.aiPlanRuntime?.residentPlanPortfolioBySide?.[input.side];
    if (JSON.stringify(previous) === JSON.stringify(snapshot)) return false;
    record.aiPlanRuntime = {
      ...record.aiPlanRuntime,
      residentPlanPortfolioBySide: {
        ...record.aiPlanRuntime?.residentPlanPortfolioBySide,
        [input.side]: snapshot,
      },
    };
    return true;
  }

  private async ensurePersistedResultSnapshots(
    candidates: StoredMatch[],
  ): Promise<StoredMatch[]> {
    const records: StoredMatch[] = [];
    for (const candidate of candidates) {
      if (
        !isCompletedGameStatus(candidate.match.status) ||
        candidate.resultSnapshot
      ) {
        records.push(candidate);
        continue;
      }
      const record = await this.loadPersistedResultSnapshot(
        candidate.match.matchId,
      );
      if (!record) continue;
      records.push(record);
    }
    return records;
  }

  private loadPersistedResultSnapshot(
    matchId: string,
  ): Promise<StoredMatch | undefined> {
    return this.withMatchLock(matchId, async () => {
      const record = await this.storage.load(matchId);
      if (record && ensureMatchResultSnapshot(record))
        await this.storage.save(record);
      return record;
    });
  }

  async createMatch(
    input: {
      hostSide: HostSideSelection;
      sealedSolo?: PrivateSealedSolo;
      sealedPvp?: PrivateSealedSolo & {pvp: true};
      sealedPvpGuest?: {displayName: string; portraitId?: PortraitId};
      playMode?: "human_vs_ai";
      humanSide?: HostSideSelection;
      displayName?: string;
      identityKind?: Exclude<ApiPlayerIdentityKind, "ai">;
      portraitId?: PortraitId;
      participantIdentities?: Partial<
        Record<SeriesPlayerSlot, Exclude<ApiPlayerIdentityKind, "ai">>
      >;
      seed?: string;
      settings?: Partial<MatchSettings>;
      countdownSeconds?: number;
      series?: {
        seriesId: string;
        gameNumber: number;
        gamesPlanned: number;
        runnerPlayer: SeriesPlayerSlot;
        corpPlayer: SeriesPlayerSlot;
        previousResults: SeriesGameResult[];
        previousMatchId?: string;
      };
      mode?: MatchMode;
      runnerDifficulty?: AiDifficulty;
      corpDifficulty?: AiDifficulty;
      corpAiVariant?: CorpAiVariant;
      hideAiDeck?: boolean;
      aiPacingMode?: AiPacingMode;
      aiTraceMode?: AiDecisionTraceMode;
      lobbyOptions?: LobbyOptions;
      lobbyPin?: string;
      isPublic?: boolean;
      spectatorsAllowed?: boolean;
      replaySharing?: ReplaySharing;
    } & MatchDeckSelectionInput,
  ): Promise<CreateMatchResult> {
    // Concurrent tabs share one reserved Sealed ID. Keep the existence check
    // and the initial save under the same lock as later match transitions.
    const reserved = input.sealedPvp ?? input.sealedSolo;
    if (reserved)
      return this.withMatchLock(reserved.matchId, () =>
        this.createAdmittedMatch(input),
      );
    return this.updateAdmission.run(() => this.createAdmittedMatch(input));
  }

  private async createAdmittedMatch(
    input: Parameters<MultiplayerService["createMatch"]>[0],
    inheritedPin?: LobbyPinVerifier,
    seriesAccess?: ReplaySharing,
  ): Promise<CreateMatchResult> {
    if (
      (input.sealedSolo && input.sealedPvp) ||
      (input.sealedPvpGuest && !input.sealedPvp)
    )
      throw new SealedSessionError("sealed_request_invalid");
    const sealed = input.sealedPvp ?? input.sealedSolo;
    if (
      sealed &&
      (await this.storage.load(sealed.matchId, { includeStateSnapshots: false }))
    )
      throw new SealedSessionError("sealed_start_already_created");
    const seed = newMatchSeed(input);
    const matchId = sealed?.matchId ?? randomId("match");
    const corpAiVariant = input.corpAiVariant === undefined ? "oldboy" : input.corpAiVariant;
    if (!isCorpAiVariant(corpAiVariant)) throw Error("invalid_corp_ai_variant");
    const requestedHumanSide = input.humanSide ?? input.hostSide;
    const resolvedHumanSide =
      input.playMode === "human_vs_ai" && requestedHumanSide === "random"
        ? deterministicHostSide(seed)
        : requestedHumanSide;
    const mode =
      input.playMode === "human_vs_ai"
        ? resolvedHumanSide === "runner"
          ? "human_runner_vs_corp_ai"
          : "human_corp_vs_runner_ai"
        : (input.mode ?? "human_vs_human");
    const hostSide =
      mode === "human_runner_vs_corp_ai" || mode === "ai_vs_ai"
        ? "runner"
        : mode === "human_corp_vs_runner_ai"
          ? "corp"
          : input.hostSide === "random"
            ? "runner" // Provisional lobby seat. Draw only once both deck pairs are locked.
            : input.hostSide;
    const joinSide = opposite(hostSide);
    const runnerPlayer =
      input.series?.runnerPlayer ??
      (mode === "ai_vs_ai" || hostSide === "runner" ? "player_a" : "player_b");
    const corpPlayer =
      input.series?.corpPlayer ??
      (mode === "ai_vs_ai"
        ? "player_b"
        : hostSide === "corp"
          ? "player_a"
          : "player_b");
    const aiPlayer = aiPlayerForMode(mode);
    const aiDeckPolicy = aiPlayer
      ? (input.aiDeckPolicy ?? "selected")
      : undefined;
    const aiPacingMode = input.aiPacingMode ?? (aiPlayer ? "paced" : undefined);
    const aiTraceMode = normalizeAiDecisionTraceMode(input.aiTraceMode);
    const { isPublic, lobbyOptions, lobbyPinVerifier } = createLobbyAccess(
      input,
      mode === "human_vs_human",
      this.tokenSalt,
      inheritedPin,
    );
    const hostReplaySharing = isPublic
      ? input.replaySharing ?? "private"
      : "private";
    const replaySharing = isPublic
      ? seriesAccess ?? (mode === "human_vs_human" ? "private" : hostReplaySharing)
      : "private";
    const spectatorSetting =
      isPublic && input.spectatorsAllowed === false
        ? { spectatorsAllowed: false as const }
        : {};
    const now = this.now();
    const hostSessionToken = generateToken();
    const hostReconnectToken = generateToken();
    const joinToken = mode === "human_vs_human" && !input.sealedPvp ? generateToken() : undefined;
    const matchFormat = normalizeMatchFormat(input.settings?.matchFormat);
    const seriesGamesPlanned = isSeriesMatchFormat(matchFormat)
      ? normalizeSeriesGamesPlanned(
          input.series?.gamesPlanned ?? input.settings?.seriesGamesPlanned,
        )
      : undefined;
    const cardPool = normalizeMatchCardPool(input.settings?.cardPool);
    const rulesFormatId = input.settings?.rulesFormatId ?? DEFAULT_RULES_FORMAT;
    if (!isRulesFormatId(rulesFormatId)) throw Error("rules_format_invalid");
    const traceRulesProfile = normalizeTraceRulesProfile(
      input.settings?.traceRulesProfile,
    );
    const playerClockConfig =
      mode === "ai_vs_ai"
        ? { mode: "none" as const }
        : normalizePlayerClockConfig(input.settings?.playerClock);
    const countdownSeconds = normalizeCountdownSeconds(input.countdownSeconds);
    const sideAssignmentMode =
      mode === "human_vs_human" && input.hostSide === "random"
        ? "random_pending"
        : "fixed";
    if (sealed && (
      sealed.initialSide !== (runnerPlayer === "player_a" ? "runner" : "corp") || input.hostSide === "random" ||
      (input.sealedPvp
        ? mode !== "human_vs_human" || input.sealedPvp.pvp !== true || !input.sealedPvpGuest ||
          input.participantIdentities?.player_a !== "account" || input.participantIdentities?.player_b !== "account"
        : !aiPlayer || mode === "ai_vs_ai" || (sealed as {pvp?:boolean}).pvp === true) ||
      (matchFormat !== "rules_match" && !isSeriesMatchFormat(matchFormat)) ||
      (input.series && !isSeriesMatchFormat(matchFormat)) || input.participantADecks ||
      input.participantBDecks || input.aiDeckPolicy || input.seed || isPublic ||
      sealed.runner.side !== "runner" || sealed.corp.side !== "corp"
    )) throw new SealedSessionError("sealed_request_invalid");
    const pendingDeckHandshake =
      mode === "human_vs_human" &&
      Boolean(input.participantADecks) &&
      !input.participantBDecks;
    if (pendingDeckHandshake || sideAssignmentMode === "random_pending") {
      const deckOptions = {
        cardPool,
        rulesFormatId,
        ...(this.allowTestCards === undefined
          ? {}
          : { allowTestCards: this.allowTestCards }),
      };
      const hostDeckPair = resolveParticipantDeckPair(
        input.participantADecks ?? {},
        deckOptions,
      );
      const guestDeckPair = pendingDeckHandshake
        ? undefined
        : resolveParticipantDeckPair(
            input.participantBDecks ?? {},
            deckOptions,
          );
      const pendingAgendaPointsToWin = agendaPointsToWinFor(
        matchFormat,
        input.settings?.agendaPointsToWin,
      );
      const session: SessionRecord = {
        sessionId: randomId("session"),
        matchId,
        side: hostSide,
        displayName: input.displayName?.trim() || "Teilnehmer A",
        sessionTokenHash: this.hashToken(hostSessionToken),
        reconnectTokenHash: this.hashToken(hostReconnectToken),
        connected: false,
        createdAt: now,
        lastSeenAt: now,
      };
      const record: StoredMatch = {
        ...(lobbyPinVerifier ? { lobbyPinVerifier } : {}),
        match: {
          matchId,
          status: "pending",
          mode,
          matchVersion: 1,
          seed,
          randomAlgorithm: MATCH_RANDOM_ALGORITHM,
          ...(sideAssignmentMode === "random_pending"
            ? { randomSide: "pending" }
            : {}),
          baseline: CURRENT_RULES_BASELINE,
          settings: {
            agendaPointsToWin: pendingAgendaPointsToWin,
            matchFormat,
            ...(seriesGamesPlanned ? { seriesGamesPlanned } : {}),
            cardPool,
            rulesFormatId,
            traceRulesProfile,
            ...(playerClockConfig.mode === "player_clock"
              ? { playerClock: playerClockConfig }
              : {}),
          },
          ...(playerClockConfig.mode === "player_clock"
            ? { playerClock: initialPlayerClockState(playerClockConfig) }
            : {}),
          deckSetup: {
            runnerSnapshotId: hostDeckPair.runnerSnapshot.deckSnapshotId,
            corpSnapshotId: hostDeckPair.corpSnapshot.deckSnapshotId,
            runner: hostDeckPair.runnerSnapshot.publicMetadata,
            corp: hostDeckPair.corpSnapshot.publicMetadata,
            participants: {
              player_a: publicParticipantDeckPair(hostDeckPair),
              player_b: publicParticipantDeckPair(
                guestDeckPair ?? hostDeckPair,
              ),
            },
          },
          ...(aiPacingMode ? { aiPacingMode } : {}),
          ...(aiTraceMode !== "off" ? { aiTraceMode } : {}),
          ...(input.portraitId && {
            participantPortraits: { player_a: input.portraitId },
          }),
          participantIdentities: {
            ...(input.participantIdentities ?? {}),
            player_a:
              input.participantIdentities?.player_a ??
              input.identityKind ??
              "guest",
          },
          ...(isSeriesMatchFormat(matchFormat)
            ? {
                series: {
                  seriesId: input.series?.seriesId ?? randomId("series"),
                  mode: matchFormat,
                  status: "active",
                  gameNumber: input.series?.gameNumber ?? 1,
                  gamesPlanned: seriesGamesPlanned ?? 2,
                  runnerPlayer,
                  corpPlayer,
                  results: clone(input.series?.previousResults ?? []),
                  ...(input.series?.previousMatchId
                    ? { previousMatchId: input.series.previousMatchId }
                    : {}),
                },
              }
            : {}),
          ...(lobbyOptions ? { lobbyOptions } : {}),
          isPublic,
          ...spectatorSetting,
          hostReplaySharing,
          replaySharing,
          createdAt: now,
          updatedAt: now,
        },
        sessions: [session],
        tokens: [
          this.tokenRecord(matchId, hostSide, "session", hostSessionToken, now),
          this.tokenRecord(
            matchId,
            hostSide,
            "reconnect",
            hostReconnectToken,
            now,
          ),
          ...(joinToken
            ? [this.tokenRecord(matchId, joinSide, "join", joinToken, now)]
            : []),
        ],
        privateDeckSnapshots: {
          participants: {
            player_a: {
              runner: clone(hostDeckPair.runnerSnapshot),
              corp: clone(hostDeckPair.corpSnapshot),
            },
            player_b: {
              runner: clone((guestDeckPair ?? hostDeckPair).runnerSnapshot),
              corp: clone((guestDeckPair ?? hostDeckPair).corpSnapshot),
            },
          },
        },
        gameState: undefined as unknown as GameState,
        startLobby: {
          hostReady: false,
          joinerReady: false,
          countdownSeconds,
          agendaPointsToWin: pendingAgendaPointsToWin,
          matchFormat,
          ...(seriesGamesPlanned ? { seriesGamesPlanned } : {}),
          cardPool,
          rulesFormatId,
          traceRulesProfile,
          sideAssignmentMode,
          ...(guestDeckPair ? { preselectedDecks: true } : {}),
          sideAssignment: { runnerPlayer, corpPlayer },
          chatMessages: [],
        },
        eventLog: [],
        actionReceipts: [],
        undoSnapshots: [],
        stateSnapshots: [],
      };
      await this.persist(record);
      const lobbyPayload = this.lobbyPayloadFor(record, hostSide);
      return {
        matchId,
        matchStatus: record.match.status,
        isPublic: record.match.isPublic,
        ...(pendingDeckHandshake ? { pendingDeckHandshake: true } : {}),
        hostSide,
        hostSessionToken,
        hostReconnectToken,
        ...(joinToken && (!lobbyOptions || lobbyOptions.access === "private")
          ? {
              joinUrl: this.joinUrl(matchId, joinToken),
            }
          : {}),
        webSocketUrl: this.webSocketUrl(),
        mode,
        baseline: record.match.baseline,
        opponentStatus: lobbyPayload.opponentStatus,
        matchVersion: record.match.matchVersion,
        ...(lobbyPayload.playerClock
          ? { playerClock: lobbyPayload.playerClock }
          : {}),
        ...(lobbyPayload.seriesWaitPaused && { seriesWaitPaused: true as const }),
        ...(lobbyPayload.startLobby ? { lobby: lobbyPayload.startLobby } : {}),
      };
    }
    const participantDeckInput =
      mode === "ai_vs_ai" && !input.participantBDecks && input.participantADecks
        ? { ...input, participantBDecks: input.participantADecks }
        : input;
    const deckResolutionPolicy =
      input.series && aiDeckPolicy ? "selected" : aiDeckPolicy;
    const participantDecks = sealed ? undefined : resolveParticipantDeckSetup(participantDeckInput, {
      ...(aiPlayer && matchFormat === "rules_match"
        ? { aiRequiredSides: { [aiPlayer]: [opposite(hostSide)] } }
        : {}),
      seed,
      ...(aiPlayer ? { aiPlayer } : {}),
      ...(mode === "ai_vs_ai"
        ? { aiPlayers: ["player_a", "player_b"] as SeriesPlayerSlot[] }
        : {}),
      ...(deckResolutionPolicy ? { aiDeckPolicy: deckResolutionPolicy } : {}),
      cardPool,
      rulesFormatId,
      ...(this.allowTestCards === undefined
        ? {}
        : { allowTestCards: this.allowTestCards }),
    });
    const deckSetup: ResolvedDeckSetup = sealed
      ? {
          runnerSnapshot:sealed.runner,
          corpSnapshot:sealed.corp,
          runnerDeck:buildDeckFromSnapshot(sealed.runner),
          corpDeck:buildDeckFromSnapshot(sealed.corp),
        }
      : deckSetupForParticipants(participantDecks!, {runnerPlayer,corpPlayer});
    const settings: MatchSettings = {
      agendaPointsToWin: agendaPointsToWinFor(
        matchFormat,
        input.settings?.agendaPointsToWin,
      ),
      matchFormat,
      ...(seriesGamesPlanned ? { seriesGamesPlanned } : {}),
      cardPool,
      rulesFormatId,
      traceRulesProfile,
      ...(playerClockConfig.mode === "player_clock"
        ? { playerClock: playerClockConfig }
        : {}),
    };
    const baseline = baselineForMode(mode, deckSetup);
    const controllers = controllersForMode(mode, hostSide, {
      runnerDifficulty: input.runnerDifficulty ?? "normal",
      corpDifficulty: input.corpDifficulty ?? "normal",
      corpAiVariant,
    });
    assertValidAiDeckSnapshotsForControllers(deckSetup, controllers);
    const gameState = createGame({
      matchId,
      seed,
      ...(mode === "human_vs_human"
        ? { randomAlgorithm: MATCH_RANDOM_ALGORITHM }
        : {}),
      baseline,
      agendaPointsToWin: settings.agendaPointsToWin,
      traceRulesProfile,
      rulesFormatId,
      controllers,
      runnerDeck: deckSetup.runnerDeck,
      corpDeck: deckSetup.corpDeck,
      runnerDeckMetadata: deckSetup.runnerSnapshot.publicMetadata,
      corpDeckMetadata: deckSetup.corpSnapshot.publicMetadata,
    });

    const session: SessionRecord = {
      sessionId: randomId("session"),
      matchId,
      side: hostSide,
      displayName:
        input.displayName?.trim() ||
        (mode === "ai_vs_ai"
          ? "Beobachter"
          : hostSide === "runner"
            ? "Runner"
            : "Korp"),
      sessionTokenHash: this.hashToken(hostSessionToken),
      reconnectTokenHash: this.hashToken(hostReconnectToken),
      connected: false,
      createdAt: now,
      lastSeenAt: now,
    };

    const guestSessionToken = input.sealedPvp ? generateToken() : undefined;
    const guestReconnectToken = input.sealedPvp ? generateToken() : undefined;
    const guestSession: SessionRecord | undefined = input.sealedPvp && guestSessionToken && guestReconnectToken ? {
      sessionId: randomId("session"), matchId, side: joinSide,
      displayName: input.sealedPvpGuest!.displayName.trim() || "Teilnehmer B",
      sessionTokenHash: this.hashToken(guestSessionToken),
      reconnectTokenHash: this.hashToken(guestReconnectToken),
      connected: false, createdAt: now, lastSeenAt: now,
    } : undefined;
    const record: StoredMatch = {
      ...(lobbyPinVerifier ? { lobbyPinVerifier } : {}),
      match: {
        matchId,
        status: mode === "human_vs_human" && !input.sealedPvp ? "pending" : "active",
        ...(mode === "human_vs_human" && !input.sealedPvp && input.series?.previousMatchId
          ? {
              seriesJoinDeadline: new Date(
                Date.parse(now) + SERIES_JOIN_MS,
              ).toISOString(),
            }
          : {}),
        mode,
        matchVersion: 1,
        seed,
        ...(mode === "human_vs_human"
          ? { randomAlgorithm: MATCH_RANDOM_ALGORITHM }
          : {}),
        baseline,
        settings,
        deckSetup: {
          runnerSnapshotId: deckSetup.runnerSnapshot.deckSnapshotId,
          corpSnapshotId: deckSetup.corpSnapshot.deckSnapshotId,
          runner: deckSetup.runnerSnapshot.publicMetadata,
          corp: deckSetup.corpSnapshot.publicMetadata,
          assignment: { runnerPlayer, corpPlayer },
          ...(participantDecks ? {participants: publicParticipantDeckSetup(participantDecks)} : {}),
          ...(aiDeckPolicy ? { aiDeckPolicy } : {}),
        },
        ...(mode === "human_vs_human"
          ? {}
          : { aiControllers: aiControllersFor(controllers), corpAiVariant }),
        ...(humanAiPlayerSide(mode) && input.hideAiDeck && { hideAiDeck: true as const }),
        ...(aiPacingMode ? { aiPacingMode } : {}),
        ...(aiTraceMode !== "off" ? { aiTraceMode } : {}),
        ...(mode !== "ai_vs_ai"
          ? {
              ...((input.portraitId || input.sealedPvpGuest?.portraitId) && {
                participantPortraits: {
                  ...(input.portraitId ? {[hostSide === "runner" ? runnerPlayer : corpPlayer]:input.portraitId} : {}),
                  ...(input.sealedPvpGuest?.portraitId ? {[joinSide === "runner" ? runnerPlayer : corpPlayer]:input.sealedPvpGuest.portraitId} : {}),
                },
              }),
              participantIdentities: {
                ...(input.participantIdentities ?? {}),
                player_a:
                  input.participantIdentities?.player_a ??
                  input.identityKind ??
                  "guest",
              },
            }
          : {}),
        ...(lobbyOptions ? { lobbyOptions } : {}),
        isPublic,
        ...spectatorSetting,
        hostReplaySharing,
        replaySharing,
        ...(isSeriesMatchFormat(settings.matchFormat)
          ? {
              series: input.series
                ? {
                    seriesId: input.series.seriesId,
                    mode: settings.matchFormat,
                    status: "active",
                    gameNumber: input.series.gameNumber,
                    gamesPlanned: seriesGamesPlanned ?? 2,
                    runnerPlayer,
                    corpPlayer,
                    results: clone(input.series.previousResults),
                    ...(input.series.previousMatchId
                      ? { previousMatchId: input.series.previousMatchId }
                      : {}),
                  }
                : {
                    seriesId: randomId("series"),
                    mode: settings.matchFormat,
                    status: "active",
                    gameNumber: 1,
                    gamesPlanned: seriesGamesPlanned ?? 2,
                    runnerPlayer,
                    corpPlayer,
                    results: [],
                  },
            }
          : {}),
        playerClock: initialPlayerClockState(playerClockConfig),
        createdAt: now,
        updatedAt: now,
      },
      sessions: [session, ...(guestSession ? [guestSession] : [])],
      tokens: [
        ...(guestSessionToken && guestReconnectToken ? [
          this.tokenRecord(matchId, joinSide, "session", guestSessionToken, now),
          this.tokenRecord(matchId, joinSide, "reconnect", guestReconnectToken, now),
        ] : []),
        this.tokenRecord(matchId, hostSide, "session", hostSessionToken, now),
        this.tokenRecord(
          matchId,
          hostSide,
          "reconnect",
          hostReconnectToken,
          now,
        ),
        ...(joinToken
          ? [this.tokenRecord(matchId, joinSide, "join", joinToken, now)]
          : []),
      ],
      gameState,
      ...(sealed ? {privateSealedSolo: clone(sealed)} : {
        privateDeckSnapshots: {participants:privateParticipantDeckSetup(participantDecks!)},
      }),
      eventLog: gameState.eventLog.map((event) =>
        toEventRecord(matchId, event, false, 0),
      ),
      actionReceipts: [],
      undoSnapshots: [],
      stateSnapshots: [
        this.snapshotFor(
          matchId,
          gameState,
          1,
          INITIAL_STATE_SNAPSHOT_ID,
          false,
        ),
      ],
    };

    if (mode !== "ai_vs_ai") await this.maybeRunAiAfterTransition(record);
    this.syncPlayerClock(record, now);
    await this.persist(record, {createSealedSuccessor: !!sealed && !!input.series?.previousMatchId});
    const payload = this.safePayloadFor(record, hostSide);
    return {
      matchId,
      matchStatus: record.match.status,
      isPublic: record.match.isPublic,
      hostSide,
      hostSessionToken,
      hostReconnectToken,
      ...(joinToken &&
      (!record.match.lobbyOptions ||
        record.match.lobbyOptions.access === "private")
        ? {
            joinUrl: this.joinUrl(matchId, joinToken),
          }
        : {}),
      webSocketUrl: this.webSocketUrl(),
      mode,
      baseline,
      ...matchResponseIdentity(payload),
      ...(isSidePayload(payload) ? { playerView: payload.playerView } : {}),
      matchVersion: record.match.matchVersion,
      ...(payload.playerClock ? { playerClock: payload.playerClock } : {}),
      ...(isSidePayload(payload) && payload.aiTurnPresentation
        ? { aiTurnPresentation: payload.aiTurnPresentation }
        : {}),
      ...(isSidePayload(payload) && payload.winner
        ? { winner: payload.winner }
        : {}),
      ...(isSidePayload(payload) && payload.finalStateHash
        ? { finalStateHash: payload.finalStateHash }
        : {}),
      ...(isSidePayload(payload) && payload.resultSummary
        ? { resultSummary: payload.resultSummary }
        : {}),
    };
  }

  async startNextSeriesGame(
    matchId: string,
    input: { side: Side; sessionToken: string; displayName?: string },
  ): Promise<CreateMatchResult | { error: SafeErrorPayload }> {
    if (containsSeed(input)) return { error: new MatchSeedError() };
    return this.startNextSeriesGameInternal(matchId, input);
  }

  /** Authorized account/consent boundary is the HTTP caller. */
  async startNextSealedSeriesGame(
    matchId: string, input: {participantSlot: SeriesPlayerSlot},
  ): Promise<CreateMatchResult | {error: SafeErrorPayload}> {
    return this.startNextSeriesGameInternal(matchId, input);
  }

  private async startNextSeriesGameInternal(
    matchId: string,
    input: {side: Side; sessionToken: string; displayName?: string} | {participantSlot: SeriesPlayerSlot},
  ): Promise<CreateMatchResult | {error: SafeErrorPayload}> {
    return this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (!record)
        return {
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const trusted = "participantSlot" in input;
      const sealed = record.privateSealedSolo;
      if (!!sealed !== trusted || (trusted && !this.sealedSeries))
        return {error: safeError("unauthorized", "Die Session ist nicht gültig.")};
      const side = trusted ? sideForPlayerSlot(record, input.participantSlot) : input.side;
      const session = !side ? undefined : trusted
        ? record.sessions.find((seat) => seat.side === side && !this.isAiSide(record, seat.side))
        : this.authenticate(record, input.side, input.sessionToken);
      if (!session || !side)
        return {
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      const series = record.match.series;
      if (!series || !isSeriesMatchFormat(record.match.settings.matchFormat)) {
        return {
          error: safeError(
            "series_not_available",
            "Für dieses Match ist keine private Matchserie aktiv.",
          ),
        };
      }
      if (!isSeriesGameCompleteForNext(record)) {
        return {
          error: safeError(
            "series_game_not_finished",
            "Das nächste Serienspiel ist erst nach Spielende verfügbar.",
          ),
        };
      }

      this.updateSeriesPause(record);
      this.finalizeGameResult(record);
      if (
        series.status === "abandoned" ||
        series.status === "finished" ||
        series.results.length >= series.gamesPlanned
      ) {
        await this.persist(record);
        return {
          error: safeError(
            "series_finished",
            "Die private Matchserie ist bereits abgeschlossen.",
          ),
        };
      }
      // A game voided after an AI failure is replayed with the same sides.
      const replaysVoidedGame = isVoidedAfterAiFailure(record);
      const requesterPlayer = seriesPlayerForSide(series, side);
      if (series.nextMatchId) {
        const nextMatchId = series.nextMatchId;
        if (nextMatchId === matchId)
          return {
            error: safeError(
              "series_not_available",
              "Ungültiger Serienverweis.",
            ),
          };
        if (sealed) {
          if (!await this.reconcileSealedSuccessorRecord(record))
            throw new SealedSessionError("sealed_request_invalid");
        }
        const resumed = await this.withAdmittedMatchLock(nextMatchId, () =>
          this.resumeExistingNextSeriesGame({
            previousMatchId: record.match.matchId,
            nextMatchId,
            seriesId: series.seriesId,
            requesterPlayer,
            ...portraitForSide(record, session.side),
            displayName: session.displayName,
          }),
        );
        if (resumed) {
          if (
            !("error" in resumed) &&
            ((resumed.matchStatus === "active" && series.waitingUntil) ||
              series.inactivityUntil)
          ) {
            delete series.inactivityUntil;
            if (resumed.seriesJoinDeadline) series.waitingUntil = resumed.seriesJoinDeadline;
            else delete series.waitingUntil;
            record.match.matchVersion += 1;
            await this.persist(record);
          }
          return resumed;
        }
        await this.persist(record);
        return {
          error: safeError(
            "series_next_exists",
            "Das nächste Serienspiel wurde bereits erstellt.",
          ),
        };
      }

      const opponentPlayer = oppositeSeriesPlayer(requesterPlayer);
      const swapsSides =
        series.mode === "two_game_side_swap" && !replaysVoidedGame;
      const nextHostSide =
        record.match.mode === "ai_vs_ai"
          ? "runner"
          : swapsSides
            ? opposite(side)
            : side;
      const nextGameNumber = replaysVoidedGame
        ? series.gameNumber
        : series.gameNumber + 1;
      const nextMode = swapsSides
        ? nextModeForSideSwap(record.match.mode)
        : record.match.mode;
      const aiDifficulty =
        record.match.aiControllers?.runner?.difficulty ??
        record.match.aiControllers?.corp?.difficulty ??
        "normal";
      const nextRunnerPlayer = !swapsSides
        ? series.runnerPlayer
        : record.match.mode === "ai_vs_ai"
          ? series.corpPlayer
          : nextHostSide === "runner"
            ? requesterPlayer
            : opponentPlayer;
      const nextCorpPlayer = !swapsSides
        ? series.corpPlayer
        : record.match.mode === "ai_vs_ai"
          ? series.runnerPlayer
          : nextHostSide === "corp"
            ? requesterPlayer
            : opponentPlayer;
      const nextInitialSide = nextRunnerPlayer === "player_a" ? "runner" : "corp";
      let nextSealed: PrivateSealedSolo | undefined;
      if (sealed) {
        nextSealed = replaysVoidedGame ? {
          ...sealed,
          matchId: "match_" + createHash("sha256").update("sealed-retry:" + sealed.sessionId + ":" + matchId).digest("hex").slice(0,32),
        } : this.sealedSeries!.prepareNextRound(sealed.sessionId, matchId, nextInitialSide);
        if (nextSealed.sessionId !== sealed.sessionId || nextSealed.initialSide !== nextInitialSide ||
            nextSealed.pvp !== sealed.pvp || nextSealed.matchId === matchId)
          throw new SealedSessionError("sealed_request_invalid");
      }
      const participantDecks = sealed ? undefined : participantDeckInputsForRecord(record);
      const opponent = record.sessions.find((seat) => seat.side === opposite(side));
      const finishSealedLink = async (id: string) => {
        if (!nextSealed) return;
        const persisted = await this.mustLoad(id);
        if (!persisted || persisted.privateSealedSolo?.sessionId !== sealed?.sessionId ||
            persisted.match.series?.seriesId !== series.seriesId || persisted.match.series?.previousMatchId !== matchId ||
            !isDeepStrictEqual(persisted.privateSealedSolo, nextSealed))
          throw new SealedSessionError("sealed_request_invalid");
        await this.sealedSeries!.bindNext(record, persisted);
        if (replaysVoidedGame) this.sealedSeries!.confirmRetryCreated(sealed!.sessionId, matchId, id);
        else this.sealedSeries!.confirmNextRoundCreated(sealed!.sessionId, matchId, id);
      };
      const reuseSealed = async () => {
        if (!nextSealed || !await this.storage.load(nextSealed.matchId, {includeStateSnapshots:false})) return undefined;
        await finishSealedLink(nextSealed.matchId);
        const linked = await this.mustLoad(matchId);
        if (!linked || linked.match.series?.nextMatchId !== nextSealed.matchId)
          throw new SealedSessionError("sealed_request_invalid");
        record.match.matchVersion = linked.match.matchVersion;
        series.nextMatchId = nextSealed.matchId;
        delete series.postponedUntil;
        delete series.offlineDeadline;
        record.match.matchVersion += 1;
        record.match.updatedAt = this.now();
        await this.persist(record);
        return this.withAdmittedMatchLock(nextSealed.matchId, () => this.resumeExistingNextSeriesGame({
          previousMatchId:matchId, nextMatchId:nextSealed!.matchId,
          seriesId:series.seriesId, requesterPlayer, displayName:session.displayName,
        }));
      };
      const recovered = await reuseSealed();
      if (recovered) return recovered;
      let next: CreateMatchResult;
      try { next = await this.createAdmittedMatch(
        {
          ...(record.match.lobbyOptions
            ? { lobbyOptions: record.match.lobbyOptions }
            : {}),
          hostSide: nextHostSide,
          ...portraitForSide(record, session.side),
          ...(record.match.participantIdentities
            ? { participantIdentities: record.match.participantIdentities }
            : {}),
          displayName: (!trusted ? input.displayName : undefined) ?? session.displayName,
          ...(sealed || nextMode === "human_vs_human"
            ? {}
            : {
                seed: replaysVoidedGame
                  ? `${record.gameState.seed}:ai-failure-replay`
                  : `${record.gameState.seed}:series-game-${nextGameNumber}`,
              }),
          mode: nextMode,
          ...(record.match.corpAiVariant ? { corpAiVariant: record.match.corpAiVariant } : {}),
          ...(record.match.hideAiDeck && { hideAiDeck: true }),
          ...(nextMode === "human_runner_vs_corp_ai"
            ? { corpDifficulty: aiDifficulty }
            : {}),
          ...(nextMode === "human_corp_vs_runner_ai"
            ? { runnerDifficulty: aiDifficulty }
            : {}),
          ...(nextMode === "ai_vs_ai"
            ? {
                runnerDifficulty:
                  (swapsSides
                    ? record.match.aiControllers?.corp?.difficulty
                    : record.match.aiControllers?.runner?.difficulty) ??
                  "normal",
                corpDifficulty:
                  (swapsSides
                    ? record.match.aiControllers?.runner?.difficulty
                    : record.match.aiControllers?.corp?.difficulty) ?? "normal",
              }
            : {}),
          ...(record.match.aiPacingMode
            ? { aiPacingMode: record.match.aiPacingMode }
            : {}),
          ...(record.match.aiTraceMode
            ? { aiTraceMode: record.match.aiTraceMode }
            : {}),
          isPublic: record.match.isPublic,
          ...spectatorSettingOf(record),
          ...(!sealed && record.match.deckSetup.aiDeckPolicy
            ? { aiDeckPolicy: record.match.deckSetup.aiDeckPolicy }
            : {}),
          settings: record.match.settings,
          ...(participantDecks ? {
            participantADecks: participantDecks.player_a,
            participantBDecks: participantDecks.player_b,
          } : nextSealed?.pvp ? {
            sealedPvp: {...nextSealed, pvp:true as const},
            sealedPvpGuest: {displayName:opponent!.displayName, ...portraitForSide(record, opposite(side))},
          } : nextSealed ? {sealedSolo:nextSealed} : {}),
          series: {
            seriesId: series.seriesId,
            gameNumber: nextGameNumber,
            gamesPlanned: series.gamesPlanned,
            runnerPlayer: nextRunnerPlayer,
            corpPlayer: nextCorpPlayer,
            previousResults: series.results,
            previousMatchId: record.match.matchId,
          },
        },
        record.lobbyPinVerifier,
        publicReplayAccess(record.match),
      );
      } catch (error) {
        if (!nextSealed || !(error instanceof SealedSessionError) || error.code !== "sealed_start_already_created") throw error;
        const recovered = await reuseSealed();
        if (recovered) return recovered;
        throw error;
      }
      await finishSealedLink(next.matchId);
      if (nextSealed) {
        const linked = await this.mustLoad(matchId);
        if (!linked || linked.match.series?.nextMatchId !== next.matchId)
          throw new SealedSessionError("sealed_request_invalid");
        record.match.matchVersion = linked.match.matchVersion + 1;
      }
      series.nextMatchId = next.matchId;
      delete series.postponedUntil;
      delete series.offlineDeadline;
      if (next.seriesJoinDeadline) {
        series.waitingUntil = next.seriesJoinDeadline;
        record.match.matchVersion += 1;
      }
      record.match.updatedAt = this.now();
      await this.persist(record);
      return next;
    });
  }

  private async resumeExistingNextSeriesGame(input: {
    previousMatchId: string;
    nextMatchId: string;
    seriesId: string;
    requesterPlayer: SeriesPlayerSlot;
    portraitId?: PortraitId;
    displayName: string;
  }): Promise<CreateMatchResult | { error: SafeErrorPayload } | undefined> {
    const record = await this.mustLoad(input.nextMatchId);
    const series = record?.match.series;
    if (
      !record ||
      !series ||
      series.seriesId !== input.seriesId ||
      series.previousMatchId !== input.previousMatchId ||
      isTerminalStatus(record.match.status)
    ) {
      return undefined;
    }
    const side =
      record.match.mode === "ai_vs_ai"
        ? record.sessions[0]?.side
        : sideForPlayerSlot(record, input.requesterPlayer);
    const session = record.sessions.find(
      (candidate) => candidate.side === side,
    );
    if (!side || this.hostTimedOut(record.match)) return undefined;
    const paused = this.lobbyPauseError(record.match);
    if (paused) return { error: paused };

    const now = this.now();
    const sessionToken = generateToken();
    const reconnectToken = generateToken();
    if (session) {
      this.revokeTokenByHash(record, "session", session.sessionTokenHash, now);
      this.revokeTokenByHash(record, "reconnect", session.reconnectTokenHash, now);
      session.connected = false;
      session.sessionTokenHash = this.hashToken(sessionToken);
      session.reconnectTokenHash = this.hashToken(reconnectToken);
      session.lastSeenAt = now;
    } else {
      // The first player to continue created the game. The other player
      // authenticates with their own previous seat under both match locks.
      const invitation = this.openJoinToken(record);
      if (
        record.match.mode !== "human_vs_human" ||
        record.match.status !== "pending" ||
        !record.gameState ||
        invitation?.allowedSide !== side
      )
        return undefined;
      invitation.usedAt = now;
      record.sessions.push({
        sessionId: randomId("session"),
        matchId: record.match.matchId,
        side,
        displayName: input.displayName,
        sessionTokenHash: this.hashToken(sessionToken),
        reconnectTokenHash: this.hashToken(reconnectToken),
        connected: false,
        createdAt: now,
        lastSeenAt: now,
      });
      if (input.portraitId)
        record.match.participantPortraits = {
          ...record.match.participantPortraits,
          player_b: input.portraitId,
        };
      this.activateJoinedGame(record);
    }
    // A timely request counts even if the socket opens after the old cutoff.
    if (record.match.seriesInactivityDeadline) {
      delete record.match.seriesInactivityDeadline;
      record.match.seriesJoinDeadline = new Date(Date.parse(now) + SERIES_JOIN_MS).toISOString();
    }
    record.tokens.push(
      this.tokenRecord(
        record.match.matchId,
        side,
        "session",
        sessionToken,
        now,
      ),
      this.tokenRecord(
        record.match.matchId,
        side,
        "reconnect",
        reconnectToken,
        now,
      ),
    );

    const joinSide = opposite(side);
    let joinToken: string | undefined;
    if (
      record.match.mode === "human_vs_human" &&
      !record.sessions.some((candidate) => candidate.side === joinSide)
    ) {
      joinToken = this.replaceOpenJoinToken(record, joinSide, now);
    }

    this.syncPlayerClock(record, now);
    record.match.matchVersion += 1;
    record.match.updatedAt = now;
    await this.persist(record);
    const payload = this.shouldUseLobbyPayload(record)
      ? this.lobbyPayloadFor(record, side)
      : this.payloadFor(record, side);
    return {
      matchId: record.match.matchId,
      matchStatus: record.match.status,
      isPublic: record.match.isPublic,
      hostSide: side,
      hostSessionToken: sessionToken,
      hostReconnectToken: reconnectToken,
      ...(joinToken &&
      (!record.match.lobbyOptions ||
        record.match.lobbyOptions.access === "private")
        ? {
            joinUrl: this.joinUrl(record.match.matchId, joinToken),
          }
        : {}),
      webSocketUrl: this.webSocketUrl(),
      mode: record.match.mode,
      baseline: record.match.baseline,
      ...matchResponseIdentity(payload),
      ...(isSidePayload(payload) ? { playerView: payload.playerView } : {}),
      matchVersion: record.match.matchVersion,
      ...(!isSidePayload(payload) && payload.startLobby
        ? { lobby: payload.startLobby }
        : {}),
      ...(payload.playerClock ? { playerClock: payload.playerClock } : {}),
      ...(isSidePayload(payload) && payload.aiTurnPresentation
        ? { aiTurnPresentation: payload.aiTurnPresentation }
        : {}),
      ...(isSidePayload(payload) && payload.winner
        ? { winner: payload.winner }
        : {}),
      ...(isSidePayload(payload) && payload.finalStateHash
        ? { finalStateHash: payload.finalStateHash }
        : {}),
      ...(isSidePayload(payload) && payload.resultSummary
        ? { resultSummary: payload.resultSummary }
        : {}),
    };
  }

  async getJoinInfo(
    matchId: string,
    token?: string,
  ): Promise<
    | {
        matchId: string;
        hostReplaySharing?: ReplaySharing;
        lobbyOptions?: LobbyOptions;
        status: MatchStatus;
        availableSide?: Side;
        cardPool?: MatchCardPool;
        rulesFormatId?: RulesFormatId;
        rulesFormatRevision?: string;
        preselectedDecks?: boolean;
      }
    | SafeErrorPayload
  > {
    const record = await this.mustLoad(matchId);
    if (!record)
      return safeError(
        "not_found",
        "Dieses private Match ist nicht verfügbar.",
      );
    const tokenRecord = this.resolveJoinTokenForJoinInput(record, token);
    if (!tokenRecord) {
      if (!token?.trim() && record.match.isPublic)
        return { matchId, status: record.match.status };
      return safeError(
        "invalid_token",
        "Der Join-Link ist nicht gültig oder abgelaufen.",
      );
    }
    const paused = this.lobbyPauseError(record.match);
    if (paused) return paused;
    const cardPool = record.match.settings.cardPool;
    if (cardPool === undefined)
      return {
        ...safeError(
          "server_operation_failed",
          "Die Match-Freigabe ist nicht verfügbar.",
        ),
        diagnosticCode: "join_info_card_pool_missing",
      };
    if (!isApiMatchCardPool(cardPool))
      return {
        ...safeError(
          "server_operation_failed",
          "Die Match-Freigabe ist nicht verfügbar.",
        ),
        diagnosticCode: "join_info_card_pool_invalid",
      };
    if (!isRulesFormatId(record.match.settings.rulesFormatId))
      return {
        ...safeError(
          "server_operation_failed",
          "Die Match-Freigabe ist nicht verfügbar.",
        ),
        diagnosticCode: "join_info_rules_format_invalid",
      };
    return {
      matchId,
      status: record.match.status,
      hostReplaySharing: record.match.hostReplaySharing ?? "private",
      ...(record.match.randomSide === "pending"
        ? {}
        : { availableSide: tokenRecord.allowedSide }),
      ...(record.match.lobbyOptions
        ? { lobbyOptions: record.match.lobbyOptions }
        : {}),
      rulesFormatId: record.match.settings.rulesFormatId!,
      rulesFormatRevision: RULES_FORMAT_REVISION,
      preselectedDecks: Boolean(
        record.startLobby?.preselectedDecks || record.gameState,
      ),
      cardPool,
    };
  }

  async verifyLobbyPin(matchId: string, pin: string | undefined) {
    return this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (
        !record ||
        record.match.lobbyOptions?.access !== "pin" ||
        !this.resolveJoinTokenForJoinInput(record, undefined)
      )
        return { error: safeError("not_found", "Die Lobby ist nicht verfügbar.") };
      const error = await this.validateLobbyAccess(record, pin);
      return error ? { error } : { matchId, verified: true };
    });
  }

  private async validateLobbyAccess(
    record: StoredMatch,
    pin: string | undefined,
  ): Promise<SafeErrorPayload | undefined> {
    const paused = this.lobbyPauseError(record.match);
    if (paused) return paused;
    if (record.match.lobbyOptions?.access !== "pin") return;
    const verifier = record.lobbyPinVerifier;
    if (!verifier)
      return {
        ...safeError("server_operation_failed", "Die PIN kann nicht geprüft werden."),
        diagnosticCode: "lobby_pin_verifier_missing",
      };
    const result = checkLobbyPin(
      verifier, pin, this.tokenSalt, Date.parse(this.now()),
    );
    if (result === "rate_limited")
      return safeError(result, "Zu viele Versuche. Bitte warte kurz.");
    if (result === "invalid_lobby_pin") {
      await this.persist(record);
      return safeError(result, "Die Spiel-PIN stimmt nicht.");
    }
  }

  async joinMatch(
    matchId: string,
    input: {
      token?: string;
      replaySharing?: ReplaySharing;
      lobbyPin?: string;
      displayName?: string;
      identityKind?: Exclude<ApiPlayerIdentityKind, "ai">;
      portraitId?: PortraitId;
    } & ParticipantDeckPairInput,
    bindAccount?: () => Promise<void>,
  ): Promise<JoinMatchResult | { error: SafeErrorPayload }> {
    if (containsSeed(input)) return { error: new MatchSeedError() };
    return this.withMatchLock(matchId, () =>
      this.joinAdmittedMatch(matchId, input, bindAccount),
    );
  }

  private async joinAdmittedMatch(
    matchId: string,
    input: Parameters<MultiplayerService["joinMatch"]>[1],
    bindAccount?: () => Promise<void>,
  ): Promise<JoinMatchResult | { error: SafeErrorPayload }> {
    const record = await this.mustLoad(matchId);
    if (!record)
      return {
        error: safeError(
          "not_found",
          "Dieses private Match ist nicht verfügbar.",
        ),
      };
    if (isTerminalStatus(record.match.status))
      return {
        error: safeError(
          "match_terminal",
          "Dieses private Match ist bereits abgeschlossen.",
        ),
      };
    const tokenRecord = this.resolveJoinTokenForJoinInput(record, input.token);
    if (!tokenRecord)
      return {
        error: safeError(
          "invalid_token",
          "Der Join-Link ist nicht gültig oder abgelaufen.",
        ),
      };
    const accessError = await this.validateLobbyAccess(record, input.lobbyPin);
    if (accessError) return { error: accessError };
    if (
      record.sessions.some(
        (session) => session.side === tokenRecord.allowedSide,
      )
    ) {
      return {
        error: safeError(
          "side_taken",
          "Dieses private Match ist für diesen Link nicht mehr verfügbar.",
        ),
      };
    }

    const now = this.now();
    const sessionToken = generateToken();
    const reconnectToken = generateToken();
    record.sessions.push({
      sessionId: randomId("session"),
      matchId,
      side: tokenRecord.allowedSide,
      displayName: input.displayName?.trim() || "Teilnehmer B",
      sessionTokenHash: this.hashToken(sessionToken),
      reconnectTokenHash: this.hashToken(reconnectToken),
      connected: false,
      createdAt: now,
      lastSeenAt: now,
    });
    record.match.replaySharing = record.match.isPublic
      ? sharedReplayAccess(record.match.hostReplaySharing, input.replaySharing)
      : "private";
    record.match.participantIdentities = {
      ...(record.match.participantIdentities ?? {}),
      [record.match.series
        ? seriesPlayerForSide(record.match.series, tokenRecord.allowedSide)
        : "player_b"]: input.identityKind ?? "guest",
    };
    if (input.portraitId)
      record.match.participantPortraits = {
        ...record.match.participantPortraits,
        player_b: input.portraitId,
      };
    record.tokens = record.tokens.map((candidate) =>
      candidate.tokenId === tokenRecord.tokenId
        ? { ...candidate, usedAt: now }
        : candidate,
    );
    record.tokens.push(
      this.tokenRecord(
        matchId,
        tokenRecord.allowedSide,
        "session",
        sessionToken,
        now,
      ),
    );
    record.tokens.push(
      this.tokenRecord(
        matchId,
        tokenRecord.allowedSide,
        "reconnect",
        reconnectToken,
        now,
      ),
    );
    if (
      record.match.status === "pending" &&
      record.startLobby?.preselectedDecks
    ) {
      record.match.status = "ready_check";
    } else if (
      (record.match.status === "pending" && !record.gameState) ||
      record.match.status === "waiting_for_joiner_decks"
    ) {
      const joinerDecks: ParticipantDeckPairInput = {
        ...(input.runnerDeckSnapshotId
          ? { runnerDeckSnapshotId: input.runnerDeckSnapshotId }
          : {}),
        ...(input.corpDeckSnapshotId
          ? { corpDeckSnapshotId: input.corpDeckSnapshotId }
          : {}),
        ...(input.runnerDeckSnapshot
          ? { runnerDeckSnapshot: input.runnerDeckSnapshot }
          : {}),
        ...(input.corpDeckSnapshot
          ? { corpDeckSnapshot: input.corpDeckSnapshot }
          : {}),
      };
      if (
        !joinerDecks.runnerDeckSnapshot &&
        !joinerDecks.runnerDeckSnapshotId
      ) {
        return {
          error: safeError(
            "join_runner_deck_missing",
            "Bitte wähle ein Runner-Deck für den Beitritt.",
          ),
        };
      }
      if (!joinerDecks.corpDeckSnapshot && !joinerDecks.corpDeckSnapshotId) {
        return {
          error: safeError(
            "join_corp_deck_missing",
            "Bitte wähle ein Korp-Deck für den Beitritt.",
          ),
        };
      }
      try {
        this.activatePendingDeckHandshake(record, joinerDecks);
      } catch (error) {
        return {
          error: safeError("join_deck_invalid", deckErrorMessage(error)),
        };
      }
    } else {
      this.activateJoinedGame(record);
    }
    record.match.matchVersion += 1;
    record.match.updatedAt = now;
    if (record.match.status === "active")
      await this.maybeRunAiAfterTransition(record);
    // A conflicting account must not occupy the seat, even temporarily.
    await bindAccount?.();
    await this.persist(record);

    const currentStatus = record.match.status as MatchStatus;
    if (
      currentStatus === "ready_check" ||
      currentStatus === "countdown" ||
      currentStatus === "pending" ||
      !record.gameState
    ) {
      const lobbyPayload = this.lobbyPayloadFor(
        record,
        tokenRecord.allowedSide,
      );
      return {
        matchId,
        mode: record.match.mode,
        isPublic: record.match.isPublic,
        sessionToken,
        reconnectToken,
        side: tokenRecord.allowedSide,
        webSocketUrl: this.webSocketUrl(),
        opponentStatus: lobbyPayload.opponentStatus,
        matchVersion: record.match.matchVersion,
        matchStatus: record.match.status,
        ...(lobbyPayload.playerClock
          ? { playerClock: lobbyPayload.playerClock }
          : {}),
        ...(lobbyPayload.seriesWaitPaused && { seriesWaitPaused: true as const }),
        ...(lobbyPayload.startLobby ? { lobby: lobbyPayload.startLobby } : {}),
      };
    }

    const payload = this.payloadFor(record, tokenRecord.allowedSide);
    return {
      matchId,
      mode: record.match.mode,
      isPublic: record.match.isPublic,
      sessionToken,
      reconnectToken,
      side: tokenRecord.allowedSide,
      webSocketUrl: this.webSocketUrl(),
      ...matchResponseIdentity(payload),
      playerView: payload.playerView,
      matchVersion: record.match.matchVersion,
      ...(payload.playerClock ? { playerClock: payload.playerClock } : {}),
      ...(payload.aiTurnPresentation
        ? { aiTurnPresentation: payload.aiTurnPresentation }
        : {}),
      ...(payload.winner ? { winner: payload.winner } : {}),
      ...(payload.finalStateHash
        ? { finalStateHash: payload.finalStateHash }
        : {}),
      ...(payload.resultSummary
        ? { resultSummary: payload.resultSummary }
        : {}),
    };
  }

  async reconnectMatch(
    matchId: string,
    input: {
      side: Side;
      sessionToken: string;
      reconnectToken: string;
    },
  ): Promise<ReconnectResult | { error: SafeErrorPayload }> {
    if (containsSeed(input)) return { error: new MatchSeedError() };
    return this.updateAdmission.run(() =>
      this.withMatchLock(matchId, () =>
        this.reconnectAdmittedMatch(matchId, input),
      ),
    );
  }

  private async reconnectAdmittedMatch(
    matchId: string,
    input: Parameters<MultiplayerService["reconnectMatch"]>[1],
  ): Promise<ReconnectResult | { error: SafeErrorPayload }> {
    const record = await this.loadConnection(matchId);
    if (!record)
      return {
        error: safeError(
          "not_found",
          "Dieses private Match ist nicht verfügbar.",
        ),
      };
    if (this.hostTimedOut(record.match))
      return { error: safeError("match_terminal", "Die Lobby ist abgelaufen.") };
    const sessionToken = this.findToken(record, input.sessionToken, "session");
    const reconnectToken = this.findToken(
      record,
      input.reconnectToken,
      "reconnect",
    );
    if (!sessionToken || !reconnectToken)
      return {
        error: safeError("invalid_token", "Reconnect ist nicht möglich."),
      };
    const session = record.sessions.find(
      (candidate) =>
        (candidate.side === input.side ||
          record.match.randomSide === "swapped") &&
        candidate.side === sessionToken.allowedSide &&
        candidate.side === reconnectToken.allowedSide &&
        candidate.sessionTokenHash === sessionToken.tokenHash &&
        candidate.reconnectTokenHash === reconnectToken.tokenHash,
    );
    if (!session)
      return {
        error: safeError("invalid_token", "Reconnect ist nicht möglich."),
      };
    if (await this.expireHumanAiBeforeOperation(record))
      return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };

    const now = this.now();
    session.lastSeenAt = now;
    const timeExpired = this.syncPlayerClock(record, now);
    record.match.updatedAt = now;
    const seriesPauseChanged = this.updateSeriesPause(record);
    await this.persistConnection(record, {
      sessionId: session.sessionId,
      kind: timeExpired ? "time_expired" : seriesPauseChanged ? "series_pause" : "heartbeat",
    });

    const payload = this.shouldUseLobbyPayload(record)
      ? this.lobbyPayloadFor(record, session.side)
      : this.payloadFor(record, session.side);
    return {
      matchId,
      mode: record.match.mode,
      isPublic: record.match.isPublic,
      sessionToken: input.sessionToken,
      reconnectToken: input.reconnectToken,
      side: session.side,
      ...(session.side !== input.side ? { previousLobbySide: input.side } : {}),
      webSocketUrl: this.webSocketUrl(),
      ...matchResponseIdentity(payload),
      ...(isSidePayload(payload) ? { playerView: payload.playerView } : {}),
      matchVersion: record.match.matchVersion,
      ...(!isSidePayload(payload) ? { eventTail: payload.eventTail } : {}),
      matchStatus: payload.matchStatus,
      ...(!isSidePayload(payload) && payload.startLobby
        ? { lobby: payload.startLobby }
        : {}),
      ...(payload.playerClock ? { playerClock: payload.playerClock } : {}),
      ...(isSidePayload(payload) && payload.pendingUndo
        ? { pendingUndo: payload.pendingUndo }
        : {}),
      ...(isSidePayload(payload) && payload.aiTurnPresentation
        ? { aiTurnPresentation: payload.aiTurnPresentation }
        : {}),
      ...(isSidePayload(payload) && payload.winner
        ? { winner: payload.winner }
        : {}),
      ...(isSidePayload(payload) && payload.finalStateHash
        ? { finalStateHash: payload.finalStateHash }
        : {}),
      ...(isSidePayload(payload) && payload.resultSummary
        ? { resultSummary: payload.resultSummary }
        : {}),
    };
  }

  async recoverMatch(
    matchId: string,
    input: { side: Side; reconnectToken: string; displayName?: string },
  ): Promise<ReconnectResult | { error: SafeErrorPayload }> {
    if (containsSeed(input)) return { error: new MatchSeedError() };
    return this.withMatchLock(matchId, () =>
      this.recoverAdmittedMatch(matchId, input),
    );
  }

  private async recoverAdmittedMatch(
    matchId: string,
    input: Parameters<MultiplayerService["recoverMatch"]>[1],
  ): Promise<ReconnectResult | { error: SafeErrorPayload }> {
    const record = await this.mustLoad(matchId);
    if (!record)
      return {
        error: safeError(
          "not_found",
          "Dieses private Match ist nicht verfügbar.",
        ),
      };
    if (this.hostTimedOut(record.match))
      return { error: safeError("match_terminal", "Die Lobby ist abgelaufen.") };
    const recoveryToken = this.findToken(
      record,
      input.reconnectToken,
      "recovery",
    );
    if (
      !recoveryToken ||
      (recoveryToken.allowedSide !== input.side &&
        record.match.randomSide !== "swapped")
    )
      return {
        error: safeError("invalid_token", "Reconnect ist nicht möglich."),
      };
    const session = record.sessions.find(
      (candidate) =>
        candidate.side === recoveryToken.allowedSide &&
        candidate.reconnectTokenHash === recoveryToken.tokenHash,
    );
    if (!session)
      return {
        error: safeError("invalid_token", "Reconnect ist nicht möglich."),
      };
    if (await this.expireHumanAiBeforeOperation(record))
      return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };

    const now = this.now();
    const sessionToken = generateToken();
    const reconnectToken = generateToken();
    this.disconnectReplacedHumanAi(record, session.side, now);
    this.revokeTokenByHash(record, "recovery", recoveryToken.tokenHash, now);
    this.revokeTokenByHash(record, "session", session.sessionTokenHash, now);
    this.revokeTokenByHash(
      record,
      "reconnect",
      session.reconnectTokenHash,
      now,
    );
    record.sessions = record.sessions.map((candidate) =>
      candidate.sessionId === session.sessionId
        ? {
            ...candidate,
            displayName:
              identityKindForSide(record, candidate.side) === "account"
                ? candidate.displayName
                : input.displayName?.trim() || candidate.displayName,
            connected: false,
            sessionTokenHash: this.hashToken(sessionToken),
            reconnectTokenHash: this.hashToken(reconnectToken),
            lastSeenAt: now,
          }
        : candidate,
    );
    record.tokens.push(
      this.tokenRecord(matchId, session.side, "session", sessionToken, now),
    );
    record.tokens.push(
      this.tokenRecord(matchId, session.side, "reconnect", reconnectToken, now),
    );
    this.syncPlayerClock(record, now);
    record.match.matchVersion += 1;
    record.match.updatedAt = now;
    await this.persist(record);

    return this.reconnectResult(
      record,
      session,
      sessionToken,
      reconnectToken,
      input.side,
    );
  }

  private reconnectResult(
    record: StoredMatch,
    session: SessionRecord,
    sessionToken: string,
    reconnectToken: string,
    previousSide = session.side,
  ): ReconnectResult {
    const payload = this.shouldUseLobbyPayload(record)
      ? this.lobbyPayloadFor(record, session.side)
      : this.payloadFor(record, session.side);
    return {
      matchId: record.match.matchId,
      mode: record.match.mode,
      isPublic: record.match.isPublic,
      sessionToken,
      reconnectToken,
      side: session.side,
      ...(session.side !== previousSide
        ? { previousLobbySide: previousSide }
        : {}),
      webSocketUrl: this.webSocketUrl(),
      ...matchResponseIdentity(payload),
      ...(isSidePayload(payload) ? { playerView: payload.playerView } : {}),
      matchVersion: record.match.matchVersion,
      ...(!isSidePayload(payload) ? { eventTail: payload.eventTail } : {}),
      matchStatus: payload.matchStatus,
      ...(!isSidePayload(payload) && payload.startLobby
        ? { lobby: payload.startLobby }
        : {}),
      ...(isSidePayload(payload) && payload.pendingUndo
        ? { pendingUndo: payload.pendingUndo }
        : {}),
      ...(payload.playerClock ? { playerClock: payload.playerClock } : {}),
      ...(isSidePayload(payload) && payload.aiTurnPresentation
        ? { aiTurnPresentation: payload.aiTurnPresentation }
        : {}),
      ...(isSidePayload(payload) && payload.winner
        ? { winner: payload.winner }
        : {}),
      ...(isSidePayload(payload) && payload.finalStateHash
        ? { finalStateHash: payload.finalStateHash }
        : {}),
      ...(isSidePayload(payload) && payload.resultSummary
        ? { resultSummary: payload.resultSummary }
        : {}),
    };
  }

  async rejoinBoundAccountMatch(
    matchId: string,
    resolveSlot: () => Promise<ApiSeriesPlayerSlot | undefined>,
  ): Promise<ReconnectResult | { error: SafeErrorPayload }> {
    return this.withMatchLock(matchId, async () => {
      // The joiner can leave and be replaced between listing and opening.
      const slot = await resolveSlot();
      if (!slot)
        return {
          error: safeError("not_found", "Dieses Match ist nicht verfügbar."),
        };
      return this.rejoinAdmittedAccountMatch(matchId, slot);
    });
  }

  private async rejoinAdmittedAccountMatch(
    matchId: string,
    participantSlot: ApiSeriesPlayerSlot,
  ): Promise<ReconnectResult | { error: SafeErrorPayload }> {
    const record = await this.mustLoad(matchId);
    if (
      !record ||
      !isAccountMatchStatus(record.match.status) ||
      this.hostTimedOut(record.match) ||
      record.match.participantIdentities?.[participantSlot] !== "account"
    )
      return {
        error: safeError("not_found", "Dieses Match ist nicht verfügbar."),
      };
    const session = accountMatchSession(record, participantSlot);
    if (!session)
      return {
        error: safeError("not_found", "Dieses Match ist nicht verfügbar."),
      };
    if (await this.expireHumanAiBeforeOperation(record))
      return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
    if (record.match.matchInterruption && (record.match.mode === "human_vs_human" ||
      (record.match.matchInterruption.reason === "inactivity" || record.match.matchInterruption.reason === "agreed_pause")) && matchInterruptionHidden(record.match.matchInterruption, this.now()))
      return { error: safeError("match_not_active", "Gespeicherte Partie muss gemeinsam fortgesetzt werden.") };
    const side = session.side;

    const now = this.now();
    this.disconnectReplacedHumanAi(record, side, now);
    const sessionToken = generateToken();
    const reconnectToken = generateToken();
    this.revokeTokenByHash(record, "session", session.sessionTokenHash, now);
    this.revokeTokenByHash(
      record,
      "reconnect",
      session.reconnectTokenHash,
      now,
    );
    record.sessions = record.sessions.map((candidate) =>
      candidate.sessionId === session.sessionId
        ? {
            ...candidate,
            connected: false,
            sessionTokenHash: this.hashToken(sessionToken),
            reconnectTokenHash: this.hashToken(reconnectToken),
            lastSeenAt: now,
          }
        : candidate,
    );
    record.tokens.push(
      this.tokenRecord(matchId, side, "session", sessionToken, now),
    );
    record.tokens.push(
      this.tokenRecord(matchId, side, "reconnect", reconnectToken, now),
    );
    this.syncPlayerClock(record, now);
    record.match.matchVersion += 1;
    record.match.updatedAt = now;
    await this.persist(record);

    return this.reconnectResult(record, session, sessionToken, reconnectToken);
  }

  /** Current authenticated match sockets may receive their final result once
   * after the timer revokes play credentials. This is not a reconnect or a
   * transport authority for arbitrary revoked tokens; caller must own the
   * current socket binding and recheck account authentication. */
  async expiredMatchNotice(matchId:string,side:Side,sessionToken:string):Promise<ServicePayload|undefined> {
    return this.withMatchLock(matchId,async()=>{
      const record=await this.mustLoad(matchId);
      if(!record || (record.lifecycleResult?.reason!=="match_offline_timeout"&&record.lifecycleResult?.reason!=="time_expired") || !this.authenticateForRecreate(record,side,sessionToken))return;
      return this.safePayloadFor(record,side);
    });
  }

  async bootstrap(
    matchId: string,
    side: Side,
    sessionToken: string,
  ): Promise<SidePayload | { error: SafeErrorPayload }>;
  async bootstrap(
    matchId: string,
    side: Side,
    sessionToken: string,
    options: { allowLobby: true },
  ): Promise<ServicePayload | { error: SafeErrorPayload }>;
  async bootstrap(
    matchId: string,
    side: Side,
    sessionToken: string,
    options?: { allowLobby?: boolean },
  ): Promise<ServicePayload | { error: SafeErrorPayload }> {
    return this.withMatchLock(matchId, async () => {
      const record = await this.loadConnection(matchId);
      if (!record)
        return {
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, side, sessionToken);
      if (!session)
        return {
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (await this.expireHumanAiBeforeOperation(record))
        return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      const now = this.now();
      session.lastSeenAt = now;
      const timeExpired = this.syncPlayerClock(record, now);
      const seriesPauseChanged = this.updateSeriesPause(record);
      if (timeExpired || seriesPauseChanged || this.storage instanceof InMemoryMatchStorage) {
        await this.persistConnection(record, {
          sessionId: session.sessionId,
          kind: timeExpired ? "time_expired" : seriesPauseChanged ? "series_pause" : "heartbeat",
        });
      }
      if (this.shouldUseLobbyPayload(record)) {
        const lobby = this.lobbyPayloadFor(record, side);
        return options?.allowLobby
          ? lobby
          : ({
              error: safeError(
                "match_pending",
                "Das Match ist noch nicht aktiv.",
              ),
            } as { error: SafeErrorPayload });
      }
      return this.payloadFor(record, side);
    });
  }

  private activateJoinedGame(record: StoredMatch) {
    // When the first player has left, the second may take over the wait.
    // The game must not start against an empty seat.
    if (isWaitingSeriesGame(record.match) && !record.match.seriesJoinDeadline)
      return;
    record.match.status = "active";
    delete record.match.seriesJoinDeadline;
    const previousId = record.match.series?.previousMatchId;
    if (previousId) this.liveSeriesSeats.delete(previousId);
  }

  private trackSeriesSeat(
    record: StoredMatch,
    session: SessionRecord,
    connected: boolean,
  ) {
    const { matchId, mode, series } = record.match;
    if (mode !== "human_vs_human" || !series) return;
    if (
      series.status === "finished" ||
      series.status === "abandoned"
    ) {
      this.liveSeriesSeats.delete(matchId);
      return;
    }
    const seats = this.liveSeriesSeats.get(matchId) ?? new Set<string>();
    if (connected) seats.add(session.sessionId);
    else seats.delete(session.sessionId);
    if (seats.size) this.liveSeriesSeats.set(matchId, seats);
    else this.liveSeriesSeats.delete(matchId);
  }

  /** Recover an already durably linked successor; never create a new game or credentials. */
  async reconcileSealedSuccessor(previousMatchId: string): Promise<boolean> {
    return this.withMatchLock(previousMatchId, async () => {
      const record = await this.mustLoad(previousMatchId);
      return record ? this.reconcileSealedSuccessorRecord(record) : false;
    });
  }

  private async reconcileSealedSuccessorRecord(record: StoredMatch): Promise<boolean> {
    const sealed = record.privateSealedSolo;
    const series = record.match.series;
    const previousMatchId = record.match.matchId;
    if (!sealed || !series?.nextMatchId || !this.sealedSeries) return false;
    const persisted = await this.mustLoad(series.nextMatchId);
    if (!persisted || persisted.match.series?.seriesId !== series.seriesId ||
        persisted.match.series.previousMatchId !== previousMatchId)
      throw new SealedSessionError("sealed_request_invalid");
    const retry = isVoidedAfterAiFailure(record);
    const expectedSide = series.mode === "two_game_side_swap" && !retry
      ? opposite(sealed.initialSide) : sealed.initialSide;
    const expected = retry ? {
      ...sealed,
      matchId: "match_" + createHash("sha256").update("sealed-retry:" + sealed.sessionId + ":" + previousMatchId).digest("hex").slice(0,32),
    } : this.sealedSeries.recoverNextRound(sealed.sessionId, previousMatchId, expectedSide);
    if (!isDeepStrictEqual(persisted.privateSealedSolo, expected))
      throw new SealedSessionError("sealed_request_invalid");
    await this.sealedSeries.bindNext(record, persisted);
    if (retry) this.sealedSeries.confirmRetryCreated(sealed.sessionId, previousMatchId, series.nextMatchId);
    else this.sealedSeries.confirmNextRoundCreated(sealed.sessionId, previousMatchId, series.nextMatchId);
    if (series.postponedUntil || series.offlineDeadline) {
      delete series.postponedUntil;
      delete series.offlineDeadline;
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.persist(record);
    }
    return true;
  }

  /** A verified account build-editor socket is presence, not a game seat or consent. */
  async setSealedPreparationPresence(previousMatchId: string, participantSlot: SeriesPlayerSlot, connected: boolean): Promise<void> {
    await this.withMatchLock(previousMatchId, async () => {
      const record = await this.mustLoad(previousMatchId);
      if (!record?.privateSealedSolo || record.match.series?.status !== "between_games" || record.match.series.nextMatchId) return;
      if (this.updateSeriesPause(record)) await this.persist(record);
      if (record.match.series.status !== "between_games") return;
      const seats = this.liveSeriesSeats.get(previousMatchId) ?? new Set<string>();
      const marker = "prep:" + participantSlot;
      if (connected) seats.add(marker); else seats.delete(marker);
      if (seats.size) this.liveSeriesSeats.set(previousMatchId, seats);
      else this.liveSeriesSeats.delete(previousMatchId);
      if (this.updateSeriesPause(record)) await this.persist(record);
    });
  }

  /** Open the persistent build round only from the actual native completed game. */
  async syncSealedRound(sessionId: string, previousMatchId: string): Promise<boolean> {
    return this.withMatchLock(previousMatchId, async () => {
      const record = await this.mustLoad(previousMatchId);
      const series = record?.match.series;
      if (!record || record.privateSealedSolo?.sessionId !== sessionId || !series || !this.sealedSeries)
        return false;
      if (this.updateSeriesPause(record)) await this.persist(record);
      if (series.status !== "between_games" || series.nextMatchId || !isSeriesGameCompleteForNext(record))
        return false;
      if (isVoidedAfterAiFailure(record)) return true;
      const previousSide = record.privateSealedSolo.initialSide;
      this.sealedSeries.openNextRound(sessionId, previousMatchId,
        series.mode === "two_game_side_swap" ? opposite(previousSide) : previousSide);
      return true;
    });
  }

  /** Mutual cancellation of an intermission preserves each completed game result. */
  async cancelSealedRound(sessionId: string, previousMatchId: string): Promise<boolean> {
    return this.withMatchLock(previousMatchId, async () => {
      const record = await this.mustLoad(previousMatchId);
      const series = record?.match.series;
      if (!record || record.privateSealedSolo?.sessionId !== sessionId || !series || series.nextMatchId)
        return false;
      if (series.status === "abandoned") return true;
      if (series.status !== "between_games" || !isSeriesGameCompleteForNext(record)) return false;
      series.status = "abandoned";
      delete series.offlineDeadline;
      delete series.postponedUntil;
      delete series.inactivityUntil;
      delete series.waitingUntil;
      this.liveSeriesSeats.delete(previousMatchId);
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.persist(record);
      return true;
    });
  }

  /** Only accepted agreement reaches this trusted boundary. Never renew a promise. */
  async setSealedPostponed(sessionId: string, previousMatchId: string, postponed: boolean): Promise<boolean> {
    if (!postponed) return false; // cleared only by a real, durably linked successor
    return this.withMatchLock(previousMatchId, () => this.withStorageQuota(async () => {
      const record = await this.mustLoad(previousMatchId);
      const series = record?.match.series;
      if (!record || record.privateSealedSolo?.sessionId !== sessionId || !series || !this.sealedSeries)
        return false;
      if (this.updateSeriesPause(record)) await this.persist(record);
      if (series.status !== "between_games" || series.nextMatchId || !isSeriesGameCompleteForNext(record))
        return false;
      if (!series.postponedUntil) {
        const now = this.now();
        const deadline = dateAfter(now, this.consciousStorage.durationMs());
        if (!await this.consciousStorage.reserve(record, deadline)) return false;
        series.postponedUntil = deadline;
        delete series.offlineDeadline;
        record.match.matchVersion += 1;
        record.match.updatedAt = now;
        try { await this.persist(record); }
        catch (error) {
          const persisted = await this.storage.load(previousMatchId, {includeStateSnapshots:false});
          if (persisted && persisted.match.series?.postponedUntil !== deadline)
            await this.consciousStorage.rollback(persisted);
          throw error;
        }
      }
      this.sealedSeries.confirmRoundPostponed(sessionId, previousMatchId);
      return true;
    }));
  }

  private updateSeriesPause(record: StoredMatch): boolean {
    const { match } = record;
    const series = match.series;
    if (series?.status !== "between_games" || series.nextMatchId) return false;
    const now = this.now();
    if (series.postponedUntil) {
      // A conscious promise survives stale technical timers and restarts.
      // At the exact absolute deadline the series ends, not any completed game.
      if (Date.parse(series.postponedUntil) <= Date.parse(now)) {
        series.status = "abandoned";
        delete series.postponedUntil;
        delete series.offlineDeadline;
        this.liveSeriesSeats.delete(match.matchId);
      } else if (series.offlineDeadline) delete series.offlineDeadline;
      else return false;
      match.matchVersion += 1;
      match.updatedAt = now;
      return true;
    }
    if (match.mode !== "human_vs_human") return false;
    const deadline = series.offlineDeadline;
    if (deadline && Date.parse(deadline) <= Date.parse(now)) {
      // Even if the timer is queued, a late reconnect cannot reopen the series.
      series.status = "abandoned";
      this.liveSeriesSeats.delete(match.matchId);
      delete series.offlineDeadline;
    } else if (this.liveSeriesSeats.has(match.matchId)) {
      if (!deadline) return false;
      delete series.offlineDeadline;
    } else {
      if (deadline) return false;
      series.offlineDeadline = new Date(
        Date.parse(now) + SERIES_OFFLINE_MS,
      ).toISOString();
    }
    match.matchVersion += 1;
    match.updatedAt = now;
    return true;
  }

  async listSeriesIntermissions() {
    if (this.storage.listSeriesIntermissions)
      return this.storage.listSeriesIntermissions();
    const records = await this.storage.list?.();
    return (
      records?.flatMap(({ match }) =>
        match.mode === "human_vs_human" &&
        match.series?.status === "between_games" &&
        !match.series.postponedUntil &&
        !match.series.nextMatchId
          ? [
              {
                matchId: match.matchId,
                deadline: match.series.offlineDeadline ?? null,
              },
            ]
          : [],
      ) ?? []
    );
  }

  async checkSeriesPause(matchId: string) {
    return this.updateAdmission.runWhenOpen(() =>
      this.withAdmittedMatchLock(matchId, async () => {
        const record = await this.mustLoad(matchId);
        if (!record) return;
        if (this.updateSeriesPause(record)) await this.persist(record);
        return record.match.series?.offlineDeadline;
      }),
    );
  }

  async listLobbyDeadlines() {
    if (this.storage.listLobbyDeadlines)
      return this.storage.listLobbyDeadlines();
    const records = await this.storage.list?.();
    return (
      records?.flatMap(({ match }) =>
        isWaitingSeriesGame(match)
          ? [
              {
                matchId: match.matchId,
                deadline: match.series?.offlineDeadline ?? match.seriesInactivityDeadline ??
                  match.seriesJoinDeadline ?? null,
                seriesWait: 1,
              },
            ]
          : match.hostReturnDeadline
            ? [
                {
                  matchId: match.matchId,
                  deadline: match.hostReturnDeadline,
                  seriesWait: 0,
                },
              ]
            : [],
      ) ?? []
    );
  }

  lobbyDeadlineDelay(deadline: string): number {
    return Math.max(0, Date.parse(deadline) - Date.parse(this.now()));
  }

  private hostTimedOut(match: MatchRecord): boolean {
    return (
      !!match.hostReturnDeadline &&
      this.lobbyDeadlineDelay(match.hostReturnDeadline) === 0
    );
  }

  private lobbyPauseError(match: MatchRecord) {
    if (
      (match.seriesJoinDeadline && this.lobbyDeadlineDelay(match.seriesJoinDeadline) === 0) ||
      (match.seriesInactivityDeadline && this.lobbyDeadlineDelay(match.seriesInactivityDeadline) === 0) ||
      (isWaitingSeriesGame(match) && match.series?.offlineDeadline &&
        this.lobbyDeadlineDelay(match.series.offlineDeadline) === 0)
    )
      return safeError(
        "series_finished",
        "Die Frist für das Folgespiel ist abgelaufen.",
      );
    if (!match.hostReturnDeadline) return;
    return this.hostTimedOut(match)
      ? safeError("match_terminal", "Die Lobby ist abgelaufen.")
      : safeError(
          "lobby_host_offline",
          "Der Gastgeber ist vorübergehend offline.",
        );
  }

  async expireDisconnectedLobby(matchId: string) {
    return this.updateAdmission.runWhenOpen(() =>
      this.expireAdmittedLobby(matchId),
    );
  }

  private async expireAdmittedLobby(matchId: string) {
    return this.withAdmittedMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (
        !record ||
        record.match.mode !== "human_vs_human" ||
        !isCancellableLobbyStatus(record.match.status) ||
        !this.hostTimedOut(record.match)
      )
        return;
      const host = record.sessions[0];
      if (!host) throw new Error("lobby_host_missing");
      this.terminalizeLifecycle(record, "cancelled", "host_timeout", host.side);
      await this.persist(record);
      return this.lifecycleResultFor(record, host.side);
    });
  }

  private noteHumanAiProgress(record: StoredMatch): void {
    if (!humanAiPlayerSide(record.match.mode) || !record.gameState ||
        record.match.humanAiRegularActionStarted === true) return;
    if (record.gameState.eventLog.length)
      record.match.humanAiRegularActionStarted = hasHumanAiRegularAction(record.gameState.eventLog);
  }

  private disconnectReplacedHumanAi(record: StoredMatch, side: Side, now: string): void {
    const { match } = record;
    if (match.status === "active" && match.mode === "human_vs_human") {
      if (this.liveHumanConnections.delete(match.matchId + ":" + side)) delete match.matchPauseRequest;
      return;
    }
    if (match.status !== "active" || humanAiPlayerSide(match.mode) !== side ||
        !this.liveHumanAiConnections.delete(match.matchId)) return;
    this.beginHumanAiOffline(record, now);
  }

  async listHumanAiPresenceMatches(): Promise<string[]> {
    if (this.storage.listHumanAiPresenceMatches)
      return this.storage.listHumanAiPresenceMatches();
    return (await this.storage.list?.() ?? []).flatMap(({ match }) =>
      match.status === "active" && match.mode !== "ai_vs_ai" ? [match.matchId] : []);
  }

  isLiveHumanAiConnection(matchId: string, connection: object): boolean {
    return (this.liveHumanAiConnections.get(matchId) === connection ||
      this.liveHumanConnections.get(matchId + ":runner") === connection ||
      this.liveHumanConnections.get(matchId + ":corp") === connection) &&
      !this.closingHumanAiConnections.has(connection);
  }

  private humanAiConnectionClosing(record: StoredMatch): boolean {
    const connection = this.liveHumanAiConnections.get(record.match.matchId);
    return typeof connection === "object" && this.closingHumanAiConnections.has(connection);
  }

  humanAiPresenceDeadline(match: MatchRecord): string | undefined {
    if (match.status !== "active") return;
    const now = this.now();
    const interruption = match.matchInterruption;
    if (!interruption) {
      const activity = match.matchDecisionActivity;
      return activity ? (activity.warned ? activity.deadline : activity.warningAt) : humanAiNextDeadline(match);
    }
    if (interruption.reason === "agreed_pause") return match.matchResumePending?.deadline;
    const clock = match.playerClock;
    const clockDeadline = match.mode === "human_vs_human" && !interruption.clockFrozen && clock?.mode === "player_clock" && clock.activity
      ? new Date(clock.activity.startedAtMs + clock.gracePeriodMs + clock.activity.chargedMs + clock.remainingMs[clock.activity.decisionOwnerSide]).toISOString() : undefined;
    const deadlines = [interruption.resumeDeadline, ...(clockDeadline ? [clockDeadline] : []), ...(interruption.storageRetryAt ? [interruption.storageRetryAt] : []), ...(match.matchResumePending ? [match.matchResumePending.deadline] : [])];
    if (!interruption.hiddenPublished) deadlines.push(interruption.hiddenAt);
    if (interruption.abortAfterMs !== undefined) {
      for (const side of ["runner", "corp"] as const) {
        const other = opposite(side);
        const missing = interruption.missingSince?.[other];
        if (missing && !interruption.missingSince?.[side] && !interruption.abortPublished?.includes(side) && Date.parse(dateAfter(missing, interruption.abortAfterMs)) < Date.parse(interruption.resumeDeadline))
          deadlines.push(dateAfter(missing, interruption.abortAfterMs));
      }
    }
    return deadlines.sort()[0];
  }

  /** Restarts establish the first proven missing interval at startup, never at the last move. */
  async advanceHumanAiPresence(matchId: string, restore = false, forceQuota = false): Promise<string | undefined> {
    return this.updateAdmission.runWhenOpen(() => this.withAdmittedMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (!record || record.match.status !== "active" || record.match.mode === "ai_vs_ai") return;
      const { match } = record;
      const now = this.now();
      let changed = false;
      const human = humanAiPlayerSide(match.mode);
      if (restore) {
        if (match.matchResumePending) { delete match.matchResumePending; changed = true; }
        if (match.matchInterruption?.hiddenPublished) changed = true;
        if (match.matchInterruption?.reason === "offline" && match.mode === "human_vs_human") {
          for (const side of ["corp", "runner"] as const) if (!match.matchInterruption.missingSince?.[side]) {
            (match.matchInterruption.missingSince ??= {})[side] = now; changed = true;
          }
        }
        if (match.matchPauseRequest) { delete match.matchPauseRequest; changed = true; }
        if (match.matchDecisionActivity) { delete match.matchDecisionActivity; changed = true; }
        if (human && !match.matchInterruption && !this.humanConnectionPresent(record, human)) {
          if (!match.humanAiOfflineSince) { this.beginHumanAiOffline(record, now); changed = true; }
          else if (!match.matchInterruption) {
            const startedAt = match.humanAiOfflineSince;
            match.matchInterruption = beginMatchInterruption(startedAt, "offline", this.interruptionPolicy(), true, match.humanAiRegularActionStarted !== false);
            match.matchInterruption.hiddenAt = match.humanAiHideAt ?? dateAfter(startedAt, 30_000);
            match.matchInterruption.resumeDeadline = humanAiResumeDeadline(match)!;
            changed = true;
          }
        } else if (match.mode === "human_vs_human" && !match.matchInterruption) {
          const missing = (["runner", "corp"] as const).filter(side => !this.humanConnectionPresent(record, side));
          if (missing.length) {
            match.matchInterruption = beginMatchInterruption(now, "offline", this.interruptionPolicy(), false, true, missing[0]);
            if (!(await this.matchStorageQuota(match))) match.matchInterruption.resumeDeadline = match.matchInterruption.fullStorageDeadline!;
            for (const side of missing) (match.matchInterruption.missingSince ??= {})[side] = now;
            changed = true;
          }
        }
      }
      const interruption = match.matchInterruption;
      const through = interruption && Date.parse(now) >= Date.parse(interruption.resumeDeadline) ? interruption.resumeDeadline : now;
      if (this.syncPlayerClock(record, through)) {
        await this.persist(record);
        return;
      }
      if (interruption && Date.parse(now) >= Date.parse(interruption.resumeDeadline) || humanAiOfflineExpired(match, now)) {
        this.endInterruptedWithoutRating(record, "match_offline_timeout", human ?? "runner");
        await this.persist(record);
        return;
      }
      if (!interruption && match.matchDecisionActivity) {
        const activity = match.matchDecisionActivity;
        if (!this.humanConnectionPresent(record, activity.side)) {
          delete match.matchDecisionActivity;
          changed = true;
        } else if (Date.parse(now) >= Date.parse(activity.deadline)) {
          const policy = this.interruptionPolicy();
          match.matchInterruption = beginMatchInterruption(now, "inactivity", policy, !!human, match.humanAiRegularActionStarted !== false);
          if (human) {
            match.humanAiOfflineSince = now;
            match.humanAiHideAt = now;
            match.humanAiExpireAt = match.matchInterruption.resumeDeadline;
          }
          delete match.matchDecisionActivity;
          delete match.matchPauseRequest;
          changed = true;
        } else if (!activity.warned && Date.parse(now) >= Date.parse(activity.warningAt)) {
          activity.warned = true;
          changed = true;
        }
      }
      if (match.matchResumePending && Date.parse(now) >= Date.parse(match.matchResumePending.deadline)) {
        for(const expected of match.matchResumePending.expectedSides){this.liveHumanConnections.delete(matchId+":"+expected);this.liveHumanAiConnections.delete(matchId);}
        for(const session of record.sessions)session.connected=false;
        delete match.matchResumePending;
        changed = true;
      }
      const current = match.matchInterruption;
      if (current && matchInterruptionHidden(current, now) && !current.hiddenPublished) {
        return this.withStorageQuota(async () => {
          current.hiddenPublished = true;
          if (await this.matchStorageQuota(match, {reserve:true, deadline: current.regularResumeDeadline ?? current.resumeDeadline})) { delete match.lastStorageResumeAt; current.storage = "saved"; current.resumeDeadline = current.regularResumeDeadline ?? current.resumeDeadline; }
          else {
            if (current.fullStorageDeadline) current.resumeDeadline = current.fullStorageDeadline;
            current.storageRetryAt = dateAfter(now, 1_000);
          }
          if (human) match.humanAiInterrupted = true;
          match.matchVersion += 1;
          match.updatedAt = now;
          this.releaseAiRuntimeFor(matchId);
          await this.persist(record);
          return this.humanAiPresenceDeadline(match);
        });
      }
      if (current?.storageRetryAt && (forceQuota || Date.parse(now) >= Date.parse(current.storageRetryAt))) {
        return this.withStorageQuota(async () => {
          if (await this.matchStorageQuota(match, {reserve:true, deadline: current.regularResumeDeadline ?? current.resumeDeadline})) {
            delete match.lastStorageResumeAt;
            current.storage = "saved";
            current.resumeDeadline = current.regularResumeDeadline ?? current.resumeDeadline;
            delete current.storageRetryAt;
          } else {
            current.storageRetryAt = dateAfter(now, 1_000);
            return this.humanAiPresenceDeadline(match);
          }
          match.matchVersion += 1;
          match.updatedAt = now;
          await this.persist(record);
          return this.humanAiPresenceDeadline(match);
        });
      }
      if (current?.reason === "offline") {
        const ready = (["runner", "corp"] as const).filter(side => canAbortAbsentOpponent(current, side, now));
        if (ready.join(",") !== (current.abortPublished ?? []).join(",")) {
          current.abortPublished = ready;
          changed = true;
        }
      }
      if (changed) {
        match.matchVersion += 1;
        match.updatedAt = now;
        await this.persist(record);
      }
      return this.humanAiPresenceDeadline(match);
    }));
  }

  private endInterruptedWithoutRating(record: StoredMatch, reason: "match_aborted" | "match_offline_timeout", side: Side): void {
    if (record.match.status !== "active") throw new Error("match_interruption_terminal_not_active");
    if (record.match.series) record.match.series.status = "abandoned";
    this.terminalizeLifecycle(record, "cancelled", reason, side);
    delete record.match.matchInterruption;
    delete record.match.matchResumePending;
    delete record.match.matchPauseRequest;
    delete record.match.matchDecisionActivity;
    delete record.match.humanAiOfflineSince;
    delete record.match.humanAiHideAt;
    delete record.match.humanAiExpireAt;
    delete record.match.humanAiInterrupted;
    this.liveHumanAiConnections.delete(record.match.matchId);
    for (const side of ["corp", "runner"] as const) this.liveHumanConnections.delete(record.match.matchId + ":" + side);
    for (const seat of record.sessions) seat.connected = false;
  }

  private endHumanAiWithoutRating(record: StoredMatch, reason: "match_aborted" | "match_offline_timeout"): void {
    const side = humanAiPlayerSide(record.match.mode);
    if (!side) throw new Error("not_human_ai_match");
    this.endInterruptedWithoutRating(record, reason, side);
  }

  /** Called while the existing match lock is held, before a competing join,
   * action, undo, or concede can win against an already elapsed deadline.
   * Full load is required for a lifecycle save; connection loads are bounded.
   */
  private async expireHumanAiBeforeOperation(record: StoredMatch): Promise<boolean> {
    const now = this.now();
    const deadline = record.match.matchInterruption?.resumeDeadline;
    if (!(deadline && Date.parse(now) >= Date.parse(deadline)) && !humanAiOfflineExpired(record.match, now))
      return false;
    const complete = await this.mustLoad(record.match.matchId);
    if (!complete || complete.match.status !== "active") return false;
    const finalDeadline = complete.match.matchInterruption?.resumeDeadline ?? humanAiResumeDeadline(complete.match);
    if (!finalDeadline || Date.parse(now) < Date.parse(finalDeadline)) return false;
    if (!this.syncPlayerClock(complete, finalDeadline))
      this.endInterruptedWithoutRating(complete, "match_offline_timeout", humanAiPlayerSide(complete.match.mode) ?? "runner");
    await this.persist(complete);
    return true;
  }

  async expireStoredEncounter(matchId: string): Promise<boolean> {
    return this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (!record) return false;
      if (record.match.series?.postponedUntil && this.updateSeriesPause(record)) {
        await this.persist(record);
        return record.match.series.status === "abandoned";
      }
      return this.expireHumanAiBeforeOperation(record);
    });
  }

  async abortHumanAiMatch(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    knownMatchVersion: number;
  }): Promise<LifecycleActionResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record) return { ok: false, error: safeError("not_found", "Dieses Match ist nicht verfügbar.") };
      if (!this.authenticate(record, input.side, input.sessionToken))
        return { ok: false, error: safeError("unauthorized", "Die Session ist nicht gültig.") };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      this.noteHumanAiProgress(record);
      const aiGrant = !record.match.matchResumePending && humanAiPlayerSide(record.match.mode) === input.side && record.match.humanAiRegularActionStarted === false;
      const humanGrant = !record.match.matchResumePending && record.match.mode === "human_vs_human" &&
        canAbortAbsentOpponent(record.match.matchInterruption, input.side, this.now()) && this.humanConnectionPresent(record, input.side);
      if (record.match.status !== "active" || !record.gameState || !(aiGrant || humanGrant))
        return { ok: false, error: safeError("match_abort_unavailable", "Ein Abbruch ohne Wertung ist nicht mehr möglich."), payload: this.safePayloadFor(record, input.side) };
      if (input.knownMatchVersion !== record.match.matchVersion)
        return { ok: false, error: safeError("stale_match", "Der Matchzustand ist veraltet."), payload: this.safePayloadFor(record, input.side) };
      if (this.syncPlayerClock(record)) { await this.persist(record); return this.lifecycleResultFor(record, input.side); }
      this.endInterruptedWithoutRating(record, "match_aborted", input.side);
      await this.persist(record);
      return this.lifecycleResultFor(record, input.side);
    });
  }

  async pauseMatch(input: {
    matchId: string; side: Side; sessionToken: string; knownMatchVersion: number;
    action: "request" | "accept" | "decline" | "withdraw"; requestId?: string;
  }): Promise<LifecycleActionResult> {
    return this.withMatchLock(input.matchId, () => this.withStorageQuota(async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record) return { ok: false, error: safeError("not_found", "Partie nicht verfügbar.") };
      if (!this.authenticate(record, input.side, input.sessionToken))
        return { ok: false, error: safeError("unauthorized", "Die Session ist nicht gültig.") };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      const { match } = record;
      const deny = (code: "stale_match" | "match_pause_unavailable" | "match_storage_limit") => ({
        ok: false as const, error: safeError(code, "Die Pause ist nicht verfügbar."), payload: this.safePayloadFor(record, input.side),
      });
      if (input.knownMatchVersion !== match.matchVersion) return deny("stale_match");
      const human = humanAiPlayerSide(match.mode);
      const pvp = match.mode === "human_vs_human";
      if ((!pvp && human !== input.side) || match.status !== "active" || match.matchInterruption || !record.gameState ||
          match.participantIdentities?.player_a !== "account" ||
          (pvp && match.participantIdentities?.player_b !== "account"))
        return deny("match_pause_unavailable");
      if (this.syncPlayerClock(record)) {
        await this.persist(record);
        return this.lifecycleResultFor(record, input.side);
      }
      const now = this.now();
      const request = match.matchPauseRequest;
      let savedDeadline: string | undefined;
      if (input.action === "request") {
        if (request || !this.humanConnectionPresent(record, input.side) ||
            (pvp && !this.humanConnectionPresent(record, opposite(input.side))))
          return deny("match_pause_unavailable");
        if (!(await this.matchStorageQuota(match))) return deny("match_storage_limit");
        const durationMs = this.consciousStorage.durationMs();
        if (pvp) match.matchPauseRequest = {
          requestId: randomId("pause"), requestedBy: input.side, requestedAt: now,
          durationMs,
        };
        else savedDeadline = dateAfter(now, durationMs);
      } else {
        if (!pvp || !request || request.requestId !== input.requestId ||
            (input.action === "withdraw" ? request.requestedBy !== input.side : request.requestedBy === input.side))
          return deny("stale_match");
        if (input.action === "accept") {
          if (!this.humanConnectionPresent(record, "runner") || !this.humanConnectionPresent(record, "corp")) return deny("match_pause_unavailable");
          if (!(await this.matchStorageQuota(match))) return deny("match_storage_limit");
          savedDeadline = dateAfter(now, request.durationMs);
        } else delete match.matchPauseRequest;
      }
      if (savedDeadline) {
        if (!(await this.consciousStorage.reserve(record, savedDeadline))) return deny("match_storage_limit");
        delete match.lastStorageResumeAt;
        match.matchInterruption = beginMatchInterruption(now, "agreed_pause", this.interruptionPolicy(), !!human,
          match.humanAiRegularActionStarted !== false, undefined, Date.parse(savedDeadline) - Date.parse(now));
        match.matchInterruption.storage = "saved";
        match.matchInterruption.hiddenPublished = true;
        delete match.matchDecisionActivity;
        delete match.matchPauseRequest;
      }
      match.matchVersion += 1;
      match.updatedAt = now;
      try { await this.persist(record); }
      catch (error) {
        // The reservation is made before persistence. Only roll it back if the
        // persisted match still lacks this save; an observer error after a
        // successful commit must not release an already accepted promise.
        if (savedDeadline) {
          const persisted = await this.storage.load(match.matchId, {includeStateSnapshots:false});
          if (persisted && persisted.match.matchInterruption?.resumeDeadline !== savedDeadline)
            await this.consciousStorage.rollback(persisted);
        }
        throw error;
      }
      if (savedDeadline) this.releaseAiRuntimeFor(match.matchId);
      return this.lifecycleResultFor(record, input.side);
    }));
  }

  async acknowledgeMatchInactivity(input: {
    matchId: string; side: Side; sessionToken: string; knownMatchVersion: number;
  }): Promise<LifecycleActionResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record) return { ok: false, error: safeError("not_found", "Partie nicht verfügbar.") };
      if (!this.authenticate(record, input.side, input.sessionToken))
        return { ok: false, error: safeError("unauthorized", "Die Session ist nicht gültig.") };
      const { match } = record;
      const activity = match.matchDecisionActivity;
      if (input.knownMatchVersion !== match.matchVersion || !activity?.warned ||
          activity.side !== input.side || match.matchInterruption ||
          Date.parse(this.now()) >= Date.parse(activity.deadline) || !this.humanConnectionPresent(record, input.side))
        return { ok: false, error: safeError("stale_match", "Die Aktivität wurde bereits geändert."), payload: this.safePayloadFor(record, input.side) };
      if (this.syncPlayerClock(record)) { await this.persist(record); return this.lifecycleResultFor(record, input.side); }
      this.syncMatchDecisionActivity(record, this.now(), true);
      match.matchVersion += 1;
      match.updatedAt = this.now();
      await this.persist(record);
      return this.lifecycleResultFor(record, input.side);
    });
  }

  private finishMatchResumption(record: StoredMatch, now: string): void {
    const { match } = record;
    if (match.matchInterruption?.storage === "saved") match.lastStorageResumeAt = now;
    if (match.matchInterruption?.clockFrozen && match.playerClock?.activity) {
      match.playerClock.activity.startedAtMs += Math.max(0, Date.parse(now) - Date.parse(match.matchInterruption.startedAt));
    }
    delete match.matchResumePending;
    delete match.matchInterruption;
    delete match.matchPauseRequest;
    delete match.humanAiOfflineSince;
    delete match.humanAiHideAt;
    delete match.humanAiExpireAt;
    delete match.humanAiInterrupted;
    this.syncMatchDecisionActivity(record, now, true);
  }

  async resumeAccountMatch(input: {
    matchId: string; knownMatchVersion: number; actorSlot: SeriesPlayerSlot;
    ready: () => Promise<boolean>;
  }): Promise<{ actor: ReconnectResult; opponent?: ReconnectResult } | { error: SafeErrorPayload }> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record || record.match.status !== "active" || !record.match.matchInterruption ||
          record.match.matchResumePending || !matchInterruptionHidden(record.match.matchInterruption, this.now()))
        return { error: safeError("match_resume_unavailable", "Partie kann nicht fortgesetzt werden.") };
      const { match } = record;
      if (match.matchVersion !== input.knownMatchVersion)
        return { error: safeError("stale_match", "Der Matchzustand ist veraltet.") };
      const actor = accountMatchSession(record, input.actorSlot);
      if (!actor || match.participantIdentities?.[input.actorSlot] !== "account")
        return { error: safeError("unauthorized", "Die Session ist nicht gültig.") };
      if (await this.expireHumanAiBeforeOperation(record))
        return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      const humanVsHuman = match.mode === "human_vs_human";
      const other = humanVsHuman ? record.sessions.find(session => session.side === opposite(actor.side)) : undefined;
      if (humanVsHuman && !other) return { error: safeError("match_resume_unavailable", "Partie kann nicht fortgesetzt werden.") };
      if (!(await input.ready()))
        return { error: safeError("match_resume_unavailable", "Partie kann nicht fortgesetzt werden.") };
      if (await this.expireHumanAiBeforeOperation(record))
        return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      if (this.syncPlayerClock(record)) { await this.persist(record); return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") }; }
      const now = this.now();
      match.matchResumePending = {
        deadline: new Date(Math.min(Date.parse(match.matchInterruption!.resumeDeadline), Date.parse(now) + 10_000)).toISOString(),
        expectedSides: [actor.side, ...(other ? [other.side] : [])],
      };
      const rotate = (session: SessionRecord) => {
        const sessionToken = generateToken(), reconnectToken = generateToken();
        this.revokeTokenByHash(record, "session", session.sessionTokenHash, now);
        this.revokeTokenByHash(record, "reconnect", session.reconnectTokenHash, now);
        session.connected = false;
        session.sessionTokenHash = this.hashToken(sessionToken);
        session.reconnectTokenHash = this.hashToken(reconnectToken);
        session.lastSeenAt = now;
        this.liveHumanConnections.delete(match.matchId + ":" + session.side);
        this.liveHumanAiConnections.delete(match.matchId);
        record.tokens.push(this.tokenRecord(match.matchId, session.side, "session", sessionToken, now),
          this.tokenRecord(match.matchId, session.side, "reconnect", reconnectToken, now));
        return { session, sessionToken, reconnectToken };
      };
      const actorTokens = rotate(actor);
      const otherTokens = other ? rotate(other) : undefined;
      match.matchVersion += 1;
      match.updatedAt = now;
      await this.persist(record);
      return {
        actor: this.reconnectResult(record, actorTokens.session, actorTokens.sessionToken, actorTokens.reconnectToken),
        ...(otherTokens ? { opponent: this.reconnectResult(record, otherTokens.session, otherTokens.sessionToken, otherTokens.reconnectToken) } : {}),
      };
    });
  }

  async setConnected(
    matchId: string,
    side: Side,
    sessionToken: string,
    connected: boolean,
    notify?: (change: LifecycleActionResult) => void,
    connection?: object,
    isOpen?: () => boolean,
    remainingConnection?: object,
  ): Promise<
    ServicePayload | { error: SafeErrorPayload; assignedSide?: Side }
  > {
    let pendingId: string | undefined;
    const observedAt = this.now();
    // A worker may hold the match lock while the authenticated live socket
    // closes. Record this process-local signal immediately, then persist the
    // actual offline timestamp under the lock; no pending AI decision may
    // commit a new action after the known loss.
    if (!connected && connection && !remainingConnection &&
        this.liveHumanAiConnections.get(matchId) === connection)
      this.closingHumanAiConnections.add(connection);
    const view = await this.withMatchLock(matchId, async () => {
      const record = await this.loadConnection(matchId);
      if (!record)
        return {
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, side, sessionToken);
      if (!session) {
        const assigned =
          connected &&
          record.match.randomSide === "swapped" &&
          this.authenticate(record, opposite(side), sessionToken);
        return {
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
          ...(assigned ? { assignedSide: assigned.side } : {}),
        };
      }
      if (await this.expireHumanAiBeforeOperation(record))
        return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      if (connected && record.match.matchInterruption && matchInterruptionHidden(record.match.matchInterruption, observedAt) && !record.match.matchResumePending && (record.match.mode === "human_vs_human" || record.match.matchInterruption.reason === "inactivity" || record.match.matchInterruption.reason === "agreed_pause"))
        return {error:safeError("match_resume_unavailable","Gespeicherte Partie muss gemeinsam fortgesetzt werden.")};
      if (connected && record.match.matchResumePending && Date.parse(observedAt)>=Date.parse(record.match.matchResumePending.deadline))
        return {error:safeError("match_resume_unavailable","Wiederaufnahme ist abgelaufen.")};
      if (this.hostTimedOut(record.match))
        return { error: safeError("match_terminal", "Die Lobby ist abgelaufen.") };
      if (isWaitingSeriesGame(record.match)) {
        const expired = this.lobbyPauseError(record.match);
        if (connected && expired) return { error: expired };
        pendingId = matchId;
      } else if (record.match.series?.status === "between_games") {
        pendingId = record.match.series.nextMatchId;
      }
      let humanAiPresenceChanged = false;
      let resumedStoredEncounter = false;
      if (record.match.mode === "human_vs_human" && !isTerminalStatus(record.match.status)) {
        const { match } = record;
        const key = matchId + ":" + side;
        const identity = connection ?? session.sessionId;
        if (connected) {
          if (isOpen && !isOpen()) return { error: safeError("unauthorized", "Die Verbindung ist nicht mehr offen.") };
          this.liveHumanConnections.set(key, identity);
          if (match.status === "active" && !match.matchResumePending && match.matchInterruption?.reason === "offline") {
            const interruption = match.matchInterruption;
            if (interruption.missingSince?.[side]) {
              delete interruption.missingSince[side];
              humanAiPresenceChanged = true;
              if (!matchInterruptionHidden(interruption, observedAt) && !Object.keys(interruption.missingSince).length)
                delete match.matchInterruption;
            }
          }
        } else if (this.liveHumanConnections.get(key) === identity) {
          if (remainingConnection) {
            this.liveHumanConnections.set(key, remainingConnection);
            return this.safePayloadFor(record, side);
          }
          this.liveHumanConnections.delete(key);
          if (match.status === "active") {
            if (match.matchPauseRequest) {
              delete match.matchPauseRequest;
              humanAiPresenceChanged = true;
            }
            if (!match.matchInterruption) {
              match.matchInterruption = beginMatchInterruption(observedAt, "offline", this.interruptionPolicy(), false, true, side);
              if (!(await this.matchStorageQuota(match))) match.matchInterruption.resumeDeadline = match.matchInterruption.fullStorageDeadline!;
              delete match.matchDecisionActivity;
              humanAiPresenceChanged = true;
            } else if (match.matchInterruption.reason === "offline" && !match.matchInterruption.missingSince?.[side]) {
              (match.matchInterruption.missingSince ??= {})[side] = observedAt;
              humanAiPresenceChanged = true;
            }
          }
        } else if (connection) {
          return this.safePayloadFor(record, side);
        }
      }
      if (record.match.status === "active" && humanAiPlayerSide(record.match.mode) === side) {
        const { match } = record;
        const identity = connection ?? session.sessionId;
        if (connected) {
          if (isOpen && !isOpen())
            return { error: safeError("unauthorized", "Die Verbindung ist nicht mehr offen.") };
          if (connection) this.closingHumanAiConnections.delete(connection);
          this.liveHumanAiConnections.set(matchId, identity);
          humanAiPresenceChanged = !match.humanAiConnectionEstablished || !!match.humanAiOfflineSince;
          match.humanAiConnectionEstablished = true;
          if (!match.matchResumePending && match.matchInterruption?.reason !== "inactivity" && match.matchInterruption?.reason !== "agreed_pause") {
            resumedStoredEncounter = match.matchInterruption?.storage === "saved";
            if (resumedStoredEncounter) match.lastStorageResumeAt = this.now();
            delete match.humanAiOfflineSince;
            delete match.humanAiHideAt;
            delete match.humanAiExpireAt;
            delete match.humanAiInterrupted;
            delete match.matchInterruption;
          }
        } else if (this.liveHumanAiConnections.get(matchId) === identity) {
          if (remainingConnection) {
            this.closingHumanAiConnections.delete(remainingConnection);
            this.liveHumanAiConnections.set(matchId, remainingConnection);
            return this.payloadFor(record, side);
          }
          this.liveHumanAiConnections.delete(matchId);
          if (!match.humanAiOfflineSince && match.matchInterruption?.reason !== "agreed_pause") {
            this.beginHumanAiOffline(record, observedAt);
            humanAiPresenceChanged = true;
          }
        } else {
          // A replaced socket (or another tab) is not the last valid connection.
          return this.payloadFor(record, side);
        }
      }
      if (!connected && remainingConnection)
        return this.safePayloadFor(record, side);
      session.connected = connected;
      session.lastSeenAt = this.now();
      if (record.match.matchResumePending) {
        const pending = record.match.matchResumePending;
        if (Date.parse(session.lastSeenAt) >= Date.parse(pending.deadline) || !connected) {
          delete record.match.matchResumePending;
          for(const expected of pending.expectedSides){this.liveHumanConnections.delete(matchId+":"+expected);this.liveHumanAiConnections.delete(matchId);}
          const complete=await this.mustLoad(matchId);
          if(!complete)throw new Error("match_resume_state_missing");
          for(const seat of complete.sessions)seat.connected=false;
          complete.match=record.match;
          complete.match.matchVersion+=1;complete.match.updatedAt=session.lastSeenAt;
          await this.persist(complete);
          return this.safePayloadFor(complete,side);
        } else if (pending.expectedSides.every(expected => this.humanConnectionPresent(record, expected))) {
          resumedStoredEncounter = record.match.matchInterruption?.storage === "saved";
          this.finishMatchResumption(record, session.lastSeenAt);
          humanAiPresenceChanged = true;
        }
      }
      this.trackSeriesSeat(record, session, connected);
      const seriesPauseChanged = this.updateSeriesPause(record);
      const hostPresenceChanged =
        record.match.mode === "human_vs_human" &&
        isCancellableLobbyStatus(record.match.status) &&
        !isWaitingSeriesGame(record.match) &&
        isHostSession(record, session) &&
        (connected
          ? !!record.match.hostReturnDeadline
          : !record.match.hostReturnDeadline);
      if (hostPresenceChanged) {
        if (connected) delete record.match.hostReturnDeadline;
        else {
          record.match.hostReturnDeadline = new Date(
            Date.parse(session.lastSeenAt) + HOST_RETURN_MS,
          ).toISOString();
          if (record.startLobby) record.startLobby.hostReady = false;
        }
      }
      const timeExpired = this.syncPlayerClock(record, session.lastSeenAt);
      const clock = record.match.playerClock;
      const clockVisibilityCleared =
        !timeExpired &&
        clock?.visibilityExpiresAtMs !== undefined &&
        humanPlayerClockSide(record.match.mode) === side;
      if (clockVisibilityCleared)
        setPlayerClockVisibility(
          clock,
          side,
          false,
          Date.parse(session.lastSeenAt),
        );
      const countdownCancelled =
        !connected &&
        record.match.status === "countdown" &&
        record.startLobby !== undefined;
      if (countdownCancelled) {
        this.cancelCountdownFor(record, side);
      }
      if (this.syncMatchDecisionActivity(record, observedAt)) humanAiPresenceChanged = true;
      const persistTransientConnectionState =
        this.storage instanceof InMemoryMatchStorage;
      if (
        timeExpired ||
        seriesPauseChanged ||
        hostPresenceChanged ||
        humanAiPresenceChanged ||
        countdownCancelled ||
        persistTransientConnectionState ||
        clockVisibilityCleared
      ) {
        const kind = timeExpired
          ? "time_expired"
          : seriesPauseChanged
            ? "series_pause"
            : humanAiPresenceChanged
              ? "human_ai_presence"
            : hostPresenceChanged
              ? "lobby_host"
              : countdownCancelled
                ? "countdown_cancelled"
                : "heartbeat";
        if (
          !timeExpired &&
          !seriesPauseChanged &&
          (hostPresenceChanged ||
            humanAiPresenceChanged ||
            countdownCancelled ||
            persistTransientConnectionState)
        )
          record.match.matchVersion += 1;
        record.match.updatedAt = this.now();
        await this.persistConnection(record, {
          sessionId: session.sessionId,
          kind,
        });
        if (resumedStoredEncounter && !isTerminalStatus(record.match.status))
          await this.consciousStorage.markActive(record);
      }
      if (this.shouldUseLobbyPayload(record))
        return this.lobbyPayloadFor(record, side);
      return this.payloadFor(record, side);
    });
    // Release the socket's lock first. Series transitions always lock the
    // completed game before its successor, regardless of which socket changed.
    if (pendingId && !("error" in view)) {
      const { result, related } = await this.updateAdmission.run(() =>
        this.updateSeriesWait(pendingId!, "presence"),
      );
      if (related) notify?.(related);
      if (result.ok && pendingId === matchId) {
        const payload = result.actorPayload.side === side
          ? result.actorPayload : result.opponentPayload;
        if (payload) return payload;
      }
      if (related?.ok && pendingId !== matchId) {
        const payload = related.actorPayload.side === side
          ? related.actorPayload : related.opponentPayload;
        if (payload) return payload;
      }
    }
    return view;
  }

  async setPlayerClockPresence(
    input: {
      matchId: string;
      side: Side;
      sessionToken: string;
      visible: boolean;
    },
    isCurrentConnection?: () => boolean,
  ): Promise<
    | { update: ApiPlayerClockUpdate }
    | { finished: SidePayload }
    | { error: SafeErrorPayload }
    | undefined
  > {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.loadConnection(input.matchId);
      if (isCurrentConnection && !isCurrentConnection()) return;
      if (!record)
        return {
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      const clock = record.match.playerClock;
      if (
        !clock || record.match.matchInterruption ||
        record.match.status !== "active" ||
        humanPlayerClockSide(record.match.mode) !== input.side
      )
        return;

      const now = this.now();
      const timeExpired = this.syncPlayerClock(record, now);
      session.lastSeenAt = now;
      if (timeExpired) {
        await this.persistConnection(record, {
          sessionId: session.sessionId,
          kind: "time_expired",
        });
        return { finished: this.payloadFor(record, input.side) };
      }

      const nowMs = Date.parse(now);
      if (!Number.isFinite(nowMs)) throw new Error("invalid_player_clock_time");
      setPlayerClockVisibility(clock, input.side, input.visible, nowMs);
      await this.persistConnection(record, {
        sessionId: session.sessionId,
        kind: "heartbeat",
      });
      const snapshot = this.playerClockSnapshotFor(record, now);
      if (!snapshot) throw new Error("player_clock_snapshot_missing");
      return {
        update: {
          matchId: record.match.matchId,
          matchVersion: record.match.matchVersion,
          side: input.side,
          clock: snapshot,
        },
      };
    });
  }

  async setLobbyReady(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    ready: boolean;
  }): Promise<LobbyActionResult> {
    if (containsSeed(input)) return { ok: false, error: new MatchSeedError() };
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId, {
        includeStateSnapshots: false,
      });
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (
        !record.startLobby ||
        (record.match.status !== "ready_check" &&
          record.match.status !== "countdown")
      ) {
        return {
          ok: false,
          error: safeError(
            "lobby_not_available",
            "Die Startlobby ist aktuell nicht verfügbar.",
          ),
        };
      }

      if (input.ready) {
        const player = playerSlotForSession(record, session);
        const pair = record.privateDeckSnapshots?.participants?.[player];
        const format = record.match.settings.rulesFormatId,
          pool = record.startLobby.cardPool;
        if (
          !pair ||
          format !== record.startLobby.rulesFormatId ||
          !validLobbySnapshot(pair.runner, format, pool) ||
          !validLobbySnapshot(pair.corp, format, pool)
        )
          return {
            ok: false,
            error: safeError(
              "deck_format_invalid",
              "Die Decks erfüllen das gewählte Regelformat nicht.",
            ),
          };
      }
      this.setReadyFlagForSession(record, session, input.ready);
      if (!input.ready) this.clearCountdown(record);
      else if (
        !record.match.hostReturnDeadline &&
        record.startLobby.hostReady &&
        record.startLobby.joinerReady &&
        record.match.status !== "countdown"
      ) {
        this.startLobbyCountdown(record);
      }
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.persist(record);
      return this.lobbyResultFor(record, input.side);
    });
  }

  async cancelLobbyCountdown(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
  }): Promise<LobbyActionResult> {
    if (containsSeed(input)) return { ok: false, error: new MatchSeedError() };
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId, {
        includeStateSnapshots: false,
      });
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (
        !record.startLobby ||
        (record.match.status !== "ready_check" &&
          record.match.status !== "countdown")
      ) {
        return {
          ok: false,
          error: safeError(
            "lobby_not_available",
            "Die Startlobby ist aktuell nicht verfügbar.",
          ),
        };
      }

      this.setReadyFlagForSession(record, session, false);
      this.clearCountdown(record);
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.persist(record);
      return this.lobbyResultFor(record, input.side);
    });
  }

  async renewLobbyInvitation(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
  }): Promise<{ joinUrl: string } | { error: SafeErrorPayload }> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      const session =
        record && this.authenticate(record, input.side, input.sessionToken);
      if (!record || !session || !isHostSession(record, session))
        return {
          error: safeError("unauthorized", "Kein Zugriff auf die Einladung."),
        };
      if (
        record.match.mode !== "human_vs_human" ||
        record.match.status !== "pending" ||
        record.match.isPublic ||
        (record.match.lobbyOptions &&
          record.match.lobbyOptions.access !== "private") ||
        record.sessions.length !== 1
      )
        return {
          error: safeError(
            "lobby_not_available",
            "Keine offene private Lobby.",
          ),
        };

      const now = this.now();
      const token = this.replaceOpenJoinToken(
        record,
        opposite(session.side),
        now,
      );
      record.match.matchVersion += 1;
      record.match.updatedAt = now;
      await this.persist(record);
      return { joinUrl: this.joinUrl(input.matchId, token) };
    });
  }

  async cancelMatch(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
  }): Promise<LifecycleActionResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId, {
        includeStateSnapshots: false,
      });
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (isTerminalStatus(record.match.status))
        return {
          ok: true,
          actorPayload: this.safePayloadFor(record, input.side),
        };
      if (!isHostSession(record, session))
        return {
          ok: false,
          error: safeError(
            "host_required",
            "Nur der Host kann dieses Match abbrechen.",
          ),
          payload: this.safePayloadFor(record, input.side),
        };
      const activeAiSimulation =
        record.match.mode === "ai_vs_ai" && record.match.status === "active";
      if (
        isWaitingSeriesGame(record.match) ||
        (!isCancellableLobbyStatus(record.match.status) && !activeAiSimulation)
      ) {
        return {
          ok: false,
          error: safeError(
            "match_not_cancellable",
            "Dieses Match kann nicht mehr abgebrochen werden.",
          ),
          payload: this.safePayloadFor(record, input.side),
        };
      }

      this.terminalizeLifecycle(record, "cancelled", "cancel", input.side);
      await this.persist(record);
      return this.lifecycleResultFor(record, input.side);
    });
  }

  async leaveMatch(input: {
    releaseLobbyJoiner?: (matchId: string) => Promise<void>;
    matchId: string;
    side: Side;
    sessionToken: string;
  }): Promise<LifecycleActionResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId, {
        includeStateSnapshots: false,
      });
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (isTerminalStatus(record.match.status))
        return {
          ok: true,
          actorPayload: this.safePayloadFor(record, input.side),
        };
      if (isHostSession(record, session))
        return {
          ok: false,
          error: safeError(
            "leave_requires_joiner",
            "Der Host bricht die Lobby über Abbrechen ab.",
          ),
          payload: this.safePayloadFor(record, input.side),
        };
      if (
        record.match.status === "pending" ||
        record.match.status === "waiting_for_joiner_decks" ||
        record.match.status === "waiting_for_runner" ||
        record.match.status === "waiting_for_corp" ||
        record.match.status === "ready_check" ||
        record.match.status === "countdown"
      ) {
        this.removeJoinerFromOpenLobby(record, session);
        await this.persist(record);
        // Keep the match locked until another account can claim the open seat.
        await input.releaseLobbyJoiner?.(input.matchId);
        return this.lifecycleResultFor(record, input.side);
      }
      return {
        ok: false,
        error: safeError(
          "match_not_leavable",
          "Dieses Match kann nicht als Lobby verlassen werden.",
        ),
        payload: this.safePayloadFor(record, input.side),
      };
    });
  }

  async forfeitBetweenGames(
    matchId: string,
    player: { side: Side; sessionToken: string },
  ) {
    return this.updateAdmission.run(() =>
      this.updateSeriesWait(matchId, "forfeit", player),
    );
  }

  async expireSeriesWait(matchId: string) {
    return this.updateAdmission.runWhenOpen(() =>
      this.updateSeriesWait(matchId, "timeout"),
    );
  }

  async restoreSeriesWait(matchId: string) {
    return this.updateAdmission.runWhenOpen(() =>
      this.updateSeriesWait(matchId, "restart"),
    );
  }

  // Always lock the completed game before its successor, just like series-next.
  // The pending game has no result of its own. Only the previous series is scored.
  private async updateSeriesWait(
    matchId: string,
    event: "forfeit" | "timeout" | "presence" | "restart",
    player?: { side: Side; sessionToken: string },
  ): Promise<{
    result: LifecycleActionResult;
    related?: LifecycleActionResult;
  }> {
    const unavailable = {
      result: {
        ok: false,
        error: safeError("series_not_available", "Keine offene Matchserie."),
      },
    } as const;
    const source = await this.mustLoad(matchId);
    if (!source || (!player && !isWaitingSeriesGame(source.match)))
      return unavailable;
    const previousId = isWaitingSeriesGame(source.match)
      ? source.match.series?.previousMatchId
      : matchId;
    if (!previousId) return unavailable;
    return this.withAdmittedMatchLock(previousId, async () => {
      const previous = await this.mustLoad(previousId);
      if (previous && this.updateSeriesPause(previous))
        await this.persist(previous);
      const series = previous?.match.series;
      if (
        !previous ||
        !series ||
        !isSeriesGameCompleteForNext(previous) ||
        series.status !== "between_games" ||
        previous.match.mode === "ai_vs_ai"
      )
        return unavailable;

      const decide = async (pending?: StoredMatch) => {
        const current = previousId === matchId ? previous : pending;
        if (!current || current.match.matchId !== matchId) return unavailable;
        if (
          player &&
          (!this.authenticate(current, player.side, player.sessionToken) ||
            this.isAiSide(current, player.side))
        ) {
          return {
            result: {
              ok: false,
              error: safeError("unauthorized", "Die Session ist nicht gültig."),
            },
          } as const;
        }
        const live = pending && this.liveSeriesSeats.get(pending.match.matchId);
        const online = pending?.sessions.filter((seat) => live?.has(seat.sessionId)) ?? [];
        const waiting = online[0] ?? pending?.sessions[0];
        const deadline = pending?.match.seriesJoinDeadline;
        const offline = pending?.match.series?.offlineDeadline;
        const inactivity = pending?.match.seriesInactivityDeadline;
        if (
          pending &&
          (!isWaitingSeriesGame(pending.match) ||
            !waiting ||
            pending.match.series?.seriesId !== series.seriesId ||
            pending.match.series.previousMatchId !== previousId)
        )
          return unavailable;

        const inactive = !!inactivity && !this.lobbyDeadlineDelay(inactivity);
        const abandoned = inactive || (!!offline && !this.lobbyDeadlineDelay(offline));
        const expired = !!deadline && !this.lobbyDeadlineDelay(deadline) &&
          online.length === 1;
        if (!abandoned && !expired && !player) {
          if (!pending || !waiting || !pending.match.series) return unavailable;
          // A stale timer must never restart or stop a newer wait.
          if (event === "timeout" && (!deadline || this.lobbyDeadlineDelay(deadline)))
            return unavailable;
          const now = this.now();
          const bothHere = online.length === 2;
          const joinUntil = online.length === 1
            ? deadline ?? new Date(Date.parse(now) + SERIES_JOIN_MS).toISOString()
            : undefined;
          const resultOpen = this.liveSeriesSeats.has(previousId);
          const offlineUntil = !online.length && !resultOpen
            ? offline ?? new Date(Date.parse(now) + SERIES_OFFLINE_MS).toISOString()
            : undefined;
          const inactivityUntil = !online.length && resultOpen
            ? inactivity ?? new Date(Date.parse(now) + SERIES_INACTIVITY_MS).toISOString()
            : undefined;
          if (!bothHere && joinUntil === deadline && offlineUntil === offline &&
              inactivityUntil === inactivity)
            return unavailable;

          if (joinUntil) pending.match.seriesJoinDeadline = joinUntil;
          else delete pending.match.seriesJoinDeadline;
          if (offlineUntil) pending.match.series.offlineDeadline = offlineUntil;
          else delete pending.match.series.offlineDeadline;
          if (inactivityUntil) pending.match.seriesInactivityDeadline = inactivityUntil;
          else delete pending.match.seriesInactivityDeadline;
          if (bothHere) {
            pending.match.status = "active";
            this.liveSeriesSeats.delete(previousId);
            this.syncPlayerClock(pending, now);
          }
          pending.match.matchVersion += 1;
          pending.match.updatedAt = now;
          await this.persist(pending);

          const result = this.lifecycleResultFor(pending, waiting.side);
          if (series.waitingUntil === joinUntil && series.inactivityUntil === inactivityUntil)
            return { result };
          if (inactivityUntil) series.inactivityUntil = inactivityUntil;
          else delete series.inactivityUntil;
          if (joinUntil) series.waitingUntil = joinUntil;
          else delete series.waitingUntil;
          previous.match.matchVersion += 1;
          previous.match.updatedAt = now;
          await this.persist(previous);
          return {
            result,
            related: this.lifecycleResultFor(previous, previous.sessions[0]!.side),
          };
        }
        if (abandoned && pending && waiting) {
          series.status = "abandoned";
          if (inactive) series.endedByInactivity = true;
          delete series.inactivityUntil;
          delete series.waitingUntil;
          this.liveSeriesSeats.delete(previousId);
          previous.match.matchVersion += 1;
          previous.match.updatedAt = this.now();
          await this.persist(previous);
          this.terminalizeLifecycle(pending, "cancelled", "series_abandoned", waiting.side);
          await this.persist(pending);
          const completed = this.lifecycleResultFor(previous, previous.sessions[0]!.side);
          const lobby = this.lifecycleResultFor(pending, waiting.side);
          if (player) return { ...unavailable, related: completed };
          return { result: lobby, related: completed };
        }
        const loser =
          expired && pending?.match.series && waiting
            ? oppositeSeriesPlayer(
                seriesPlayerForSide(pending.match.series, waiting.side),
              )
            : player && current.match.series
              ? seriesPlayerForSide(current.match.series, player.side)
              : undefined;
        if (!loser) return unavailable;
        const previousSide = sideForPlayerSlot(previous, loser);
        const pendingSide = pending && sideForPlayerSlot(pending, loser);
        if (!previousSide || (pending && !pendingSide)) return unavailable;
        this.liveSeriesSeats.delete(previousId);
        series.forfeitedBy = loser;
        if (expired) series.noShow = true;
        series.status = "finished";
        delete series.waitingUntil;
        delete series.inactivityUntil;
        delete series.offlineDeadline;
        previous.match.matchVersion += 1;
        previous.match.updatedAt = this.now();
        await this.persist(previous);
        const completed = this.lifecycleResultFor(
          previous,
          previousId === matchId && player ? player.side : previousSide,
        );
        if (!pending || !waiting || !pendingSide) return { result: completed };
        this.terminalizeLifecycle(
          pending,
          "cancelled",
          expired ? "series_timeout" : "series_forfeit",
          pendingSide,
        );
        await this.persist(pending);
        const lobby = this.lifecycleResultFor(
          pending, player && matchId !== previousId ? player.side : waiting.side,
        );
        return previousId === matchId
          ? { result: completed, related: lobby }
          : { result: lobby, related: completed };
      };
      const nextId = series.nextMatchId;
      if (!nextId) return decide();
      if (nextId === previousId) return unavailable;
      return this.withAdmittedMatchLock(nextId, async () => {
        const next = await this.mustLoad(nextId);
        return next ? decide(next) : unavailable;
      });
    });
  }

  async forfeitMatch(input: {
    scope?: "game" | "series";
    matchId: string;
    side: Side;
    sessionToken: string;
  }): Promise<LifecycleActionResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      if(record.match.matchResumePending) return {ok:false,error:safeError("match_resume_unavailable","Wiederaufnahme läuft.")};
      if(record.match.matchInterruption && this.syncPlayerClock(record)){await this.persist(record);return this.lifecycleResultFor(record,input.side);}
      if (record.match.status === "forfeited")
        return {
          ok: true,
          actorPayload: this.payloadFor(record, input.side),
          opponentPayload: this.payloadFor(record, opposite(input.side)),
        };
      if (record.match.status !== "active" || !record.gameState) {
        return {
          ok: false,
          error: safeError(
            "match_not_active",
            "Aufgeben ist nur in aktiven Spielen möglich.",
          ),
          payload: this.safePayloadFor(record, input.side),
        };
      }
      if (this.isAiSide(record, input.side))
        return {
          ok: false,
          error: safeError(
            "ai_forfeit_forbidden",
            "Der Bot gibt in V1.0.4 nicht aktiv auf.",
          ),
        };

      const now = this.now();
      if (input.scope === "series") {
        const series = record.match.series;
        if (!series)
          return {
            ok: false,
            error: safeError("series_not_available", "Keine Matchserie aktiv."),
          };
        series.forfeitedBy = seriesPlayerForSide(series, input.side);
      }
      const winnerSide = opposite(input.side);
      const finalEngineStateHash = hashState(record.gameState);
      record.match.status = "forfeited";
      record.match.winner = winnerSide;
      record.match.matchVersion += 1;
      record.match.updatedAt = now;
      record.lifecycleResult = {
        status: "forfeited",
        reason: "forfeit",
        occurredAt: now,
        actorSide: input.side,
        winnerSide,
        loserSide: input.side,
        finalEngineStateHash,
      };
      delete record.pendingUndo;
      this.finalizeGameResult(record);
      await this.persist(record);
      return this.lifecycleResultFor(record, input.side);
    });
  }

  aiFailure(matchId: string) {
    return this.aiFailures.get(matchId);
  }

  private rememberAiFailure(
    matchId: string,
    stateVersion: number,
    site: string,
  ): void {
    // Abandoned games must not accumulate until the next restart.
    if (!this.aiFailures.has(matchId) && this.aiFailures.size >= 512)
      this.aiFailures.delete(this.aiFailures.keys().next().value!);
    this.aiFailures.set(matchId, { stateVersion, site });
  }

  /** An exception outside the recorded decision attempt blocks the game too. */
  async recordAiException(matchId: string, error: unknown): Promise<void> {
    await this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId, {
        includeStateSnapshots: false,
      });
      if (record?.match.status !== "active" || !record.gameState) return;
      this.rememberAiFailure(
        matchId,
        record.gameState.stateVersion,
        aiFailureSite(error),
      );
    });
  }

  /**
   * Ends a game without a result because the AI cannot move. Only the server
   * decides whether such a failure exists for the current state.
   */
  async voidAiFailure(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    continueSeries: boolean;
  }): Promise<LifecycleActionResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      const series = record.match.series;
      if (isVoidedAfterAiFailure(record)) {
        // The player kept the seat for the replay but now ends the series.
        if (
          !input.continueSeries &&
          series?.status === "between_games" &&
          !series.nextMatchId
        ) {
          series.status = "abandoned";
          this.revokeAllTokens(record, this.now());
          record.match.matchVersion += 1;
          record.match.updatedAt = this.now();
          await this.persist(record);
        }
        return this.lifecycleResultFor(record, input.side);
      }
      const observes = record.match.mode === "ai_vs_ai";
      if (
        observes
          ? !isHostSession(record, session)
          : this.isAiSide(record, input.side)
      )
        return {
          ok: false,
          error: safeError(
            "ai_session_forbidden",
            "Nur eine menschliche Session darf das Spiel beenden.",
          ),
        };
      if (record.match.status !== "active" || !record.gameState)
        return {
          ok: false,
          error: safeError("match_not_active", "Das Match ist nicht aktiv."),
          payload: this.safePayloadFor(record, input.side),
        };
      const failure = this.aiFailures.get(input.matchId);
      if (failure?.stateVersion !== record.gameState.stateVersion)
        return {
          ok: false,
          error: safeError(
            "ai_failure_not_current",
            "Für diesen Spielstand liegt kein Bot-Fehler vor.",
          ),
          payload: this.payloadFor(record, input.side),
        };
      if (series)
        series.status = input.continueSeries ? "between_games" : "abandoned";
      this.terminalizeLifecycle(
        record,
        "cancelled",
        "ai_failure",
        input.side,
      );
      await this.persist(record);
      return this.lifecycleResultFor(record, input.side);
    });
  }

  async recreateMatch(
    matchId: string,
    input: { side: Side; sessionToken: string; displayName?: string },
  ): Promise<LifecycleActionResult> {
    if (containsSeed(input)) return { ok: false, error: new MatchSeedError() };
    return this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticateForRecreate(
        record,
        input.side,
        input.sessionToken,
      );
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (record.match.status === "active") {
        return {
          ok: false,
          error: safeError(
            "match_active",
            "Ein aktives Match kann erst nach Aufgabe oder Spielende neu erstellt werden.",
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      if (
        (record.match.status === "cancelled" ||
          record.match.status === "abandoned" ||
          !isTerminalStatus(record.match.status)) &&
        !isHostSession(record, session)
      ) {
        return {
          ok: false,
          error: safeError(
            "host_required",
            "Nur der Host kann diese Lobby neu erstellen.",
          ),
          payload: this.safePayloadFor(record, input.side),
        };
      }

      if (record.privateSealedSolo) return {
        ok:false,error:safeError("sealed_start_already_created","Sealed-Begegnung wurde bereits gestartet."),
      };
      const recreateInput = this.recreateInputFor(
        record,
        session,
        input.displayName,
      );
      if (!isTerminalStatus(record.match.status))
        this.terminalizeLifecycle(record, "cancelled", "cancel", input.side);
      else this.revokeAllTokens(record, this.now());
      await this.persist(record);
      const newMatch = await this.createAdmittedMatch(
        recreateInput,
        record.lobbyPinVerifier,
      );
      return {
        ok: true,
        actorPayload: this.safePayloadFor(record, input.side),
        ...(record.sessions.some(
          (candidate) => candidate.side === opposite(input.side),
        )
          ? {
              opponentPayload: this.safePayloadFor(
                record,
                opposite(input.side),
              ),
            }
          : {}),
        newMatch,
      };
    });
  }

  // Read only. Chat never enters the action queue, persists a match or ticks its clock.
  async matchChatAccess(
    actor: { matchId: string; side: Side; sessionToken: string },
    peerToken?: string,
  ) {
    const record = await this.loadConnection(actor.matchId);
    if (!record || !allowsMatchChat(record)) return;
    const session = this.authenticate(record, actor.side, actor.sessionToken);
    if (!session) return;
    return {
      displayName: session.displayName,
      identityKind: identityKindForSide(record, session.side),
      peerAuthorized: Boolean(
        peerToken && this.authenticate(record, opposite(actor.side), peerToken),
      ),
    };
  }

  async sendLobbyChat(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    text: string;
  }): Promise<LobbyActionResult> {
    if (containsSeed(input)) return { ok: false, error: new MatchSeedError() };
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (
        !record.startLobby ||
        (record.match.status !== "ready_check" &&
          record.match.status !== "countdown")
      ) {
        return {
          ok: false,
          error: safeError(
            "lobby_not_available",
            "Der Lobbychat ist aktuell nicht verfügbar.",
          ),
        };
      }
      const text = input.text.trim().slice(0, 300);
      if (!text)
        return {
          ok: false,
          error: safeError(
            "chat_empty",
            "Leere Chatnachrichten werden nicht gesendet.",
          ),
          payload: this.lobbyPayloadFor(record, input.side),
        };

      const lastId = record.startLobby.chatMessages.at(-1)?.id ?? 0;
      record.startLobby.chatMessages = [
        ...record.startLobby.chatMessages.slice(-49),
        {
          id: lastId + 1,
          side: input.side,
          displayName: session.displayName,
          identityKind: identityKindForSide(record, session.side),
          sentAt: this.now(),
          text,
        },
      ];
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.persist(record);
      return this.lobbyResultFor(record, input.side);
    });
  }

  async activateLobbyCountdown(matchId: string): Promise<LobbyActionResult> {
    return this.updateAdmission.runWhenOpen(() =>
      this.activateAdmittedLobbyCountdown(matchId),
    );
  }

  private async activateAdmittedLobbyCountdown(
    matchId: string,
  ): Promise<LobbyActionResult> {
    return this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      if (!record.startLobby || record.match.status !== "countdown") {
        return {
          ok: false,
          error: safeError(
            "countdown_not_active",
            "Der Countdown läuft nicht.",
          ),
        };
      }
      if (
        new Date(record.startLobby.countdownEndsAt ?? "").getTime() >
        new Date(this.now()).getTime()
      ) {
        return {
          ok: false,
          error: safeError("countdown_not_due", "Der Countdown läuft noch."),
          payload: this.lobbyPayloadFor(
            record,
            record.sessions[0]?.side ?? "runner",
          ),
        };
      }
      if (!record.startLobby.hostReady || !record.startLobby.joinerReady) {
        this.clearCountdown(record);
        await this.persist(record);
        return {
          ok: false,
          error: safeError(
            "lobby_not_ready",
            "Beide Personen müssen bereit sein.",
          ),
          payload: this.lobbyPayloadFor(
            record,
            record.sessions[0]?.side ?? "runner",
          ),
        };
      }

      this.activateReadyLobby(record);
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.maybeRunAiAfterTransition(record);
      this.syncPlayerClock(record);
      await this.persist(record);
      return this.lobbyResultFor(
        record,
        record.sessions[0]?.side ?? "runner",
        true,
      );
    });
  }

  submitActionOffer(
    input: MatchActionSubmission & { sessionToken: string },
  ): Promise<SubmitActionResult> {
    return this.applySubmittedAction(input, (state, options) =>
      applyMatchActionOffer(state, input, options),
    );
  }

  submitAction(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    actionId: string;
    clientKnownStateVersion: number;
    clientKnownMatchVersion: number;
    idempotencyKey: string;
    selectedTargets?: Record<string, string>;
    selectedChoices?: Record<string, unknown>;
  }): Promise<SubmitActionResult> {
    const {
      sessionToken: _sessionToken,
      clientKnownMatchVersion: _version,
      ...action
    } = input;
    return this.applySubmittedAction(input, (state, options) =>
      applyAction(state, action, options),
    );
  }

  private applySubmittedAction(
    input: Omit<
      MatchActionSubmission,
      "actionId" | "selectedChoices" | "selectedTargets"
    > & {
      sessionToken: string;
    },
    apply: (state: GameState, options: ApplyActionOptions) => EngineResult,
  ): Promise<SubmitActionResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoadForAction(input.matchId, {
        side: input.side,
        idempotencyKey: input.idempotencyKey,
      });
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      if (record.match.matchInterruption || record.match.humanAiOfflineSince || this.humanAiConnectionClosing(record))
        return { ok: false, error: safeError("match_not_active", "Die Spielverbindung ist unterbrochen.") };
      if (this.isAiSide(record, input.side)) {
        return {
          ok: false,
          error: safeError(
            "ai_action_forbidden",
            "Die Beobachtersession darf keine Aktion für einen Computerspieler ausführen.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      if (!record.gameState)
        return {
          ok: false,
          error: safeError(
            "match_not_active",
            "Das Match wartet noch auf vollständige Deckauswahl.",
          ),
        };
      // A stored result is replayed after authentication, without executing a
      // new action or replacing it with a later lifecycle/clock rejection.
      const duplicate = record.actionReceipts.find(
        (receipt) =>
          receipt.side === input.side &&
          receipt.idempotencyKey === input.idempotencyKey,
      );
      if (duplicate) {
        if (!duplicate.accepted) {
          if (!duplicate.errorCode)
            return {
              ok: false,
              error: safeError(
                "invalid_action_receipt",
                "Die gespeicherte Aktionsquittung ist unvollständig.",
                record.gameState,
                input.side,
              ),
            };
          return {
            ok: false,
            receipt: duplicate,
            error: safeError(
              duplicate.errorCode,
              duplicate.errorCode === "stale_state"
                ? "Der Spielzustand ist veraltet."
                : "Diese Aktion ist nicht legal.",
              record.gameState,
              input.side,
            ),
            payload: this.payloadFor(record, input.side),
          };
        }
        return {
          ok: true,
          receipt: duplicate,
          actorPayload: this.payloadFor(record, input.side),
          opponentPayload: this.payloadFor(record, opposite(input.side)),
        };
      }

      if (record.match.status !== "active") {
        return {
          ok: false,
          error: safeError(
            "match_not_active",
            "Das Match ist noch nicht aktiv.",
          ),
        };
      }
      if (this.syncPlayerClock(record)) {
        await this.persistAction(record);
        return {
          ok: false,
          error: safeError(
            "time_expired",
            "Die Spielerzeit ist abgelaufen.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }

      if (
        input.clientKnownStateVersion !== record.gameState.stateVersion ||
        input.clientKnownMatchVersion !== record.match.matchVersion
      ) {
        const receipt = this.receiptFor(
          record,
          input.side,
          input.idempotencyKey,
          false,
          "stale_state",
        );
        record.actionReceipts.push(receipt);
        await this.persistAction(record);
        return {
          ok: false,
          receipt,
          error: safeError(
            "stale_state",
            "Der Spielzustand ist veraltet.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }

      const result = apply(record.gameState, {
        publicEventsMode: "latest",
        reinforcedWindowHold: this.windowHoldPolicy(record),
      });
      if (!result.ok) {
        const receipt = this.receiptFor(
          record,
          input.side,
          input.idempotencyKey,
          false,
          result.error.code,
        );
        record.actionReceipts.push(receipt);
        await this.persistAction(record);
        return {
          ok: false,
          receipt,
          error: safeError(
            result.error.code,
            "Diese Aktion ist nicht legal.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }

      const barrier = isHiddenInfoBarrier(result.event);
      record.stateSnapshots.push(
        this.snapshotFor(
          input.matchId,
          record.gameState,
          record.match.matchVersion,
          preActionStateSnapshotId(result.state.stateVersion),
          barrier,
        ),
      );
      advanceCardOrders(record, result.state);
      record.gameState = result.state;
      record.eventLog.push(
        toEventRecord(
          input.matchId,
          result.event,
          barrier,
          record.spectatorHistoryRevision ?? 0,
        ),
      );
      const receipt = {
        idempotencyKey: input.idempotencyKey,
        matchId: input.matchId,
        side: input.side,
        accepted: true,
        stateVersionBefore: result.event.stateVersionBefore,
        stateVersionAfter: result.event.stateVersionAfter,
        stateHashAfter: result.stateHash,
      };
      record.actionReceipts.push(receipt);
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      if (result.state.winner) {
        this.finalizeFinishedMatch(record);
      }
      // A new human action supersedes any voluntary reaction to the previous
      // state. A duplicate receipt returns above and cannot reopen the window.
      if (record.aiPlanRuntime) delete record.aiPlanRuntime.runnerWindowVersion;
      if (
        input.side === "runner" &&
        this.hasLateCorpCampaignScheduling(record) &&
        runnerPaidWindowForPacing(record.gameState)
      ) {
        if (record.match.aiPacingMode === "fast") {
          await this.runLateCorpCampaign(record, "apply");
        } else {
          record.aiPlanRuntime ??= {};
          record.aiPlanRuntime.runnerWindowVersion = record.gameState.stateVersion;
        }
      }
      await this.maybeRunAiAfterTransition(record);
      this.syncPlayerClock(record);
      await this.persistAction(record);
      const success: SubmitActionResult = {
        ok: true,
        receipt,
        actorPayload: this.payloadFor(record, input.side),
        opponentPayload: this.payloadFor(record, opposite(input.side)),
      };
      const publicEvent = result.publicEvents.at(-1);
      if (publicEvent) success.publicEvent = publicEvent;
      return success;
    });
  }

  async advanceAi(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    knownStateVersion?: number;
    knownMatchVersion?: number;
    mode?: "single_step" | "until_human" | "batch";
  }): Promise<AdvanceAiResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoadForAction(input.matchId, {
        side: input.side,
      });
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      if (record.match.matchInterruption || record.match.humanAiOfflineSince || this.humanAiConnectionClosing(record))
        return { ok: false, error: safeError("match_not_active", "Die Spielverbindung ist unterbrochen.") };
      if (this.isAiSide(record, input.side) && record.match.mode !== "ai_vs_ai")
        return {
          ok: false,
          error: safeError(
            "ai_session_forbidden",
            "Nur eine menschliche Session darf den Bot fortsetzen.",
          ),
        };
      if (record.match.mode === "ai_vs_ai" && !isHostSession(record, session))
        return {
          ok: false,
          error: safeError(
            "host_required",
            "Nur die Beobachtersession darf die Simulation fortsetzen.",
          ),
        };
      if (record.match.status !== "active" || !record.gameState)
        return {
          ok: false,
          error: safeError(
            "match_not_active",
            "Das Match ist noch nicht aktiv.",
          ),
        };
      if (this.syncPlayerClock(record)) {
        await this.persistAction(record);
        return {
          ok: false,
          error: safeError(
            "time_expired",
            "Die Spielerzeit ist abgelaufen.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      const activeAiSide = this.aiControllableSide(record);
      if (!activeAiSide) {
        return {
          ok: false,
          error: safeError(
            "ai_not_active",
            "Aktuell ist kein Computerspieler am Zug.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      if (
        input.knownStateVersion !== undefined &&
        input.knownStateVersion !== record.gameState.stateVersion
      ) {
        return {
          ok: false,
          error: safeError(
            "stale_state",
            "Der Spielzustand ist veraltet.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      if (
        input.knownMatchVersion !== undefined &&
        input.knownMatchVersion !== record.match.matchVersion
      ) {
        return {
          ok: false,
          error: safeError(
            "stale_match",
            "Der Matchzustand ist veraltet.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }

      const beforeEventCount = record.eventLog.length;
      const reaction = this.pendingRunnerWindow(record);
      const aiStepResult = reaction
        ? await this.runLateCorpCampaign(record, "apply")
        : (input.mode === "until_human" && record.match.mode !== "ai_vs_ai") ||
            (input.mode === "batch" && record.match.mode === "ai_vs_ai")
          ? await this.runAiUntilNextHuman(record)
          : await this.runAiStep(record);
      if (reaction && (aiStepResult.ok || aiStepResult.code === "ai_no_action")) {
        delete record.aiPlanRuntime!.runnerWindowVersion;
        if (!aiStepResult.ok) {
          // A declined opportunity completes the controller step only. There
          // is no engine command, event, time change of ownership or fake pass.
          record.match.matchVersion += 1;
          record.match.updatedAt = this.now();
          this.syncPlayerClock(record);
          await this.persistAction(record);
          return {
            ok: true,
            requesterPayload: this.payloadFor(record, input.side),
            opponentPayload: this.payloadFor(record, opposite(input.side)),
          };
        }
      }
      this.syncPlayerClock(record);

      if (!aiStepResult.ok && aiStepResult.code === "ai_decision_failed") {
        await this.persistAction(record);
        return {
          ok: false,
          error: {
            ...safeError(
              "ai_decision_failed",
              "Die Bot-Entscheidung ist fehlgeschlagen.",
              record.gameState,
              input.side,
            ),
            ...(aiStepResult.diagnosticCode
              ? { diagnosticCode: aiStepResult.diagnosticCode }
              : {}),
          },
          payload: this.payloadFor(record, input.side),
        };
      }
      if (
        !aiStepResult.ok &&
        aiStepResult.code === "ai_decision_action_not_legal"
      ) {
        await this.persistAction(record);
        return {
          ok: false,
          error: {
            ...safeError(
              "ai_decision_action_not_legal",
              "Der Bot wählte keine aktuell legale Aktion.",
              record.gameState,
              input.side,
            ),
            ...(aiStepResult.diagnosticCode ? { diagnosticCode: aiStepResult.diagnosticCode } : {}),
          },
          payload: this.payloadFor(record, input.side),
        };
      }
      if (
        !aiStepResult.ok &&
        aiStepResult.code === "ai_engine_action_rejected"
      ) {
        await this.persistAction(record);
        const engineErrorSuffix = aiStepResult.engineErrorCode
          ? ` (${aiStepResult.engineErrorCode})`
          : "";
        const error = safeError(
          "ai_engine_action_rejected",
          `Die vom Bot gewählte LegalAction wurde von der Engine abgelehnt${engineErrorSuffix}.`,
          record.gameState,
          input.side,
        );
        return {
          ok: false,
          error: {
            ...error,
            ...(aiStepResult.diagnosticCode
              ? { diagnosticCode: aiStepResult.diagnosticCode }
              : {}),
          },
          payload: this.payloadFor(record, input.side),
        };
      }
      if (!aiStepResult.ok && isAiDeckSnapshotErrorCode(aiStepResult.code)) {
        await this.persistAction(record);
        // A side payload would project icons from the invalid deck assignment.
        return {
          ok: false,
          error: safeError(
            aiStepResult.code,
            aiDeckSnapshotErrorMessage(aiStepResult.code),
            record.gameState,
            input.side,
          ),
        };
      }

      if (record.eventLog.length === beforeEventCount) {
        await this.persistAction(record);
        return {
          ok: false,
          error: safeError(
            "ai_no_action",
            "Der Bot konnte aktuell keine Aktion ausführen.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      }

      await this.persistAction(record);
      const result: AdvanceAiResult = {
        ok: true,
        requesterPayload: this.payloadFor(record, input.side),
        opponentPayload: this.payloadFor(record, opposite(input.side)),
      };
      const publicEvent = result.requesterPayload.playerView.publicEvents.at(-1);
      if (publicEvent) result.publicEvent = publicEvent;
      return result;
    });
  }

  async prepareAiDecisionDebug(input: {
    matchId: string;
    requesterSide: Side;
    sessionToken: string;
    knownStateVersion?: number;
    knownMatchVersion?: number;
  }): Promise<PrepareAiDecisionDebugResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId, {
        includeStateSnapshots: false,
      });
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(
        record,
        input.requesterSide,
        input.sessionToken,
      );
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (
        this.isAiSide(record, input.requesterSide) &&
        record.match.mode !== "ai_vs_ai"
      )
        return {
          ok: false,
          error: safeError(
            "ai_session_forbidden",
            "Nur eine menschliche Session darf die Bot-Diagnose anfordern.",
          ),
        };
      if (record.match.mode === "ai_vs_ai" && !isHostSession(record, session))
        return {
          ok: false,
          error: safeError(
            "host_required",
            "Nur die Beobachtersession darf die Bot-Diagnose anfordern.",
          ),
        };
      if (record.match.status !== "active" || !record.gameState)
        return {
          ok: false,
          error: safeError(
            "match_not_active",
            "Das Match ist noch nicht aktiv.",
          ),
        };
      const activeAiSide = this.aiControllableSide(record);
      if (!activeAiSide)
        return {
          ok: false,
          error: safeError(
            "ai_not_active",
            "Aktuell ist kein Computerspieler am Zug.",
            record.gameState,
            input.requesterSide,
          ),
        };
      if (
        input.knownStateVersion !== undefined &&
        input.knownStateVersion !== record.gameState.stateVersion
      )
        return {
          ok: false,
          error: safeError(
            "stale_state",
            "Der Spielzustand ist veraltet.",
            record.gameState,
            input.requesterSide,
          ),
        };
      if (
        input.knownMatchVersion !== undefined &&
        input.knownMatchVersion !== record.match.matchVersion
      )
        return {
          ok: false,
          error: safeError(
            "stale_match",
            "Der Matchzustand ist veraltet.",
            record.gameState,
            input.requesterSide,
          ),
        };

      const reaction = this.pendingRunnerWindow(record);
      const legalActions = structuredClone(
        currentSideOffers(record.gameState).bySide[activeAiSide],
      );
      if (reaction) {
        const ready = this.preparedAiDecisions.get(input.matchId);
        if (!ready?.lateRuntime || ready.stateVersion !== record.gameState.stateVersion) {
          const preview = await this.runLateCorpCampaign(record, "prepare");
          // Preparation and release load separate records. Carry the time
          // excluded during this calculation across that boundary.
          if (record.match.playerClock) await this.persist(record);
          if (record.gameState.winner)
            return {
              ok: false,
              error: safeError(
                "time_expired",
                "Die Spielerzeit ist abgelaufen.",
                record.gameState,
                input.requesterSide,
              ),
            };
          if (!preview.ok) {
            return {
              ok: false,
              error: safeError(
                preview.code,
                preview.code === "ai_no_action"
                  ? "Die KI verzichtet auf eine Reaktion."
                  : "Die KI-Reaktion konnte nicht vorbereitet werden.",
                record.gameState,
                input.requesterSide,
              ),
            };
          }
        }
      }
      if (legalActions.length === 0)
        return {
          ok: false,
          error: safeError(
            "ai_no_action",
            "Der Bot hat aktuell keine legalen Aktionen.",
            record.gameState,
            input.requesterSide,
          ),
        };
      const cached = this.preparedAiDecisions.get(record.match.matchId);
      let decision: AiDecision;
      if (
        cached &&
        cached.stateVersion === record.gameState.stateVersion &&
        cached.side === activeAiSide
      ) {
        decision = cached.decision;
      } else {
        this.preparedAiDecisions.delete(record.match.matchId);
        let aiInput: AiDecisionInputWithDeckCapabilities;
        try {
          aiInput = await this.buildMatchAiInput(
            record,
            record.gameState,
            activeAiSide,
          );
          this.restoreResidentPlanPortfolioFor(record, aiInput);
        } catch (error) {
          if (isAiDeckSnapshotRuntimeError(error))
            return {
              ok: false,
              error: safeError(
                error.code,
                aiDeckSnapshotErrorMessage(error.code),
                record.gameState,
                input.requesterSide,
              ),
            };
          throw error;
        }
        decision = await this.chooseMatchAiAction(
          record,
          aiInput,
          record.gameState,
        );
        this.preparedAiDecisions.set(record.match.matchId, {
          stateVersion: record.gameState.stateVersion,
          side: activeAiSide,
          decision,
          input: structuredClone(aiInput),
        });
        if (this.captureResidentPlanPortfolioFor(record, aiInput))
          await this.persist(record);
      }
      if (decision.selectionKind === "engine_randomized_ice_install_selection")
        return {
          ok: false,
          error: safeError(
            "ai_randomized_selection_requires_execution",
            "Die Engine wählt diese zufällige Auswahl erst beim Ausführen.",
            record.gameState,
            input.requesterSide,
          ),
        };
      const legalAction =
        decision.selectionKind === "engine_randomized_turn_plan_selection"
          ? legalActions.find(
              (action) =>
                action.actionId === decision.engineCommand.quote.candidates[0]?.actionId,
            )
          : decision.selectionKind === "engine_randomized_trace_bid_selection"
            ? decision.engineCommand.quote.legalAction
            : legalActionForAiDecision(decision, legalActions);
      if (!legalAction)
        return {
          ok: false,
          error: safeError(
            "ai_decision_action_not_legal",
            "Die vorbereitete Bot-Aktion ist nicht mehr legal.",
            record.gameState,
            input.requesterSide,
          ),
        };
      const safeDebug = sanitizeAiDecisionDebug(decision.decisionDebug);
      if (!safeDebug?.planFirstDecision)
        return {
          ok: false,
          error: safeError(
            "ai_debug_contract_missing",
            "Für die nächste Bot-Aktion liegt kein aktueller Plan-first-Diagnosevertrag vor.",
            record.gameState,
            input.requesterSide,
          ),
        };
      return {
        ok: true,
        prepared: {
          matchId: record.match.matchId,
          matchVersion: record.match.matchVersion,
          stateVersion: record.gameState.stateVersion,
          side: activeAiSide,
          preparedAt: this.now(),
          actionId: legalAction.actionId,
          actionType: legalAction.type,
          actionLabel: legalAction.label,
          detail: {
            ...aiDecisionTraceJson(
              safeDebug,
              activeAiSide,
              legalAction,
              "detailed",
            ),
            // This endpoint is an explicitly requested local developer
            // inspector, not a PlayerView, event, replay or normal preview.
            // It is intentionally scoped to the authenticated current match
            // session and never persisted in the event stream.
            aiPrivateHandPreview: developerAiPrivateHandPreview(
              record.gameState,
              activeAiSide,
              legalActions,
            ),
            ...(decision.selectionKind ===
            "engine_randomized_turn_plan_selection"
              ? {
                  engineTurnPlanSelection: {
                    status: "pending_engine_draw",
                    opportunityKey: decision.engineCommand.quote.opportunityKey,
                    candidateFamilies:
                      decision.engineCommand.quote.candidates.map(
                        (candidate) => ({
                          familyKey: candidate.familyKey,
                          lineId: candidate.lineId,
                          actionId: candidate.actionId,
                          weight: candidate.weight,
                        }),
                      ),
                  },
                }
              : {}),
            ...(decision.selectionKind ===
            "engine_randomized_trace_bid_selection"
              ? {
                  engineTraceBidSelection: {
                    status: "pending_engine_draw",
                    ...decision.engineCommand.quote.assessment,
                    weightedCandidates:
                      decision.engineCommand.quote.candidates.map(
                        (candidate) => ({ ...candidate }),
                      ),
                    rngPurpose: "engine.randomized_trace_bid_selection",
                  },
                }
              : {}),
          },
        },
      };
    });
  }

  async requestUndo(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    targetEventId: MatchEventId;
    clientKnownMatchVersion: number;
    reason?: string;
  }): Promise<UndoResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      if (record.match.matchInterruption || record.match.humanAiOfflineSince || this.humanAiConnectionClosing(record))
        return { ok: false, error: safeError("match_not_active", "Die Spielverbindung ist unterbrochen.") };
      if (record.match.status !== "active" || !record.gameState)
        return {
          ok: false,
          error: safeError(
            "match_not_active",
            "Undo ist aktuell nicht möglich.",
          ),
        };
      if (input.clientKnownMatchVersion !== record.match.matchVersion)
        return {
          ok: false,
          error: safeError(
            "stale_state",
            "Der Spielzustand ist veraltet.",
            record.gameState,
            input.side,
          ),
          payload: this.payloadFor(record, input.side),
        };
      const targetIndex = isMatchEventId(input.targetEventId)
        ? record.eventLog.findIndex(
            (event) => event.eventId === input.targetEventId,
          )
        : -1;
      if (targetIndex < 0)
        return {
          ok: false,
          error: safeError(
            "undo_not_available",
            "Undo ist aktuell nicht möglich.",
          ),
          payload: this.payloadFor(record, input.side),
        };
      const crossesHiddenInfoBarrier = record.eventLog
        .slice(targetIndex)
        .some((event) => event.hiddenInfoBarrier);
      if (crossesHiddenInfoBarrier && !this.allowHiddenInfoUndo) {
        const blockedSnapshot: UndoSnapshot = {
          undoRequestId: randomId("undo"),
          matchId: input.matchId,
          targetEventId: input.targetEventId,
          snapshotId: null,
          requestedBy: input.side,
          status: "blocked",
          hiddenInfoSafe: false,
        };
        record.undoSnapshots.push(blockedSnapshot);
        await this.persist(record);
        return {
          ok: false,
          error: safeError(
            "undo_blocked",
            "Undo ist nach verdeckter Information nicht möglich.",
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      const transition = record.eventLog[targetIndex]!.stateVersionAfter;
      const snapshot =
        transition > 0
          ? record.stateSnapshots.find(
              (candidate) =>
                candidate.snapshotId === preActionStateSnapshotId(transition),
            )
          : undefined;
      if (!snapshot)
        return {
          ok: false,
          error: safeError(
            "undo_not_available",
            "Undo ist aktuell nicht möglich.",
          ),
          payload: this.payloadFor(record, input.side),
        };
      const undoRequest: PendingUndoRequest = {
        undoRequestId: randomId("undo"),
        requestedBy: input.side,
        targetEventId: input.targetEventId,
        ...(input.reason ? { reason: input.reason.slice(0, 160) } : {}),
      };
      const undoSnapshot: UndoSnapshot = {
        undoRequestId: undoRequest.undoRequestId,
        matchId: input.matchId,
        targetEventId: input.targetEventId,
        snapshotId: snapshot.snapshotId,
        requestedBy: input.side,
        status: "requested",
        hiddenInfoSafe: !crossesHiddenInfoBarrier,
      };
      record.undoSnapshots.push(undoSnapshot);
      const opponentSide = opposite(input.side);

      if (this.isAiSide(record, opponentSide)) {
        delete record.pendingUndo;
        undoSnapshot.status = "accepted";
        const restored = this.applyAcceptedUndo(record, undoSnapshot);
        if (!restored)
          return {
            ok: false,
            error: safeError(
              "undo_not_available",
              "Undo ist aktuell nicht möglich.",
            ),
            payload: this.payloadFor(record, input.side),
          };
        record.match.matchVersion += 1;
        record.match.updatedAt = this.now();
        await this.persist(record, { rewound: true });
        return {
          ok: true,
          requesterPayload: this.payloadFor(record, input.side),
          opponentPayload: this.payloadFor(record, opponentSide),
          undoRequest,
        };
      }

      record.pendingUndo = undoRequest;
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.persist(record);
      return {
        ok: true,
        requesterPayload: this.payloadFor(record, input.side),
        opponentPayload: this.payloadFor(record, opponentSide),
        undoRequest,
      };
    });
  }

  async acceptUndo(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    undoRequestId: string;
  }): Promise<UndoResult> {
    return this.resolveUndo(input, "accepted");
  }

  async declineUndo(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    undoRequestId: string;
  }): Promise<UndoResult> {
    return this.resolveUndo(input, "declined");
  }

  async replayMatch(
    matchId: string,
  ): Promise<{ ok: boolean; finalStateHash: string; errors: string[] }> {
    const record = await this.mustLoad(matchId);
    if (!record)
      return { ok: false, finalStateHash: "", errors: ["Match not found."] };
    if (!record.gameState)
      return {
        ok: false,
        finalStateHash: "",
        errors: ["Match is not active."],
      };
    const initial = record.stateSnapshots.find(
      (snapshot) => snapshot.snapshotId === INITIAL_STATE_SNAPSHOT_ID,
    )?.gameState;
    if (!initial)
      return {
        ok: false,
        finalStateHash: hashState(record.gameState),
        errors: ["Initial snapshot missing."],
      };
    const replay = replayEvents(initial, record.gameState.eventLog);
    return {
      ok: replay.ok,
      finalStateHash: replay.actualFinalStateHash,
      errors: replay.errors,
    };
  }

  async listReplayIndex(): Promise<ReplayIndexEntry[]> {
    if (!this.storage.list) return [];
    const records = await this.storage.list();
    return records
      .filter((record) => Boolean(record.gameState))
      .map((record) => replayIndexEntryFor(record))
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }

  async listPublicReplayIndex(): Promise<ReplayIndexEntry[]> {
    const records = this.storage.listPublicMatchCandidates
      ? await this.storage.listPublicMatchCandidates()
      : this.storage.list
        ? await this.storage.list()
        : [];
    return records
      .filter(
        (record) =>
          publicReplayAccess(record.match) !== "private" &&
          isTerminalStatus(record.match.status) &&
          Boolean(record.gameState),
      )
      .map((record) => replayIndexEntryFor(record))
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }

  async listOpenMatches(): Promise<OpenMatchListEntry[]> {
    const records = this.storage.listOpenMatchCandidates
      ? await this.storage.listOpenMatchCandidates()
      : this.storage.list
        ? await this.storage.list()
        : [];
    const nowIso = this.now();
    const nowMs = Date.parse(nowIso);
    return records
      .filter(
        (record) =>
          record.match.mode === "human_vs_human" &&
          record.match.status === "pending" &&
          !record.match.hostReturnDeadline &&
          !record.match.series?.previousMatchId &&
          record.match.isPublic,
      )
      .map((record) => {
        const openJoinToken = this.openJoinToken(record);
        if (!openJoinToken) return undefined;
        const hostDisplayName =
          record.sessions[0]?.displayName?.trim() || "Teilnehmer A";
        const createdMs = Date.parse(record.match.createdAt);
        const ageSeconds =
          Number.isFinite(createdMs) && Number.isFinite(nowMs)
            ? Math.max(0, Math.floor((nowMs - createdMs) / 1000))
            : 0;
        return {
          ...(record.match.lobbyOptions
            ? { lobbyOptions: record.match.lobbyOptions }
            : {}),
          matchId: record.match.matchId,
          hostDisplayName,
          mode: "human_vs_human" as const,
          status: "pending" as const,
          createdAt: record.match.createdAt,
          ageSeconds,
        };
      })
      .filter((entry): entry is OpenMatchListEntry => Boolean(entry))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  async listAccountActiveMatches(
    bindings: readonly {
      matchId: string;
      participantSlot: ApiSeriesPlayerSlot;
    }[],
  ): Promise<ApiAccountActiveMatch[]> {
    const slots = new Map<string, ApiSeriesPlayerSlot>();
    for (const { matchId, participantSlot } of bindings) {
      // Resolve self-play in the same slot order as bindingsForMatch on rejoin.
      if (participantSlot === "player_a" || !slots.has(matchId))
        slots.set(matchId, participantSlot);
    }
    if (!slots.size) return [];
    const records = this.storage.listActiveMatchSummariesByMatchIds
      ? await this.storage.listActiveMatchSummariesByMatchIds([...slots.keys()])
      : await this.storage.list?.();
    if (!records) throw new Error("account_active_match_list_unavailable");
    const matches: ApiAccountActiveMatch[] = [];
    for (const record of records) {
      const { match } = record;
      const slot = slots.get(match.matchId);
      if (
        !slot ||
        !isAccountMatchStatus(match.status) ||
        this.hostTimedOut(match) ||
        match.participantIdentities?.[slot] !== "account" ||
        !accountMatchSession(record, slot)
      )
        continue;
      const interruption = humanAiInterruptionFor(match, this.now());
      const actorSide = accountMatchSession(record, slot)!.side;
      const genericInterruption = matchInterruptionFor(match.matchInterruption, this.now(), actorSide);
      matches.push({
        matchVersion: match.matchVersion,
        ...(slot === "player_a" &&
          match.mode === "human_vs_human" &&
          match.status === "pending" &&
          !isWaitingSeriesGame(match) &&
          record.sessions.length === 1 && { waitingForJoiner: true as const }),
        ...(genericInterruption && { matchInterruption: genericInterruption }),
        ...(match.matchResumePending && { matchResumePending: true as const }),
        matchId: match.matchId,
        status: match.status,
        isPublic: match.isPublic,
        matchMode: match.mode,
        participantNames: participantNamesForReplay(record),
        updatedAt: match.updatedAt,
        ...(interruption && { humanAiInterruption: interruption }),
      });
    }
    return matches.sort(
      (left, right) =>
        right.updatedAt.localeCompare(left.updatedAt) ||
        left.matchId.localeCompare(right.matchId),
    );
  }

  private publicMatchListStatus(
    record: PublicMatchListCandidate,
  ): PublicMatchListEntry["status"] | undefined {
    if (!record.match.isPublic || record.privateSealedOrigin) return undefined;
    if (
      record.match.mode === "human_vs_human" &&
      record.match.status === "pending" &&
      !record.match.hostReturnDeadline &&
      !record.match.series?.previousMatchId &&
      this.openJoinToken(record)
    )
      return "open";
    if (record.match.status === "active" && !humanAiInterruptionFor(record.match, this.now()) && !matchInterruptionHidden(record.match.matchInterruption, this.now())) return "active";
    if (isCompletedGameStatus(record.match.status) && record.hasGameState)
      return "finished";
    return undefined;
  }

  betaOverviewMatch(record: StoredMatch) {
    const { match } = record;
    if (!match.isPublic || record.privateSealedSolo) return undefined;
    const candidate = publicMatchListCandidateFor(record);
    const listed = this.publicMatchListStatus(candidate);
    const status: "pending" | "active" | "finished" | "cancelled" | undefined =
      listed === "open"
        ? "pending"
        : (listed ?? (match.status === "cancelled" ? "cancelled" : undefined));
    if (!status) return undefined;
    const aiSides = (["runner", "corp"] as const).filter(
      (side) => match.aiControllers?.[side]?.type === "ai",
    );
    const participants = (["player_a", "player_b"] as const).flatMap((slot) => {
      const session = accountMatchSession(record, slot);
      return session && !aiSides.includes(session.side)
        ? [
            {
              slot,
              sessionId: session.sessionId,
              displayName: session.displayName,
            },
          ]
        : [];
    });
    const winningSide =
      record.resultSnapshot?.winnerSide ??
      (candidate.winner === "corp" || candidate.winner === "runner"
        ? candidate.winner
        : undefined);
    return {
      status,
      participants,
      aiSides,
      winnerAi: winningSide && aiSides.includes(winningSide) ? winningSide : undefined,
      winner: winningSide && !aiSides.includes(winningSide)
        ? publicDisplayNameForSide(record, winningSide)
        : undefined,
    };
  }

  async listPublicMatches(): Promise<PublicMatchListEntry[]> {
    const candidates = this.storage.listPublicMatchSummaries
      ? await this.storage.listPublicMatchSummaries()
      : this.storage.list
        ? (await this.storage.list()).map(publicMatchListCandidateFor)
        : [];
    const records: PublicMatchListCandidate[] = [];
    for (const candidate of candidates) {
      if (!candidate.match.isPublic || candidate.privateSealedOrigin) continue;
      if (
        isCompletedGameStatus(candidate.match.status) &&
        !candidate.resultSnapshot
      ) {
        const current = await this.loadPersistedResultSnapshot(
          candidate.match.matchId,
        );
        if (current?.match.isPublic && !current.privateSealedSolo)
          records.push(publicMatchListCandidateFor(current));
      } else {
        records.push(candidate);
      }
    }
    return records
      .map((record): PublicMatchListEntry | undefined => {
        const status = this.publicMatchListStatus(record);
        if (!status) return undefined;

        const participantNames: ReplayIndexEntry["participantNames"] =
          record.match.randomSide === "pending"
            ? {}
            : participantNamesForReplay(record);
        if (
          !participantNames.runner &&
          (record.match.mode === "human_corp_vs_runner_ai" ||
            record.match.mode === "ai_vs_ai")
        ) {
          participantNames.runner = computerDisplayNameForSide(record.match, "runner");
        }
        if (
          !participantNames.corp &&
          (record.match.mode === "human_runner_vs_corp_ai" ||
            record.match.mode === "ai_vs_ai")
        ) {
          participantNames.corp = computerDisplayNameForSide(record.match, "corp");
        }
        const host = record.sessions[0];
        const deckMode = matchDeckMode(
          record.match,
          Boolean(record.privateSealedOrigin),
        );
        return {
          ...(deckMode ? { deckMode } : {}),
          ...(record.match.lobbyOptions
            ? { lobbyOptions: record.match.lobbyOptions }
            : {}),
          ...(status === "finished"
            ? { replayAccess: publicReplayAccess(record.match) }
            : spectatorSettingOf(record)),
          matchId: record.match.matchId,
          status,
          matchMode: record.match.mode,
          matchFormat: record.match.settings.matchFormat,
          ...(status === "open" ? {
            lobbyRules: {
              rulesFormatId: record.match.settings.rulesFormatId,
              traceRulesProfile: normalizeTraceRulesProfile(record.match.settings.traceRulesProfile),
              agendaPointsToWin: record.match.settings.agendaPointsToWin,
              playerClock: normalizePlayerClockConfig(record.match.settings.playerClock),
              ...(record.countdownSeconds ? {countdownSeconds: record.countdownSeconds} : {}),
              preselectedDecks: Boolean(record.preselectedDecks || record.hasGameState),
            },
          } : {}),
          cardPool: record.match.settings.cardPool ?? "originalset",
          createdAt: record.match.createdAt,
          updatedAt: record.match.updatedAt,
          participantNames,
          ...(status === "open" && host
            ? {
                hostDisplayName: host.displayName?.trim() || "Teilnehmer A",
                ...(isPortraitId(record.match.participantPortraits?.player_a)
                  ? { hostPortraitId: record.match.participantPortraits.player_a }
                  : {}),
                ...(record.match.randomSide === "pending"
                  ? {}
                  : {
                      hostSide: host.side,
                      availableSide: opposite(host.side),
                    }),
              }
            : {}),
          ...(record.match.series
            ? { seriesGamesPlanned: record.match.series.gamesPlanned }
            : {}),
          ...(record.resultSnapshot?.winner
            ? { winner: record.resultSnapshot.winner }
            : record.winner
              ? { winner: record.winner }
              : {}),
          ...(status === "finished" && record.resultSnapshot
            ? { result: record.resultSnapshot }
            : {}),
        };
      })
      .filter((entry): entry is PublicMatchListEntry => Boolean(entry))
      .sort(
        (left, right) =>
          publicMatchStatusPriority(left.status) -
            publicMatchStatusPriority(right.status) ||
          right.updatedAt.localeCompare(left.updatedAt) ||
          left.matchId.localeCompare(right.matchId),
      );
  }

  async loadPublicSpectatorView(
    matchId: string,
  ): Promise<
    | { ok: true; status: "active"; view: ApiSpectatorView }
    | { ok: true; status: "ended"; replayAvailable?: true }
    | { ok: true; status: "interrupted" }
    | { ok: false; error: SafeErrorPayload }
  > {
    // A spectator needs the current state and the visible event tail only.
    const record = this.storage.loadForConnection
      ? await this.storage.loadForConnection(matchId)
      : await this.mustLoad(matchId, { includeStateSnapshots: false });
    if (record?.match.isPublic && isTerminalStatus(record.match.status))
      return {
        ok: true,
        status: "ended",
        ...(record.gameState && publicReplayAccess(record.match) !== "private"
          ? { replayAvailable: true as const }
          : {}),
      };
    if (
      !record ||
      !record.match.isPublic ||
      record.match.spectatorsAllowed === false ||
      record.match.status !== "active" ||
      !record.gameState
    ) {
      return {
        ok: false,
        error: safeError(
          "not_found",
          "Dieses laufende öffentliche Spiel ist nicht verfügbar.",
        ),
      };
    }
    if (humanAiInterruptionFor(record.match, this.now()) || matchInterruptionHidden(record.match.matchInterruption, this.now())) return { ok: true, status: "interrupted" };
    const openHands = record.match.mode === "ai_vs_ai";
    const participantNames: ApiSpectatorView["participantNames"] = {};
    for (const side of ["runner", "corp"] as const) {
      const name = this.safeDisplayNameFor(record, side);
      if (name) participantNames[side] = name;
    }
    return {
      ok: true,
      status: "active",
      view: {
        matchId,
        mode: record.match.mode,
        stateVersion: record.gameState.stateVersion,
        openHands,
        historyRevision: record.spectatorHistoryRevision ?? 0,
        participantNames,
        aiSides: (["runner", "corp"] as const).filter((side) =>
          this.isAiSide(record, side),
        ),
        playerViews: openHands
          ? buildOpenHandPlayerViews(record.gameState)
          : buildSpectatorPlayerViews(record.gameState),
        publicEvents: visibleEventTail(record, spectatorEvent),
      },
    };
  }

  async listRecentGameResults(limit = 20): Promise<RecentGameResultEntry[]> {
    const candidates = this.storage.listResultSnapshotCandidates
      ? await this.storage.listResultSnapshotCandidates()
      : this.storage.list
        ? await this.storage.list()
        : [];
    const records = await this.ensurePersistedResultSnapshots(
      candidates.filter((record) => record.match.isPublic && !record.privateSealedSolo),
    );
    return recentGameResultEntriesFor(records, limit);
  }

  async listPersonalRecentGameResults(
    matchIds: readonly string[],
    limit = 20,
  ): Promise<RecentGameResultEntry[]> {
    const uniqueMatchIds = [...new Set(matchIds)];
    if (uniqueMatchIds.length === 0) return [];
    const candidates = this.storage.listResultSnapshotCandidatesByMatchIds
      ? await this.storage.listResultSnapshotCandidatesByMatchIds(
          uniqueMatchIds,
        )
      : this.storage.listResultSnapshotCandidates
        ? (await this.storage.listResultSnapshotCandidates()).filter((record) =>
            uniqueMatchIds.includes(record.match.matchId),
          )
        : this.storage.list
          ? (await this.storage.list()).filter((record) =>
              uniqueMatchIds.includes(record.match.matchId),
            )
          : [];
    const records = await this.ensurePersistedResultSnapshots(candidates);
    const unrated: RecentGameResultEntry[] = candidates.flatMap(record => {
      const reason = record.lifecycleResult?.reason;
      if (reason !== "match_aborted" && reason !== "match_offline_timeout") return [];
      return [{...recentDeckMode(record), entryType:"unrated", resultId: record.match.matchId, matchId:record.match.matchId, matchMode:record.match.mode, matchFormat:record.match.settings.matchFormat, finishedAt:record.lifecycleResult!.occurredAt, reason, participantNames:participantNamesForReplay(record)}];
    });
    return [...recentGameResultEntriesFor(records, limit, true), ...unrated]
      .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
      .slice(0, Math.max(1, Math.min(50, Math.floor(limit))));
  }

  async loadReplayDiagnostics(
    matchId: string,
    perspective: ReplayPerspective,
  ): Promise<
    { ok: true; replay: ReplayView } | { ok: false; error: SafeErrorPayload }
  > {
    const record = await this.mustLoad(matchId);
    if (!record)
      return {
        ok: false,
        error: safeError("not_found", "Dieses Replay ist nicht verfügbar."),
      };
    return this.buildReplay(record, perspective, true);
  }

  private buildReplay(
    record: StoredMatch,
    perspective: ReplayPerspective,
    openHands: boolean,
  ): { ok: true; replay: ReplayView } | { ok: false; error: SafeErrorPayload } {
    if (!record.gameState)
      return {
        ok: false,
        error: safeError("not_found", "Dieses Replay ist nicht verfügbar."),
      };
    if (!isReplayPerspective(perspective))
      return {
        ok: false,
        error: safeError("bad_request", "Die Replay-Perspektive ist ungültig."),
      };

    const checks = replayStateHashChecks(record);
    const metadata = replayIndexEntryFor(record, checks);
    const projectedEvents = openHands
      ? replayEventsForPerspective(record, perspective)
      : record.eventLog.map(event => spectatorEvent(event.publicPayload));
    const publicEvents = projectedEvents.map(chronicleEventWithoutAiDebug);
    const localAnalysis = openHands && perspective === "local_analysis";
    const timeline = projectedEvents.map((event, index) =>
      replayTimelineStepFor({
        event,
        index,
        perspective,
        stateHashAfter: record.eventLog[index]!.stateHashAfter,
        stateHashCheck: checks.byEventId[event.eventId] ?? {
          ok: false,
          expected: record.eventLog[index]!.stateHashAfter,
          reason: "state_hash_check_missing",
          randomDrawCounters: [],
        },
      }),
    );
    const replay: ReplayView = {
      openHands,
      replayId: metadata.replayId,
      matchId: metadata.matchId,
      perspective,
      metadata,
      publicEvents,
      timeline,
      frames: isTerminalStatus(record.match.status)
        ? replayAnalysisFrames(record, openHands)
        : [],
      replayErrors: checks.errors,
      randomDrawRecords: openHands ? replayRandomDrawEntries(record) : [],
      exploitSuggestions: replayExploitSuggestions(timeline),
      localAnalysis,
    };
    return { ok: true, replay };
  }

  async loadMatchDeckPerformanceBinding(
    matchId: string,
    side: Side,
    access: ReplayAccessInput,
  ): Promise<MatchDeckPerformanceBinding | undefined> {
    const record = this.storage.loadForConnection
      ? await this.storage.loadForConnection(matchId)
      : await this.mustLoad(matchId, { includeStateSnapshots: false });
    if (
      !record?.gameState ||
      !isCompletedGameStatus(record.match.status) ||
      !record.match.isPublic && !this.replayParticipant(record, access)
    )
      return undefined;

    const { match, gameState, resultSnapshot: result } = record;
    if (
      !result ||
      match.matchId !== matchId ||
      gameState.matchId !== matchId ||
      result.matchId !== matchId ||
      result.matchStatus !== match.status ||
      result.finalStateHash !== hashState(gameState)
    )
      return undefined;
    const controller = this.isAiSide(record, side) ? "ai" : "human";
    const slot = match.deckSetup.assignment?.[`${side}Player`];
    const snapshot = slot ? assignedDeckSnapshot(record, side) : undefined;
    if (
      !snapshot ||
      snapshot.side !== side ||
      match.deckSetup[`${side}SnapshotId`] !== snapshot.deckSnapshotId ||
      gameState.deckMetadata?.[side].deckHash !== snapshot.deckHash
    )
      return { controller };
    const id = snapshot.sourceDeckId;
    const listHash = performanceListHash(snapshot);
    const origin = this.storage.loadPerformanceDeckVersions?.(matchId)?.[side];
    if (origin && (origin.id !== id || origin.listHash !== listHash))
      return { controller };

    return {
      controller,
      game: {
        matchId,
        seed: gameState.seed,
        finalHash: result.finalStateHash,
        status: match.status === "finished" ? "finished" : "interrupted",
        side,
        id,
        listHash,
        version: origin?.version ?? snapshot.deckVersion,
        snapshot: snapshot.deckSnapshotId,
        deckHash: snapshot.deckHash,
      },
    };
  }

  private replayParticipant(record: StoredMatch, access: ReplayAccessInput) {
    return access.participantAccount === true || !!(
      access.side && access.sessionToken &&
      this.authenticateForRecreate(record, access.side, access.sessionToken)
    );
  }

  async loadReplayView(
    matchId: string,
    perspective: ReplayPerspective,
    access: ReplayAccessInput = {},
    operation: "view" | "download" = "view",
  ): Promise<
    { ok: true; replay: ReplayView } | { ok: false; error: SafeErrorPayload }
  > {
    const record = await this.mustLoad(matchId);
    if (
      !record ||
      !record.gameState ||
      !isTerminalStatus(record.match.status)
    ) {
      return {
        ok: false,
        error: safeError("not_found", "Dieses Replay ist nicht verfügbar."),
      };
    }
    const participant = this.replayParticipant(record, access);
    const sharing = publicReplayAccess(record.match);
    if (
      !participant &&
      (sharing === "private" ||
        (operation === "download" && sharing !== "download"))
    ) {
      return {
        ok: false,
        error: safeError("not_found", "Dieses Replay ist nicht verfügbar."),
      };
    }
    return this.buildReplay(record, perspective, participant);
  }

  async exportReplayDiagnostics(
    matchId: string,
    perspective: ReplayPerspective,
  ): Promise<
    | { ok: true; artifact: ReplayExportArtifact }
    | { ok: false; error: SafeErrorPayload }
  > {
    if (perspective === "local_analysis") {
      return {
        ok: false,
        error: safeError(
          "bad_request",
          "Die lokale Analyseperspektive ist nur in der lokalen Replay-Ansicht verfügbar.",
        ),
      };
    }
    const loaded = await this.loadReplayDiagnostics(matchId, perspective);
    if (!loaded.ok) return loaded;
    return {
      ok: true,
      artifact: {
        version: "1.5.0",
        exportedAt: this.now(),
        baseline: loaded.replay.metadata.baseline,
        perspective,
        replay: loaded.replay,
      },
    };
  }

  async exportReplay(
    matchId: string,
    perspective: ReplayPerspective,
    access: ReplayAccessInput = {},
  ): Promise<
    | { ok: true; artifact: ReplayExportArtifact }
    | { ok: false; error: SafeErrorPayload }
  > {
    if (perspective === "local_analysis") {
      return {
        ok: false,
        error: safeError(
          "bad_request",
          "Die lokale Analyseperspektive ist nur in der lokalen Replay-Ansicht verfügbar.",
        ),
      };
    }
    const loaded = await this.loadReplayView(matchId, perspective, access, "download");
    if (!loaded.ok) return loaded;
    return {
      ok: true,
      artifact: {
        version: "1.5.0",
        exportedAt: this.now(),
        baseline: loaded.replay.metadata.baseline,
        perspective,
        replay: loaded.replay,
      },
    };
  }

  async exportGamebook(
    matchId: string,
    access: ReplayAccessInput = {},
    locale: GamebookLocale = "en",
  ): Promise<
    | { ok: true; artifact: GamebookExportArtifact }
    | { ok: false; error: SafeErrorPayload }
  > {
    const record = await this.mustLoad(matchId);
    if (!record || !record.gameState || !isTerminalStatus(record.match.status))
      return {
        ok: false,
        error: safeError(
          "not_found",
          "Dieses Spielprotokoll ist nicht verfügbar.",
        ),
      };
    const participant = this.replayParticipant(record, access);
    if (!participant && publicReplayAccess(record.match) !== "download")
      return {
        ok: false,
        error: safeError("not_found", "Dieses Spielprotokoll ist nicht verfügbar."),
      };
    return {
      ok: true,
      artifact: {
        version: "gamebook-v1",
        exportedAt: this.now(),
        locale,
        markdown: renderGamebook(
          {
            publicOnly: !participant,
            gameState: record.gameState,
            stateSnapshots: record.stateSnapshots,
            participantNames: {
              runner: publicDisplayNameForSide(record, "runner"),
              corp: publicDisplayNameForSide(record, "corp"),
            },
            result: record.resultSnapshot ?? matchResultSnapshotFor(record),
          },
          locale,
        ),
      },
    };
  }

  async betaRunningMatchCounts(): Promise<
    { aiMatches: number; humanMatches: number } | undefined
  > {
    if (this.storage.betaRunningMatchCounts)
      return this.storage.betaRunningMatchCounts();
    const records = await this.storage.list?.();
    if (!records) return undefined;
    const active = records.filter(({ match }) => match.status === "active");
    return {
      aiMatches: active.filter(({ match }) => match.mode !== "human_vs_human")
        .length,
      humanMatches: active.filter(
        ({ match }) => match.mode === "human_vs_human",
      ).length,
    };
  }

  async overviewMatchRecord(matchId: string): Promise<StoredMatch | undefined> {
    return (
      (await this.storage.loadForConnection?.(matchId)) ??
      (await this.storage.load(matchId, { includeStateSnapshots: false }))
    );
  }

  async betaMatchMetadata(matchId: string): Promise<
    | {
        status: MatchStatus;
        mode: MatchMode;
        holdUntil?: number;
        stored?: boolean;
        resumePending?: boolean;
        reason?: StoredMatchInterruption["reason"];
      }
    | undefined
  > {
    const match =
      (await this.storage.listActiveMatchSummariesByMatchIds?.([matchId]))?.[0]
        ?.match ??
      (await this.storage.loadForConnection?.(matchId))?.match ??
      (await this.storage.load(matchId, { includeStateSnapshots: false }))
        ?.match;
    if (!match) return undefined;
    const deadlines = [
      match.hostReturnDeadline,
      match.seriesJoinDeadline,
      match.seriesInactivityDeadline,
      match.series?.offlineDeadline,
    ]
      .flatMap((date) => (date ? [Date.parse(date)] : []))
      .filter(Number.isFinite);
    return {
      status: match.status,
      mode: match.mode,
      ...(match.matchInterruption?.hiddenPublished && {stored: match.matchInterruption.storage === "saved", reason: match.matchInterruption.reason}),
      ...(match.matchResumePending && {resumePending: true}),
      ...(deadlines.length ? { holdUntil: Math.max(...deadlines) } : {}),
    };
  }

  async loadForTest(matchId: string): Promise<StoredMatch | undefined> {
    return this.storage.load(matchId);
  }

  async storageHealth(): Promise<StorageHealth> {
    if (this.storage.health) return this.storage.health();
    return { ok: true, kind: "memory" };
  }

  async backupStorageForTest(
    reason?: BackupManifest["reason"],
  ): Promise<{ backupDir: string; manifest: BackupManifest }> {
    if (!this.storage.backup) throw new Error("storage_backup_unavailable");
    return this.storage.backup(reason);
  }

  async storageMaintenanceSummary(): Promise<
    StorageMaintenanceSummary | undefined
  > {
    return this.storage.maintenanceSummary?.();
  }

  prepareUpdate(owner: string) {
    return this.updateAdmission.prepare(
      owner,
      async () => { const summary=await this.storageMaintenanceSummary(); return summary?.activeForUpdateCount ?? summary?.nonTerminalCount; },
    );
  }

  // Only the Linux supervisor may hold admission across non-terminal games.
  // The launcher keeps its original, stricter contract.
  prepareWebUpdate(owner: string) {
    return this.updateAdmission.prepare(
      owner,
      async () => { const summary=await this.storageMaintenanceSummary(); return summary?.activeForUpdateCount ?? summary?.nonTerminalCount; },
      30_000,
      true,
    );
  }

  cancelPreparedUpdate(owner: string): void {
    this.updateAdmission.cancel(owner);
  }

  async storageMaintenanceMatches(
    filters?: StorageMaintenanceMatchFilters,
  ): Promise<StorageMaintenanceMatchEntry[] | undefined> {
    return this.storage.maintenanceMatches?.(filters);
  }

  async storageMaintenanceMatchDetail(
    matchId: string,
  ): Promise<StorageMaintenanceMatchDetail | undefined> {
    return this.storage.maintenanceMatchDetail?.(matchId);
  }

  async storageMaintenanceAiDecisionTraceMatches(): Promise<
    StorageMaintenanceAiDecisionTraceMatchEntry[] | undefined
  > {
    return this.storage.maintenanceAiDecisionTraceMatches?.();
  }

  async storageMaintenanceAiDecisionTraceIndex(
    matchId: string,
    filters?: { afterDecisionIndex?: number },
  ): Promise<StorageMaintenanceAiDecisionTraceIndexEntry[] | undefined> {
    return this.storage.maintenanceAiDecisionTraceIndex?.(matchId, filters);
  }

  async storageMaintenanceAiDecisionTraceDetail(
    matchId: string,
    decisionIndex: number,
  ): Promise<StorageMaintenanceAiDecisionTraceDetail | undefined> {
    return this.storage.maintenanceAiDecisionTraceDetail?.(
      matchId,
      decisionIndex,
    );
  }

  async storageMaintenanceMatchAnalysis(
    matchId: string,
    filters?: StorageMaintenanceMatchAnalysisFilters,
  ): Promise<StorageMaintenanceMatchAnalysisBundle | undefined> {
    return this.storage.maintenanceMatchAnalysis?.(matchId, filters);
  }

  /**
   * Freeze a dialog position without advancing the engine, match or clock. Only
   * the reporting handler may consume the returned private evidence.
   */
  async preparePrivateDiagnosticCapture(input: PrivateDiagnosticSeat & {
    stateVersion: number;
    matchVersion: number;
    incidentReference?: IssueReference;
  }) {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.storage.load(input.matchId);
      if (!record?.gameState || record.match.matchVersion !== input.matchVersion ||
        record.gameState.stateVersion !== input.stateVersion) return undefined;
      const slot = await this.privateDiagnosticSeatSlot(record, input);
      if (!slot) return undefined;
      const forSlot = (capture: ReturnType<PrivateDiagnosticCaptureStore["capture"]>) =>
        capture && { ...capture, slot };
      if (input.incidentReference) {
        const captured = this.diagnosticCaptures.withRetainedInitial(record, input.incidentReference);
        if (captured) return forSlot(captured);
      }
      const historicalFailure = record.aiDecisionTraces?.slice().reverse().find((trace) =>
        trace.schemaVersion === "ai-decision-failure-attempt-v1" &&
        trace.stateVersion === record.gameState.stateVersion &&
        trace.eventId === record.eventLog.at(-1)?.eventId &&
        (!input.incidentReference || trace.traceJson.incidentReference === input.incidentReference));
      const referenceValue = historicalFailure?.traceJson.incidentReference;
      if (isIssueReference(referenceValue)) {
        const previous = this.diagnosticCaptures.withRetainedInitial(record, referenceValue);
        if (previous) return forSlot(previous);
      }
      const immediateFailure =
        historicalFailure?.matchVersion === record.match.matchVersion ? historicalFailure : undefined;
      // Generation/version must be exact for a recovery based only on disk.
      // An existing in-process incident can survive harmless reconnects because
      // the reference is still bound to the exact original event prefix.
      if (input.incidentReference && !immediateFailure) return undefined;
      const engineEvidence = recordValue(recordValue(immediateFailure?.traceJson.historicalAudit)?.engineEvidence);
      const verifiedFailure =
        engineEvidence?.stateHash === hashState(record.gameState) ? immediateFailure : undefined;
      if (input.incidentReference && !verifiedFailure) return undefined;
      const capturedReference = verifiedFailure && isIssueReference(referenceValue) ? referenceValue : undefined;
      const errorClass = recordValue(verifiedFailure?.traceJson.attempt)?.phase === "apply"
        ? (verifiedFailure?.traceJson.privateDiagnosticErrorClass === "ai_decision_action_not_legal"
          ? "ai_decision_action_not_legal" : "ai_engine_action_rejected")
        : verifiedFailure ? "ai_decision_failed" : undefined;
      return forSlot(this.diagnosticCaptures.capture(
        record, input.side, verifiedFailure?.createdAt ?? this.now(),
        capturedReference, verifiedFailure, errorClass,
      ));
    });
  }

  async revalidatePrivateDiagnosticCapture(
    input: PrivateDiagnosticSeat & { reference: IssueReference },
    onValidated?: (capture: DiagnosticCapturedPosition & { slot: SeriesPlayerSlot }) => void,
  ) {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.storage.load(input.matchId, { includeStateSnapshots: false });
      if (!record?.gameState) return undefined;
      const slot = await this.privateDiagnosticSeatSlot(record, input);
      if (!slot) return undefined;
      const captured = this.diagnosticCaptures.byReference(record, input.reference);
      if (!captured) return undefined;
      const result = { ...captured, slot };
      // Begin an already authorised handoff before a queued game mutation can
      // invalidate the capture; the network/storage promise is not awaited here.
      onValidated?.(result);
      return result;
    });
  }

  /** Public allowlist only; never return the private capture at the reporter callsite. */
  privateDiagnosticFailureContext(matchId: string, diagnosticCode?: string) {
    if (!diagnosticCode) return undefined;
    const captured = this.diagnosticCaptures.failureReference(matchId, diagnosticCode);
    if (!captured) return undefined;
    const { reference, capturedAt, mode, side, turn, phase, stateVersion, matchVersion, lastPublicAction, errorClass } = captured;
    return {
      reference,
      facts: {
        occurredAt: capturedAt,
        mode, side, phase, stateVersion, matchVersion,
        ...(turn === undefined ? {} : { turn }),
        ...(lastPublicAction ? { lastPublicAction } : {}),
        ...(errorClass ? { errorClass } : {}),
      },
    };
  }

  private async privateDiagnosticSeatSlot(record: StoredMatch, input: PrivateDiagnosticSeat) {
    const session = this.authenticate(record, input.side, input.sessionToken);
    if (!session || this.isAiSide(record, input.side)) return undefined;
    const slot = playerSlotForSession(record, session);
    return !input.resolveAccountSlot || await input.resolveAccountSlot() === slot ? slot : undefined;
  }

  async storageMaintenancePrivateReplayProof(matchId: string) {
    return this.withMatchLock(matchId, async () => {
      const record = await this.storage.load(matchId);
      return record ? maintenancePrivateReplayProof(record) : undefined;
    });
  }

  async storageMaintenanceCurrentAiInput(matchId: string) {
    const record = await this.storage.load(matchId, {
      includeStateSnapshots: false,
    });
    if (!record?.gameState) return undefined;
    const state = record.gameState;
    const side = this.aiControllableSide(record);
    const context = {
      schemaVersion: "netgrid-current-ai-input-v1",
      provenance: "current_persisted_state",
      matchId,
      stateVersion: state.stateVersion,
      stateHash: hashState(state),
      matchVersion: record.match.matchVersion,
    };
    if (!side || !this.isAiSide(record, side))
      return { ...context, status: "unavailable", reason: "no_active_ai" };
    try {
      const ownDeckSnapshot = recordAiDeckSnapshot(
        record,
        side,
        this.buildAiDecisionInput,
      );
      const controller = record.match.aiControllers?.[side];
      const input = this.buildAiDecisionInput(state, side, {
        difficulty: controller?.difficulty ?? "normal",
        profileId:
          controller?.profileId ??
          `${side}-server-ai-v0.9-${controller?.difficulty ?? "normal"}`,
        decisionId: `${matchId}:${state.stateVersion}:${side}`,
        actionNumber: state.stateVersion,
        ownDeckSnapshot,
        expectedDeckSnapshot: aiDeckSnapshotExpectationFor(record, side),
      });
      return {
        ...context,
        status: "available",
        actor: side,
        input: this.withCampaignScheduling(record, input),
        runtime: exportAiRuntimeCheckpoint(
          input,
          requiredCheckpointDeckSnapshotId(input),
        ),
        persistedPortfolio:
          record.aiPlanRuntime?.residentPlanPortfolioBySide?.[side],
      };
    } catch (error) {
      return {
        ...context,
        status: "failed",
        actor: side,
        phase: "input",
        ...structuredAiDecisionFailure(error),
      };
    }
  }

  async storageMaintenanceDecisionAnalysis(
    matchId: string,
    decisionIndex: number,
    probeActions?: unknown,
  ): Promise<Record<string, unknown> | undefined> {
    const source = await this.storage.maintenanceDecisionAnalysisSource?.(
      matchId,
      decisionIndex,
    );
    if (!source) return undefined;
    const audit = historicalAuditFromTrace(source.trace.detail);
    const diagnostics = {
      warnings: [] as string[],
      unavailableSections: [] as string[],
    };
    const unavailableAudit = unavailableHistoricalAudit();
    const turnPlanningAudit = turnPlanningAuditFromTrace(source.trace.detail);
    const deckConsumerAudit = deckConsumerAuditFromCheckpointCapture(
      audit?.checkpointCapture,
    );
    const checkpointReplay = decisionCheckpointReplayArtifact(
      matchId,
      source,
      audit,
    );
    const beliefState = audit?.beliefState;
    const ownDeckSnapshot = source.ownDeckSnapshot;
    if (!audit) {
      diagnostics.unavailableSections.push(
        "historicalLegalActions",
        "engineEvidence",
        "analysisSnapshot",
        "runAndEncounterProjection",
      );
    }
    if (!beliefState) diagnostics.unavailableSections.push("beliefState");
    if (turnPlanningAudit.provenance === "unavailable")
      diagnostics.unavailableSections.push("turnPlanningAudit");
    if (deckConsumerAudit.provenance === "unavailable")
      diagnostics.unavailableSections.push("deckConsumerAudit");
    if (!audit?.checkpointCapture)
      diagnostics.unavailableSections.push("checkpointCapture");
    if (checkpointReplay.provenance === "unavailable")
      diagnostics.unavailableSections.push("checkpointReplay");
    if (
      checkpointReplay.provenance ===
        "reconstructed_from_persisted_decision_sources" &&
      checkpointReplay.decisionLocalEngineQuotes.availability === "unavailable"
    )
      diagnostics.unavailableSections.push("decisionLocalEngineQuotes");
    if (ownDeckSnapshot.provenance === "unavailable")
      diagnostics.unavailableSections.push("ownDeckSnapshot");
    if (
      ownDeckSnapshot.provenance === "persisted" &&
      ownDeckSnapshot.zoneBalance?.provenance === "unavailable"
    )
      diagnostics.unavailableSections.push("ownDeckZoneBalance");
    return {
      schemaVersion: "netgrid-decision-analysis-context-v4",
      decision: source.trace,
      aiTrace: source.trace,
      surroundingEvents: source.surroundingEvents,
      audit: audit ?? unavailableAudit,
      checkpointCapture: audit?.checkpointCapture ?? {
        schemaVersion: "netgrid-ai-decision-checkpoint-capture-v2",
        provenance: "unavailable",
        reason: "historical_checkpoint_capture_not_persisted",
      },
      checkpointReplay,
      ...(probeActions === undefined
        ? {}
        : {
            engineProbe:
              checkpointReplay.provenance ===
                "reconstructed_from_persisted_decision_sources" &&
              source.checkpointReplayContext
                ? probeHistoricalEngineState({
                    state: source.checkpointReplayContext.state,
                    expectedStateHash: checkpointReplay.stateHash,
                    actor: checkpointReplay.actor,
                    actions: probeActions,
                  })
                : {
                    schemaVersion: "netgrid-historical-engine-probe-v1",
                    status: "unavailable",
                    reason:
                      checkpointReplay.provenance === "unavailable"
                        ? checkpointReplay.reason
                        : "historical_checkpoint_binding_unavailable",
                  },
          }),
      beliefState: beliefState ?? {
        schemaVersion: "netgrid-ai-belief-capture-v1",
        provenance: "unavailable",
        reason: "historical_belief_capture_not_persisted",
      },
      turnPlanningAudit,
      deckConsumerAudit,
      ownDeckSnapshot,
      provenance: {
        persisted: audit
          ? [
              "decisionTrace",
              "historicalDecisionAudit",
              ...(audit.checkpointCapture ? ["checkpointCapture"] : []),
              ...(beliefState ? ["beliefState"] : []),
              ...(turnPlanningAudit.provenance === "persisted_at_decision"
                ? ["turnPlanningAudit"]
                : []),
              ...(deckConsumerAudit.provenance === "persisted_at_decision"
                ? ["deckConsumerAudit"]
                : []),
              ...(ownDeckSnapshot.provenance === "persisted"
                ? ["ownDeckSnapshot"]
                : []),
              "surroundingEvents",
            ]
          : [
              "decisionTrace",
              ...(ownDeckSnapshot.provenance === "persisted"
                ? ["ownDeckSnapshot"]
                : []),
              ...(turnPlanningAudit.provenance === "persisted_at_decision"
                ? ["turnPlanningAudit"]
                : []),
              ...(deckConsumerAudit.provenance === "persisted_at_decision"
                ? ["deckConsumerAudit"]
                : []),
              "surroundingEvents",
            ],
        reconstructed: [
          ...(checkpointReplay.provenance ===
          "reconstructed_from_persisted_decision_sources"
            ? ["checkpointReplay", "decisionLocalEngineQuotes"]
            : []),
          ...(ownDeckSnapshot.provenance === "persisted" &&
          ownDeckSnapshot.zoneBalance?.provenance === "reconstructed"
            ? ["ownDeckZoneBalance"]
            : []),
        ],
      },
      diagnostics,
    };
  }

  async enableStorageMaintenanceAiDecisionTrace(
    matchId: string,
    mode: Exclude<AiDecisionTraceMode, "off"> = "detailed",
  ): Promise<StorageMaintenanceAiDecisionTraceMatchEntry | undefined> {
    return this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (!record) return undefined;
      if (
        !record.match.aiControllers ||
        Object.keys(record.match.aiControllers).length === 0
      )
        throw new Error("ai_trace_match_has_no_ai");
      if (isTerminalStatus(record.match.status))
        throw new Error("ai_trace_match_terminal");
      const now = this.now();
      record.match.aiTraceMode = mode;
      record.match.updatedAt = now;
      await this.persist(record);
      const matches = await this.storageMaintenanceAiDecisionTraceMatches();
      return (
        matches?.find((match) => match.matchId === matchId) ?? {
          matchId,
          status: record.match.status,
          mode: record.match.mode,
          aiTraceMode: mode,
          traceCount: record.aiDecisionTraces?.length ?? 0,
          createdAt: record.match.createdAt,
          updatedAt: record.match.updatedAt,
        }
      );
    });
  }

  async storageMaintenanceCleanupPreview(
    filters: StorageMaintenanceCleanupFilters,
  ): Promise<StorageMaintenanceCleanupPreview | undefined> {
    return this.storage.maintenanceCleanupPreview?.(filters);
  }

  async storageMaintenanceCleanupApply(
    input: StorageMaintenanceCleanupApplyInput,
  ): Promise<StorageMaintenanceCleanupApplyResult | undefined> {
    const apply = this.storage.maintenanceCleanupApply?.bind(this.storage);
    if (!apply) return undefined;
    const preview = await this.storage.maintenanceCleanupPreview?.(
      input.filters,
    );
    if (!preview) throw new Error("maintenance_cleanup_preview_unavailable");
    const matchIds = [
      ...new Set(preview.matches.map((match) => match.matchId)),
    ].sort();
    return this.updateAdmission.run(() =>
      this.withAdmittedMatchLocks(matchIds, async () => {
        const result = await apply(input);
        for (const matchId of result.deletedMatchIds)
          this.releaseAiRuntimeFor(matchId);
        return result;
      }),
    );
  }

  async storageMaintenanceCleanupPolicy(): Promise<
    StorageMaintenanceCleanupPolicy | undefined
  > {
    return this.storage.maintenanceCleanupPolicy?.();
  }

  async setStorageMaintenanceCleanupPolicy(
    policy: StorageMaintenanceCleanupPolicyInput,
  ): Promise<StorageMaintenanceCleanupPolicy | undefined> {
    return this.storage.setMaintenanceCleanupPolicy?.(policy);
  }

  async runStorageMaintenanceCleanupPolicy(): Promise<
    StorageMaintenanceCleanupPolicyRunResult | undefined
  > {
    const result = await this.storage.runMaintenanceCleanupPolicy?.();
    for (const matchId of result?.applyResult?.deletedMatchIds ?? [])
      this.releaseAiRuntimeFor(matchId);
    return result;
  }

  async storageMaintenanceCompactSnapshots(): Promise<
    StorageMaintenanceSnapshotCompactionResult | undefined
  > {
    return this.storage.maintenanceCompactSnapshots?.();
  }

  async storageMaintenanceOptimize(): Promise<
    StorageMaintenanceOptimizeResult | undefined
  > {
    return this.storage.maintenanceOptimize?.();
  }

  async storageMaintenanceSetRetentionProtection(
    matchId: string,
    protectedValue: boolean,
  ): Promise<StorageMaintenanceMatchDetail | undefined> {
    return this.storage.maintenanceSetRetentionProtection?.(
      matchId,
      protectedValue,
    );
  }

  async issueMaintenanceRecoveryAccess(
    matchId: string,
    input: { side: Side; displayName?: string },
  ): Promise<MaintenanceRecoveryAccessResult | { error: SafeErrorPayload }> {
    if (containsSeed(input)) return { error: new MatchSeedError() };
    return this.withMatchLock(matchId, async () => {
      const record = await this.mustLoad(matchId);
      if (!record)
        return {
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      if (isTerminalStatus(record.match.status))
        return {
          error: safeError(
            "match_terminal",
            "Für abgeschlossene Matches wird kein Fortsetzungszugang erstellt.",
          ),
        };
      const session = record.sessions.find(
        (candidate) => candidate.side === input.side,
      );
      if (!session)
        return {
          error: safeError(
            "side_unavailable",
            "Für diese Seite gibt es keine wiederherstellbare Spielersession.",
          ),
        };

      if (await this.expireHumanAiBeforeOperation(record))
        return { error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      const now = this.now();
      this.disconnectReplacedHumanAi(record, input.side, now);
      const access = generateToken();
      this.revokeTokenByHash(
        record,
        "recovery",
        session.reconnectTokenHash,
        now,
      );
      this.revokeTokenByHash(record, "session", session.sessionTokenHash, now);
      this.revokeTokenByHash(
        record,
        "reconnect",
        session.reconnectTokenHash,
        now,
      );
      record.sessions = record.sessions.map((candidate) =>
        candidate.sessionId === session.sessionId
          ? {
              ...candidate,
              displayName: input.displayName?.trim() || candidate.displayName,
              reconnectTokenHash: this.hashToken(access),
              connected: false,
              lastSeenAt: now,
            }
          : candidate,
      );
      record.tokens.push(
        this.tokenRecord(matchId, input.side, "recovery", access, now),
      );
      record.match.matchVersion += 1;
      record.match.updatedAt = now;
      await this.persist(record);

      return {
        matchId,
        side: input.side,
        access,
        displayName: input.displayName?.trim() || session.displayName,
        webSocketUrl: this.webSocketUrl(),
        matchStatus: record.match.status,
        matchVersion: record.match.matchVersion,
        issuedAt: now,
      };
    });
  }

  async setMatchRetentionProtection(input: {
    matchId: string;
    side: Side;
    sessionToken: string;
    protected: boolean;
  }): Promise<
    | { ok: true; payload: LobbyPayload | SidePayload }
    | { ok: false; error: SafeErrorPayload }
  > {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      const now = this.now();
      record.match.retentionProtection = input.protected
        ? {
            protected: true,
            protectedAt: now,
            protectedBySide: input.side,
          }
        : { protected: false };
      record.match.updatedAt = now;
      record.match.matchVersion += 1;
      await this.persist(record);
      return { ok: true, payload: this.safePayloadFor(record, input.side) };
    });
  }

  closeStorage(): void {
    this.diagnosticCaptures.clear();
    this.aiDecisionWorkers?.close();
    for (const matchId of this.aiRuntimeMatchIds)
      this.releaseAiRuntimeFor(matchId);
    this.storage.close?.();
  }

  async warmUpAiWorker(): Promise<void> {
    await this.aiDecisionWorkers?.warmUp();
  }

  private async resolveUndo(
    input: {
      matchId: string;
      side: Side;
      sessionToken: string;
      undoRequestId: string;
    },
    status: "accepted" | "declined",
  ): Promise<UndoResult> {
    return this.withMatchLock(input.matchId, async () => {
      const record = await this.mustLoad(input.matchId);
      if (!record)
        return {
          ok: false,
          error: safeError(
            "not_found",
            "Dieses private Match ist nicht verfügbar.",
          ),
        };
      const session = this.authenticate(record, input.side, input.sessionToken);
      if (!session)
        return {
          ok: false,
          error: safeError("unauthorized", "Die Session ist nicht gültig."),
        };
      if (await this.expireHumanAiBeforeOperation(record))
        return { ok: false, error: safeError("match_terminal", "Die Partie ist abgelaufen.") };
      if (record.match.matchInterruption || record.match.humanAiOfflineSince || this.humanAiConnectionClosing(record))
        return { ok: false, error: safeError("match_not_active", "Die Spielverbindung ist unterbrochen.") };
      if (record.match.status !== "active" || !record.gameState)
        return {
          ok: false,
          error: safeError(
            "match_not_active",
            "Undo ist aktuell nicht möglich.",
          ),
        };
      const pending = record.pendingUndo;
      if (
        !pending ||
        pending.undoRequestId !== input.undoRequestId ||
        pending.requestedBy === input.side
      ) {
        return {
          ok: false,
          error: safeError(
            "undo_not_available",
            "Undo ist aktuell nicht möglich.",
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      const undoRecord = record.undoSnapshots.find(
        (candidate) => candidate.undoRequestId === input.undoRequestId,
      );
      if (!undoRecord) {
        delete record.pendingUndo;
        record.match.matchVersion += 1;
        record.match.updatedAt = this.now();
        await this.persist(record);
        return {
          ok: false,
          error: safeError(
            "undo_not_available",
            "Undo ist aktuell nicht möglich.",
          ),
          payload: this.payloadFor(record, input.side),
        };
      }
      undoRecord.status = status;
      delete record.pendingUndo;
      if (status === "accepted") {
        const restored = this.applyAcceptedUndo(record, undoRecord);
        if (!restored) {
          record.match.matchVersion += 1;
          record.match.updatedAt = this.now();
          await this.persist(record);
          return {
            ok: false,
            error: safeError(
              "undo_not_available",
              "Undo ist aktuell nicht möglich.",
            ),
            payload: this.payloadFor(record, input.side),
          };
        }
      }
      record.match.matchVersion += 1;
      record.match.updatedAt = this.now();
      await this.persist(record, { rewound: status === "accepted" });
      return {
        ok: true,
        requesterPayload: this.payloadFor(record, pending.requestedBy),
        opponentPayload: this.payloadFor(record, opposite(pending.requestedBy)),
      };
    });
  }

  private applyAcceptedUndo(
    record: StoredMatch,
    undoRecord: UndoSnapshot,
  ): boolean {
    const snapshot = record.stateSnapshots.find(
      (candidate) => candidate.snapshotId === undoRecord.snapshotId,
    );
    if (!snapshot) return false;
    const targetIndex = record.eventLog.findIndex(
      (event) => event.eventId === undoRecord.targetEventId,
    );
    const eventLog = record.gameState.eventLog.filter(
      (event) => event.stateVersionAfter <= snapshot.stateVersion,
    );
    advanceCardOrders(record, snapshot.gameState);
    this.diagnosticCaptures.clearMatch(record.match.matchId);
    record.spectatorHistoryRevision = (record.spectatorHistoryRevision ?? 0) + 1;
    record.gameState = { ...clone(snapshot.gameState), eventLog };
    // A rewind deliberately invalidates the state-bound plan authority. A
    // later decision may rebuild it, but must never reuse a future portfolio.
    delete record.aiPlanRuntime;
    record.eventLog =
      targetIndex >= 0
        ? record.eventLog.slice(0, targetIndex)
        : record.eventLog;
    const retainedEventIds = new Set(
      record.eventLog.map((event) => event.eventId),
    );
    if (record.aiDecisionTraces) {
      record.aiDecisionTraces = record.aiDecisionTraces.filter((trace) =>
        retainedEventIds.has(trace.eventId),
      );
    }
    record.actionReceipts = record.actionReceipts.filter(
      (receipt) => receipt.stateVersionAfter <= snapshot.stateVersion,
    );
    record.stateSnapshots = record.stateSnapshots.filter(
      (candidate) =>
        candidate.stateVersion <= snapshot.stateVersion &&
        candidate.snapshotId !== snapshot.snapshotId,
    );
    return true;
  }

  private shouldUseLobbyPayload(record: StoredMatch): boolean {
    return (
      !record.gameState ||
      record.match.status === "pending" ||
      record.match.status === "waiting_for_runner" ||
      record.match.status === "waiting_for_corp" ||
      record.match.status === "waiting_for_joiner_decks" ||
      record.match.status === "ready_check" ||
      record.match.status === "countdown" ||
      record.match.status === "cancelled" ||
      record.match.status === "abandoned"
    );
  }

  private safePayloadFor(
    record: StoredMatch,
    side: Side,
  ): LobbyPayload | SidePayload {
    if (record.match.mode === "ai_vs_ai" && record.gameState)
      return this.payloadFor(record, side);
    return this.shouldUseLobbyPayload(record)
      ? this.lobbyPayloadFor(record, side)
      : this.payloadFor(record, side);
  }

  private lifecycleResultFor(
    record: StoredMatch,
    actorSide: Side,
  ): Extract<LifecycleActionResult, { ok: true }> {
    const opponentSide = opposite(actorSide);
    return {
      ok: true,
      actorPayload: this.safePayloadFor(record, actorSide),
      ...(record.sessions.some((session) => session.side === opponentSide)
        ? { opponentPayload: this.safePayloadFor(record, opponentSide) }
        : {}),
    };
  }

  private terminalizeLifecycle(
    record: StoredMatch,
    status: "cancelled" | "abandoned",
    reason:
      | "cancel"
      | "ai_failure"
      | "match_aborted"
      | "match_offline_timeout"
      | "host_timeout"
      | "series_abandoned"
      | "series_timeout"
      | "series_forfeit"
      | "leave",
    actorSide: Side,
  ): void {
    const now = this.now();
    this.clearCountdown(record);
    delete record.match.hostReturnDeadline;
    delete record.match.seriesJoinDeadline;
    delete record.match.seriesInactivityDeadline;
    if (record.match.series) delete record.match.series.offlineDeadline;
    this.liveSeriesSeats.delete(record.match.matchId);
    record.match.status = status;
    delete record.match.winner;
    delete record.pendingUndo;
    record.lifecycleResult = {
      status,
      reason,
      occurredAt: now,
      actorSide,
    };
    // The player still needs this seat to start the replay of a voided game.
    if (record.match.series?.status !== "between_games" || reason !== "ai_failure")
      this.revokeAllTokens(record, now);
    record.match.matchVersion += 1;
    record.match.updatedAt = now;
  }

  private removeJoinerFromOpenLobby(
    record: StoredMatch,
    session: SessionRecord,
  ): void {
    const now = this.now();
    this.clearCountdown(record);
    this.revokeTokenByHash(record, "session", session.sessionTokenHash, now);
    this.revokeTokenByHash(
      record,
      "reconnect",
      session.reconnectTokenHash,
      now,
    );
    record.sessions = record.sessions.filter(
      (candidate) => candidate.sessionId !== session.sessionId,
    );
    if (record.match.participantPortraits)
      delete record.match.participantPortraits.player_b;
    if (record.match.participantIdentities)
      delete record.match.participantIdentities.player_b;
    record.match.replaySharing = "private";
    record.tokens = record.tokens.map((token) => {
      if (
        token.kind !== "join" ||
        token.allowedSide !== session.side ||
        token.revokedAt
      )
        return token;
      const reopened = { ...token };
      delete reopened.usedAt;
      return reopened;
    });
    if (record.startLobby) {
      record.startLobby.hostReady = false;
      record.startLobby.joinerReady = false;
    }
    record.match.status = "pending";
    delete record.lifecycleResult;
    record.match.matchVersion += 1;
    record.match.updatedAt = now;
  }

  private recreateInputFor(
    record: StoredMatch,
    session: SessionRecord,
    displayName: string | undefined,
  ): Parameters<MultiplayerService["createMatch"]>[0] {
    const participants = participantDeckInputsForRecord(record);
    const requesterPlayer = playerSlotForSession(record, session);
    const opponentPlayer = oppositeSeriesPlayer(requesterPlayer);
    const includeOpponentDecks =
      record.match.mode !== "human_vs_human" ||
      record.match.status === "finished" ||
      record.match.status === "forfeited";
    const runnerDifficulty = record.match.aiControllers?.runner?.difficulty;
    const corpDifficulty = record.match.aiControllers?.corp?.difficulty;
    return {
      hostSide: record.match.randomSide ? "random" : session.side,
      mode: record.match.mode,
      displayName: displayName ?? session.displayName,
      ...portraitForSide(record, session.side),
      ...(record.match.participantIdentities
        ? { participantIdentities: record.match.participantIdentities }
        : {}),
      settings: record.match.settings,
      ...(record.startLobby?.countdownSeconds
        ? { countdownSeconds: record.startLobby.countdownSeconds }
        : {}),
      participantADecks: participants[requesterPlayer],
      ...(includeOpponentDecks
        ? { participantBDecks: participants[opponentPlayer] }
        : {}),
      ...(record.match.deckSetup.aiDeckPolicy
        ? { aiDeckPolicy: record.match.deckSetup.aiDeckPolicy }
        : {}),
      ...(record.match.aiPacingMode
        ? { aiPacingMode: record.match.aiPacingMode }
        : {}),
      ...(record.match.lobbyOptions
        ? { lobbyOptions: record.match.lobbyOptions }
        : {}),
      isPublic: record.match.isPublic,
      ...spectatorSettingOf(record),
      ...(runnerDifficulty ? { runnerDifficulty } : {}),
      ...(corpDifficulty ? { corpDifficulty } : {}),
      ...(record.match.corpAiVariant ? { corpAiVariant: record.match.corpAiVariant } : {}),
      ...(record.match.hideAiDeck && { hideAiDeck: true }),
    };
  }

  private activatePendingDeckHandshake(
    record: StoredMatch,
    joinerDecks: ParticipantDeckPairInput,
  ): void {
    const hostDecks = record.privateDeckSnapshots?.participants?.player_a;
    if (!hostDecks) throw new Error("host_decks_missing");
    const cardPool = normalizeMatchCardPool(record.match.settings.cardPool);
    const rulesFormatId = record.match.settings.rulesFormatId!;
    const joinerPair = resolveParticipantDeckPair(joinerDecks, {
      cardPool,
      rulesFormatId: record.match.settings.rulesFormatId!,
      ...(this.allowTestCards === undefined
        ? {}
        : { allowTestCards: this.allowTestCards }),
    });
    const participants: ResolvedParticipantDeckSetup = {
      player_a: {
        runnerSnapshot: clone(hostDecks.runner),
        corpSnapshot: clone(hostDecks.corp),
        runnerDeck: buildDeckFromSnapshot(hostDecks.runner),
        corpDeck: buildDeckFromSnapshot(hostDecks.corp),
      },
      player_b: joinerPair,
    };
    const hostSide = record.sessions[0]?.side ?? "runner";
    const runnerPlayer: SeriesPlayerSlot =
      hostSide === "runner" ? "player_a" : "player_b";
    const corpPlayer: SeriesPlayerSlot =
      hostSide === "corp" ? "player_a" : "player_b";
    const deckSetup = deckSetupForParticipants(participants, {
      runnerPlayer,
      corpPlayer,
    });
    const baseline = baselineForMode(record.match.mode, deckSetup);
    const matchFormat = normalizeMatchFormat(record.match.settings.matchFormat);
    const agendaPointsToWin = agendaPointsToWinFor(
      matchFormat,
      record.match.settings.agendaPointsToWin > 0
        ? record.match.settings.agendaPointsToWin
        : undefined,
    );
    record.gameState = undefined as unknown as GameState;
    record.match.baseline = baseline;
    record.match.status = "ready_check";
    record.match.settings = {
      ...record.match.settings,
      agendaPointsToWin,
      matchFormat,
      cardPool,
    };
    record.match.playerClock = initialPlayerClockState(
      normalizePlayerClockConfig(record.match.settings.playerClock),
    );
    record.match.deckSetup = {
      runnerSnapshotId: deckSetup.runnerSnapshot.deckSnapshotId,
      corpSnapshotId: deckSetup.corpSnapshot.deckSnapshotId,
      runner: deckSetup.runnerSnapshot.publicMetadata,
      corp: deckSetup.corpSnapshot.publicMetadata,
      assignment: { runnerPlayer, corpPlayer },
      participants: publicParticipantDeckSetup(participants),
    };
    if (record.match.series) {
      record.match.series.runnerPlayer = runnerPlayer;
      record.match.series.corpPlayer = corpPlayer;
    }
    record.privateDeckSnapshots = {
      participants: privateParticipantDeckSetup(participants),
    };
    record.startLobby = {
      rulesFormatId: record.match.settings.rulesFormatId!,
      hostReady: false,
      joinerReady: false,
      countdownSeconds: record.startLobby?.countdownSeconds ?? 3,
      agendaPointsToWin,
      matchFormat,
      ...(record.match.series
        ? { seriesGamesPlanned: record.match.series.gamesPlanned }
        : {}),
      cardPool,
      traceRulesProfile: normalizeTraceRulesProfile(
        record.match.settings.traceRulesProfile,
      ),
      sideAssignmentMode: record.startLobby?.sideAssignmentMode ?? "fixed",
      sideAssignment: { runnerPlayer, corpPlayer },
      chatMessages: record.startLobby?.chatMessages ?? [],
    };
    record.eventLog = [];
    record.stateSnapshots = [];
  }

  private syncPlayerClock(
    record: StoredMatch,
    nowIso = this.now(),
    decision?: { side: Side; legalActions: readonly LegalAction[] },
  ): boolean {
    const clock = record.match.playerClock;
    if (
      !clock ||
      record.match.status !== "active" ||
      !record.gameState ||
      record.gameState.winner ||
      (clock.mode === "player_clock" && clock.expiredSide)
    )
      return false;
    if (record.match.matchInterruption?.clockFrozen) return false;
    const nowMs = Date.parse(nowIso);
    if (!Number.isFinite(nowMs)) return false;
    const currentDecision = decision ?? this.playerClockDecision(record.gameState);
    if (!currentDecision) {
      delete clock.activity;
      return false;
    }
    const owner = currentDecision.side;
    const key =
      clock.mode === "player_clock" && clock.graceReset === "player_change"
        ? owner
        : this.playerClockActivityKey(record.gameState, owner, currentDecision.legalActions);
    const usesVisibility = humanPlayerClockSide(record.match.mode) === owner;
    const visibilityExpired =
      usesVisibility &&
      (clock.visibilityExpiresAtMs === undefined ||
        nowMs >= clock.visibilityExpiresAtMs);
    if (
      !clock.activity ||
      clock.activity.key !== key ||
      clock.activity.decisionOwnerSide !== owner
    ) {
      clock.activity = {
        key,
        decisionOwnerSide: owner,
        startedAtMs: nowMs,
        chargedMs: 0,
        ...(visibilityExpired ? { pausedAtMs: nowMs } : {}),
      };
      return false;
    }
    const throughMs = playerClockActivityEndMs(
      record.match.mode,
      clock,
      clock.activity,
      nowMs,
    );
    if (visibilityExpired) clock.activity.pausedAtMs = throughMs;
    if (settlePlayerClockActivity(clock, clock.activity, throughMs)) {
      this.terminalizeTimeExpired(record, owner, nowIso);
      return true;
    }
    return false;
  }

  private playerClockDecision(state: GameState) {
    const offers = currentSideOffers(state).bySide;
    const choiceSide = state.pendingChoice?.side;
    let side: Side;
    if (offers.runner.length && !offers.corp.length) side = "runner";
    else if (offers.corp.length && !offers.runner.length) side = "corp";
    else if (choiceSide === "runner" || choiceSide === "corp") side = choiceSide;
    else if (offers[state.activeSide].length) side = state.activeSide;
    else return undefined;
    return { side, legalActions: offers[side] };
  }

  private playerClockActivityKey(
    state: GameState,
    owner: Side,
    legalActions: readonly LegalAction[],
  ): string {
    const actions = legalActions.map((action) => action.actionId).sort().join(",");
    const choice = state.pendingChoice
      ? `${state.pendingChoice.choiceId}:${state.pendingChoice.side}:${state.pendingChoice.stateVersion}`
      : "none";
    return [
      state.stateVersion,
      owner,
      state.phase,
      state.timingPoint,
      choice,
      actions,
    ].join("|");
  }

  private terminalizeTimeExpired(
    record: StoredMatch,
    expiredSide: Side,
    nowIso: string,
  ): void {
    if (!record.gameState || record.match.status !== "active") return;
    const winnerSide = opposite(expiredSide);
    const finalEngineStateHash = hashState(record.gameState);
    record.match.status = "finished";
    record.match.winner = winnerSide;
    record.match.matchVersion += 1;
    record.match.updatedAt = nowIso;
    if (record.match.playerClock?.mode === "player_clock")
      record.match.playerClock.expiredSide = expiredSide;
    record.lifecycleResult = {
      status: "finished",
      reason: "time_expired",
      occurredAt: nowIso,
      actorSide: expiredSide,
      winnerSide,
      loserSide: expiredSide,
      finalEngineStateHash,
    };
    delete record.pendingUndo;
    record.eventLog.push(
      timeExpiredEventRecord(
        record.match.matchId,
        record.gameState.stateVersion,
        expiredSide,
        winnerSide,
        nowIso,
        finalEngineStateHash,
        record.spectatorHistoryRevision ?? 0,
      ),
    );
    this.finalizeGameResult(record);
    this.revokeAllTokens(record, nowIso);
  }

  private playerClockSnapshotFor(
    record: StoredMatch,
    nowIso = this.now(),
  ): ApiPlayerClockSnapshot | undefined {
    const clock = record.match.playerClock;
    if (!clock) return undefined;
    const nowMs = Date.parse(record.match.matchInterruption?.clockFrozen
      ? record.match.matchInterruption.startedAt : nowIso);
    const activity = clock.activity;
    const elapsedActivityMs =
      activity && Number.isFinite(nowMs)
        ? Math.max(
            0,
            playerClockActivityEndMs(
              record.match.mode,
              clock,
              activity,
              nowMs,
            ) - activity.startedAtMs,
          )
        : undefined;
    const decisionOwnerSide = activity?.decisionOwnerSide;
    const humanSide = humanPlayerClockSide(record.match.mode);
    const visibilityLimited =
      humanSide !== undefined && decisionOwnerSide === humanSide;
    const paused =
      visibilityLimited &&
      (activity?.pausedAtMs !== undefined ||
        clock.visibilityExpiresAtMs === undefined ||
        nowMs >= clock.visibilityExpiresAtMs);
    const activityProjection = {
      matchStartedAtMs: Date.parse(record.match.createdAt),
      serverNowMs: nowMs,
      ...(isTerminalStatus(record.match.status)
        ? { matchFinishedAtMs: Date.parse(record.match.updatedAt) }
        : {}),
      ...(decisionOwnerSide ? { decisionOwnerSide } : {}),
      ...(activity && !paused
        ? { activityStartedAtMs: activity.startedAtMs }
        : {}),
      ...(elapsedActivityMs !== undefined ? { elapsedActivityMs } : {}),
      ...(humanSide !== undefined ? { pausesWhenHidden: true as const } : {}),
      ...(paused ? { paused: true as const } : {}),
      ...(visibilityLimited &&
      !paused &&
      clock.visibilityExpiresAtMs !== undefined
        ? {
            visibilityExpiresAtMs: clock.visibilityExpiresAtMs,
          }
        : {}),
    };
    if (clock.mode === "none") {
      const effectiveConsumed = { ...clock.consumedMs };
      if (decisionOwnerSide && elapsedActivityMs !== undefined && activity) {
        effectiveConsumed[decisionOwnerSide] += Math.max(
          0,
          elapsedActivityMs - activity.chargedMs,
        );
      }
      return {
        schemaVersion: "player-clock-v1",
        mode: "none",
        consumedMs: effectiveConsumed,
        ...activityProjection,
        warningLevel: "none",
      };
    }
    const chargeableElapsedMs =
      activity && elapsedActivityMs !== undefined
        ? Math.max(0, elapsedActivityMs - clock.gracePeriodMs)
        : undefined;
    const graceRemainingMs =
      activity && elapsedActivityMs !== undefined
        ? Math.max(0, clock.gracePeriodMs - elapsedActivityMs)
        : undefined;
    const effectiveRemaining = { ...clock.remainingMs };
    if (decisionOwnerSide && chargeableElapsedMs !== undefined && activity) {
      effectiveRemaining[decisionOwnerSide] = Math.max(
        0,
        effectiveRemaining[decisionOwnerSide] -
          Math.max(0, chargeableElapsedMs - activity.chargedMs),
      );
    }
    const activeRemaining = decisionOwnerSide
      ? effectiveRemaining[decisionOwnerSide]
      : undefined;
    const criticalThresholdMs = Math.min(60_000, clock.startingTimeMs);
    const warningLevel: ApiPlayerClockSnapshot["warningLevel"] =
      clock.expiredSide
        ? "expired"
        : activeRemaining !== undefined && activeRemaining < criticalThresholdMs
          ? "critical"
          : chargeableElapsedMs !== undefined && chargeableElapsedMs > 0
            ? "charging"
            : graceRemainingMs !== undefined && graceRemainingMs > 0
              ? "grace"
              : "none";
    return {
      schemaVersion: "player-clock-v1",
      mode: "player_clock",
      remainingMs: effectiveRemaining,
      consumedMs: timeSpentFromBudget(clock.startingTimeMs, effectiveRemaining),
      startingTimeMs: clock.startingTimeMs,
      gracePeriodMs: clock.gracePeriodMs,
      graceReset: clock.graceReset,
      ...activityProjection,
      ...(graceRemainingMs !== undefined ? { graceRemainingMs } : {}),
      ...(chargeableElapsedMs !== undefined ? { chargeableElapsedMs } : {}),
      warningLevel,
      ...(clock.expiredSide ? { expiredSide: clock.expiredSide } : {}),
    };
  }

  private payloadFor(record: StoredMatch, side: Side): SidePayload {
    const playerClockSnapshot = this.playerClockSnapshotFor(record);
    const ownDeckGuideRef = assignedStandardDeckRef(record, side);
    const opponent = opposite(side);
    const aiOpponentStandardDeckId = this.isAiSide(record, opponent)
      ? assignedStandardDeckRef(record, opponent)?.standardDeckId
      : undefined;
    const payload = buildSidePayload(record, side, {
      isAiSide: (candidateSide) => this.isAiSide(record, candidateSide),
      safeDisplayNameFor: (candidateSide) =>
        this.safeDisplayNameFor(record, candidateSide),
      aiTurnPresentationFor: (candidateSide) =>
        this.aiTurnPresentationFor(record, candidateSide),
      resultSummaryFor: (candidateSide, finalStateHash) =>
        resultSummaryFor(record, candidateSide, finalStateHash),
      retentionProtectionPayload: retentionProtectionPayload(record),
      ...(ownDeckGuideRef ? { ownDeckGuideRef } : {}),
      ...(aiOpponentStandardDeckId ? { aiOpponentStandardDeckId } : {}),
      ...(playerClockSnapshot ? { playerClockSnapshot } : {}),
    });
    this.noteHumanAiProgress(record);
    if (record.match.status === "active" && (record.match.mode === "human_vs_human" || humanAiPlayerSide(record.match.mode) === side)) {
      const now = this.now();
      const interruption = humanAiInterruptionFor(record.match, now);
      const genericInterruption = matchInterruptionFor(record.match.matchInterruption, now, side);
      if (record.match.matchInterruption) payload.playerView = {...payload.playerView, legalActions:[]};
      if (record.match.matchResumePending) payload.matchResumePending = true;
      else if (genericInterruption) payload.matchInterruption = genericInterruption;
      if (record.match.matchPauseRequest) payload.matchPauseRequest = record.match.matchPauseRequest;
      const activity = record.match.matchDecisionActivity;
      if (activity?.warned && activity.side === side && !record.match.matchInterruption)
        payload.matchInactivityWarning = { side, deadline: activity.deadline, serverTime: now };
      if (!record.match.matchResumePending && canAbortAbsentOpponent(record.match.matchInterruption, side, now) && this.humanConnectionPresent(record,side))
        payload.canAbortWithoutRating = true;
      if (interruption && !record.match.matchResumePending) payload.humanAiInterruption = interruption;
      if (!record.match.matchResumePending && humanAiPlayerSide(record.match.mode) === side && record.match.humanAiRegularActionStarted === false)
        payload.canAbortWithoutRating = true;
    }
    return payload;
  }

  private lobbyPayloadFor(record: StoredMatch, side: Side): LobbyPayload {
    const lobby = record.startLobby;
    const opponent = record.sessions.find(
      (session) => session.side === opposite(side),
    );
    const playerClockSnapshot = this.playerClockSnapshotFor(record);
    return {
      matchId: record.match.matchId,
      matchStatus: record.match.status,
      matchVersion: record.match.matchVersion,
      isPublic: record.match.isPublic,
      side,
      ...(isWaitingSeriesGame(record.match) && !record.match.seriesJoinDeadline && {
        seriesWaitPaused: true as const,
      }),
      ...(record.match.seriesJoinDeadline && {
        seriesJoinDeadline: record.match.seriesJoinDeadline,
      }),
      ...(record.match.hostReturnDeadline
        ? { hostReturnDeadline: record.match.hostReturnDeadline }
        : {}),
      eventTail: [],
      opponentStatus: {
        side: opposite(side),
        connected: opponent?.connected ?? false,
        ...portraitForSide(record, opposite(side)),
        ...(this.safeDisplayNameFor(record, opposite(side))
          ? { displayName: this.safeDisplayNameFor(record, opposite(side))! }
          : {}),
      },
      ...(record.lifecycleResult
        ? { lifecycleResult: record.lifecycleResult }
        : {}),
      ...(playerClockSnapshot ? { playerClock: playerClockSnapshot } : {}),
      ...retentionProtectionPayload(record),
      ...((record.match.status === "pending" &&
        !record.gameState &&
        !lobby?.preselectedDecks) ||
      record.match.status === "waiting_for_joiner_decks"
        ? {
            pendingDeckHandshake: {
              required: true,
              presentation: {
                code: "lobby_waiting_for_participant_deck",
                participant: "player_b",
              },
            },
          }
        : {}),
      ...(lobby && record.match.status !== "waiting_for_joiner_decks"
        ? { startLobby: this.publicStartLobbyFor(record, lobby) }
        : {}),
    };
  }

  private publicStartLobbyFor(
    record: StoredMatch,
    lobby: MatchStartLobbyState,
  ): MatchStartLobbyPayload {
    return {
      createdAt: record.match.createdAt,
      ...(record.match.lobbyOptions
        ? { lobbyOptions: record.match.lobbyOptions }
        : {}),
      ...spectatorSettingOf(record),
      replayAccess: publicReplayAccess(record.match),
      hostReady: lobby.hostReady,
      joinerReady: lobby.joinerReady,
      countdownSeconds: lobby.countdownSeconds,
      ...(lobby.countdownStartedAt
        ? { countdownStartedAt: lobby.countdownStartedAt }
        : {}),
      ...(lobby.countdownEndsAt
        ? { countdownEndsAt: lobby.countdownEndsAt }
        : {}),
      agendaPointsToWin: lobby.agendaPointsToWin,
      matchFormat: lobby.matchFormat,
      ...(lobby.seriesGamesPlanned
        ? { seriesGamesPlanned: lobby.seriesGamesPlanned }
        : {}),
      cardPool: lobby.cardPool,
      rulesFormatId: lobby.rulesFormatId,
      traceRulesProfile: normalizeTraceRulesProfile(lobby.traceRulesProfile),
      ...(lobby.sideAssignmentMode
        ? { sideAssignmentMode: lobby.sideAssignmentMode }
        : {}),
      sideAssignment: { ...lobby.sideAssignment },
      participants: {
        player_a: this.publicLobbyParticipantFor(record, lobby, "player_a"),
        player_b: this.publicLobbyParticipantFor(record, lobby, "player_b"),
      },
      chatMessages: lobby.chatMessages.map((message) => ({ ...message })),
    };
  }

  private publicLobbyParticipantFor(
    record: StoredMatch,
    lobby: MatchStartLobbyState,
    player: SeriesPlayerSlot,
  ): LobbyParticipantPayload {
    const side = sideForSeriesPlayer(lobby.sideAssignment, player);
    const session = record.sessions.find(
      (candidate) => candidate.side === side,
    );
    const decks = record.privateDeckSnapshots?.participants?.[player];
    const hasParticipantSession = Boolean(session);
    const hideSide = lobby.sideAssignmentMode === "random_pending";
    return {
      ...portraitForSide(record, side),
      displayName:
        session?.displayName ??
        (player === "player_a" ? "Teilnehmer A" : "Teilnehmer B"),
      ...(hideSide ? {} : { side }),
      runnerDeckReady:
        hasParticipantSession &&
        Boolean(
          decks?.runner &&
          validLobbySnapshot(
            decks.runner,
            lobby.rulesFormatId,
            lobby.cardPool,
          ),
        ),
      corpDeckReady:
        hasParticipantSession &&
        Boolean(
          decks?.corp &&
          validLobbySnapshot(
            decks.corp,
            lobby.rulesFormatId,
            lobby.cardPool,
          ),
        ),
      connected: session?.connected ?? false,
      connectionQuality: connectionQualityFor(session, this.now()),
      ready: player === "player_a" ? lobby.hostReady : lobby.joinerReady,
    };
  }

  private safeDisplayNameFor(
    record: StoredMatch,
    side: Side,
  ): string | undefined {
    const controller = record.match.aiControllers?.[side];
    if (controller?.type === "ai") return computerDisplayNameForSide(record.match, side);
    const session = record.sessions.find(
      (candidate) => candidate.side === side,
    );
    if (session?.displayName) return session.displayName;
    return undefined;
  }

  private lobbyResultFor(
    record: StoredMatch,
    actorSide: Side,
    activated = false,
  ): Extract<LobbyActionResult, { ok: true }> {
    const actorPayload =
      activated || record.match.status === "active"
        ? this.payloadFor(record, actorSide)
        : this.lobbyPayloadFor(record, actorSide);
    const opponentSide = opposite(actorSide);
    const opponentPayload = record.sessions.some(
      (session) => session.side === opponentSide,
    )
      ? activated || record.match.status === "active"
        ? this.payloadFor(record, opponentSide)
        : this.lobbyPayloadFor(record, opponentSide)
      : undefined;
    return {
      ok: true,
      actorPayload,
      ...(opponentPayload ? { opponentPayload } : {}),
      ...(activated ? { activated: true } : {}),
      ...(activated && record.match.randomSide === "swapped"
        ? { sidesSwapped: true }
        : {}),
    };
  }

  private setReadyFlagForSession(
    record: StoredMatch,
    session: SessionRecord,
    ready: boolean,
  ): void {
    if (!record.startLobby) return;
    const player = playerSlotForSession(record, session);
    if (player === "player_a") record.startLobby.hostReady = ready;
    else record.startLobby.joinerReady = ready;
  }

  private cancelCountdownFor(record: StoredMatch, side: Side): void {
    const session = record.sessions.find(
      (candidate) => candidate.side === side,
    );
    if (session) this.setReadyFlagForSession(record, session, false);
    this.clearCountdown(record);
  }

  private clearCountdown(record: StoredMatch): void {
    if (!record.startLobby) return;
    delete record.startLobby.countdownStartedAt;
    delete record.startLobby.countdownEndsAt;
    if (!record.gameState && record.match.status === "countdown")
      record.match.status = "ready_check";
  }

  private startLobbyCountdown(record: StoredMatch): void {
    if (!record.startLobby) return;
    const startedAt = this.now();
    const endsAt = new Date(
      new Date(startedAt).getTime() + record.startLobby.countdownSeconds * 1000,
    ).toISOString();
    record.startLobby.countdownStartedAt = startedAt;
    record.startLobby.countdownEndsAt = endsAt;
    record.match.status = "countdown";
  }

  private activateReadyLobby(record: StoredMatch): void {
    if (record.sessions.length !== 2) throw new Error("lobby_sessions_missing");
    const lobby = record.startLobby;
    const participants = record.privateDeckSnapshots?.participants;
    if (!lobby || !participants) throw new Error("lobby_not_ready");
    const resolved: ResolvedParticipantDeckSetup = {
      player_a: {
        runnerSnapshot: clone(participants.player_a.runner),
        corpSnapshot: clone(participants.player_a.corp),
        runnerDeck: buildDeckFromSnapshot(participants.player_a.runner),
        corpDeck: buildDeckFromSnapshot(participants.player_a.corp),
      },
      player_b: {
        runnerSnapshot: clone(participants.player_b.runner),
        corpSnapshot: clone(participants.player_b.corp),
        runnerDeck: buildDeckFromSnapshot(participants.player_b.runner),
        corpDeck: buildDeckFromSnapshot(participants.player_b.corp),
      },
    };
    if (lobby.sideAssignmentMode === "random_pending") {
      const swap = drawLobbySideSwap();
      record.match.randomSide = swap ? "swapped" : "assigned";
      if (swap) {
        for (const session of record.sessions) {
          session.side = opposite(session.side);
          session.connected = false;
        }
        for (const token of record.tokens)
          token.allowedSide = opposite(token.allowedSide);
        const { runnerPlayer, corpPlayer } = lobby.sideAssignment;
        lobby.sideAssignment = {
          runnerPlayer: corpPlayer,
          corpPlayer: runnerPlayer,
        };
      }
      if (record.match.series)
        Object.assign(record.match.series, lobby.sideAssignment);
    }
    const hostSide = record.sessions[0]!.side;
    const deckSetup = deckSetupForParticipants(resolved, lobby.sideAssignment);
    const baseline = baselineForMode(record.match.mode, deckSetup);
    const controllers = controllersForMode(record.match.mode, hostSide, {
      runnerDifficulty: "normal",
      corpDifficulty: "normal",
    });
    assertValidAiDeckSnapshotsForControllers(deckSetup, controllers);
    if (!record.match.seed) throw new Error("match_seed_missing");
    const gameState = createGame({
      matchId: record.match.matchId,
      seed: record.match.seed,
      ...(record.match.randomAlgorithm
        ? { randomAlgorithm: record.match.randomAlgorithm }
        : {}),
      baseline,
      agendaPointsToWin: lobby.agendaPointsToWin,
      traceRulesProfile: lobby.traceRulesProfile,
      rulesFormatId: lobby.rulesFormatId,
      controllers,
      runnerDeck: deckSetup.runnerDeck,
      corpDeck: deckSetup.corpDeck,
      runnerDeckMetadata: deckSetup.runnerSnapshot.publicMetadata,
      corpDeckMetadata: deckSetup.corpSnapshot.publicMetadata,
    });
    record.gameState = gameState;
    record.match.status = "active";
    record.match.deckSetup = {
      ...record.match.deckSetup,
      assignment: lobby.sideAssignment,
      runnerSnapshotId: deckSetup.runnerSnapshot.deckSnapshotId,
      corpSnapshotId: deckSetup.corpSnapshot.deckSnapshotId,
      runner: deckSetup.runnerSnapshot.publicMetadata,
      corp: deckSetup.corpSnapshot.publicMetadata,
      participants: {
        player_a: publicParticipantDeckPair(resolved.player_a),
        player_b: publicParticipantDeckPair(resolved.player_b),
      },
    };
    record.match.baseline = baseline;
    record.match.settings = {
      ...record.match.settings,
      agendaPointsToWin: lobby.agendaPointsToWin,
      matchFormat: lobby.matchFormat,
      cardPool: lobby.cardPool,
      rulesFormatId: lobby.rulesFormatId,
      traceRulesProfile: lobby.traceRulesProfile,
    };
    record.eventLog = gameState.eventLog.map((event) =>
      toEventRecord(
        record.match.matchId,
        event,
        false,
        record.spectatorHistoryRevision ?? 0,
      ),
    );
    record.stateSnapshots = [
      this.snapshotFor(
        record.match.matchId,
        gameState,
        record.match.matchVersion,
        INITIAL_STATE_SNAPSHOT_ID,
        false,
      ),
    ];
    delete record.startLobby;
  }

  private finalizeFinishedMatch(record: StoredMatch): void {
    if (!record.gameState?.winner) return;
    record.match.status = "finished";
    record.match.winner = record.gameState.winner;
    this.finalizeGameResult(record);
  }

  private finalizeGameResult(record: StoredMatch): void {
    const clock = record.match.playerClock;
    if (clock?.activity) {
      settlePlayerClockActivity(
        clock,
        clock.activity,
        playerClockActivityEndMs(
          record.match.mode,
          clock,
          clock.activity,
          Date.parse(record.match.updatedAt),
        ),
      );
      delete clock.activity;
    }
    if (clock) delete clock.visibilityExpiresAtMs;
    const series = record.match.series;
    const state = record.gameState;
    const winner = record.lifecycleResult?.winnerSide ?? state?.winner;
    if (!series || !state || !winner || series.status === "abandoned") return;
    const finalStateHash =
      record.lifecycleResult?.finalEngineStateHash ?? hashState(state);
    if (
      !series.results.some((result) => result.matchId === record.match.matchId)
    ) {
      const runnerAgendaPoints = getPlayerView(state, "runner", {
        publicEventLimit: 0,
      }).own.agendaPoints;
      const corpAgendaPoints = getPlayerView(state, "corp", {
        publicEventLimit: 0,
      }).own.agendaPoints;
      const lifecycleReason = record.lifecycleResult?.reason;
      const reason: GameResultReason =
        lifecycleReason === "forfeit" || lifecycleReason === "time_expired"
          ? lifecycleReason
          : resultReason(
              state,
              winner,
              runnerAgendaPoints,
              corpAgendaPoints,
              record.match.settings.agendaPointsToWin,
            );
      series.results.push({
        matchId: record.match.matchId,
        gameNumber: series.gameNumber,
        winner,
        reason,
        runnerPlayer: series.runnerPlayer,
        corpPlayer: series.corpPlayer,
        runnerAgendaPoints,
        corpAgendaPoints,
        finishedAt: record.match.updatedAt,
        finalStateHash,
      });
    }
    series.status =
      series.forfeitedBy || series.results.length >= series.gamesPlanned
        ? "finished"
        : "between_games";
    this.updateSeriesPause(record);
  }

  private async maybeRunAiAfterTransition(record: StoredMatch): Promise<void> {
    for (
      let count = 0;
      count < 4 &&
      record.match.status === "active" &&
      record.gameState?.pendingChoice?.source === "setup.mulligan" &&
      this.aiControllableSide(record);
      count += 1
    ) {
      if (!(await this.runAiStep(record)).ok) return;
      await yieldToEventLoop(AI_EVENT_LOOP_YIELD_MS);
    }
    if (record.match.aiPacingMode === "fast")
      await this.runAiUntilNextHuman(record);
  }

  private async runAiUntilNextHuman(
    record: StoredMatch,
  ): Promise<AiStepResult> {
    let state = record.gameState;
    if (!state) return { ok: false, code: "ai_no_action" };
    let lastResult: AiStepResult = { ok: false, code: "ai_no_action" };
    for (
      let count = 0;
      count < 40 &&
      record.match.status === "active" &&
      !state.winner &&
      this.aiControllableSide(record);
      count += 1
    ) {
      const stepResult = await this.runAiStep(record);
      if (!stepResult.ok) return stepResult;
      lastResult = stepResult;
      state = record.gameState;
      if (!state) return { ok: false, code: "ai_no_action" };
      await yieldToEventLoop(AI_EVENT_LOOP_YIELD_MS);
    }
    return lastResult;
  }

  private async runLateCorpCampaign(
    record: StoredMatch,
    mode: "prepare" | "apply",
  ): Promise<AiStepResult> {
    // Settle the actual human decision before the optional bot call. Do not
    // charge the human clock for time during the match-locked bot calculation.
    if (this.syncPlayerClock(record)) return { ok: true };
    const clock = record.match.playerClock;
    const activity = clock?.activity;
    const pausedAt = Date.parse(this.now());
    const pausedByCall = activity?.decisionOwnerSide === "runner" &&
      activity.pausedAtMs === undefined && Number.isFinite(pausedAt);
    if (pausedByCall) activity.pausedAtMs = pausedAt;
    try {
      return await this.runAiStep(record, mode);
    } finally {
      const resumedAt = Date.parse(this.now());
      if (pausedByCall && clock?.activity === activity &&
          Number.isFinite(resumedAt) && clock.visibilityExpiresAtMs !== undefined &&
          clock.visibilityExpiresAtMs > resumedAt) {
        activity.startedAtMs += Math.max(0, resumedAt - pausedAt);
        delete activity.pausedAtMs;
      }
      // An expired lease remains paused. The normal transition sync will
      // rebind the clock to the actual post-action owner, never to the bot.
    }
  }

  private async runAiStep(
    record: StoredMatch,
    optionalLateCorpRez?: "prepare" | "apply",
  ): Promise<AiStepResult> {
    const state = record.gameState;
    if (!state || record.match.status !== "active" || state.winner || this.humanAiConnectionClosing(record))
      return { ok: false, code: "ai_no_action" };
    const offers = currentSideOffers(state);
    if (
      optionalLateCorpRez &&
      (!this.hasLateCorpCampaignScheduling(record) ||
        !lateCorpCampaignWindowActions(state).length)
    )
      return { ok: false, code: "ai_no_action" };
    const side = optionalLateCorpRez ? "corp" : offers.aiDecisionSide;
    const legalActions = structuredClone(
      optionalLateCorpRez ? offers.bySide.corp : offers.aiDecisionActions,
    );
    if (!side || !this.isAiSide(record, side) || legalActions.length === 0)
      return { ok: false, code: "ai_no_action" };
    // The voluntary call does not obtain the Runner's decision clock.
    const clockDecision = optionalLateCorpRez
      ? undefined
      : { side, legalActions };
    // A timeout is itself the terminal transition for this step.
    if (this.syncPlayerClock(record, this.now(), clockDecision))
      return { ok: true };
    const prepared = this.preparedAiDecisions.get(record.match.matchId);
    let decision: AiDecision;
    let decisionInput: AiDecisionInputWithDeckCapabilities;
    if (
      prepared &&
      prepared.stateVersion === state.stateVersion &&
      prepared.side === side &&
      (optionalLateCorpRez
        ? prepared.lateRuntime && lateCorpCampaignWindowActions(state)
            .some((action) => action.actionId === prepared.decision.actionId)
        : !prepared.lateRuntime)
    ) {
      // The decision shown in the inspector is the decision applied below.
      decision = prepared.decision;
      decisionInput = structuredClone(prepared.input);
      if (prepared.lateRuntime) {
        restoreAiRuntimeCheckpoint(
          decisionInput,
          requiredCheckpointDeckSnapshotId(decisionInput),
          prepared.lateRuntime,
          { preserveLiveCommitment: true },
        );
        this.captureResidentPlanPortfolioFor(record, decisionInput);
      }
    } else {
      this.preparedAiDecisions.delete(record.match.matchId);
      let input: AiDecisionInputWithDeckCapabilities;
      try {
        input = await this.buildMatchAiInput(record, state, side);
        if (this.humanAiConnectionClosing(record)) {
          this.releaseAiRuntimeFor(record.match.matchId);
          return { ok: false, code: "ai_no_action" };
        }
        this.restoreResidentPlanPortfolioFor(record, input);
        decisionInput = input;
      } catch (error) {
        if (this.humanAiConnectionClosing(record)) {
          this.releaseAiRuntimeFor(record.match.matchId);
          return { ok: false, code: "ai_no_action" };
        }
        if (isAiDeckSnapshotRuntimeError(error))
          return { ok: false, code: error.code };
        const diagnosticCode = this.captureAiDecisionFailureAttempt(
          record,
          state,
          side,
          legalActions,
          undefined,
          "input",
          error,
        );
        return {
          ok: false,
          code: "ai_decision_failed",
          ...(diagnosticCode ? { diagnosticCode } : {}),
        };
      }
      let optionalIds: string[] | undefined;
      let optionalCheckpoint: AiRuntimeCheckpointV1 | undefined;
      try {
        if (optionalLateCorpRez) {
          const exactPaid = new Set(lateCorpCampaignWindowActions(state).map(a=>a.actionId));
          optionalIds = lateCorpCampaignRezActions(input).filter(id=>exactPaid.has(id));
          if (!optionalIds.length) return { ok: false, code: "ai_no_action" };
          optionalCheckpoint = exportAiRuntimeCheckpoint(
            input,
            requiredCheckpointDeckSnapshotId(input),
          );
        }
        decision = await this.chooseMatchAiAction(record, input, state);
        if (this.humanAiConnectionClosing(record)) {
          this.releaseAiRuntimeFor(record.match.matchId);
          return { ok: false, code: "ai_no_action" };
        }
      } catch (error) {
        if (optionalCheckpoint)
          restoreAiRuntimeCheckpoint(input,requiredCheckpointDeckSnapshotId(input),optionalCheckpoint,{preserveLiveCommitment:true});
        if (this.humanAiConnectionClosing(record)) {
          this.releaseAiRuntimeFor(record.match.matchId);
          return { ok: false, code: "ai_no_action" };
        }
        const diagnosticCode = this.captureAiDecisionFailureAttempt(
          record,
          state,
          side,
          legalActions,
          decisionInput,
          "choose",
          error,
        );
        return {
          ok: false,
          code: "ai_decision_failed",
          ...(diagnosticCode ? { diagnosticCode } : {}),
        };
      }
      if (
        optionalLateCorpRez &&
        (!decision.actionId ||
          !optionalIds?.includes(decision.actionId) ||
          decision.fallbackUsed ||
          decision.timeoutUsed ||
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId !==
            "corp.economy")
      ) {
        restoreAiRuntimeCheckpoint(
          input,
          requiredCheckpointDeckSnapshotId(input),
          optionalCheckpoint!,
          { preserveLiveCommitment: true },
        );
        return { ok: false, code: "ai_no_action" };
      }
      if (optionalLateCorpRez === "prepare") {
        const deckId = requiredCheckpointDeckSnapshotId(input);
        this.preparedAiDecisions.set(state.matchId, {
          stateVersion: state.stateVersion,
          side,
          decision,
          input: structuredClone(input),
          lateRuntime: exportAiRuntimeCheckpoint(input, deckId),
        });
        restoreAiRuntimeCheckpoint(input, deckId, optionalCheckpoint!, {
          preserveLiveCommitment: true,
        });
        return { ok: true };
      }
      this.captureResidentPlanPortfolioFor(record, input);
      decisionInput = input;
    }
    if (this.syncPlayerClock(record, this.now(), clockDecision))
      return { ok: true };
    const directLegalAction =
      decision.selectionKind === "engine_randomized_ice_install_selection" ||
      decision.selectionKind === "engine_randomized_turn_plan_selection" ||
      decision.selectionKind === "engine_randomized_trace_bid_selection"
        ? undefined
        : legalActionForAiDecision(decision, legalActions);
    if (
      decision.selectionKind !== "engine_randomized_ice_install_selection" &&
      decision.selectionKind !== "engine_randomized_turn_plan_selection" &&
      decision.selectionKind !== "engine_randomized_trace_bid_selection" &&
      !directLegalAction
    ) {
      const diagnosticCode = this.captureAiDecisionFailureAttempt(
        record, state, side, legalActions, decisionInput, "apply",
        { code: "ai_decision_action_not_legal" }, { decision },
      );
      return {
        ok: false, code: "ai_decision_action_not_legal",
        ...(diagnosticCode ? { diagnosticCode } : {}),
      };
    }
    const snapshot = this.snapshotFor(
      record.match.matchId,
      state,
      record.match.matchVersion,
      preActionStateSnapshotId(state.stateVersion + 1),
      false,
    );
    const rejectedActionResult = (
      engineError: EngineError,
      selectedAction?: LegalAction,
    ): AiStepResult => {
      const diagnosticCode = this.captureAiDecisionFailureAttempt(
        record,
        state,
        side,
        legalActions,
        decisionInput,
        "apply",
        engineError,
        { decision, ...(selectedAction ? { selectedAction } : {}) },
      );
      return {
        ok: false,
        code: "ai_engine_action_rejected",
        engineErrorCode: engineError.code,
        ...(diagnosticCode ? { diagnosticCode } : {}),
      };
    };
    if (decision.engineCommand && decision.engineCommand.quote.side !== side)
      return rejectedActionResult({
        code: "ERR_WRONG_SIDE",
        message: "Die Auswahl gehört zur anderen Spielseite.",
      });
    let result: Extract<EngineResult, { ok: true }>;
    let legalAction: LegalAction;
    if (decision.selectionKind === "engine_randomized_ice_install_selection") {
      const randomizedResult = this.applyEngineRandomizedIceInstallSelection(
        state,
        {
          ...decision.engineCommand,
          idempotencyKey:
            decision.engineCommand.idempotencyKey ??
            `ai-${side}-${state.stateVersion}`,
        },
        { publicEventsMode: "latest", reinforcedWindowHold: this.windowHoldPolicy(record) },
      );
      if (!randomizedResult.ok) {
        return rejectedActionResult(randomizedResult.error);
      }
      result = randomizedResult;
      legalAction = randomizedResult.receipt.selectedLegalAction;
    } else if (
      decision.selectionKind === "engine_randomized_turn_plan_selection"
    ) {
      const randomizedResult = this.applyEngineRandomizedTurnPlanSelection(
        state,
        {
          ...decision.engineCommand,
          idempotencyKey:
            decision.engineCommand.idempotencyKey ??
            `ai-${side}-${state.stateVersion}`,
        },
        { publicEventsMode: "latest", reinforcedWindowHold: this.windowHoldPolicy(record) },
      );
      if (!randomizedResult.ok) {
        return rejectedActionResult(randomizedResult.error);
      }
      result = randomizedResult;
      legalAction = randomizedResult.receipt.selectedLegalAction;
    } else if (
      decision.selectionKind === "engine_randomized_trace_bid_selection"
    ) {
      const randomizedResult = this.applyEngineRandomizedTraceBidSelection(
        state,
        {
          ...decision.engineCommand,
          idempotencyKey:
            decision.engineCommand.idempotencyKey ??
            `ai-${side}-${state.stateVersion}`,
        },
        { publicEventsMode: "latest", reinforcedWindowHold: this.windowHoldPolicy(record) },
      );
      if (!randomizedResult.ok) {
        return rejectedActionResult(randomizedResult.error);
      }
      result = randomizedResult;
      legalAction = randomizedResult.receipt.selectedLegalAction;
    } else {
      const directResult = this.applyEngineAction(
        state,
        {
          matchId: record.match.matchId,
          side,
          actionId: directLegalAction!.actionId,
          clientKnownStateVersion: state.stateVersion,
          ...(decision.selectedChoices
            ? { selectedChoices: decision.selectedChoices }
            : {}),
          idempotencyKey: `ai-${side}-${state.stateVersion}`,
        },
        { publicEventsMode: "latest", reinforcedWindowHold: this.windowHoldPolicy(record) },
      );
      if (!directResult.ok) {
        return rejectedActionResult(directResult.error, directLegalAction);
      }
      result = directResult;
      legalAction = directLegalAction!;
    }
    const event: GameEvent = {
      ...result.event,
      publicPayload: {
        ...result.event.publicPayload,
        aiReasonCode: decision.reasonCode,
        aiExplanation: decision.explanation,
        ...(decision.decisionDebug
          ? {
              aiDecisionDebug: replayDecisionDebug(
                decision.decisionDebug,
                side,
              ),
            }
          : {}),
        ...(decision.fallbackUsed ? { aiFallbackUsed: true } : {}),
        ...(decision.timeoutUsed ? { aiTimeoutUsed: true } : {}),
        ...(typeof decision.confidence === "number"
          ? { aiConfidence: decision.confidence }
          : {}),
      },
    };
    const barrier = isHiddenInfoBarrier(event);
    record.stateSnapshots.push({ ...snapshot, hiddenInfoBarrier: barrier });
    const occurredAt = this.now();
    const trace = aiDecisionTraceFor(
      record,
      event,
      side,
      state,
      snapshot,
      legalActions,
      legalAction,
      decision,
      decisionInput,
      normalizeAiDecisionTraceMode(record.match.aiTraceMode),
      occurredAt,
    );
    if (trace) {
      const traces = record.aiDecisionTraces ?? [];
      traces.push(trace);
      record.aiDecisionTraces = traces;
    }
    advanceCardOrders(record, result.state);
    record.gameState = result.state;
    this.preparedAiDecisions.delete(record.match.matchId);
    this.aiFailures.delete(record.match.matchId);
    record.eventLog.push(
      toEventRecord(
        record.match.matchId,
        event,
        barrier,
        record.spectatorHistoryRevision ?? 0,
      ),
    );
    record.match.matchVersion += 1;
    record.match.updatedAt = occurredAt;
    if (result.state.winner) this.finalizeFinishedMatch(record);
    return { ok: true };
  }

  private captureAiDecisionFailureAttempt(
    record: StoredMatch,
    state: GameState,
    side: Side,
    legalActions: readonly LegalAction[],
    decisionInput: AiDecisionInputWithDeckCapabilities | undefined,
    phase: AiDecisionFailurePhase,
    error: unknown,
    failureContext?: {
      decision?: AiDecision;
      selectedAction?: LegalAction;
    },
  ): string | undefined {
    this.rememberAiFailure(
      record.match.matchId,
      state.stateVersion,
      aiFailureSite(error, [
        phase,
        failureContext?.selectedAction?.type ?? "",
        failureContext?.decision?.selectionKind ?? "",
      ]),
    );
    const anchorEvent = record.eventLog.at(-1);
    if (!anchorEvent) return undefined;
    const decisionIndex = nextAiDecisionIndex(record);
    const diagnosticCode = `ai_attempt_${record.match.matchId}_${decisionIndex}`;
    const createdAt = this.now();
    const failure = structuredAiDecisionFailure(error);
    const selectedAction = failureContext?.selectedAction;
    const decision = failureContext?.decision;
    const snapshot = this.snapshotFor(
      record.match.matchId,
      state,
      record.match.matchVersion,
      aiAttemptStateSnapshotId(decisionIndex),
      false,
    );
    const beliefState = beliefCaptureFor(record, state, side);
    const turn =
      chronicleTurnNumberForEvent(
        record.eventLog.map((entry) => entry.publicPayload),
        anchorEvent.eventId,
        record.publicHistoryPrefix?.chronicle,
      ) ?? 1;
    const privateDebug = privateFailureDecisionDebug(decision);
    const incidentReference = createIssueReference();
    const errorClass = phase === "apply"
      ? (recordValue(error)?.code === "ai_decision_action_not_legal"
        ? "ai_decision_action_not_legal" : "ai_engine_action_rejected")
      : "ai_decision_failed";
    const trace: AiDecisionTraceRecord = {
      matchId: record.match.matchId,
      eventId: anchorEvent.eventId,
      stateVersion: state.stateVersion,
      matchVersion: record.match.matchVersion,
      side,
      turn,
      decisionIndex,
      ...(selectedAction
        ? {
            selectedActionId: selectedAction.actionId,
            selectedActionType: selectedAction.type,
          }
        : {}),
      createdAt,
      schemaVersion: "ai-decision-failure-attempt-v1",
      traceJson: {
        schemaVersion: "ai-decision-failure-attempt-v1",
        incidentReference,
        privateDiagnosticErrorClass: errorClass,
        ...(privateDebug ? { privateDiagnosticDecision: privateDebug } : {}),
        attempt: {
          outcome: "failed",
          phase,
          code:
            phase === "apply"
              ? "ai_engine_action_rejected"
              : phase === "input"
                ? "ai_input_exception"
                : "ai_decision_exception",
          diagnosticCode,
          actorSide: side,
          stateVersion: state.stateVersion,
          matchVersion: record.match.matchVersion,
          eventAnchorId: anchorEvent.eventId,
          legalActionTypes: [
            ...new Set(legalActions.map((action) => action.type)),
          ].sort(),
          ...(selectedAction
            ? {
                selectedActionId: selectedAction.actionId,
                selectedActionType: selectedAction.type,
              }
            : {}),
          ...(decision
            ? {
                decision: {
                  selectionKind: decision.selectionKind ?? "direct",
                  ...(decision.selectionKind ===
                    "engine_randomized_ice_install_selection" ||
                  decision.selectionKind ===
                    "engine_randomized_turn_plan_selection" ||
                  decision.selectionKind ===
                    "engine_randomized_trace_bid_selection"
                    ? { engineCommand: structuredClone(decision.engineCommand) }
                    : {
                        actionId: decision.actionId,
                        ...(decision.selectedChoices
                          ? {
                              selectedChoices: structuredClone(
                                decision.selectedChoices,
                              ),
                            }
                          : {}),
                      }),
                },
              }
            : {}),
          ...failure,
        },
        historicalAudit: historicalFailureAuditFor(
          state,
          snapshot,
          anchorEvent.eventId,
          side,
          legalActions,
          beliefState,
          decisionInput,
          selectedAction,
        ),
      },
    };
    const traces = record.aiDecisionTraces ?? [];
    traces.push(trace);
    record.aiDecisionTraces = traces;
    record.stateSnapshots.push(snapshot);
    this.diagnosticCaptures.capture(record, side, createdAt, incidentReference, trace, errorClass);
    return diagnosticCode;
  }

  private aiTurnPresentationFor(
    record: StoredMatch,
    side: Side,
  ): AiTurnPresentationState | undefined {
    if (!record.gameState || !record.match.aiControllers) return undefined;
    if (record.match.status !== "active") {
      return {
        canAdvanceAi: false,
        pacingMode: record.match.aiPacingMode ?? "fast",
      };
    }
    const activeAiSide = this.aiControllableSide(record);
    return {
      ...(activeAiSide ? { activeAiSide } : {}),
      ...(this.pendingRunnerWindow(record) ? { optionalRunnerWindow: true as const } : {}),
      canAdvanceAi: Boolean(
        record.match.status === "active" &&
        activeAiSide &&
        (record.match.mode === "ai_vs_ai" || !this.isAiSide(record, side)) &&
        !record.gameState.winner,
      ),
      pacingMode: record.match.aiPacingMode ?? "fast",
    };
  }

  private aiControllableSide(record: StoredMatch): Side | undefined {
    const state = record.gameState;
    if (!state) return undefined;
    if (this.pendingRunnerWindow(record)) return "corp";
    const side = currentSideOffers(state).aiDecisionSide;
    return side && this.isAiSide(record, side) ? side : undefined;
  }

  private isAiSide(record: StoredMatch, side: Side): boolean {
    return record.match.aiControllers?.[side]?.type === "ai";
  }

  private async mustLoad(
    matchId: string,
    options?: { includeStateSnapshots?: boolean },
  ): Promise<StoredMatch | undefined> {
    return this.storage.load(matchId, options);
  }

  private async mustLoadForAction(
    matchId: string,
    input: ActionPersistenceLoadInput,
  ): Promise<StoredMatch | undefined> {
    if (this.storage.loadForAction && this.storage.saveActionDelta) {
      const record = await this.storage.loadForAction(matchId, input);
      if (!record || record.actionPersistenceBaseline) return record;
    }
    return this.storage.load(matchId, { includeStateSnapshots: false });
  }

  private windowHoldPolicy(
    record: StoredMatch,
  ): NonNullable<GameState["reinforcedWindowHold"]> {
    return {
      corp:
        !this.isAiSide(record, "corp") &&
        record.windowHoldModes?.corp === "reinforced",
      runner:
        !this.isAiSide(record, "runner") &&
        record.windowHoldModes?.runner === "reinforced",
    };
  }

  async setWindowHoldMode(
    {
      matchId,
      side,
      sessionToken,
    }: { matchId: string; side: Side; sessionToken: string },
    mode: WindowHoldMode,
    isCurrentConnection: () => boolean = () => true,
  ) {
    return this.withMatchLock(matchId, async () => {
      const partial =
        this.storage.loadForConnection && this.storage.saveWindowHoldModes;
      const record = partial
        ? await this.storage.loadForConnection!(matchId)
        : await this.storage.load(matchId);
      if (!isCurrentConnection()) return;
      if (!record || !this.authenticate(record, side, sessionToken))
        return { error: "unauthorized" as const };
      if (!isWindowHoldMode(mode)) return { error: "bad_request" as const };
      record.windowHoldModes = { ...record.windowHoldModes, [side]: mode };
      if (partial) await this.storage.saveWindowHoldModes!(record);
      else await this.storage.save(record);
      return { matchId, side, mode };
    });
  }

  async setCardOrder(
    {
      matchId,
      side,
      sessionToken,
    }: { matchId: string; side: Side; sessionToken: string },
    submission: BoardCardOrderSubmission,
    isCurrentConnection: () => boolean,
  ) {
    return this.withMatchLock(matchId, async () => {
      const record =
        this.storage.loadForConnection && this.storage.saveCardOrders
          ? await this.storage.loadForConnection(matchId)
          : await this.storage.load(matchId);
      if (!isCurrentConnection()) return;
      if (
        !record ||
        !this.authenticate(record, side, sessionToken) ||
        this.isAiSide(record, side)
      )
        return { error: "unauthorized" as const };
      if (record.match.status !== "active" || !record.gameState)
        return { error: "match_not_active" as const };
      record.cardOrders ??= {};
      const order = changeCardOrder(
        record.gameState,
        record.cardOrders,
        side,
        submission,
      );
      if (!order) return { error: "stale_match" as const };
      if (this.storage.loadForConnection && this.storage.saveCardOrders)
        await this.storage.saveCardOrders(record);
      else await this.storage.save(record);
      return {
        matchId,
        matchVersion: record.match.matchVersion,
        zone: submission.zone,
        order,
      };
    });
  }

  private async loadConnection(
    matchId: string,
  ): Promise<StoredMatch | undefined> {
    return this.storage.loadForConnection && this.storage.saveConnection
      ? this.storage.loadForConnection(matchId)
      : this.storage.load(matchId);
  }

  private authenticate(
    record: StoredMatch,
    side: Side,
    sessionToken: string,
  ): SessionRecord | undefined {
    const hash = this.hashToken(sessionToken);
    const token = record.tokens.find(
      (candidate) =>
        candidate.kind === "session" &&
        candidate.tokenHash === hash &&
        !candidate.revokedAt,
    );
    if (!token) return undefined;
    return record.sessions.find(
      (session) => session.side === side && session.sessionTokenHash === hash,
    );
  }

  private authenticateForRecreate(
    record: StoredMatch,
    side: Side,
    sessionToken: string,
  ): SessionRecord | undefined {
    const active = this.authenticate(record, side, sessionToken);
    if (active) return active;
    if (!isTerminalStatus(record.match.status)) return undefined;
    const hash = this.hashToken(sessionToken);
    return record.sessions.find(
      (session) => session.side === side && session.sessionTokenHash === hash,
    );
  }

  private findToken(
    record: StoredMatch,
    token: string,
    kind: TokenKind,
  ): TokenRecord | undefined {
    const hash = this.hashToken(token);
    return record.tokens.find(
      (candidate) =>
        candidate.kind === kind &&
        candidate.tokenHash === hash &&
        !candidate.revokedAt &&
        !candidate.usedAt,
    );
  }

  private joinUrl(matchId: string, token: string): string {
    return `${this.webBaseUrl}/?matchId=${encodeURIComponent(matchId)}&joinToken=${encodeURIComponent(token)}`;
  }

  private replaceOpenJoinToken(
    record: StoredMatch,
    joinSide: Side,
    now: string,
  ): string {
    record.tokens = record.tokens.map((candidate) =>
      candidate.kind === "join" &&
      candidate.allowedSide === joinSide &&
      !candidate.usedAt &&
      !candidate.revokedAt
        ? { ...candidate, revokedAt: now }
        : candidate,
    );
    const token = generateToken();
    record.tokens.push(
      this.tokenRecord(record.match.matchId, joinSide, "join", token, now),
    );
    return token;
  }

  private resolveJoinTokenForJoinInput(
    record: StoredMatch,
    token: string | undefined,
  ): TokenRecord | undefined {
    const candidate = token?.trim();
    if (candidate) return this.findToken(record, candidate, "join");
    if (
      record.match.mode !== "human_vs_human" ||
      record.match.status !== "pending" ||
      record.match.series?.previousMatchId ||
      !record.match.isPublic
    )
      return undefined;
    return this.openJoinToken(record);
  }

  private openJoinToken(
    record: Pick<StoredMatch, "tokens" | "sessions">,
  ): TokenRecord | undefined {
    return record.tokens.find(
      (candidate) =>
        candidate.kind === "join" &&
        !candidate.revokedAt &&
        !candidate.usedAt &&
        !record.sessions.some(
          (session) => session.side === candidate.allowedSide,
        ),
    );
  }

  private revokeAllTokens(record: StoredMatch, now: string): void {
    record.tokens = record.tokens.map((token) =>
      token.revokedAt ? token : { ...token, revokedAt: now },
    );
  }

  private revokeTokenByHash(
    record: StoredMatch,
    kind: TokenKind,
    tokenHash: string,
    now: string,
  ): void {
    if (kind === "session" && record.match.series) {
      const session = record.sessions.find((seat) => seat.sessionTokenHash === tokenHash);
      if (session) this.trackSeriesSeat(record, session, false);
      this.updateSeriesPause(record);
    }
    record.tokens = record.tokens.map((token) =>
      token.kind === kind && token.tokenHash === tokenHash && !token.revokedAt
        ? { ...token, revokedAt: now }
        : token,
    );
  }

  private tokenRecord(
    matchId: string,
    side: Side,
    kind: TokenKind,
    token: string,
    now: string,
  ): TokenRecord {
    return {
      tokenId: randomId("token"),
      matchId,
      kind,
      allowedSide: side,
      tokenHash: this.hashToken(token),
      createdAt: now,
    };
  }

  private hashToken(token: string): string {
    return `sha256:${createHash("sha256").update(`${this.tokenSalt}:${token}`).digest("hex")}`;
  }

  private receiptFor(
    record: StoredMatch,
    side: Side,
    idempotencyKey: string,
    accepted: boolean,
    errorCode?: string,
  ): ActionReceipt {
    if (!record.gameState) throw new Error("match_not_active");
    return {
      idempotencyKey,
      matchId: record.match.matchId,
      side,
      accepted,
      stateVersionBefore: record.gameState.stateVersion,
      stateVersionAfter: record.gameState.stateVersion,
      stateHashAfter: hashState(record.gameState),
      ...(errorCode ? { errorCode } : {}),
    };
  }

  private snapshotFor(
    matchId: string,
    gameState: GameState,
    matchVersion: number,
    snapshotId: StateSnapshotId,
    hiddenInfoBarrier: boolean,
  ): StateSnapshot {
    return {
      snapshotId,
      matchId,
      stateVersion: gameState.stateVersion,
      matchVersion,
      stateHash: hashState(gameState),
      gameState: cloneGameStateWithoutEventLog(gameState),
      createdAt: this.now(),
      hiddenInfoBarrier,
    };
  }

  private webSocketUrl(): string {
    return `${this.serverBaseUrl.replace(/^http:/, "ws:").replace(/^https:/, "wss:")}/ws`;
  }

  private async withMatchLock<T>(
    matchId: string,
    work: () => Promise<T>,
  ): Promise<T> {
    // Count queued as well as executing transitions. Nested series creation
    // remains part of the already admitted operation, not a second owner.
    return this.updateAdmission.run(() =>
      this.withAdmittedMatchLock(matchId, work),
    );
  }

  private async withAdmittedMatchLock<T>(
    matchId: string,
    work: () => Promise<T>,
  ): Promise<T> {
    const previous = this.locks.get(matchId) ?? Promise.resolve();
    let release: () => void = () => undefined;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const lock = previous.then(() => current);
    this.locks.set(matchId, lock);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.locks.get(matchId) === lock) this.locks.delete(matchId);
    }
  }

  private withAdmittedMatchLocks<T>(
    matchIds: readonly string[],
    work: () => Promise<T>,
  ): Promise<T> {
    const [first, ...remaining] = matchIds;
    return first === undefined
      ? work()
      : this.withAdmittedMatchLock(first, () =>
          this.withAdmittedMatchLocks(remaining, work),
        );
  }
}

function assignedStandardDeckRef(
  record: StoredMatch,
  side: Side,
): StandardDeckGuideRef | undefined {
  const assignment = record.match.deckSetup.assignment;
  if (!assignment) return undefined;
  const snapshot = assignedDeckSnapshot(record, side);
  return snapshot ? standardDeckGuideRefForSnapshot(snapshot) : undefined;
}

function matchResponseIdentity(payload: ServicePayload) {
  return {
    opponentStatus: payload.opponentStatus,
    ...(!isSidePayload(payload) && payload.seriesWaitPaused && { seriesWaitPaused: true as const }),
    ...(!isSidePayload(payload) && payload.seriesJoinDeadline && { seriesJoinDeadline: payload.seriesJoinDeadline }),
    ...(isSidePayload(payload) && payload.seriesGame && { seriesGame: payload.seriesGame }),
    ...(isSidePayload(payload) && payload.humanAiInterruption && { humanAiInterruption: payload.humanAiInterruption }),
    ...(isSidePayload(payload) && payload.matchInterruption && { matchInterruption: payload.matchInterruption }),
    ...(isSidePayload(payload) && payload.matchResumePending && { matchResumePending: true as const }),
    ...(isSidePayload(payload) && payload.matchPauseRequest && { matchPauseRequest: payload.matchPauseRequest }),
    ...(isSidePayload(payload) && payload.matchInactivityWarning && { matchInactivityWarning: payload.matchInactivityWarning }),
    ...(isSidePayload(payload) && payload.canAbortWithoutRating && { canAbortWithoutRating: true as const }),
    ...(isSidePayload(payload) && payload.cardOrders && { cardOrders: payload.cardOrders }),
    ...(isSidePayload(payload) &&
      payload.deckIcons && { deckIcons: payload.deckIcons }),
    ...(isSidePayload(payload) && payload.ownPortrait && {
      ownPortrait: payload.ownPortrait,
    }),
  };
}

function isSidePayload(payload: ServicePayload): payload is SidePayload {
  return "playerView" in payload;
}

function retentionProtectionPayload(record: StoredMatch): {
  retentionProtected: boolean;
  retentionProtectedAt?: string;
} {
  if (record.match.retentionProtection?.protected !== true)
    return { retentionProtected: false };
  return {
    retentionProtected: true,
    ...(record.match.retentionProtection.protectedAt
      ? { retentionProtectedAt: record.match.retentionProtection.protectedAt }
      : {}),
  };
}

function isTerminalStatus(status: MatchStatus): boolean {
  return (
    status === "cancelled" ||
    status === "abandoned" ||
    status === "forfeited" ||
    status === "finished"
  );
}

function isCompletedGameStatus(
  status: MatchStatus,
): status is Extract<MatchStatus, "finished" | "forfeited"> {
  return status === "finished" || status === "forfeited";
}

function publicMatchStatusPriority(
  status: PublicMatchListEntry["status"],
): number {
  if (status === "open") return 0;
  if (status === "active") return 1;
  return 2;
}

function accountMatchSession(
  record: Pick<StoredMatch, "match" | "sessions" | "startLobby">,
  slot: ApiSeriesPlayerSlot,
): SessionRecord | undefined {
  // Before the start, a random side may still be undecided.
  if (record.match.status !== "active")
    return record.sessions[slot === "player_a" ? 0 : 1];
  const side = sideForPlayerSlot(record, slot);
  return record.sessions.find((session) => session.side === side);
}

function sideForPlayerSlot(
  record: Pick<StoredMatch, "match" | "sessions" | "startLobby">,
  participantSlot: ApiSeriesPlayerSlot,
): Side | undefined {
  const series = record.match.series;
  if (series)
    return series.runnerPlayer === participantSlot
      ? "runner"
      : series.corpPlayer === participantSlot
        ? "corp"
        : undefined;
  const assignment =
    record.match.deckSetup.assignment ?? record.startLobby?.sideAssignment;
  if (assignment)
    return assignment.runnerPlayer === participantSlot
      ? "runner"
      : assignment.corpPlayer === participantSlot
        ? "corp"
        : undefined;
  const hostSide = record.sessions[0]?.side;
  if (!hostSide) return undefined;
  return participantSlot === "player_a" ? hostSide : opposite(hostSide);
}

function isVoidedAfterAiFailure(record: StoredMatch): boolean {
  return (
    record.match.status === "cancelled" &&
    record.lifecycleResult?.reason === "ai_failure"
  );
}

function isSeriesGameCompleteForNext(record: StoredMatch): boolean {
  if (!record.gameState) return false;
  if (isVoidedAfterAiFailure(record)) return true;
  if (record.match.status === "finished" && Boolean(record.gameState.winner))
    return true;
  return (
    record.match.status === "forfeited" &&
    record.lifecycleResult?.reason === "forfeit" &&
    Boolean(record.lifecycleResult.winnerSide)
  );
}

function isWaitingSeriesGame(match: MatchRecord) {
  return match.status === "pending" && match.mode === "human_vs_human" &&
    !!match.series?.previousMatchId;
}

function isCancellableLobbyStatus(status: MatchStatus): boolean {
  return (
    status === "pending" ||
    status === "waiting_for_runner" ||
    status === "waiting_for_corp" ||
    status === "waiting_for_joiner_decks" ||
    status === "ready_check" ||
    status === "countdown"
  );
}

function isHostSession(record: StoredMatch, session: SessionRecord): boolean {
  return record.sessions[0]?.sessionId === session.sessionId;
}

function normalizeMatchFormat(
  matchFormat: MatchFormat | undefined,
): MatchFormat {
  if (isSeriesMatchFormat(matchFormat)) return matchFormat;
  return "rules_match";
}

function isSeriesMatchFormat(
  matchFormat: MatchFormat | undefined,
): matchFormat is ApiSeriesMode {
  return (
    matchFormat === "two_game_side_swap" ||
    matchFormat === "fixed_pairing_repeat"
  );
}

function normalizeSeriesGamesPlanned(value: number | undefined): number {
  return boundedWholeNumber(value, 2, 2, 6);
}

function normalizeMatchCardPool(
  cardPool: MatchCardPool | undefined,
): MatchCardPool {
  if (cardPool === undefined) return "originalset";
  if (!isApiMatchCardPool(cardPool)) throw new Error("match_card_pool_invalid");
  return cardPool;
}

function normalizePlayerClockConfig(
  config: ApiPlayerClockConfig | undefined,
): ApiPlayerClockConfig {
  if (!config || config.mode !== "player_clock") return { mode: "none" };
  const startingTimeMs = boundedWholeNumber(
    config.startingTimeMs,
    5 * 60_000,
    60_000,
    120 * 60_000,
  );
  const gracePeriodMs = boundedWholeNumber(
    config.gracePeriodMs,
    10_000,
    0,
    60_000,
  );
  const graceReset = config.graceReset ?? DEFAULT_PLAYER_CLOCK_GRACE_RESET;
  return { mode: "player_clock", startingTimeMs, gracePeriodMs, graceReset };
}

function normalizeAiDecisionTraceMode(value: unknown): AiDecisionTraceMode {
  return value === "summary" || value === "detailed" ? value : "off";
}

function timeSpentFromBudget(
  startingTimeMs: number,
  remainingMs: Record<Side, number>,
): Record<Side, number> {
  return {
    runner: startingTimeMs - remainingMs.runner,
    corp: startingTimeMs - remainingMs.corp,
  };
}

function humanPlayerClockSide(mode: MatchMode): Side | undefined {
  if (mode === "human_runner_vs_corp_ai") return "runner";
  if (mode === "human_corp_vs_runner_ai") return "corp";
  return undefined;
}

function playerClockActivityEndMs(
  mode: MatchMode,
  clock: PlayerClockState,
  activity: PlayerClockActivityState,
  nowMs: number,
): number {
  if (humanPlayerClockSide(mode) !== activity.decisionOwnerSide) return nowMs;
  const endMs =
    activity.pausedAtMs ?? clock.visibilityExpiresAtMs ?? activity.startedAtMs;
  return Math.max(activity.startedAtMs, Math.min(nowMs, endMs));
}

// The previous interval has already been settled by syncPlayerClock.
function setPlayerClockVisibility(
  clock: PlayerClockState,
  side: Side,
  visible: boolean,
  nowMs: number,
): void {
  const activity =
    clock.activity?.decisionOwnerSide === side ? clock.activity : undefined;
  if (visible) {
    clock.visibilityExpiresAtMs = nowMs + PLAYER_CLOCK_VISIBILITY_LEASE_MS;
    if (activity?.pausedAtMs !== undefined) {
      activity.startedAtMs += nowMs - activity.pausedAtMs;
      delete activity.pausedAtMs;
    }
  } else {
    delete clock.visibilityExpiresAtMs;
    if (activity) activity.pausedAtMs ??= nowMs;
  }
}

function settlePlayerClockActivity(
  clock: PlayerClockState,
  activity: PlayerClockActivityState,
  nowMs: number,
): boolean {
  const graceMs = clock.mode === "player_clock" ? clock.gracePeriodMs : 0;
  const deltaMs = Math.max(
    0,
    nowMs - activity.startedAtMs - graceMs - activity.chargedMs,
  );
  if (deltaMs === 0) return false;
  activity.chargedMs += deltaMs;
  const side = activity.decisionOwnerSide;
  if (clock.mode === "none") {
    clock.consumedMs[side] += deltaMs;
    return false;
  }
  clock.remainingMs[side] = Math.max(0, clock.remainingMs[side] - deltaMs);
  return clock.remainingMs[side] === 0;
}

function initialPlayerClockState(
  config: ApiPlayerClockConfig,
): PlayerClockState {
  if (config.mode !== "player_clock") {
    return {
      mode: "none",
      consumedMs: { runner: 0, corp: 0 },
    };
  }
  return {
    mode: "player_clock",
    startingTimeMs: config.startingTimeMs ?? 5 * 60_000,
    gracePeriodMs: config.gracePeriodMs ?? 10_000,
    graceReset: config.graceReset ?? DEFAULT_PLAYER_CLOCK_GRACE_RESET,
    remainingMs: {
      runner: config.startingTimeMs ?? 5 * 60_000,
      corp: config.startingTimeMs ?? 5 * 60_000,
    },
    consumedMs: { runner: 0, corp: 0 },
  };
}

function timeExpiredEventRecord(
  matchId: string,
  stateVersion: number,
  expiredSide: Side,
  winnerSide: Side,
  occurredAt: string,
  finalStateHash: string,
  historyRevision: number,
): EventRecord {
  const event: PublicGameEvent = {
    eventId: stateVersion + 2,
    type: "time_expired",
    stateVersionBefore: stateVersion,
    stateVersionAfter: stateVersion,
    historyRevision,
    publicPayload: {
      type: "time_expired",
      actionType: "time_expired",
      actor: expiredSide,
      winnerSide,
      loserSide: expiredSide,
      occurredAt,
      label: `${expiredSide === "runner" ? "Runner" : "Korp"} verliert durch Zeitablauf.`,
    },
  };
  return {
    eventId: event.eventId,
    matchId,
    stateVersionBefore: stateVersion,
    stateVersionAfter: stateVersion,
    stateHashAfter: finalStateHash,
    publicPayload: event,
    privatePayloadLocalOnly: false,
    hiddenInfoBarrier: false,
  };
}

function boundedWholeNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function agendaPointsToWinFor(
  _matchFormat: MatchFormat,
  explicit: number | undefined,
): number {
  if (typeof explicit === "number" && Number.isFinite(explicit) && explicit > 0)
    return Math.floor(explicit);
  return RULE_AGENDA_POINTS_TO_WIN;
}

function normalizeCountdownSeconds(value: number | undefined): 3 | 5 | 10 {
  return value === 5 || value === 10 ? value : 3;
}

function sideForSeriesPlayer(
  assignment: MatchStartLobbyState["sideAssignment"],
  player: SeriesPlayerSlot,
): Side {
  return assignment.runnerPlayer === player ? "runner" : "corp";
}

function connectionQualityFor(
  session: SessionRecord | undefined,
  now: string,
): ConnectionQuality {
  if (!session?.connected) return "offline";
  const age = new Date(now).getTime() - new Date(session.lastSeenAt).getTime();
  if (Number.isFinite(age) && age > 30_000) return "unstable";
  return "online";
}

function toEventRecord(
  matchId: string,
  event: GameEvent,
  barrier: boolean,
  historyRevision: number,
): EventRecord {
  return projectEngineEventToServerRecord(
    matchId,
    event,
    barrier,
    historyRevision,
  );
}

function replayIndexEntryFor(
  record: StoredMatch,
  checks?: ReturnType<typeof replayStateHashChecks>,
): ReplayIndexEntry {
  const names = participantNamesForReplay(record);
  const winner = record.match.winner ?? record.gameState.winner ?? undefined;
  return {
    replayId: `replay:${record.match.matchId}`,
    matchId: record.match.matchId,
    status: record.match.status,
    baseline: record.match.baseline,
    matchMode: record.match.mode,
    matchFormat: record.match.settings.matchFormat,
    createdAt: record.match.createdAt,
    updatedAt: record.match.updatedAt,
    ...(winner ? { winner } : {}),
    finalStateHash: hashState(record.gameState),
    replayCheckStatus: checks ? "verified" : "unchecked",
    ...(checks ? { replayOk: checks.errors.length === 0 } : {}),
    participantNames: names,
    participantSides: replayParticipantSides(record),
  };
}

function legalActionForAiDecision(
  decision: AiDecision,
  legalActions: readonly LegalAction[],
): LegalAction | undefined {
  if (decision.selectionKind === "engine_randomized_ice_install_selection") {
    return undefined;
  }
  if (decision.selectionKind === "engine_randomized_turn_plan_selection") {
    return undefined;
  }
  if (decision.selectionKind === "engine_randomized_trace_bid_selection") {
    return undefined;
  }
  return legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  );
}

export type PublicMatchListCandidate = Pick<
  StoredMatch,
  "match" | "sessions" | "tokens" | "resultSnapshot"
> & {
  /** Internal visibility/origin evidence; never returned as a private marker. */
  privateSealedOrigin?: true;
  countdownSeconds?: 3 | 5 | 10;
  preselectedDecks?: boolean;
  hasGameState: boolean;
  winner?: NonNullable<GameState["winner"]>;
};

/** Only the admission-time snapshot bindings establish deck acquisition mode.
 * A missing or contradictory historical binding is intentionally unknown. */
function matchDeckMode(
  match: MatchRecord,
  sealedOrigin: boolean,
): ApiMatchDeckMode | undefined {
  const decks = match.deckSetup;
  const participants = decks?.participants;
  if (sealedOrigin) return participants ? undefined : "sealed";
  if (!participants?.player_a?.runnerSnapshotId ||
      !participants.player_a.corpSnapshotId ||
      !participants.player_b?.runnerSnapshotId ||
      !participants.player_b.corpSnapshotId) return undefined;
  const assignment = decks.assignment;
  if (assignment) {
    const runner = participants[assignment.runnerPlayer];
    const corp = participants[assignment.corpPlayer];
    if (runner?.runnerSnapshotId !== decks.runnerSnapshotId ||
        corp?.corpSnapshotId !== decks.corpSnapshotId ||
        runner.runner?.deckHash !== decks.runner?.deckHash ||
        corp.corp?.deckHash !== decks.corp?.deckHash) return undefined;
  }
  return "constructed";
}

function recentDeckMode(
  record: Pick<StoredMatch, "match" | "privateSealedSolo" | "privateDeckSnapshots">,
): { deckMode?: ApiMatchDeckMode } {
  const sealed = record.privateSealedSolo;
  const decks = record.match.deckSetup;
  if (sealed && (record.privateDeckSnapshots || !sealed.sessionId ||
      sealed.matchId !== record.match.matchId ||
      sealed.runner?.deckSnapshotId !== decks?.runnerSnapshotId ||
      sealed.corp?.deckSnapshotId !== decks?.corpSnapshotId ||
      sealed.runner?.deckHash !== decks?.runner?.deckHash ||
      sealed.corp?.deckHash !== decks?.corp?.deckHash)) return {};
  const deckMode = matchDeckMode(record.match, Boolean(sealed));
  return deckMode ? { deckMode } : {};
}

function publicReplayAccess(match: MatchRecord): ReplaySharing {
  if (!match.isPublic) return "private";
  return match.replaySharing === "view" || match.replaySharing === "download"
    ? match.replaySharing : "private";
}

function spectatorSettingOf(record: Pick<StoredMatch, "match">) {
  return record.match.spectatorsAllowed === false
    ? { spectatorsAllowed: false as const }
    : {};
}

function publicMatchListCandidateFor(
  record: StoredMatch,
): PublicMatchListCandidate {
  return {
    ...(record.startLobby
      ? {
          countdownSeconds: record.startLobby.countdownSeconds,
          preselectedDecks: Boolean(record.startLobby.preselectedDecks),
        }
      : {}),
    match: record.match,
    ...(record.privateSealedSolo ? { privateSealedOrigin: true as const } : {}),
    sessions: record.sessions,
    tokens: record.tokens,
    hasGameState: Boolean(record.gameState),
    ...(record.gameState?.winner ? { winner: record.gameState.winner } : {}),
    ...(record.resultSnapshot ? { resultSnapshot: record.resultSnapshot } : {}),
  };
}

function participantNamesForReplay(
  record: Pick<StoredMatch, "match" | "sessions">,
): ReplayIndexEntry["participantNames"] {
  const bySide: ReplayIndexEntry["participantNames"] = {};
  for (const session of record.sessions) {
    if (session.side === "runner" && !bySide.runner)
      bySide.runner = session.displayName;
    if (session.side === "corp" && !bySide.corp)
      bySide.corp = session.displayName;
  }
  if (record.match.aiControllers?.runner?.type === "ai")
    bySide.runner = computerDisplayNameForSide(record.match, "runner");
  if (record.match.aiControllers?.corp?.type === "ai")
    bySide.corp = computerDisplayNameForSide(record.match, "corp");
  return bySide;
}

function replayParticipantSides(
  record: StoredMatch,
): Record<SeriesPlayerSlot, Side> {
  const assignment =
    record.match.deckSetup.assignment ?? record.startLobby?.sideAssignment;
  if (assignment) {
    return {
      player_a: assignment.runnerPlayer === "player_a" ? "runner" : "corp",
      player_b: assignment.runnerPlayer === "player_b" ? "runner" : "corp",
    };
  }
  const playerASide = record.sessions[0]?.side ?? "runner";
  return { player_a: playerASide, player_b: opposite(playerASide) };
}

function replayEventsForPerspective(
  record: StoredMatch,
  perspective: ReplayPerspective,
): PublicGameEvent[] {
  return projectReplayEventsForPerspective(record.eventLog, perspective, record.gameState);
}

function replayStateHashChecks(record: StoredMatch): {
  byEventId: Record<
    string,
    ReplayStateHashCheck & { randomDrawCounters: number[] }
  >;
  errors: string[];
} {
  const byEventId: Record<
    string,
    ReplayStateHashCheck & { randomDrawCounters: number[] }
  > = {};
  const errors: string[] = [];
  const initial = record.stateSnapshots.find(
    (snapshot) => snapshot.snapshotId === INITIAL_STATE_SNAPSHOT_ID,
  )?.gameState;
  if (!initial) {
    errors.push("initial_snapshot_missing");
    return { byEventId, errors };
  }

  const replay = replayEvents(initial, record.gameState.eventLog, {
    onEventChecked({ eventId, ...check }) {
      if (!check.ok) {
        byEventId[eventId] = { ...check, randomDrawCounters: [] };
        errors.push(`${check.reason}:${eventId}`);
        return;
      }
      const { randomCounterBefore, randomCounterAfter, ...hashCheck } = check;
      const randomDrawCounters: number[] = [];
      for (
        let counter = randomCounterBefore;
        counter < randomCounterAfter;
        counter += 1
      ) {
        randomDrawCounters.push(counter);
      }
      byEventId[eventId] = { ...hashCheck, randomDrawCounters };
    },
  });
  if (!replay.ok && errors.length === 0) errors.push("replay_journal_invalid");

  return { byEventId, errors };
}

function replayAnalysisFrames(record: StoredMatch, openHands: boolean): ApiReplayAnalysisFrame[] {
  const statesByVersion = new Map<
    number,
    { state: GameState; persistedHash?: string }
  >();
  for (const snapshot of record.stateSnapshots) {
    statesByVersion.set(snapshot.stateVersion, {
      state: snapshot.gameState,
      persistedHash: snapshot.stateHash,
    });
  }
  statesByVersion.set(record.gameState.stateVersion, {
    state: record.gameState,
    persistedHash: hashState(record.gameState),
  });

  const eventByStateVersion = new Map(
    record.gameState.eventLog.map((event) => [event.stateVersionAfter, event]),
  );
  return [...statesByVersion.values()]
    .sort((left, right) => left.state.stateVersion - right.state.stateVersion)
    .map(({ state, persistedHash }, index) => {
      const event = eventByStateVersion.get(state.stateVersion);
      const actualHash = hashState(state);
      return replayAnalysisFrameFor(state, {
        openHands,
        index,
        ...(event ? { sourceEventId: event.eventId } : {}),
        stateHashVerified:
          actualHash === persistedHash &&
          (!event || actualHash === event.stateHashAfter),
      });
    });
}

function replayAnalysisFrameFor(
  state: GameState,
  input: {
    openHands: boolean;
    index: number;
    sourceEventId?: MatchEventId;
    stateHashVerified: boolean;
  },
): ApiReplayAnalysisFrame {
  return {
    index: input.index,
    ...(input.sourceEventId ? { sourceEventId: input.sourceEventId } : {}),
    stateVersion: state.stateVersion,
    stateHash: hashState(state),
    stateHashVerified: input.stateHashVerified,
    activeSide: state.activeSide,
    phase: state.phase,
    timingPoint: state.timingPoint,
    playerViews: input.openHands ? {
      runner: replayPlayerViewFor(state, "runner"),
      corp: replayPlayerViewFor(state, "corp"),
    } : buildSpectatorPlayerViews(state),
  };
}

function replayPlayerViewFor(state: GameState, side: Side): PlayerView {
  const { pendingChoice: _pendingChoice, ...view } = getPlayerView(
    state,
    side,
    { publicEventLimit: 0 },
  );
  return {
    ...view,
    publicEvents: [],
    legalActions: [],
  };
}

function replayTimelineStepFor(input: {
  event: PublicGameEvent;
  index: number;
  perspective: ReplayPerspective;
  stateHashAfter: string;
  stateHashCheck: ReplayStateHashCheck & { randomDrawCounters: number[] };
}): ReplayTimelineStep {
  const { event, stateHashCheck } = input;
  const actor = sideValue(event.publicPayload.actor);
  const actionType = stringValue(event.publicPayload.actionType) ?? event.type;
  const label = stringValue(event.publicPayload.label) ?? actionType;
  const decisionDebug = replayDecisionDebugForPerspective(
    event.publicPayload.aiDecisionDebug,
    actor,
    input.perspective,
  );
  return {
    eventId: event.eventId,
    index: input.index,
    ...(actor ? { side: actor } : {}),
    actionType,
    timingPoint: stringValue(event.publicPayload.timingPoint) ?? "unknown",
    label,
    ...(stringValue(event.publicPayload.serverLabel)
      ? { serverLabel: stringValue(event.publicPayload.serverLabel)! }
      : {}),
    stateVersionBefore: event.stateVersionBefore,
    stateVersionAfter: event.stateVersionAfter,
    stateHashAfter: input.stateHashAfter,
    stateHashCheck,
    visibilityClass: event.visibilityClass ?? "public",
    hiddenInfoBarrier: event.visibilityClass === "hidden_info_barrier",
    randomDrawCounters: stateHashCheck.randomDrawCounters,
    eventFamily: replayEventFamily(actionType, event.publicPayload),
    learningHint: replayLearningHint(actionType, event.publicPayload),
    ...(decisionDebug ? { decisionDebug } : {}),
  };
}

function replayDecisionDebugForPerspective(
  debug: unknown,
  actor: Side | undefined,
  perspective: ReplayPerspective,
): Record<string, unknown> | undefined {
  if (!debug || typeof debug !== "object" || Array.isArray(debug))
    return undefined;
  if (perspective !== "local_analysis" && actor && perspective !== actor) {
    return {
      schemaVersion: AI_DECISION_DEBUG_SCHEMA_VERSION,
      redacted: true,
      reason: "side_private_ai_debug",
    };
  }
  return replayDecisionDebug(debug, actor);
}

function replayDecisionDebug(
  debug: unknown,
  actor: Side | undefined,
): Record<string, unknown> | undefined {
  const safeDebug = sanitizeAiDecisionDebug(debug);
  if (!safeDebug) return undefined;
  const result: Record<string, unknown> = {};
  result.schemaVersion = safeDebug.schemaVersion;
  result.aiLevel = safeDebug.aiLevel;
  if (safeDebug.planFirstDecision)
    result.planFirstDecision = safeDebug.planFirstDecision;
  if (typeof safeDebug.summary === "string") result.summary = safeDebug.summary;
  if (typeof safeDebug.planKind === "string")
    result.planKind = safeDebug.planKind;
  if (typeof safeDebug.memoryVersion === "string")
    result.memoryVersion = safeDebug.memoryVersion;
  if (Array.isArray(safeDebug.rankedAlternatives))
    result.rankedAlternatives = safeDebug.rankedAlternatives.slice(0, 24);
  if (Array.isArray(safeDebug.actionAlternatives))
    result.actionAlternatives = safeDebug.actionAlternatives.slice(0, 32);
  if (Array.isArray(safeDebug.scoreBreakdown))
    result.scoreBreakdown = safeDebug.scoreBreakdown.slice(0, 16);
  if (Array.isArray(safeDebug.whyNot))
    result.whyNot = safeDebug.whyNot.slice(0, 8);
  if (Array.isArray(safeDebug.longTermPlan))
    result.longTermPlan = safeDebug.longTermPlan.slice(0, 8);
  if (Array.isArray(safeDebug.warnings))
    result.warnings = safeDebug.warnings.slice(0, 8);
  if (Array.isArray(safeDebug.detailSections)) {
    result.detailSections = aiDecisionTraceDetailSections(
      safeDebug.detailSections,
    );
  }
  if (Array.isArray(safeDebug.facts))
    result.facts = safeDebug.facts.slice(0, 8);
  if (Array.isArray(safeDebug.hypotheses))
    result.hypotheses = safeDebug.hypotheses.slice(0, 8);
  if (Array.isArray(safeDebug.uncertainty))
    result.uncertainty = safeDebug.uncertainty.slice(0, 8);
  if (typeof safeDebug.fallbackUsed === "boolean")
    result.fallbackUsed = safeDebug.fallbackUsed;
  if (typeof safeDebug.timeoutUsed === "boolean")
    result.timeoutUsed = safeDebug.timeoutUsed;
  if (typeof safeDebug.confidence === "number")
    result.confidence = safeDebug.confidence;
  if (actor) result.actor = actor;
  return result;
}

export function replayDecisionDebugFromTrace(
  trace: AiDecisionTraceRecord,
): Record<string, unknown> | undefined {
  const debugSchemaVersion = trace.traceJson.debugSchemaVersion;
  if (typeof debugSchemaVersion !== "string") return undefined;
  return replayDecisionDebug(
    {
      ...trace.traceJson,
      schemaVersion: debugSchemaVersion,
    },
    trace.side,
  );
}

function aiDecisionTraceFor(
  record: StoredMatch,
  event: GameEvent,
  side: Side,
  state: GameState,
  snapshot: StateSnapshot,
  historicalLegalActions: readonly LegalAction[],
  legalAction: LegalAction,
  decision: AiDecision,
  decisionInput: AiDecisionInputWithDeckCapabilities,
  mode: AiDecisionTraceMode,
  createdAt: string,
): AiDecisionTraceRecord | undefined {
  if (mode === "off") return undefined;
  const safeDebug = decision.decisionDebug
    ? sanitizeAiDecisionDebug(decision.decisionDebug)
    : undefined;
  const traceJson = safeDebug
    ? aiDecisionTraceJson(safeDebug, side, legalAction, mode)
    : minimalAiDecisionTraceJson(side, legalAction, mode);
  // The actual comparison belongs exclusively to private detailed storage,
  // never to decisionDebug or replay/public event projection.
  const privateReceipt = (decision as LiveAiDecision).privateMaestroReceipt;
  if (
    mode === "detailed" &&
    side === "corp" &&
    privateReceipt &&
    privateReceipt.matchId === record.match.matchId &&
    privateReceipt.decisionId === decisionInput.decisionId &&
    privateReceipt.stateVersion === event.stateVersionBefore &&
    privateReceipt.selectionKind === decision.selectionKind &&
    privateReceipt.selectedActionId === decision.actionId
  ) {
    traceJson.privateMaestroReceipt = {
      ...privateReceipt,
      appliedActionId: legalAction.actionId,
    };
  }
  alignRandomizedIceInstallTraceWithReceipt(traceJson, decision, legalAction);
  traceJson.appliedDecision = {
    actionId: legalAction.actionId,
    actionType: legalAction.type,
    ...(decision.selectedChoices
      ? { selectedChoices: structuredClone(decision.selectedChoices) }
      : {}),
  };
  const traceBidReceipt =
    event.privatePayload?.[side]?.randomizedTraceBidSelectionReceipt;
  if (traceBidReceipt && typeof traceBidReceipt === "object") {
    const receipt = traceBidReceipt as Record<string, unknown>;
    const selectedCandidate =
      receipt.selectedCandidate && typeof receipt.selectedCandidate === "object"
        ? (receipt.selectedCandidate as Record<string, unknown>)
        : undefined;
    const randomDraw =
      receipt.randomDraw && typeof receipt.randomDraw === "object"
        ? (receipt.randomDraw as Record<string, unknown>)
        : undefined;
    traceJson.traceBidDecision = {
      ...(receipt.assessment && typeof receipt.assessment === "object"
        ? (receipt.assessment as Record<string, unknown>)
        : {}),
      ...(selectedCandidate
        ? {
            selectedBid: selectedCandidate.bid,
            selectedUtility: selectedCandidate.utility,
            selectedWeight: selectedCandidate.weight,
          }
        : {}),
      ...(randomDraw
        ? {
            rngDrawCounter: randomDraw.counter,
            rngDrawPurpose: randomDraw.purpose,
          }
        : {}),
    };
  }
  const randomizedIceInstallReceipt =
    event.privatePayload?.[side]?.randomizedIceInstallSelectionReceipt;
  if (
    randomizedIceInstallReceipt &&
    typeof randomizedIceInstallReceipt === "object"
  ) {
    const receipt = randomizedIceInstallReceipt as Record<string, unknown>;
    const selectedCandidate =
      receipt.selectedCandidate && typeof receipt.selectedCandidate === "object"
        ? (receipt.selectedCandidate as Record<string, unknown>)
        : undefined;
    const randomDraw =
      receipt.randomDraw && typeof receipt.randomDraw === "object"
        ? (receipt.randomDraw as Record<string, unknown>)
        : undefined;
    traceJson.randomizedIceInstallDecision = {
      ...(selectedCandidate
        ? {
            selectedTargetServerId: selectedCandidate.targetServerId,
          }
        : {}),
      ...(randomDraw
        ? {
            rngDrawCounter: randomDraw.counter,
            rngDrawPurpose: randomDraw.purpose,
          }
        : {}),
    };
  }
  const beliefState = beliefCaptureFromInput(record, state, side, decisionInput);
  traceJson.historicalAudit = historicalAuditFor(
    state,
    snapshot,
    event,
    side,
    historicalLegalActions,
    legalAction,
    beliefState,
    decisionInput,
  );
  const decisionIndex = nextAiDecisionIndex(record);
  const selectedActionType = legalAction.type;
  const planKind =
    typeof traceJson.planKind === "string" ? traceJson.planKind : undefined;
  const score =
    typeof traceJson.score === "number" ? traceJson.score : undefined;
  const confidence =
    typeof traceJson.confidence === "number" ? traceJson.confidence : undefined;
  const chronologicalEvents = [
    ...record.eventLog.map((entry) => entry.publicPayload),
    projectEngineEventToPublicEvent(event),
  ];
  const turn =
    chronicleTurnNumberForEvent(
      chronologicalEvents,
      event.eventId,
      record.publicHistoryPrefix?.chronicle,
    ) ?? 1;
  return {
    matchId: record.match.matchId,
    eventId: event.eventId,
    stateVersion: event.stateVersionBefore,
    matchVersion: record.match.matchVersion,
    side,
    turn,
    decisionIndex,
    selectedActionId: legalAction.actionId,
    selectedActionType,
    ...(planKind ? { planKind } : {}),
    ...(score !== undefined ? { score } : {}),
    ...(confidence !== undefined ? { confidence } : {}),
    createdAt,
    schemaVersion: "ai-decision-trace-v2",
    traceJson,
  };
}

function alignRandomizedIceInstallTraceWithReceipt(
  traceJson: Record<string, unknown>,
  decision: AiDecision,
  legalAction: LegalAction,
): void {
  if (decision.selectionKind !== "engine_randomized_ice_install_selection")
    return;

  const planFirstDecision = recordValue(traceJson.planFirstDecision);
  const route = recordValue(planFirstDecision?.route);
  if (route) {
    route.actionId = legalAction.actionId;
    route.actionType = legalAction.type;
    const targetServerId = stringValue(legalAction.payload?.serverId);
    if (targetServerId) {
      const previousTarget = recordValue(route.target);
      route.target = {
        kind: stringValue(previousTarget?.kind) ?? "server",
        id: targetServerId,
        ...(previousTarget?.id === targetServerId &&
        typeof previousTarget.label === "string"
          ? { label: previousTarget.label }
          : {}),
      };
    }
  }

  if (Array.isArray(traceJson.actionAlternatives)) {
    traceJson.actionAlternatives = traceJson.actionAlternatives.map((entry) => {
      const alternative = recordValue(entry);
      if (!alternative || typeof alternative.actionId !== "string")
        return entry;
      const selected = alternative.actionId === legalAction.actionId;
      const aligned: Record<string, unknown> = { ...alternative, selected };
      if (selected) {
        delete aligned.whyNot;
        aligned.whyChosen = ["selected_by_engine_randomized_ice_install"];
      } else if (alternative.selected === true) {
        delete aligned.whyChosen;
        aligned.whyNot = ["not_selected_by_engine_randomized_ice_install"];
      }
      return aligned;
    });
  }
}

function recordValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function nextAiDecisionIndex(record: StoredMatch): number {
  const baseline = record.actionPersistenceBaseline;
  const traceCount = record.aiDecisionTraces?.length ?? 0;
  if (!baseline) return traceCount + 1;
  return (
    baseline.aiDecisionTraceCount +
    Math.max(0, traceCount - baseline.loadedAiDecisionTraceCount) +
    1
  );
}

function privateFailureDecisionDebug(decision: AiDecision | undefined): Record<string, unknown> | undefined {
  try {
    const debug = decision?.decisionDebug && sanitizeAiDecisionDebug(decision.decisionDebug);
    if (!debug) return undefined;
    const projected = Object.fromEntries(
      (["schemaVersion", "planId", "planKind", "planFirstDecision", "decisionChain",
        "rankedAlternatives", "actionAlternatives", "score", "confidence", "scoreBreakdown"] as const)
        .filter((name) => debug[name] !== undefined)
        .map((name) => [name, debug[name]]),
    );
    return Buffer.byteLength(JSON.stringify(projected)) <= 64 * 1024 ? projected : undefined;
  } catch {
    // At an existing failure, optional debug must never introduce a new one.
    return undefined;
  }
}

function structuredAiDecisionFailure(error: unknown): Record<string, unknown> {
  const details =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  const name =
    error instanceof Error
      ? error.name
      : (stringValue(details.name) ?? "UnknownAiDecisionError");
  const message =
    error instanceof Error
      ? error.message
      : (stringValue(details.message) ??
        "Bot-Entscheidung löste einen unbekannten Fehler aus.");
  const code = stringValue(details.code);
  const planKind = stringValue(details.planKind);
  const planId = stringValue(details.planId);
  const step = stringValue(details.step) ?? stringValue(details.stepId);
  const route = stringValue(details.route);
  const planResolution = structuredPlanResolutionFailure(details);
  return {
    error: {
      name,
      message: message.slice(0, 1_000),
      ...(code ? { code } : {}),
    },
    ...(planKind || planId || step || route
      ? {
          plan: {
            ...(planKind ? { kind: planKind } : {}),
            ...(planId ? { id: planId } : {}),
            ...(step ? { step } : {}),
            ...(route ? { route } : {}),
          },
        }
      : {}),
    ...(planResolution ? { planResolution } : {}),
  };
}

function structuredPlanResolutionFailure(
  details: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const context =
    details.context &&
    typeof details.context === "object" &&
    !Array.isArray(details.context)
      ? (details.context as Record<string, unknown>)
      : undefined;
  if (!context) return undefined;
  const code = stringValue(details.code);
  const side = stringValue(context.side);
  const timingPoint = stringValue(context.timingPoint);
  const owner = stringValue(context.owner);
  const removalCondition = stringValue(context.removalCondition);
  const stateVersion = finiteNumber(context.stateVersion);
  const legalActionTypes = stringArray(context.legalActionTypes);
  const unresolvedActionIds = stringArray(context.unresolvedActionIds);
  const planInstanceId = stringValue(context.planInstanceId);
  const stepId = stringValue(context.stepId);
  const candidateCount = finiteNumber(context.candidateCount);
  const assessmentCount = finiteNumber(context.assessmentCount);
  const routeCount = finiteNumber(context.routeCount);
  const portfolioBinding = structuredPortfolioBindingFailure(
    context.portfolioBinding,
  );
  if (!code || !side || !timingPoint || !owner || stateVersion === undefined)
    return undefined;
  return {
    code,
    side,
    stateVersion,
    timingPoint,
    owner,
    ...(removalCondition ? { removalCondition } : {}),
    legalActionTypes,
    ...(unresolvedActionIds.length > 0 ? { unresolvedActionIds } : {}),
    ...(planInstanceId ? { planInstanceId } : {}),
    ...(stepId ? { stepId } : {}),
    ...(candidateCount !== undefined ? { candidateCount } : {}),
    ...(assessmentCount !== undefined ? { assessmentCount } : {}),
    ...(routeCount !== undefined ? { routeCount } : {}),
    ...(portfolioBinding ? { portfolioBinding } : {}),
  };
}

function structuredPortfolioBindingFailure(
  value: unknown,
): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const binding = value as Record<string, unknown>;
  if (
    binding.schemaVersion !== "resident-portfolio-binding-failure-v1" ||
    !["read", "remember", "restore"].includes(String(binding.operation))
  )
    return undefined;
  const expected = binding.expected as Record<string, unknown> | undefined;
  const actual = binding.actual as Record<string, unknown> | undefined;
  if (
    !expected ||
    !actual ||
    !["runner", "corp"].includes(String(expected.side)) ||
    !["runner", "corp"].includes(String(actual.side)) ||
    !["equal", "at_most"].includes(String(expected.relation)) ||
    !stringValue(expected.schemaVersion) ||
    !stringValue(actual.schemaVersion) ||
    finiteNumber(expected.stateVersion) === undefined ||
    finiteNumber(actual.stateVersion) === undefined
  )
    return undefined;
  return {
    schemaVersion: binding.schemaVersion,
    operation: binding.operation,
    expected: {
      schemaVersion: expected.schemaVersion,
      side: expected.side,
      stateVersion: expected.stateVersion,
      relation: expected.relation,
    },
    actual: {
      schemaVersion: actual.schemaVersion,
      side: actual.side,
      stateVersion: actual.stateVersion,
    },
    violations: stringArray(binding.violations).filter((code) =>
      [
        "schema_version_mismatch",
        "side_mismatch",
        "future_state_version",
        "stale_state_version",
      ].includes(code),
    ),
  };
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value
        .map((entry) => stringValue(entry))
        .filter((entry): entry is string => entry !== undefined)
        .slice(0, 64)
    : [];
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function minimalAiDecisionTraceJson(
  actor: Side,
  legalAction: LegalAction,
  mode: Exclude<AiDecisionTraceMode, "off">,
): Record<string, unknown> {
  return {
    schemaVersion: "ai-decision-trace-v2",
    traceMode: mode,
    actor,
    selectedActionId: legalAction.actionId,
    selectedActionType: legalAction.type,
    debugSelectionMatchesApplied: true,
  };
}

function historicalAiInputMatchesOffer(
  input: AiDecisionInputWithDeckCapabilities,
  side: Side,
  stateVersion: number,
  legalActions: readonly LegalAction[],
): boolean {
  const projected = deferredNormalAdvanceActions([...legalActions]);
  return input.side === side &&
    input.playerView.side === side &&
    input.playerView.stateVersion === stateVersion &&
    isDeepStrictEqual(
      input.legalActions.map((action) => action.actionId).sort(),
      projected.map((action) => action.actionId).sort(),
    );
}

function historicalAuditFor(
  state: GameState,
  snapshot: StateSnapshot,
  event: GameEvent,
  side: Side,
  legalActions: readonly LegalAction[],
  selectedAction: LegalAction,
  beliefState: AiDecisionBeliefCapture,
  decisionInput: AiDecisionInputWithDeckCapabilities,
): AiDecisionHistoricalAudit {
  const actorView = historicalActorView(state, side, decisionInput);
  const choiceQuote =
    decisionInput.playerView.pendingChoice?.agendaPurgeArchivesProtectionQuote;
  if (choiceQuote) {
    const choice = actorView.pendingChoice;
    if (
      side !== "corp" ||
      choice?.choiceId !== choiceQuote.choiceId ||
      actorView.stateVersion !== choiceQuote.stateVersion
    )
      throw new Error("ai_trace_agenda_purge_archives_quote_binding_mismatch");
    choice.agendaPurgeArchivesProtectionQuote = structuredClone(choiceQuote);
  }
  const {
    legalActions: _legalActions,
    publicEvents: _publicEvents,
    ...actorState
  } = actorView;
  const actions = legalActions.map((action) =>
    historicalLegalActionFor(state, action),
  );
  const selectedActionId = selectedAction.actionId;
  const actionSetSha256 = createHash("sha256")
    .update(JSON.stringify(actions))
    .digest("hex");
  const selectedActionEffects = actions.find(
    (action) => action.actionId === selectedActionId,
  )?.resolvedEffects;
  const run = actorView.run;
  const attackedServer = run
    ? actorView.servers.find((server) => server.id === run.attackedServerId)
    : undefined;
  if (
    !historicalAiInputMatchesOffer(decisionInput, side, snapshot.stateVersion, legalActions)
  ) {
    throw new Error("ai_trace_checkpoint_capture_binding_mismatch");
  }
  return {
    schemaVersion: "ai-decision-historical-audit-v1",
    capture: "persisted",
    actor: side,
    legalActions: {
      schemaVersion: "netgrid-historical-legal-actions-v1",
      actions,
      selectedActionId,
      actionSetSha256,
    },
    engineEvidence: {
      schemaVersion: "netgrid-decision-engine-evidence-v1",
      stateHash: snapshot.stateHash,
      stateVersion: snapshot.stateVersion,
      matchVersion: snapshot.matchVersion,
      rulesBaseline: state.baseline,
      outcome: "applied",
      decisionEventId: event.eventId,
      eventAnchorId: event.eventId,
      selectedActionId,
      validation: {
        actor: side,
        actionWasInHistoricalLegalActions: true,
        engineApplyActionValidated: true,
        bindingFields: [
          "side",
          "actionId",
          "stateVersion",
          "timingPoint",
          "costs",
          "targets",
          "choices",
          "lifecycle",
          "parentOrContinuation",
        ],
      },
    },
    analysisSnapshot: {
      schemaVersion: "netgrid-actor-analysis-snapshot-v1",
      snapshotId: snapshot.snapshotId,
      stateHash: snapshot.stateHash,
      stateVersion: snapshot.stateVersion,
      matchVersion: snapshot.matchVersion,
      verification: {
        status: "verified_at_capture",
        algorithm: "engine_hash_state",
      },
      actorState,
    },
    checkpointCapture: {
      schemaVersion: "netgrid-ai-decision-checkpoint-capture-v2",
      provenance: "persisted_at_decision",
      actor: side,
      stateVersion: snapshot.stateVersion,
      stateHash: snapshot.stateHash,
      stateHashRulesContextFingerprint: stateHashRulesContextFingerprint(state),
      inputProjection: decisionCheckpointInputProjection(decisionInput),
      runtime: exportAiRuntimeCheckpoint(
        decisionInput,
        requiredCheckpointDeckSnapshotId(decisionInput),
      ),
      validation: {
        sideSafeInput: true,
        inputMatchesActor: true,
        inputMatchesStateVersion: true,
        legalActionSetMatchesHistoricalAudit: true,
        humanPrivateHandExcluded: true,
      },
    },
    beliefState,
    runAndEncounterProjection: run
      ? {
          schemaVersion: "netgrid-run-encounter-projection-v1",
          status: "persisted",
          run,
          ...(attackedServer ? { attackedServer } : {}),
          ...(actorView.own.rig ? { ownRig: actorView.own.rig } : {}),
          ...(selectedActionEffects ? { selectedActionEffects } : {}),
        }
      : {
          schemaVersion: "netgrid-run-encounter-projection-v1",
          status: "unavailable",
          reason: "not_in_run_at_decision",
        },
  };
}

function historicalFailureAuditFor(
  state: GameState,
  snapshot: StateSnapshot,
  eventAnchorId: MatchEventId,
  side: Side,
  legalActions: readonly LegalAction[],
  beliefState: AiDecisionBeliefCapture,
  decisionInput: AiDecisionInputWithDeckCapabilities | undefined,
  selectedAction?: LegalAction,
): AiDecisionHistoricalAudit {
  const actorView = historicalActorView(state, side, decisionInput);
  const {
    legalActions: _legalActions,
    publicEvents: _publicEvents,
    ...actorState
  } = actorView;
  const actions = legalActions.map((action) =>
    historicalLegalActionFor(state, action),
  );
  if (
    decisionInput &&
    !historicalAiInputMatchesOffer(decisionInput, side, snapshot.stateVersion, legalActions)
  ) {
    throw new Error("ai_failure_trace_checkpoint_capture_binding_mismatch");
  }
  const run = actorView.run;
  const attackedServer = run
    ? actorView.servers.find((server) => server.id === run.attackedServerId)
    : undefined;
  return {
    schemaVersion: "ai-decision-historical-audit-v1",
    capture: "persisted",
    actor: side,
    legalActions: {
      schemaVersion: "netgrid-historical-legal-actions-v1",
      actions,
      ...(selectedAction ? { selectedActionId: selectedAction.actionId } : {}),
      actionSetSha256: createHash("sha256")
        .update(JSON.stringify(actions))
        .digest("hex"),
    },
    engineEvidence: {
      schemaVersion: "netgrid-decision-engine-evidence-v1",
      stateHash: snapshot.stateHash,
      stateVersion: snapshot.stateVersion,
      matchVersion: snapshot.matchVersion,
      rulesBaseline: state.baseline,
      outcome: selectedAction ? "rejected" : "failed_before_apply",
      eventAnchorId,
      ...(selectedAction ? { selectedActionId: selectedAction.actionId } : {}),
      validation: {
        actor: side,
        actionWasInHistoricalLegalActions: selectedAction
          ? true
          : "not_applicable",
        engineApplyActionValidated: false,
        bindingFields: [
          "side",
          ...(selectedAction ? (["actionId"] as const) : []),
          "stateVersion",
          "timingPoint",
          "costs",
          "targets",
          "choices",
          "lifecycle",
          "parentOrContinuation",
        ],
      },
    },
    analysisSnapshot: {
      schemaVersion: "netgrid-actor-analysis-snapshot-v1",
      snapshotId: snapshot.snapshotId,
      stateHash: snapshot.stateHash,
      stateVersion: snapshot.stateVersion,
      matchVersion: snapshot.matchVersion,
      verification: {
        status: "verified_at_capture",
        algorithm: "engine_hash_state",
      },
      actorState,
    },
    ...(decisionInput
      ? {
          checkpointCapture: {
            schemaVersion: "netgrid-ai-decision-checkpoint-capture-v2" as const,
            provenance: "persisted_at_decision" as const,
            actor: side,
            stateVersion: snapshot.stateVersion,
            stateHash: snapshot.stateHash,
            stateHashRulesContextFingerprint:
              stateHashRulesContextFingerprint(state),
            inputProjection: decisionCheckpointInputProjection(decisionInput),
            runtime: exportAiRuntimeCheckpoint(
              decisionInput,
              requiredCheckpointDeckSnapshotId(decisionInput),
            ),
            validation: {
              sideSafeInput: true as const,
              inputMatchesActor: true as const,
              inputMatchesStateVersion: true as const,
              legalActionSetMatchesHistoricalAudit: true as const,
              humanPrivateHandExcluded: true as const,
            },
          },
        }
      : {}),
    beliefState,
    runAndEncounterProjection: run
      ? {
          schemaVersion: "netgrid-run-encounter-projection-v1",
          status: "persisted",
          run,
          ...(attackedServer ? { attackedServer } : {}),
          ...(actorView.own.rig ? { ownRig: actorView.own.rig } : {}),
        }
      : {
          schemaVersion: "netgrid-run-encounter-projection-v1",
          status: "unavailable",
          reason: "not_in_run_at_decision",
        },
  };
}

function requiredCheckpointDeckSnapshotId(
  input: AiDecisionInputWithDeckCapabilities,
): string {
  const deckSnapshotId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckSnapshotId) {
    throw new Error("ai_trace_checkpoint_deck_snapshot_missing");
  }
  return deckSnapshotId;
}

function decisionCheckpointInputProjection(
  input: AiDecisionInputWithDeckCapabilities,
): AiDecisionCheckpointInputProjection {
  return {
    schemaVersion: "netgrid-ai-decision-input-projection-v1",
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    actionNumber: input.actionNumber,
    ...(input.profileId ? { profileId: input.profileId } : {}),
    deckConsumers: {
      ...(input.ownDeckCapabilities
        ? { deckCapabilities: structuredClone(input.ownDeckCapabilities) }
        : {}),
      ...(input.ownDeckStrategyProfile
        ? {
            deckStrategyProfile: structuredClone(input.ownDeckStrategyProfile),
          }
        : {}),
      ...(input.ownDeckDoctrineV2Diagnostic
        ? {
            deckDoctrineDiagnostic: structuredClone(
              input.ownDeckDoctrineV2Diagnostic,
            ),
          }
        : {}),
    },
  };
}

export function decisionCheckpointReplayArtifact(
  matchId: string,
  source: StorageMaintenanceDecisionAnalysisSource,
  audit: AiDecisionHistoricalAudit | undefined,
): AiDecisionCheckpointReplayArtifact {
  const persistedCapture = audit?.checkpointCapture;
  if (!persistedCapture)
    return {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
      provenance: "unavailable",
      reason: "historical_checkpoint_capture_not_persisted",
    };
  const context = source.checkpointReplayContext;
  const snapshot = source.snapshot;
  if (!context || !snapshot)
    return {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
      provenance: "unavailable",
      reason:
        source.snapshotIssue ??
        "historical_checkpoint_replay_context_unavailable",
    };
  const snapshotBindingFailures = [
    ...(snapshot.stateHash !== persistedCapture.stateHash
      ? ["snapshot_capture_hash_mismatch"]
      : []),
    ...(context.state.stateVersion !== persistedCapture.stateVersion
      ? ["snapshot_capture_state_version_mismatch"]
      : []),
    ...(source.trace.side !== persistedCapture.actor
      ? ["snapshot_capture_actor_mismatch"]
      : []),
  ];
  if (snapshotBindingFailures.length > 0)
    return {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
      provenance: "unavailable",
      reason: "historical_checkpoint_replay_binding_mismatch",
      bindingFailures: snapshotBindingFailures,
    };
  const currentRulesContext = stateHashRulesContextFingerprint(context.state);
  if (
    persistedCapture.stateHashRulesContextFingerprint !== undefined &&
    persistedCapture.stateHashRulesContextFingerprint !== currentRulesContext
  )
    return {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
      provenance: "unavailable",
      reason: "historical_checkpoint_rules_context_mismatch",
      bindingFailures: ["state_hash_rules_context_mismatch"],
    };
  if (hashState(context.state) !== snapshot.stateHash)
    return {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
      provenance: "unavailable",
      reason: "historical_checkpoint_state_hash_mismatch",
      bindingFailures: [
        "rehydrated_engine_state_hash_mismatch",
        ...(persistedCapture.stateHashRulesContextFingerprint === undefined
          ? ["historical_state_hash_rules_context_not_persisted"]
          : []),
      ],
    };

  const input = buildAiDecisionInput(context.state, source.trace.side, {
    difficulty: context.difficulty,
    profileId: context.profileId,
    decisionId: context.decisionId,
    actionNumber: persistedCapture.inputProjection.actionNumber,
    ownDeckSnapshot: context.ownDeckSnapshot,
  });
  input.playerView = {
    ...structuredClone(audit.analysisSnapshot.actorState),
    publicEvents: input.playerView.publicEvents,
    legalActions: input.playerView.legalActions,
  };
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  const persistedStrategicIntent = persistedCapture.runtime.strategicIntent;
  if (persistedStrategicIntent) {
    input.ownStrategicIntentState = structuredClone(
      persistedStrategicIntent.state,
    );
    if (
      input.side === "runner" &&
      input.ownDeckStrategyProfile &&
      input.ownDeckCapabilities
    )
      input.ownRunnerStrategicIntent = buildRunnerStrategicIntentProfile({
        strategyProfile: input.ownDeckStrategyProfile,
        deckCapabilities: input.ownDeckCapabilities,
      });
    if (
      input.side === "corp" &&
      input.ownDeckStrategyProfile &&
      input.ownDeckCapabilities
    )
      input.ownCorpStrategicIntent = buildCorpStrategicIntentProfile({
        strategyProfile: input.ownDeckStrategyProfile,
        deckCapabilities: input.ownDeckCapabilities,
        strategicIntentState: input.ownStrategicIntentState,
      });
  }

  const historicalActionIds = audit.legalActions.actions
    .map((action) => action.actionId)
    .sort();
  const reconstructedNativeActions = getLegalActions(context.state, source.trace.side);
  const reconstructedActionIds = reconstructedNativeActions
    .map((action) => action.actionId)
    .sort();
  const {
    legalActions: _legalActions,
    publicEvents: _publicEvents,
    ...actorState
  } = input.playerView;
  const projectedConsumers = persistedCapture.inputProjection.deckConsumers;
  const deckConsumersMatch =
    isDeepStrictEqual(
      input.ownDeckCapabilities,
      projectedConsumers.deckCapabilities,
    ) &&
    isDeepStrictEqual(
      input.ownDeckStrategyProfile,
      projectedConsumers.deckStrategyProfile,
    ) &&
    isDeepStrictEqual(
      input.ownDeckDoctrineV2Diagnostic,
      projectedConsumers.deckDoctrineDiagnostic,
    );
  const bindingFailures = [
    ...(input.matchId === matchId ? [] : ["match_id_mismatch"]),
    ...(input.side === persistedCapture.actor ? [] : ["actor_mismatch"]),
    ...(input.playerView.stateVersion === persistedCapture.stateVersion
      ? []
      : ["state_version_mismatch"]),
    ...(input.playerView.timingPoint ===
    persistedCapture.inputProjection.timingPoint
      ? []
      : ["timing_point_mismatch"]),
    ...(isDeepStrictEqual(historicalActionIds, reconstructedActionIds)
      ? []
      : ["legal_action_set_mismatch"]),
    ...(historicalAiInputMatchesOffer(
      input,
      persistedCapture.actor,
      persistedCapture.stateVersion,
      reconstructedNativeActions,
    ) ? [] : ["ai_legal_action_projection_mismatch"]),
    ...(isDeepStrictEqual(actorState, audit.analysisSnapshot.actorState)
      ? []
      : [
          `actor_state_mismatch:${differingTopLevelKeys(
            actorState,
            audit.analysisSnapshot.actorState,
          ).join("|")}`,
        ]),
    ...(deckConsumersMatch ? [] : ["deck_consumers_mismatch"]),
  ];
  if (bindingFailures.length > 0)
    return {
      schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
      provenance: "unavailable",
      reason: "historical_checkpoint_replay_binding_mismatch",
      bindingFailures,
    };

  // The persisted base input precedes decision-local Engine requests. Rebind
  // that service on a private clone instead of mistaking a detached local
  // redecision's missing quote callback for different historical AI behavior.
  // Keep these reconstructed facts separate from the base-input proofs.
  const quoteState = structuredClone(context.state);
  let requestCount = 0;
  const quotedInput = withDecisionLocalCorpPunishRouteQuotes(
    structuredClone(input),
    (request) => {
      requestCount += 1;
      return quoteCorpPunishRoute(quoteState, request);
    },
  );
  if (hashState(quoteState) !== persistedCapture.stateHash)
    throw new Error("maintenance_checkpoint_engine_quote_mutated_state");
  const corpPunishRouteQuoteSet =
    quotedInput.playerView.corpPunishRouteQuoteSet;
  const decisionLocalEngineQuotes = {
    schemaVersion: "netgrid-decision-local-engine-quotes-v1" as const,
    provenance: "reconstructed_from_bound_engine_checkpoint" as const,
    actor: persistedCapture.actor,
    stateVersion: persistedCapture.stateVersion,
    stateHash: persistedCapture.stateHash,
    availability: corpPunishRouteQuoteSet
      ? ("available" as const)
      : requestCount === 0
        ? ("not_applicable" as const)
        : ("unavailable" as const),
    ...(corpPunishRouteQuoteSet ? { corpPunishRouteQuoteSet } : {}),
    requestCount,
    ...(!corpPunishRouteQuoteSet
      ? {
          reason:
            requestCount === 0
              ? ("no_corp_punish_request" as const)
              : ("corp_punish_quotes_not_materialized" as const),
        }
      : {}),
  };

  return {
    schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
    provenance: "reconstructed_from_persisted_decision_sources",
    actor: persistedCapture.actor,
    stateVersion: persistedCapture.stateVersion,
    stateHash: persistedCapture.stateHash,
    input,
    runtime: structuredClone(persistedCapture.runtime),
    decisionLocalEngineQuotes,
    validation: {
      snapshotHashMatches: true,
      sideSafeInput: true,
      inputMatchesActor: true,
      inputMatchesStateVersion: true,
      legalActionSetMatchesHistoricalAudit: true,
      actorStateMatchesHistoricalSnapshot: true,
      publicEventPrefixComplete: true,
      deckConsumersMatchPersistedProjection: true,
      humanPrivateHandExcluded: true,
    },
  };
}

function differingTopLevelKeys(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): string[] {
  return [...new Set([...Object.keys(left), ...Object.keys(right)])]
    .filter((key) => !isDeepStrictEqual(left[key], right[key]))
    .sort();
}

function beliefCaptureFor(
  record: StoredMatch,
  state: GameState,
  side: Side,
): AiDecisionBeliefCapture {
  const controller = record.match.aiControllers?.[side];
  const input = buildAiDecisionInput(state, side, {
    difficulty: controller?.difficulty ?? "normal",
    profileId:
      controller?.profileId ??
      `${side}-server-ai-v0.9-${controller?.difficulty ?? "normal"}`,
    decisionId: `${record.match.matchId}:${state.stateVersion}:${side}:belief-capture`,
    actionNumber: state.stateVersion,
    ownDeckSnapshot: recordAiDeckSnapshot(record, side),
    expectedDeckSnapshot: aiDeckSnapshotExpectationFor(record, side),
  });
  return beliefCaptureFromInput(record, state, side, input);
}

function beliefCaptureFromInput(
  record: StoredMatch,
  state: GameState,
  side: Side,
  input: AiDecisionInputWithDeckCapabilities,
): AiDecisionBeliefCapture {
  if (
    input.matchId !== state.matchId ||
    record.match.matchId !== state.matchId ||
    input.side !== side ||
    input.playerView.side !== side ||
    input.playerView.stateVersion !== state.stateVersion
  )
    throw new Error("ai_trace_belief_input_binding_mismatch");
  const belief = reconstructBeliefState(input);
  const runnerModel =
    side === "runner" ? belief.runnerOpponentModel : undefined;
  return {
    schemaVersion: "netgrid-ai-belief-capture-v1",
    provenance: "persisted",
    actor: side,
    runtimeVersion: belief.version,
    invariantSignature: beliefStateInvariantSignature(belief),
    stateVersion: state.stateVersion,
    lastEventIndex: Math.max(
      -1,
      (record.publicHistoryPrefix?.eventCount ?? 0) +
        record.eventLog.length -
        1,
    ),
    ...(runnerModel
      ? {
          hqHandMemory: structuredClone(runnerModel.hqHandMemory),
          rndTopFreshness: structuredClone(runnerModel.rndTopFreshness),
          knownPositionMemory: structuredClone(runnerModel.knownPositionMemory),
          hiddenRemoteCandidateMemory: structuredClone(
            runnerModel.hiddenRemoteCandidateMemory,
          ),
        }
      : {}),
    invalidationLog: belief.invalidationLog.slice(),
  };
}

function historicalLegalActionFor(
  state: GameState,
  action: LegalAction,
): AiDecisionHistoricalLegalAction {
  const sourceCard =
    typeof action.source === "string" &&
    action.source !== "basic_action" &&
    action.source !== "game_rule"
      ? state.cardInstances[action.source]
      : undefined;
  const payload = action.payload ? { ...action.payload } : undefined;
  const lifecycle = payloadBindings(payload, /lifecycle|leavePlay|payment/i);
  const parentOrContinuation = payloadBindings(payload, /parent|continuation/i);
  return {
    actionId: action.actionId,
    actionType: action.type,
    source:
      action.source === "basic_action" || action.source === "game_rule"
        ? { kind: action.source }
        : {
            kind: "card",
            sourceCardInstanceId: action.source,
            ...(sourceCard
              ? { sourceDefinitionId: sourceCard.definitionId }
              : {}),
          },
    timingPoint: action.timingPoint,
    costs: action.costs.map((cost) => ({ ...cost })),
    targetRequirements: action.targetRequirements.map((target) => ({
      ...target,
    })),
    ...(action.choiceRequirements
      ? {
          choiceRequirements: action.choiceRequirements.map((choice) => ({
            ...choice,
            optionIds: [...choice.optionIds],
          })),
        }
      : {}),
    ...(action.abilityRef ? { abilityRef: { ...action.abilityRef } } : {}),
    ...(action.effectRef ? { effectRef: action.effectRef } : {}),
    ...(action.resolvedEffects
      ? {
          resolvedEffects: action.resolvedEffects.map((effect) => ({
            ...effect,
          })),
        }
      : {}),
    visibility: action.visibility,
    expiresAtStateVersion: action.expiresAtStateVersion,
    ...(payload ? { payload } : {}),
    bindings: {
      ...(lifecycle ? { lifecycle } : {}),
      ...(parentOrContinuation ? { parentOrContinuation } : {}),
    },
  };
}

function payloadBindings(
  payload: LegalAction["payload"] | undefined,
  pattern: RegExp,
): Record<string, string | number | boolean> | undefined {
  if (!payload) return undefined;
  const entries = Object.entries(payload).filter(([key]) => pattern.test(key));
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

export function historicalAuditFromTrace(
  traceJson: Record<string, unknown>,
): AiDecisionHistoricalAudit | undefined {
  const audit = traceJson.historicalAudit;
  if (!audit || typeof audit !== "object" || Array.isArray(audit))
    return undefined;
  const candidate = audit as Partial<AiDecisionHistoricalAudit>;
  return candidate.schemaVersion === "ai-decision-historical-audit-v1" &&
    candidate.capture === "persisted" &&
    candidate.actor !== undefined &&
    candidate.legalActions !== undefined &&
    candidate.engineEvidence !== undefined &&
    candidate.analysisSnapshot !== undefined &&
    candidate.runAndEncounterProjection !== undefined
    ? (candidate as AiDecisionHistoricalAudit)
    : undefined;
}

export function turnPlanningAuditFromTrace(traceJson: Record<string, unknown>):
  | {
      schemaVersion: "netgrid-turn-planning-audit-v1";
      provenance: "persisted_at_decision";
      planning: Record<string, unknown>;
    }
  | {
      schemaVersion: "netgrid-turn-planning-audit-v1";
      provenance: "unavailable";
      reason: "historical_turn_planning_audit_not_persisted";
    } {
  const planFirstDecision = traceJson.planFirstDecision;
  const turnPlanning =
    planFirstDecision &&
    typeof planFirstDecision === "object" &&
    !Array.isArray(planFirstDecision)
      ? (planFirstDecision as Record<string, unknown>).turnPlanning
      : undefined;
  const candidateAudit =
    turnPlanning &&
    typeof turnPlanning === "object" &&
    !Array.isArray(turnPlanning)
      ? (turnPlanning as Record<string, unknown>).candidateAudit
      : undefined;
  const planningRecord =
    turnPlanning &&
    typeof turnPlanning === "object" &&
    !Array.isArray(turnPlanning)
      ? (turnPlanning as Record<string, unknown>)
      : undefined;
  if (
    planningRecord &&
    candidateAudit &&
    typeof candidateAudit === "object" &&
    !Array.isArray(candidateAudit) &&
    (candidateAudit as Record<string, unknown>).schemaVersion ===
      "ai-turn-planning-candidate-audit-v1" &&
    (candidateAudit as Record<string, unknown>).provenance ===
      "persisted_at_decision" &&
    Array.isArray(planningRecord.heads) &&
    Array.isArray(planningRecord.consideredLines) &&
    Array.isArray(planningRecord.pruneEvents)
  ) {
    return {
      schemaVersion: "netgrid-turn-planning-audit-v1",
      provenance: "persisted_at_decision",
      planning: structuredClone(planningRecord),
    };
  }
  return {
    schemaVersion: "netgrid-turn-planning-audit-v1",
    provenance: "unavailable",
    reason: "historical_turn_planning_audit_not_persisted",
  };
}

export function deckConsumerAuditFromCheckpointCapture(
  checkpointCapture: unknown,
): DeckConsumerAudit {
  const consumerNames: DeckConsumerAuditName[] = [
    "deckCapabilities",
    "deckStrategyProfile",
    "deckDoctrineDiagnostic",
  ];
  const checkpoint = historicalObject(checkpointCapture);
  const input = historicalObject(checkpoint?.inputProjection);
  const actor = checkpoint?.actor;
  const stateVersion = checkpoint?.stateVersion;
  if (
    checkpoint?.schemaVersion !== "netgrid-ai-decision-checkpoint-capture-v2" ||
    checkpoint.provenance !== "persisted_at_decision" ||
    (actor !== "runner" && actor !== "corp") ||
    typeof stateVersion !== "number" ||
    !Number.isFinite(stateVersion) ||
    !input
  ) {
    return unavailableDeckConsumerAudit(
      "historical_deck_consumer_audit_not_persisted",
      consumerNames,
      [],
    );
  }

  const deckConsumers = historicalObject(input.deckConsumers);
  const consumers = {
    deckCapabilities: historicalObject(deckConsumers?.deckCapabilities),
    deckStrategyProfile: historicalObject(deckConsumers?.deckStrategyProfile),
    deckDoctrineDiagnostic: historicalObject(
      deckConsumers?.deckDoctrineDiagnostic,
    ),
  };
  const missingConsumers = consumerNames.filter(
    (name) => consumers[name] === undefined,
  );
  if (missingConsumers.length > 0) {
    return unavailableDeckConsumerAudit(
      "historical_deck_consumer_audit_not_persisted",
      missingConsumers,
      [],
    );
  }

  const inputBindingValid =
    input.schemaVersion === "netgrid-ai-decision-input-projection-v1" &&
    input.side === actor &&
    input.stateVersion === stateVersion;
  const expectedSchemas = {
    deckCapabilities: "deck-capability-profile-v1",
    deckStrategyProfile: "ai-deck-strategy-profile-v1",
    deckDoctrineDiagnostic: "deck-doctrine-v2-diagnostic-v1",
  } as const;
  const invalidConsumers = consumerNames.filter((name) => {
    const consumer = consumers[name]!;
    return (
      !inputBindingValid ||
      consumer.schemaVersion !== expectedSchemas[name] ||
      consumer.side !== actor
    );
  });
  if (invalidConsumers.length > 0) {
    return unavailableDeckConsumerAudit(
      "historical_deck_consumer_audit_binding_mismatch",
      [],
      invalidConsumers,
    );
  }

  return {
    schemaVersion: "netgrid-deck-consumer-audit-v1",
    provenance: "persisted_at_decision",
    actor,
    stateVersion,
    deckCapabilities: structuredClone(
      consumers.deckCapabilities,
    ) as NonNullable<
      AiDecisionInputWithDeckCapabilities["ownDeckCapabilities"]
    >,
    deckStrategyProfile: structuredClone(
      consumers.deckStrategyProfile,
    ) as NonNullable<
      AiDecisionInputWithDeckCapabilities["ownDeckStrategyProfile"]
    >,
    deckDoctrineDiagnostic: structuredClone(
      consumers.deckDoctrineDiagnostic,
    ) as NonNullable<
      AiDecisionInputWithDeckCapabilities["ownDeckDoctrineV2Diagnostic"]
    >,
    validation: {
      inputMatchesActor: true,
      consumerSidesMatchActor: true,
      allConsumersPersisted: true,
    },
  };
}

function unavailableDeckConsumerAudit(
  reason:
    | "historical_deck_consumer_audit_not_persisted"
    | "historical_deck_consumer_audit_binding_mismatch",
  missingConsumers: DeckConsumerAuditName[],
  invalidConsumers: DeckConsumerAuditName[],
): Extract<DeckConsumerAudit, { provenance: "unavailable" }> {
  return {
    schemaVersion: "netgrid-deck-consumer-audit-v1",
    provenance: "unavailable",
    reason,
    missingConsumers,
    invalidConsumers,
  };
}

function historicalObject(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function unavailableHistoricalAudit(): {
  schemaVersion: "ai-decision-historical-audit-v1";
  capture: "unavailable";
  reason: "historical_audit_not_persisted";
  availability: {
    historicalLegalActions: HistoricalAuditAvailability;
    engineEvidence: HistoricalAuditAvailability;
    analysisSnapshot: HistoricalAuditAvailability;
    runAndEncounterProjection: HistoricalAuditAvailability;
    checkpointCapture: HistoricalAuditAvailability;
  };
} {
  const unavailable = {
    status: "unavailable" as const,
    reason: "historical_audit_not_persisted",
  };
  return {
    schemaVersion: "ai-decision-historical-audit-v1",
    capture: "unavailable",
    reason: "historical_audit_not_persisted",
    availability: {
      historicalLegalActions: unavailable,
      engineEvidence: unavailable,
      analysisSnapshot: unavailable,
      runAndEncounterProjection: unavailable,
      checkpointCapture: unavailable,
    },
  };
}

function aiDecisionTraceJson(
  debug: AiDecisionDebug,
  actor: Side,
  legalAction: LegalAction,
  mode: Exclude<AiDecisionTraceMode, "off">,
): Record<string, unknown> {
  const debugSelectedActionType =
    typeof debug.selectedActionType === "string"
      ? debug.selectedActionType
      : undefined;
  const result: Record<string, unknown> = {
    schemaVersion: "ai-decision-trace-v1",
    traceMode: mode,
    debugSchemaVersion: debug.schemaVersion,
    actor,
    aiLevel: debug.aiLevel,
    selectedActionId: legalAction.actionId,
    selectedActionType: legalAction.type,
    debugSelectionMatchesApplied:
      debugSelectedActionType === undefined ||
      debugSelectedActionType === legalAction.type,
  };
  if (
    debugSelectedActionType !== undefined &&
    debugSelectedActionType !== legalAction.type
  ) {
    result.debugSelectedActionType = debugSelectedActionType;
  }
  for (const field of [
    "summary",
    "planId",
    "planKind",
    "profileId",
    "memoryVersion",
  ] as const) {
    const value = debug[field];
    if (typeof value === "string") result[field] = value;
  }
  for (const field of ["score", "confidence", "timeBudgetMs"] as const) {
    const value = debug[field];
    if (typeof value === "number" && Number.isFinite(value))
      result[field] = value;
  }
  for (const field of ["fallbackUsed", "timeoutUsed"] as const) {
    const value = debug[field];
    if (typeof value === "boolean") result[field] = value;
  }
  for (const field of [
    "visibleReasons",
    "whyNot",
    "longTermPlan",
    "warnings",
    "uncertainty",
  ] as const) {
    const value = debug[field];
    if (Array.isArray(value)) result[field] = value.slice(0, 8);
  }
  if (Array.isArray(debug.rankedAlternatives))
    result.rankedAlternatives = debug.rankedAlternatives.slice(
      0,
      mode === "summary" ? 6 : 24,
    );
  if (Array.isArray(debug.actionAlternatives))
    result.actionAlternatives = debug.actionAlternatives.slice(0, 32);
  if (Array.isArray(debug.scoreBreakdown))
    result.scoreBreakdown = debug.scoreBreakdown.slice(0, 16);
  if (debug.planFirstDecision) {
    result.planFirstDecision = debug.planFirstDecision;
  }
  if (debug.decisionChain) {
    result.decisionChain = aiDecisionTraceDecisionChain(
      debug.decisionChain,
      mode,
    );
  }
  if (mode === "detailed") {
    for (const field of [
      "facts",
      "hypotheses",
      "invalidations",
      "beliefUncertainty",
      "evidence",
    ] as const) {
      const value = debug[field];
      if (Array.isArray(value)) result[field] = value.slice(0, 12);
    }
    if (Array.isArray(debug.detailSections)) {
      result.detailSections = aiDecisionTraceDetailSections(
        debug.detailSections,
      );
    }
    if (debug.opponentModel) result.opponentModel = debug.opponentModel;
  }
  return result;
}

function aiDecisionTraceDecisionChain(
  chain: NonNullable<AiDecisionDebug["decisionChain"]>,
  mode: Exclude<AiDecisionTraceMode, "off">,
): Record<string, unknown> {
  if (mode === "detailed") {
    return {
      traceLevel: "detailed",
      ...chain,
    };
  }
  const choiceResolution = chain.finalSelection.choiceResolution;
  return {
    traceLevel: "summary",
    schemaVersion: chain.schemaVersion,
    legalActionCount: chain.legalActionCount,
    excludedActionCount: chain.exclusions.length,
    ...(chain.rawScoreWinner ? { rawScoreWinner: chain.rawScoreWinner } : {}),
    ...(chain.planSelection ? { planSelection: chain.planSelection } : {}),
    ...(chain.planArbitration
      ? { planArbitration: chain.planArbitration }
      : {}),
    priorityCandidates: chain.priorityCandidates,
    initialSelection: chain.initialSelection,
    adjustmentCount: chain.adjustments.length,
    adjustments: chain.adjustments,
    finalSelection: {
      actionId: chain.finalSelection.actionId,
      selectedOptionCount: chain.finalSelection.selectedOptionCount,
      ...(choiceResolution
        ? {
            choiceResolution: {
              choiceId: choiceResolution.choiceId,
              kind: choiceResolution.kind,
              source: choiceResolution.source,
              selectedOptionCount: choiceResolution.selectedOptionIds.length,
            },
          }
        : {}),
    },
  };
}

function aiDecisionTraceDetailSections(
  sections: NonNullable<AiDecisionDebug["detailSections"]>,
): NonNullable<AiDecisionDebug["detailSections"]> {
  const selected = sections.slice(0, AI_DECISION_DETAIL_SECTION_TRACE_LIMIT);
  for (const priorityId of AI_DECISION_DETAIL_SECTION_PRIORITY_IDS) {
    if (selected.some((section) => section.id === priorityId)) continue;
    const prioritySection = sections.find(
      (section) => section.id === priorityId,
    );
    if (!prioritySection) continue;
    let replacementIndex = -1;
    for (let index = selected.length - 1; index >= 0; index -= 1) {
      if (!aiDecisionDetailSectionIsPriority(selected[index]?.id)) {
        replacementIndex = index;
        break;
      }
    }
    if (replacementIndex >= 0) {
      selected[replacementIndex] = prioritySection;
    } else if (selected.length < AI_DECISION_DETAIL_SECTION_TRACE_LIMIT) {
      selected.push(prioritySection);
    }
  }
  return selected.sort(
    (left, right) => sections.indexOf(left) - sections.indexOf(right),
  );
}

function aiDecisionDetailSectionIsPriority(id: string | undefined): boolean {
  return AI_DECISION_DETAIL_SECTION_PRIORITY_IDS.some(
    (priorityId) => priorityId === id,
  );
}

function replayRandomDrawEntries(record: StoredMatch): ReplayRandomDrawEntry[] {
  return [
    ...record.gameState.randomDrawRecords.map((entry) => ({
      domain: "engine" as const,
      counter: entry.counter,
      purpose: entry.purpose[0],
      valueHash: `fnv1a:${fnv1a(String(entry.value))}`,
    })),
    ...(record.gameState.aiTurnPlanRandomDrawRecords ?? []).map((entry) => ({
      domain: entry.domain,
      counter: entry.counter,
      purpose: entry.purpose[0],
      valueHash: `fnv1a:${fnv1a(String(entry.value))}`,
    })),
  ];
}

function replayExploitSuggestions(
  timeline: ReplayTimelineStep[],
): ReplayExploitSuggestion[] {
  const suggestions: ReplayExploitSuggestion[] = [];
  const lastRunnerRunByServer = new Map<string, number>();
  for (let index = 0; index < timeline.length; index += 1) {
    const current = timeline[index];
    if (!current) continue;
    if (
      current.side === "runner" &&
      current.actionType === "start_run" &&
      isRdLabel(current.serverLabel)
    ) {
      const lastRunIndex = current.serverLabel
        ? lastRunnerRunByServer.get(current.serverLabel)
        : undefined;
      if (lastRunIndex !== undefined) {
        let corpInterruption = false;
        for (
          let stepIndex = lastRunIndex + 1;
          stepIndex < index;
          stepIndex += 1
        ) {
          if (timeline[stepIndex]?.side === "corp") {
            corpInterruption = true;
            break;
          }
        }
        if (!corpInterruption) {
          suggestions.push({
            candidateId: `candidate:${current.eventId}:repeat_rd`,
            eventId: current.eventId,
            reason:
              "Mehrfacher R&D-Run ohne sichtbare Zwischenänderung prüfen.",
            status: "review_suggestion",
          });
        }
      }
      if (current.serverLabel)
        lastRunnerRunByServer.set(current.serverLabel, index);
    }
    if (current.decisionDebug && current.decisionDebug.fallbackUsed === true) {
      suggestions.push({
        candidateId: `candidate:${current.eventId}:fallback`,
        eventId: current.eventId,
        reason: "KI-Fallback in kritischem Timingfenster prüfen.",
        status: "review_suggestion",
      });
    }
  }
  return dedupeReplaySuggestions(suggestions);
}

function dedupeReplaySuggestions(
  items: ReplayExploitSuggestion[],
): ReplayExploitSuggestion[] {
  const seen = new Set<string>();
  const unique: ReplayExploitSuggestion[] = [];
  for (const item of items) {
    const key = `${item.eventId}:${item.reason}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

function replayEventFamily(
  actionType: string,
  payload: Record<string, unknown>,
): string {
  if (
    payload.traceStarted === true ||
    typeof payload.traceStep === "string" ||
    typeof payload.traceSuccessful === "boolean"
  )
    return "trace_and_tags";
  if (
    payload.replacementWindowOpened === true ||
    typeof payload.replacementDecision === "string" ||
    typeof payload.eventModificationDecision === "string"
  )
    return "replacement_and_prevention";
  if (
    payload.damageResolved === true ||
    typeof payload.damageType === "string" ||
    typeof payload.flatline === "boolean"
  )
    return "damage_and_survival";
  if (
    typeof payload.specialZone === "string" ||
    typeof payload.controlChange === "string"
  )
    return "special_zones_and_control";
  if (
    actionType === "mandatory_draw" ||
    actionType === "draw_card" ||
    actionType === "gain_credit" ||
    actionType === "end_turn"
  )
    return "turn_and_economy";
  if (
    actionType === "start_run" ||
    actionType === "continue_run" ||
    actionType === "jack_out" ||
    actionType === "break_subroutine" ||
    actionType === "pump_breaker" ||
    actionType === "access_card" ||
    actionType === "trash_accessed_card" ||
    actionType === "decline_trash"
  )
    return "run_and_access";
  if (actionType === "score_agenda" || actionType === "steal_agenda")
    return "agenda";
  if (actionType === "resolve_choice") return "choice";
  if (
    actionType === "trash_resource" ||
    actionType === "remove_tag" ||
    actionType === "purge_virus_counters"
  )
    return "tags_and_board";
  if (
    actionType.includes("set_aside") ||
    actionType.includes("removed_from_game") ||
    actionType.includes("change_card_control")
  )
    return "special_zones_and_control";
  if (actionType.includes("damage") || actionType.includes("flatline"))
    return "damage_and_survival";
  if (actionType.includes("trace") || actionType.includes("tag"))
    return "trace_and_tags";
  if (actionType.includes("replacement") || actionType.includes("prevention"))
    return "replacement_and_prevention";
  return "general";
}

function replayLearningHint(
  actionType: string,
  payload: Record<string, unknown>,
): string {
  const family = replayEventFamily(actionType, payload);
  if (family === "trace_and_tags")
    return "Trace- und Tag-Schritte zeigen nur legale Bids und sichtbare Folgen pro Perspektive.";
  if (family === "replacement_and_prevention")
    return "Replacement-/Prevention-Fenster erklären nur legale Optionen und Ergebnisse.";
  if (family === "damage_and_survival")
    return "Damage-Folgen bleiben side-sicher; verdeckte Karten bleiben redigiert.";
  if (family === "special_zones_and_control")
    return "Special-Zone- und Kontrollwechsel-Hinweise bleiben abstrakt und leak-frei.";
  if (actionType === "start_run")
    return "Run-Entscheidungen bleiben legal-action-basiert und side-sicher.";
  if (
    actionType === "access_card" ||
    actionType === "steal_agenda" ||
    actionType === "trash_accessed_card"
  )
    return "Access-Folgen nur aus sichtbaren Access-Fakten und LegalActions ableiten.";
  if (actionType === "resolve_choice")
    return "Choices im Replay zeigen nur erlaubte Optionen der jeweiligen Perspektive.";
  if (actionType === "mandatory_draw" || actionType === "draw_card")
    return "Kartenzug-Hinweise erklären Reihenfolge und Timing ohne Kartennamen-Leaks.";
  if (actionType === "score_agenda")
    return "Scoring-Fenster sind regelautoritativ aus der Engine; Replay erklärt nur den Ablauf.";
  return "Analysehinweise bleiben beschreibend und ersetzen keine Regelautorität.";
}

function isRdLabel(label: string | undefined): boolean {
  if (!label) return false;
  const normalized = label.toLowerCase();
  return normalized.includes("r&d") || normalized.includes("f&e");
}

function isReplayPerspective(value: unknown): value is ReplayPerspective {
  return value === "runner" || value === "corp" || value === "local_analysis";
}

function fnv1a(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function isHiddenInfoBarrier(event: GameEvent): boolean {
  return isHiddenInfoBarrierEvent(event);
}

function ensureMatchResultSnapshot(record: StoredMatch): boolean {
  if (record.resultSnapshot) return false;
  const snapshot = matchResultSnapshotFor(record);
  if (!snapshot) return false;
  record.resultSnapshot = snapshot;
  return true;
}

function matchResultSnapshotFor(
  record: StoredMatch,
): ApiMatchResultSnapshot | undefined {
  if (record.match.status !== "finished" && record.match.status !== "forfeited")
    return undefined;
  const state = record.gameState;
  const winner =
    record.lifecycleResult?.winnerSide ?? record.match.winner ?? state?.winner;
  if (!state || !winner) return undefined;
  const runnerAgendaPoints = getPlayerView(state, "runner", {
    publicEventLimit: 0,
  }).own.agendaPoints;
  const corpAgendaPoints = getPlayerView(state, "corp", { publicEventLimit: 0 })
    .own.agendaPoints;
  const history = publicEventHistorySummary(record);
  const finalStateHash =
    record.lifecycleResult?.finalEngineStateHash ?? hashState(state);
  const runnerMatchPoints = singleGameMatchPointsFor(
    winner,
    "runner",
    runnerAgendaPoints,
  );
  const corpMatchPoints = singleGameMatchPointsFor(
    winner,
    "corp",
    corpAgendaPoints,
  );
  const lifecycleReason = record.lifecycleResult?.reason;
  const clock = record.match.playerClock;
  const playerTimeMs =
    clock?.mode === "player_clock"
      ? timeSpentFromBudget(clock.startingTimeMs, clock.remainingMs)
      : clock?.consumedMs;
  const reason: ApiGameResultReason =
    lifecycleReason === "forfeit" || lifecycleReason === "time_expired"
      ? lifecycleReason
      : resultReason(
          state,
          winner,
          runnerAgendaPoints,
          corpAgendaPoints,
          record.match.settings.agendaPointsToWin,
        );
  return {
    schemaVersion: "netgrid-match-result-v1",
    matchId: record.match.matchId,
    matchStatus: record.match.status,
    matchMode: record.match.mode,
    matchFormat: record.match.settings.matchFormat,
    finishedAt: record.match.updatedAt,
    startedAt: record.match.createdAt,
    winner,
    ...(winner === "runner" || winner === "corp" ? { winnerSide: winner } : {}),
    ...(record.lifecycleResult?.loserSide
      ? { loserSide: record.lifecycleResult.loserSide }
      : {}),
    reason,
    runner: {
      displayName: publicDisplayNameForSide(record, "runner"),
      ...portraitForSide(record, "runner"),
      identityKind: identityKindForSide(record, "runner"),
      agendaPoints: runnerAgendaPoints,
      matchPoints: runnerMatchPoints,
      ...assignedStandardDeckRef(record, "runner"),
      ...(record.match.deckSetup.runner.deckName
        ? { deckName: record.match.deckSetup.runner.deckName }
        : {}),
    },
    corp: {
      displayName: publicDisplayNameForSide(record, "corp"),
      ...portraitForSide(record, "corp"),
      identityKind: identityKindForSide(record, "corp"),
      agendaPoints: corpAgendaPoints,
      matchPoints: corpMatchPoints,
      ...assignedStandardDeckRef(record, "corp"),
      ...(record.match.deckSetup.corp.deckName
        ? { deckName: record.match.deckSetup.corp.deckName }
        : {}),
    },
    actionCount: history.actionCount,
    runCount: runCountForResult(state),
    agendaPointsToWin: record.match.settings.agendaPointsToWin,
    successfulRunCount: history.successfulRunCount,
    stolenAgendaCount: history.stolenAgendaCount,
    scoredAgendaCount: history.scoredAgendaCount,
    ...(playerTimeMs ? { playerTimeMs: { ...playerTimeMs } } : {}),
    finalStateHash,
    ...(record.match.series
      ? {
          series: {
            seriesId: record.match.series.seriesId,
            gameNumber: record.match.series.gameNumber,
            gamesPlanned: record.match.series.gamesPlanned,
            status: record.match.series.status,
          },
        }
      : {}),
  };
}

export function successfulRunCountForResult(
  events: readonly EventRecord[],
): number {
  return publicEventHistorySummary({ eventLog: events }).successfulRunCount;
}

export function stolenAgendaCountForResult(
  events: readonly EventRecord[],
): number {
  return events.filter(
    (event) =>
      event.publicPayload.type === "steal_agenda" &&
      typeof event.publicPayload.publicPayload.agendaPoints === "number",
  ).length;
}

export function runCountForResult(state: GameState): number {
  const count = state.runnerTurnFlags?.runAttemptsThisGame;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) {
    const error = new Error("The Engine run counter is missing or invalid.");
    Object.assign(error, {
      code: "match_result_run_counter_invalid",
      owner: "rules_contract",
      details: {
        stateVersion: state.stateVersion,
        source: "runnerTurnFlags.runAttemptsThisGame",
      },
    });
    throw error;
  }
  return count;
}

function resultSummaryFor(
  record: StoredMatch,
  viewerSide: Side,
  finalStateHash: string,
): GameResultSummary | undefined {
  ensureMatchResultSnapshot(record);
  const snapshot = record.resultSnapshot;
  if (!snapshot) return undefined;
  const winner = snapshot.winner;
  return {
    winner,
    ...(snapshot.winnerSide ? { winnerSide: snapshot.winnerSide } : {}),
    ...(record.lifecycleResult?.loserSide
      ? { loserSide: record.lifecycleResult.loserSide }
      : {}),
    viewerOutcome:
      winner === "draw" ? "draw" : winner === viewerSide ? "won" : "lost",
    reason: snapshot.reason,
    matchFormat: snapshot.matchFormat,
    agendaPointsToWin:
      snapshot.agendaPointsToWin ?? record.match.settings.agendaPointsToWin,
    runnerAgendaPoints: snapshot.runner.agendaPoints,
    corpAgendaPoints: snapshot.corp.agendaPoints,
    actionCount: snapshot.actionCount,
    runCount: snapshot.runCount,
    successfulRunCount: snapshot.successfulRunCount ?? 0,
    stolenAgendaCount: snapshot.stolenAgendaCount ?? 0,
    scoredAgendaCount: snapshot.scoredAgendaCount ?? 0,
    ...(snapshot.playerTimeMs ? { playerTimeMs: snapshot.playerTimeMs } : {}),
    startedAt: snapshot.startedAt,
    finishedAt: snapshot.finishedAt,
    finalStateHash: snapshot.finalStateHash || finalStateHash,
    ...(record.lifecycleResult?.finalEngineStateHash
      ? { finalEngineStateHash: record.lifecycleResult.finalEngineStateHash }
      : {}),
    ...(record.match.series
      ? { series: seriesSummaryFor(record, viewerSide) }
      : {}),
  };
}

function recentGameResultEntriesFor(
  records: StoredMatch[],
  limit: number,
  personal = false,
): RecentGameResultEntry[] {
  const normalizedLimit = Number.isFinite(limit) ? Math.floor(limit) : 20;
  const cappedLimit = Math.max(1, Math.min(50, normalizedLimit));
  const seriesGroups = new Map<string, StoredMatch[]>();
  const entries: RecentGameResultEntry[] = [];
  for (const record of records.filter((candidate) =>
    Boolean(candidate.resultSnapshot),
  )) {
    const seriesId = record.match.series?.seriesId;
    if (seriesId)
      seriesGroups.set(seriesId, [
        ...(seriesGroups.get(seriesId) ?? []),
        record,
      ]);
    else {
      const entry = recentGameResultEntryFor(record, personal);
      if (entry) entries.push(entry);
    }
  }
  for (const group of seriesGroups.values()) {
    const entry = recentSeriesResultEntryFor(group, personal);
    if (entry) entries.push(entry);
  }
  return entries
    .sort((left, right) => right.finishedAt.localeCompare(left.finishedAt))
    .slice(0, cappedLimit);
}

function recentGameResultEntryFor(
  record: StoredMatch,
  personal: boolean,
): RecentGameResultEntry | undefined {
  const snapshot = record.resultSnapshot;
  if (!snapshot) return undefined;
  return {
    ...snapshot,
    ...recentDeckMode(record),
    entryType: "single_game",
    resultId: `match:${record.match.matchId}`,
    replayAccess: personal ? "download" : publicReplayAccess(record.match),
    isPublic: record.match.isPublic,
  };
}

function recentSeriesResultEntryFor(
  records: StoredMatch[],
  personal: boolean,
): ApiRecentSeriesResult | undefined {
  const latestRecord = records
    .slice()
    .sort((left, right) =>
      right.match.series!.gameNumber - left.match.series!.gameNumber,
    )[0];
  const latestSeries = latestRecord?.match.series;
  if (!latestRecord || !latestSeries) return undefined;
  const resultsByMatchId = new Map<string, SeriesGameResult>();
  for (const record of records) {
    for (const result of record.match.series?.results ?? [])
      resultsByMatchId.set(result.matchId, result);
  }
  const games = [...resultsByMatchId.values()].sort(
    (left, right) =>
      left.gameNumber - right.gameNumber ||
      left.finishedAt.localeCompare(right.finishedAt),
  );
  if (games.length === 0) return undefined;
  const playerStats: ApiRecentSeriesResult["players"] = {
    player_a: {
      displayName: publicDisplayNameForSeriesPlayer(latestRecord, "player_a"),
      ...portraitForSide(latestRecord, sideForPlayerSlot(latestRecord, "player_a")),
      identityKind: identityKindForSeriesPlayer(latestRecord, "player_a"),
      matchPoints: 0,
      agendaPoints: 0,
      wins: 0,
    },
    player_b: {
      displayName: publicDisplayNameForSeriesPlayer(latestRecord, "player_b"),
      ...portraitForSide(latestRecord, sideForPlayerSlot(latestRecord, "player_b")),
      identityKind: identityKindForSeriesPlayer(latestRecord, "player_b"),
      matchPoints: 0,
      agendaPoints: 0,
      wins: 0,
    },
  };
  const gameEntries: ApiRecentSeriesGameResult[] = games.map((result) => {
    const gameRecord = records.find(
      (record) => record.match.matchId === result.matchId,
    );
    const winnerPlayer = winningSeriesPlayer(result);
    if (winnerPlayer !== "draw") playerStats[winnerPlayer].wins += 1;
    playerStats[result.runnerPlayer].agendaPoints += result.runnerAgendaPoints;
    playerStats[result.corpPlayer].agendaPoints += result.corpAgendaPoints;
    const runnerMatchPoints = seriesMatchPointsFor(result, result.runnerPlayer);
    const corpMatchPoints = seriesMatchPointsFor(result, result.corpPlayer);
    playerStats[result.runnerPlayer].matchPoints += runnerMatchPoints;
    playerStats[result.corpPlayer].matchPoints += corpMatchPoints;
    return {
      ...(gameRecord ? recentDeckMode(gameRecord) : {}),
      matchId: result.matchId,
      isPublic: gameRecord?.match.isPublic === true,
      replayAccess: !gameRecord
        ? "private"
        : personal
          ? "download"
          : publicReplayAccess(gameRecord.match),
      gameNumber: result.gameNumber,
      finishedAt: result.finishedAt,
      winner: result.winner,
      ...(winnerPlayer === "draw" ? {} : { winnerPlayer }),
      reason: result.reason ?? "unknown",
      runnerPlayer: result.runnerPlayer,
      corpPlayer: result.corpPlayer,
      runnerDisplayName: playerStats[result.runnerPlayer].displayName,
      corpDisplayName: playerStats[result.corpPlayer].displayName,
      runnerAgendaPoints: result.runnerAgendaPoints,
      corpAgendaPoints: result.corpAgendaPoints,
      runnerMatchPoints,
      corpMatchPoints,
      finalStateHash: result.finalStateHash,
    };
  });
  const decision = seriesDecisionFor(
    latestSeries.forfeitedBy,
    "player_a",
    playerStats.player_a.matchPoints,
    playerStats.player_b.matchPoints,
  );
  const outcome =
    decision.outcome === "won"
      ? "player_a"
      : decision.outcome === "lost"
        ? "player_b"
        : "draw";
  const finishedAt = gameEntries.reduce(
    (latest, game) => (game.finishedAt > latest ? game.finishedAt : latest),
    latestRecord.match.updatedAt,
  );
  const startedAt = records.reduce(
    (earliest, record) =>
      record.match.createdAt < earliest ? record.match.createdAt : earliest,
    latestRecord.match.createdAt,
  );
  const firstMode = gameEntries[0]?.deckMode;
  const deckMode = firstMode && gameEntries.every((game) => game.deckMode === firstMode)
    ? firstMode
    : undefined;
  return {
    ...(deckMode ? { deckMode } : {}),
    entryType: "series",
    resultId: `series:${latestSeries.seriesId}`,
    seriesId: latestSeries.seriesId,
    isPublic: records.every((record) => record.match.isPublic),
    mode: latestSeries.mode,
    status: latestSeries.status,
    matchMode: latestRecord.match.mode,
    matchFormat: latestSeries.mode,
    startedAt,
    finishedAt,
    gamesPlayed: gameEntries.length,
    gamesPlanned: latestSeries.gamesPlanned,
    ...(latestSeries.status === "abandoned"
      ? {
          outcome: "no_winner" as const,
          decision: latestSeries.endedByInactivity ? "inactivity" as const : "both_offline" as const,
        }
      : {
          ...(outcome === "draw" ? {} : { winnerPlayer: outcome }),
          outcome,
          decision: latestSeries.noShow ? "no_show" : decision.decision,
        }),
    players: playerStats,
    games: gameEntries,
  };
}

function singleGameMatchPointsFor(
  winner: Winner,
  side: Side,
  agendaPoints: number,
): number {
  if (winner === "draw") return agendaPoints;
  return winner === side ? SERIES_WIN_MATCH_POINTS : agendaPoints;
}

function publicDisplayNameForSeriesPlayer(
  record: StoredMatch,
  player: SeriesPlayerSlot,
): string {
  if (record.match.mode === "ai_vs_ai")
    return player === "player_a" ? "Computer A" : "Computer B";
  const series = record.match.series;
  if (!series) return player === "player_a" ? "Spieler A" : "Spieler B";
  if (series.runnerPlayer === player)
    return publicDisplayNameForSide(record, "runner");
  if (series.corpPlayer === player)
    return publicDisplayNameForSide(record, "corp");
  return player === "player_a" ? "Spieler A" : "Spieler B";
}

function identityKindForSeriesPlayer(
  record: StoredMatch,
  player: SeriesPlayerSlot,
): ApiPlayerIdentityKind {
  if (record.match.mode === "ai_vs_ai") return "ai";
  const series = record.match.series;
  if (series?.runnerPlayer === player)
    return identityKindForSide(record, "runner");
  if (series?.corpPlayer === player) return identityKindForSide(record, "corp");
  return record.match.participantIdentities?.[player] ?? "guest";
}

function identityKindForSide(
  record: StoredMatch,
  side: Side,
): ApiPlayerIdentityKind {
  if (record.match.aiControllers?.[side]?.type === "ai") return "ai";
  const assignment =
    record.match.deckSetup.assignment ?? record.startLobby?.sideAssignment;
  const player = record.match.series
    ? seriesPlayerForSide(record.match.series, side)
    : assignment
      ? side === "runner"
        ? assignment.runnerPlayer
        : assignment.corpPlayer
      : record.sessions[0]?.side === side
        ? "player_a"
        : "player_b";
  return record.match.participantIdentities?.[player] ?? "guest";
}

/** Used only after a controller or match mode establishes a computer seat. */
function computerDisplayNameForSide(
  match: StoredMatch["match"],
  side: Side,
): string {
  if (side === "runner") return "Runner-Bot";
  if (isCorpAiVariant(match.corpAiVariant)) {
    return corpBotDisplayName(match.corpAiVariant);
  }
  return "Korp-Bot";
}

function publicDisplayNameForSide(record: StoredMatch, side: Side): string {
  if (record.match.aiControllers?.[side]?.type === "ai")
    return computerDisplayNameForSide(record.match, side);
  const sessionName = record.sessions
    .find((session) => session.side === side)
    ?.displayName?.trim();
  if (sessionName) return sessionName;
  return side === "runner" ? "Runner" : "Korp";
}

function seriesSummaryFor(
  record: StoredMatch,
  viewerSide: Side,
): SeriesResultSummary {
  const series = record.match.series;
  if (!series) throw new Error("series_missing");
  const viewerPlayer =
    record.match.mode === "ai_vs_ai"
      ? "player_a"
      : seriesPlayerForSide(series, viewerSide);
  const wins = { player_a: 0, player_b: 0 };
  const agendaPoints = { player_a: 0, player_b: 0 };
  const matchPoints = { player_a: 0, player_b: 0 };
  let draws = 0;
  for (const result of series.results) {
    const winningPlayer = winningSeriesPlayer(result);
    if (winningPlayer === "draw") draws += 1;
    else wins[winningPlayer] += 1;
    agendaPoints[result.runnerPlayer] += result.runnerAgendaPoints;
    agendaPoints[result.corpPlayer] += result.corpAgendaPoints;
    matchPoints.player_a += seriesMatchPointsFor(result, "player_a");
    matchPoints.player_b += seriesMatchPointsFor(result, "player_b");
  }
  const opponentPlayer = oppositeSeriesPlayer(viewerPlayer);
  const seriesDecision = seriesDecisionFor(
    series.forfeitedBy,
    viewerPlayer,
    matchPoints[viewerPlayer],
    matchPoints[opponentPlayer],
  );
  return {
    seriesId: series.seriesId,
    mode: series.mode,
    status: series.status,
    gameNumber: series.gameNumber,
    gamesPlanned: series.gamesPlanned,
    viewerPlayer,
    viewerWins: wins[viewerPlayer],
    opponentWins: wins[opponentPlayer],
    draws,
    viewerMatchPoints: matchPoints[viewerPlayer],
    opponentMatchPoints: matchPoints[opponentPlayer],
    viewerAgendaPoints: agendaPoints[viewerPlayer],
    opponentAgendaPoints: agendaPoints[opponentPlayer],
    viewerSeriesOutcome:
      series.status === "abandoned" ? "no_winner" : seriesDecision.outcome,
    seriesDecision:
      series.status === "abandoned"
        ? series.endedByInactivity ? "inactivity" : "both_offline"
        : series.noShow ? "no_show" : seriesDecision.decision,
    ...(series.waitingUntil && { waitingUntil: series.waitingUntil }),
    ...(series.inactivityUntil && { inactivityUntil: series.inactivityUntil }),
    ...(series.postponedUntil && { postponedUntil: series.postponedUntil }),
    ...(record.privateSealedSolo && {sealedSessionId:record.privateSealedSolo.sessionId}),
    nextAvailable:
      series.status === "between_games" &&
      (!series.nextMatchId || record.match.mode === "human_vs_human"),
    ...(series.nextMatchId ? { nextMatchId: series.nextMatchId } : {}),
  };
}

function seriesMatchPointsFor(
  result: SeriesGameResult,
  player: SeriesPlayerSlot,
): number {
  const side = player === result.runnerPlayer ? "runner" : "corp";
  const agendaPoints =
    side === "runner" ? result.runnerAgendaPoints : result.corpAgendaPoints;
  if (result.winner === "draw") return agendaPoints;
  return winningSeriesPlayer(result) === player
    ? SERIES_WIN_MATCH_POINTS
    : agendaPoints;
}

function winningSeriesPlayer(
  result: SeriesGameResult,
): SeriesPlayerSlot | "draw" {
  if (result.winner === "draw") return "draw";
  return result.winner === "runner" ? result.runnerPlayer : result.corpPlayer;
}

function seriesPlayerForSide(
  series: MatchSeriesState,
  side: Side,
): SeriesPlayerSlot {
  return side === "runner" ? series.runnerPlayer : series.corpPlayer;
}

function oppositeSeriesPlayer(player: SeriesPlayerSlot): SeriesPlayerSlot {
  return player === "player_a" ? "player_b" : "player_a";
}

function publicParticipantDeckSetup(
  participants: ResolvedParticipantDeckSetup,
): NonNullable<MatchRecord["deckSetup"]["participants"]> {
  return {
    player_a: publicParticipantDeckPair(participants.player_a),
    player_b: publicParticipantDeckPair(participants.player_b),
  };
}

function publicParticipantDeckPair(
  pair: ResolvedParticipantDeckPair,
): NonNullable<MatchRecord["deckSetup"]["participants"]>[SeriesPlayerSlot] {
  return {
    runnerSnapshotId: pair.runnerSnapshot.deckSnapshotId,
    corpSnapshotId: pair.corpSnapshot.deckSnapshotId,
    runner: pair.runnerSnapshot.publicMetadata,
    corp: pair.corpSnapshot.publicMetadata,
  };
}

function privateParticipantDeckSetup(
  participants: ResolvedParticipantDeckSetup,
): NonNullable<
  NonNullable<StoredMatch["privateDeckSnapshots"]>["participants"]
> {
  return {
    player_a: {
      runner: clone(participants.player_a.runnerSnapshot),
      corp: clone(participants.player_a.corpSnapshot),
    },
    player_b: {
      runner: clone(participants.player_b.runnerSnapshot),
      corp: clone(participants.player_b.corpSnapshot),
    },
  };
}

function buildDeckFromSnapshot(
  snapshot: DeckSnapshot,
): ReturnType<typeof buildEngineDeck> {
  return buildEngineDeck(snapshot);
}

function deckErrorMessage(error: unknown): string {
  if (isAiDeckSnapshotRuntimeError(error))
    return aiDeckSnapshotErrorMessage(error.code);
  const code = error instanceof Error ? error.message : String(error);
  if (code === "deck_snapshot_wrong_side")
    return "Das gewählte Deck hat die falsche Seite.";
  if (
    code === "deck_snapshot_not_validated" ||
    code === "deck_snapshot_invalid"
  )
    return "Das gewählte Deck ist nicht matchstartfähig. Bitte prüfe die Validierungsfehler.";
  if (code === "deck_snapshot_card_pool_mismatch")
    return "Das gewählte Deck passt nicht zum Kartenpool dieses Spiels.";
  if (code === "ai_deck_snapshot_not_supported")
    return "Das gewählte Computer-Deck ist nicht für den Bot freigegeben. Bitte nutze feste Standard-Decks, deterministisch zufällige Computer-Decks oder ein für Bots freigegebenes Snapshot-Deck.";
  if (code === "deck_snapshot_needs_revalidation")
    return "Das gewählte Deck muss nach der aktuellen Formatversion neu validiert werden.";
  if (code === "deck_snapshot_not_found")
    return "Das gewählte Deck wurde nicht gefunden.";
  return "Die gewählten Decks sind nicht matchstartfähig.";
}

function participantDeckInputsForRecord(
  record: StoredMatch,
): Record<SeriesPlayerSlot, ParticipantDeckPairInput> {
  const participants = record.privateDeckSnapshots?.participants;
  if (!participants) throw new Error("participant_deck_snapshots_missing");
  return {
    player_a: {
      runnerDeckSnapshot: clone(participants.player_a.runner),
      corpDeckSnapshot: clone(participants.player_a.corp),
    },
    player_b: {
      runnerDeckSnapshot: clone(participants.player_b.runner),
      corpDeckSnapshot: clone(participants.player_b.corp),
    },
  };
}

function resultReason(
  state: GameState,
  winner: Side | "draw",
  runnerAgendaPoints: number,
  corpAgendaPoints: number,
  agendaPointsToWin: number,
): GameResultReason {
  if (winner === "draw") return "draw";
  if (state.gameEndReason === "bad_publicity_7") return "bad_publicity_7";
  if (state.gameEndReason === "agenda_points") return "agenda_points";
  if (state.gameEndReason === "corp_deck_empty") return "corp_deck_empty";
  if (state.gameEndReason === "flatline") return "flatline";
  if (
    runnerAgendaPoints >= agendaPointsToWin ||
    corpAgendaPoints >= agendaPointsToWin
  )
    return "agenda_points";
  return "unknown";
}

function safeError(
  code: string,
  message: string,
  state?: GameState,
  side?: Side,
): SafeErrorPayload {
  return {
    code,
    message,
    ...(state ? { currentStateVersion: state.stateVersion } : {}),
    ...(state && side
      ? { playerView: getPlayerView(state, side, { publicEventLimit: 0 }) }
      : {}),
  };
}

function assertValidAiDeckSnapshotsForControllers(
  deckSetup: ResolvedDeckSetup,
  controllers: { runner: PlayerController; corp: PlayerController },
): void {
  if (controllers.runner.type === "ai") {
    assertValidAiDeckSnapshotForRuntime(deckSetup.runnerSnapshot, {
      side: "runner",
      ...aiDeckSnapshotExpectationFromSnapshot(deckSetup.runnerSnapshot),
    });
  }
  if (controllers.corp.type === "ai") {
    assertValidAiDeckSnapshotForRuntime(deckSetup.corpSnapshot, {
      side: "corp",
      ...aiDeckSnapshotExpectationFromSnapshot(deckSetup.corpSnapshot),
    });
  }
}

function recordAiDeckSnapshot(
  record: StoredMatch,
  side: Side,
  builder: AiDecisionInputBuilder = buildAiDecisionInput,
): DeckSnapshot {
  const assignment = record.match.deckSetup.assignment;
  if (!assignment) throw new Error("deck_assignment_missing");
  const snapshot = assignedDeckSnapshot(record, side);
  // The standard input builder validates the snapshot, including in the worker.
  // A job needs its ID up front. Custom builders have no validation contract.
  if (!snapshot)
    throw new AiDeckSnapshotRuntimeError(
      "ai_deck_snapshot_missing",
      "Missing ownDeckSnapshot for " + side + ".",
    );
  if (builder !== buildAiDecisionInput)
    assertValidAiDeckSnapshotForRuntime(snapshot, {
      side,
      ...aiDeckSnapshotExpectationFor(record, side),
    });
  return snapshot;
}

function aiDeckSnapshotExpectationFor(
  record: StoredMatch,
  side: Side,
): Omit<AiDeckSnapshotRuntimeExpectation, "side"> {
  const metadata =
    side === "runner"
      ? record.match.deckSetup.runner
      : record.match.deckSetup.corp;
  return aiDeckSnapshotExpectationFromMetadata(
    side === "runner"
      ? record.match.deckSetup.runnerSnapshotId
      : record.match.deckSetup.corpSnapshotId,
    metadata,
  );
}

function aiDeckSnapshotExpectationFromSnapshot(
  snapshot: DeckSnapshot,
): Omit<AiDeckSnapshotRuntimeExpectation, "side"> {
  return {
    deckSnapshotId: snapshot.deckSnapshotId,
    cardPoolSnapshotId: snapshot.cardPoolSnapshotId,
    formatProfileId: snapshot.formatProfileId,
    deckHash: snapshot.deckHash,
  };
}

function aiDeckSnapshotExpectationFromMetadata(
  deckSnapshotId: string,
  metadata: DeckPublicMetadata,
): Omit<AiDeckSnapshotRuntimeExpectation, "side"> {
  return {
    deckSnapshotId,
    cardPoolSnapshotId: metadata.cardPoolSnapshotId,
    formatProfileId: metadata.formatProfileId,
    deckHash: metadata.deckHash,
  };
}

function isAiDeckSnapshotErrorCode(
  code: unknown,
): code is AiDeckSnapshotRuntimeErrorCode {
  switch (code) {
    case "ai_deck_snapshot_missing":
    case "ai_deck_snapshot_empty":
    case "ai_deck_snapshot_side_mismatch":
    case "ai_deck_snapshot_unknown_card":
    case "ai_deck_snapshot_invalid":
    case "ai_deck_snapshot_stale":
      return true;
    default:
      return false;
  }
}

function aiDeckSnapshotErrorMessage(
  code: AiDeckSnapshotRuntimeErrorCode,
): string {
  switch (code) {
    case "ai_deck_snapshot_missing":
      return "Der Deck-Snapshot des Bots fehlt. Die Bot-Entscheidung wurde abgebrochen.";
    case "ai_deck_snapshot_empty":
      return "Der Deck-Snapshot des Bots enthält keine Karten. Die Bot-Entscheidung wurde abgebrochen.";
    case "ai_deck_snapshot_side_mismatch":
      return "Der Deck-Snapshot passt nicht zur Seite des Bots. Die Bot-Entscheidung wurde abgebrochen.";
    case "ai_deck_snapshot_unknown_card":
      return "Der Deck-Snapshot des Bots enthält eine Karte außerhalb des Runtime-Card-Pools. Die Bot-Entscheidung wurde abgebrochen.";
    case "ai_deck_snapshot_stale":
      return "Der Deck-Snapshot des Bots passt nicht zum gestarteten Deck. Die Bot-Entscheidung wurde abgebrochen.";
    case "ai_deck_snapshot_invalid":
      return "Der Deck-Snapshot des Bots ist ungültig. Die Bot-Entscheidung wurde abgebrochen.";
  }
}

function opposite(side: Side): Side {
  return side === "runner" ? "corp" : "runner";
}

function nextModeForSideSwap(mode: MatchMode): MatchMode {
  if (mode === "human_runner_vs_corp_ai") return "human_corp_vs_runner_ai";
  if (mode === "human_corp_vs_runner_ai") return "human_runner_vs_corp_ai";
  if (mode === "ai_vs_ai") return "ai_vs_ai";
  return "human_vs_human";
}

function aiPlayerForMode(mode: MatchMode): SeriesPlayerSlot | undefined {
  if (mode === "human_vs_human") return undefined;
  return mode === "ai_vs_ai" ? "player_a" : "player_b";
}

function deterministicHostSide(seed: string): Side {
  const value = createHash("sha256").update(seed).digest()[0] ?? 0;
  return value % 2 === 0 ? "runner" : "corp";
}

function baselineForMode(
  _mode: MatchMode,
  _deckSetup: ResolvedDeckSetup,
): RulesBaseline {
  return CURRENT_RULES_BASELINE;
}

function controllersForMode(
  mode: MatchMode,
  hostSide: Side,
  difficulties: {
    runnerDifficulty: AiDifficulty;
    corpDifficulty: AiDifficulty;
    corpAiVariant?: CorpAiVariant;
  },
): { runner: PlayerController; corp: PlayerController } {
  const variant = difficulties.corpAiVariant ?? "oldboy";
  const { name, version } = CORP_AI_VARIANTS[variant];
  const corp: PlayerController = {
    controllerId: "corp-ai",
    side: "corp",
    type: "ai",
    displayName: `${name} ${version}`,
    difficulty: difficulties.corpDifficulty,
    profileId: `corp-${variant === "oldboy" ? "ai" : variant}-v${version}-${difficulties.corpDifficulty}`,
  };
  if (mode === "ai_vs_ai") {
    return {
      runner: {
        controllerId: "runner-ai",
        side: "runner",
        type: "ai",
        displayName: "Runner KI",
        difficulty: difficulties.runnerDifficulty,
        profileId: `runner-ai-v0.9-${difficulties.runnerDifficulty}`,
      },
      corp,
    };
  }
  if (mode === "human_runner_vs_corp_ai") {
    return {
      runner: {
        controllerId: "runner-human",
        side: "runner",
        type: "human_remote",
        displayName: "Runner",
      },
      corp,
    };
  }
  if (mode === "human_corp_vs_runner_ai") {
    return {
      runner: {
        controllerId: "runner-ai",
        side: "runner",
        type: "ai",
        displayName: "Runner KI",
        difficulty: difficulties.runnerDifficulty,
        profileId: `runner-ai-v0.9-${difficulties.runnerDifficulty}`,
      },
      corp: {
        controllerId: "corp-human",
        side: "corp",
        type: "human_remote",
        displayName: "Korp",
      },
    };
  }
  return {
    runner: {
      controllerId: hostSide === "runner" ? "runner-host" : "runner-guest",
      side: "runner",
      type: "human_remote",
      displayName: "Runner",
    },
    corp: {
      controllerId: hostSide === "corp" ? "corp-host" : "corp-guest",
      side: "corp",
      type: "human_remote",
      displayName: "Korp",
    },
  };
}

function aiControllersFor(controllers: {
  runner: PlayerController;
  corp: PlayerController;
}): Partial<Record<Side, PlayerController>> {
  const result: Partial<Record<Side, PlayerController>> = {};
  if (controllers.runner.type === "ai") result.runner = controllers.runner;
  if (controllers.corp.type === "ai") result.corp = controllers.corp;
  return result;
}

function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

function randomId(prefix: string): string {
  return `${prefix}_${randomBytes(8).toString("hex")}`;
}

function clone<T>(value: T): T {
  return structuredClone(value) as T;
}

/**
 * Developer-inspector-only snapshot of the acting AI's current hand.  It is
 * built at the diagnostic boundary and is never attached to PlayerViews,
 * public events, replays, or persisted decision traces.
 */
function developerAiPrivateHandPreview(
  state: GameState,
  side: Side,
  legalActions: readonly LegalAction[],
): Record<string, unknown> {
  const legalActionsByCardId = new Map<string, LegalAction[]>();
  for (const action of legalActions) {
    const cardId = action.payload?.cardId;
    if (typeof cardId !== "string") continue;
    const actions = legalActionsByCardId.get(cardId) ?? [];
    actions.push(action);
    legalActionsByCardId.set(cardId, actions);
  }
  const cards = handFor(state, side).map((instanceId) => {
    const instance = state.cardInstances[instanceId];
    const definition = instance
      ? CARD_DEFINITIONS_BY_ID[instance.definitionId]
      : undefined;
    const actions = legalActionsByCardId.get(instanceId) ?? [];
    return {
      instanceId,
      definitionId: instance?.definitionId ?? "unknown",
      title: definition?.title ?? instance?.definitionId ?? "Unbekannte Karte",
      type: definition?.type ?? "unknown",
      ...(typeof definition?.cost === "number"
        ? { playCost: definition.cost }
        : {}),
      ...(typeof definition?.rulesText === "string"
        ? { rulesText: definition.rulesText }
        : {}),
      availability: actions.length > 0 ? "legal_now" : "not_legal_now",
      legalActions: actions.map((action) => ({
        actionType: action.type,
        label: action.label,
        ...(typeof action.payload?.creditCost === "number"
          ? { creditCost: action.payload.creditCost }
          : {}),
      })),
    };
  });
  return {
    schemaVersion: "developer-ai-hand-v1",
    scope: "local_developer_inspector_only",
    side,
    credits: side === "corp" ? state.corp.credits : state.runner.credits,
    handCount: cards.length,
    visibility: "developer_inspector_not_persisted",
    cards,
  };
}

function cloneGameStateWithoutEventLog(gameState: GameState): GameState {
  return {
    ...clone({ ...gameState, eventLog: [] }),
    eventLog: [],
  };
}
import { isWindowHoldMode, type WindowHoldMode } from "@netgrid/shared";
