import type { ReplaySharing } from "./replay-sharing";
import type { DeckIconId } from "./deck-icons";
import type { MatchEventId, StateHash } from "./identifiers";
import type { PortraitId } from "./profile-options";
import type { PlayerView } from "./player-view";
import type { PublicGameEvent } from "./events";
import type { Side, TraceRulesProfile, Winner } from "./game-types";
import type {
  ApiLobbyPresentationDescriptor,
  ApiUserErrorPayload,
} from "./presentation-contracts";
import type { OfferedPlayerView } from "./match-offer-contracts";
import type { ApiMatchCardPool } from "./match-card-pool";
export type { ApiMatchCardPool } from "./match-card-pool";

export type ApiMatchStatus =
  | "pending"
  | "waiting_for_runner"
  | "waiting_for_corp"
  | "waiting_for_joiner_decks"
  | "ready_check"
  | "countdown"
  | "active"
  | "cancelled"
  | "abandoned"
  | "forfeited"
  | "finished";

export type ApiMatchMode =
  | "human_vs_human"
  | "human_runner_vs_corp_ai"
  | "human_corp_vs_runner_ai"
  | "ai_vs_ai";

/** Deck acquisition origin; absence means the saved origin cannot be determined. */
export type ApiMatchDeckMode = "sealed" | "constructed";

export type ApiPublicMatchStatus = "open" | "active" | "finished";

export type ApiHumanAiInterruption = {
  status: "interrupted";
  offlineSince: string;
  resumeDeadline: string;
};

export type ApiMatchInterruptionPolicy = {
  matchInterruptVisibilityMs: number;
  humanAiPreparationTimeoutMs: number;
  humanAiRegularTimeoutMs: number;
  humanHumanAbortAfterMs: number;
  fullStorageReconnectGraceMs: number;
  /** Technical human-vs-human return deadline, independent of conscious storage. */
  humanHumanPauseTimeoutMs: number;
  /** Days promised when deliberately saving or allocating an encounter. */
  consciousStorageDays: number;
  matchInactivityWarningMs: number;
  matchInactivityTimeoutMs: number;
  maxActiveMatchesPerAccount: number;
  /** Legacy wire name for the shared total encounter storage cap per account. */
  maxStoredHumanMatchesPerHost: number;
  maxStoredAiMatchesPerAccount: number;
};

export type ApiMatchInterruption = {
  status: "disconnect_grace" | "interrupted";
  reason: "offline" | "agreed_pause" | "inactivity";
  startedAt: string;
  resumeDeadline: string;
  abortAvailableAt?: string;
  missingSides?: Side[];
  storage: "saved" | "active_hold";
  fullStorage?: true;
  clockFrozen: boolean;
  serverTime: string;
};

export type ApiMatchPauseRequest = {
  requestId: string;
  requestedBy: Side;
  requestedAt: string;
  durationMs: number;
};

export type ApiMatchInactivityWarning = {
  side: Side;
  deadline: string;
  serverTime: string;
};

export type ApiAccountMatchCapacity = {
  active: { used: number; limit: number };
  storedHuman: { used: number; limit: number };
  storedAi: { used: number; limit: number };
  /** Shared per-account capacity (omitted by older servers). */
  storedEncounters?: { used: number; limit: number };
  fullStorageReconnectGraceMs: number;
};

export type ApiPublicMatchListEntry = {
  deckMode?: ApiMatchDeckMode;
  replayAccess?: ReplaySharing;
  /** This match failed server-side restoration; opening it remains blocked. */
  recoveryError?: "stored_match_unavailable";
  /** Set when the host excludes spectators. Replay permissions are independent. */
  spectatorsAllowed?: false;
  lobbyRules?: {
    rulesFormatId: import("./rules-format").RulesFormatId;
    playerClock: ApiPlayerClockConfig;
    traceRulesProfile: TraceRulesProfile;
    agendaPointsToWin: number;
    countdownSeconds?: 3 | 5 | 10;
    preselectedDecks: boolean;
  };
  lobbyOptions?: import("./lobby-options").LobbyOptions;
  matchId: string;
  status: ApiPublicMatchStatus;
  matchMode: ApiMatchMode;
  matchFormat: ApiMatchFormat;
  cardPool: ApiMatchCardPool;
  createdAt: string;
  updatedAt: string;
  hostDisplayName?: string;
  hostPortraitId?: PortraitId;
  hostSide?: Side;
  availableSide?: Side;
  seriesGamesPlanned?: number;
  participantNames: {
    runner?: string;
    corp?: string;
  };
  winner?: Winner;
  result?: ApiMatchResultSnapshot;
};

export type ApiReplayAnalysisFrame = {
  index: number;
  sourceEventId?: MatchEventId;
  stateVersion: number;
  stateHash: string;
  stateHashVerified: boolean;
  activeSide: Side;
  phase: string;
  timingPoint: string;
  playerViews: Record<Side, PlayerView>;
};

export type ApiSpectatorView = {
  matchId: string;
  mode: ApiMatchMode;
  stateVersion: number;
  /** Both hands are open only when two AIs play against each other. */
  openHands: boolean;
  /** Increases on every accepted undo, independently of the game state. */
  historyRevision: number;
  participantNames: Partial<Record<Side, string>>;
  aiSides: Side[];
  playerViews: Record<Side, PlayerView>;
  publicEvents: PublicGameEvent[];
};

/** The version identifies one response; an unchanged one is not repeated. */
export type ApiSpectatorResponse = { version: string } & (
  | { status: "unchanged" }
  | { status: "ended"; replayAvailable?: true }
  | { status: "interrupted" }
  | {
      status: "active";
      view: ApiSpectatorView;
      /** The view then holds only the events after the requested cursor. */
      onlyNewEvents: boolean;
    }
);

export type ApiClientGameMode = ApiMatchMode;
export type ApiMatchFormat =
  | "single_game"
  | "rules_match"
  | "two_game_side_swap"
  | "fixed_pairing_repeat";
export type ApiSeriesMode = Extract<
  ApiMatchFormat,
  "two_game_side_swap" | "fixed_pairing_repeat"
>;
export type ApiAiPacingMode = "fast" | "paced" | "manual";
export type ApiSeriesPlayerSlot = "player_a" | "player_b";
export type ApiSeriesStatus = "active" | "between_games" | "finished" | "abandoned";
export type ApiConnectionQuality = "online" | "unstable" | "offline";
export type ApiGameResultReason =
  | "agenda_points"
  | "bad_publicity_7"
  | "corp_deck_empty"
  | "flatline"
  | "card_effect"
  | "draw"
  | "forfeit"
  | "time_expired"
  | "unknown";

export type ApiPlayerClockMode = "none" | "player_clock";

export type PlayerClockGraceReset = "player_change" | "action";
export const DEFAULT_PLAYER_CLOCK_GRACE_RESET = "player_change";
export function isPlayerClockGraceReset(value: unknown): value is PlayerClockGraceReset {
  return value === "player_change" || value === "action";
}

export const PLAYER_CLOCK_VISIBILITY_RENEW_MS = 5_000;
export const PLAYER_CLOCK_VISIBILITY_LEASE_MS = 15_000;

export type ApiPlayerClockConfig = {
  mode: ApiPlayerClockMode;
  startingTimeMs?: number;
  gracePeriodMs?: number;
  graceReset?: PlayerClockGraceReset;
};

export type ApiPlayerClockSnapshot = {
  schemaVersion: "player-clock-v1";
  matchStartedAtMs: number;
  matchFinishedAtMs?: number;
  serverNowMs: number;
  mode: ApiPlayerClockMode;
  remainingMs?: { runner: number; corp: number };
  consumedMs?: { runner: number; corp: number };
  startingTimeMs?: number;
  gracePeriodMs?: number;
  graceReset?: PlayerClockGraceReset;
  decisionOwnerSide?: Side;
  activityStartedAtMs?: number;
  elapsedActivityMs?: number;
  graceRemainingMs?: number;
  chargeableElapsedMs?: number;
  pausesWhenHidden?: true;
  paused?: true;
  visibilityExpiresAtMs?: number;
  warningLevel: "none" | "grace" | "charging" | "critical" | "expired";
  expiredSide?: Side;
};

export type ApiSeriesResultSummary = {
  seriesId: string;
  mode: ApiSeriesMode;
  status: ApiSeriesStatus;
  gameNumber: number;
  gamesPlanned: number;
  viewerPlayer: ApiSeriesPlayerSlot;
  viewerWins: number;
  opponentWins: number;
  draws: number;
  viewerMatchPoints: number;
  opponentMatchPoints: number;
  viewerAgendaPoints: number;
  opponentAgendaPoints: number;
  viewerSeriesOutcome: "won" | "lost" | "draw" | "no_winner";
  seriesDecision: "wins" | "match_points" | "agenda_points" | "draw" | "forfeit" | "no_show" | "both_offline" | "inactivity";
  waitingUntil?: string;
  inactivityUntil?: string;
  nextAvailable: boolean;
  nextMatchId?: string;
  sealedSessionId?: string;
  postponedUntil?: string;
};

export type ApiGameResultSummary = {
  winner: Winner;
  winnerSide?: Side;
  loserSide?: Side;
  viewerOutcome: "won" | "lost" | "draw";
  reason: ApiGameResultReason;
  matchFormat: ApiMatchFormat;
  agendaPointsToWin: number;
  runnerAgendaPoints: number;
  corpAgendaPoints: number;
  actionCount: number;
  runCount: number;
  successfulRunCount: number;
  stolenAgendaCount: number;
  scoredAgendaCount: number;
  playerTimeMs?: Record<Side, number>;
  startedAt: string;
  finishedAt: string;
  finalStateHash: string;
  finalEngineStateHash?: string;
  series?: ApiSeriesResultSummary;
};

export type ApiPlayerIdentityKind = "account" | "guest" | "ai";

export type ApiIssueArea =
  | "play"
  | "lobby"
  | "game"
  | "games"
  | "catalog"
  | "decks"
  | "recent"
  | "options"
  | "account";

export type ApiAccountStatisticsOutcome = "win" | "loss" | "draw" | "abandoned";
export type ApiAccountStatisticsFinishKind =
  | "regular"
  | "forfeit"
  | "time_expired"
  | "leave"
  | "abandon";
export type ApiAccountStatisticsExclusionReason = "self_play";
export type ApiAccountStatisticsPeriod = "all" | "30d" | "90d";

export type ApiAccountStatisticsBucket = {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  forfeitsWon: number;
  forfeitsLost: number;
  abandoned: number;
  agendaPointsFor: number;
  agendaPointsAgainst: number;
};

export type ApiAccountSeriesStatistics = {
  seriesPlayed: number;
  seriesWon: number;
  seriesLost: number;
  seriesDrawn: number;
  matchPointsFor: number;
  matchPointsAgainst: number;
};

export type ApiAccountStatistics = {
  schemaVersion: "netgrid-account-statistics-v1";
  statisticsSince: string;
  generatedAt: string;
  period: ApiAccountStatisticsPeriod;
  filters: {
    side?: Side;
    opponentKind?: ApiPlayerIdentityKind;
    matchMode?: ApiMatchMode;
    outcome?: ApiAccountStatisticsOutcome;
  };
  totals: ApiAccountStatisticsBucket & {
    selfPlay: number;
  };
  bySide: Record<Side, ApiAccountStatisticsBucket>;
  byOpponentKind: Record<ApiPlayerIdentityKind, ApiAccountStatisticsBucket>;
  byMode: Partial<Record<ApiMatchMode, ApiAccountStatisticsBucket>>;
  byMatchFormat: Partial<Record<ApiMatchFormat, ApiAccountStatisticsBucket>>;
  series: ApiAccountSeriesStatistics;
};

export type ApiAccountMatchHistoryEntry = {
  resultId: string;
  matchId: string;
  completedAt: string;
  side: Side;
  outcome: ApiAccountStatisticsOutcome;
  finishKind: ApiAccountStatisticsFinishKind;
  opponentKind: ApiPlayerIdentityKind;
  matchMode: ApiMatchMode;
  matchFormat: ApiMatchFormat;
  cardPool: ApiMatchCardPool;
  agendaPointsFor: number;
  agendaPointsAgainst: number;
  matchPoints: number;
  statisticsEligible: boolean;
  exclusionReason?: ApiAccountStatisticsExclusionReason;
  series?: {
    seriesId: string;
    gameNumber: number;
  };
};

export type ApiAccountMatchHistory = {
  schemaVersion: "netgrid-account-match-history-v1";
  statisticsSince: string;
  generatedAt: string;
  entries: ApiAccountMatchHistoryEntry[];
  nextCursor?: string;
};

export type ApiAdminInvitation = {
  inviteId: string;
  note: string;
  createdAt: string;
  status:
    | "open"
    | "blocked"
    | "registered"
    | "suspended"
    | "expired"
    | "historical";
  usedAt: string | null;
  loginName: string | null;
};

export type ApiInvitationAction = "block" | "unblock" | "delete";

export const ACCOUNT_MATCH_STATUSES = [
  "pending",
  "waiting_for_runner",
  "waiting_for_corp",
  "waiting_for_joiner_decks",
  "ready_check",
  "countdown",
  "active",
] as const satisfies readonly ApiMatchStatus[];

export function isAccountMatchStatus(
  status: string,
): status is (typeof ACCOUNT_MATCH_STATUSES)[number] {
  return ACCOUNT_MATCH_STATUSES.some((value) => value === status);
}

export type ApiAccountActiveMatch = Pick<
  ApiPublicMatchListEntry,
  "matchId" | "matchMode" | "participantNames" | "updatedAt" | "recoveryError"
> & {
  status: (typeof ACCOUNT_MATCH_STATUSES)[number];
  /** The account hosts a lobby with a free seat, outside a series intermission. */
  waitingForJoiner?: true;
  matchVersion?: number;
  humanAiInterruption?: ApiHumanAiInterruption;
  matchInterruption?: ApiMatchInterruption;
  matchResumePending?: true;
  matchPauseRequest?: ApiMatchPauseRequest;
  matchInactivityWarning?: ApiMatchInactivityWarning;
  isPublic: boolean;
};

export type ApiAccountActiveMatches = {
  schemaVersion: "netgrid-account-active-matches-v1";
  generatedAt: string;
  matches: ApiAccountActiveMatch[];
  capacity?: ApiAccountMatchCapacity;
};

export type ApiMatchResultSnapshot = {
  schemaVersion: "netgrid-match-result-v1";
  matchId: string;
  matchStatus: Extract<ApiMatchStatus, "finished" | "forfeited">;
  matchMode: ApiMatchMode;
  matchFormat: ApiMatchFormat;
  finishedAt: string;
  startedAt: string;
  winner: Winner;
  winnerSide?: Side;
  loserSide?: Side;
  reason: ApiGameResultReason;
  runner: {
    displayName: string;
    portraitId?: PortraitId;
    identityKind?: ApiPlayerIdentityKind;
    agendaPoints: number;
    matchPoints?: number;
    deckName?: string;
    standardDeckId?: string;
  };
  corp: {
    displayName: string;
    portraitId?: PortraitId;
    identityKind?: ApiPlayerIdentityKind;
    agendaPoints: number;
    matchPoints?: number;
    deckName?: string;
    standardDeckId?: string;
  };
  actionCount: number;
  runCount: number;
  agendaPointsToWin?: number;
  successfulRunCount?: number;
  stolenAgendaCount?: number;
  scoredAgendaCount?: number;
  playerTimeMs?: Record<Side, number>;
  finalStateHash: string;
  series?: {
    seriesId: string;
    gameNumber: number;
    gamesPlanned: number;
    status: ApiSeriesStatus;
  };
};

export type ApiRecentGameResult = ApiMatchResultSnapshot & {
  deckMode?: ApiMatchDeckMode;
  replayAccess?: ReplaySharing;
  entryType?: "single_game";
  resultId?: string;
  isPublic: boolean;
};

export type ApiRecentSeriesGameResult = {
  deckMode?: ApiMatchDeckMode;
  replayAccess?: ReplaySharing;
  matchId: string;
  isPublic: boolean;
  gameNumber: number;
  finishedAt: string;
  winner: Winner;
  winnerPlayer?: ApiSeriesPlayerSlot;
  reason: ApiGameResultReason;
  runnerPlayer: ApiSeriesPlayerSlot;
  corpPlayer: ApiSeriesPlayerSlot;
  runnerDisplayName: string;
  corpDisplayName: string;
  runnerAgendaPoints: number;
  corpAgendaPoints: number;
  runnerMatchPoints: number;
  corpMatchPoints: number;
  finalStateHash: string;
};

export type ApiRecentSeriesResult = {
  deckMode?: ApiMatchDeckMode;
  entryType: "series";
  resultId: string;
  seriesId: string;
  isPublic: boolean;
  mode: ApiSeriesMode;
  status: ApiSeriesStatus;
  matchMode: ApiMatchMode;
  matchFormat: ApiSeriesMode;
  startedAt: string;
  finishedAt: string;
  gamesPlayed: number;
  gamesPlanned: number;
  winnerPlayer?: ApiSeriesPlayerSlot;
  outcome: "player_a" | "player_b" | "draw" | "no_winner";
  decision: "match_points" | "draw" | "forfeit" | "no_show" | "both_offline" | "inactivity";
  players: Record<
    ApiSeriesPlayerSlot,
    {
      displayName: string;
      portraitId?: PortraitId;
      identityKind?: ApiPlayerIdentityKind;
      matchPoints: number;
      agendaPoints: number;
      wins: number;
    }
  >;
  games: ApiRecentSeriesGameResult[];
};

export type ApiRecentUnratedResult = {
  deckMode?: ApiMatchDeckMode;
  entryType: "unrated";
  resultId: string;
  matchId: string;
  matchMode: ApiMatchMode;
  matchFormat: ApiMatchFormat;
  finishedAt: string;
  reason: "match_aborted" | "match_offline_timeout";
  participantNames: Partial<Record<Side, string>>;
};
export type ApiRecentResultEntry = ApiRecentGameResult | ApiRecentSeriesResult | ApiRecentUnratedResult;

export type ApiPersonalRecentResults = {
  schemaVersion: "netgrid-personal-recent-results-v1";
  history: ApiAccountMatchHistory;
  /** Null on page-only requests that retain the current filter totals. */
  statistics: ApiAccountStatistics | null;
  generatedAt: string;
  results: ApiRecentResultEntry[];
};

export type ApiLifecycleResultSummary = {
  status: Extract<
    ApiMatchStatus,
    "cancelled" | "abandoned" | "forfeited" | "finished"
  >;
  reason: "cancel" | "match_aborted" | "match_offline_timeout" | "ai_failure" | "host_timeout" | "series_timeout" | "series_abandoned" | "series_forfeit" | "leave" | "forfeit" | "time_expired";
  occurredAt: string;
  actorSide: Side;
  winnerSide?: Side;
  loserSide?: Side;
  finalEngineStateHash?: string;
};

export type ApiPendingUndoRequest = {
  undoRequestId: string;
  requestedBy: Side;
  targetEventId: MatchEventId;
  reason?: string;
};

export type ApiAiTurnPresentationState = {
  activeAiSide?: Side;
  /** A public paid window. The human still owns the turn and the clock. */
  optionalRunnerWindow?: true;
  canAdvanceAi: boolean;
  pacingMode: ApiAiPacingMode;
};

export type ApiOpponentStatus = {
  portraitId?: PortraitId;
  side: Side;
  connected: boolean;
  displayName?: string;
};

export type ApiLobbyParticipantPayload = {
  portraitId?: PortraitId;
  displayName: string;
  side?: Side;
  runnerDeckReady: boolean;
  corpDeckReady: boolean;
  connected: boolean;
  connectionQuality: ApiConnectionQuality;
  ready: boolean;
};

export type ApiLobbyChatMessage = {
  id: number;
  identityKind: ApiPlayerIdentityKind;
  side: Side;
  displayName: string;
  sentAt: string;
  text: string;
};

export type ApiMatchStartLobbyPayload = {
  replayAccess?: ReplaySharing;
  /** Set when the host of a public match excludes spectators. */
  spectatorsAllowed?: false;
  lobbyOptions?: import("./lobby-options").LobbyOptions;
  createdAt?: string;
  rulesFormatId: import("./rules-format").RulesFormatId;
  hostReady: boolean;
  joinerReady: boolean;
  countdownSeconds: 3 | 5 | 10;
  countdownStartedAt?: string;
  countdownEndsAt?: string;
  agendaPointsToWin: number;
  matchFormat: ApiMatchFormat;
  seriesGamesPlanned?: number;
  cardPool: ApiMatchCardPool;
  traceRulesProfile: TraceRulesProfile;
  sideAssignmentMode?: "fixed" | "random_pending";
  sideAssignment: {
    runnerPlayer: ApiSeriesPlayerSlot;
    corpPlayer: ApiSeriesPlayerSlot;
  };
  participants: Record<ApiSeriesPlayerSlot, ApiLobbyParticipantPayload>;
  chatMessages: ApiLobbyChatMessage[];
};

export const MATCH_CHAT_TEXT_LIMIT = 500;
export const MATCH_CHAT_HISTORY_LIMIT = 100;

export const MATCH_LEAVE_CLOSE_CODE = 4002;

export type ApiMatchChatSystem =
  | { event: "undoUnavailable" }
  | {
      event:
        | "undoRequested"
        | "undoAccepted"
        | "undoDeclined"
        | "disconnected"
        | "reconnected"
        | "left";
      displayName: string;
    };

export type ApiMatchChatEntry =
  | (Omit<ApiLobbyChatMessage, "id" | "sentAt"> & {
      kind: "player";
      clientId: string;
    })
  | ({ kind: "system" } & ApiMatchChatSystem);

export type ApiMatchChatMessage = ApiMatchChatEntry & {
  id: number;
  sentAt: string;
};

export type ApiMatchChatRequest =
  | { type: "sync_match_chat"; payload: { matchId: string } }
  | { type: "read_match_chat"; payload: { matchId: string; through: number } }
  | {
      type: "send_match_chat";
      payload: { matchId: string; clientId: string; text: string };
    };

export type ApiMatchChatUpdate = { matchId: string; side: Side } & (
  | { kind: "history"; messages: ApiMatchChatMessage[]; readThrough: number }
  | { kind: "message"; message: ApiMatchChatMessage }
  | { kind: "error"; operation: ApiMatchChatRequest["type"] }
);

export type BoardCardZone = "hand" | "program" | "hardware" | "resource";

/** Positions in the current, side-filtered top-level row. Never private card IDs. */
export type BoardCardOrder = { revision: number; positions: number[] };
export type BoardCardOrders = Partial<Record<BoardCardZone, BoardCardOrder>>;

export type BoardCardOrderSubmission = {
  zone: BoardCardZone;
  revision: number;
  instanceIds: string[];
};

export type ApiSidePayload = {
  humanAiInterruption?: ApiHumanAiInterruption;
  matchInterruption?: ApiMatchInterruption;
  matchResumePending?: true;
  matchPauseRequest?: ApiMatchPauseRequest;
  matchInactivityWarning?: ApiMatchInactivityWarning;
  canAbortWithoutRating?: true;
  seriesGame?: Pick<ApiSeriesResultSummary, "gameNumber" | "gamesPlanned" | "sealedSessionId">;
  matchChatAvailable?: true;
  cardOrders?: BoardCardOrders;
  /** Own motif and, when disclosed, the AI opponent's motif. */
  deckIcons?: Partial<Record<Side, DeckIconId>>;
  ownPortrait?: { portraitId: PortraitId; displayName: string };
  matchId: string;
  matchStatus: ApiMatchStatus;
  matchVersion: number;
  isPublic: boolean;
  side: Side;
  playerView: OfferedPlayerView;
  opponentStatus: ApiOpponentStatus;
  pendingUndo?: ApiPendingUndoRequest & { needsResponse: boolean };
  aiTurnPresentation?: ApiAiTurnPresentationState;
  playerClock?: ApiPlayerClockSnapshot;
  winner?: Winner;
  finalStateHash?: string;
  resultSummary?: ApiGameResultSummary;
  lifecycleResult?: ApiLifecycleResultSummary;
  retentionProtected?: boolean;
  retentionProtectedAt?: string;
};

export type ApiLobbyPayload = {
  matchId: string;
  seriesJoinDeadline?: string;
  seriesWaitPaused?: true;
  hostReturnDeadline?: string;
  matchStatus: ApiMatchStatus;
  matchVersion: number;
  isPublic: boolean;
  side: Side;
  eventTail: PublicGameEvent[];
  opponentStatus: ApiOpponentStatus;
  lifecycleResult?: ApiLifecycleResultSummary;
  pendingDeckHandshake?: {
    required: boolean;
    presentation: ApiLobbyPresentationDescriptor;
  };
  startLobby?: ApiMatchStartLobbyPayload;
  playerClock?: ApiPlayerClockSnapshot;
  retentionProtected?: boolean;
  retentionProtectedAt?: string;
};

export type ApiServicePayload = ApiSidePayload | ApiLobbyPayload;

/** "failed" also covers the report limit and an unconfirmed delivery. */
export type ApiAiFailureReport =
  | { status: "sending" | "failed" | "unavailable" }
  | { status: "published" | "duplicate"; number: number };

/** The AI cannot move at this state. The player may retry or void the game. */
export type ApiAiFailureNotice = {
  matchId: string;
  side: Side;
  stateVersion: number;
  report: ApiAiFailureReport;
};

export type ApiServerMessage =
  | { type: "window_hold_updated"; payload: { matchId: string; side: Side; mode: import("./window-hold").WindowHoldMode } }
  | { type: "window_hold_rejected"; payload: ApiUserErrorPayload }
  | { type: "account_ready"; payload: { serverTime: string; readyId: string } }
  | { type: "account_resume_probe"; payload: { nonce: string; matchId: string } }
  | { type: "account_match_resumed"; payload: ApiJoinMatchResponse & { resumedBy: Side; resumedFromMatchId?: string } }
  | { type: "ai_failure"; payload: ApiAiFailureNotice }
  | { type: "match_chat"; payload: ApiMatchChatUpdate }
  | { type: "card_order_rejected"; payload: ApiUserErrorPayload }
  | {
      type: "card_order_update";
      payload: {
        matchId: string;
        matchVersion: number;
        side: Side;
        zone: BoardCardZone;
        order: BoardCardOrder;
      };
    }
  | { type: "random_side_assigned"; payload: { matchId: string; side: Side } }
  | { type: "match_joined"; payload: { matchId: string; side: Side } }
  | { type: "state_update"; payload: ApiSidePayload }
  | { type: "lobby_update"; payload: ApiLobbyPayload }
  | { type: "opponent_status"; payload: ApiOpponentStatus }
  | { type: "player_clock_update"; payload: ApiPlayerClockUpdate }
  | {
      type: "error";
      payload: ApiUserErrorPayload;
      actionIdempotencyKey?: string;
    }
  | {
      type: "action_receipt";
      payload: {
        accepted: boolean;
        stateVersionAfter: number;
        errorCode?: string;
        idempotencyKey?: string;
        matchId?: string;
        side?: Side;
        stateVersionBefore?: number;
      };
    }
  | { type: "pong"; payload: { clientTime?: number; serverTime: number } };

export type ApiChronicleDeltaMessage = {
  type: "state_update_delta";
  payload: Omit<ApiSidePayload, "playerView"> & {
    playerView: Omit<OfferedPlayerView, "publicEvents">;
  };
  chronicle: {
    previousEventId: MatchEventId;
    previousHistoryRevision: number;
    previousEventCount: number;
    event: PublicGameEvent;
  };
};

export type MatchViewFieldChanges = {
  set?: ReadonlyArray<readonly [string, unknown]>;
  remove?: readonly string[];
};
export type ApiMatchViewDeltaV1 = {
  type: "state_update_view_delta_v1";
  payload: Pick<ApiSidePayload, "matchId" | "side" | "matchVersion"> & {
    stateVersion: number;
    sideFields: MatchViewFieldChanges;
    viewFields: MatchViewFieldChanges;
  };
  chronicle: ApiChronicleDeltaMessage["chronicle"];
};

export type ApiServerWireMessage =
  | ApiServerMessage
  | ApiChronicleDeltaMessage
  | ApiMatchViewDeltaV1;

export type ApiPlayerClockUpdate = {
  matchId: string;
  matchVersion: number;
  side: Side;
  clock: ApiPlayerClockSnapshot;
};

export type ApiCreateMatchResponse = {
  humanAiInterruption?: ApiHumanAiInterruption;
  matchInterruption?: ApiMatchInterruption;
  matchResumePending?: true;
  matchPauseRequest?: ApiMatchPauseRequest;
  matchInactivityWarning?: ApiMatchInactivityWarning;
  canAbortWithoutRating?: true;
  seriesJoinDeadline?: string;
  seriesWaitPaused?: true;
  seriesGame?: NonNullable<ApiSidePayload["seriesGame"]>;
  cardOrders?: BoardCardOrders;
  opponentStatus: ApiOpponentStatus;
  deckIcons?: NonNullable<ApiSidePayload["deckIcons"]>;
  ownPortrait?: NonNullable<ApiSidePayload["ownPortrait"]>;
  matchId: string;
  matchStatus?: ApiMatchStatus;
  isPublic: boolean;
  pendingDeckHandshake?: boolean;
  hostSide: Side;
  hostSessionToken: string;
  hostReconnectToken: string;
  joinUrl?: string;
  webSocketUrl: string;
  mode: ApiMatchMode;
  playerView?: OfferedPlayerView;
  matchVersion: number;
  lobby?: ApiMatchStartLobbyPayload;
  playerClock?: ApiPlayerClockSnapshot;
  aiTurnPresentation?: ApiAiTurnPresentationState;
  winner?: Winner;
  finalStateHash?: string;
  resultSummary?: ApiGameResultSummary;
  retentionProtected?: boolean;
  retentionProtectedAt?: string;
  error?: ApiUserErrorPayload;
};

export type ApiJoinMatchResponse = {
  mode?: ApiMatchMode;
  humanAiInterruption?: ApiHumanAiInterruption;
  matchInterruption?: ApiMatchInterruption;
  matchResumePending?: true;
  matchPauseRequest?: ApiMatchPauseRequest;
  matchInactivityWarning?: ApiMatchInactivityWarning;
  canAbortWithoutRating?: true;
  seriesJoinDeadline?: string;
  seriesWaitPaused?: true;
  seriesGame?: NonNullable<ApiSidePayload["seriesGame"]>;
  previousLobbySide?: Side;
  cardOrders?: BoardCardOrders;
  opponentStatus: ApiOpponentStatus;
  deckIcons?: NonNullable<ApiSidePayload["deckIcons"]>;
  ownPortrait?: NonNullable<ApiSidePayload["ownPortrait"]>;
  matchId: string;
  isPublic: boolean;
  side: Side;
  sessionToken: string;
  reconnectToken: string;
  webSocketUrl: string;
  playerView?: OfferedPlayerView;
  matchVersion: number;
  matchStatus?: ApiMatchStatus;
  lobby?: ApiMatchStartLobbyPayload;
  eventTail?: PublicGameEvent[];
  playerClock?: ApiPlayerClockSnapshot;
  pendingUndo?: ApiPendingUndoRequest & { needsResponse: boolean };
  aiTurnPresentation?: ApiAiTurnPresentationState;
  winner?: Winner;
  finalStateHash?: string;
  resultSummary?: ApiGameResultSummary;
  retentionProtected?: boolean;
  retentionProtectedAt?: string;
  error?: ApiUserErrorPayload;
};
