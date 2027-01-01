import { MatchListCache } from "./match-list-cache";
import { SpectatorResponseCache } from "./spectator-response-cache";
import { spectatorViewAfter } from "./spectator-view";
import { configuredPrivateDiagnostics } from "./private-diagnostic-config";
import type { PrivateDiagnosticConsent } from "./private-diagnostic-consent";
import { isIssueReference, type IssueContext } from "./issue-reporter";
import { SERVER_BUILD_INFO, SERVER_RELEASE_BUILD } from "./server-build-info";
import {
  BetaAdministrationStore,
  readBetaVpsMetrics,
} from "./beta-administration";
import {
  BetaAccessError,
  BetaTransport,
  betaConnectionId,
  waitingRoomResponse,
} from "./beta-transport";
import type {
  BetaAdmissionSnapshot,
  BetaMatchKind,
} from "./beta-player-admission";
import { ServerOverview } from "./server-overview";
import {
  updateDirectory,
  webUpdateGate,
  type UpdateChannel,
} from "./web-update";
import {
  productionUpdateCatalog,
  updateCatalogChannel,
  type WebUpdateCatalog,
} from "./web-update-catalog";
import {
  WebUpdatePreparation,
  webUpdateReason,
} from "./web-update-preparation";
import { containsSeed, isHumanMatch, MatchSeedError } from "./match-seed";
import { isCorpAiVariant, isDeckIconId } from "@netgrid/shared";
import {
  localPerformanceDatabasePath,
  reportPerformanceFailure,
} from "@netgrid/ai/deck-performance-local";
import { releasePerformanceDatabasePath } from "./deck-performance";
import {
  resolvePerformanceDeck,
  readDeckPerformance,
  readMatchDeckPerformance,
} from "./deck-performance-reader";
import { InvalidLobbyOptions } from "./lobby-access";
import { MatchChat, validChatRequest } from "./match-chat";
import type { ApiAiFailureReport } from "@netgrid/shared";
import { aiFailureSite } from "./ai-failure-site";
import {
  configuredIssueReporter,
  type IssueReporter,
  type IssueResult,
} from "./issue-reporter";
import {
  configuredInvitationMailer,
  configuredAccountMailer,
  type AccountMailConfig,
  isMailRequest,
  type InvitationMailer,
} from "./invitation-mail";
import {
  isInvitationAddress,
  isLobbyOptions,
  isReplaySharing,
  isLobbyPin,
  isPlayerClockGraceReset,
  isRulesFormatId,
} from "@netgrid/shared";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { networkInterfaces } from "node:os";
import { HttpConnectionDrain } from "./http-connection-drain";
import { AiDecisionWorkerPool } from "./ai-decision-worker-pool";
import { aiWorkerConfig } from "./ai-worker-config";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";
import { isAiDeckSnapshotRuntimeError } from "@netgrid/ai";
import { simulateAiGame } from "@netgrid/ai/product-simulation";
import type {
  ApiAccountActiveMatches,
  ApiSpectatorResponse,
  ApiSidePayload,
  ApiMatchCardPool,
  ApiServerWireMessage,
  ApiMatchChatRequest,
  ApiUserErrorPayload,
  BoardCardOrderSubmission,
  MatchChronicleCursor,
  MatchActionSubmission,
  MatchEventId,
  PlayerView,
  Side,
} from "@netgrid/shared";
import {
  MATCH_LEAVE_CLOSE_CODE,
  buildMatchChronicleDelta,
  buildMatchViewDeltaV1,
  isApiUserErrorCode,
  isApiMatchCardPool as isMatchCardPool,
  isMatchOfferId,
  isPositiveSafeInteger,
  matchChronicleCursor,
  runtimeProfileFromEnvironment,
  testCardsEnabledFromEnvironment,
} from "@netgrid/shared";
import { buildMatchPlayerOffer } from "@netgrid/engine";
import {
  createConnectionAuditLoggerFromEnv,
  noopConnectionAuditLogger,
  type ConnectionAuditLogger,
} from "./connection-audit";
import {
  MultiplayerService,
  type ActionReceipt,
  type MatchMode,
  type MatchStatus,
  type ReplayPerspective,
  type LifecycleActionResult,
  type LobbyPayload,
  type SafeErrorPayload,
  type ServicePayload,
  type SidePayload,
  type StoredMatch,
  type SubmitActionResult,
  type UndoResult,
} from "./multiplayer";
import {
  gamebookDownloadFilename,
  normalizeGamebookLocale,
} from "./gamebook-localization";
import { SqliteMatchStorage, StorageError } from "./storage-sqlite";
import {
  SlowRequestLog,
  httpRouteLabel,
  wsRouteLabel,
} from "./slow-request-log";
import { UpdateAdmissionError } from "./update-admission";
import {
  lookupReleaseChannel,
  ServerReleaseChannel,
  type ReleaseChannelLookup,
} from "./release-channel";
import { NetgridGitHub } from "./web-update-github";
import type {
  StorageMaintenanceCleanupApplyInput,
  StorageMaintenanceCleanupFilters,
  StorageMaintenanceCleanupPolicyInput,
  StorageMaintenanceMatchFilters,
} from "./storage-sqlite";
import { resolveDeckSetup } from "./deck-setup";
import {
  aiDeckPolicyFromValue,
  deckPairFromBody,
  deckSelectionFromBody,
} from "./deck-request";
import {
  applyCors,
  clientIdentity,
  createRateLimiter,
  envValue,
  FixedWindowRateLimiter,
  hashClientKey,
  isOriginAllowed,
  loadDeploymentConfig,
  originDeniedPayload,
  rateLimitedPayload,
  redactedDiagnosticsUnavailable,
  redactedHealth,
  redactSensitiveText,
  type DeploymentConfig,
  type RateLimitCategory,
} from "./internet-hardening";
import type { AiDifficulty } from "@netgrid/shared";
import {
  JsonFileMaintenanceCredentialStore,
  MAINTENANCE_SESSION_COOKIE_NAME,
  MAINTENANCE_SESSION_MAX_AGE_MINUTES,
  MaintenanceAuthService,
  maintenanceAuthPathFromEnv,
} from "./maintenance-auth";
import {
  AccountAuthService,
  accountAccessModeFromEnvironment,
} from "./account-password";
import {
  AccountDeckError,
  AccountDeckService,
  SqliteAccountDeckStorage,
  type AccountDeckDraftInput,
  type AccountDeckRecord,
} from "./account-decks";
import { SealedSessionError, SealedSessionService } from "./sealed-sessions";
import { EncounterStorageError, type EncounterStorageRecord } from "./encounter-storage";
import { configureEncounterStorage, syncSealedEncounterPolicy } from "./encounter-match-integration";
import { normalizeSealedPlaySettings } from "./sealed-build-phases";
import { SealedOwnershipError, SealedValidationError, type SealedRecipe, type SealedDraftInput, type SealedBuildSettingsRequest, type SealedBuildAction, DEFAULT_SEALED_PLAY_SETTINGS } from "@netgrid/decks";
import {
  AccountMatchStartPreferenceService,
  AccountMatchStartPreferencesError,
  SqliteAccountMatchStartPreferenceStorage,
} from "./account-match-start-preferences";
import {
  AccountUiPreferenceService,
  AccountUiPreferencesError,
  SqliteAccountUiPreferenceStorage,
} from "./account-ui-preferences";
import {
  ACCOUNT_SESSION_COOKIE_NAME,
  ACCOUNT_SESSION_MAX_AGE_DAYS,
  SqliteAccountStorage,
  type AccountSessionAuthResult,
} from "./account-session";
import {
  AccountMatchStatisticsService,
  AccountStatisticsError,
  SqliteAccountStatisticsStorage,
  type AccountMatchHistoryQuery,
  type AccountStatisticsQuery,
} from "./account-statistics";
import {
  CARD_IMAGE_MAINTENANCE_API_PREFIX,
  CardImageMaintenanceError,
  CardImageMaintenanceService,
  type StartCardImageMappingJobInput,
  type StartCardImagePackJobInput,
} from "./card-image-maintenance";
import {
  CardImageInboxError,
  PRIVATE_CARD_IMAGE_PACK_PROFILES,
  type PrivateCardImagePackProfileId,
} from "@netgrid/card-images";
import { resolveServerRuntimePaths } from "./runtime-paths";

const WEBSOCKET_COMPRESSION_THRESHOLD_BYTES = 1024;
const slowRequests = new SlowRequestLog();

const MAINTENANCE_ANALYSIS_BUNDLE_ROUTE =
  /^\/api\/storage\/maintenance\/analysis\/matches\/([^/]+)\/bundle$/;
const MAINTENANCE_DECISION_ANALYSIS_ROUTE =
  /^\/api\/storage\/maintenance\/analysis\/matches\/([^/]+)\/decisions\/(\d+)$/;
const MAINTENANCE_AI_TRACE_INDEX_ROUTE =
  /^\/api\/storage\/maintenance\/ai-decision-traces\/matches\/([^/]+)$/;
const MAINTENANCE_AI_TRACE_DETAIL_ROUTE =
  /^\/api\/storage\/maintenance\/ai-decision-traces\/matches\/([^/]+)\/decisions\/([1-9]\d*)$/;
const CARD_IMAGE_MAINTENANCE_JOB_ROUTE =
  /^\/api\/storage\/maintenance\/card-images\/jobs\/([^/]+)$/;

export function resolveConfiguredMatchSqlitePath(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return resolveServerRuntimePaths({ env }).matchSqlitePath;
}

export function resolveConfiguredAccountSqlitePath(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return resolveServerRuntimePaths({ env }).accountSqlitePath;
}

function resolveConfiguredStorageBackupDir(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return resolveServerRuntimePaths({ env }).storageBackupDir;
}

type ClientWsMessage =
  | ApiMatchChatRequest
  | {
      type: "join_match";
      payload: { matchId: string; sessionToken: string; side: Side; stateDeltaVersion?: 1; windowHoldMode?: WindowHoldMode };
    }
  | {
      type: "submit_action";
      payload: MatchActionSubmission;
    }
  | {
      type: "request_undo";
      payload: {
        targetEventId: MatchEventId;
        clientKnownMatchVersion: number;
        reason?: string;
      };
    }
  | { type: "accept_undo"; payload: { undoRequestId: string } }
  | { type: "decline_undo"; payload: { undoRequestId: string } }
  | { type: "set_ready"; payload: { ready: boolean } }
  | { type: "cancel_countdown"; payload: Record<string, never> }
  | { type: "send_lobby_chat"; payload: { text: string } }
  | { type: "player_clock_presence"; payload: { visible: boolean } }
  | { type: "request_state_update"; payload: Record<string, never> }
  | { type: "set_card_order"; payload: BoardCardOrderSubmission }
  | { type: "set_window_hold"; payload: { mode: WindowHoldMode } }
  | {
      type: "advance_ai";
      payload: {
        knownStateVersion?: number;
        knownMatchVersion?: number;
        mode?: "single_step" | "until_human" | "batch";
      };
    }
  | { type: "account_ready"; payload: { waitingMatchId?: string } }
  | { type: "account_resume_probe_ack"; payload: { nonce: string; matchId: string } }
  | { type: "ping"; payload: { clientTime: number } };

export type ServerWsMessage = ApiServerWireMessage;

type WsContext = {
  matchId: string;
  side: Side;
  sessionToken: string;
};

type Connection = {
  socket: WebSocket;
  context: WsContext;
};

export type NetgridServerHandle = {
  server: Server;
  service: MultiplayerService;
  realtime: NetgridRealtimeServer;
  deploymentConfig: DeploymentConfig;
  accountStatisticsReady: Promise<void>;
  close(): Promise<void>;
};

export type NetgridServerOptions = {
  websocketViewCompression?: boolean;
  issueReporter?: IssueReporter | undefined;
  invitationMailer?: InvitationMailer | undefined;
  accountMailer?: AccountMailConfig | undefined;
  deploymentConfig?: DeploymentConfig;
  rateLimiter?: FixedWindowRateLimiter;
  connectionAudit?: ConnectionAuditLogger;
  maintenanceAuth?: MaintenanceAuthService;
  accountAuth?: AccountAuthService;
  accountDecks?: AccountDeckService;
  sealedSessions?: SealedSessionService;
  accountMatchStartPreferences?: AccountMatchStartPreferenceService;
  accountUiPreferences?: AccountUiPreferenceService;
  accountStatistics?: AccountMatchStatisticsService;
  cardImageMaintenance?: CardImageMaintenanceService;
  webUpdates?: UpdateChannel;
  webUpdateCatalog?: WebUpdateCatalog;
  privateDiagnostics?: PrivateDiagnosticConsent;
  enableConfiguredPrivateDiagnostics?: boolean;
  betaStore?: BetaAdministrationStore<BetaAdmissionSnapshot>;
  betaMetrics?: typeof readBetaVpsMetrics;
  releaseChannelLookup?: ReleaseChannelLookup;
  betaNow?: () => number;
};

export class NetgridRealtimeServer {
  private readonly chat = new MatchChat((matchId, side, message) => {
    const current = this.connection(matchId, side);
    if (!current || this.socketContexts.get(current.socket) !== current.context) return;
    send(current.socket, {
      type: "match_chat",
      payload: { kind: "message", matchId, side, message },
    });
  });
  private readonly lobbyTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();
  private stopWatchingLobbies?: () => void;
  private readonly humanAiPresenceTimers = new Map<string, {
    deadline: string; timer: ReturnType<typeof setTimeout>;
  }>();
  private readonly humanAiPresencePending = new Map<string, Promise<void>>();
  private humanAiPresenceReady = Promise.resolve();
  private readonly matchRestoreErrors = new Map<string, StorageError>();

  matchRecoveryStatus<T extends { matchId: string }>(matches: readonly T[]) {
    return matches.map(match => this.matchRestoreErrors.has(match.matchId)
      ? { ...match, recoveryError: "stored_match_unavailable" as const }
      : match);
  }

  private scheduleHumanAiPresence(matchId: string, deadline: string | undefined, retryDelay = 0): void {
    const current = this.humanAiPresenceTimers.get(matchId);
    if (current?.deadline === deadline) return;
    if (current) clearTimeout(current.timer);
    this.humanAiPresenceTimers.delete(matchId);
    if (!deadline || !this.stopWatchingLobbies) return;
    const entry = {
      deadline,
      timer: setTimeout(() => {
        if (this.humanAiPresenceTimers.get(matchId) !== entry) return;
        void this.advanceHumanAiPresenceTimer(matchId).catch(error =>
          console.error("human_ai_presence_failed", error instanceof Error ? error.name : "unknown"));
      }, Math.max(retryDelay, this.service.lobbyDeadlineDelay(deadline))),
    };
    entry.timer.unref();
    this.humanAiPresenceTimers.set(matchId, entry);
  }

  private advanceHumanAiPresenceTimer(matchId: string): Promise<void> {
    const pending = this.humanAiPresencePending.get(matchId);
    if (pending) return pending.then(() => {
      const queued = this.humanAiPresenceTimers.get(matchId);
      if (queued && this.service.lobbyDeadlineDelay(queued.deadline) === 0)
        return this.advanceHumanAiPresenceTimer(matchId);
    });
    const entry = this.humanAiPresenceTimers.get(matchId);
    if (entry) clearTimeout(entry.timer);
    this.humanAiPresenceTimers.delete(matchId);
    const transition = (async () => {
      try {
        const next = await this.service.advanceHumanAiPresence(matchId);
        await Promise.all([this.refreshSide(matchId, "corp"), this.refreshSide(matchId, "runner")]);
        if (!this.humanAiPresenceTimers.has(matchId))
          this.scheduleHumanAiPresence(matchId, next);
      } catch (error) {
        if (entry && !this.humanAiPresenceTimers.has(matchId))
          this.scheduleHumanAiPresence(matchId, entry.deadline, 1000);
        throw error;
      } finally {
        this.humanAiPresencePending.delete(matchId);
      }
    })();
    this.humanAiPresencePending.set(matchId, transition);
    return transition;
  }

  /** A delayed timer must never allow a cached pre-interruption spectator
   * view, even at the exact boundary. Only due timers touch storage. */
  async refreshDueHumanAiPresence(): Promise<void> {
    await this.humanAiPresenceReady;
    const due = [...this.humanAiPresenceTimers]
      .filter(([, entry]) => this.service.lobbyDeadlineDelay(entry.deadline) === 0)
      .map(([matchId]) => this.advanceHumanAiPresenceTimer(matchId));
    await Promise.all([...this.humanAiPresencePending.values(), ...due]);
  }
  private readonly connections = new Map<string, Map<Side, Connection>>();
  private readonly viewDeltaSockets = new WeakSet<WebSocket>();
  private readonly viewDeltaBases = new WeakMap<WebSocket, ApiSidePayload>();
  private readonly chronicleCursors = new WeakMap<
    WebSocket,
    MatchChronicleCursor
  >();
  private readonly countdownTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();
  private readonly socketClients = new WeakMap<
    WebSocket,
    {
      clientKey: string;
      openedAt: number;
      origin?: string | undefined;
      replacedByReconnect?: boolean;
    }
  >();
  private readonly socketContexts = new WeakMap<WebSocket, WsContext>();
  private wss?: WebSocketServer;
  private readonly upgrades = new WeakMap<
    IncomingMessage,
    { sessionId: string; accountId: string }
  >();
  private readonly betaSockets = new WeakMap<
    WebSocket,
    { accountId: string; connectionId: string }
  >();
  private readonly accountSessions = new WeakMap<WebSocket, string>();
  private readonly accountOwners = new WeakMap<WebSocket, string>();
  private readonly readyAccounts = new Map<string, { socket: WebSocket; readyId:string; waitingMatchId?: string }>();
  private readonly preparationSockets=new Map<string,{socket:WebSocket;matchId:string;slot:"player_a"|"player_b"}>();
  private async clearPreparationPresence(owner:string,socket:WebSocket) {
    const current=this.preparationSockets.get(owner);
    if(!current||current.socket!==socket)return;
    this.preparationSockets.delete(owner);
    await this.service.setSealedPreparationPresence(current.matchId,current.slot,false);
  }
  private async setPreparationPresence(owner:string,socket:WebSocket,matchId:string|undefined) {
    const current=this.preparationSockets.get(owner);
    if(current?.socket===socket&&current.matchId===matchId)return;
    if(current)await this.clearPreparationPresence(owner,current.socket);
    if(!matchId||!this.betaStatistics)return;
    const binding=(await this.betaStatistics.bindingsForMatch(matchId)).find(b=>b.accountId===owner);
    if(!binding||this.readyAccounts.get(owner)?.socket!==socket||socket.readyState!==WebSocket.OPEN)return;
    this.preparationSockets.set(owner,{socket,matchId,slot:binding.participantSlot});
    await this.service.setSealedPreparationPresence(matchId,binding.participantSlot,true);
  }
  private readonly readyProbes = new WeakMap<WebSocket, { nonce: string; matchId: string; ack: () => void }>();
  private readonly resumeAccountOperations = new Set<string>();
  // An explicit click is not a permanent ready preference. It binds the
  // current account socket, match/preparation version and a short window.
  private readonly encounterConsents = new Map<string, {
    version: string; until: number; accounts: Map<string, {socket: WebSocket; readyId: string}>
  }>();
  async confirmEncounter(key:string, version:string, accountId:string, sessionId:string, readyId:unknown, ids:readonly string[], matchId:string): Promise<"pending"|"ready"|"offline"> {
    if (!this.actorReady(accountId,sessionId,readyId)) return "offline";
    const ready=this.readyAccounts.get(accountId);
    if (!ready || !ids.includes(accountId)) return "offline";
    const now=Date.now();
    for(const [k,v] of this.encounterConsents) if(v.until<=now) this.encounterConsents.delete(k);
    let intent=this.encounterConsents.get(key);
    if(!intent||intent.version!==version) {
      intent={version,until:now+60_000,accounts:new Map()};
      this.encounterConsents.set(key,intent);
    }
    intent.accounts.set(accountId,{socket:ready.socket,readyId:ready.readyId});
    for(const [id,consent] of intent.accounts) {
      const current=this.readyAccounts.get(id);
      if(!current||current.socket!==consent.socket||current.readyId!==consent.readyId||
          !await this.readyAccountSocket(id,matchId)) intent.accounts.delete(id);
    }
    if(!ids.every(id=>intent!.accounts.has(id)))return "pending";
    // Consume on a joint attempt. Failure requires both new explicit clicks.
    this.encounterConsents.delete(key);
    return "ready";
  }


  actorReady(accountId:string,sessionId:string,readyId:unknown): boolean {
    const current=this.readyAccounts.get(accountId);
    return !!current && current.readyId===readyId && this.accountSessions.get(current.socket)===sessionId && current.socket.readyState===WebSocket.OPEN;
  }
  lockResumeAccounts(ids: readonly string[]): (() => void) | undefined {
    if (ids.some(id => this.resumeAccountOperations.has(id))) return;
    for (const id of ids) this.resumeAccountOperations.add(id);
    return () => { for (const id of ids) this.resumeAccountOperations.delete(id); };
  }

  async readyAccountSocket(accountId: string, matchId: string): Promise<WebSocket | undefined> {
    const ready = this.readyAccounts.get(accountId);
    if (!ready || (ready.waitingMatchId !== undefined && ready.waitingMatchId !== matchId) || !await this.checkAccountSocket(ready.socket)) return;
    return this.readyAccounts.get(accountId) === ready ? ready.socket : undefined;
  }

  async probeAccountSocket(accountId: string, matchId: string): Promise<WebSocket | undefined> {
    const socket = await this.readyAccountSocket(accountId, matchId);
    if (!socket) return;
    const nonce = randomUUID();
    const valid = await new Promise<boolean>(resolve => {
      let application = false, wire = false;
      const finish = (ok: boolean) => { clearTimeout(timer); socket.off("pong", pong); socket.off("close", close); this.readyProbes.delete(socket); resolve(ok); };
      const check = () => { if (wire && application) finish(true); };
      const close = () => finish(false);
      const pong = (data: Buffer) => { if (data.toString() === nonce) { wire = true; check(); } };
      const timer = setTimeout(() => finish(false), 2000);
      socket.on("pong", pong); socket.once("close", close);
      this.readyProbes.set(socket, { nonce, matchId, ack: () => { application = true; check(); } });
      try { socket.ping(nonce); send(socket, { type: "account_resume_probe", payload: { nonce, matchId } }); } catch { finish(false); }
    });
    if (valid && await this.readyAccountSocket(accountId, matchId) === socket) return socket;
  }

  notifyAccountResumed(socket: WebSocket, payload: Extract<ServerWsMessage, {type:"account_match_resumed"}>["payload"]): void {
    send(socket, { type: "account_match_resumed", payload });
  }

  private sessionCheck?: ReturnType<typeof setInterval>;
  private humanAiSocketCheck?: ReturnType<typeof setInterval>;
  private readonly pendingHumanAiPong = new WeakSet<WebSocket>();

  private checkHumanAiSockets(): void {
    for (const [matchId, sides] of this.connections) for (const { socket } of sides.values()) {
      if (!this.service.isLiveHumanAiConnection(matchId, socket) ||
          socket.readyState !== WebSocket.OPEN) continue;
      if (this.pendingHumanAiPong.has(socket)) socket.terminate();
      else {
        this.pendingHumanAiPong.add(socket);
        socket.ping();
      }
    }
  }

  constructor(
    private readonly service: MultiplayerService,
    private readonly deploymentConfig: DeploymentConfig,
    private readonly rateLimiter: FixedWindowRateLimiter,
    private readonly connectionAudit: ConnectionAuditLogger = noopConnectionAuditLogger,
    private readonly socketAuth?: AccountAuthService,
    private readonly issueReporter?: IssueReporter,
    private readonly updates?: UpdateChannel,
    private readonly beta?: BetaTransport,
    private readonly betaStatistics?: AccountMatchStatisticsService,
    private readonly websocketViewCompression = false,
  ) {}

  private scheduleLobbyTimeout(
    matchId: string,
    deadline: string | undefined,
    kind: "host" | "join" | "offline",
  ): void {
    const current = this.lobbyTimers.get(matchId);
    if (current) clearTimeout(current);
    this.lobbyTimers.delete(matchId);
    if (!deadline || !this.stopWatchingLobbies) return;
    const timer = setTimeout(async () => {
      if (this.lobbyTimers.get(matchId) !== timer) return;
      if (this.service.lobbyDeadlineDelay(deadline) > 0) {
        this.scheduleLobbyTimeout(matchId, deadline, kind);
        return;
      }
      this.lobbyTimers.delete(matchId);
      try {
        if (kind === "offline") {
          await this.service.checkSeriesPause(matchId);
          return;
        }
        if (kind === "join") {
          const { result, related } =
            await this.service.expireSeriesWait(matchId);
          this.broadcastLifecycle(result);
          if (related) this.broadcastLifecycle(related);
          return;
        }
        const result = await this.service.expireDisconnectedLobby(matchId);
        if (result) this.broadcastLifecycle(result);
      } catch (error) {
        console.error(
          kind === "host"
            ? "lobby_host_timeout_failed"
            : "series_timeout_failed",
          matchId,
          error instanceof Error ? error.name : "unknown",
        );
      }
    }, this.service.lobbyDeadlineDelay(deadline));
    timer.unref();
    this.lobbyTimers.set(matchId, timer);
  }

  attach(server: Server): void {
    this.stopWatchingLobbies = this.service.addPersistenceObserver(
      async ({ match }) => {
        this.scheduleHumanAiPresence(match.matchId, this.service.humanAiPresenceDeadline(match));
        const deadline =
          match.series?.offlineDeadline ??
          match.seriesInactivityDeadline ??
          match.seriesJoinDeadline ??
          match.hostReturnDeadline;
        if (deadline || this.lobbyTimers.has(match.matchId))
          this.scheduleLobbyTimeout(
            match.matchId,
            deadline,
            match.status === "pending" && match.series?.previousMatchId
              ? "join"
              : match.series?.offlineDeadline ? "offline" : "host",
          );
      },
    );
    void this.service.listLobbyDeadlines().then(async (lobbies) => {
      for (const { matchId, deadline, seriesWait } of lobbies) {
        if (!this.stopWatchingLobbies) return;
        if (seriesWait) {
          if (deadline) this.scheduleLobbyTimeout(matchId, deadline, "join");
          await this.service.restoreSeriesWait(matchId);
        } else if (deadline) this.scheduleLobbyTimeout(matchId, deadline, "host");
      }
    });
    // After a restart no socket has survived. Preserve an existing deadline
    // and start a fresh grace period only for a previously connected pair.
    void this.service.listSeriesIntermissions().then(async (intermissions) => {
      for (const { matchId, deadline } of intermissions) {
        if (!this.stopWatchingLobbies) return;
        if (deadline) this.scheduleLobbyTimeout(matchId, deadline, "offline");
        else await this.service.checkSeriesPause(matchId);
      }
    });
    this.humanAiPresenceReady = this.service.listHumanAiPresenceMatches().then(async (matches) => {
      for (const matchId of matches) {
        if (!this.stopWatchingLobbies) return;
        try {
          const next = await this.service.advanceHumanAiPresence(matchId, true);
          this.scheduleHumanAiPresence(matchId, next);
        } catch (error) {
          if (!(error instanceof StorageError)) throw error;
          // A failed match remains explicitly unavailable. Its stored data and
          // validation stay intact; other matches have independent lifecycles.
          this.matchRestoreErrors.set(matchId, error);
          console.error(JSON.stringify({
            event: "match_presence_restore_failed",
            matchId,
            code: error.code,
            stage: "startup",
          }));
        }
      }
    });
    void this.humanAiPresenceReady.catch(error =>
      console.error("human_ai_presence_restore_failed", error instanceof Error ? error.name : "unknown"));
    this.wss = new WebSocketServer({
      server,
      path: "/ws",
      perMessageDeflate: this.websocketViewCompression
        ? {
            threshold: WEBSOCKET_COMPRESSION_THRESHOLD_BYTES,
            serverNoContextTakeover: true,
            clientNoContextTakeover: true,
            concurrencyLimit: 4,
            zlibDeflateOptions: { level: 4 },
          }
        : false,
      verifyClient: (info, done) => {
        if (this.updates?.held()) return done(false, 503, "update_preparing");
        const origin = info.origin || info.req.headers.origin;
        const clientKey = hashClientKey(
          clientIdentity(info.req, this.deploymentConfig),
        );
        if (!isOriginAllowed(origin, this.deploymentConfig)) {
          this.recordConnectionAudit({
            event: "ws_handshake_denied",
            origin: originOfHeader(origin),
            clientKey,
            errorCode: "origin_not_allowed",
          });
          done(false, 403, "origin_not_allowed");
          return;
        }
        const limited = this.rateLimiter.check("ws_handshake", clientKey, "ws");
        if (!limited.allowed) {
          this.recordConnectionAudit({
            event: "ws_handshake_denied",
            origin: originOfHeader(origin),
            clientKey,
            errorCode: "rate_limited",
            rateLimitCategory: "ws_handshake",
          });
          done(false, 429, "rate_limited");
          return;
        }
        if (!this.socketAuth) return done(true);
        const required = this.deploymentConfig.profile === "private_internet";
        const token = accountSessionToken(info.req);
        if (!token && !required) return done(true);
        void this.socketAuth
          .authenticateSession(token ?? "")
          .then(
            (result) => {
              if (!result.ok) return required ? done(false, 401, "account_auth_required") : done(true);
              this.upgrades.set(info.req, {
                sessionId: result.session.sessionId,
                accountId: result.account.accountId,
              });
              done(true);
            },
            () => required ? done(false, 503, "account_unavailable") : done(true),
          );
      },
    });
    this.humanAiSocketCheck = setInterval(() => this.checkHumanAiSockets(), 15_000);
    this.humanAiSocketCheck.unref();
    if (this.socketAuth) {
      this.sessionCheck = setInterval(
        () => void this.closeInvalidAccountSockets(),
        15000,
      );
      this.sessionCheck.unref();
    }
    this.wss.on("connection", (socket, request) => {
      if (new URL(request.url!, "http://localhost").searchParams.has("seed")) {
        sendUserError(socket, new MatchSeedError());
        socket.close(1008, "match_seed_forbidden");
        return;
      }
      if (this.socketAuth) {
        const identity = this.upgrades.get(request);
        if (!identity && this.deploymentConfig.profile === "private_internet") return socket.close(4001, "account_auth_required");
        if (identity) {
          this.accountSessions.set(socket, identity.sessionId);
          this.accountOwners.set(socket, identity.accountId);
          if (this.beta) this.betaSockets.set(socket, {accountId:identity.accountId,connectionId:`ws:${randomUUID()}`});
        }
      } else if (this.beta) {
        return socket.close(4001, "account_auth_required");
      }
      const origin = originOfHeader(request.headers.origin);
      const clientKey = hashClientKey(
        clientIdentity(request, this.deploymentConfig),
      );
      this.socketClients.set(socket, {
        clientKey,
        openedAt: Date.now(),
        origin,
      });
      this.recordConnectionAudit({ event: "ws_open", origin, clientKey });
      socket.on("message", (data) => {
        const raw = data.toString();
        void slowRequests
          .measure(
            () => wsRouteLabel(raw),
            () => this.handleMessage(socket, raw),
          )
          .catch((error) => this.handleMessageFailure(socket, error));
      });
      socket.on(
        "close",
        (code, reason) =>
          void this.handleClose(socket, code, reason.toString("utf8")).catch(
            (error) => this.handleMessageFailure(socket, error),
          ),
      );
      socket.on("pong", () => this.pendingHumanAiPong.delete(socket));
      socket.on("error", (error) => this.handleSocketError(socket, error));
    });
  }

  private async checkAccountSocket(socket: WebSocket): Promise<boolean> {
    if (!this.socketAuth) return true;
    if (socket.readyState !== WebSocket.OPEN) return false;
    const id = this.accountSessions.get(socket);
    if(!id && this.deploymentConfig.profile !== "private_internet")return true;
    try {
      if (id && (await this.socketAuth.sessions.isSessionActive(id)))
        return socket.readyState === WebSocket.OPEN;
    } catch {
      socket.close(1011, "account_unavailable");
      return false;
    }
    socket.close(4001, "account_auth_required");
    return false;
  }

  logoutBetaSession(accountId: string, sessionId: string): boolean {
    if (!this.beta) return false;
    for (const socket of this.wss?.clients ?? []) {
      const owner = this.betaSockets.get(socket);
      if (owner?.accountId === accountId && this.accountSessions.get(socket) === sessionId) {
        this.beta.admission.disconnect(accountId, owner.connectionId);
        socket.close(4001, "account_auth_required");
      }
    }
    return this.beta.logout(accountId, sessionId);
  }

  closeBetaAccountSockets(accountId: string): void {
    for (const socket of this.wss?.clients ?? [])
      if (this.betaSockets.get(socket)?.accountId === accountId)
        socket.close(4001, "beta_play_access_required");
  }

  closeExpiredBetaSockets(): void {
    if (!this.beta) return;
    for (const socket of this.wss?.clients ?? []) {
      const session = this.betaSockets.get(socket);
      const context = this.socketContexts.get(socket);
      if (!session || !context) continue;
      const status = this.beta.admission.status(session.accountId);
      if (status.state !== "seated" || status.maintenance === "closed" ||
          (status.matchId && !this.beta.admission.hasBinding(session.accountId, context.matchId)))
        socket.close(4001, "beta_play_access_required");
    }
  }

  async closeInvalidAccountSockets(): Promise<void> {
    if (this.socketAuth && this.wss)
      await Promise.all(
        [...this.wss.clients].map((socket) => this.checkAccountSocket(socket)),
      );
  }

  close(): Promise<void> {
    this.stopWatchingLobbies?.();
    delete this.stopWatchingLobbies;
    for (const timer of this.lobbyTimers.values()) clearTimeout(timer);
    this.lobbyTimers.clear();
    for (const entry of this.humanAiPresenceTimers.values()) clearTimeout(entry.timer);
    this.humanAiPresenceTimers.clear();
    if (this.sessionCheck) clearInterval(this.sessionCheck);
    if (this.humanAiSocketCheck) clearInterval(this.humanAiSocketCheck);
    return new Promise((resolve) => {
      if (this.updates?.held()) {
        for (const timer of this.countdownTimers.values()) clearTimeout(timer);
        this.countdownTimers.clear();
        for (const socket of this.wss?.clients ?? []) {
          socket.close(1012, "server_update");
          const deadline = setTimeout(() => socket.terminate(), 2000);
          deadline.unref();
          socket.once("close", () => clearTimeout(deadline));
        }
      }
      this.wss?.close(() => resolve());
      if (!this.wss) resolve();
    });
  }

  recordServerStart(url: string): void {
    this.recordConnectionAudit({
      event: "server_start",
      profile: this.deploymentConfig.profile,
      url,
    });
  }

  private async handleMessage(socket: WebSocket, raw: string): Promise<void> {
    if (this.socketAuth && !(await this.checkAccountSocket(socket))) return;
    const message = parseWsMessage(raw);
    if (message instanceof MatchSeedError) {
      sendUserError(socket, message);
      return;
    }
    const actionIdempotencyKey =
      message?.type === "submit_action" &&
      typeof message.payload.idempotencyKey === "string"
        ? message.payload.idempotencyKey
        : undefined;
    if (
      !message ||
      (message.type === "submit_action" &&
        !isMatchActionSubmission(message.payload))
    ) {
      sendUserError(socket, { code: "bad_message" }, actionIdempotencyKey);
      return;
    }

    if (message.type === "account_ready") {
      const owner = this.accountOwners.get(socket);
      if (!owner || this.findContext(socket) || (message.payload.waitingMatchId !== undefined && typeof message.payload.waitingMatchId !== "string")) return;
      const previous=this.readyAccounts.get(owner);
      const readyId = previous?.socket===socket && previous.waitingMatchId===message.payload.waitingMatchId ? previous.readyId : randomUUID();
      this.readyAccounts.set(owner, { socket, readyId, ...(message.payload.waitingMatchId !== undefined ? {waitingMatchId: message.payload.waitingMatchId} : {}) });
      await this.setPreparationPresence(owner,socket,message.payload.waitingMatchId);
      send(socket, {type:"account_ready", payload:{serverTime:new Date().toISOString(),readyId}});
      return;
    }
    if (message.type === "account_resume_probe_ack") {
      const probe = this.readyProbes.get(socket), owner = this.accountOwners.get(socket);
      if (probe && owner && this.readyAccounts.get(owner)?.socket === socket && probe.nonce === message.payload.nonce && probe.matchId === message.payload.matchId) probe.ack();
      return;
    }
    if (message.type === "ping") {
      send(socket, {
        type: "pong",
        payload: {
          clientTime: message.payload.clientTime,
          serverTime: Date.now(),
        },
      });
      return;
    }

    if (message.type === "join_match") {
      const owner = this.accountOwners.get(socket);
      if (owner && this.readyAccounts.get(owner)?.socket === socket) this.readyAccounts.delete(owner);
      if(owner)await this.clearPreparationPresence(owner,socket);
      await this.joinSocket(socket, message.payload);
      return;
    }

    const context = this.findContext(socket);
    if (context && this.beta) {
      const session = this.betaSockets.get(socket);
      try {
        if (!session) throw new BetaAccessError("beta_play_access_required");
        this.beta.assertSeat(session.accountId, context.matchId);
        if (
          !this.beta.admission.hasBinding(session.accountId, context.matchId)
        )
          throw new BetaAccessError("beta_play_access_required");
      } catch (error) {
        if (!(error instanceof BetaAccessError)) throw error;
        sendUserError(
          socket,
          { code: "bad_request", diagnosticCode: error.diagnosticCode },
          actionIdempotencyKey,
        );
        return;
      }
    }
    if (!context) {
      sendUserError(socket, { code: "not_joined" }, actionIdempotencyKey);
      return;
    }

    if (
      message.type === "send_match_chat" ||
      message.type === "sync_match_chat" ||
      message.type === "read_match_chat"
    ) {
      await this.handleChat(socket, context, message);
      return;
    }

    if (message.type === "set_window_hold") {
      const result = await this.service.setWindowHoldMode(context, message.payload.mode,
        () => this.connection(context.matchId, context.side)?.socket === socket);
      if (!result) return;
      if ("error" in result)
        send(socket, { type: "window_hold_rejected", payload: { code: result.error } });
      else send(socket, { type: "window_hold_updated", payload: result });
      return;
    }

    if (message.type === "set_card_order") {
      try {
        const result = await this.service.setCardOrder(
          context,
          message.payload,
          () =>
            this.connection(context.matchId, context.side)?.socket === socket,
        );
        if (!result) return;
        if ("error" in result) {
          send(socket, {
            type: "card_order_rejected",
            payload: { code: result.error },
          });
          return;
        }
        send(socket, {
          type: "card_order_update",
          payload: { ...result, side: context.side },
        });
        if (result.zone !== "hand") {
          send(this.connection(context.matchId, "corp")?.socket, {
            type: "card_order_update",
            payload: { ...result, side: "corp" },
          });
        }
      } catch (error) {
        this.handleMessageFailure(
          socket,
          error,
          undefined,
          "card_order_rejected",
        );
      }
      return;
    }

    if (message.type === "request_state_update") {
      const error = await this.refreshSide(context.matchId, context.side);
      if (error) sendUserError(socket, error);
      return;
    }

    if (message.type === "player_clock_presence") {
      const result = await this.service.setPlayerClockPresence(
        { ...context, visible: message.payload.visible },
        () => this.connection(context.matchId, context.side)?.socket === socket,
      );
      if (!result) return;
      if ("error" in result) sendUserError(socket, result.error);
      else if ("finished" in result) this.sendState(socket, result.finished);
      else
        send(socket, { type: "player_clock_update", payload: result.update });
      return;
    }

    if (message.type === "submit_action") {
      if (
        message.payload.matchId !== context.matchId ||
        message.payload.side !== context.side
      ) {
        sendUserError(socket, { code: "wrong_session" }, actionIdempotencyKey);
        return;
      }
      try {
        await this.handleSubmitAction(socket, context, message.payload);
      } catch (error) {
        if (
          !(
            error instanceof UpdateAdmissionError ||
            error instanceof StorageError
          )
        )
          this.issueReporter?.automatic("action_exception");
        this.handleMessageFailure(socket, error, actionIdempotencyKey);
      }
      return;
    }

    if (message.type === "advance_ai") {
      try {
        await this.handleAdvanceAi(context, message.payload);
      } catch (error) {
        if (
          !(
            error instanceof UpdateAdmissionError ||
            error instanceof StorageError
          )
        ) {
          await this.service.recordAiException(context.matchId, error);
          this.announceAiFailure(context, "ai_exception");
        }
        throw error;
      }
      return;
    }

    if (message.type === "set_ready") {
      const owner=this.accountOwners.get(socket);
      const bindings=await this.betaStatistics?.bindingsForMatch(context.matchId);
      const ids=[...new Set([...(owner?[owner]:[]),...(bindings??[]).map(b=>b.accountId)])].sort();
      const release=this.lockResumeAccounts(ids);
      if(!release){sendUserError(socket,{code:"match_resume_busy"});return;}
      try {
        if(!this.beta&&message.payload.ready)for(const id of ids)if(await localAccountActiveLimitReached(this.service,this.betaStatistics,id,context.matchId)){sendUserError(socket,{code:"match_active"});return;}
        await this.handleLobbyOperation(
        this.service.setLobbyReady({matchId:context.matchId,side:context.side,sessionToken:context.sessionToken,ready:Boolean(message.payload.ready)}),
      ); } finally {release();}
      return;
    }

    if (message.type === "cancel_countdown") {
      await this.handleLobbyOperation(
        this.service.cancelLobbyCountdown({
          matchId: context.matchId,
          side: context.side,
          sessionToken: context.sessionToken,
        }),
      );
      return;
    }

    if (message.type === "send_lobby_chat") {
      await this.handleLobbyOperation(
        this.service.sendLobbyChat({
          matchId: context.matchId,
          side: context.side,
          sessionToken: context.sessionToken,
          text:
            typeof message.payload.text === "string"
              ? message.payload.text
              : "",
        }),
      );
      return;
    }

    if (message.type === "request_undo") {
      await this.handleUndo(
        context,
        "undoRequested",
        this.service.requestUndo({
          matchId: context.matchId,
          side: context.side,
          sessionToken: context.sessionToken,
          targetEventId: message.payload.targetEventId,
          clientKnownMatchVersion: message.payload.clientKnownMatchVersion,
          ...(message.payload.reason ? { reason: message.payload.reason } : {}),
        }),
      );
      return;
    }

    if (message.type === "accept_undo") {
      await this.handleUndo(
        context,
        "undoAccepted",
        this.service.acceptUndo({
          matchId: context.matchId,
          side: context.side,
          sessionToken: context.sessionToken,
          undoRequestId: message.payload.undoRequestId,
        }),
      );
      return;
    }

    if (message.type === "decline_undo") {
      await this.handleUndo(
        context,
        "undoDeclined",
        this.service.declineUndo({
          matchId: context.matchId,
          side: context.side,
          sessionToken: context.sessionToken,
          undoRequestId: message.payload.undoRequestId,
        }),
      );
      return;
    }
    sendUserError(socket, { code: "bad_message" });
  }

  private async handleChat(
    socket: WebSocket,
    context: WsContext,
    request: ApiMatchChatRequest,
  ) {
    const { matchId, side } = context;
    const current = () =>
      this.socketContexts.get(socket) === context &&
      this.connection(matchId, side)?.socket === socket &&
      socket.readyState === WebSocket.OPEN;
    const reject = () => {
      if (current())
        send(socket, {
          type: "match_chat",
          payload: {
            kind: "error",
            operation: request.type,
            matchId,
            side,
          },
        });
    };
    if (
      !current() ||
      !this.chat.admit(socket) ||
      !validChatRequest(request, matchId)
    )
      return reject();
    const other = opposite(side);
    const peer =
      request.type === "send_match_chat"
        ? this.connection(matchId, other)
        : undefined;
    let access;
    try {
      const peerActive = peer && (await this.checkAccountSocket(peer.socket));
      access = await this.service.matchChatAccess(
        context,
        peerActive ? peer.context.sessionToken : undefined,
      );
    } catch (error) {
      if (!(error instanceof StorageError)) throw error;
      return reject();
    }
    if (!access || !current()) return reject();
    if (request.type === "sync_match_chat") {
      send(socket, {
        type: "match_chat",
        payload: {
          kind: "history",
          matchId,
          side,
          ...this.chat.history(matchId, side),
        },
      });
      return;
    }
    if (request.type === "read_match_chat") {
      if (!this.chat.markRead(matchId, side, request.payload.through)) reject();
      return;
    }
    const result = this.chat.append(request.payload, side, access);
    if (!result) return reject();
    const { message, peerMessage } = result;
    send(socket, {
      type: "match_chat",
      payload: { kind: "message", matchId, side, message },
    });
    if (
      peerMessage &&
      peer &&
      access.peerAuthorized &&
      this.connection(matchId, other) === peer &&
      this.socketContexts.get(peer.socket) === peer.context
    ) {
      send(peer.socket, {
        type: "match_chat",
        payload: { kind: "message", matchId, side: other, message: peerMessage },
      });
    }
  }

  private async joinSocket(
    socket: WebSocket,
    payload: Extract<ClientWsMessage, { type: "join_match" }>["payload"],
  ): Promise<void> {
    const clientKey =
      this.socketClients.get(socket)?.clientKey ?? "unknown-client";
    const limited = this.rateLimiter.check(
      "ws_join",
      clientKey,
      payload.matchId,
    );
    if (!limited.allowed) {
      this.recordConnectionAudit({
        event: "ws_join_failed",
        clientKey,
        matchId: payload.matchId,
        side: payload.side,
        errorCode: "rate_limited",
        rateLimitCategory: "ws_join",
      });
      sendUserError(socket, { code: "rate_limited" });
      return;
    }
    const betaSession = this.betaSockets.get(socket);
    if (this.beta) {
      try {
        if (!betaSession)
          throw new BetaAccessError("beta_play_access_required");
        this.beta.assertSeat(betaSession.accountId, payload.matchId);
        await authenticateBetaMatch(
          this.service,
          this.betaStatistics,
          this.beta,
          betaSession.accountId,
          payload.matchId,
        );
      } catch (error) {
        if (!(error instanceof BetaAccessError)) throw error;
        sendUserError(socket, {
          code: "bad_request",
          diagnosticCode: error.diagnosticCode,
        });
        return;
      }
    }
    if (payload.windowHoldMode !== undefined) {
      const result = await this.service.setWindowHoldMode(payload, payload.windowHoldMode);
      if (!result || "error" in result) {
        sendUserError(socket, { code: result?.error ?? "unauthorized" });
        return;
      }
      send(socket, { type: "window_hold_updated", payload: result });
    }
    const connected = await this.service.setConnected(
      payload.matchId,
      payload.side,
      payload.sessionToken,
      true,
      (change) => this.broadcastLifecycle(change),
      socket,
      () => socket.readyState === WebSocket.OPEN,
    );
    if ("error" in connected) {
      if (connected.assignedSide) {
        send(socket, {
          type: "random_side_assigned",
          payload: { matchId: payload.matchId, side: connected.assignedSide },
        });
        return;
      }
      this.recordConnectionAudit({
        event: "ws_join_failed",
        clientKey,
        matchId: payload.matchId,
        side: payload.side,
        errorCode: connected.error.code,
      });
      sendUserError(socket, connected.error);
      return;
    }

    if (socket.readyState !== WebSocket.OPEN) {
      const remaining = this.connection(payload.matchId, payload.side)?.socket;
      await this.service.setConnected(
        payload.matchId, payload.side, payload.sessionToken, false,
        (change) => this.broadcastLifecycle(change), socket, undefined,
        remaining?.readyState === WebSocket.OPEN ? remaining : undefined,
      );
      return;
    }
    const bySide =
      this.connections.get(payload.matchId) ?? new Map<Side, Connection>();
    const previous = bySide.get(payload.side);
    if (previous && previous.socket !== socket) {
      sendUserError(previous.socket, { code: "reconnected_elsewhere" });
      const previousMeta = this.socketClients.get(previous.socket);
      if (previousMeta)
        this.socketClients.set(previous.socket, {
          ...previousMeta,
          replacedByReconnect: true,
        });
      this.recordConnectionAudit({
        event: "ws_replaced_by_reconnect",
        clientKey: previousMeta?.clientKey,
        matchId: payload.matchId,
        side: payload.side,
        code: 4000,
        reason: "reconnected",
      });
      previous.socket.close(4000, "reconnected");
    }
    bySide.set(payload.side, { socket, context: payload });
    this.connections.set(payload.matchId, bySide);
    this.socketContexts.set(socket, payload);
    this.viewDeltaBases.delete(socket);
    this.chronicleCursors.delete(socket);
    if (payload.stateDeltaVersion === 1) this.viewDeltaSockets.add(socket);
    else this.viewDeltaSockets.delete(socket);
    if (this.beta && betaSession) {
      this.beta.admission.connect(
        betaSession.accountId,
        betaSession.connectionId,
      );
      this.beta.flush();
    }
    this.recordConnectionAudit({
      event: "ws_join_ok",
      clientKey,
      matchId: payload.matchId,
      side: payload.side,
    });
    this.sendState(socket, connected);
    send(socket, {
      type: "match_joined",
      payload: { matchId: payload.matchId, side: payload.side },
    });
    if (!isLobbyPayload(connected) && connected.matchChatAvailable)
      this.chat.connected(payload.matchId, payload.side);
    this.scheduleCountdownFromPayload(connected);
    await this.sendOpponentBootstrap(
      payload.matchId,
      opposite(payload.side),
      { side: payload.side, connected: true },
    );
  }

  private async handleSubmitAction(
    socket: WebSocket,
    context: WsContext,
    payload: Extract<ClientWsMessage, { type: "submit_action" }>["payload"],
  ): Promise<void> {
    const result = await this.service.submitActionOffer({
      matchId: context.matchId,
      side: context.side,
      sessionToken: context.sessionToken,
      actionId: payload.actionId,
      clientKnownStateVersion: payload.clientKnownStateVersion,
      clientKnownMatchVersion: payload.clientKnownMatchVersion,
      idempotencyKey: payload.idempotencyKey,
      ...(payload.selectedTargets
        ? { selectedTargets: payload.selectedTargets }
        : {}),
      ...(payload.selectedChoices
        ? { selectedChoices: payload.selectedChoices }
        : {}),
    });

    if (!result.ok) {
      if (result.receipt)
        send(socket, {
          type: "action_receipt",
          payload: clientActionReceipt(result.receipt),
        });
      sendUserError(socket, result.error, payload.idempotencyKey);
      if (result.payload) this.sendState(socket, result.payload);
      return;
    }

    const betaSession = this.betaSockets.get(socket);
    if (this.beta && betaSession) {
      this.beta.admission.activity(betaSession.accountId, "game");
      this.beta.flush();
    }
    send(socket, {
      type: "action_receipt",
      payload: clientActionReceipt(result.receipt),
    });
    this.broadcastPayload(result.actorPayload, "action");
    this.broadcastPayload(result.opponentPayload, "action");
  }

  private async handleAdvanceAi(
    context: WsContext,
    payload: Extract<ClientWsMessage, { type: "advance_ai" }>["payload"],
  ): Promise<void> {
    const result = await this.service.advanceAi({
      matchId: context.matchId,
      side: context.side,
      sessionToken: context.sessionToken,
      ...(typeof payload.knownStateVersion === "number"
        ? { knownStateVersion: payload.knownStateVersion }
        : {}),
      ...(typeof payload.knownMatchVersion === "number"
        ? { knownMatchVersion: payload.knownMatchVersion }
        : {}),
      ...(payload.mode === "until_human" ||
      payload.mode === "single_step" ||
      payload.mode === "batch"
        ? { mode: payload.mode }
        : {}),
    });

    const actor = this.connection(context.matchId, context.side);
    if (!result.ok) {
      sendUserError(actor?.socket, result.error);
      if (result.payload) this.sendState(actor?.socket, result.payload);
      if (isAiFailureCode(result.error.code))
        this.announceAiFailure(
          context,
          result.error.code,
          this.service.privateDiagnosticFailureContext(
            context.matchId,
            result.error.diagnosticCode,
          ),
        );
      return;
    }

    this.broadcastPayload(result.requesterPayload, "action");
    this.broadcastPayload(result.opponentPayload, "action");
  }

  /** The ticket follows later; the player may already retry or end the game. */
  private announceAiFailure(
    context: WsContext,
    code: string,
    issue?: IssueContext,
  ): void {
    const failure = this.service.aiFailure(context.matchId);
    const delivery = this.issueReporter?.automatic(code, {
      ...issue,
      matchId: context.matchId,
      ...(failure ? { failureSite: failure.site } : {}),
    });
    if (!failure) return;
    const notify = (report: ApiAiFailureReport) =>
      send(this.connection(context.matchId, context.side)?.socket, {
        type: "ai_failure",
        payload: {
          matchId: context.matchId,
          side: context.side,
          stateVersion: failure.stateVersion,
          report,
        },
      });
    if (!delivery) return notify({ status: "unavailable" });
    notify({ status: "sending" });
    void delivery.then((result) => notify(aiFailureReport(result)));
  }

  private async handleUndo(
    context: WsContext,
    event: "undoRequested" | "undoAccepted" | "undoDeclined",
    operation: Promise<UndoResult>,
  ): Promise<void> {
    const result = await operation;
    const actor = this.connection(context.matchId, context.side);
    if (!result.ok) {
      sendUserError(actor?.socket, result.error);
      if (result.payload) this.sendState(actor?.socket, result.payload);
      if (result.payload?.matchChatAvailable)
        this.chat.system(context.matchId, { event: "undoUnavailable" }, context.side);
      return;
    }
    this.broadcastPayload(result.requesterPayload);
    this.broadcastPayload(result.opponentPayload);
    if (result.requesterPayload.matchChatAvailable) {
      const peer = result.requesterPayload.side === context.side
        ? result.opponentPayload : result.requesterPayload;
      const displayName = peer.opponentStatus.displayName;
      if (!displayName) throw new Error("MATCH_CHAT_ACTOR_MISSING");
      this.chat.system(context.matchId, { event, displayName });
    }
  }

  private async handleLobbyOperation(
    operation: Promise<
      Awaited<ReturnType<MultiplayerService["setLobbyReady"]>>
    >,
  ): Promise<void> {
    const result = await operation;
    if (!result.ok) {
      if (result.payload) this.broadcastPayload(result.payload);
      return;
    }
    this.broadcastPayload(result.actorPayload);
    if (result.opponentPayload) this.broadcastPayload(result.opponentPayload);
    this.scheduleCountdownFromPayload(result.actorPayload);
  }

  broadcastLifecycle(result: LifecycleActionResult): void {
    if (!result.ok) {
      if (result.payload) this.broadcastPayload(result.payload);
      return;
    }
    this.broadcastPayload(result.actorPayload);
    if (result.opponentPayload) this.broadcastPayload(result.opponentPayload);
  }

  // A replaced session must stop receiving broadcasts immediately, even
  // if the new owner has not connected a socket yet.
  detachSession(matchId: string, side: Side): void {
    const seats = this.connections.get(matchId);
    if (!seats) return;
    const previous = seats.get(side);
    if (!previous) return;
    seats.delete(side);
    if (!seats.size) this.connections.delete(matchId);
    previous.socket.close(4000, "reconnected");
  }

  async refreshSide(
    matchId: string,
    side: Side,
  ): Promise<SafeErrorPayload | undefined> {
    const connection = this.connection(matchId, side);
    if (!connection) return;
    let payload: Awaited<ReturnType<MultiplayerService["bootstrap"]>>;
    try {
      payload = await this.service.bootstrap(
        matchId,
        side,
        connection.context.sessionToken,
        { allowLobby: true },
      );
    } catch (error) {
      if (
        !(error instanceof UpdateAdmissionError) ||
        error.code !== "update_preparing"
      )
        throw error;
      sendUserError(connection.socket, { code: "server_update_preparing" });
      return;
    }
    if ("error" in payload) {
      if (this.connection(matchId,side)===connection && await this.checkAccountSocket(connection.socket)) {
        const notice=await this.service.expiredMatchNotice(matchId,side,connection.context.sessionToken);
        if(notice && this.connection(matchId,side)===connection){this.sendState(connection.socket,notice);return;}
      }
      return payload.error;
    }
    this.sendState(connection.socket, payload);
    this.scheduleCountdownFromPayload(payload);
    return undefined;
  }

  private async handleClose(
    socket: WebSocket,
    code?: number,
    reason?: string,
  ): Promise<void> {
    const owner = this.accountOwners.get(socket);
    if (owner && this.readyAccounts.get(owner)?.socket === socket) this.readyAccounts.delete(owner);
    if(owner)await this.clearPreparationPresence(owner,socket);
    const context = this.findContext(socket) ?? this.socketContexts.get(socket);
    const betaSession = this.betaSockets.get(socket);
    if (this.beta && betaSession) {
      const deadline = context
        ? (await this.service.betaMatchMetadata(context.matchId))?.holdUntil
        : undefined;
      this.beta.admission.disconnect(
        betaSession.accountId,
        betaSession.connectionId,
        deadline,
      );
      this.beta.flush();
    }
    const meta = this.socketClients.get(socket);
    const durationMs = meta
      ? Math.max(0, Date.now() - meta.openedAt)
      : undefined;
    if (!context) {
      this.recordConnectionAudit({
        event: "ws_close",
        clientKey: meta?.clientKey,
        code,
        reason: safeCloseReason(reason),
        durationMs,
      });
      return;
    }
    const bySide = this.connections.get(context.matchId);
    if (bySide?.get(context.side)?.socket !== socket) {
      this.recordConnectionAudit({
        event: "ws_close",
        clientKey: meta?.clientKey,
        matchId: context.matchId,
        side: context.side,
        code,
        reason: safeCloseReason(reason),
        durationMs,
        ignoredAsReplaced: true,
      });
      return;
    }
    bySide.delete(context.side);
    this.recordConnectionAudit({
      event: "ws_close",
      clientKey: meta?.clientKey,
      matchId: context.matchId,
      side: context.side,
      code,
      reason: safeCloseReason(reason),
      durationMs,
      ...(meta?.replacedByReconnect ? { ignoredAsReplaced: true } : {}),
    });
    if (this.updates?.held()) return;
    const disconnected = await this.service.setConnected(
      context.matchId,
      context.side,
      context.sessionToken,
      false,
      (change) => this.broadcastLifecycle(change),
      socket,
    );
    if ("error" in disconnected || this.connection(context.matchId, context.side))
      return;
    if (!isLobbyPayload(disconnected) && disconnected.matchChatAvailable) {
      const access = await this.service.matchChatAccess(context);
      if (this.connection(context.matchId, context.side)) return;
      if (access)
        this.chat.disconnected(
          context.matchId,
          context.side,
          access.displayName,
          code === MATCH_LEAVE_CLOSE_CODE,
        );
    }
    await this.sendOpponentBootstrap(context.matchId, opposite(context.side), {
      side: context.side,
      connected: false,
    });
  }

  private handleSocketError(socket: WebSocket, error: Error): void {
    const context = this.findContext(socket) ?? this.socketContexts.get(socket);
    const meta = this.socketClients.get(socket);
    this.recordConnectionAudit({
      event: "ws_error",
      clientKey: meta?.clientKey,
      matchId: context?.matchId,
      side: context?.side,
      errorCode: error.name || "websocket_error",
    });
  }

  private handleMessageFailure(
    socket: WebSocket,
    error: unknown,
    actionIdempotencyKey?: string,
    type: "error" | "card_order_rejected" = "error",
  ): void {
    const context = this.findContext(socket) ?? this.socketContexts.get(socket);
    const meta = this.socketClients.get(socket);
    this.recordConnectionAudit({
      event: "ws_error",
      clientKey: meta?.clientKey,
      matchId: context?.matchId,
      side: context?.side,
      errorCode:
        error instanceof Error && error.name
          ? error.name
          : "message_handler_failure",
    });
    const code =
      error instanceof UpdateAdmissionError && error.code === "update_preparing"
        ? "server_update_preparing"
        : "server_operation_failed";
    if (type === "card_order_rejected")
      send(socket, { type, payload: { code } });
    else sendUserError(socket, { code }, actionIdempotencyKey);
  }

  private recordConnectionAudit(
    event: Parameters<ConnectionAuditLogger["record"]>[0],
  ): void {
    this.connectionAudit.record(event);
  }

  private broadcastPayload(
    payload: ServicePayload,
    update: "full" | "action" = "full",
  ): void {
    const connection = this.connection(payload.matchId, payload.side);
    this.sendState(connection?.socket, payload, update);
  }

  private sendState(
    socket: WebSocket | undefined,
    payload: ServicePayload,
    update: "full" | "action" = "full",
  ): void {
    if (payload.matchStatus !== "active") this.chat.finish(payload.matchId);
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    if (this.beta) {
      const session = this.betaSockets.get(socket);
      const status = session
        ? this.beta.admission.status(session.accountId)
        : undefined;
      if (
        !status ||
        status.state !== "seated" ||
        status.maintenance === "closed" ||
        (status.matchId && !this.beta.admission.hasBinding(session!.accountId, payload.matchId))
      )
        return;
    }
    if (isLobbyPayload(payload)) {
      this.chronicleCursors.delete(socket);
      this.viewDeltaBases.delete(socket);
      send(socket, { type: "lobby_update", payload: this.liveLobbyPayload(payload) });
      return;
    }
    const sidePayload = {
      ...payload,
      ...(payload.matchChatAvailable && {
        opponentStatus: {
          ...payload.opponentStatus,
          connected:
            this.connection(payload.matchId, payload.opponentStatus.side)?.socket
              .readyState === WebSocket.OPEN,
        },
      }),
      playerView: buildMatchPlayerOffer(payload.playerView),
    };
    const previous = this.chronicleCursors.get(socket);
    const delta =
      update === "action" && previous
        ? buildMatchChronicleDelta(previous, sidePayload)
        : undefined;
    const optedIn = this.viewDeltaSockets.has(socket);
    const base = optedIn ? this.viewDeltaBases.get(socket) : undefined;
    const binding = this.socketContexts.get(socket);
    const candidate = delta && base && binding?.matchId === sidePayload.matchId &&
      binding.side === sidePayload.side ? buildMatchViewDeltaV1(base, delta) : undefined;
    if (delta && candidate) {
      const current = JSON.stringify(delta);
      const replacement = JSON.stringify(candidate);
      sendViewJson(
        socket,
        Buffer.byteLength(replacement) < Buffer.byteLength(current)
          ? replacement
          : current,
      );
    } else {
      sendViewJson(
        socket,
        JSON.stringify(delta ?? { type: "state_update", payload: sidePayload }),
      );
    }
    if (optedIn) this.viewDeltaBases.set(socket, structuredClone(sidePayload));
    const cursor = matchChronicleCursor(sidePayload);
    if (cursor) this.chronicleCursors.set(socket, cursor);
    else this.chronicleCursors.delete(socket);
  }

  // A SQLite snapshot has no live socket presence. Project both seats from
  // the registered connections on every update, including chat and readiness.
  private liveLobbyPayload(payload: LobbyPayload): LobbyPayload {
    const { matchId, startLobby, opponentStatus } = payload;
    const peerOnline =
      payload.matchStatus !== "pending" &&
      this.connection(matchId, opponentStatus.side)?.socket.readyState === WebSocket.OPEN;
    const live = {
      ...payload,
      opponentStatus: { ...opponentStatus, connected: peerOnline },
    };
    if (!startLobby) return live;
    const { participants, sideAssignment } = startLobby;
    const ownSlot = payload.side === "runner"
      ? sideAssignment.runnerPlayer
      : sideAssignment.corpPlayer;
    const seat = (slot: keyof typeof participants) => {
      const connected = slot === ownSlot || peerOnline;
      return {
        ...participants[slot],
        connected,
        connectionQuality: connected ? "online" as const : "offline" as const,
      };
    };
    return {
      ...live,
      startLobby: {
        ...startLobby,
        participants: { player_a: seat("player_a"), player_b: seat("player_b") },
      },
    };
  }

  private async sendOpponentBootstrap(
    matchId: string,
    side: Side,
    fallbackStatus: SidePayload["opponentStatus"],
  ): Promise<void> {
    const opponent = this.connection(matchId, side);
    if (!opponent) return;
    const payload = await this.service.bootstrap(
      matchId,
      side,
      opponent.context.sessionToken,
      { allowLobby: true },
    );
    if ("error" in payload) {
      send(opponent.socket, {
        type: "opponent_status",
        payload: fallbackStatus,
      });
      return;
    }
    this.sendState(opponent.socket, payload);
    this.scheduleCountdownFromPayload(payload);
  }

  private scheduleCountdownFromPayload(payload: ServicePayload): void {
    if (
      !isLobbyPayload(payload) ||
      payload.matchStatus !== "countdown" ||
      !payload.startLobby?.countdownEndsAt
    ) {
      const existing = this.countdownTimers.get(payload.matchId);
      if (existing) clearTimeout(existing);
      this.countdownTimers.delete(payload.matchId);
      return;
    }
    const existing = this.countdownTimers.get(payload.matchId);
    if (existing) clearTimeout(existing);
    const delay = Math.max(
      0,
      new Date(payload.startLobby.countdownEndsAt).getTime() - Date.now(),
    );
    const timer = setTimeout(
      () => void this.activateCountdown(payload.matchId),
      delay,
    );
    this.countdownTimers.set(payload.matchId, timer);
  }

  private async activateCountdown(matchId: string): Promise<void> {
    this.countdownTimers.delete(matchId);
    const result = await this.service.activateLobbyCountdown(matchId);
    if (!result.ok) {
      if (result.payload) {
        this.broadcastPayload(result.payload);
        // A timer deferred by update admission can wake before the shifted deadline.
        if (result.error.code === "countdown_not_due") {
          this.scheduleCountdownFromPayload(result.payload);
          await this.refreshSide(matchId, opposite(result.payload.side));
        }
      }
      return;
    }
    if (result.sidesSwapped) {
      // Detach both provisional seats before any private state can be broadcast.
      // Each client authenticates again with its own token on its assigned side.
      const lobby = this.connections.get(matchId);
      this.connections.delete(matchId);
      for (const [seat, connection] of lobby ?? []) {
        send(connection.socket, {
          type: "random_side_assigned",
          payload: { matchId, side: opposite(seat) },
        });
      }
      return;
    }
    this.broadcastPayload(result.actorPayload);
    if (result.opponentPayload) this.broadcastPayload(result.opponentPayload);
  }

  private connection(matchId: string, side: Side): Connection | undefined {
    return this.connections.get(matchId)?.get(side);
  }

  private findContext(socket: WebSocket): WsContext | undefined {
    for (const bySide of this.connections.values()) {
      for (const connection of bySide.values()) {
        if (connection.socket === socket) return connection.context;
      }
    }
    return undefined;
  }
}

export function createNetgridHttpServer(
  service?: MultiplayerService,
  options: NetgridServerOptions = {},
): NetgridServerHandle {
  const deploymentConfig = options.deploymentConfig ?? loadDeploymentConfig();
  const activeService = service ?? defaultService(deploymentConfig);
  const rateLimiter =
    options.rateLimiter ?? createRateLimiter(deploymentConfig.rateLimitProfile);
  const connectionAudit =
    options.connectionAudit ?? createConnectionAuditLoggerFromEnv();
  const maintenanceAuth =
    options.maintenanceAuth ??
    new MaintenanceAuthService(
      new JsonFileMaintenanceCredentialStore(maintenanceAuthPathFromEnv()),
    );
  const accountAuth = options.accountAuth;
  const betaStore =
    options.betaStore ??
    new BetaAdministrationStore<BetaAdmissionSnapshot>(":memory:");
  const beta =
    deploymentConfig.profile === "private_internet"
      ? new BetaTransport(betaStore, options.betaNow)
      : undefined;
  if (beta) activeService.configureMatchInterruptionPolicy(() => beta.admission.settings());
  const build = SERVER_BUILD_INFO.buildNumber;
  const previousBuild = build ? betaStore.rememberBuild(build) : undefined;
  const overview = new ServerOverview({
    ...(previousBuild ? { build: previousBuild } : {}),
    ...(options.betaNow ? { now: options.betaNow } : {}),
  });
  overview.setAnnouncement(betaStore.readAnnouncement());
  if (build) overview.setBuild(build);
  const releaseChannel = new ServerReleaseChannel(
    SERVER_RELEASE_BUILD,
    betaStore,
    beta ? options.releaseChannelLookup : undefined,
  );
  releaseChannel.start();
  const presenceTimer = setInterval(() => {
    try {
      overview.sweep();
      if (!beta) return;
      beta.pulse();
      syncOverviewSeats(overview, beta);
      realtime.closeExpiredBetaSockets();
    } catch (error) {
      console.error(
        "beta_state_persistence_failed",
        error instanceof Error ? error.name : "unknown",
      );
    }
  }, 1000);
  presenceTimer.unref();
  if (options.accountMailer) {
    if (!accountAuth || deploymentConfig.profile !== "private_internet")
      throw Error("invalid_account_email_config");
    accountAuth.enableEmail(
      options.accountMailer.send,
      options.accountMailer.mode,
    );
    if (beta && accountAuth.email)
      accountAuth.email.registrationWithoutEmailOpen = () =>
        beta.admission.settings().registrationWithoutEmailOpen;
  }
  const accountDecks = options.accountDecks;
  const sealedSessions = options.sealedSessions;
  const accountMatchStartPreferences = options.accountMatchStartPreferences;
  const accountUiPreferences = options.accountUiPreferences;
  const accountStatistics = options.accountStatistics;
  const encounterIntegration=sealedSessions?configureEncounterStorage(activeService,sealedSessions,accountStatistics):undefined;
  if (sealedSessions) activeService.configureSealedSeries({
    openNextRound: (...args) => sealedSessions.openNextRound(...args),
    prepareNextRound: (...args) => sealedSessions.prepareNextRound(...args),
    recoverNextRound: (...args) => sealedSessions.recoverNextRound(...args),
    confirmNextRoundCreated: (...args) => sealedSessions.confirmNextRoundCreated(...args),
    confirmRetryCreated: (...args) => sealedSessions.confirmRetryCreated(...args),
    confirmRoundPostponed: (...args) => sealedSessions.confirmRoundPostponed(...args),
    bindNext: async (previous, next) => {
      if (!accountStatistics || !next.privateSealedSolo || previous.privateSealedSolo?.sessionId !== next.privateSealedSolo.sessionId)
        throw new SealedSessionError("sealed_registration_invalid");
      await accountStatistics.inheritMatchParticipants({
        sourceMatchId: previous.match.matchId, targetMatchId: next.match.matchId,
        bindingSource: "inherited_series_next",
      });
      sealedSessions.encounters.bindNextMatch(
        next.privateSealedSolo.sessionId, previous.match.matchId, next.match.matchId,
        Date.parse(activeService.serverTime()),
        {resumeSaved:true,committedAtMs:Date.parse(next.match.createdAt)},
      );
      encounterIntegration?.forgetSave(previous.match.matchId);
    },
  });
  if (accountStatistics && !encounterIntegration) activeService.configureMatchStorageQuota(async match => {
    const host = (await accountStatistics.bindingsForMatch(match.matchId)).find(binding => binding.participantSlot === "player_a");
    if (!host) return true;
    const hostBindings = await accountStatistics.bindingsForAccount(host.accountId);
    const hostIds = new Set(hostBindings.filter(b => b.participantSlot === "player_a").map(b=>b.matchId));
    const list = await activeService.listAccountActiveMatches(hostBindings);
    const used = list.filter(entry => entry.matchId !== match.matchId && hostIds.has(entry.matchId) && entry.matchInterruption?.storage === "saved" && (entry.matchMode === "human_vs_human") === (match.mode === "human_vs_human")).length;
    const policy = activeService.interruptionPolicy();
    return used < (match.mode === "human_vs_human" ? policy.maxStoredHumanMatchesPerHost : policy.maxStoredAiMatchesPerAccount);
  });
  const publicMatchList = new MatchListCache<Awaited<ReturnType<MultiplayerService["listPublicMatches"]>>[number]>();
  const publicHosts = new Map<string, string>();
  const loadPublicMatches = async () => {
    const matches = realtime.matchRecoveryStatus(await activeService.listPublicMatches());
    return matches.map((row) => {
      const accountId = publicHosts.get(row.matchId);
      if (row.status !== "open" || !accountId || !overview.hasPresence(accountId))
        return row;
      const { hostPortraitId: _storedPortrait, ...base } = row;
      const portraitId = overview.portraitForPresence(accountId);
      return portraitId ? { ...base, hostPortraitId: portraitId } : base;
    });
  };
  const ownMatchLists = new Map<string, MatchListCache<ApiAccountActiveMatches["matches"][number]>>();
  const matchRevisions = new Map<string, number>();
  let nextMatchRevision = 0;
  let matchRevisionEpoch = 0;
  const invalidateRemovedMatchLists = (ids: readonly string[]) => {
    if (!ids.length) return;
    if (ids.some((id) => !publicMatchList.initialized ||
      publicMatchList.contains((row) => row.matchId === id))) publicMatchList.invalidate();
    matchRevisionEpoch++;
    for (const id of ids) {
      matchRevisions.delete(id);
      publicHosts.delete(id);
    }
    for (const cache of ownMatchLists.values()) cache.invalidate();
  };
  const matchLists = {
    publicMatchList, ownMatchLists, matchRevisions, matchRevisionEpoch: () => matchRevisionEpoch,
    spectators: new SpectatorResponseCache<SpectatorResult>(),
    invalidateRemovedMatchLists,
    listPublic: loadPublicMatches,
    publicHostChanged: (accountId: string) => {
      if ([...publicHosts.values()].includes(accountId)) publicMatchList.invalidate();
    },
  };
  const guestMatchIdentities = new Map<string, string>();
  const publishOverviewMatch = async (record: StoredMatch) => {
    const { match } = record;
    if (beta && match.matchInterruption?.hiddenPublished && !match.matchResumePending) {
      const host = (await accountStatistics?.bindingsForMatch(match.matchId))?.find(b=>b.participantSlot === "player_a")?.accountId;
      for (const row of beta.admission.list()) if (beta.admission.hasBinding(row.accountId, match.matchId) && (match.matchInterruption.storage === "saved" || row.accountId !== host)) beta.admission.endMatch(row.accountId, match.matchId);
      beta.flush();
    }
    if (beta && match.status === "active" && match.mode === "human_vs_human" && !match.matchInterruption) {
      beta.admission.activateLobby(match.matchId);
      beta.flush();
    }
    if (beta && !betaLiveMatch(match.status)) {
      for (const row of beta.admission.list())
        if (beta.admission.hasBinding(row.accountId, match.matchId))
          beta.admission.endMatch(
            row.accountId,
            match.matchId,
            match.mode === "ai_vs_ai",
          );
      beta.flush();
    }
    const published = activeService.betaOverviewMatch(record);
    if (!published) {
      publicHosts.delete(match.matchId);
      if (match.isPublic) overview.hidePublicMatch(match.matchId);
      else
        overview.recordPublicMatch({
          matchId: match.matchId,
          public: false,
          status: "cancelled",
          participants: [],
        });
      return;
    }
    const accounts = await accountStatistics?.bindingsForMatch(match.matchId);
    const hostAccount = published.status === "pending"
      ? accounts?.find(({ participantSlot }) => participantSlot === "player_a")?.accountId
      : undefined;
    if (hostAccount) {
      if (publicHosts.get(match.matchId) !== hostAccount) {
        publicHosts.set(match.matchId, hostAccount);
        publicMatchList.invalidate();
      }
    } else {
      publicHosts.delete(match.matchId);
    }
    for (const participant of published.participants) {
      if (accounts?.some(({ participantSlot }) => participantSlot === participant.slot)) continue;
      const guest = guestMatchIdentities.get(participant.sessionId);
      if (guest) overview.updateGuestName(guest, participant.displayName);
    }
    overview.recordPublicMatch({
      matchId: match.matchId,
      public: true,
      status: published.status,
      aiSides: published.aiSides,
      ...(published.winnerAi ? { winnerAi: published.winnerAi } : {}),
      participants: published.participants.map((participant) => ({
        identity:
          accounts?.find(
            ({ participantSlot }) => participantSlot === participant.slot,
          )?.accountId ??
          guestMatchIdentities.get(participant.sessionId) ??
          participant.sessionId,
        displayName: participant.displayName,
      })),
      ...(published.winner ? { winner: published.winner } : {}),
    });
    if (published.status === "finished" || published.status === "cancelled")
      for (const { sessionId } of published.participants)
        guestMatchIdentities.delete(sessionId);
  };
  const publishJoinedOverview = async (
    matchId: string,
    side: Side,
    guest: string | undefined,
  ) => {
    try {
      const record = await activeService.overviewMatchRecord(matchId);
      if (!record || !record.match.isPublic)
        return;
      if (guest) {
        const session = record.sessions.find(
          (candidate) => candidate.side === side,
        );
        if (session) {
          if (guestMatchIdentities.size >= 4096)
            guestMatchIdentities.delete(
              guestMatchIdentities.keys().next().value!,
            );
          guestMatchIdentities.set(session.sessionId, guest);
        }
      }
      await publishOverviewMatch(record);
    } catch (error) {
      console.error(
        "server_overview_refresh_failed",
        error instanceof Error ? error.name : "unknown",
      );
    }
  };
  const removeBetaObserver = activeService.addPersistenceObserver(
    async (record) => {
      try {
        const { match } = record;
        if (match.isPublic || !publicMatchList.initialized ||
            publicMatchList.contains((row) => row.matchId === match.matchId))
          publicMatchList.invalidate();
        if (matchRevisions.size >= 4096 && !matchRevisions.has(match.matchId)) {
          matchRevisions.clear();
          matchRevisionEpoch++;
        }
        matchRevisions.set(match.matchId, ++nextMatchRevision);
        await publishOverviewMatch(record);
      } catch (error) {
        console.error(
          "server_overview_update_failed",
          error instanceof Error ? error.name : "unknown",
        );
      }
    },
  );
  const cardImageMaintenance =
    options.cardImageMaintenance ?? new CardImageMaintenanceService();
  const observeAccountStatistics = accountStatistics
    ? async (record: StoredMatch) => {
        await accountStatistics.recordTerminalMatch(record);
        await accountStatistics.reconcileSeriesNextParticipantBindings(record);
      }
    : undefined;
  const removeAccountStatisticsObserver = observeAccountStatistics
    ? activeService.addPersistenceObserver(observeAccountStatistics)
    : undefined;
  const accountStatisticsReady = accountStatistics
    ? (async () => {
        const statistics = accountStatistics;
        const input = await statistics.startupReconciliationInput();
        const report = await activeService.reconcilePersistedMatches(
          observeAccountStatistics!,
          {
            metadataMatchIds: [
              ...new Set([
                ...input.missingGameResultMatchIds,
                ...input.boundMatchIds,
              ]),
            ],
            terminalResultMatchIds: input.missingGameResultMatchIds,
          },
        );
        let repairedSeriesBindings = 0;
        for (const candidate of report.metadata) {
          if (!candidate.seriesNextMatchId) continue;
          if (
            !(await statistics.hasMissingNextMatchParticipantBindings(
              candidate.matchId,
              candidate.seriesNextMatchId,
            ))
          )
            continue;
          await statistics.reconcileSeriesNextParticipantBindingsFor(
            candidate.matchId,
            candidate.seriesNextMatchId,
          );
          repairedSeriesBindings += 1;
        }
        console.info(
          JSON.stringify({
            event: "account_statistics_startup_reconciliation",
            candidateQueryDurationMs:
              Math.round(report.queryDurationMs * 100) / 100,
            candidateCount: report.candidateCount,
            repairedEntries: report.repairedMatchCount + repairedSeriesBindings,
            repairedSeriesBindings,
          }),
        );
      })()
    : Promise.resolve();
  const privateDiagnostics = options.privateDiagnostics ??
    (options.enableConfiguredPrivateDiagnostics
      ? configuredPrivateDiagnostics(activeService, accountStatistics)
      : undefined);
  const gate =
    deploymentConfig.profile === "private_internet" &&
    process.env.NETGRID_WEB_UPDATES === "enabled"
      ? webUpdateGate(activeService)
      : undefined;
  const updates =
    deploymentConfig.profile === "private_internet"
      ? (options.webUpdates ?? gate)
      : undefined;
  const updatePreparation =
    updates && (options.webUpdateCatalog || gate)
      ? new WebUpdatePreparation(
          options.webUpdateCatalog ??
            productionUpdateCatalog(
              updateDirectory + "/incoming",
              SERVER_BUILD_INFO.buildNumber,
            ),
          updates,
        )
      : undefined;
  if (gate) updatePreparation?.start();
  const realtime = new NetgridRealtimeServer(
    activeService,
    deploymentConfig,
    rateLimiter,
    connectionAudit,
    accountAuth,
    options.issueReporter,
    updates,
    beta,
    accountStatistics,
    options.websocketViewCompression,
  );
  const encounterReady=encounterIntegration?.sweep()??Promise.resolve();
  const server = createServer((request, response) => {
    if (!httpDrain.accept(request, response)) return;
    void slowRequests.measure(
      () => httpRouteLabel(request.method, request.url),
      async () => {
        await encounterReady;
        return routeHttp(
          activeService,
          realtime,
          deploymentConfig,
          rateLimiter,
          maintenanceAuth,
          accountAuth,
          deploymentConfig.profile === "private_internet"
            ? options.invitationMailer
            : undefined,
          options.issueReporter,
          accountDecks,
          sealedSessions,
          encounterIntegration?.finalizeDue,
          accountMatchStartPreferences,
          accountUiPreferences,
          accountStatistics,
          cardImageMaintenance,
          updates,
          updatePreparation,
          privateDiagnostics,
          beta,
          betaStore,
          options.betaMetrics ?? readBetaVpsMetrics,
          releaseChannel,
          overview,
          matchLists,
          publishJoinedOverview,
          request,
          response,
        );
      },
    );
  });
  const httpDrain = new HttpConnectionDrain(server);
  realtime.attach(server);
  const cleanupTimer = startMaintenanceCleanupTimer(
    activeService,
    server,
    invalidateRemovedMatchLists,
    updates,
    encounterIntegration?.sweep,
  );
  return {
    server,
    service: activeService,
    realtime,
    deploymentConfig,
    accountStatisticsReady:Promise.all([accountStatisticsReady,encounterReady]).then(()=>{}),
    close: () =>
      new Promise<void>((resolve, reject) => {
        gate?.close();
        updatePreparation?.close();
        releaseChannel.close();
        privateDiagnostics?.close();
        httpDrain.begin();
        connectionAudit.record({
          event: "server_stop",
          profile: deploymentConfig.profile,
        });
        realtime
          .close()
          .then(() =>
            server.close((error) => {
              if (cleanupTimer) clearInterval(cleanupTimer);
              clearInterval(presenceTimer);
              let betaError: unknown;
              try {
                beta?.flush();
              } catch (error) {
                betaError = error;
              } finally {
                betaStore.close();
              }
              removeAccountStatisticsObserver?.();
              removeBetaObserver();
              accountDecks?.close();
              sealedSessions?.close();
              accountMatchStartPreferences?.close();
              accountUiPreferences?.close();
              accountStatistics?.close();
              accountAuth?.close();
              options.issueReporter?.close();
              activeService.closeStorage();
              return error || betaError
                ? reject(error ?? betaError)
                : resolve();
            }),
          )
          .catch(reject);
      }),
  };
}

export async function startNetgridServer(
  options: {
    port?: number;
    host?: string;
    service?: MultiplayerService;
    accountAuth?: AccountAuthService;
    accountDecks?: AccountDeckService;
  sealedSessions?: SealedSessionService;
    accountMatchStartPreferences?: AccountMatchStartPreferenceService;
    accountUiPreferences?: AccountUiPreferenceService;
    accountStatistics?: AccountMatchStatisticsService;
  } = {},
): Promise<NetgridServerHandle & { url: string; bindUrl: string }> {
  const deploymentConfig = loadDeploymentConfig();
  const invitationMailer = configuredInvitationMailer(deploymentConfig);
  const accountMailer = configuredAccountMailer(
    deploymentConfig.profile,
    invitationMailer,
  );
  const service = options.service ?? defaultService(deploymentConfig);
  try {
    await service.warmUpAiWorker();
  } catch (error) {
    service.closeStorage();
    throw error;
  }
  const accountDecks = options.accountDecks ?? createConfiguredAccountDecks();
  const issueReporter = configuredIssueReporter(deploymentConfig.profile);
  const handle = createNetgridHttpServer(service, {
    deploymentConfig,
    invitationMailer,
    accountMailer,
    issueReporter,
    enableConfiguredPrivateDiagnostics:true,
    websocketViewCompression:
      deploymentConfig.profile === "private_internet" &&
      process.env.NETGRID_WS_VIEW_COMPRESSION === "1",
    accountAuth: options.accountAuth ?? createConfiguredAccountAuth(),
    accountDecks,
    sealedSessions: options.sealedSessions ?? createConfiguredSealedSessions(),
    accountMatchStartPreferences:
      options.accountMatchStartPreferences ??
      createConfiguredAccountMatchStartPreferences(undefined, accountDecks),
    accountUiPreferences:
      options.accountUiPreferences ?? createConfiguredAccountUiPreferences(),
    accountStatistics:
      options.accountStatistics ?? createConfiguredAccountStatistics(),
    releaseChannelLookup: () =>
      lookupReleaseChannel(
        new NetgridGitHub(process.env.NETGRID_UPDATE_GITHUB_TOKEN),
        SERVER_RELEASE_BUILD,
      ),
    betaStore: new BetaAdministrationStore<BetaAdmissionSnapshot>(
      resolveConfiguredAccountSqlitePath(),
      { backupDir: resolveConfiguredStorageBackupDir() },
    ),
  });
  await handle.accountStatisticsReady;
  const port =
    options.port ??
    Number(process.env.NETGRID_SERVER_PORT ?? process.env.PORT ?? 8787);
  const host = (
    options.host ??
    process.env.NETGRID_SERVER_HOST ??
    process.env.HOST ??
    "0.0.0.0"
  ).trim();
  await new Promise<void>((resolveListen) =>
    handle.server.listen(port, host, resolveListen),
  );
  const advertisedHost = advertisedServerHost(host);
  const url = `http://${advertisedHost}:${port}`;
  const bindUrl = `http://${host}:${port}`;
  handle.realtime.recordServerStart(url);
  issueReporter?.monitor();
  return { ...handle, url, bindUrl };
}

export function createConfiguredAccountAuth(
  env: NodeJS.ProcessEnv = process.env,
): AccountAuthService {
  const dbPath = resolveConfiguredAccountSqlitePath(env);
  const backupDir = resolveConfiguredStorageBackupDir(env);
  return new AccountAuthService(
    new SqliteAccountStorage({ dbPath, backupDir }),
    { defaultAccessMode: accountAccessModeFromEnvironment(env) },
  );
}

export function createConfiguredAccountDecks(
  env: NodeJS.ProcessEnv = process.env,
): AccountDeckService {
  const dbPath = resolveConfiguredAccountSqlitePath(env);
  const backupDir = resolveConfiguredStorageBackupDir(env);
  return new AccountDeckService(
    new SqliteAccountDeckStorage({ dbPath, backupDir }),
  );
}

export function createConfiguredSealedSessions(
  env:NodeJS.ProcessEnv=process.env,
):SealedSessionService {
  return new SealedSessionService({
    dbPath:resolveConfiguredAccountSqlitePath(env),
    backupDir:resolveConfiguredStorageBackupDir(env),
  });
}

export function createConfiguredAccountStatistics(
  env: NodeJS.ProcessEnv = process.env,
): AccountMatchStatisticsService {
  const dbPath = resolveConfiguredAccountSqlitePath(env);
  const backupDir = resolveConfiguredStorageBackupDir(env);
  return new AccountMatchStatisticsService(
    new SqliteAccountStatisticsStorage({ dbPath, backupDir }),
  );
}

export function createConfiguredAccountMatchStartPreferences(
  env: NodeJS.ProcessEnv | undefined = process.env,
  accountDecks: AccountDeckService = createConfiguredAccountDecks(env),
): AccountMatchStartPreferenceService {
  const dbPath = resolveConfiguredAccountSqlitePath(env);
  const backupDir = resolveConfiguredStorageBackupDir(env);
  return new AccountMatchStartPreferenceService(
    new SqliteAccountMatchStartPreferenceStorage({ dbPath, backupDir }),
    accountDecks,
  );
}

export function createConfiguredAccountUiPreferences(
  env: NodeJS.ProcessEnv = process.env,
): AccountUiPreferenceService {
  return new AccountUiPreferenceService(
    new SqliteAccountUiPreferenceStorage({
      dbPath: resolveConfiguredAccountSqlitePath(env),
      backupDir: resolveConfiguredStorageBackupDir(env),
    }),
  );
}

function startMaintenanceCleanupTimer(
  service: MultiplayerService,
  server: Server,
  onRemoved: (ids: readonly string[]) => void,
  updates?: UpdateChannel,
  sweepEncounters?: ()=>Promise<void>,
): ReturnType<typeof setInterval> | undefined {
  if (!service.runStorageMaintenanceCleanupPolicy && !sweepEncounters) return undefined;
  const run = () => {
    if (!updates?.held()) {
      void sweepEncounters?.().catch(()=>console.warn("encounter_expiry_sweep_failed"));
      runMaintenanceCleanupPolicy(service, onRemoved);
    }
  };
  server.once("listening", run);
  const timer = setInterval(run, 60 * 60 * 1000);
  timer.unref?.();
  return timer;
}

function runMaintenanceCleanupPolicy(
  service: MultiplayerService,
  onRemoved: (ids: readonly string[]) => void,
): void {
  void service.runStorageMaintenanceCleanupPolicy().then((result) =>
    onRemoved(result?.applyResult?.deletedMatchIds ?? [])).catch((error) => {
    const code =
      error instanceof Error ? error.message : "cleanup_policy_failed";
    console.warn(
      `maintenance_cleanup_policy_failed:${redactSensitiveText(code)}`,
    );
  });
}

/** Local authenticated accounts use the same durable participant authority as
 * internet accounts, without requiring Beta seats for local guests. Countdown
 * reserves the impending active match; stored/idle guest assignments do not. */
async function localAccountActiveLimitReached(service:MultiplayerService,statistics:AccountMatchStatisticsService|undefined,accountId:string,exceptMatchId?:string,allowExisting=false):Promise<boolean>{
  if(!statistics)return false;
  const bindings=await statistics.bindingsForAccount(accountId);
  const hosted=new Set(bindings.filter(binding=>binding.participantSlot==="player_a").map(binding=>binding.matchId));
  const assigned=(await service.listAccountActiveMatches(bindings)).filter(match=>match.status==="countdown"||(match.status==="active"&&(!match.matchInterruption||match.matchResumePending||(match.matchInterruption.storage==="active_hold"&&hosted.has(match.matchId)))));
  if(allowExisting&&assigned.some(match=>match.matchId===exceptMatchId))return false;
  return assigned.filter(match=>match.matchId!==exceptMatchId).length>=service.interruptionPolicy().maxActiveMatchesPerAccount;
}

async function routeHttp(
  service: MultiplayerService,
  realtime: NetgridRealtimeServer,
  deploymentConfig: DeploymentConfig,
  rateLimiter: FixedWindowRateLimiter,
  maintenanceAuth: MaintenanceAuthService,
  accountAuth: AccountAuthService | undefined,
  invitationMailer: InvitationMailer | undefined,
  issueReporter: IssueReporter | undefined,
  accountDecks: AccountDeckService | undefined,
  sealedSessions: SealedSessionService | undefined,
  finalizeDueEncounters: (()=>Promise<void>)|undefined,
  accountMatchStartPreferences: AccountMatchStartPreferenceService | undefined,
  accountUiPreferences: AccountUiPreferenceService | undefined,
  accountStatistics: AccountMatchStatisticsService | undefined,
  cardImageMaintenance: CardImageMaintenanceService,
  updates: UpdateChannel | undefined,
  updatePreparation: WebUpdatePreparation | undefined,
  privateDiagnostics: PrivateDiagnosticConsent | undefined,
  beta: BetaTransport | undefined,
  betaStore: BetaAdministrationStore<BetaAdmissionSnapshot>,
  betaMetrics: typeof readBetaVpsMetrics,
  releaseChannel: ServerReleaseChannel,
  overview: ServerOverview,
  matchLists: {
    publicMatchList: MatchListCache<Awaited<ReturnType<MultiplayerService["listPublicMatches"]>>[number]>;
    ownMatchLists: Map<string, MatchListCache<ApiAccountActiveMatches["matches"][number]>>;
    matchRevisions: Map<string, number>;
    matchRevisionEpoch: () => number;
    spectators: SpectatorResponseCache<SpectatorResult>;
    invalidateRemovedMatchLists: (ids: readonly string[]) => void;
    publicHostChanged: (accountId: string) => void;
    listPublic: () => ReturnType<MultiplayerService["listPublicMatches"]>;
  },
  publishJoinedOverview: (
    matchId: string,
    side: Side,
    guest: string | undefined,
  ) => Promise<void>,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const url = new URL(request.url ?? "/", "http://localhost");
  const corsConfig =
    url.pathname.startsWith("/api/storage/maintenance/") &&
    deploymentConfig.maintenanceEnabled
      ? {
          ...deploymentConfig,
          allowedOrigins: deploymentConfig.maintenanceAllowedOrigins,
        }
      : deploymentConfig;
  const corsDecision = applyCors(request, response, corsConfig);
  if (corsDecision === "denied") {
    sendJson(response, 403, originDeniedPayload());
    return;
  }
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  let releaseBetaOperation: (() => void) | undefined;
  let releaseAccountOperation: (() => void) | undefined;
  let releaseAiMatch: (() => void) | undefined;
  try {
    if (
      /^\/api\/(?:(?:account|storage\/maintenance)\/)?matches(?:\/|$)/.test(
        url.pathname,
      ) &&
      url.searchParams.has("seed")
    )
      throw new MatchSeedError();
    if (request.method === "GET" && url.pathname === "/health") {
      sendJson(response, 200, {
        ...redactedHealth(await service.storageHealth(), deploymentConfig),
        ...(updates ? { updateHeld: updates.ready() } : {}),
      });
      return;
    }

    if (
      updates?.held() &&
      request.method === "GET" &&
      url.pathname === "/api/account/session" &&
      !accountSessionToken(request)
    )
      return sendJson(response, 401, accountAuthRequiredPayload());
    if (updates?.held()) {
      response.setHeader("retry-after", "3");
      return sendJson(response, 503, {
        error: { code: "update_preparing", message: "Serverupdate läuft." },
      });
    }
    if (url.pathname === "/api/server/overview") {
      await realtime.refreshDueHumanAiPresence();
      response.setHeader("cache-control", "no-store");
      if (beta && !accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const account = await optionalAccountIdentity(
        request,
        accountAuth,
        undefined,
      );
      if (beta && !account)
        return sendJson(response, 401, accountAuthRequiredPayload());
      let viewer = account?.accountId ?? betaGuestIdentity(request);
      if (beta) syncOverviewSeats(overview, beta);
      if (beta && !beta.admission.isOnline(account!.accountId, 10_000)) {
        const { serverTime, announcement } = overview.summary();
        return sendJson(response, 200, {
          serverTime,
          announcement,
          announcementOnly: true,
          selfIndex: null,
          players: [],
          events: [],
        });
      }
      if (request.method === "POST") {
        if (!ensureAccountOrigin(response, request, deploymentConfig)) return;
        const connectionId = betaConnectionId(
          (await readJson(request)).connectionId,
        );
        const portraitId = account
          ? overview.hasPresence(account.accountId)
            ? overview.portraitForPresence(account.accountId)
            : (await accountUiPreferences?.load(account.accountId))?.options
                ?.portrait
          : undefined;
        if (beta) {
          if (!account || !beta.admission.isOnline(account.accountId, 10_000))
            return sendJson(response, 403, accountRequestRejectedPayload());
          overview.heartbeat(
            {
              identity: account.accountId,
              displayName: account.displayName,
              guest: false,
              portraitId,
            },
            connectionId,
          );
        } else {
          const cookie = betaGuestCookie(request);
          const guest = cookie ?? randomUUID();
          if (!cookie)
            response.setHeader(
              "set-cookie",
              `netgrid_overview_guest=${guest}; Path=/; HttpOnly; SameSite=Lax`,
            );
          viewer = account?.accountId ?? `guest:${guest}`;
          overview.lanHeartbeat(
            {
              identity: viewer,
              displayName: account?.displayName ?? "",
              guest: !account,
              portraitId,
            },
            guest,
          );
        }
      } else if (request.method !== "GET")
        return sendJson(response, 405, { error: { code: "bad_request" } });
      const view = url.searchParams.get("view");
      if (view === "summary")
        return sendJson(response, 200, overview.summary(viewer));
      if (view === "detail") {
        const version = (key: string) => {
          const value = url.searchParams.get(key);
          if (!value || !/^\d+$/.test(value)) return undefined;
          const n = Number(value);
          return Number.isSafeInteger(n) ? n : undefined;
        };
        return sendJson(
          response,
          200,
          overview.details(viewer, {
            epoch: url.searchParams.get("epoch") ?? undefined,
            players: version("players"),
            history: version("history"),
            afterEventId: version("after"),
            olderThan: version("older"),
          }),
        );
      }
      return sendJson(response, 200, overview.snapshot(viewer));
    }

    if (
      url.pathname === "/api/account/beta" ||
      url.pathname === "/api/account/beta/admin"
    ) {
      response.setHeader("cache-control", "no-store");
      if (!accountAuth || (!beta && url.pathname === "/api/account/beta"))
        return sendJson(response, 404, accountFlowUnavailablePayload());
      const admin = url.pathname.endsWith("/admin");
      const write = request.method === "POST";
      if (!write && request.method !== "GET")
        return sendJson(response, 405, { error: { code: "bad_request" } });
      const auth = write
        ? await ensureAccountMutationAccess(
            response,
            request,
            deploymentConfig,
            accountAuth,
            admin ? "admin" : undefined,
          )
        : await ensureAccountAuthenticated(response, request, accountAuth);
      if (!auth) return;
      if (!admin) {
        const command = write ? await readJson(request) : undefined;
        const payload = command
          ? beta!.playerCommand(
              auth.account.accountId,
              auth.session.sessionId,
              command,
            )
          : beta!.status(auth.account.accountId);
        if (payload.state !== "seated" || payload.maintenance === "closed") {
          overview.remove(auth.account.accountId);
          if (command?.waitingRoom === true)
            return sendJson(
              response,
              200,
              waitingRoomResponse(
                payload,
                overview.currentAnnouncement(),
                command.action === "presence"
                  ? command.knownRevision
                  : undefined,
              ),
            );
        } else if (write && payload.connectedCount > 0) {
          const accountId = auth.account.accountId;
          const portraitId = overview.hasPresence(accountId)
            ? overview.portraitForPresence(accountId)
            : (await accountUiPreferences?.load(accountId))?.options?.portrait;
          overview.heartbeat(
            {
              identity: accountId,
              displayName: auth.account.displayName,
              guest: false,
              portraitId,
            },
            "admission",
          );
        }
        const shareOverview =
          payload.state === "seated" &&
          payload.maintenance !== "closed" &&
          beta!.admission.isOnline(auth.account.accountId, 10_000);
        return sendJson(
          response,
          200,
          shareOverview
            ? {
                ...payload,
                overviewSummary: overview.summary(auth.account.accountId),
              }
            : payload,
        );
      }
      if (
        auth.account.role !== "admin" ||
        auth.session.authStrength !== "password"
      )
        return sendJson(response, 403, accountRequestRejectedPayload());
      if (write) {
        const body = await readJson(request);
        if (body.action === "setAnnouncement")
          updateBetaAnnouncement(betaStore, overview, body);
        else if (!beta)
          return sendJson(response, 404, accountFlowUnavailablePayload());
        else if (body.action === "setReleaseChannel") {
          if (!releaseChannel.choose(body.channel))
            throw new BetaAccessError("beta_release_channel_invalid");
        } else if (body.action === "setLegalPages") {
          try {
            betaStore.saveLegalPages(body);
          } catch (error) {
            if (
              error instanceof Error &&
              error.message === "legal_pages_invalid"
            )
              throw new BetaAccessError("legal_pages_invalid");
            throw error;
          }
        } else if (
          body.action === "configure" &&
          body.settings &&
          typeof body.settings === "object" &&
          !Array.isArray(body.settings)
        ) {
          const settings = body.settings as Record<string, unknown>;
          // Without a mail service nobody could register any more.
          if (
            settings.registrationWithoutEmailOpen === false &&
            !accountAuth.email
          )
            throw new BetaAccessError("beta_registration_email_unavailable");
          beta.configure(settings);
        } else {
          const accountId =
            typeof body.accountId === "string" ? body.accountId : "";
          const target = (
            await accountAuth.listBetaAdministrationAccounts(
              auth.account.accountId,
            )
          )?.find((row) => row.accountId === accountId);
          if (!target)
            return sendJson(response, 404, accountRequestRejectedPayload());
          if (body.action === "updateAccount") {
            if (
              (body.note !== undefined && typeof body.note !== "string") ||
              (body.priority !== undefined &&
                typeof body.priority !== "boolean")
            )
              throw new BetaAccessError("beta_account_metadata_invalid");
            const saved = betaStore.updateAccount(accountId, {
              ...(typeof body.note === "string" ? { note: body.note } : {}),
              ...(typeof body.priority === "boolean"
                ? { priority: body.priority }
                : {}),
            });
            beta.admission.setPriority(accountId, saved.priority);
            beta.flush();
          } else if (body.action === "release") {
            beta.evict(accountId);
            overview.remove(accountId);
            realtime.closeBetaAccountSockets(accountId);
          } else if (
            body.action === "endSessions" ||
            body.action === "block" ||
            body.action === "unblock"
          ) {
            const result =
              body.action === "endSessions"
                ? await accountAuth.endBetaAccountSessions(
                    auth.account.accountId,
                    accountId,
                  )
                : await accountAuth.setBetaAccountBlocked(
                    auth.account.accountId,
                    accountId,
                    body.action === "block",
                  );
            if (!result)
              return sendJson(response, 403, accountRequestRejectedPayload());
            if (body.action !== "unblock") {
              beta.evict(accountId);
              overview.remove(accountId);
              realtime.closeBetaAccountSockets(accountId);
            }
          } else throw new BetaAccessError("beta_action_invalid");
        }
      }
      if (!beta)
        return sendJson(response, 200, {
          ok: true,
          now: Date.now(),
          settings: betaAnnouncementSettings(betaStore),
          accounts: [],
          totals: null,
          metrics: null,
        });
      const accounts =
        (await accountAuth.listBetaAdministrationAccounts(
          auth.account.accountId,
        )) ?? [];
      const slots = new Map(
        beta.admission.list().map((row) => [row.accountId, row]),
      );
      const runningMatches = await service.betaRunningMatchCounts();
      const capacity = beta.admission.capacity();
      return sendJson(response, 200, {
        ok: true,
        now: Date.now(),
        settings: {
          ...beta.admission.settings(),
          ...betaAnnouncementSettings(betaStore),
        },
        accountEmailMode: accountAuth.email?.configuredMode ?? "off",
        releaseChannel: releaseChannel.status(),
        legalPages: betaStore.readLegalPages(),
        totals: {
          registered: accounts.length,
          active: accounts.filter(
            ({ sessionStartedAt }) => sessionStartedAt !== null,
          ).length,
          occupiedSeats: capacity.occupied,
          connectedSeats: [...slots.values()].filter(
            (row) => row.state === "seated" && row.connectedCount > 0,
          ).length,
          playing: accounts.filter(
            ({ accountId }) => {
              const slot = slots.get(accountId);
              return slot?.state === "seated" && (slot.area === "human" || slot.area === "ai");
            },
          ).length,
          reservedSeats: [...slots.values()].filter(
            (row) => row.state === "seated" && row.connectedCount === 0,
          ).length,
          offeredSeats: capacity.offered,
          waiting: capacity.waiting,
          aiMatchesInUse: capacity.aiMatchesInUse,
          ...runningMatches,
        },
        accounts: accounts.map((account) => {
          const slot = slots.get(account.accountId);
          return {
            ...account,
            ...betaStore.readAccount(account.accountId),
            state: slot?.state ?? "outside",
            area:
              slot?.area === "menu" && overview.isWatching(account.accountId)
                ? "watching"
                : (slot?.area ?? null),
            seatedAt: slot?.seatSince ?? null,
            lastActivityAt: slot?.lastActivityAt ?? null,
            matchId: slot?.matchId ?? null,
            queuePosition: slot?.position ?? null,
            queuedAt: slot?.queueSince ?? null,
          };
        }),
        metrics: betaMetrics(),
      });
    }
    const adminUpdate = url.pathname === "/api/account/admin/web-update";
    const adminUpdateCatalog =
      url.pathname === "/api/account/admin/web-update/catalog";
    if (
      adminUpdate ||
      adminUpdateCatalog ||
      url.pathname === "/api/account/web-update"
    ) {
      response.setHeader("cache-control", "no-store");
      const write =
        request.method === "POST" && (adminUpdate || adminUpdateCatalog);
      if (!updates || !accountAuth || (!write && request.method !== "GET"))
        return sendJson(response, 404, accountFlowUnavailablePayload());
      const auth = write
        ? await ensureAccountMutationAccess(
            response,
            request,
            deploymentConfig,
            accountAuth,
            "admin",
          )
        : await ensureAccountAuthenticated(response, request, accountAuth);
      if (!auth) return;
      if (
        (adminUpdate || adminUpdateCatalog) &&
        (auth.account.role !== "admin" ||
          auth.session.authStrength !== "password")
      )
        return sendJson(response, 403, accountRequestRejectedPayload());
      try {
        if (adminUpdateCatalog) {
          if (!updatePreparation)
            return sendJson(response, 404, accountFlowUnavailablePayload());
          const body = write ? await readUpdateCommand(request) : undefined;
          const channel = updateCatalogChannel(
            write
              ? (body as { channel?: unknown } | null)?.channel
              : (url.searchParams.get("channel") ?? "stable"),
          );
          return sendJson(
            response,
            200,
            await updatePreparation.catalogStatus(channel, write),
          );
        }
        const command = write
          ? await readUpdateCommand(request)
          : { action: adminUpdate ? "status" : "notice" };
        const action = command?.action;
        if (
          adminUpdate &&
          updatePreparation &&
          (action === "prepare" || action === "prepareAndSchedule")
        )
          return sendJson(
            response,
            200,
            await updatePreparation.begin(command),
          );
        const result =
          adminUpdate && updatePreparation
            ? await updatePreparation.manual(command)
            : await updates.query(command);
        overview.observeUpdate(result);
        return sendJson(response, 200, result);
      } catch (error) {
        return sendJson(response, 409, {
          error: {
            code:
              adminUpdate || adminUpdateCatalog
                ? webUpdateReason(error)
                : "web_update_rejected",
            message: "Updateauftrag prüfen.",
          },
        });
      }
    }

    if (
      (request.method === "POST" || request.method === "DELETE") &&
      url.pathname === "/api/system/update-preparation"
    ) {
      response.setHeader("cache-control", "no-store");
      if (!ensureLauncherControl(request, deploymentConfig)) {
        sendJson(response, 403, {
          error: { code: "launcher_control_required" },
        });
        return;
      }
      const owner =
        firstHeaderValue(request.headers["x-netgrid-update-owner"]) ?? "";
      if (request.method === "DELETE") {
        service.cancelPreparedUpdate(owner);
        sendJson(response, 200, { ok: true });
      } else {
        const result = await service.prepareUpdate(owner);
        sendJson(response, 200, { ok: true, ...result });
      }
      return;
    }

    if (
      request.method === "GET" &&
      url.pathname === "/api/system/update-readiness"
    ) {
      response.setHeader("cache-control", "no-store");
      if (!ensureLauncherControl(request, deploymentConfig)) {
        sendJson(response, 403, {
          error: {
            code: "launcher_control_required",
            message: "Nicht verfügbar.",
          },
        });
        return;
      }
      const summary = await service.storageMaintenanceSummary();
      if (!summary) {
        sendJson(response, 503, {
          error: {
            code: "storage_unavailable",
            message: "Speicherstatus ist nicht verfügbar.",
          },
        });
        return;
      }
      sendJson(response, 200, {
        ok: true,
        updateAllowed: (summary.activeForUpdateCount ?? summary.nonTerminalCount) === 0,
        activeMatchCount: summary.activeForUpdateCount ?? summary.nonTerminalCount,
      });
      return;
    }

    if (
      url.pathname === "/api/account/issues/diagnostics" &&
      request.method === "POST"
    ) {
      response.setHeader("cache-control", "no-store");
      if (!privateDiagnostics || !accountAuth)
        return sendJson(response, 404, accountFlowUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response, request, deploymentConfig, accountAuth,
      );
      if (!auth) return;
      if (!checkRateLimit(response, rateLimiter, "lifecycle", request, deploymentConfig, "account-private-diagnostic"))
        return;
      const seatToken = firstHeaderValue(request.headers["x-netgrid-diagnostic-seat"]);
      try {
        const input: unknown = JSON.parse((await readBinary(request, 8192)).toString("utf8"));
        return sendJson(response, 200, await privateDiagnostics.command(input, {
          accountId:auth.account.accountId,
          ...(seatToken?{seatToken}:{}),
        }));
      } catch (error) {
        const limited = error instanceof Error && error.message === "diagnostic_rate_limited";
        return sendJson(response, limited ? 429 : 409, {
          error:{code: limited ? "diagnostic_rate_limited" : "diagnostic_request_rejected"},
        });
      }
    }

    const issuePreview = url.pathname === "/api/account/issues/preview";
    if (
      request.method === "POST" &&
      (url.pathname === "/api/account/issues" || issuePreview)
    ) {
      response.setHeader("cache-control", "no-store");
      if (
        !issueReporter ||
        !accountAuth ||
        deploymentConfig.profile !== "private_internet"
      )
        return sendJson(response, 404, accountFlowUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          issuePreview ? "account-issue-preview" : "account-issue",
        )
      )
        return;
      let input: Record<string, unknown>;
      try {
        const parsed: unknown = JSON.parse(
          (await readBinary(request, 16384)).toString("utf8"),
        );
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
          return sendJson(response, 400, accountRequestRejectedPayload());
        input = parsed as Record<string, unknown>;
      } catch {
        return sendJson(response, 400, accountRequestRejectedPayload());
      }
      const { diagnosticReference, matchId, ...publicInput } = input;
      const participant =
        typeof matchId === "string" &&
        (await accountStatistics?.bindingsForMatch(matchId))?.find(
          (entry) => entry.accountId === auth.account.accountId,
        );
      const context = privateDiagnostics?.publicContext(diagnosticReference, {
        accountId: auth.account.accountId,
      });
      const publicContext: IssueContext = {
        ...(participant ? { matchId: participant.matchId } : {}),
        ...(context && isIssueReference(context.reference)
          ? {
              reference: context.reference,
              privateReportStatus: context.privateReportStatus,
              ...(context.facts ? { facts: context.facts } : {}),
            }
          : {}),
      };
      if (issuePreview) {
        const preview = issueReporter.preview(publicInput, publicContext);
        return preview
          ? sendJson(response, 200, preview)
          : sendJson(response, 400, accountRequestRejectedPayload());
      }
      const result = await issueReporter.manual(
        publicInput,
        auth.account.accountId,
        publicContext,
      );
      switch (result.status) {
        case "invalid":
          return sendJson(response, 400, accountRequestRejectedPayload());
        case "limit":
          return sendJson(response, 429, {
            error: { code: "issue_rate_limit" },
          });
        case "unconfirmed":
          return sendJson(response, 502, {
            error: { code: "issue_unconfirmed" },
          });
        default:
          return sendJson(response, 200, result);
      }
    }

    const selfRegistrationOpen = () => {
      const settings = beta?.admission.settings();
      return (
        deploymentConfig.profile === "private_internet" &&
        deploymentConfig.rateLimitProfile !== "off" &&
        settings?.registrationOpen === true &&
        settings.selfRegistrationOpen === true
      );
    };

    if (
      url.pathname === "/api/account/access-policy" &&
      request.method === "GET"
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const policy = await accountAuth.accessPolicy();
      response.setHeader("cache-control", "no-store");
      sendJson(response, 200, {
        ...policy,
        ...(deploymentConfig.profile === "private_internet" &&
        policy.mode === "invite_only"
          ? {
              serverVersion: {
                productVersion: SERVER_BUILD_INFO.productVersion,
                buildNumber: SERVER_BUILD_INFO.buildNumber,
              },
              accountEmailMode: accountAuth.email?.mode ?? "off",
              selfRegistrationOpen: selfRegistrationOpen(),
            }
          : {}),
        ...(updates ? { webUpdatesEnabled: true } : {}),
        ...(beta
          ? {
              betaAdmissionEnabled: true,
              releaseChannel: releaseChannel.status().current,
              // Part of this answer because the proxy opens no other read route
              // to visitors without a session.
              legalPages: betaStore.readLegalPages(),
            }
          : {}),
        publicOverviewEnabled: true,
        ...(issueReporter && deploymentConfig.profile === "private_internet"
          ? { issueReportingEnabled: true }
          : {}),
        ...(privateDiagnostics ? {privateDiagnosticReportingEnabled:true} : {}),
        ...(invitationMailer && policy.mode === "invite_only"
          ? { invitationMailEnabled: true }
          : {}),
        selfServiceEnabled:
          isLocalProductProfile(deploymentConfig) &&
          policy.mode !== "invite_only",
      });
      return;
    }

    if (
      accountAuth &&
      isInviteOnlyAccountRoute(url.pathname, request.method) &&
      (await accountAuth.accessPolicy()).mode !== "invite_only"
    ) {
      sendJson(response, 404, accountFlowUnavailablePayload());
      return;
    }

    if (
      accountAuth &&
      isPasswordAccountRoute(url.pathname) &&
      (await accountAuth.accessPolicy()).mode === "simple"
    ) {
      sendJson(response, 409, accountFlowUnavailablePayload());
      return;
    }

    const inviteAcceptRoute = /^\/api\/account\/invites\/([^/]+)\/accept$/.exec(
      url.pathname,
    );
    if (
      beta &&
      request.method === "POST" &&
      (inviteAcceptRoute ||
        url.pathname === "/api/account/email/verify" ||
        url.pathname === "/api/account/email/activate") &&
      !beta.admission.settings().registrationOpen
    ) {
      if (!ensureAccountOrigin(response, request, deploymentConfig)) return;
      return sendJson(response, 409, {
        error: { code: "beta_registration_closed" },
      });
    }

    if (url.pathname.startsWith("/api/account/email/")) {
      response.setHeader("cache-control", "no-store");
      if (!accountAuth?.email)
        return sendJson(response, 404, accountFlowUnavailablePayload());
      if (
        url.pathname === "/api/account/email/status" &&
        request.method === "GET"
      ) {
        const auth = await ensureAccountAuthenticated(
          response,
          request,
          accountAuth,
        );
        if (!auth) return;
        return sendJson(response, 200, {
          verified: Boolean(
            await accountAuth.verifiedEmail(auth.account.accountId),
          ),
        });
      }
      if (
        request.method !== "POST" ||
        !ensureAccountOrigin(response, request, deploymentConfig)
      ) {
        if (request.method !== "POST")
          sendJson(response, 405, accountRequestRejectedPayload());
        return;
      }
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "account_email",
          request,
          deploymentConfig,
          "account-email",
        )
      )
        return;
      const body = await readJson(request);
      const email = isInvitationAddress(body.email)
        ? body.email.toLowerCase()
        : "";
      const token = typeof body.token === "string" ? body.token : "";
      if (
        url.pathname === "/api/account/email/verify" ||
        url.pathname === "/api/account/email/forgot"
      ) {
        if (!email)
          return sendJson(response, 400, accountRequestRejectedPayload());
        const verify = url.pathname.endsWith("/verify");
        const mail = accountAuth.email;
        const withoutInvite = verify && body.token === undefined;
        if (withoutInvite) {
          if (!selfRegistrationOpen())
            return sendJson(response, 409, {
              error: { code: "beta_registration_closed" },
            });
          if (
            !checkRateLimit(
              response,
              rateLimiter,
              "account_register",
              request,
              deploymentConfig,
              "account-protected-register",
            )
          )
            return;
          if (mail.selfRegistrationMailsExhausted())
            return sendJson(response, 429, accountRequestRejectedPayload());
        } else if (
          verify &&
          (!/^[A-Za-z0-9_-]{43}$/.test(token) ||
            (await accountAuth.inspectInvite(token))?.expiresAt !== null)
        )
          return sendJson(response, 404, accountOneTimeTokenInvalidPayload());
        // Keep account lookup and SMTP latency out of the public response.
        sendJson(response, 202, { accepted: true });
        setImmediate(() => {
          const job = verify
            ? mail.registration(
                withoutInvite
                  ? undefined
                  : accountAuth.sessions.hashOneTimeToken("invite", token),
                email,
              )
            : accountAuth.requestRecovery(email);
          void job.catch(() => console.error("account_email_delivery_failed"));
        });
        return;
      }
      if (
        url.pathname === "/api/account/email/bind" ||
        url.pathname === "/api/account/email/confirm"
      ) {
        const auth = await ensureAccountMutationAccess(
          response,
          request,
          deploymentConfig,
          accountAuth,
        );
        if (!auth) return;
        const id = auth.account.accountId;
        if (url.pathname.endsWith("/confirm")) {
          if (
            !/^\d{8}$/.test(token) ||
            !(await accountAuth.email.confirm(id, token))
          )
            return sendJson(response, 400, accountOneTimeTokenInvalidPayload());
          return sendJson(response, 200, { verified: true });
        }
        if (!email || typeof body.password !== "string")
          return sendJson(response, 400, accountRequestRejectedPayload());
        if (!(await accountAuth.requestBinding(id, body.password, email)))
          return sendJson(response, 401, accountInvalidCredentialsPayload());
        return sendJson(response, 202, { accepted: true });
      }
      if (url.pathname === "/api/account/email/activate") {
        try {
          const proof = accountAuth.email.registrationProof(token);
          const input = {
            verificationToken: token,
            ...invitationNames(body),
            password: typeof body.password === "string" ? body.password : "",
          };
          const accepted =
            proof && !proof.inviteHash
              ? await accountAuth.registerBetaPlayer(
                  input,
                  selfRegistrationOpen,
                )
              : await accountAuth.acceptInvite({ inviteToken: "", ...input });
          if (!accepted)
            return sendJson(response, 404, accountOneTimeTokenInvalidPayload());
          return setAccountSessionResponse(
            response,
            request,
            deploymentConfig,
            accepted,
          );
        } catch (error) {
          const payload = accountInputErrorPayload(error);
          if (payload) return sendJson(response, 400, payload);
          if (
            error instanceof Error &&
            error.message === "beta_registration_closed"
          )
            return sendJson(response, 409, {
              error: { code: "beta_registration_closed" },
            });
          throw error;
        }
      }
      return sendJson(response, 404, accountFlowUnavailablePayload());
    }

    if (url.pathname === "/api/account/profiles" && request.method === "GET") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (!ensureLocalAccountSelfService(response, deploymentConfig)) return;
      try {
        response.setHeader("cache-control", "no-store");
        sendJson(response, 200, {
          profiles: await accountAuth.listLocalProfiles(),
        });
      } catch (error) {
        return sendAccountFlowError(response, error);
      }
      return;
    }

    if (url.pathname === "/api/account/profiles" && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !ensureLocalAccountSelfService(response, deploymentConfig) ||
        !ensureAccountOrigin(response, request, deploymentConfig)
      )
        return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "account-simple-register",
        )
      )
        return;
      const body = await readJson(request);
      try {
        const created = await accountAuth.registerLocalProfile({
          displayName:
            typeof body.displayName === "string" ? body.displayName : "",
          ...(typeof body.deviceLabel === "string"
            ? { deviceLabel: body.deviceLabel }
            : {}),
        });
        setAccountSessionResponse(
          response,
          request,
          deploymentConfig,
          created,
          201,
        );
      } catch (error) {
        const payload = accountInputErrorPayload(error);
        if (payload) return sendJson(response, 400, payload);
        return sendAccountFlowError(response, error);
      }
      return;
    }

    if (
      url.pathname === "/api/account/profiles/select" &&
      request.method === "POST"
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !ensureLocalAccountSelfService(response, deploymentConfig) ||
        !ensureAccountOrigin(response, request, deploymentConfig)
      )
        return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "account-simple-select",
        )
      )
        return;
      const body = await readJson(request);
      try {
        const selected = await accountAuth.selectLocalProfile({
          accountId: typeof body.accountId === "string" ? body.accountId : "",
          ...(typeof body.deviceLabel === "string"
            ? { deviceLabel: body.deviceLabel }
            : {}),
        });
        if (!selected)
          return sendJson(response, 404, accountFlowUnavailablePayload());
        setAccountSessionResponse(
          response,
          request,
          deploymentConfig,
          selected,
        );
      } catch (error) {
        return sendAccountFlowError(response, error);
      }
      return;
    }

    if (url.pathname === "/api/account/register" && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (!ensureAccountOrigin(response, request, deploymentConfig)) return;
      if (beta) {
        if ((await accountAuth.accessPolicy()).mode !== "invite_only")
          return sendJson(response, 403, accountFlowUnavailablePayload());
        if (!selfRegistrationOpen())
          return sendJson(response, 409, {
            error: { code: "beta_registration_closed" },
          });
      } else if (!ensureLocalAccountSelfService(response, deploymentConfig))
        return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          beta ? "account_register" : "token_probe",
          request,
          deploymentConfig,
          "account-protected-register",
        )
      )
        return;
      const body = await readJson(request);
      try {
        const input = {
          loginName: typeof body.loginName === "string" ? body.loginName : "",
          displayName:
            typeof body.displayName === "string" ? body.displayName : "",
          password: typeof body.password === "string" ? body.password : "",
          ...(typeof body.deviceLabel === "string"
            ? { deviceLabel: body.deviceLabel }
            : {}),
        };
        const created = beta
          ? await accountAuth.registerBetaPlayer(input, selfRegistrationOpen)
          : await accountAuth.registerProtectedAccount(input);
        if (!created) throw Error("beta_registration_failed");
        setAccountSessionResponse(
          response,
          request,
          deploymentConfig,
          created,
          201,
        );
      } catch (error) {
        const payload = accountInputErrorPayload(error);
        if (payload) return sendJson(response, 400, payload);
        if (beta) {
          if (
            error instanceof Error &&
            error.message === "beta_registration_closed"
          )
            return sendJson(response, 409, {
              error: { code: "beta_registration_closed" },
            });
          throw error;
        }
        return sendAccountFlowError(response, error);
      }
      return;
    }

    if (url.pathname === "/api/account/login" && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (!ensureAccountOrigin(response, request, deploymentConfig)) return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "account-login",
        )
      )
        return;
      const body = await readJson(request);
      const result = await accountAuth.login({
        replaceOthers: deploymentConfig.profile === "private_internet" && !beta,
        loginName: typeof body.loginName === "string" ? body.loginName : "",
        password: typeof body.password === "string" ? body.password : "",
        ...(typeof body.deviceLabel === "string"
          ? { deviceLabel: body.deviceLabel }
          : {}),
      });
      if (!result.ok)
        return sendJson(response, 401, accountInvalidCredentialsPayload());
      await realtime.closeInvalidAccountSockets();
      response.setHeader(
        "set-cookie",
        accountSessionCookie(
          result.session.sessionToken,
          request,
          deploymentConfig,
        ),
      );
      sendJson(response, 200, {
        account: result.account,
        session: result.session.session,
        csrfToken: result.session.csrfToken,
      });
      return;
    }

    if (url.pathname === "/api/account/session" && request.method === "GET") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await accountAuth.authenticateSession(
        accountSessionToken(request) ?? "",
      );
      if (!auth.ok)
        return sendJson(response, 401, accountAuthRequiredPayload());
      const csrfToken = await accountAuth.sessions.restoreCsrfToken(
        accountSessionToken(request) ?? "",
      );
      if (!csrfToken)
        return sendJson(response, 401, accountAuthRequiredPayload());
      sendJson(response, 200, {
        account: auth.account,
        session: auth.session,
        csrfToken,
      });
      return;
    }

    if (url.pathname === "/api/account/logout" && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      await accountAuth.sessions.revokeSessionByToken(
        accountSessionToken(request) ?? "",
      );
      const browser = betaGuestCookie(request);
      if (!beta && browser) overview.leaveBrowser(browser);
      if (realtime.logoutBetaSession(auth.account.accountId, auth.session.sessionId))
        overview.remove(auth.account.accountId);
      await realtime.closeInvalidAccountSockets();
      response.setHeader(
        "set-cookie",
        clearAccountSessionCookie(request, deploymentConfig),
      );
      sendJson(response, 200, { ok: true });
      return;
    }

    if (
      url.pathname === "/api/account/sessions/revoke-all" &&
      request.method === "POST"
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const revoked = await accountAuth.sessions.revokeAllAccountSessions(
        auth.account.accountId,
      );
      beta?.evict(auth.account.accountId);
      overview.remove(auth.account.accountId);
      await realtime.closeInvalidAccountSockets();
      response.setHeader(
        "set-cookie",
        clearAccountSessionCookie(request, deploymentConfig),
      );
      sendJson(response, 200, { ok: true, revoked });
      return;
    }

    if (url.pathname === "/api/account/password" && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "account-password",
        )
      )
        return;
      const body = await readJson(request);
      try {
        const changed = await accountAuth.changePassword({
          accountId: auth.account.accountId,
          currentPassword:
            typeof body.currentPassword === "string"
              ? body.currentPassword
              : "",
          newPassword:
            typeof body.newPassword === "string" ? body.newPassword : "",
        });
        if (!changed)
          return sendJson(response, 401, accountInvalidCredentialsPayload());
      } catch (error) {
        const payload = accountInputErrorPayload(error);
        if (payload) return sendJson(response, 400, payload);
        throw error;
      }
      beta?.evict(auth.account.accountId);
      overview.remove(auth.account.accountId);
      await realtime.closeInvalidAccountSockets();
      response.setHeader(
        "set-cookie",
        clearAccountSessionCookie(request, deploymentConfig),
      );
      sendJson(response, 200, { ok: true, sessionsRevoked: true });
      return;
    }

    const inviteRoute = /^\/api\/account\/invites\/([^/]+)$/.exec(url.pathname);
    if (inviteRoute && request.method === "GET") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "account-invite-inspect",
        )
      )
        return;
      const invite = await accountAuth.inspectInvite(
        decodeURIComponent(inviteRoute[1] ?? ""),
      );
      if (!invite)
        return sendJson(response, 404, accountOneTimeTokenInvalidPayload());
      sendJson(response, 200, { invite });
      return;
    }

    if (inviteAcceptRoute && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (!ensureAccountOrigin(response, request, deploymentConfig)) return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "account-invite-accept",
        )
      )
        return;
      const body = await readJson(request);
      try {
        const accepted = await accountAuth.acceptInvite({
          inviteToken: decodeURIComponent(inviteAcceptRoute[1] ?? ""),
          ...invitationNames(body),
          password: typeof body.password === "string" ? body.password : "",
          ...(typeof body.deviceLabel === "string"
            ? { deviceLabel: body.deviceLabel }
            : {}),
        });
        if (!accepted)
          return sendJson(response, 404, accountOneTimeTokenInvalidPayload());
        response.setHeader(
          "set-cookie",
          accountSessionCookie(
            accepted.session.sessionToken,
            request,
            deploymentConfig,
          ),
        );
        sendJson(response, 200, {
          account: accepted.account,
          session: accepted.session.session,
          csrfToken: accepted.session.csrfToken,
        });
      } catch (error) {
        const payload = accountInputErrorPayload(error);
        if (payload) return sendJson(response, 400, payload);
        throw error;
      }
      return;
    }

    const resetAcceptRoute = /^\/api\/account\/resets\/([^/]+)\/accept$/.exec(
      url.pathname,
    );
    const emailReset =
      url.pathname === "/api/account/resets/accept" && accountAuth?.email;
    if ((resetAcceptRoute || emailReset) && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (!ensureAccountOrigin(response, request, deploymentConfig)) return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "account-reset-accept",
        )
      )
        return;
      const body = await readJson(request);
      try {
        const accepted = await accountAuth.acceptReset({
          resetToken: resetAcceptRoute
            ? decodeURIComponent(resetAcceptRoute[1] ?? "")
            : typeof body.token === "string"
              ? body.token
              : "",
          newPassword:
            typeof body.newPassword === "string" ? body.newPassword : "",
        });
        if (!accepted)
          return sendJson(response, 404, accountOneTimeTokenInvalidPayload());
      } catch (error) {
        const payload = accountInputErrorPayload(error);
        if (payload) return sendJson(response, 400, payload);
        throw error;
      }
      await realtime.closeInvalidAccountSockets();
      response.setHeader(
        "set-cookie",
        clearAccountSessionCookie(request, deploymentConfig),
      );
      sendJson(response, 200, { ok: true, sessionsRevoked: true });
      return;
    }

    if (
      url.pathname === "/api/account/admin/invites" &&
      request.method === "GET"
    ) {
      response.setHeader("cache-control", "no-store");
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      if (auth.account.role !== "admin")
        return sendJson(response, 403, accountRequestRejectedPayload());
      const invitations = await accountAuth.listRegistrationInvites(
        auth.account.accountId,
      );
      return sendJson(response, 200, { invitations });
    }
    if (
      url.pathname === "/api/account/admin/invites/email" &&
      request.method === "POST"
    ) {
      response.setHeader("cache-control", "no-store");
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
        "admin",
      );
      if (!auth) return;
      if (!invitationMailer)
        return sendJson(response, 404, accountFlowUnavailablePayload());
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          "account-invitation-mail",
        )
      )
        return;
      const body = await readJson(request);
      if (!isMailRequest(body))
        return sendJson(response, 400, accountRequestRejectedPayload());
      const invite = await accountAuth.inspectInvite(
        body.inviteToken,
        auth.account.accountId,
      );
      if (!invite || invite.expiresAt !== null)
        return sendJson(response, 409, accountRequestRejectedPayload());
      try {
        await invitationMailer({
          email: body.email,
          locale: body.locale,
          inviteToken: body.inviteToken,
          expiresAt: invite.expiresAt,
        });
      } catch (error) {
        // SMTP response strings can include recipient addresses and mail data.
        const code =
          error instanceof Error && "code" in error ? error.code : "";
        console.error(
          "invitation_mail_failed",
          typeof code === "string" && /^E[A-Z_]{2,20}$/.test(code)
            ? code
            : "unconfirmed",
        );
        return sendJson(response, 502, {
          error: {
            code: "invitation_mail_failed",
            message: "Versand nicht bestätigt.",
          },
        });
      }
      return sendJson(response, 200, { accepted: true });
    }
    const manageInvite =
      /^\/api\/account\/admin\/invites\/(acct_inv_[a-f0-9]+)\/(block|unblock|delete)$/.exec(
        url.pathname,
      );
    if (manageInvite && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const body = await readJson(request);
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
        "admin",
      );
      if (!auth) return;
      const [, inviteId, action] = manageInvite;
      if (
        !inviteId ||
        (action !== "block" && action !== "unblock" && action !== "delete") ||
        typeof body.expectedStatus !== "string" ||
        (action === "delete" && body.confirmDelete !== true)
      )
        return sendJson(response, 400, accountRequestRejectedPayload());
      const result = await accountAuth.manageRegistrationInvite({
        adminId: auth.account.accountId,
        inviteId,
        action,
        expectedStatus: body.expectedStatus,
      });
      if (!result)
        return sendJson(response, 409, {
          error: {
            code: "invitation_changed",
            message: "Einladung nicht mehr im erwarteten Zustand.",
          },
        });
      const affected = result.deletedAccountId ?? result.revokedAccountId;
      if (affected) {
        beta?.evict(affected, Boolean(result.deletedAccountId));
        overview.remove(affected);
      }
      await realtime.closeInvalidAccountSockets();
      if (result.deletedAccountId) {
        betaStore.forgetAccount(result.deletedAccountId);
        await accountDecks?.deleteAll(result.deletedAccountId);
        await accountMatchStartPreferences?.delete(result.deletedAccountId);
        await accountUiPreferences?.delete(result.deletedAccountId);
        await accountStatistics?.deleteAccountData(result.deletedAccountId);
      }
      return sendJson(response, 200, { ok: true });
    }

    if (
      url.pathname === "/api/account/admin/invites" &&
      request.method === "POST"
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
        "admin",
      );
      if (!auth) return;
      const body = await readJson(request);
      try {
        if (body.note !== undefined && typeof body.note !== "string")
          return sendJson(response, 400, accountRequestRejectedPayload());
        response.setHeader("cache-control", "no-store");
        const created = await accountAuth.createInvite({
          note: typeof body.note === "string" ? body.note : "",
          createdByAccountId: auth.account.accountId,
        });
        sendJson(response, 201, created);
      } catch (error) {
        const payload = accountInputErrorPayload(error);
        if (payload) return sendJson(response, 400, payload);
        throw error;
      }
      return;
    }

    if (
      url.pathname === "/api/account/admin/resets" &&
      request.method === "POST"
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
        "admin",
      );
      if (!auth) return;
      const body = await readJson(request);
      const created = await accountAuth.createResetToken({
        loginName: typeof body.loginName === "string" ? body.loginName : "",
        createdByAccountId: auth.account.accountId,
        ...(typeof body.expiresInHours === "number"
          ? { expiresInHours: body.expiresInHours }
          : {}),
      });
      if (!created)
        return sendJson(response, 404, accountOneTimeTokenInvalidPayload());
      sendJson(response, 201, created);
      return;
    }

    if (
      url.pathname === "/api/account/statistics" &&
      request.method === "GET"
    ) {
      if (!accountAuth || !accountStatistics)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "account_read",
          request,
          deploymentConfig,
          "account-statistics",
        )
      )
        return;
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      response.setHeader("cache-control", "no-store");
      sendJson(
        response,
        200,
        await accountStatistics.statisticsForAccount(
          auth.account.accountId,
          accountStatisticsQueryFromUrl(url),
        ),
      );
      return;
    }

    if (
      url.pathname === "/api/account/recent-results" &&
      request.method === "GET"
    ) {
      if (!accountAuth || !accountStatistics)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "account_read",
          request,
          deploymentConfig,
          "account-recent-results",
        )
      )
        return;
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      const query = accountMatchHistoryQueryFromUrl(url);
      const accountId = auth.account.accountId;
      const [history, statistics] = await Promise.all([
        accountStatistics.matchHistoryForAccount(accountId, query),
        url.searchParams.get("pageOnly") === "1"
          ? null
          : accountStatistics.statisticsForAccount(accountId, query),
      ]);
      // A filtered page contains individual games, including games in a series.
      const matchIds = history.entries.map((entry) => entry.matchId);
      response.setHeader("cache-control", "no-store");
      sendJson(response, 200, {
        schemaVersion: "netgrid-personal-recent-results-v1",
        generatedAt: history.generatedAt,
        history,
        statistics,
        results: await service.listPersonalRecentGameResults(matchIds, matchIds.length, false),
      });
      return;
    }

    if (
      url.pathname === "/api/account/active-matches" &&
      request.method === "GET"
    ) {
      if (!accountAuth || !accountStatistics)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "account_read",
          request,
          deploymentConfig,
          "account-active-matches",
        )
      )
        return;
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      await finalizeDueEncounters?.();
      await realtime.refreshDueHumanAiPresence();
      const bindings = await accountStatistics.bindingsForAccount(
        auth.account.accountId,
      );
      const accountMatches = realtime.matchRecoveryStatus(await service.listAccountActiveMatches(bindings));
      const policy = service.interruptionPolicy();
      const hostIds = new Set(bindings.filter(b=>b.participantSlot === "player_a").map(b=>b.matchId));
      const storedEncounters=sealedSessions?.encounters.count(auth.account.accountId,Date.parse(service.serverTime()),policy.maxStoredHumanMatchesPerHost);
      const capacity = {
        ...(storedEncounters?{storedEncounters:{used:storedEncounters.used,limit:storedEncounters.total}}:{}),
        active:{used:accountMatches.filter(m=>m.status === "active" && (!m.matchInterruption || m.matchResumePending || (m.matchInterruption.storage === "active_hold" && hostIds.has(m.matchId)))).length, limit:policy.maxActiveMatchesPerAccount},
        storedHuman:{used:accountMatches.filter(m=>hostIds.has(m.matchId) && m.matchMode === "human_vs_human" && m.matchInterruption?.storage === "saved").length,limit:policy.maxStoredHumanMatchesPerHost},
        storedAi:{used:storedEncounters?.savedSolo??accountMatches.filter(m=>hostIds.has(m.matchId) && m.matchMode !== "human_vs_human" && m.matchInterruption?.storage === "saved").length,limit:policy.maxStoredAiMatchesPerAccount},
        fullStorageReconnectGraceMs:policy.fullStorageReconnectGraceMs,
      };
      if (url.searchParams.get("view") === "versioned") {
        if (beta && !beta.admission.isOnline(auth.account.accountId, 10_000))
          return sendJson(response, 403, accountRequestRejectedPayload());
        let cache = matchLists.ownMatchLists.get(auth.account.accountId);
        if (!cache) {
          if (matchLists.ownMatchLists.size >= 512)
            matchLists.ownMatchLists.delete(matchLists.ownMatchLists.keys().next().value!);
          cache = new MatchListCache();
          matchLists.ownMatchLists.set(auth.account.accountId, cache);
        }
        // Resolve current bindings on every authorized request; never serve a
        // cached match from an earlier account or membership.
        const key = () => JSON.stringify([matchLists.matchRevisionEpoch(), capacity, bindings.map((b) =>
          [b.matchId, b.participantSlot, matchLists.matchRevisions.get(b.matchId) ?? 0])]);
        let revision: string;
        let result;
        do {
          revision = key();
          result = await cache.read(revision, async () => realtime.matchRecoveryStatus(await service.listAccountActiveMatches(bindings)));
        } while (key() !== revision);
        response.setHeader("cache-control", "no-store");
        const version = result.version + ":" + [capacity.active.used,capacity.active.limit,capacity.storedHuman.used,capacity.storedHuman.limit,capacity.storedAi.used,capacity.storedAi.limit,capacity.storedEncounters?.used,capacity.storedEncounters?.limit,capacity.fullStorageReconnectGraceMs].join(".");
        return sendJson(response, 200, version === url.searchParams.get("version")
          ? { version, unchanged: true }
          : { version, matches: result.matches, capacity });
      }
      const payload: ApiAccountActiveMatches = {
        schemaVersion: "netgrid-account-active-matches-v1",
        generatedAt: new Date().toISOString(),
        matches: accountMatches,
        capacity,
      };
      response.setHeader("cache-control", "no-store");
      sendJson(response, 200, payload);
      return;
    }

    const accountResumeRoute = /^\/api\/account\/matches\/([^/]+)\/resume$/.exec(url.pathname);
    if (accountResumeRoute && request.method === "POST") {
      if (!accountAuth || !accountStatistics) return sendJson(response,503,accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(response,request,deploymentConfig,accountAuth);
      if (!auth) return;
      const body = await readMatchUpdate(request);
      const matchId=decodeURIComponent(accountResumeRoute[1] ?? "");
      await finalizeDueEncounters?.();
      const reject = (code:string) => sendJson(response,409,{error:apiUserErrorPayload({code})});
      if(!checkRateLimit(response,rateLimiter,"lifecycle",request,deploymentConfig,`account-resume:${matchId}`))return;
      if (typeof body.knownMatchVersion !== "number" || !Number.isSafeInteger(body.knownMatchVersion)) return reject("bad_request");
      if (!realtime.actorReady(auth.account.accountId,auth.session.sessionId,body.readyId)) return reject("match_resume_offline");
      const bindings = await accountStatistics.bindingsForMatch(matchId);
      const actor = bindings.find(b=>b.accountId===auth.account.accountId);
      if(actor)await service.expireStoredEncounter(matchId);
      const metadata = await service.betaMatchMetadata(matchId);
      if (!actor || !metadata || metadata.status!=="active") return reject("match_resume_unavailable");
      const other = metadata.mode === "human_vs_human" ? bindings.find(b=>b.participantSlot!==actor.participantSlot && b.accountId!==actor.accountId) : undefined;
      if (metadata.mode==="human_vs_human"&&!other) return reject("match_resume_unavailable");
      const ids=[actor.accountId,...(other?[other.accountId]:[])].sort();
      const release=realtime.lockResumeAccounts(ids);
      if(!release) return reject("match_resume_busy");
      const betaReleases:(()=>void)[]=[];
      const newBindings:string[]=[];
      let accepted=false;
      try {
        if(beta) for(const id of ids) { try{betaReleases.push(beta.lock(id)); beta.assertSeat(id,matchId);}catch{return reject("match_resume_busy");} }
        for(const id of ids) {
          const own=await accountStatistics.bindingsForAccount(id);
          const ownIds=new Set(own.filter(b=>b.participantSlot==="player_a").map(b=>b.matchId));
          const active=await service.listAccountActiveMatches(own);
          if(active.some(m=>m.matchId!==matchId&&(m.status==="countdown"||(m.status==="active"&&(!m.matchInterruption||m.matchResumePending||(m.matchInterruption.storage==="active_hold"&&ownIds.has(m.matchId))))))) return reject("match_resume_busy");
        }
        const existing=await service.overviewMatchRecord(matchId);
        if(existing?.match.matchInterruption?.reason==="agreed_pause"&&other) {
          const consent=await realtime.confirmEncounter("resume:"+matchId,String(body.knownMatchVersion),auth.account.accountId,auth.session.sessionId,body.readyId,ids,matchId);
          if(consent==="offline")return reject("match_resume_offline");
          if(consent==="pending")return sendJson(response,202,{awaitingPeer:true});
        }
        const sockets=await Promise.all(ids.map(id=>realtime.probeAccountSocket(id,matchId)));
        if(sockets.some(socket=>!socket)) return reject("match_resume_offline");
        if(beta) {
          newBindings.push(...ids.filter(id=>!beta.admission.hasBinding(id,matchId)));
          if(!beta.admission.resumeMatches(ids,matchId,betaMatchKind(metadata.mode,metadata.status))) return reject("match_resume_busy");
          beta.flush();
        }
        const result=await service.resumeAccountMatch({matchId,knownMatchVersion:body.knownMatchVersion,actorSlot:actor.participantSlot,ready:async()=>{
          const current=await Promise.all(ids.map(id=>realtime.readyAccountSocket(id,matchId)));
          return realtime.actorReady(auth.account.accountId,auth.session.sessionId,body.readyId) && current.every((socket,index)=>socket===sockets[index]&&!!socket);
        }});
        if("error" in result) return reject(result.error.code);
        accepted=true;
        realtime.detachSession(matchId,result.actor.side);
        if(other&&result.opponent){realtime.detachSession(matchId,result.opponent.side);realtime.notifyAccountResumed(sockets[ids.indexOf(other.accountId)]!,localeNeutralServiceResult({...result.opponent,resumedBy:result.actor.side}) as Extract<ServerWsMessage,{type:"account_match_resumed"}>["payload"]);}
        return sendJson(response,200,localeNeutralServiceResult({...result.actor,resumedBy:result.actor.side}));
      } finally {
        if(beta&&!accepted) {for(const id of newBindings) beta.admission.endMatch(id,matchId);beta.flush();}
        for(const unlock of betaReleases.reverse()) unlock();release();
      }
    }

    const accountRejoinRoute =
      /^\/api\/account\/matches\/([^/]+)\/rejoin$/.exec(url.pathname);
    if (accountRejoinRoute && request.method === "POST") {
      await readMatchUpdate(request);
      if (!accountAuth || !accountStatistics)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const matchId = decodeURIComponent(accountRejoinRoute[1] ?? "");
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          `account-rejoin:${matchId}`,
        )
      )
        return;
      releaseAccountOperation = realtime.lockResumeAccounts([auth.account.accountId]);
      if (!releaseAccountOperation) return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_busy"})});
      if(!beta&&await localAccountActiveLimitReached(service,accountStatistics,auth.account.accountId,matchId,true))return sendJson(response,409,{error:apiUserErrorPayload({code:"match_active"})});
      if (beta) {
        beta.assertSeat(auth.account.accountId, matchId);
        releaseBetaOperation = beta.lock(auth.account.accountId);
        await authenticateBetaMatch(
          service,
          accountStatistics,
          beta,
          auth.account.accountId,
          matchId,
        );
      }
      const rejoined = await service.rejoinBoundAccountMatch(
        matchId,
        async () =>
          (await accountStatistics.bindingsForMatch(matchId)).find(
            (candidate) => candidate.accountId === auth.account.accountId,
          )?.participantSlot,
      );
      if (!("error" in rejoined)) {
        realtime.detachSession(matchId, rejoined.side);
        void realtime.refreshSide(matchId, opposite(rejoined.side));
      }
      sendJson(response, "error" in rejoined ? 404 : 200, rejoined);
      return;
    }

    if (
      url.pathname === "/api/account/match-history" &&
      request.method === "GET"
    ) {
      if (!accountAuth || !accountStatistics)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "account_read",
          request,
          deploymentConfig,
          "account-match-history",
        )
      )
        return;
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      response.setHeader("cache-control", "no-store");
      sendJson(
        response,
        200,
        await accountStatistics.matchHistoryForAccount(
          auth.account.accountId,
          accountMatchHistoryQueryFromUrl(url),
        ),
      );
      return;
    }

    if (
      url.pathname === "/api/account/match-start-preferences" &&
      request.method === "GET"
    ) {
      if (!accountAuth || !accountMatchStartPreferences)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      response.setHeader("cache-control", "no-store");
      sendJson(
        response,
        200,
        await accountMatchStartPreferences.load(auth.account.accountId),
      );
      return;
    }

    if (
      url.pathname === "/api/account/match-start-preferences" &&
      request.method === "PUT"
    ) {
      if (!accountAuth || !accountMatchStartPreferences)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const body = await readJson(request);
      try {
        const saved = await accountMatchStartPreferences.save(
          auth.account.accountId,
          body.preferences,
        );
        response.setHeader("cache-control", "no-store");
        sendJson(response, 200, saved);
      } catch (error) {
        if (error instanceof AccountMatchStartPreferencesError) {
          sendJson(response, 400, accountMatchStartPreferencesErrorPayload());
          return;
        }
        throw error;
      }
      return;
    }

    if (
      url.pathname === "/api/account/match-start-preferences" &&
      request.method === "DELETE"
    ) {
      if (!accountAuth || !accountMatchStartPreferences)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      await accountMatchStartPreferences.delete(auth.account.accountId);
      response.setHeader("cache-control", "no-store");
      sendJson(response, 200, { ok: true });
      return;
    }

    if (
      url.pathname === "/api/account/ui-preferences" &&
      request.method === "GET"
    ) {
      if (!accountAuth || !accountUiPreferences)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      response.setHeader("cache-control", "no-store");
      sendJson(
        response,
        200,
        await accountUiPreferences.load(auth.account.accountId),
      );
      return;
    }

    if (
      url.pathname === "/api/account/ui-preferences" &&
      request.method === "PUT"
    ) {
      if (!accountAuth || !accountUiPreferences)
        return sendJson(response, 503, accountUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const body = await readJson(request);
      try {
        const saved = await accountUiPreferences.save(
          auth.account.accountId,
          body,
        );
        overview.updatePortrait(
          auth.account.accountId,
          saved.options?.portrait,
        );
        matchLists.publicHostChanged(auth.account.accountId);
        response.setHeader("cache-control", "no-store");
        sendJson(response, 200, saved);
      } catch (error) {
        if (!(error instanceof AccountUiPreferencesError)) throw error;
        sendJson(response, 400, {
          error: {
            code: error.code,
            message: "Die Anzeigeeinstellungen enthalten ungültige Werte.",
          },
        });
      }
      return;
    }

    if (url.pathname === "/api/account/export" && request.method === "GET") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      const account = await accountAuth.exportAccount(auth.account.accountId);
      const decks = await accountDecks.list(auth.account.accountId);
      const statistics = accountStatistics
        ? await accountStatistics.exportForAccount(auth.account.accountId)
        : undefined;
      const matchStartPreferences = accountMatchStartPreferences
        ? await accountMatchStartPreferences.load(auth.account.accountId)
        : undefined;
      const uiPreferences = accountUiPreferences
        ? await accountUiPreferences.load(auth.account.accountId)
        : undefined;
      response.setHeader("cache-control", "no-store");
      sendJson(response, 200, {
        schemaVersion: uiPreferences
          ? "netgrid-account-export-v4"
          : matchStartPreferences
            ? statistics
              ? "netgrid-account-export-v3"
              : "netgrid-account-export-v2"
            : statistics
              ? "netgrid-account-export-v2"
              : "netgrid-account-export-v1",
        exportedAt: new Date().toISOString(),
        account,
        decks: decks.decks.map(accountDeckPublicView),
        ...(statistics ? { statistics } : {}),
        ...(uiPreferences ? { uiPreferences } : {}),
        ...(matchStartPreferences
          ? { matchStartPreferences: matchStartPreferences.preferences }
          : {}),
      });
      return;
    }

    if (url.pathname === "/api/account" && request.method === "DELETE") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const body = await readJson(request);
      const deleted = await accountAuth.deleteAccount({
        accountId: auth.account.accountId,
        currentPassword:
          typeof body.currentPassword === "string" ? body.currentPassword : "",
      });
      if (!deleted)
        return sendJson(response, 401, accountInvalidCredentialsPayload());
      beta?.evict(auth.account.accountId, true);
      betaStore.forgetAccount(auth.account.accountId);
      overview.remove(auth.account.accountId);
      await accountDecks.deleteAll(auth.account.accountId);
      await accountMatchStartPreferences?.delete(auth.account.accountId);
      await accountUiPreferences?.delete(auth.account.accountId);
      await accountStatistics?.deleteAccountData(auth.account.accountId);
      await realtime.closeInvalidAccountSockets();
      response.setHeader(
        "set-cookie",
        clearAccountSessionCookie(request, deploymentConfig),
      );
      sendJson(response, 200, { ok: true, accountDeleted: true });
      return;
    }

    if (
      url.pathname === "/api/decks/performance" &&
      request.method === "POST"
    ) {
      response.setHeader("cache-control", "private, no-store");
      if (!accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const body = await readJson(request);
      if (!body || typeof body !== "object")
        throw new AccountDeckError("account_deck_input_invalid");
      const local = deploymentConfig.profile === "local";
      let owner: string | undefined;
      if (body.source === "account" || !local) {
        if (!accountAuth)
          return sendJson(response, 503, accountDecksUnavailablePayload());
        const auth = await ensureAccountAuthenticated(
          response,
          request,
          accountAuth,
        );
        if (!auth) return;
        owner = auth.account.accountId;
      }
      const deck = await resolvePerformanceDeck(
        body,
        accountDecks,
        local,
        owner,
      );
      try {
        const path =
          local && process.env.NETGRID_RUNTIME_PROFILE !== "release"
            ? localPerformanceDatabasePath()
            : releasePerformanceDatabasePath(resolveConfiguredMatchSqlitePath());
        return sendJson(response, 200, readDeckPerformance(path, deck));
      } catch (error) {
        if (error instanceof AccountDeckError) throw error;
        reportPerformanceFailure(error);
        return sendJson(response, 503, {
          error: {
            code: "deck_performance_unavailable",
            message: "Deckmessungen konnten nicht gelesen werden.",
          },
        });
      }
    }

    if (url.pathname === "/api/decks/standards" && request.method === "GET") {
      if (!accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      sendJsonBody(response, 200, accountDecks.standardCatalogJson());
      return;
    }

    const standardSnapshotRoute =
      /^\/api\/decks\/standards\/([^/]+)\/snapshot$/.exec(url.pathname);
    if (standardSnapshotRoute && request.method === "POST") {
      if (!accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      sendJson(response, 200, {
        snapshot: accountDecks.standardSnapshot(
          decodeURIComponent(standardSnapshotRoute[1] ?? ""),
        ),
      });
      return;
    }

    // Private preparation only: authenticate account and CSRF before parsing
    // or returning any pool content. The existing account cookie is the sole
    // owner binding; request account IDs/participant slots confer no access.
    const proposalRoute=/^\/api\/account\/sealed\/proposals(?:\/([^/]+))?(?:\/(accept|withdraw))?$/.exec(url.pathname);
    if(proposalRoute) {
      response.setHeader("cache-control","no-store");
      if(!accountAuth||!sealedSessions) return sendJson(response,503,{error:{code:"sealed_unavailable"}});
      const auth=request.method==="GET"?await ensureAccountAuthenticated(response,request,accountAuth):
        await ensureAccountMutationAccess(response,request,deploymentConfig,accountAuth);
      if(!auth)return;
      const owner=auth.account.accountId;
      syncSealedEncounterPolicy(service,sealedSessions);
      await finalizeDueEncounters?.();
      const id=proposalRoute[1]?decodeURIComponent(proposalRoute[1]):undefined;
      if(request.method==="GET"&&!id) return sendJson(response,200,{proposals:sealedSessions.listPvpProposals(owner)});
      if(request.method==="GET"&&id&&!proposalRoute[2]) return sendJson(response,200,{proposal:sealedSessions.getPvpProposal(owner,id)});
      if(request.method==="POST") {
        const body=await readJson(request);
        if(id&&proposalRoute[2]==="withdraw") {
          sealedExactKeys(body,[]);
          sealedSessions.withdrawPvp(owner,id);
          return sendJson(response,200,{withdrawn:true});
        }
        sealedExactKeys(body,id?["recipe","initialSide","buildSettings"]:["requestId","recipe","initialSide","buildSettings"]);
        if(body.initialSide!=="runner"&&body.initialSide!=="corp"&&body.initialSide!=="random")
          throw new SealedSessionError("sealed_request_invalid");
        const recipe=sealedRecipeFromBody(body.recipe);
        if(id&&proposalRoute[2]==="accept") return sendJson(response,201,{session:sealedSessions.acceptPvp(owner,id,recipe,body.initialSide,body.buildSettings as SealedBuildSettingsRequest|undefined)});
        if(!id&&typeof body.requestId==="string") return sendJson(response,201,{proposal:sealedSessions.proposePvp(owner,body.requestId,recipe,body.initialSide,body.buildSettings as SealedBuildSettingsRequest|undefined)});
      }
      return sendJson(response,404,{error:{code:"sealed_session_not_found"}});
    }
    const sealedRoute =
      /^\/api\/account\/sealed(?:\/([^/]+))?(?:\/(drafts|register|build|next))?(?:\/([^/]+))?$/.exec(
        url.pathname,
      );
    if (sealedRoute) {
      response.setHeader("cache-control", "no-store");
      if (!accountAuth || !sealedSessions)
        return sendJson(response, 503, {
          error: {
            code: "sealed_unavailable",
            message: "Sealed ist nicht verfügbar.",
          },
        });
      const auth =
        request.method === "GET"
          ? await ensureAccountAuthenticated(response, request, accountAuth)
          : await ensureAccountMutationAccess(
              response,
              request,
              deploymentConfig,
              accountAuth,
            );
      if (!auth) return;
      const owner = auth.account.accountId;
      syncSealedEncounterPolicy(service,sealedSessions);
      await finalizeDueEncounters?.();
      const sessionId = sealedRoute[1]
        ? decodeURIComponent(sealedRoute[1])
        : undefined;
      const action = sealedRoute[2],
        draftId = sealedRoute[3] ? decodeURIComponent(sealedRoute[3]) : undefined;
      // Only an authenticated owner can refresh a round. A native completed
      // predecessor, not a client-provided match id, opens the next phase.
      const refreshOwnedRound = async (id:string) => {
        let own=sealedSessions.get(owner,id);
        if(own.build&&own.matchId) {
          await service.syncSealedRound(id,own.matchId);
          own=sealedSessions.get(owner,id);
          if(own.build?.cancelAgreed&&own.build.previousMatchId) {
            await service.cancelSealedRound(id,own.build.previousMatchId);
            own=sealedSessions.get(owner,id);
          }
          if(own.build?.postponeAgreed&&!own.build.postponed&&own.build.previousMatchId) {
            await service.setSealedPostponed(id,own.build.previousMatchId,true);
            own=sealedSessions.get(owner,id);
          }
        }
        return own;
      };
      if (request.method === "GET" && !sessionId && !action && !draftId) {
        const list=sealedSessions.list(owner);
        for(const entry of list) if(entry.build&&entry.matchId) {
          try {await refreshOwnedRound(entry.sessionId);}
          catch(error) {
            if(!(error instanceof SealedSessionError)||!["sealed_session_not_found","encounter_expired"].includes(error.code))throw error;
          }
        }
        return sendJson(response, 200, { sessions: sealedSessions.list(owner) });
      }
      if (request.method === "GET" && sessionId && !action && !draftId)
        return sendJson(response, 200, {session:await refreshOwnedRound(sessionId)});
      if (request.method==="POST" && sessionId && action==="build" && !draftId) {
        const body=await readJson(request);
        sealedExactKeys(body,["action","draftId","expectedVersion","minutes","side","readyId"]);
        const before=await refreshOwnedRound(sessionId);
        if(body.action==="begin"&&before.build?.settings.timing==="sync"&&before.build.state==="waiting") {
          const encounter=sealedSessions.encounters.load(sessionId,Date.parse(service.serverTime()));
          if(!encounter||!encounter.accountIds.includes(owner))throw new SealedSessionError("sealed_request_invalid");
          const ids=[...encounter.accountIds].sort(), target=before.build.previousMatchId??sessionId;
          if(ids.length===1)return sendJson(response,200,{session:sealedSessions.beginTogether(owner,sessionId,before.build.previousMatchId??null)});
          const release=realtime.lockResumeAccounts(ids);
          if(!release)return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_busy"})});
          releaseAccountOperation=release;
          const consent=await realtime.confirmEncounter("sealed-build:"+target,JSON.stringify([sessionId,before.build.phase,before.build.settings]),owner,auth.session.sessionId,body.readyId,ids,target);
          if(consent==="offline")return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_offline"})});
          if(consent==="pending")return sendJson(response,202,{session:before,awaitingPeer:true});
          const sockets=await Promise.all(ids.map(id=>realtime.probeAccountSocket(id,target)));
          const current=await Promise.all(ids.map(id=>realtime.readyAccountSocket(id,target)));
          if(!current.every((socket,index)=>socket!==undefined&&socket===sockets[index]))
            return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_offline"})});
          return sendJson(response,200,{session:sealedSessions.beginTogether(owner,sessionId,before.build.previousMatchId??null)});
        }
        const {readyId:_readyId,...buildAction}=body;
        let session=sealedSessions.updateBuild(owner,sessionId,buildAction as SealedBuildAction);
        if(body.action==="cancel"&&session.build?.cancelAgreed&&session.build.previousMatchId) {
          if(!await service.cancelSealedRound(sessionId,session.build.previousMatchId))
            return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_unavailable"})});
          return sendJson(response,200,{session:{...session,build:{...session.build,state:"cancelled"}}});
        }
        if(body.action==="postpone"&&session.build?.postponeAgreed&&session.build.previousMatchId) {
          if(!await service.setSealedPostponed(sessionId,session.build.previousMatchId,true))
            return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_unavailable"})});
          session=sealedSessions.get(owner,sessionId);
        }
        return sendJson(response,200,{session});
      }
      if (request.method==="POST" && sessionId && action==="next" && !draftId) {
        if(!accountStatistics) return sendJson(response,503,accountUnavailablePayload());
        if(!checkRateLimit(response,rateLimiter,"lifecycle",request,deploymentConfig,"sealed-next:"+sessionId))return;
        const body=await readJson(request);
        sealedExactKeys(body,["readyId"]);
        const own=await refreshOwnedRound(sessionId);
        if(!own.build||!own.matchId||own.build.settings.matchFormat==="rules_match")
          throw new SealedSessionError("sealed_request_invalid");
        // Current ledger may already point to a successor after a committed
        // response was lost; previousMatchId remains its immutable build key.
        const currentMatch=await service.overviewMatchRecord(own.matchId);
        const currentRetry=currentMatch?.match.status==="cancelled"&&currentMatch.lifecycleResult?.reason==="ai_failure"&&currentMatch.match.series?.status==="between_games";
        const matchId=currentRetry?own.matchId:own.build.previousMatchId??own.matchId;
        const previous=await service.overviewMatchRecord(matchId);
        if(!previous||previous.privateSealedSolo?.sessionId!==sessionId||!previous.match.series)
          throw new SealedSessionError("sealed_request_invalid");
        const technicalRetry=previous.match.status==="cancelled"&&previous.lifecycleResult?.reason==="ai_failure";
        if(!technicalRetry&&!(own.build.phase==="between"&&own.build.state==="frozen"))
          throw new SealedSessionError("sealed_pvp_not_ready");
        const bindings=await accountStatistics.bindingsForMatch(matchId);
        const actor=bindings.find(b=>b.accountId===owner);
        const peer=own.pvp?bindings.find(b=>b.accountId!==owner&&b.participantSlot!==actor?.participantSlot):undefined;
        if(!actor||(own.pvp&&!peer))throw new SealedSessionError("sealed_registration_invalid");
        const ids=[owner,...(peer?[peer.accountId]:[])].sort();
        const reject=(code:string)=>sendJson(response,409,{error:apiUserErrorPayload({code})});
        const release=realtime.lockResumeAccounts(ids);
        if(!release)return reject("match_resume_busy");
        releaseAccountOperation=release;
        if(beta) {
          const unlocks:(()=>void)[]=[];
          releaseBetaOperation=()=>{for(const unlock of unlocks.reverse())unlock();};
          for(const id of ids){beta.assertSeat(id,matchId,true);unlocks.push(beta.lock(id));}
        }
        // Check fresh authenticated socket consent for this exact completed
        // round. Frozen selections cannot change until the successor commits.
        let sockets:(WebSocket|undefined)[]=[];
        if(peer) {
          const version=JSON.stringify([sessionId,matchId,previous.match.series.gameNumber,technicalRetry]);
          const consent=await realtime.confirmEncounter("sealed-next:"+matchId,version,owner,auth.session.sessionId,body.readyId,ids,matchId);
          if(consent==="offline")return reject("match_resume_offline");
          if(consent==="pending")return sendJson(response,202,{awaitingPeer:true});
          sockets=await Promise.all(ids.map(id=>realtime.probeAccountSocket(id,matchId)));
          if(sockets.some(socket=>!socket))return reject("match_resume_offline");
        }
        // A retry of an already-created successor may renew its own tokens;
        // it must not be mistaken for a competing active match.
        const latest=await service.overviewMatchRecord(matchId);
        const except=latest?.match.series?.nextMatchId??matchId;
        for(const id of ids)if(await localAccountActiveLimitReached(service,accountStatistics,id,except,true))
          return reject("match_active");
        if(peer) {
          const currentSockets=await Promise.all(ids.map(id=>realtime.readyAccountSocket(id,matchId)));
          if(!currentSockets.every((socket,index)=>socket!==undefined&&socket===sockets[index]))
            return reject("match_resume_offline");
        }
        const next=await service.startNextSealedSeriesGame(matchId,{participantSlot:actor.participantSlot});
        if("error" in next)return sendJson(response,409,localeNeutralServiceResult(next));
        if(beta) {
          for(const id of ids)beta.admission.endMatch(id,matchId);
          if(!beta.admission.resumeMatches(ids,next.matchId,betaMatchKind(next.mode,next.matchStatus)))throw new BetaAccessError("beta_play_access_required");
          beta.flush();
        }
        realtime.detachSession(next.matchId,next.hostSide);
        if(peer) {
          const other=await service.rejoinBoundAccountMatch(next.matchId,async()=>peer.participantSlot);
          if("error" in other)throw new SealedSessionError("sealed_registration_invalid");
          realtime.detachSession(next.matchId,other.side);
          realtime.notifyAccountResumed(sockets[ids.indexOf(peer.accountId)]!,localeNeutralServiceResult({...other,resumedBy:next.hostSide,resumedFromMatchId:matchId}) as Extract<ServerWsMessage,{type:"account_match_resumed"}>["payload"]);
        }
        const actorBootstrap=await service.bootstrap(next.matchId,next.hostSide,next.hostSessionToken);
        if("error" in actorBootstrap)throw new SealedSessionError("sealed_registration_invalid");
        return sendJson(response,201,localeNeutralServiceResult({...next,side:next.hostSide,sessionToken:next.hostSessionToken,reconnectToken:next.hostReconnectToken,
          matchVersion:actorBootstrap.matchVersion,playerView:actorBootstrap.playerView,opponentStatus:actorBootstrap.opponentStatus,
          ...(actorBootstrap.playerClock?{playerClock:actorBootstrap.playerClock}:{})}));
      }
      if (
        request.method === "POST" &&
        sessionId === "preview" &&
        !action &&
        !draftId
      ) {
        const body = await readJson(request);
        sealedExactKeys(body, ["recipe"]);
        return sendJson(response, 200, {
          feasibility: sealedSessions.preview(sealedRecipeFromBody(body.recipe)),
        });
      }
      if (request.method === "POST" && !sessionId && !action && !draftId) {
        const body = await readJson(request);
        sealedExactKeys(body, ["requestId", "recipe", "initialSide", "buildSettings"]);
        if (
          typeof body.requestId !== "string" ||
          (body.initialSide !== "corp" &&
            body.initialSide !== "runner" &&
            body.initialSide !== "random")
        )
          throw new SealedSessionError("sealed_request_invalid");
        const build = body.buildSettings as SealedBuildSettingsRequest | undefined;
        if (build?.play?.aiTraceMode === "detailed" && auth.account.role !== "admin")
          throw new SealedSessionError("sealed_request_invalid");
        return sendJson(response, 201, {
          session: sealedSessions.create(
            owner,
            body.requestId,
            sealedRecipeFromBody(body.recipe),
            body.initialSide,
            body.buildSettings as SealedBuildSettingsRequest|undefined,
          ),
        });
      }
      if (sessionId && action === "drafts") {
        if (request.method === "POST" && !draftId) {
          const body = await readJson(request);
          sealedExactKeys(body, ["draft"]);
          return sendJson(response, 201, {
            session: sealedSessions.createDraft(
              owner,
              sessionId,
              body.draft as SealedDraftInput,
            ),
          });
        }
        if (request.method === "PUT" && draftId) {
          const body = await readJson(request);
          sealedExactKeys(body, ["draft", "expectedVersion"]);
          if (typeof body.expectedVersion !== "number")
            throw new SealedSessionError("sealed_request_invalid");
          return sendJson(response, 200, {
            session: sealedSessions.updateDraft(
              owner,
              sessionId,
              draftId,
              body.expectedVersion,
              body.draft as SealedDraftInput,
            ),
          });
        }
        if (request.method === "DELETE" && draftId)
          return sendJson(response, 200, {
            session: sealedSessions.deleteDraft(owner, sessionId, draftId),
          });
      }
      if (
        request.method === "POST" &&
        sessionId &&
        action === "register" &&
        !draftId
      ) {
        const body = await readJson(request);
        sealedExactKeys(body, ["draftId", "expectedVersion"]);
        if (
          typeof body.draftId !== "string" ||
          typeof body.expectedVersion !== "number"
        )
          throw new SealedSessionError("sealed_request_invalid");
        return sendJson(response, 200, {
          session: sealedSessions.register(
            owner,
            sessionId,
            body.draftId,
            body.expectedVersion,
          ),
        });
      }
      return sendJson(response, 404, {
        error: {
          code: "sealed_session_not_found",
          message: "Sealed-Anfrage nicht gefunden.",
        },
      });
    }

    if (url.pathname === "/api/account/decks" && request.method === "GET") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      const listed = await accountDecks.list(auth.account.accountId);
      sendJson(response, 200, {
        decks: listed.decks.map(accountDeckPublicView),
        quota: listed.quota,
      });
      return;
    }

    if (url.pathname === "/api/account/decks" && request.method === "POST") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const body = await readJson(request);
      const created = await accountDecks.create(
        auth.account.accountId,
        accountDeckInputFromBody(body.deck ?? body),
      );
      sendJson(response, 201, {
        deck: accountDeckPublicView(created),
        quota: (await accountDecks.list(auth.account.accountId)).quota,
      });
      return;
    }

    if (
      url.pathname === "/api/account/decks/copy-standard" &&
      request.method === "POST"
    ) {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const body = await readJson(request);
      const copied = await accountDecks.copyStandard(
        auth.account.accountId,
        typeof body.standardDeckId === "string" ? body.standardDeckId : "",
        typeof body.name === "string" ? body.name : undefined,
      );
      sendJson(response, 201, {
        deck: accountDeckPublicView(copied),
        quota: (await accountDecks.list(auth.account.accountId)).quota,
      });
      return;
    }

    const accountDeckSnapshotRoute =
      /^\/api\/account\/decks\/([^/]+)\/snapshot$/.exec(url.pathname);
    if (accountDeckSnapshotRoute && request.method === "POST") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const snapshot = await accountDecks.snapshot(
        auth.account.accountId,
        decodeURIComponent(accountDeckSnapshotRoute[1] ?? ""),
      );
      sendJson(response, 200, { snapshot });
      return;
    }

    const accountDeckRoute = /^\/api\/account\/decks\/([^/]+)$/.exec(
      url.pathname,
    );
    if (accountDeckRoute && request.method === "GET") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      const deck = await accountDecks.get(
        auth.account.accountId,
        decodeURIComponent(accountDeckRoute[1] ?? ""),
      );
      sendJson(response, 200, { deck: accountDeckPublicView(deck) });
      return;
    }

    if (accountDeckRoute && request.method === "PUT") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      const body = await readJson(request);
      const expectedVersion =
        typeof body.expectedVersion === "number" ? body.expectedVersion : 0;
      const deck = await accountDecks.update(
        auth.account.accountId,
        decodeURIComponent(accountDeckRoute[1] ?? ""),
        expectedVersion,
        accountDeckInputFromBody(body.deck ?? body),
      );
      sendJson(response, 200, { deck: accountDeckPublicView(deck) });
      return;
    }

    if (accountDeckRoute && request.method === "DELETE") {
      if (!accountAuth || !accountDecks)
        return sendJson(response, 503, accountDecksUnavailablePayload());
      const auth = await ensureAccountMutationAccess(
        response,
        request,
        deploymentConfig,
        accountAuth,
      );
      if (!auth) return;
      await accountDecks.delete(
        auth.account.accountId,
        decodeURIComponent(accountDeckRoute[1] ?? ""),
      );
      sendJson(response, 200, {
        ok: true,
        quota: (await accountDecks.list(auth.account.accountId)).quota,
      });
      return;
    }

    const maintenancePath = url.pathname.startsWith(
      "/api/storage/maintenance/",
    );
    const accountOnly =
      deploymentConfig.profile === "private_internet" &&
      deploymentConfig.maintenanceBaseUrl === deploymentConfig.webBaseUrl;
    const adminProbe = url.pathname === "/api/account/admin/maintenance";
    let maintenanceViaAccount = false;
    if (maintenancePath || adminProbe) {
      response.setHeader("cache-control", "no-store");
      const token = accountSessionToken(request);
      const auth =
        token && accountAuth
          ? await accountAuth.authenticateSession(token)
          : undefined;
      if (
        accountOnly ||
        adminProbe ||
        (isLocalProductProfile(deploymentConfig) &&
          auth?.ok &&
          auth.account.role === "admin" &&
          auth.session.authStrength === "password" &&
          !maintenanceSessionToken(request))
      ) {
        if (!ensureMaintenanceTransport(response, request, deploymentConfig))
          return;
        if (!accountAuth)
          return sendJson(response, 503, accountUnavailablePayload());
        if (!auth?.ok || !token)
          return sendJson(response, 401, accountAuthRequiredPayload());
        if (
          auth.account.role !== "admin" ||
          auth.session.authStrength !== "password"
        )
          return sendJson(response, 403, accountRequestRejectedPayload());
        if (adminProbe && request.method === "GET")
          return sendJson(response, 200, { ok: true });
        if (request.method !== "GET") {
          if (!ensureMaintenanceOrigin(response, request, deploymentConfig))
            return;
          const csrf = firstHeaderValue(request.headers["x-netgrid-csrf"]);
          if (!csrf || !(await accountAuth.verifyCsrf(token, csrf)))
            return sendJson(response, 403, maintenanceRequestRejectedPayload());
        }
        if (
          url.pathname === "/api/storage/maintenance/auth/session" &&
          request.method === "GET"
        ) {
          const csrfToken = await accountAuth.sessions.restoreCsrfToken(token);
          if (!csrfToken)
            return sendJson(response, 401, accountAuthRequiredPayload());
          return sendJson(response, 200, {
            session: auth.session,
            csrfToken,
            accountAdmin: true,
            loginName: auth.account.loginName,
            internet: accountOnly,
          });
        }
        if (
          url.pathname === "/api/storage/maintenance/auth/reauthenticate" &&
          request.method === "POST"
        ) {
          if (
            !checkRateLimit(
              response,
              rateLimiter,
              "token_probe",
              request,
              deploymentConfig,
              "storage-maintenance-reauthenticate",
            )
          )
            return;
          const body = await readJson(request);
          if (
            typeof body.password !== "string" ||
            !(await accountAuth.confirmMaintenance(token, body.password))
          )
            return sendJson(response, 403, maintenanceAuthInvalidPayload());
          return sendJson(response, 200, { ok: true });
        }
        if (url.pathname.startsWith("/api/storage/maintenance/auth/"))
          return sendJson(response, 403, maintenanceRequestRejectedPayload());
        if (
          isSensitiveMaintenanceOperation(url.pathname, request.method) &&
          !accountAuth.consumeMaintenanceConfirmation(auth.session.sessionId)
        )
          return sendJson(
            response,
            403,
            maintenanceReauthenticationRequiredPayload(),
          );
        maintenanceViaAccount = true;
      }
    }

    if (
      url.pathname === "/api/storage/maintenance/auth/login" &&
      request.method === "POST"
    ) {
      if (
        !ensureMaintenanceTransport(response, request, deploymentConfig) ||
        !ensureMaintenanceOrigin(response, request, deploymentConfig)
      )
        return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "storage-maintenance-login",
        )
      )
        return;
      if (!(await maintenanceAuth.isInitialized())) {
        sendJson(response, 503, maintenanceAuthUninitializedPayload());
        return;
      }
      const body = await readJson(request);
      const created = await maintenanceAuth.createSession(
        typeof body.password === "string" ? body.password : "",
      );
      if (!created) {
        sendJson(response, 401, maintenanceAuthInvalidPayload());
        return;
      }
      response.setHeader(
        "set-cookie",
        maintenanceSessionCookie(
          created.sessionToken,
          request,
          deploymentConfig,
        ),
      );
      sendJson(response, 200, {
        session: created.session,
        csrfToken: created.csrfToken,
      });
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/auth/session" &&
      request.method === "GET"
    ) {
      if (!ensureMaintenanceTransport(response, request, deploymentConfig))
        return;
      if (!(await maintenanceAuth.isInitialized())) {
        sendJson(response, 503, maintenanceAuthUninitializedPayload());
        return;
      }
      const sessionToken = maintenanceSessionToken(request);
      const auth = await maintenanceAuth.authenticateSession(sessionToken);
      if (!auth.ok) {
        sendJson(response, 401, maintenanceAuthRequiredPayload());
        return;
      }
      const csrfToken = await maintenanceAuth.rotateCsrfToken(sessionToken);
      if (!csrfToken) {
        sendJson(response, 401, maintenanceAuthRequiredPayload());
        return;
      }
      sendJson(response, 200, { session: auth.session, csrfToken });
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/auth/logout" &&
      request.method === "POST"
    ) {
      if (
        !(await ensureMaintenanceMutationAccess(
          response,
          request,
          deploymentConfig,
          maintenanceAuth,
        ))
      )
        return;
      maintenanceAuth.revokeSession(maintenanceSessionToken(request));
      response.setHeader(
        "set-cookie",
        clearMaintenanceSessionCookie(request, deploymentConfig),
      );
      sendJson(response, 200, { ok: true });
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/auth/reauthenticate" &&
      request.method === "POST"
    ) {
      if (
        !(await ensureMaintenanceMutationAccess(
          response,
          request,
          deploymentConfig,
          maintenanceAuth,
        ))
      )
        return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "storage-maintenance-reauthenticate",
        )
      )
        return;
      const body = await readJson(request);
      const result = await maintenanceAuth.reauthenticateSession(
        maintenanceSessionToken(request),
        typeof body.password === "string" ? body.password : "",
      );
      if (!result.ok) {
        sendJson(response, 401, maintenanceAuthInvalidPayload());
        return;
      }
      sendJson(response, 200, { session: result.session });
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/auth/password" &&
      request.method === "POST"
    ) {
      if (
        !(await ensureMaintenanceMutationAccess(
          response,
          request,
          deploymentConfig,
          maintenanceAuth,
        ))
      )
        return;
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "storage-maintenance-password-change",
        )
      )
        return;
      const body = await readJson(request);
      let changed: boolean;
      try {
        changed = await maintenanceAuth.changePassword(
          maintenanceSessionToken(request),
          typeof body.currentPassword === "string" ? body.currentPassword : "",
          typeof body.newPassword === "string" ? body.newPassword : "",
        );
      } catch (error) {
        const code = error instanceof Error ? error.message : "";
        if (
          code === "maintenance_password_too_short" ||
          code === "maintenance_password_too_long"
        ) {
          sendJson(response, 400, {
            error: {
              code,
              message:
                "Das neue Maintenance-Passwort erfüllt die Längenanforderungen nicht.",
            },
          });
          return;
        }
        throw error;
      }
      if (!changed) {
        sendJson(response, 401, maintenanceAuthInvalidPayload());
        return;
      }
      response.setHeader(
        "set-cookie",
        clearMaintenanceSessionCookie(request, deploymentConfig),
      );
      sendJson(response, 200, { ok: true, sessionsRevoked: true });
      return;
    }

    if (maintenancePath && !maintenanceViaAccount) {
      const authenticated =
        mayAccessLocalReadOnlyAnalysisWithoutMaintenanceAuth(
          request,
          url.pathname,
          deploymentConfig,
        )
          ? true
          : request.method === "GET"
            ? await ensureMaintenanceAuthenticated(
                response,
                request,
                deploymentConfig,
                maintenanceAuth,
              )
            : await ensureMaintenanceMutationAccess(
                response,
                request,
                deploymentConfig,
                maintenanceAuth,
              );
      if (!authenticated) return;
      if (
        isSensitiveMaintenanceOperation(url.pathname, request.method) &&
        !(await maintenanceAuth.consumeReauthentication(
          maintenanceSessionToken(request),
        ))
      ) {
        sendJson(response, 403, maintenanceReauthenticationRequiredPayload());
        return;
      }
    }

    if (url.pathname === "/api/storage/maintenance/beta-announcement") {
      if (request.method === "POST")
        updateBetaAnnouncement(betaStore, overview, await readJson(request));
      else if (request.method !== "GET")
        return sendJson(response, 405, { error: { code: "bad_request" } });
      return sendJson(response, 200, {
        settings: betaAnnouncementSettings(betaStore),
      });
    }
    if (
      url.pathname.startsWith(`${CARD_IMAGE_MAINTENANCE_API_PREFIX}/`) &&
      !ensureLocalCardImageMaintenanceAccess(
        response,
        request,
        deploymentConfig,
      )
    )
      return;

    if (
      url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/capabilities` &&
      request.method === "GET"
    ) {
      sendJson(response, 200, cardImageMaintenance.capabilities());
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/accounts/access-policy" &&
      request.method === "GET"
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !accountOnly &&
        !ensureLocalAccountPolicyMaintenanceAccess(
          response,
          request,
          deploymentConfig,
        )
      )
        return;
      response.setHeader("cache-control", "no-store");
      sendJson(response, 200, {
        policy: await accountAuth.accessPolicy(),
        ...(invitationMailer ? { invitationMailEnabled: true } : {}),
        accounts: await accountAuth.listAccountsForMaintenance(),
        publicOverviewEnabled: true,
      });
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/accounts/access-policy" &&
      request.method === "POST"
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !ensureLocalAccountPolicyMaintenanceAccess(
          response,
          request,
          deploymentConfig,
        )
      )
        return;
      const body = await readJson(request);
      try {
        const mode = body.mode;
        if (mode !== "simple" && mode !== "protected")
          throw new Error("account_access_mode_invalid");
        const credentials = Array.isArray(body.credentials)
          ? body.credentials.map((entry) => {
              const value =
                entry && typeof entry === "object"
                  ? (entry as Record<string, unknown>)
                  : {};
              return {
                accountId:
                  typeof value.accountId === "string" ? value.accountId : "",
                password:
                  typeof value.password === "string" ? value.password : "",
              };
            })
          : undefined;
        sendJson(
          response,
          200,
          await accountAuth.changeLocalAccessMode({
            mode,
            ...(credentials ? { credentials } : {}),
          }),
        );
      } catch (error) {
        return sendAccountPolicyError(response, error);
      }
      return;
    }

    const maintenanceAccountPasswordRoute =
      /^\/api\/storage\/maintenance\/accounts\/([^/]+)\/password$/.exec(
        url.pathname,
      );
    if (maintenanceAccountPasswordRoute && request.method === "POST") {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        !ensureLocalAccountPolicyMaintenanceAccess(
          response,
          request,
          deploymentConfig,
        )
      )
        return;
      const body = await readJson(request);
      try {
        const changed = await accountAuth.resetProtectedAccountPassword({
          accountId: decodeURIComponent(
            maintenanceAccountPasswordRoute[1] ?? "",
          ),
          newPassword:
            typeof body.newPassword === "string" ? body.newPassword : "",
        });
        if (!changed)
          return sendJson(response, 404, accountFlowUnavailablePayload());
        sendJson(response, 200, { ok: true, sessionsRevoked: true });
      } catch (error) {
        return sendAccountPolicyError(response, error);
      }
      return;
    }

    if (
      url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/inventory` &&
      request.method === "GET"
    ) {
      sendJson(response, 200, await cardImageMaintenance.inventory());
      return;
    }

    if (
      url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/inbox` &&
      request.method === "GET"
    ) {
      sendJson(response, 200, await cardImageMaintenance.inbox());
      return;
    }

    if (
      url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/inbox/mappings` &&
      request.method === "POST"
    ) {
      const body = await readJson(request);
      if (typeof body.fileName !== "string" || typeof body.content !== "string")
        throw new CardImageMaintenanceError(
          "card_image_job_input_invalid",
          "Die hochgeladene Zuordnungsdatei ist ungültig.",
        );
      sendJson(
        response,
        201,
        await cardImageMaintenance.uploadMapping(body.fileName, body.content),
      );
      return;
    }

    if (
      url.pathname ===
        `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/inbox/package-archives` &&
      request.method === "POST"
    ) {
      const fileName = url.searchParams.get("fileName");
      if (!fileName)
        throw new CardImageMaintenanceError(
          "card_image_job_input_invalid",
          "Der ZIP-Paketupload ist unvollständig.",
        );
      sendJson(
        response,
        201,
        await cardImageMaintenance.uploadPackageArchive(fileName, request),
      );
      return;
    }

    if (
      url.pathname ===
        `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/inbox/package-files` &&
      request.method === "POST"
    ) {
      const packageName = url.searchParams.get("package");
      const relativeFilePath = url.searchParams.get("path");
      if (!packageName || !relativeFilePath)
        throw new CardImageMaintenanceError(
          "card_image_job_input_invalid",
          "Der Paketupload ist unvollständig.",
        );
      sendJson(
        response,
        201,
        await cardImageMaintenance.uploadPackageFile(
          packageName,
          relativeFilePath,
          await readBinary(request, 50 * 1024 * 1024),
        ),
      );
      return;
    }

    if (
      url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/template` &&
      request.method === "GET"
    ) {
      const profileId = cardImageTemplateProfile(
        url.searchParams.get("profile"),
      );
      if (!profileId) {
        sendJson(response, 400, {
          error: {
            code: "card_image_profile_invalid",
            message: "Das angeforderte Kartenbildprofil ist ungültig.",
          },
        });
        return;
      }
      const template = cardImageMaintenance.mappingTemplate(profileId);
      sendCsv(response, template.content, template.fileName);
      return;
    }

    if (
      (url.pathname ===
        `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/imports/preview` ||
        url.pathname ===
          `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/imports/apply`) &&
      request.method === "POST"
    ) {
      const kind: "mapping_preview" | "mapping_import" = url.pathname.endsWith(
        "/preview",
      )
        ? "mapping_preview"
        : "mapping_import";
      const body = await readJson(request);
      const job = cardImageMaintenance.startMappingJob(
        cardImageMappingJobInput(body, kind),
      );
      sendJson(response, 202, { job });
      return;
    }

    if (
      (url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/packs/preview` ||
        url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/packs/import` ||
        url.pathname === `${CARD_IMAGE_MAINTENANCE_API_PREFIX}/packs/build`) &&
      request.method === "POST"
    ) {
      const body = await readJson(request);
      const job = cardImageMaintenance.startPackJob(
        cardImagePackJobInput(body, url.pathname),
      );
      sendJson(response, 202, { job });
      return;
    }

    const cardImageJobRoute = url.pathname.match(
      CARD_IMAGE_MAINTENANCE_JOB_ROUTE,
    );
    if (cardImageJobRoute && request.method === "GET") {
      sendJson(response, 200, {
        job: cardImageMaintenance.job(cardImageJobRoute[1] ?? ""),
      });
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/summary" &&
      request.method === "GET"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "storage-maintenance-summary",
        )
      )
        return;
      const summary = await service.storageMaintenanceSummary();
      if (!summary) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      sendJson(response, 200, summary);
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/matches" &&
      request.method === "GET"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "storage-maintenance-matches",
        )
      )
        return;
      const matches = await service.storageMaintenanceMatches(
        maintenanceFiltersFromSearch(url.searchParams),
      );
      if (!matches) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      sendJson(response, 200, { matches });
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/ai-decision-traces/matches" &&
      request.method === "GET"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "storage-maintenance-ai-trace-matches",
        )
      )
        return;
      const matches = await service.storageMaintenanceAiDecisionTraceMatches();
      if (!matches) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      sendJson(response, 200, { matches });
      return;
    }

    const maintenanceAiTraceEnableRoute =
      /^\/api\/storage\/maintenance\/ai-decision-traces\/matches\/([^/]+)\/enable$/.exec(
        url.pathname,
      );
    if (maintenanceAiTraceEnableRoute && request.method === "POST") {
      const matchId = decodeURIComponent(
        maintenanceAiTraceEnableRoute[1] ?? "",
      );
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          `storage-maintenance-ai-trace-enable:${matchId}`,
        )
      )
        return;
      const body = await readJson(request);
      const mode = body.mode === "summary" ? "summary" : "detailed";
      try {
        const match = await service.enableStorageMaintenanceAiDecisionTrace(
          matchId,
          mode,
        );
        if (!match) {
          sendJson(response, 404, {
            error: {
              code: "not_found",
              message:
                "Diese Wartungsansicht hat keine Daten für dieses Match.",
            },
          });
          return;
        }
        sendJson(response, 200, { match });
      } catch (error) {
        sendJson(response, 409, { error: publicTraceActivationError(error) });
      }
      return;
    }

    const maintenanceAiTraceIndexRoute =
      /^\/api\/storage\/maintenance\/ai-decision-traces\/matches\/([^/]+)$/.exec(
        url.pathname,
      );
    if (maintenanceAiTraceIndexRoute && request.method === "GET") {
      const matchId = decodeURIComponent(maintenanceAiTraceIndexRoute[1] ?? "");
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `storage-maintenance-ai-trace-index:${matchId}`,
        )
      )
        return;
      const afterDecisionIndex = numberParam(
        url.searchParams.get("afterDecisionIndex"),
      );
      const traces = await service.storageMaintenanceAiDecisionTraceIndex(
        matchId,
        afterDecisionIndex === undefined ? undefined : { afterDecisionIndex },
      );
      if (!traces) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      sendJson(response, 200, { traces });
      return;
    }

    const maintenanceAiTraceDetailRoute =
      MAINTENANCE_AI_TRACE_DETAIL_ROUTE.exec(url.pathname);
    if (maintenanceAiTraceDetailRoute && request.method === "GET") {
      const matchId = decodeURIComponent(
        maintenanceAiTraceDetailRoute[1] ?? "",
      );
      const decisionIndex = Number(maintenanceAiTraceDetailRoute[2]);
      if (!Number.isSafeInteger(decisionIndex)) {
        sendJson(response, 400, {
          error: {
            code: "invalid_decision_index",
            message: "Die KI-Entscheidungsnummer ist ungültig.",
          },
        });
        return;
      }
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `storage-maintenance-ai-trace-detail:${matchId}`,
        )
      )
        return;
      const trace = await service.storageMaintenanceAiDecisionTraceDetail(
        matchId,
        decisionIndex,
      );
      if (!trace) {
        sendJson(response, 404, {
          error: {
            code: "not_found",
            message: "Diese Wartungsansicht hat keinen KI-Trace für diese ID.",
          },
        });
        return;
      }
      sendJson(response, 200, trace);
      return;
    }

    const privateReplayProofRoute =
      /^\/api\/storage\/maintenance\/matches\/([^/]+)\/private-replay-proof$/.exec(
        url.pathname,
      );
    if (privateReplayProofRoute && request.method === "GET") {
      if (
        !isLocalProductProfile(deploymentConfig) ||
        !isMaintenanceClientAddressAllowed(request.socket.remoteAddress)
      ) {
        sendJson(response, 403, {
          error: { code: "private_replay_proof_local_only" },
        });
        return;
      }
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `storage-private-replay-proof:${privateReplayProofRoute[1]}`,
        )
      )
        return;
      const proof = await service.storageMaintenancePrivateReplayProof(
        decodeURIComponent(privateReplayProofRoute[1] ?? ""),
      );
      response.setHeader("cache-control", "no-store");
      sendJson(
        response,
        !proof ? 404 : proof.status === "available" ? 200 : 409,
        proof ?? { error: { code: "not_found" } },
      );
      return;
    }

    const currentAiInputRoute =
      /^\/api\/storage\/maintenance\/analysis\/matches\/([^/]+)\/current-ai-input$/.exec(
        url.pathname,
      );
    if (currentAiInputRoute && request.method === "GET") {
      const matchId = decodeURIComponent(currentAiInputRoute[1] ?? "");
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `storage-current-ai-input:${matchId}`,
        )
      )
        return;
      const context = await service.storageMaintenanceCurrentAiInput(matchId);
      sendJson(
        response,
        context ? 200 : 404,
        context ?? { error: { code: "not_found" } },
      );
      return;
    }

    const maintenanceAnalysisRoute = MAINTENANCE_ANALYSIS_BUNDLE_ROUTE.exec(
      url.pathname,
    );
    if (maintenanceAnalysisRoute && request.method === "GET") {
      const matchId = decodeURIComponent(maintenanceAnalysisRoute[1] ?? "");
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `storage-maintenance-analysis:${matchId}`,
        )
      )
        return;
      const bundle = await service.storageMaintenanceMatchAnalysis(
        matchId,
        maintenanceAnalysisFiltersFromSearch(url.searchParams),
      );
      if (!bundle) {
        sendJson(response, 404, {
          error: {
            code: "not_found",
            message: "Diese Analyseansicht hat keine Daten für dieses Match.",
          },
        });
        return;
      }
      sendJson(response, 200, bundle);
      return;
    }

    const maintenanceDecisionAnalysisRoute =
      MAINTENANCE_DECISION_ANALYSIS_ROUTE.exec(url.pathname);
    if (maintenanceDecisionAnalysisRoute && request.method === "GET") {
      const matchId = decodeURIComponent(
        maintenanceDecisionAnalysisRoute[1] ?? "",
      );
      const decisionIndex = Number(maintenanceDecisionAnalysisRoute[2]);
      let probeActions: unknown;
      const probeText = url.searchParams.get("probeActions");
      if (probeText !== null) {
        if (probeText.length > 16384) {
          sendJson(response, 400, {
            error: {
              code: "engine_probe_request_invalid",
              message: "Die Gegenprobe ist zu groß.",
            },
          });
          return;
        }
        try {
          probeActions = JSON.parse(probeText);
        } catch {
          sendJson(response, 400, {
            error: {
              code: "engine_probe_request_invalid",
              message: "Die Gegenprobe enthält keine gültige Aktionsliste.",
            },
          });
          return;
        }
      }
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `storage-maintenance-decision-analysis:${matchId}:${decisionIndex}`,
        )
      )
        return;
      const context = await service.storageMaintenanceDecisionAnalysis(
        matchId,
        decisionIndex,
        probeActions,
      );
      if (!context) {
        sendJson(response, 404, {
          error: {
            code: "not_found",
            message:
              "Diese Analyseansicht hat keine Entscheidung für diesen Match-Kontext.",
          },
        });
        return;
      }
      sendJson(response, 200, context);
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/cleanup/preview" &&
      request.method === "POST"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          "storage-maintenance-cleanup-preview",
        )
      )
        return;
      const body = await readJson(request);
      const preview = await service.storageMaintenanceCleanupPreview(
        maintenanceCleanupFiltersFromBody(body),
      );
      if (!preview) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      sendJson(response, 200, preview);
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/cleanup/apply" &&
      request.method === "POST"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          "storage-maintenance-cleanup-apply",
        )
      )
        return;
      const body = await readJson(request);
      const input = maintenanceCleanupApplyFromBody(body);
      if (!input) {
        sendJson(response, 400, {
          error: {
            code: "cleanup_request_invalid",
            message: "Cleanup braucht gültige Filter und Preview-ID.",
          },
        });
        return;
      }
      try {
        const result = await service.storageMaintenanceCleanupApply(input);
        if (!result) {
          sendJson(response, 503, maintenanceUnavailablePayload());
          return;
        }
        matchLists.invalidateRemovedMatchLists(result.deletedMatchIds);
        sendJson(response, 200, result);
      } catch (error) {
        const payload = maintenanceCleanupErrorPayload(error);
        sendJson(response, payload.status, {
          error: { code: payload.code, message: payload.message },
        });
      }
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/cleanup/policy" &&
      request.method === "GET"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "storage-maintenance-cleanup-policy",
        )
      )
        return;
      const policy = await service.storageMaintenanceCleanupPolicy();
      if (!policy) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      sendJson(response, 200, policy);
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/cleanup/policy" &&
      request.method === "POST"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          "storage-maintenance-cleanup-policy-update",
        )
      )
        return;
      const body = await readJson(request);
      if (typeof body.enabled !== "boolean") {
        sendJson(response, 400, {
          error: {
            code: "cleanup_policy_invalid",
            message:
              "Der Aktivierungsstatus der automatischen Bereinigung fehlt oder ist ungültig.",
          },
        });
        return;
      }
      const policy = await service.setStorageMaintenanceCleanupPolicy(
        maintenanceCleanupPolicyFromBody(body),
      );
      if (!policy) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      sendJson(response, 200, policy);
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/cleanup/policy/run" &&
      request.method === "POST"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          "storage-maintenance-cleanup-policy-run",
        )
      )
        return;
      const result = await service.runStorageMaintenanceCleanupPolicy();
      if (!result) {
        sendJson(response, 503, maintenanceUnavailablePayload());
        return;
      }
      matchLists.invalidateRemovedMatchLists(result.applyResult?.deletedMatchIds ?? []);
      sendJson(response, 200, result);
      return;
    }

    if (
      url.pathname === "/api/storage/maintenance/snapshot-compaction/apply" &&
      request.method === "POST"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          "storage-maintenance-snapshot-compaction",
        )
      )
        return;
      try {
        const result = await service.storageMaintenanceCompactSnapshots();
        if (!result) {
          sendJson(response, 503, maintenanceUnavailablePayload());
          return;
        }
        sendJson(response, 200, result);
      } catch (error) {
        const payload = maintenanceCleanupErrorPayload(error);
        sendJson(response, payload.status, {
          error: { code: payload.code, message: payload.message },
        });
      }
      return;
    }

    const maintenanceRetentionRoute =
      /^\/api\/storage\/maintenance\/matches\/([^/]+)\/retention-protection$/.exec(
        url.pathname,
      );
    if (maintenanceRetentionRoute && request.method === "POST") {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          `storage-maintenance-retention:${maintenanceRetentionRoute[1]}`,
        )
      )
        return;
      const body = await readJson(request);
      const matchId = decodeURIComponent(maintenanceRetentionRoute[1] ?? "");
      const detail = await service.storageMaintenanceSetRetentionProtection(
        matchId,
        body.protected === true,
      );
      if (!detail) {
        sendJson(response, 404, {
          error: {
            code: "not_found",
            message: "Diese Wartungsansicht hat keine Daten für dieses Match.",
          },
        });
        return;
      }
      sendJson(response, 200, detail);
      return;
    }

    const maintenanceRecoveryRoute =
      /^\/api\/storage\/maintenance\/matches\/([^/]+)\/recovery-access$/.exec(
        url.pathname,
      );
    if (maintenanceRecoveryRoute && request.method === "POST") {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "lifecycle",
          request,
          deploymentConfig,
          `storage-maintenance-recovery:${maintenanceRecoveryRoute[1]}`,
        )
      )
        return;
      const body = await readMatchUpdate(request);
      const matchId = decodeURIComponent(maintenanceRecoveryRoute[1] ?? "");
      const side = body.side === "corp" ? "corp" : "runner";
      const issued = await service.issueMaintenanceRecoveryAccess(matchId, {
        side,
        ...(typeof body.displayName === "string"
          ? { displayName: body.displayName }
          : {}),
      });
      if (!("error" in issued)) realtime.detachSession(matchId, side);
      sendJson(response, "error" in issued ? 409 : 200, issued);
      return;
    }

    const maintenanceMatchRoute =
      /^\/api\/storage\/maintenance\/matches\/([^/]+)$/.exec(url.pathname);
    if (maintenanceMatchRoute && request.method === "GET") {
      const matchId = decodeURIComponent(maintenanceMatchRoute[1] ?? "");
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `storage-maintenance-match:${matchId}`,
        )
      )
        return;
      const detail = await service.storageMaintenanceMatchDetail(matchId);
      if (!detail) {
        sendJson(response, 404, {
          error: {
            code: "not_found",
            message: "Diese Wartungsansicht hat keine Daten für dieses Match.",
          },
        });
        return;
      }
      sendJson(response, 200, detail);
      return;
    }

    if (request.method === "GET" && url.pathname === "/ops/diagnostics") {
      sendJson(response, 403, redactedDiagnosticsUnavailable());
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/matches/open") {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "matches-open",
        )
      )
        return;
      sendJson(response, 200, { matches: await service.listOpenMatches() });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/public/matches") {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "public-matches",
        )
      )
        return;
      if (beta && !(await ensureBetaSeat(response, request, accountAuth, beta)))
        return;
      await realtime.refreshDueHumanAiPresence();
      response.setHeader("cache-control", "no-store");
      if (url.searchParams.get("view") === "versioned") {
        const result = await matchLists.publicMatchList.read("", matchLists.listPublic);
        return sendJson(response, 200, result.version === url.searchParams.get("version")
          ? { version: result.version, unchanged: true }
          : { version: result.version, matches: result.matches });
      }
      sendJson(response, 200, { matches: await matchLists.listPublic() });
      return;
    }

    const publicSpectatorRoute =
      /^\/api\/public\/matches\/([^/]+)\/spectator$/.exec(url.pathname);
    if (publicSpectatorRoute && request.method === "GET") {
      const matchId = decodeURIComponent(publicSpectatorRoute[1] ?? "");
      const spectator = beta
        ? await ensureBetaSeat(response, request, accountAuth, beta)
        : "local";
      if (!spectator) return;
      // Players behind one connection watch the same game independently.
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "account_read",
          request,
          deploymentConfig,
          `public-spectator:${matchId}:${spectator}`,
        )
      )
        return;
      await realtime.refreshDueHumanAiPresence();
      const { version, response: result } = await matchLists.spectators.read(
        matchId,
        `${matchLists.matchRevisionEpoch()}.${matchLists.matchRevisions.get(matchId) ?? 0}`,
        () => service.loadPublicSpectatorView(matchId),
      );
      response.setHeader("cache-control", "no-store");
      if (!result.ok) return sendJson(response, 404, { error: result.error });
      if (result.status === "active") {
        const identity = beta
          ? spectator
          : ((await optionalAccountIdentity(request, accountAuth, undefined))
              ?.accountId ?? betaGuestIdentity(request));
        if (identity) overview.watch(identity, matchId);
      }
      sendJson(response, 200, {
        version,
        ...(url.searchParams.get("version") === version
          ? { status: "unchanged" }
          : result.status !== "active"
            ? {
                status: result.status,
                ...(result.status === "ended" && result.replayAvailable
                  ? { replayAvailable: true as const }
                  : {}),
              }
            : {
                status: "active",
                ...spectatorViewAfter(
                  result.view,
                  url.searchParams.get("after"),
                ),
              }),
      } satisfies ApiSpectatorResponse);
      return;
    }

    if (
      request.method === "GET" &&
      url.pathname === "/api/matches/recent-results"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "matches-recent-results",
        )
      )
        return;
      const limit = Number(url.searchParams.get("limit") ?? 20);
      sendJson(response, 200, {
        results: await service.listRecentGameResults(limit),
      });
      return;
    }

    let betaAccountId: string | undefined;
    let betaMatchMode: MatchMode | undefined;
    const betaGameRoute = /^\/api\/matches\/([^/]+)\/([^/]+)$/.exec(
      url.pathname,
    );
    if (
      beta &&
      ((url.pathname === "/api/matches" && request.method === "POST") ||
        (betaGameRoute && betaGameRoute[2] !== "join-info"))
    ) {
      if (!accountAuth)
        return sendJson(response, 503, accountUnavailablePayload());
      if (
        request.method === "POST" &&
        !ensureAccountOrigin(response, request, deploymentConfig)
      )
        return;
      const auth = await ensureAccountAuthenticated(
        response,
        request,
        accountAuth,
      );
      if (!auth) return;
      if (!accountStatistics)
        return sendJson(response, 503, accountUnavailablePayload());
      betaAccountId = auth.account.accountId;
      const matchId = betaGameRoute
        ? decodeURIComponent(betaGameRoute[1]!)
        : undefined;
      const action = betaGameRoute?.[2];
      const isJoin = action === "join";
      const starts =
        !matchId || isJoin || action === "recreate" || action === "series-next";
      beta.assertSeat(betaAccountId, matchId, starts, url.pathname === "/api/matches");
      if (starts || action === "reconnect") {
        releaseAccountOperation = realtime.lockResumeAccounts([betaAccountId]);
        if(!releaseAccountOperation) return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_busy"})});
        releaseBetaOperation = beta.lock(betaAccountId);
      }
      if (matchId && !isJoin && action !== "join-pin") {
        betaMatchMode = await authenticateBetaMatch(
          service,
          accountStatistics,
          beta,
          betaAccountId,
          matchId,
          request.method === "POST" &&
            (action === "series-next" || action === "recreate"),
          action === "abort" || action === "bootstrap",
        );
      }
    }
    if (!beta && request.method==="POST" && betaGameRoute && ["recreate","series-next","reconnect"].includes(betaGameRoute[2]??"")) {
      const identity=await optionalAccountIdentity(request,accountAuth,accountUiPreferences);
      if(identity) {
        releaseAccountOperation=realtime.lockResumeAccounts([identity.accountId]);
        if(!releaseAccountOperation)return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_busy"})});
        if(await localAccountActiveLimitReached(service,accountStatistics,identity.accountId,decodeURIComponent(betaGameRoute[1]!),betaGameRoute[2]==="reconnect"))return sendJson(response,409,{error:apiUserErrorPayload({code:"match_active"})});
      }
    }
    if (request.method === "POST" && url.pathname === "/api/matches") {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "create_match",
          request,
          deploymentConfig,
          "create",
        )
      )
        return;
      const body = await readJson(request);
      const sealedStart = body.acquisitionMode === "sealed" || body.deckMode === "sealed" || body.sealedSessionId !== undefined;
      let sealedAuth:Awaited<ReturnType<typeof ensureAccountMutationAccess>>;
      let soloActivation:EncounterStorageRecord|undefined;
      if (sealedStart) {
        response.setHeader("cache-control", "no-store");
        if (!accountAuth || !sealedSessions)
          return sendJson(response,503,{error:{code:"sealed_unavailable"}});
        sealedAuth=await ensureAccountMutationAccess(response,request,deploymentConfig,accountAuth);
        if(!sealedAuth)return;
        syncSealedEncounterPolicy(service,sealedSessions);
        await finalizeDueEncounters?.();
        sealedExactKeys(body, ["acquisitionMode","sealedSessionId","playMode","hostSide","humanSide","corpAiVariant","displayName","runnerDifficulty","corpDifficulty","aiPacingMode","aiTraceMode","countdownSeconds","isPublic","spectatorsAllowed","settings","readyId"]);
        if (body.acquisitionMode !== "sealed" || typeof body.sealedSessionId !== "string" ||
            (body.playMode !== "human_vs_ai" && body.playMode !== "human_vs_human") || containsSeed(body) ||
            body.isPublic === true || body.spectatorsAllowed === true ||
            (body.settings !== undefined && (!body.settings || typeof body.settings !== "object")))
          throw new SealedSessionError("sealed_request_invalid");
        if (body.settings !== undefined) sealedExactKeys(body.settings,["rulesFormatId","matchFormat","cardPool","traceRulesProfile","agendaPointsToWin","playerClock","seriesGamesPlanned"]);
      }
      if (isHumanMatch(body) && containsSeed(body)) throw new MatchSeedError();
      const createInput: Parameters<MultiplayerService["createMatch"]>[0] = {
        hostSide:
          body.hostSide === "runner" ||
          body.hostSide === "corp" ||
          body.hostSide === "random"
            ? body.hostSide
            : "runner",
      };
      if (body.playMode === "human_vs_ai") {
        createInput.playMode = "human_vs_ai";
        createInput.humanSide =
          body.humanSide === "runner" ||
          body.humanSide === "corp" ||
          body.humanSide === "random"
            ? body.humanSide
            : "random";
      }
      if (
        body.mode === "human_vs_human" ||
        body.mode === "human_runner_vs_corp_ai" ||
        body.mode === "human_corp_vs_runner_ai" ||
        body.mode === "ai_vs_ai"
      )
        createInput.mode = body.mode;
      const accountIdentity = await optionalAccountIdentity(
        request,
        accountAuth,
        accountUiPreferences,
      );
      if (accountIdentity && !releaseAccountOperation) {
        releaseAccountOperation=realtime.lockResumeAccounts([accountIdentity.accountId]);
        if(!releaseAccountOperation)return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_busy"})});
      }
      if(!sealedStart&&!beta&&accountIdentity&&createInput.mode!=="ai_vs_ai"&&await localAccountActiveLimitReached(service,accountStatistics,accountIdentity.accountId))return sendJson(response,409,{error:apiUserErrorPayload({code:"match_active"})});
      if (accountIdentity) {
        createInput.displayName = accountIdentity.displayName;
        if (accountIdentity.portraitId)
          createInput.portraitId = accountIdentity.portraitId;
        createInput.identityKind = "account";
      } else if (typeof body.displayName === "string") {
        createInput.displayName = body.displayName;
        createInput.identityKind = "guest";
      }
      if (typeof body.seed === "string") createInput.seed = body.seed;
      if (typeof body.countdownSeconds === "number")
        createInput.countdownSeconds = body.countdownSeconds;
      if (isDifficulty(body.runnerDifficulty))
        createInput.runnerDifficulty = body.runnerDifficulty;
      if (isDifficulty(body.corpDifficulty))
        createInput.corpDifficulty = body.corpDifficulty;
      if (body.corpAiVariant !== undefined) {
        if (!isCorpAiVariant(body.corpAiVariant))
          return sendJson(response, 400, { error: { code: "invalid_corp_ai_variant" } });
        createInput.corpAiVariant = body.corpAiVariant;
      }
      if (body.hideAiDeck !== undefined) {
        if (typeof body.hideAiDeck !== "boolean")
          return sendJson(response, 400, { error: { code: "invalid_ai_deck_visibility" } });
        createInput.hideAiDeck = body.hideAiDeck;
      }
      if (isAiPacingMode(body.aiPacingMode))
        createInput.aiPacingMode = body.aiPacingMode;
      if (
        isAiDecisionTraceMode(body.aiTraceMode) &&
        body.aiTraceMode !== "off"
      ) {
        if (!accountAuth) {
          sendJson(response, 401, accountAuthRequiredPayload());
          return;
        }
        if (
          !(await ensureAccountMutationAccess(
            response,
            request,
            deploymentConfig,
            accountAuth,
            "admin",
          ))
        )
          return;
        createInput.aiTraceMode = body.aiTraceMode;
      }
      if (typeof body.isPublic === "boolean")
        createInput.isPublic = body.isPublic;
      if (body.replaySharing !== undefined) {
        if (!isReplaySharing(body.replaySharing))
          return sendJson(response, 400, apiUserErrorPayload({
            code: "bad_request", diagnosticCode: "replay_sharing_invalid",
          }));
        createInput.replaySharing = body.replaySharing;
      }
      if (body.spectatorsAllowed !== undefined) {
        if (typeof body.spectatorsAllowed !== "boolean") {
          sendJson(
            response,
            400,
            apiUserErrorPayload({
              code: "bad_request",
              diagnosticCode: "spectators_allowed_invalid",
            }),
          );
          return;
        }
        createInput.spectatorsAllowed = body.spectatorsAllowed;
      }
      if (body.lobbyOptions !== undefined) {
        if (!isLobbyOptions(body.lobbyOptions)) {
          sendJson(response, 400, { error: { code: "invalid_lobby_options" } });
          return;
        }
        createInput.lobbyOptions = body.lobbyOptions;
      }
      if (body.lobbyPin !== undefined) {
        if (!isLobbyPin(body.lobbyPin)) {
          sendJson(response, 400, { error: { code: "invalid_lobby_options" } });
          return;
        }
        createInput.lobbyPin = body.lobbyPin;
      }
      if (!sealedStart) Object.assign(createInput, deckSelectionFromBody(body));
      if (typeof body.settings === "object" && body.settings) {
        const settings = body.settings as Record<string, unknown>;
        const nextSettings: Parameters<
          MultiplayerService["createMatch"]
        >[0]["settings"] = {};
        nextSettings.agendaPointsToWin = 7;
        if (
          "rulesFormatId" in settings &&
          !isRulesFormatId(settings.rulesFormatId)
        ) {
          sendJson(
            response,
            400,
            apiUserErrorPayload({
              code: "bad_request",
              diagnosticCode: "rules_format_invalid",
            }),
          );
          return;
        }
        if (isRulesFormatId(settings.rulesFormatId))
          nextSettings.rulesFormatId = settings.rulesFormatId;
        if (
          settings.matchFormat === "rules_match" ||
          settings.matchFormat === "two_game_side_swap" ||
          settings.matchFormat === "fixed_pairing_repeat"
        )
          nextSettings.matchFormat = settings.matchFormat;
        if (typeof settings.seriesGamesPlanned === "number")
          nextSettings.seriesGamesPlanned = settings.seriesGamesPlanned;
        if ("cardPool" in settings && !isMatchCardPool(settings.cardPool)) {
          sendJson(
            response,
            400,
            apiUserErrorPayload({
              code: "bad_request",
              diagnosticCode: "match_card_pool_invalid",
            }),
          );
          return;
        }
        if (isMatchCardPool(settings.cardPool))
          nextSettings.cardPool = settings.cardPool;
        if (
          settings.traceRulesProfile === "modern_open" ||
          settings.traceRulesProfile === "classic_blind" ||
          settings.traceRulesProfile === "classic_blind_corp_ties"
        )
          nextSettings.traceRulesProfile = settings.traceRulesProfile;
        if (settings.playerClock && typeof settings.playerClock === "object") {
          const playerClock = settings.playerClock as Record<string, unknown>;
          const { graceReset } = playerClock;
          if (graceReset !== undefined && !isPlayerClockGraceReset(graceReset)) {
            sendJson(response, 400, apiUserErrorPayload({
              code: "bad_request",
              diagnosticCode: "player_clock_grace_reset_invalid",
            }));
            return;
          }
          nextSettings.playerClock = {
            ...(graceReset !== undefined ? { graceReset } : {}),
            mode: playerClock.mode === "player_clock" ? "player_clock" : "none",
            ...(typeof playerClock.startingTimeMs === "number"
              ? { startingTimeMs: playerClock.startingTimeMs }
              : {}),
            ...(typeof playerClock.gracePeriodMs === "number"
              ? { gracePeriodMs: playerClock.gracePeriodMs }
              : {}),
          };
        }
        if (Object.keys(nextSettings).length > 0)
          createInput.settings = nextSettings;
      }
      if (sealedStart) {
        if (!accountIdentity || !sealedSessions) throw new SealedSessionError("sealed_request_invalid");
        const owner = accountIdentity.accountId, id = body.sealedSessionId as string;
        const prepared = sealedSessions.prepareForStart(owner,id);
        const requestedSettings = (body.settings ?? {}) as Record<string,unknown>;
        const matchesSide = (value:unknown) => value === undefined || value === "random" || value === prepared.initialSide;
        const sealedFormat = prepared.buildSettings?.matchFormat ?? "rules_match";
        const plannedGames = sealedFormat === "rules_match" ? undefined : prepared.buildSettings?.gamesPlanned ?? 2;
        if (!matchesSide(body.hostSide) || !matchesSide(body.humanSide) ||
          (requestedSettings.matchFormat !== undefined && requestedSettings.matchFormat !== sealedFormat) ||
          (requestedSettings.seriesGamesPlanned !== undefined && requestedSettings.seriesGamesPlanned !== plannedGames) ||
          (requestedSettings.rulesFormatId !== undefined && requestedSettings.rulesFormatId !== prepared.recipe.rulesFormatId) ||
          (requestedSettings.cardPool !== undefined && requestedSettings.cardPool !== prepared.matchCardPool) ||
          (requestedSettings.agendaPointsToWin !== undefined && requestedSettings.agendaPointsToWin !== 7))
          throw new SealedSessionError("sealed_request_invalid");
        // A newly prepared encounter carries its own immutable options; legacy
        // PvP preparations had the fixed modern/no-clock contract. Never trust
        // one caller's unrelated settings as the agreement of both players.
        const agreed = prepared.buildSettings.play ?? (body.playMode === "human_vs_human" ? DEFAULT_SEALED_PLAY_SETTINGS : undefined);
        if (agreed) {
          let requested;
          try {
            requested = normalizeSealedPlaySettings({
              traceRulesProfile: (requestedSettings.traceRulesProfile === undefined ? agreed.traceRulesProfile : requestedSettings.traceRulesProfile) as typeof agreed.traceRulesProfile,
              playerClock: (requestedSettings.playerClock === undefined ? agreed.playerClock : requestedSettings.playerClock) as typeof agreed.playerClock,
            });
          } catch { throw new SealedSessionError("sealed_request_invalid"); }
          if (requested.traceRulesProfile !== agreed.traceRulesProfile ||
            JSON.stringify(requested.playerClock) !== JSON.stringify(agreed.playerClock) ||
            (body.corpAiVariant !== undefined && body.corpAiVariant !== agreed.corpAiVariant) ||
            (body.aiTraceMode !== undefined && body.aiTraceMode !== (agreed.aiTraceMode ?? "off")) ||
            (body.countdownSeconds !== undefined) ||
            (agreed.aiTraceMode === "detailed" && sealedAuth?.account.role !== "admin"))
            throw new SealedSessionError("sealed_request_invalid");
          createInput.settings = {...createInput.settings, traceRulesProfile:agreed.traceRulesProfile, playerClock:agreed.playerClock};
          if (agreed.corpAiVariant) createInput.corpAiVariant = agreed.corpAiVariant;
          if (agreed.aiTraceMode === "detailed") createInput.aiTraceMode = "detailed";
          else delete createInput.aiTraceMode;
        }
        if(body.playMode==="human_vs_human") {
          if(!accountStatistics||!accountAuth||!sealedAuth)throw new SealedSessionError("sealed_request_invalid");
          const pvp=sealedSessions.preparePvpStart(owner,id);
          const ids=[pvp.ownerAccountId,pvp.guestAccountId].sort();
          if(!ids.includes(owner)||body.corpAiVariant!==undefined||body.aiPacingMode!==undefined||body.runnerDifficulty!==undefined||body.corpDifficulty!==undefined||body.aiTraceMode!==undefined||typeof body.readyId!=="string")
            throw new SealedSessionError("sealed_request_invalid");
          // Release the single-account lock obtained by the generic route;
          // reacquire both in a stable order before consent/admission.
          releaseAccountOperation?.();releaseAccountOperation=undefined;
          releaseBetaOperation?.();releaseBetaOperation=undefined;
          releaseAccountOperation=realtime.lockResumeAccounts(ids);
          if(!releaseAccountOperation)return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_busy"})});
          if(beta) {
            const locks:(()=>void)[]=[];
            releaseBetaOperation=()=>{for(const unlock of locks.reverse())unlock();};
            for(const account of ids){beta.assertSeat(account,undefined,true);locks.push(beta.lock(account));}
          }
          const existing=await service.overviewMatchRecord(pvp.matchId);
          const bindBoth=async()=>{
            await accountStatistics.bindAuthenticatedParticipant({matchId:pvp.matchId,participantSlot:"player_a",accountId:pvp.ownerAccountId,bindingSource:"authenticated_create"});
            await accountStatistics.bindAuthenticatedParticipant({matchId:pvp.matchId,participantSlot:"player_b",accountId:pvp.guestAccountId,bindingSource:"authenticated_join"});
          };
          if(existing) {
            if(!existing.privateSealedSolo?.pvp||existing.privateSealedSolo.sessionId!==id||
                existing.privateSealedSolo.runner.deckHash!==pvp.runner.deckHash||
                existing.privateSealedSolo.corp.deckHash!==pvp.corp.deckHash)
              throw new SealedSessionError("sealed_registration_invalid");
            await bindBoth();
            return sendJson(response,409,{error:{code:"sealed_start_already_created"},matchId:pvp.matchId});
          }
          for(const account of ids)if(await localAccountActiveLimitReached(service,accountStatistics,account))
            return sendJson(response,409,{error:apiUserErrorPayload({code:"match_active"})});
          // Consent must refer to the same exact frozen registrations and
          // normal match settings, not merely a generic online indication.
          const version=JSON.stringify([pvp.runner.deckHash,pvp.corp.deckHash,sealedFormat,plannedGames,createInput.settings??{},createInput.countdownSeconds??5]);
          const consent=await realtime.confirmEncounter("sealed-start:"+id,version,owner,sealedAuth.session.sessionId,body.readyId,ids,pvp.matchId);
          if(consent==="offline")return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_offline"})});
          if(consent==="pending")return sendJson(response,202,{awaitingPeer:true});
          const sockets=await Promise.all(ids.map(account=>realtime.probeAccountSocket(account,pvp.matchId)));
          if(sockets.some(socket=>!socket))return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_offline"})});
          const [hostName,guestName]=await Promise.all([accountAuth.activeAccountDisplayName(pvp.ownerAccountId),accountAuth.activeAccountDisplayName(pvp.guestAccountId)]);
          if(!hostName||!guestName)throw new SealedSessionError("sealed_request_invalid");
          const hostPortrait=(await accountUiPreferences?.load(pvp.ownerAccountId))?.options?.portrait;
          const guestPortrait=(await accountUiPreferences?.load(pvp.guestAccountId))?.options?.portrait;
          const currentSockets=await Promise.all(ids.map(account=>realtime.readyAccountSocket(account,pvp.matchId)));
          if(!currentSockets.every((socket,index)=>socket!==undefined&&socket===sockets[index]))
            return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_offline"})});
          const old=sealedSessions.encounters.load(id,Date.parse(service.serverTime()));
          if(!old)throw new SealedSessionError("sealed_registration_invalid");
          sealedSessions.encounters.markActive(id,Date.parse(service.serverTime()),pvp.matchId);
          const newBetaIds=beta?ids.filter(account=>!beta.admission.hasBinding(account,pvp.matchId)):[];
          let actualCreated=false;
          try {
            if(beta&&!beta.admission.resumeMatches(ids,pvp.matchId,"human"))throw new BetaAccessError("beta_play_access_required");
            beta?.flush();
            // The account identity of the caller never becomes a second slot.
            delete createInput.playMode;delete createInput.humanSide;
            createInput.hostSide=pvp.initialSide;createInput.mode="human_vs_human";
            createInput.displayName=hostName;createInput.identityKind="account";
            createInput.participantIdentities={player_a:"account",player_b:"account"};
            if(hostPortrait)createInput.portraitId=hostPortrait;else delete createInput.portraitId;
            createInput.sealedPvpGuest={displayName:guestName,...(guestPortrait?{portraitId:guestPortrait}:{})};
            createInput.isPublic=false;createInput.spectatorsAllowed=false;
            createInput.settings={...createInput.settings,matchFormat:sealedFormat,...(plannedGames!==undefined?{seriesGamesPlanned:plannedGames}:{}),rulesFormatId:pvp.recipe.rulesFormatId,cardPool:pvp.matchCardPool,agendaPointsToWin:7};
            createInput.sealedPvp={sessionId:id,matchId:pvp.matchId,initialSide:pvp.initialSide,runner:pvp.runner,corp:pvp.corp,pvp:true};
            const created=await service.createMatch(createInput);
            actualCreated=true;await bindBoth();
            const guest=await service.rejoinBoundAccountMatch(pvp.matchId,async()=>"player_b");
            if("error" in guest)throw new SealedSessionError("sealed_registration_invalid");
            const latestHost=await service.bootstrap(pvp.matchId,created.hostSide,created.hostSessionToken);
            if("error" in latestHost)throw new SealedSessionError("sealed_registration_invalid");
            const hostResponse={...created,side:created.hostSide,sessionToken:created.hostSessionToken,reconnectToken:created.hostReconnectToken,
              matchVersion:latestHost.matchVersion,playerView:latestHost.playerView,opponentStatus:latestHost.opponentStatus,
              ...(latestHost.playerClock?{playerClock:latestHost.playerClock}:{})};
            const guestResponse={...guest,hostSide:guest.side,hostSessionToken:guest.sessionToken,hostReconnectToken:guest.reconnectToken,baseline:created.baseline,mode:created.mode};
            // Each token set is delivered only to its authenticated owner.
            const otherId=owner===pvp.ownerAccountId?pvp.guestAccountId:pvp.ownerAccountId;
            const otherPayload=owner===pvp.ownerAccountId?guest:hostResponse;
            realtime.notifyAccountResumed(sockets[ids.indexOf(otherId)]!,localeNeutralServiceResult({...otherPayload,resumedBy:owner===pvp.ownerAccountId?pvp.initialSide:(pvp.initialSide==="runner"?"corp":"runner")}) as Extract<ServerWsMessage,{type:"account_match_resumed"}>["payload"]);
            await publishJoinedOverview(created.matchId,created.hostSide,undefined);
            return sendJson(response,201,localeNeutralServiceResult(owner===pvp.ownerAccountId?hostResponse:guestResponse));
          } catch(error) {
            if(!actualCreated&&!await service.overviewMatchRecord(pvp.matchId)){
              sealedSessions.encounters.rollbackActivation(old,Date.parse(service.serverTime()),pvp.matchId);
              if(beta){for(const account of newBetaIds)beta.admission.endMatch(account,pvp.matchId);beta.flush();}
            }
            throw error;
          }
        }
        const solo=sealedSessions.prepareSoloStart(owner,id,createInput.corpAiVariant ?? "oldboy");
        const existing=await service.overviewMatchRecord(solo.matchId);
        if(existing) {
          if(existing.privateSealedSolo?.sessionId !== id ||
              existing.privateSealedSolo.runner.deckHash !== solo.runner.deckHash ||
              existing.privateSealedSolo.corp.deckHash !== solo.corp.deckHash)
            throw new SealedSessionError("sealed_registration_invalid");
          // Recover the account binding if the first response was interrupted
          // after match persistence but before normal account binding.
          if(accountStatistics) await accountStatistics.bindAuthenticatedParticipant({
            matchId:solo.matchId,participantSlot:"player_a",accountId:owner,bindingSource:"authenticated_create",
          });
          return sendJson(response,409,{error:{code:"sealed_start_already_created"},matchId:solo.matchId});
        }
        if(!beta&&await localAccountActiveLimitReached(service,accountStatistics,owner))
          return sendJson(response,409,{error:apiUserErrorPayload({code:"match_active"})});
        createInput.hostSide=solo.initialSide;
        createInput.humanSide=solo.initialSide;
        createInput.playMode="human_vs_ai";
        createInput.corpAiVariant=solo.corpAiVariant;
        createInput.isPublic=false;
        createInput.spectatorsAllowed=false;
        createInput.settings={...createInput.settings,matchFormat:sealedFormat,...(plannedGames!==undefined?{seriesGamesPlanned:plannedGames}:{}),rulesFormatId:solo.recipe.rulesFormatId,cardPool:solo.matchCardPool,agendaPointsToWin:7};
        createInput.sealedSolo={sessionId:id,matchId:solo.matchId,initialSide:solo.initialSide,runner:solo.runner,corp:solo.corp};
        soloActivation=sealedSessions.encounters.load(id,Date.parse(service.serverTime()));
        if(!soloActivation)throw new SealedSessionError("sealed_registration_invalid");
      }
      try {
        if (beta && betaAccountId) {
          const practice = createInput.isPublic === false &&
            (createInput.playMode === "human_vs_ai" ||
             createInput.mode === "human_corp_vs_runner_ai" ||
             createInput.mode === "human_runner_vs_corp_ai");
          beta.assertSeat(betaAccountId, undefined, true, practice);
          if (createInput.mode === "ai_vs_ai") beta.assertAiVsAiOpen();
          if (
            createInput.playMode === "human_vs_ai" ||
            (createInput.mode ?? "human_vs_human") !== "human_vs_human"
          )
            releaseAiMatch = beta.reserveAiMatch(betaAccountId, true);
        }
        if(createInput.sealedSolo&&sealedSessions&&soloActivation)
          sealedSessions.encounters.markActive(soloActivation.encounterId,Date.parse(service.serverTime()),createInput.sealedSolo.matchId);
        const created = await service.createMatch(createInput);
        if (
          accountIdentity &&
          accountStatistics &&
          created.mode !== "ai_vs_ai"
        ) {
          await accountStatistics.bindAuthenticatedParticipant({
            matchId: created.matchId,
            participantSlot: "player_a",
            accountId: accountIdentity.accountId,
            bindingSource: "authenticated_create",
          });
        }
        if (beta && betaAccountId)
          admitCreatedMatch(beta, betaAccountId, created);
        await publishJoinedOverview(
          created.matchId,
          created.hostSide,
          accountIdentity ? undefined : betaGuestIdentity(request),
        );
        sendJson(response, 201, localeNeutralServiceResult(created));
      } catch (error) {
        if(createInput.sealedSolo&&sealedSessions&&soloActivation&&!await service.overviewMatchRecord(createInput.sealedSolo.matchId))
          sealedSessions.encounters.rollbackActivation(soloActivation,Date.parse(service.serverTime()),createInput.sealedSolo.matchId);
        if (
          error instanceof UpdateAdmissionError ||
          error instanceof MatchSeedError ||
          error instanceof StorageError ||
          error instanceof BetaAccessError ||
          error instanceof EncounterStorageError ||
          error instanceof SealedSessionError
        )
          throw error;
        sendJson(response, 400, {
          error: {
            code:
              error instanceof InvalidLobbyOptions
                ? "invalid_lobby_options"
                : "join_deck_invalid",
          },
        });
      }
      return;
    }

    // The simulation computes a whole game on the main thread. It is a local
    // diagnostic tool and does not exist on the internet server.
    if (
      deploymentConfig.profile !== "private_internet" &&
      request.method === "POST" &&
      url.pathname === "/api/simulations/ai-vs-ai"
    ) {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "ai_advance",
          request,
          deploymentConfig,
          "simulation",
        )
      )
        return;
      const body = await readJson(request);
      const config: Parameters<typeof simulateAiGame>[0] = {};
      if (deploymentConfig.profile !== "local") config.deckPerformance = false;
      if (typeof body.seed === "string") config.seed = body.seed;
      if (typeof body.maxActions === "number")
        config.maxActions = Math.max(
          1,
          Math.min(500, Math.floor(body.maxActions)),
        );
      config.agendaPointsToWin = 7;
      if (isDifficulty(body.runnerDifficulty))
        config.runnerDifficulty = body.runnerDifficulty;
      if (isDifficulty(body.corpDifficulty))
        config.corpDifficulty = body.corpDifficulty;
      const deckSelection = deckSelectionFromBody(body);
      if (Object.keys(deckSelection).length > 0) {
        const aiDeckPolicy = aiDeckPolicyFromValue(body.aiDeckPolicy);
        const requestedCardPool =
          body.settings && typeof body.settings === "object"
            ? (body.settings as Record<string, unknown>).cardPool
            : undefined;
        const cardPool = isMatchCardPool(requestedCardPool)
          ? requestedCardPool
          : "originalset";
        const deckSetup = resolveDeckSetup(
          deckSelection.participantADecks ?? {},
          {
            seed: config.seed ?? "ai-vs-ai-smoke",
            ...(aiDeckPolicy ? { aiDeckPolicy } : {}),
            cardPool,
          },
        );
        config.runnerDeck = deckSetup.runnerDeck;
        config.corpDeck = deckSetup.corpDeck;
        config.runnerDeckMetadata = deckSetup.runnerSnapshot.publicMetadata;
        config.corpDeckMetadata = deckSetup.corpSnapshot.publicMetadata;
        config.agendaPointsToWin = config.agendaPointsToWin ?? 7;
      } else if (runtimeProfileFromEnvironment(process.env) === "release") {
        const deckSetup = resolveDeckSetup(
          {},
          {
            seed: config.seed ?? "ai-vs-ai-smoke",
            cardPool: "originalset",
          },
        );
        config.runnerDeck = deckSetup.runnerDeck;
        config.corpDeck = deckSetup.corpDeck;
        config.runnerDeckMetadata = deckSetup.runnerSnapshot.publicMetadata;
        config.corpDeckMetadata = deckSetup.corpSnapshot.publicMetadata;
      } else {
        if (testCardsEnabledFromEnvironment(process.env)) {
          if (
            body.runnerDeckId === "demo_runner_001" ||
            body.runnerDeckId === "demo_runner_004"
          )
            config.runnerDeckId = body.runnerDeckId;
          if (
            body.corpDeckId === "demo_corp_001" ||
            body.corpDeckId === "demo_corp_004"
          )
            config.corpDeckId = body.corpDeckId;
        }
      }
      try {
        sendJson(response, 200, {
          mode: "ai_vs_ai",
          summary: simulateAiGame(config),
        });
      } catch (error) {
        if (isAiDeckSnapshotRuntimeError(error)) {
          sendJson(response, 400, {
            error: { code: error.code, message: deckErrorMessage(error) },
          });
          return;
        }
        throw error;
      }
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/replays") {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          "replay-index",
        )
      )
        return;
      sendJson(response, 200, {
        replays: await service.listPublicReplayIndex(),
      });
      return;
    }

    const matchDeckPerformanceRoute =
      /^\/api\/matches\/([^/]+)\/deck-performance$/.exec(url.pathname);
    if (matchDeckPerformanceRoute && request.method === "GET") {
      response.setHeader("cache-control", "private, no-store");
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `match-deck-performance:${matchDeckPerformanceRoute[1]}`,
        )
      )
        return;
      const deckSide = url.searchParams.get("deckSide");
      const side = url.searchParams.get("side");
      if (deckSide !== "runner" && deckSide !== "corp")
        return sendJson(response, 400, { error: { code: "bad_request" } });
      const sessionToken = bearerToken(request);
      try {
        const binding = await service.loadMatchDeckPerformanceBinding(
          decodeURIComponent(matchDeckPerformanceRoute[1] ?? ""),
          deckSide,
          {
            ...(side === "runner" || side === "corp" ? { side } : {}),
            ...(sessionToken ? { sessionToken } : {}),
          },
        );
        if (!binding)
          return sendJson(response, 404, { error: { code: "not_found" } });
        const path =
          deploymentConfig.profile === "local" &&
          process.env.NETGRID_RUNTIME_PROFILE !== "release"
            ? localPerformanceDatabasePath()
            : releasePerformanceDatabasePath(
                resolveConfiguredMatchSqlitePath(),
              );
        return sendJson(response, 200, readMatchDeckPerformance(path, binding));
      } catch (error) {
        reportPerformanceFailure(error);
        return sendJson(response, 503, {
          error: {
            code: "deck_performance_unavailable",
            message: "Deckmessungen konnten nicht gelesen werden.",
          },
        });
      }
    }

    const replayRoute =
      /^\/api\/replays\/([^/]+)(?:\/(export|gamebook))?$/.exec(url.pathname);
    if (replayRoute && request.method === "GET") {
      if (
        !checkRateLimit(
          response,
          rateLimiter,
          "token_probe",
          request,
          deploymentConfig,
          `replay:${replayRoute[1]}`,
        )
      )
        return;
      const matchId = decodeURIComponent(replayRoute[1] ?? "");
      response.setHeader("cache-control", "private, no-store");
      const identity = await optionalAccountIdentity(request, accountAuth, undefined);
      const replayAccess = {
        participantAccount:
          !!identity &&
          !!accountStatistics &&
          (await accountStatistics.bindingsForMatch(matchId)).some(
            (binding) => binding.accountId === identity.accountId,
          ),
        ...(url.searchParams.get("side") === "runner" ||
        url.searchParams.get("side") === "corp"
          ? { side: url.searchParams.get("side") as "runner" | "corp" }
          : {}),
        ...(bearerToken(request) || url.searchParams.get("sessionToken")
          ? {
              sessionToken:
                bearerToken(request) ??
                url.searchParams.get("sessionToken") ??
                "",
            }
          : {}),
      };
      if (replayRoute[2] === "gamebook") {
        const locale = normalizeGamebookLocale(url.searchParams.get("locale"));
        const exported = await service.exportGamebook(
          matchId,
          replayAccess,
          locale,
        );
        if (!exported.ok) {
          sendJson(response, 404, { error: exported.error });
          return;
        }
        sendMarkdown(
          response,
          exported.artifact.markdown,
          gamebookDownloadFilename(matchId, exported.artifact.locale),
        );
        return;
      }
      const perspective = replayPerspectiveFromParam(
        url.searchParams.get("perspective"),
      );
      if (!perspective) {
        sendJson(response, 400, {
          error: {
            code: "bad_request",
            message: "Unbekannte Replay-Perspektive.",
          },
        });
        return;
      }
      if (replayRoute[2] === "export") {
        const exported = await service.exportReplay(
          matchId,
          perspective,
          replayAccess,
        );
        const status = exported.ok
          ? 200
          : exported.error.code === "bad_request"
            ? 400
            : 404;
        sendJson(
          response,
          status,
          exported.ok ? exported.artifact : { error: exported.error },
        );
        return;
      }
      const replay = await service.loadReplayView(
        matchId,
        perspective,
        replayAccess,
      );
      sendJson(
        response,
        replay.ok ? 200 : 404,
        replay.ok ? replay.replay : { error: replay.error },
      );
      return;
    }

    const matchRoute = /^\/api\/matches\/([^/]+)\/([^/]+)$/.exec(url.pathname);
    if (matchRoute) {
      const matchId = decodeURIComponent(matchRoute[1] ?? "");
      const action = matchRoute[2];
      if (request.method === "GET" && action === "join-info") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "token_probe",
            request,
            deploymentConfig,
            `join-info:${matchId}`,
          )
        )
          return;
        sendJson(
          response,
          200,
          await service.getJoinInfo(
            matchId,
            url.searchParams.get("token") ?? undefined,
          ),
        );
        return;
      }
      if (
        request.method === "POST" &&
        (action === "join" || action === "join-pin")
      ) {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "token_probe",
            request,
            deploymentConfig,
            `join:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        if (action === "join-pin") {
          const result = await service.verifyLobbyPin(
            matchId,
            typeof body.lobbyPin === "string" ? body.lobbyPin : undefined,
          );
          sendJson(
            response,
            "error" in result ? 403 : 200,
            localeNeutralServiceResult(result),
          );
          return;
        }
        const joinInput: Parameters<MultiplayerService["joinMatch"]>[1] = {
          token: typeof body.token === "string" ? body.token : "",
          ...(typeof body.lobbyPin === "string"
            ? { lobbyPin: body.lobbyPin }
            : {}),
          ...(deckPairFromBody(body) ?? {}),
        };
        if (body.replaySharing !== undefined) {
          if (!isReplaySharing(body.replaySharing))
            return sendJson(response, 400, apiUserErrorPayload({
              code: "bad_request", diagnosticCode: "replay_sharing_invalid",
            }));
          joinInput.replaySharing = body.replaySharing;
        }
        const accountIdentity = await optionalAccountIdentity(
          request,
          accountAuth,
          accountUiPreferences,
        );
        if (accountIdentity) {
          joinInput.displayName = accountIdentity.displayName;
          if (accountIdentity.portraitId)
            joinInput.portraitId = accountIdentity.portraitId;
          joinInput.identityKind = "account";
        } else if (typeof body.displayName === "string") {
          joinInput.displayName = body.displayName;
          joinInput.identityKind = "guest";
        }
        if (accountIdentity && !releaseAccountOperation) {
          releaseAccountOperation=realtime.lockResumeAccounts([accountIdentity.accountId]);
          if(!releaseAccountOperation)return sendJson(response,409,{error:apiUserErrorPayload({code:"match_resume_busy"})});
        }
        if(!beta&&accountIdentity&&await localAccountActiveLimitReached(service,accountStatistics,accountIdentity.accountId,matchId))return sendJson(response,409,{error:apiUserErrorPayload({code:"match_active"})});
        const bindAccount =
          accountIdentity && accountStatistics
            ? () =>
                accountStatistics.bindAuthenticatedParticipant({
                  matchId,
                  participantSlot: "player_b",
                  accountId: accountIdentity.accountId,
                  bindingSource: "authenticated_join",
                })
            : undefined;
        const joined = await service
          .joinMatch(matchId, joinInput, bindAccount)
          .catch((error: unknown) => {
            if (!(error instanceof AccountStatisticsError)) throw error;
            return {
              error: {
                code: "side_taken",
                message: "Dieser Platz ist bereits belegt.",
              },
            };
          });
        if (!("error" in joined)) {
          if (beta && betaAccountId) {
            beta.admission.beginMatch(betaAccountId, matchId, "lobby");
            beta.flush();
          }
          await publishJoinedOverview(
            matchId,
            joined.side,
            accountIdentity ? undefined : betaGuestIdentity(request),
          );
          void realtime.refreshSide(matchId, opposite(joined.side));
        }
        sendJson(
          response,
          "error" in joined ? 403 : 200,
          localeNeutralServiceResult(joined),
        );
        return;
      }
      if (request.method === "POST" && action === "reconnect") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "token_probe",
            request,
            deploymentConfig,
            `reconnect:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side =
          body.side === "runner" || body.side === "corp" ? body.side : "runner";
        const reconnectInput: Parameters<
          MultiplayerService["reconnectMatch"]
        >[1] = {
          side,
          sessionToken:
            typeof body.sessionToken === "string" ? body.sessionToken : "",
          reconnectToken:
            typeof body.reconnectToken === "string" ? body.reconnectToken : "",
        };
        const recoveryInput: Parameters<MultiplayerService["recoverMatch"]>[1] =
          reconnectInput;
        // A recovery token authorizes the same seat, not assigning a new
        // public identity. Legacy display names remain intact.
        const reconnected =
          body.recovery === true
            ? await service.recoverMatch(matchId, recoveryInput)
            : await service.reconnectMatch(matchId, reconnectInput);
        if (!("error" in reconnected))
          await publishJoinedOverview(
            matchId, reconnected.side,
            betaAccountId ? undefined : betaGuestIdentity(request),
          );
        sendJson(
          response,
          "error" in reconnected ? 403 : 200,
          localeNeutralServiceResult(reconnected),
        );
        return;
      }
      if (request.method === "POST" && action === "renew-invitation") {
        response.setHeader("cache-control", "no-store");
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `renew-invitation:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        if (body.side !== "corp" && body.side !== "runner")
          return sendJson(response, 400, {
            error: apiUserErrorPayload({ code: "bad_request" }),
          });
        const result = await service.renewLobbyInvitation({
          matchId,
          side: body.side,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
        });
        sendJson(
          response,
          "error" in result
            ? result.error.code === "unauthorized"
              ? 403
              : 409
            : 200,
          localeNeutralServiceResult(result),
        );
        return;
      }
      if (request.method === "POST" && action === "cancel") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `cancel:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        const result = await service.cancelMatch({
          matchId,
          side,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
        });
        realtime.broadcastLifecycle(result);
        sendJson(
          response,
          result.ok ? 200 : 409,
          localeNeutralServiceResult(result),
        );
        return;
      }
      if (request.method === "POST" && (action === "pause" || action === "activity")) {
        if(action==="pause")await finalizeDueEncounters?.();
        if (!checkRateLimit(response, rateLimiter, "lifecycle", request, deploymentConfig, "match-interruption:" + matchId)) return;
        const body = await readMatchUpdate(request);
        if ((body.side !== "corp" && body.side !== "runner") ||
            typeof body.knownMatchVersion !== "number" || !Number.isSafeInteger(body.knownMatchVersion))
          return sendJson(response, 400, { error: apiUserErrorPayload({ code: "bad_request" }) });
        const input = {
          matchId, side: body.side as Side, knownMatchVersion: body.knownMatchVersion,
          sessionToken: bearerToken(request) ?? (typeof body.sessionToken === "string" ? body.sessionToken : ""),
        };
        let result;
        if (action === "activity") result = await service.acknowledgeMatchInactivity(input);
        else {
          const command = body.action;
          if (command !== "request" && command !== "accept" && command !== "decline" && command !== "withdraw")
            return sendJson(response, 400, { error: apiUserErrorPayload({ code: "bad_request" }) });
          result = await service.pauseMatch({ ...input, action: command, ...(typeof body.requestId === "string" ? { requestId: body.requestId } : {}) });
        }
        realtime.broadcastLifecycle(result);
        return sendJson(response, result.ok ? 200 : 409, localeNeutralServiceResult(result));
      }
      if (request.method === "POST" && action === "abort") {
        if (!checkRateLimit(response, rateLimiter, "lifecycle", request, deploymentConfig, `abort:${matchId}`))
          return;
        const body = await readMatchUpdate(request);
        if ((body.side !== "corp" && body.side !== "runner") ||
            typeof body.knownMatchVersion !== "number" || !Number.isSafeInteger(body.knownMatchVersion))
          return sendJson(response, 400, { error: apiUserErrorPayload({ code: "bad_request" }) });
        const result = await service.abortHumanAiMatch({
          matchId,
          side: body.side,
          sessionToken: bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
          knownMatchVersion: body.knownMatchVersion,
        });
        realtime.broadcastLifecycle(result);
        sendJson(response, result.ok ? 200 : 409, localeNeutralServiceResult(result));
        return;
      }
      if (request.method === "POST" && action === "ai-void") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `ai-void:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        const continueSeries = body.continueSeries === true;
        const result = await service.voidAiFailure({
          matchId,
          side,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
          continueSeries,
        });
        // While the series continues, the board stays until its replay opens.
        if (!continueSeries) realtime.broadcastLifecycle(result);
        sendJson(
          response,
          result.ok ? 200 : 409,
          localeNeutralServiceResult(result),
        );
        return;
      }
      if (request.method === "POST" && action === "leave") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `leave:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        const result = await service.leaveMatch({
          ...(accountStatistics && {
            releaseLobbyJoiner: (id) => accountStatistics.releaseLobbyJoiner(id),
          }),
          matchId,
          side,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
        });
        realtime.broadcastLifecycle(result);
        if (result.ok && result.actorPayload.matchStatus === "pending")
          realtime.detachSession(matchId, side);
        if (
          result.ok &&
          result.actorPayload.matchStatus === "pending" &&
          beta &&
          betaAccountId
        ) {
          beta.admission.endMatch(betaAccountId, matchId);
          beta.flush();
        }
        sendJson(
          response,
          result.ok ? 200 : 409,
          localeNeutralServiceResult(result),
        );
        return;
      }
      if (request.method === "POST" && action === "forfeit") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `forfeit:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        if (body.scope === "between_games") {
          const { result, related } = await service.forfeitBetweenGames(
            matchId,
            {
              side,
              sessionToken:
                bearerToken(request) ??
                (typeof body.sessionToken === "string"
                  ? body.sessionToken
                  : ""),
            },
          );
          realtime.broadcastLifecycle(result);
          if (related) realtime.broadcastLifecycle(related);
          sendJson(
            response,
            result.ok ? 200 : 409,
            localeNeutralServiceResult(result),
          );
          return;
        }
        if (
          body.scope !== undefined &&
          body.scope !== "series" &&
          body.scope !== "game"
        ) {
          sendJson(response, 400, { ok: false, error: { code: "bad_request" } });
          return;
        }
        const result = await service.forfeitMatch({
          scope: body.scope === "series" ? "series" : "game",
          matchId,
          side,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
        });
        realtime.broadcastLifecycle(result);
        sendJson(
          response,
          result.ok ? 200 : 409,
          localeNeutralServiceResult(result),
        );
        return;
      }
      if (request.method === "POST" && action === "recreate") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `recreate:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        if (beta && betaMatchMode === "ai_vs_ai") beta.assertAiVsAiOpen();
        // A finished game has given up its place, so a new one needs a claim.
        if (beta && betaAccountId && betaMatchMode !== "human_vs_human")
          releaseAiMatch = beta.reserveAiMatch(betaAccountId);
        const result = await service.recreateMatch(matchId, {
          side,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
        });
        if (result.ok && result.newMatch && accountStatistics) {
          await accountStatistics.inheritMatchParticipants({
            sourceMatchId: matchId,
            targetMatchId: result.newMatch.matchId,
            bindingSource: "inherited_recreate",
          });
        }
        if (result.ok && result.newMatch)
          await publishJoinedOverview(
            result.newMatch.matchId, result.newMatch.hostSide,
            betaAccountId ? undefined : betaGuestIdentity(request),
          );
        if (result.ok && result.newMatch && beta && betaAccountId) {
          beta.admission.endMatch(betaAccountId, matchId);
          admitCreatedMatch(beta, betaAccountId, result.newMatch);
        }
        realtime.broadcastLifecycle(result);
        sendJson(
          response,
          result.ok && result.newMatch ? 201 : result.ok ? 200 : 409,
          result.ok && result.newMatch
            ? localeNeutralServiceResult(result.newMatch)
            : localeNeutralServiceResult(result),
        );
        return;
      }
      if (request.method === "POST" && action === "retention-protection") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `retention-protection:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        const result = await service.setMatchRetentionProtection({
          matchId,
          side,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
          protected: body.protected === true,
        });
        if (result.ok) void realtime.refreshSide(matchId, side);
        sendJson(
          response,
          result.ok ? 200 : 409,
          localeNeutralServiceResult(result),
        );
        return;
      }
      if (request.method === "GET" && action === "bootstrap") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "token_probe",
            request,
            deploymentConfig,
            `bootstrap:${matchId}`,
          )
        )
          return;
        const side =
          url.searchParams.get("side") === "corp" ? "corp" : "runner";
        const sessionToken =
          bearerToken(request) ?? url.searchParams.get("sessionToken") ?? "";
        const bootstrapped = await service.bootstrap(
          matchId,
          side,
          sessionToken,
          { allowLobby: true },
        );
        sendJson(
          response,
          "error" in bootstrapped ? 403 : 200,
          localeNeutralServiceResult(bootstrapped),
        );
        return;
      }
      if (request.method === "POST" && action === "series-next") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "lifecycle",
            request,
            deploymentConfig,
            `series-next:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        const sessionToken =
          bearerToken(request) ??
          (typeof body.sessionToken === "string" ? body.sessionToken : "");
        // The AI match limit never interrupts a running series.
        if (beta && betaMatchMode === "ai_vs_ai") beta.assertAiVsAiOpen();
        const next = await service.startNextSeriesGame(matchId, {
          side,
          sessionToken,
        });
        if (!("error" in next))
          realtime.detachSession(next.matchId, next.hostSide);
        if (!("error" in next) && next.seriesJoinDeadline)
          await realtime.refreshSide(matchId, side === "corp" ? "runner" : "corp");
        if (!("error" in next) && accountStatistics) {
          await accountStatistics.inheritMatchParticipants({
            sourceMatchId: matchId,
            targetMatchId: next.matchId,
            bindingSource: "inherited_series_next",
          });
        }
        if (
          !("error" in next) &&
          beta &&
          betaAccountId &&
          next.matchId !== matchId
        ) {
          beta.admission.endMatch(betaAccountId, matchId);
          admitCreatedMatch(beta, betaAccountId, next);
        }
        if (!("error" in next))
          await publishJoinedOverview(
            next.matchId, next.hostSide,
            betaAccountId ? undefined : betaGuestIdentity(request),
          );
        sendJson(
          response,
          "error" in next ? 409 : 201,
          localeNeutralServiceResult(next),
        );
        return;
      }
      if (request.method === "POST" && action === "ai-advance") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "ai_advance",
            request,
            deploymentConfig,
            `ai:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const side = body.side === "corp" ? "corp" : "runner";
        const advanced = await service
          .advanceAi({
            matchId,
            side,
            sessionToken:
              bearerToken(request) ??
              (typeof body.sessionToken === "string" ? body.sessionToken : ""),
            ...(typeof body.knownStateVersion === "number"
              ? { knownStateVersion: body.knownStateVersion }
              : {}),
            ...(typeof body.knownMatchVersion === "number"
              ? { knownMatchVersion: body.knownMatchVersion }
              : {}),
            ...(body.mode === "until_human" ||
            body.mode === "single_step" ||
            body.mode === "batch"
              ? { mode: body.mode }
              : {}),
          })
          .catch((error: unknown) => {
            if (
              !(
                error instanceof UpdateAdmissionError ||
                error instanceof StorageError
              )
            )
              void issueReporter?.automatic("ai_exception", {
                matchId,
                failureSite: aiFailureSite(error),
              });
            throw error;
          });
        if (advanced.ok) {
          sendJson(response, 200, {
            ok: true,
            requesterPayload: localeNeutralServiceResult(
              advanced.requesterPayload,
            ),
            ...(advanced.publicEvent
              ? { publicEvent: advanced.publicEvent }
              : {}),
          });
        } else {
          const failure = service.aiFailure(matchId);
          void issueReporter?.automatic(advanced.error.code, {
            matchId,
            ...service.privateDiagnosticFailureContext(
              matchId,
              advanced.error.diagnosticCode,
            ),
            ...(failure ? { failureSite: failure.site } : {}),
          });
          sendJson(response, 409, localeNeutralServiceResult(advanced));
        }
        return;
      }
      if (request.method === "POST" && action === "ai-decision-debug") {
        if (
          !checkRateLimit(
            response,
            rateLimiter,
            "ai_advance",
            request,
            deploymentConfig,
            `ai-decision-debug:${matchId}`,
          )
        )
          return;
        const body = await readMatchUpdate(request);
        const requesterSide = body.side === "corp" ? "corp" : "runner";
        const prepared = await service.prepareAiDecisionDebug({
          matchId,
          requesterSide,
          sessionToken:
            bearerToken(request) ??
            (typeof body.sessionToken === "string" ? body.sessionToken : ""),
          ...(typeof body.knownStateVersion === "number"
            ? { knownStateVersion: body.knownStateVersion }
            : {}),
          ...(typeof body.knownMatchVersion === "number"
            ? { knownMatchVersion: body.knownMatchVersion }
            : {}),
        });
        if (prepared.ok) {
          sendJson(response, 200, { ok: true, prepared: prepared.prepared });
        } else {
          sendJson(response, 409, prepared);
        }
        return;
      }
    }

    sendJson(response, 404, {
      error: { code: "not_found", message: "Route nicht gefunden." },
    });
  } catch (error) {
    if (error instanceof BetaAccessError)
      return sendJson(response, 409, {
        error: { code: error.code, diagnosticCode: error.diagnosticCode },
      });
    if (error instanceof MatchSeedError) {
      sendJson(response, 400, { error: apiUserErrorPayload(error) });
      return;
    }
    if (error instanceof UpdateAdmissionError) {
      sendJson(response, error.code === "update_owner_invalid" ? 400 : 503, {
        error: {
          code:
            error.code === "update_preparing"
              ? "server_update_preparing"
              : error.code,
        },
      });
      return;
    }
    if (error instanceof SyntaxError) {
      sendJson(response, 400, {
        error: {
          code: "bad_json",
          message: "Anfrage konnte nicht gelesen werden.",
        },
      });
      return;
    }
    if(error instanceof EncounterStorageError) {
      return sendJson(response, error.code==="encounter_not_found"?404:409,{error:{code:error.code}});
    }
    if(error instanceof SealedSessionError||error instanceof SealedOwnershipError||error instanceof SealedValidationError){
      const code=error.code;
      const status=code==="sealed_session_not_found"||code==="sealed_draft_not_found"?404:
        code==="sealed_request_conflict"||code==="sealed_version_conflict"||code==="sealed_registration_locked"||code==="sealed_start_already_created"||code==="sealed_bot_deck_unavailable"?409:400;
      return sendJson(response,status,{error:{code,message:"Sealed-Anfrage abgelehnt."}});
    }
    if (error instanceof AccountDeckError) {
      const mapped = accountDeckErrorPayload(error);
      sendJson(response, mapped.status, mapped.payload);
      return;
    }
    if (error instanceof CardImageInboxError) {
      sendJson(response, error.code === "inbox_entry_missing" ? 404 : 400, {
        error: { code: error.code, message: error.message },
      });
      return;
    }
    if (error instanceof CardImageMaintenanceError) {
      const status =
        error.code === "card_image_job_not_found"
          ? 404
          : error.code === "card_image_job_in_progress"
            ? 409
            : 400;
      sendJson(response, status, {
        error: { code: error.code, message: error.message },
      });
      return;
    }
    if (
      error instanceof StorageError &&
      error.code === "storage_temporarily_unavailable"
    ) {
      sendJson(response, 503, {
        error: {
          code: error.code,
          message:
            "Die Datenbank ist kurzzeitig belegt. Bitte führe die Anfrage gleich noch einmal aus.",
        },
      });
      return;
    }
    sendJson(response, 500, {
      error: { code: "server_error", message: "Serverfehler." },
    });
  } finally {
    releaseAiMatch?.();
    releaseBetaOperation?.();
    releaseAccountOperation?.();
  }
}

function ensureLauncherControl(
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  if (!isLocalProductProfile(deploymentConfig)) return false;
  if (!isMaintenanceClientAddressAllowed(request.socket.remoteAddress))
    return false;
  const expected = process.env.NETGRID_LAUNCHER_CONTROL_TOKEN;
  const actual = firstHeaderValue(
    request.headers["x-netgrid-launcher-control"],
  );
  if (!expected || !actual) return false;
  const expectedBytes = Buffer.from(expected);
  const actualBytes = Buffer.from(actual);
  return (
    expectedBytes.length === actualBytes.length &&
    timingSafeEqual(expectedBytes, actualBytes)
  );
}

function defaultService(
  deploymentConfig: DeploymentConfig,
): MultiplayerService {
  const config = aiWorkerConfig(process.env.NETGRID_AI_WORKERS);
  console.info(JSON.stringify({ event: "ai_worker_pool", ...config }));
  return new MultiplayerService(createConfiguredStorage(), {
    ...(deploymentConfig.tokenSalt
      ? { tokenSalt: deploymentConfig.tokenSalt }
      : {}),
    publicWebBaseUrl: deploymentConfig.webBaseUrl,
    publicServerBaseUrl: deploymentConfig.serverBaseUrl,
    allowHiddenInfoUndo: deploymentConfig.profile === "local",
    aiDecisionWorkers: new AiDecisionWorkerPool(config.workers),
  });
}

export function createConfiguredStorage(env: NodeJS.ProcessEnv = process.env) {
  const sqlitePath = resolveConfiguredMatchSqlitePath(env);
  const backupDir = resolveConfiguredStorageBackupDir(env);
  const initialCleanupPolicy = initialCleanupPolicyFromEnvironment(env);
  try {
    return new SqliteMatchStorage({
      dbPath: sqlitePath,
      backupDir,
      ...(initialCleanupPolicy ? { initialCleanupPolicy } : {}),
    });
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError(
      "storage_corrupt",
      "Storage konnte nicht geöffnet werden. Bitte aus einem lokalen Backup wiederherstellen.",
    );
  }
}

function initialCleanupPolicyFromEnvironment(
  env: NodeJS.ProcessEnv,
):
  | { enabled: boolean; olderThanDays: number; vacuumAfter?: boolean }
  | undefined {
  const raw = envValue(env, "NETGRID_INITIAL_CLEANUP_RETENTION_DAYS");
  if (!raw) return undefined;
  if (raw === "never") return { enabled: false, olderThanDays: 30 };
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    throw new StorageError(
      "storage_config_invalid",
      "Die initiale Spielaufbewahrung ist ungültig.",
    );
  }
  return {
    enabled: true,
    olderThanDays: days,
    vacuumAfter: envValue(env, "NETGRID_INITIAL_CLEANUP_VACUUM") === "true",
  };
}

function advertisedServerHost(bindHost: string): string {
  const configured = envValue(process.env, "NETGRID_PUBLIC_HOST");
  if (configured) return configured;
  if (bindHost !== "0.0.0.0" && bindHost !== "::") return bindHost;
  return firstLanIpv4() ?? "127.0.0.1";
}

function firstLanIpv4(): string | undefined {
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (
        entry.family === "IPv4" &&
        !entry.internal &&
        !entry.address.startsWith("169.254.")
      )
        return entry.address;
    }
  }
  return undefined;
}

async function readMatchUpdate(request: IncomingMessage) {
  const body = await readJson(request);
  if (containsSeed(body)) throw new MatchSeedError();
  return body;
}

async function readUpdateCommand(
  request: IncomingMessage,
): Promise<Record<string, unknown>> {
  const value: unknown = JSON.parse(
    (await readBinary(request, 16384)).toString("utf8"),
  );
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("update_request_invalid");
  return value as Record<string, unknown>;
}

async function readJson(
  request: IncomingMessage,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request)
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<
    string,
    unknown
  >;
}

async function readBinary(
  request: IncomingMessage,
  maximumBytes: number,
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request) {
    const content = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += content.byteLength;
    if (bytes > maximumBytes)
      throw new CardImageMaintenanceError(
        "card_image_job_input_invalid",
        "Die hochgeladene Paketdatei überschreitet das Bytelimit.",
      );
    chunks.push(content);
  }
  return Buffer.concat(chunks);
}

function publicTraceActivationError(error: unknown) {
  switch (error instanceof Error ? error.message : error) {
    case "ai_trace_match_has_no_ai":
      return {
        code: "ai_trace_match_has_no_ai",
        message:
          "Für dieses Match gibt es keine KI-Seite, daher kann kein KI-Entscheidungslog aufgezeichnet werden.",
      };
    case "ai_trace_match_terminal":
      return {
        code: "ai_trace_match_terminal",
        message:
          "Dieses Match ist bereits beendet. KI-Tracing kann nur für laufende KI-Matches ab jetzt aktiviert werden.",
      };
    default:
      return {
        code: "ai_trace_enable_failed",
        message: "KI-Tracing konnte für dieses Match nicht aktiviert werden.",
      };
  }
}

function sendJson(
  response: ServerResponse,
  status: number,
  payload: unknown,
): void {
  sendJsonBody(response, status, JSON.stringify(payload));
}

function sendJsonBody(
  response: ServerResponse,
  status: number,
  body: string,
): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
  });
  response.end(body);
}

function sendMarkdown(
  response: ServerResponse,
  markdown: string,
  filename: string,
): void {
  response.writeHead(200, {
    "content-type": "text/markdown; charset=utf-8",
    "content-disposition": `attachment; filename="${filename}"`,
  });
  response.end(markdown);
}

function sendCsv(
  response: ServerResponse,
  content: string,
  filename: string,
): void {
  response.writeHead(200, {
    "content-type": "text/csv; charset=utf-8",
    "content-disposition": `attachment; filename="${filename}"`,
  });
  response.end(content);
}

function cardImageTemplateProfile(
  value: string | null,
): PrivateCardImagePackProfileId | "all" | undefined {
  if (!value || value === "all") return "all";
  return Object.hasOwn(PRIVATE_CARD_IMAGE_PACK_PROFILES, value)
    ? (value as PrivateCardImagePackProfileId)
    : undefined;
}

function cardImageMappingJobInput(
  body: Record<string, unknown>,
  kind: "mapping_preview" | "mapping_import",
): StartCardImageMappingJobInput {
  const sourceMode =
    body.sourceMode === "local" || body.sourceMode === "https"
      ? body.sourceMode
      : undefined;
  const onExisting =
    body.onExisting === "fail" ||
    body.onExisting === "skip" ||
    body.onExisting === "replace"
      ? body.onExisting
      : undefined;
  if (
    !sourceMode ||
    !onExisting ||
    typeof body.mapping !== "string" ||
    !body.mapping.trim()
  )
    throw new CardImageMaintenanceError(
      "card_image_job_input_invalid",
      "Der Kartenbildjob enthält ungültige Eingaben.",
    );
  return {
    kind,
    sourceMode,
    mapping: body.mapping,
    onExisting,
    rightsConfirmed: body.rightsConfirmed === true,
  };
}

function cardImagePackJobInput(
  body: Record<string, unknown>,
  pathname: string,
): StartCardImagePackJobInput {
  if (pathname.endsWith("/build")) {
    const profileId =
      typeof body.profileId === "string" &&
      Object.hasOwn(PRIVATE_CARD_IMAGE_PACK_PROFILES, body.profileId)
        ? (body.profileId as PrivateCardImagePackProfileId)
        : undefined;
    if (!profileId || typeof body.mapping !== "string")
      throw new CardImageMaintenanceError(
        "card_image_job_input_invalid",
        "Der Bildpaket-Build enthält ungültige Eingaben.",
      );
    return {
      kind: "pack_build",
      mapping: body.mapping,
      profileId,
      replace: body.replace === true,
      outputFormat:
        body.outputFormat === "directory" || body.outputFormat === "zip"
          ? body.outputFormat
          : invalidPackTransport(),
    };
  }
  const onExisting =
    body.onExisting === "fail" ||
    body.onExisting === "skip" ||
    body.onExisting === "replace"
      ? body.onExisting
      : undefined;
  if (!onExisting || typeof body.pack !== "string")
    throw new CardImageMaintenanceError(
      "card_image_job_input_invalid",
      "Der Bildpaket-Import enthält ungültige Eingaben.",
    );
  return {
    kind: pathname.endsWith("/preview") ? "pack_preview" : "pack_import",
    pack: body.pack,
    packTransport:
      body.packTransport === "directory" || body.packTransport === "zip"
        ? body.packTransport
        : invalidPackTransport(),
    onExisting,
  };
}

function invalidPackTransport(): never {
  throw new CardImageMaintenanceError(
    "card_image_job_input_invalid",
    "Das Bildpaket benötigt ein gültiges Transportformat.",
  );
}

function isLobbyPayload(payload: ServicePayload): payload is LobbyPayload {
  return !("playerView" in payload);
}

function send(socket: WebSocket | undefined, message: ServerWsMessage): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify(message), { compress: false });
}

function sendViewJson(socket: WebSocket, json: string): void {
  socket.send(json, {
    compress:
      socket.extensions === "permessage-deflate" &&
      Buffer.byteLength(json) >= WEBSOCKET_COMPRESSION_THRESHOLD_BYTES,
  });
}

function isAiFailureCode(code: string): boolean {
  return (
    code === "ai_decision_failed" ||
    code === "ai_decision_action_not_legal" ||
    code === "ai_engine_action_rejected"
  );
}

function aiFailureReport(result: IssueResult): ApiAiFailureReport {
  return result.status === "published" || result.status === "duplicate"
    ? result
    : { status: "failed" };
}

function sendUserError(
  socket: WebSocket | undefined,
  error: {
    code: string;
    diagnosticCode?: string;
    currentStateVersion?: number;
  },
  actionIdempotencyKey?: string,
): void {
  send(socket, {
    type: "error",
    ...(actionIdempotencyKey !== undefined ? { actionIdempotencyKey } : {}),
    payload: apiUserErrorPayload({
      code: error.code,
      ...(error.diagnosticCode ? { diagnosticCode: error.diagnosticCode } : {}),
      ...(typeof error.currentStateVersion === "number"
        ? { currentStateVersion: error.currentStateVersion }
        : {}),
    }),
  });
}

function apiUserErrorPayload(error: {
  code: string;
  diagnosticCode?: string;
  currentStateVersion?: number;
  playerView?: PlayerView;
}): ApiUserErrorPayload {
  return {
    code: isApiUserErrorCode(error.code)
      ? error.code
      : "server_operation_failed",
    ...(error.diagnosticCode ? { diagnosticCode: error.diagnosticCode } : {}),
    ...(typeof error.currentStateVersion === "number"
      ? { currentStateVersion: error.currentStateVersion }
      : {}),
    ...(error.playerView
      ? { playerView: buildMatchPlayerOffer(error.playerView) }
      : {}),
  };
}

function localeNeutralServiceResult<T>(result: T): T | Record<string, unknown> {
  if (!result || typeof result !== "object") return result;
  const { opponentPayload: _opponentPayload, ...record } = result as Record<
    string,
    unknown
  >;
  if (record.playerView)
    record.playerView = buildMatchPlayerOffer(record.playerView as PlayerView);
  for (const key of ["actorPayload", "requesterPayload", "payload"] as const) {
    if (record[key]) record[key] = localeNeutralServiceResult(record[key]);
  }
  const error = record.error;
  if (!error || typeof error !== "object" || !("code" in error)) return record;
  const errorRecord = error as {
    code: unknown;
    diagnosticCode?: string;
    currentStateVersion?: number;
    playerView?: PlayerView;
  };
  if (typeof errorRecord.code !== "string") return result;
  return {
    ...record,
    error: apiUserErrorPayload({
      code: errorRecord.code,
      ...(errorRecord.diagnosticCode
        ? { diagnosticCode: errorRecord.diagnosticCode }
        : {}),
      ...(typeof errorRecord.currentStateVersion === "number"
        ? { currentStateVersion: errorRecord.currentStateVersion }
        : {}),
      ...(!record.payload && errorRecord.playerView
        ? { playerView: errorRecord.playerView }
        : {}),
    }),
  };
}

function parseWsMessage(raw: string): ClientWsMessage | MatchSeedError | null {
  try {
    const parsed = JSON.parse(raw) as ClientWsMessage;
    if (containsSeed(parsed)) return new MatchSeedError();
    if (typeof parsed?.type !== "string" || !isMessageRecord(parsed.payload))
      return null;
    if (parsed.type === "set_window_hold" &&
      (!isWindowHoldMode(parsed.payload.mode) || Object.keys(parsed.payload).length !== 1))
      return null;
    if (parsed.type === "join_match" && parsed.payload.windowHoldMode !== undefined &&
      !isWindowHoldMode(parsed.payload.windowHoldMode)) return null;
    if (parsed.type === "set_card_order") {
      const { zone, revision, instanceIds } = parsed.payload;
      if (
        Object.keys(parsed.payload).length !== 3 ||
        !["hand", "hardware", "program", "resource"].includes(zone) ||
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        !Array.isArray(instanceIds) ||
        !instanceIds.every((id) => typeof id === "string")
      )
        return null;
    }
    if (
      parsed.type === "request_state_update" &&
      Object.keys(parsed.payload).length !== 0
    )
      return null;
    if (
      parsed.type === "player_clock_presence" &&
      (typeof parsed.payload.visible !== "boolean" ||
        Object.keys(parsed.payload).length !== 1)
    )
      return null;
    return parsed;
  } catch {
    return null;
  }
}

function isMessageRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMatchActionSubmission(
  value: unknown,
): value is MatchActionSubmission {
  if (!isMessageRecord(value)) return false;
  const choice = value.selectedChoices;
  return (
    typeof value.matchId === "string" &&
    (value.side === "corp" || value.side === "runner") &&
    isMatchOfferId(value.actionId) &&
    typeof value.clientKnownStateVersion === "number" &&
    Number.isSafeInteger(value.clientKnownStateVersion) &&
    value.clientKnownStateVersion >= 0 &&
    typeof value.clientKnownMatchVersion === "number" &&
    Number.isSafeInteger(value.clientKnownMatchVersion) &&
    value.clientKnownMatchVersion >= 0 &&
    typeof value.idempotencyKey === "string" &&
    value.idempotencyKey.length > 0 &&
    (value.selectedTargets === undefined ||
      (isMessageRecord(value.selectedTargets) &&
        Object.values(value.selectedTargets).every(
          (target) => typeof target === "string",
        ))) &&
    (choice === undefined ||
      (isMessageRecord(choice) &&
        Object.keys(choice).every(
          (key) =>
            key === "choiceId" ||
            key === "selectedOptionIds" ||
            key === "selectedOptionAmounts",
        ) &&
        isMatchOfferId(choice.choiceId) &&
        Array.isArray(choice.selectedOptionIds) &&
        choice.selectedOptionIds.every(isMatchOfferId) &&
        (choice.selectedOptionAmounts === undefined ||
          (Array.isArray(choice.selectedOptionAmounts) &&
            choice.selectedOptionAmounts.length ===
              choice.selectedOptionIds.length &&
            choice.selectedOptionAmounts.every(isPositiveSafeInteger)))))
  );
}

function checkRateLimit(
  response: ServerResponse,
  rateLimiter: FixedWindowRateLimiter,
  category: RateLimitCategory,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
  scope: string,
): boolean {
  const clientKey = hashClientKey(clientIdentity(request, deploymentConfig));
  const limited = rateLimiter.check(category, clientKey, scope);
  if (limited.allowed) return true;
  if (limited.retryAfterSeconds)
    response.setHeader("retry-after", String(limited.retryAfterSeconds));
  sendJson(response, 429, rateLimitedPayload());
  return false;
}

async function ensureAccountMutationAccess(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
  accountAuth: AccountAuthService,
  requiredRole?: "admin",
): Promise<Extract<AccountSessionAuthResult, { ok: true }> | undefined> {
  if (!ensureAccountOrigin(response, request, deploymentConfig))
    return undefined;
  const sessionToken = accountSessionToken(request) ?? "";
  const auth = await accountAuth.authenticateSession(sessionToken);
  if (!auth.ok) {
    sendJson(response, 401, accountAuthRequiredPayload());
    return undefined;
  }
  if (requiredRole && auth.account.role !== requiredRole) {
    sendJson(response, 403, {
      error: {
        code: "account_admin_required",
        message: "Für diese Operation ist ein Admin-Account erforderlich.",
      },
    });
    return undefined;
  }
  const csrfToken = firstHeaderValue(request.headers["x-netgrid-csrf"]);
  if (!csrfToken || !(await accountAuth.verifyCsrf(sessionToken, csrfToken))) {
    sendJson(response, 403, accountRequestRejectedPayload());
    return undefined;
  }
  return auth;
}

async function ensureAccountAuthenticated(
  response: ServerResponse,
  request: IncomingMessage,
  accountAuth: AccountAuthService,
): Promise<Extract<AccountSessionAuthResult, { ok: true }> | undefined> {
  const auth = await accountAuth.authenticateSession(
    accountSessionToken(request) ?? "",
  );
  if (!auth.ok) {
    sendJson(response, 401, accountAuthRequiredPayload());
    return undefined;
  }
  return auth;
}

/** Lists and watches public games only with a current seat in the beta. */
async function ensureBetaSeat(
  response: ServerResponse,
  request: IncomingMessage,
  accountAuth: AccountAuthService | undefined,
  beta: BetaTransport,
): Promise<string | undefined> {
  if (!accountAuth) {
    sendJson(response, 503, accountUnavailablePayload());
    return undefined;
  }
  const auth = await ensureAccountAuthenticated(response, request, accountAuth);
  if (!auth) return undefined;
  const id = auth.account.accountId;
  const status = beta.admission.status(id);
  if (
    !beta.admission.isOnline(id, 10_000) ||
    status.state !== "seated" ||
    status.maintenance === "closed"
  ) {
    sendJson(response, 403, accountRequestRejectedPayload());
    return undefined;
  }
  return id;
}

function betaGuestCookie(request: IncomingMessage) {
  return (request.headers.cookie ?? "").match(
    /(?:^|; *)netgrid_overview_guest=([a-f0-9-]{36})(?:;|$)/,
  )?.[1];
}

function betaGuestIdentity(request: IncomingMessage) {
  const guest = betaGuestCookie(request);
  return guest ? `guest:${guest}` : undefined;
}

function admitCreatedMatch(
  beta: BetaTransport,
  accountId: string,
  match: { matchId: string; mode: MatchMode; matchStatus: MatchStatus },
) {
  if (!betaLiveMatch(match.matchStatus)) {
    beta.flush();
    return;
  }
  const alreadyBound = beta.admission.hasBinding(accountId, match.matchId);
  if (
    !beta.admission.beginMatch(
      accountId,
      match.matchId,
      betaMatchKind(match.mode, match.matchStatus),
    )
  )
    throw new BetaAccessError("beta_play_access_required");
  try {
    beta.flush();
  } catch (error) {
    if (!alreadyBound) beta.admission.endMatch(accountId, match.matchId);
    throw error;
  }
}

function betaMatchKind(mode: MatchMode, status: MatchStatus | undefined): BetaMatchKind {
  if (mode !== "human_vs_human") return "ai";
  return status === "active" ? "human" : "lobby";
}

type SpectatorResult = Awaited<
  ReturnType<MultiplayerService["loadPublicSpectatorView"]>
>;

function betaLiveMatch(status: MatchStatus): boolean {
  return (
    status !== "cancelled" &&
    status !== "abandoned" &&
    status !== "forfeited" &&
    status !== "finished"
  );
}

async function authenticateBetaMatch(
  service: MultiplayerService,
  statistics: AccountMatchStatisticsService | undefined,
  beta: BetaTransport,
  accountId: string,
  matchId: string,
  followUp = false,
  storedControl = false,
) {
  const match = await service.betaMatchMetadata(matchId);
  const durablyAdmittedAiOnly =
    match?.mode === "ai_vs_ai" &&
    (beta.admission.status(accountId).matchId === matchId ||
      (followUp &&
        !betaLiveMatch(match.status) &&
        beta.admission.observedCompletedMatch(accountId, matchId)));
  if (
    !match ||
    (!durablyAdmittedAiOnly &&
      !(await statistics?.bindingsForMatch(matchId))?.some(
        (entry) => entry.accountId === accountId,
      ))
  )
    throw new BetaAccessError("beta_match_membership_required");
  if (betaLiveMatch(match.status)) {
    if (match.stored && !match.resumePending && (match.mode === "human_vs_human" || match.reason === "inactivity")) {
      if (storedControl) return match.mode;
      throw new BetaAccessError("beta_play_access_required");
    }
    if (
      !beta.admission.resumeMatch(accountId, matchId, betaMatchKind(match.mode, match.status))
    )
      throw new BetaAccessError("beta_play_access_required");
  }
  beta.flush();
  return match.mode;
}

function betaAnnouncementSettings(
  store: BetaAdministrationStore<BetaAdmissionSnapshot>,
) {
  const notice = store.readAnnouncement();
  return {
    announcement: notice?.text ?? null,
    deadlineAt: notice?.deadlineAt ?? null,
    important: notice?.important ?? false,
  };
}

function syncOverviewSeats(overview: ServerOverview, beta: BetaTransport) {
  const seats = beta.admission.list().filter(
    (row) => row.state === "seated" && row.maintenance !== "closed",
  );
  overview.retainSeats(new Set(seats.map((row) => row.accountId)));
}

function updateBetaAnnouncement(
  store: BetaAdministrationStore<BetaAdmissionSnapshot>,
  overview: ServerOverview,
  body: Record<string, unknown>,
) {
  if (
    body.action !== "setAnnouncement" ||
    (body.announcement !== null && typeof body.announcement !== "string") ||
    (body.deadlineAt !== undefined &&
      body.deadlineAt !== null &&
      typeof body.deadlineAt !== "number") ||
    (body.important !== undefined && typeof body.important !== "boolean")
  )
    throw new BetaAccessError("beta_announcement_invalid");
  const text = body.announcement?.trim();
  if (body.announcement !== null && (!text || text.length > 500 ||
      (typeof body.deadlineAt === "number" &&
        (!Number.isSafeInteger(body.deadlineAt) || !Number.isFinite(new Date(body.deadlineAt).getTime()) ||
          body.deadlineAt <= Date.now()))))
    throw new BetaAccessError("beta_announcement_invalid");
  store.saveAnnouncement(
    text
      ? {
          text,
          deadlineAt:
            typeof body.deadlineAt === "number" ? body.deadlineAt : null,
          important: body.important === true,
        }
      : null,
  );
  overview.setAnnouncement(store.readAnnouncement());
}

async function optionalAccountIdentity(
  request: IncomingMessage,
  accountAuth: AccountAuthService | undefined,
  preferences: AccountUiPreferenceService | undefined,
) {
  if (!accountAuth) return undefined;
  const sessionToken = accountSessionToken(request);
  if (!sessionToken) return undefined;
  const auth = await accountAuth.authenticateSession(sessionToken);
  if (!auth.ok) return undefined;
  const { accountId, displayName } = auth.account;
  const portraitId = (await preferences?.load(accountId))?.options?.portrait;
  return { accountId, displayName, portraitId };
}

function accountStatisticsQueryFromUrl(url: URL): AccountStatisticsQuery {
  const outcome = url.searchParams.get("outcome");
  const period = url.searchParams.get("period");
  const side = url.searchParams.get("side");
  const opponentKind = url.searchParams.get("opponentKind");
  const matchMode = url.searchParams.get("matchMode");
  return {
    ...(outcome === "win" || outcome === "loss" || outcome === "draw" || outcome === "abandoned"
      ? { outcome }
      : {}),
    ...(period === "30d" || period === "90d" || period === "all"
      ? { period }
      : {}),
    ...(side === "runner" || side === "corp" ? { side } : {}),
    ...(opponentKind === "account" ||
    opponentKind === "guest" ||
    opponentKind === "ai"
      ? { opponentKind }
      : {}),
    ...(matchMode === "human_vs_human" ||
    matchMode === "human_runner_vs_corp_ai" ||
    matchMode === "human_corp_vs_runner_ai" ||
    matchMode === "ai_vs_ai"
      ? { matchMode }
      : {}),
  };
}

function accountMatchHistoryQueryFromUrl(url: URL): AccountMatchHistoryQuery {
  const base = accountStatisticsQueryFromUrl(url);
  const limit = Number(url.searchParams.get("limit") ?? 20);
  const cursor = url.searchParams.get("cursor")?.trim();
  return {
    ...base,
    limit: Number.isFinite(limit) ? limit : 20,
    ...(cursor ? { cursor } : {}),
  };
}

function ensureAccountOrigin(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  const origin = firstHeaderValue(request.headers.origin);
  if (!origin || !isOriginAllowed(origin, deploymentConfig)) {
    sendJson(response, 403, accountRequestRejectedPayload());
    return false;
  }
  return true;
}

function ensureLocalAccountSelfService(
  response: ServerResponse,
  deploymentConfig: DeploymentConfig,
): boolean {
  if (isLocalProductProfile(deploymentConfig)) return true;
  sendJson(response, 403, accountFlowUnavailablePayload());
  return false;
}

function ensureLocalAccountPolicyMaintenanceAccess(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  const address = normalizeClientAddress(request.socket.remoteAddress);
  if (
    isLocalProductProfile(deploymentConfig) &&
    (address === "127.0.0.1" || address === "::1")
  )
    return true;
  sendJson(response, 403, maintenanceRequestRejectedPayload());
  return false;
}

function isInviteOnlyAccountRoute(
  pathname: string,
  method: string | undefined,
): boolean {
  return (
    pathname.startsWith("/api/account/email/") ||
    pathname.startsWith("/api/account/invites/") ||
    pathname.startsWith("/api/account/resets/") ||
    pathname.startsWith("/api/account/admin/") ||
    (pathname === "/api/account" && method === "DELETE")
  );
}

function isPasswordAccountRoute(pathname: string): boolean {
  return (
    pathname === "/api/account/login" || pathname === "/api/account/password"
  );
}

function setAccountSessionResponse(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
  result: {
    account: {
      accountId: string;
      loginName: string;
      displayName: string;
      status: "active" | "disabled" | "deleted";
      role: "user" | "admin";
      createdAt: string;
      updatedAt: string;
    };
    session: {
      sessionToken: string;
      csrfToken: string;
      session: unknown;
    };
  },
  status = 200,
): void {
  response.setHeader(
    "set-cookie",
    accountSessionCookie(
      result.session.sessionToken,
      request,
      deploymentConfig,
    ),
  );
  sendJson(response, status, {
    account: result.account,
    session: result.session.session,
    csrfToken: result.session.csrfToken,
  });
}

function accountSessionToken(request: IncomingMessage): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== ACCOUNT_SESSION_COOKIE_NAME)
      continue;
    return part.slice(separator + 1).trim() || undefined;
  }
  return undefined;
}

function accountSessionCookie(
  sessionToken: string,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): string {
  const secure = isAccountTlsRequest(request, deploymentConfig)
    ? "; Secure"
    : "";
  return `${ACCOUNT_SESSION_COOKIE_NAME}=${sessionToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${ACCOUNT_SESSION_MAX_AGE_DAYS * 24 * 60 * 60}${secure}`;
}

function clearAccountSessionCookie(
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): string {
  const secure = isAccountTlsRequest(request, deploymentConfig)
    ? "; Secure"
    : "";
  return `${ACCOUNT_SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

function isAccountTlsRequest(
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  if (deploymentConfig.profile === "private_internet") return true;
  if (
    (request.socket as IncomingMessage["socket"] & { encrypted?: boolean })
      .encrypted === true
  )
    return true;
  if (!deploymentConfig.trustProxyHeaders) return false;
  return (
    firstHeaderValue(request.headers["x-forwarded-proto"])
      ?.split(",")[0]
      ?.trim()
      .toLowerCase() === "https"
  );
}

function accountUnavailablePayload(): {
  error: { code: "account_auth_unavailable"; message: string };
} {
  return {
    error: {
      code: "account_auth_unavailable",
      message:
        "Die Account-Anmeldung ist in diesem Serverprozess nicht aktiviert.",
    },
  };
}

function accountFlowUnavailablePayload(): {
  error: { code: "account_flow_unavailable"; message: string };
} {
  return {
    error: {
      code: "account_flow_unavailable",
      message:
        "Dieser Account-Zugangsweg ist in der aktuellen Betriebsart nicht verfügbar.",
    },
  };
}

function sendAccountFlowError(response: ServerResponse, error: unknown): void {
  const code = error instanceof Error ? error.message : "account_flow_failed";
  sendJson(response, 409, {
    error: {
      code,
      message:
        "Der Account-Zugangsweg ist in der aktuellen Richtlinie nicht verfügbar.",
    },
  });
}

function sendAccountPolicyError(
  response: ServerResponse,
  error: unknown,
): void {
  const input = accountInputErrorPayload(error);
  if (input) {
    sendJson(response, 400, input);
    return;
  }
  const code = error instanceof Error ? error.message : "account_policy_failed";
  const conflict =
    code === "account_access_mode_unchanged" ||
    code === "account_access_mode_accounts_changed";
  sendJson(response, conflict ? 409 : 400, {
    error: {
      code,
      message:
        "Die Account-Zugangsrichtlinie konnte nicht sicher geändert werden.",
    },
  });
}

function accountAuthRequiredPayload(): {
  error: { code: "account_auth_required"; message: string };
} {
  return {
    error: {
      code: "account_auth_required",
      message: "Eine gültige Account-Sitzung ist erforderlich.",
    },
  };
}

function accountInvalidCredentialsPayload(): {
  error: { code: "account_invalid_credentials"; message: string };
} {
  return {
    error: {
      code: "account_invalid_credentials",
      message: "Anmeldename oder Passwort ist nicht korrekt.",
    },
  };
}

function accountOneTimeTokenInvalidPayload(): {
  error: { code: "account_token_invalid"; message: string };
} {
  return {
    error: {
      code: "account_token_invalid",
      message: "Der Link ist ungültig, abgelaufen oder bereits verwendet.",
    },
  };
}

function accountRequestRejectedPayload(): {
  error: { code: "account_request_rejected"; message: string };
} {
  return {
    error: {
      code: "account_request_rejected",
      message: "Die Account-Anfrage wurde aus Sicherheitsgründen abgelehnt.",
    },
  };
}

function invitationNames(body: Record<string, unknown>) {
  const loginName = typeof body.loginName === "string" ? body.loginName : "";
  if (body.displayName === undefined) return { loginName };
  if (typeof body.displayName !== "string") throw Error("display_name_invalid");
  return { loginName, displayName: body.displayName };
}

function accountInputErrorPayload(
  error: unknown,
): { error: { code: string; message: string } } | undefined {
  const code = error instanceof Error ? error.message : "";
  if (code === "invite_note_invalid")
    return {
      error: { code, message: "Die Notiz darf bis zu 160 Zeichen enthalten." },
    };
  if (code.startsWith("account_password_"))
    return {
      error: {
        code,
        message: "Das Passwort erfüllt die Sicherheitsanforderungen nicht.",
      },
    };
  if (code === "display_name_invalid")
    return {
      error: { code, message: "Der Anzeigename braucht 2 bis 12 Buchstaben oder Ziffern und beginnt mit einem Buchstaben." },
    };
  if (code === "display_name_unavailable")
    return {
      error: { code, message: "Dieser Anzeigename ist bereits vergeben." },
    };
  if (code === "login_name_invalid")
    return {
      error: { code, message: "Der Anmeldename ist ungültig." },
    };
  if (code === "login_name_unavailable" || code === "account_exists")
    return {
      error: {
        code: "login_name_unavailable",
        message: "Dieser Anmeldename ist nicht verfügbar.",
      },
    };
  return undefined;
}

function sealedExactKeys(
  value: unknown,
  keys: readonly string[],
): asserts value is Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => !keys.includes(key))
  )
    throw new SealedSessionError("sealed_request_invalid");
}
function sealedRecipeFromBody(value: unknown): SealedRecipe {
  sealedExactKeys(value, [
    "boosters",
    "vital",
    "rulesFormatId",
    "rulesFormatRevision",
    "sides",
    "corpParticipant",
  ]);
  if (!Array.isArray(value.boosters) || value.boosters.length > 6)
    throw new SealedSessionError("sealed_request_invalid");
  for (const booster of value.boosters) {
    sealedExactKeys(booster, ["setId", "revision", "count"]);
    if (
      typeof booster.setId !== "string" ||
      typeof booster.revision !== "string" ||
      typeof booster.count !== "number"
    )
      throw new SealedSessionError("sealed_request_invalid");
  }
  if (value.vital !== null) {
    sealedExactKeys(value.vital, ["id", "revision"]);
    if (
      typeof value.vital.id !== "string" ||
      typeof value.vital.revision !== "string"
    )
      throw new SealedSessionError("sealed_request_invalid");
  }
  if (
    typeof value.rulesFormatId !== "string" ||
    typeof value.rulesFormatRevision !== "string" ||
    (value.sides !== "fixed" && value.sides !== "side-swap") ||
    (value.corpParticipant !== 0 && value.corpParticipant !== 1)
  )
    throw new SealedSessionError("sealed_request_invalid");
  return value as unknown as SealedRecipe;
}

function accountDeckInputFromBody(value: unknown): AccountDeckDraftInput {
  if (!value || typeof value !== "object")
    throw new AccountDeckError("account_deck_input_invalid");
  const body = value as Record<string, unknown>;
  if (
    (body.iconId !== undefined && !isDeckIconId(body.iconId)) ||
    (body.side !== "runner" && body.side !== "corp") ||
    typeof body.identityCardId !== "number" ||
    !Array.isArray(body.cards)
  )
    throw new AccountDeckError("account_deck_input_invalid");
  return {
    name: typeof body.name === "string" ? body.name : "",
    side: body.side,
    identityCardId: body.identityCardId,
    cardPoolSnapshotId:
      typeof body.cardPoolSnapshotId === "string"
        ? body.cardPoolSnapshotId
        : "",
    ...(typeof body.cardPoolVersion === "string"
      ? { cardPoolVersion: body.cardPoolVersion }
      : {}),
    formatProfileId:
      typeof body.formatProfileId === "string" ? body.formatProfileId : "",
    ...(typeof body.formatProfileVersion === "string"
      ? { formatProfileVersion: body.formatProfileVersion }
      : {}),
    cards: body.cards.map((entry) => {
      const card =
        entry && typeof entry === "object"
          ? (entry as Record<string, unknown>)
          : {};
      if (typeof card.cardId !== "number" || typeof card.quantity !== "number")
        throw new AccountDeckError("account_deck_input_invalid");
      return { cardId: card.cardId, quantity: card.quantity };
    }),
    ...(body.iconId !== undefined && { iconId: body.iconId }),
    ...(typeof body.notes === "string" ? { notes: body.notes } : {}),
    ...(body.tableLayout && typeof body.tableLayout === "object"
      ? {
          tableLayout: body.tableLayout as NonNullable<
            AccountDeckDraftInput["tableLayout"]
          >,
        }
      : {}),
  };
}

function accountDeckPublicView(
  record: AccountDeckRecord,
): Omit<AccountDeckRecord, "ownerAccountId" | "deletedAt"> {
  return {
    cloudDeckId: record.cloudDeckId,
    deckVersion: record.deckVersion,
    deck: record.deck,
    validationStatus: record.validationStatus,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function accountDecksUnavailablePayload(): {
  error: { code: "account_decks_unavailable"; message: string };
} {
  return {
    error: {
      code: "account_decks_unavailable",
      message:
        "Die persönliche Deckbibliothek ist in diesem Serverprozess nicht aktiviert.",
    },
  };
}

function accountMatchStartPreferencesErrorPayload(): {
  error: {
    code: "account_match_start_preferences_invalid";
    message: string;
  };
} {
  return {
    error: {
      code: "account_match_start_preferences_invalid",
      message:
        "Die Matchstart-Vorbelegung enthält nicht erlaubte oder ungültige Werte.",
    },
  };
}

function accountDeckErrorPayload(error: AccountDeckError): {
  status: number;
  payload: { error: { code: string; message: string } };
} {
  if (error.code === "account_deck_storage_invalid")
    return {
      status: 500,
      payload: {
        error: {
          code: error.code,
          message: "Die gespeicherten Deckdaten sind ungültig.",
        },
      },
    };
  if (error.code === "account_deck_limit_reached")
    return {
      status: 409,
      payload: {
        error: {
          code: error.code,
          message: "Das Limit persönlicher Decks ist erreicht.",
        },
      },
    };
  if (error.code === "account_deck_version_conflict")
    return {
      status: 409,
      payload: {
        error: {
          code: error.code,
          message: "Das Deck wurde inzwischen geändert. Bitte neu laden.",
        },
      },
    };
  if (
    error.code === "account_deck_not_found" ||
    error.code === "standard_deck_not_found"
  )
    return {
      status: 404,
      payload: { error: { code: error.code, message: "Deck nicht gefunden." } },
    };
  if (error.code === "account_deck_invalid")
    return {
      status: 422,
      payload: {
        error: {
          code: error.code,
          message: "Dieser Deckentwurf ist noch nicht spielfähig.",
        },
      },
    };
  return {
    status: 400,
    payload: {
      error: { code: error.code, message: "Die Deckdaten sind ungültig." },
    },
  };
}

function ensureMaintenanceTransport(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  if (!deploymentConfig.maintenanceEnabled) {
    sendJson(response, 403, {
      error: {
        code: "maintenance_unavailable",
        message:
          "Die Wartungs-Control-Plane ist in diesem Profil nicht aktiviert.",
      },
    });
    return false;
  }
  if (
    isLocalProductProfile(deploymentConfig) &&
    isMaintenanceClientAddressAllowed(request.socket.remoteAddress)
  )
    return true;
  if (!isMaintenanceTlsRequest(request, deploymentConfig)) {
    sendJson(response, 403, {
      error: {
        code: "maintenance_unavailable",
        message:
          "Die Wartungs-Control-Plane ist in diesem Transportprofil nicht verfügbar.",
      },
    });
    return false;
  }
  return true;
}

function ensureLocalCardImageMaintenanceAccess(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  if (
    isLocalProductProfile(deploymentConfig) &&
    isMaintenanceClientAddressAllowed(request.socket.remoteAddress)
  )
    return true;
  sendJson(response, 403, {
    error: {
      code: "card_image_maintenance_local_only",
      message:
        "Die Kartenbildverwaltung ist ausschließlich direkt auf dem lokalen NETGRID-System verfügbar.",
    },
  });
  return false;
}

async function ensureMaintenanceAuthenticated(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
  maintenanceAuth: MaintenanceAuthService,
): Promise<boolean> {
  if (!ensureMaintenanceTransport(response, request, deploymentConfig))
    return false;
  if (!(await maintenanceAuth.isInitialized())) {
    sendJson(response, 503, maintenanceAuthUninitializedPayload());
    return false;
  }
  const auth = await maintenanceAuth.authenticateSession(
    maintenanceSessionToken(request),
  );
  if (!auth.ok) {
    sendJson(response, 401, maintenanceAuthRequiredPayload());
    return false;
  }
  return true;
}

async function ensureMaintenanceMutationAccess(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
  maintenanceAuth: MaintenanceAuthService,
): Promise<boolean> {
  if (
    !(await ensureMaintenanceAuthenticated(
      response,
      request,
      deploymentConfig,
      maintenanceAuth,
    ))
  )
    return false;
  if (!ensureMaintenanceOrigin(response, request, deploymentConfig))
    return false;
  const csrfHeader = firstHeaderValue(request.headers["x-netgrid-csrf"]);
  if (
    !(await maintenanceAuth.verifyCsrf(
      maintenanceSessionToken(request),
      csrfHeader,
    ))
  ) {
    sendJson(response, 403, maintenanceRequestRejectedPayload());
    return false;
  }
  return true;
}

function ensureMaintenanceOrigin(
  response: ServerResponse,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  const origin = firstHeaderValue(request.headers.origin);
  if (
    !origin ||
    !isOriginAllowed(origin, {
      ...deploymentConfig,
      allowedOrigins: deploymentConfig.maintenanceAllowedOrigins,
    })
  ) {
    sendJson(response, 403, maintenanceRequestRejectedPayload());
    return false;
  }
  return true;
}

function isSensitiveMaintenanceOperation(
  pathname: string,
  method: string | undefined,
): boolean {
  if (method !== "POST") return false;
  return (
    pathname === "/api/storage/maintenance/cleanup/apply" ||
    pathname === "/api/storage/maintenance/cleanup/policy" ||
    pathname === "/api/storage/maintenance/cleanup/policy/run" ||
    pathname === "/api/storage/maintenance/snapshot-compaction/apply" ||
    pathname === "/api/storage/maintenance/accounts/access-policy" ||
    /^\/api\/storage\/maintenance\/accounts\/[^/]+\/password$/.test(pathname) ||
    /\/api\/storage\/maintenance\/matches\/[^/]+\/recovery-access$/.test(
      pathname,
    )
  );
}

export function mayAccessLocalReadOnlyAnalysisWithoutMaintenanceAuth(
  request: IncomingMessage,
  pathname: string,
  deploymentConfig: DeploymentConfig,
): boolean {
  if (request.method !== "GET") return false;
  if (!isExplicitLocalReadOnlyAnalysisRoute(pathname)) return false;
  if (!isLocalProductProfile(deploymentConfig)) return false;
  const address = normalizeClientAddress(request.socket.remoteAddress);
  return address === "127.0.0.1" || address === "::1";
}

function isLocalProductProfile(deploymentConfig: DeploymentConfig): boolean {
  return (
    deploymentConfig.profile === "local" ||
    deploymentConfig.profile === "private_lan"
  );
}

function isExplicitLocalReadOnlyAnalysisRoute(pathname: string): boolean {
  return (
    MAINTENANCE_ANALYSIS_BUNDLE_ROUTE.test(pathname) ||
    /^\/api\/storage\/maintenance\/analysis\/matches\/[^/]+\/current-ai-input$/.test(
      pathname,
    ) ||
    MAINTENANCE_DECISION_ANALYSIS_ROUTE.test(pathname) ||
    MAINTENANCE_AI_TRACE_INDEX_ROUTE.test(pathname)
  );
}

function maintenanceSessionToken(request: IncomingMessage): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    if (name !== MAINTENANCE_SESSION_COOKIE_NAME) continue;
    const value = part.slice(separator + 1).trim();
    return value || undefined;
  }
  return undefined;
}

function maintenanceSessionCookie(
  sessionToken: string,
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): string {
  const secure = isMaintenanceTlsRequest(request, deploymentConfig)
    ? "; Secure"
    : "";
  return `${MAINTENANCE_SESSION_COOKIE_NAME}=${sessionToken}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${MAINTENANCE_SESSION_MAX_AGE_MINUTES * 60}${secure}`;
}

function clearMaintenanceSessionCookie(
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): string {
  const secure = isMaintenanceTlsRequest(request, deploymentConfig)
    ? "; Secure"
    : "";
  return `${MAINTENANCE_SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

function isMaintenanceTlsRequest(
  request: IncomingMessage,
  deploymentConfig: DeploymentConfig,
): boolean {
  if (
    (request.socket as IncomingMessage["socket"] & { encrypted?: boolean })
      .encrypted === true
  )
    return true;
  const remoteAddress = normalizeClientAddress(request.socket.remoteAddress);
  const trustedProxy = deploymentConfig.maintenanceTrustedProxyAddresses.some(
    (address) => normalizeClientAddress(address) === remoteAddress,
  );
  if (!trustedProxy) return false;
  return (
    firstHeaderValue(request.headers["x-forwarded-proto"])
      ?.split(",")[0]
      ?.trim()
      .toLowerCase() === "https"
  );
}

function firstHeaderValue(
  value: string | string[] | undefined,
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function maintenanceAuthUninitializedPayload(): {
  error: { code: string; message: string };
} {
  return {
    error: {
      code: "maintenance_auth_uninitialized",
      message:
        "Maintenance-Authentifizierung muss lokal durch den Betreiber initialisiert werden.",
    },
  };
}

function maintenanceAuthRequiredPayload(): {
  error: { code: string; message: string };
} {
  return {
    error: {
      code: "maintenance_auth_required",
      message: "Eine gültige Maintenance-Sitzung ist erforderlich.",
    },
  };
}

function maintenanceAuthInvalidPayload(): {
  error: { code: string; message: string };
} {
  return {
    error: {
      code: "maintenance_auth_invalid",
      message: "Anmeldung oder Passwortbestätigung ist fehlgeschlagen.",
    },
  };
}

function maintenanceRequestRejectedPayload(): {
  error: { code: string; message: string };
} {
  return {
    error: {
      code: "maintenance_request_rejected",
      message:
        "Die Maintenance-Anfrage wurde aus Sicherheitsgründen abgelehnt.",
    },
  };
}

function maintenanceReauthenticationRequiredPayload(): {
  error: { code: string; message: string };
} {
  return {
    error: {
      code: "maintenance_reauthentication_required",
      message: "Diese Operation verlangt eine frische Passwortbestätigung.",
    },
  };
}

function maintenanceUnavailablePayload(): {
  error: { code: "maintenance_unavailable"; message: string };
} {
  return {
    error: {
      code: "maintenance_unavailable",
      message:
        "Storage-Wartungsdaten sind nur für lokalen SQLite-Storage verfügbar.",
    },
  };
}

function maintenanceFiltersFromSearch(
  searchParams: URLSearchParams,
): StorageMaintenanceMatchFilters {
  const filters: StorageMaintenanceMatchFilters = {};
  const status = maintenanceStatus(searchParams.get("status"));
  if (status) filters.status = status;
  const terminal = searchParams.get("terminal");
  if (terminal === "true") filters.terminal = true;
  if (terminal === "false") filters.terminal = false;
  const mode = maintenanceMode(searchParams.get("mode"));
  if (mode) filters.mode = mode;
  const olderThanDays = numberParam(searchParams.get("olderThanDays"));
  if (olderThanDays !== undefined) filters.olderThanDays = olderThanDays;
  const largerThanBytes = numberParam(searchParams.get("largerThanBytes"));
  if (largerThanBytes !== undefined) filters.largerThanBytes = largerThanBytes;
  const limitParam = searchParams.get("limit");
  const limit = numberParam(limitParam);
  if (limit !== undefined) filters.limit = limit;
  else if (limitParam !== "all") filters.limit = 50;
  return filters;
}

function maintenanceAnalysisFiltersFromSearch(searchParams: URLSearchParams): {
  side?: "runner" | "corp";
  turn?: number;
  fromDecision?: number;
  toDecision?: number;
  afterEventIndex?: number;
  eventLimit?: number;
  includeEvents?: boolean;
  includeDecisionTraces?: boolean;
  includeBeliefState?: boolean;
  includeOwnDeckSnapshot?: boolean;
} {
  const filters: {
    side?: "runner" | "corp";
    turn?: number;
    fromDecision?: number;
    toDecision?: number;
    afterEventIndex?: number;
    eventLimit?: number;
    includeEvents?: boolean;
    includeDecisionTraces?: boolean;
    includeBeliefState?: boolean;
    includeOwnDeckSnapshot?: boolean;
  } = {};
  const side = searchParams.get("side");
  if (side === "runner" || side === "corp") filters.side = side;
  for (const [queryName, field] of [
    ["turn", "turn"],
    ["fromDecision", "fromDecision"],
    ["toDecision", "toDecision"],
    ["afterEventIndex", "afterEventIndex"],
    ["eventLimit", "eventLimit"],
  ] as const) {
    const value = nonNegativeIntegerParam(searchParams.get(queryName));
    if (value !== undefined) filters[field] = value;
  }
  if (searchParams.get("includeEvents") === "false")
    filters.includeEvents = false;
  if (searchParams.get("includeDecisionTraces") === "false")
    filters.includeDecisionTraces = false;
  if (searchParams.get("includeBeliefState") === "true")
    filters.includeBeliefState = true;
  if (searchParams.get("includeOwnDeckSnapshot") === "true")
    filters.includeOwnDeckSnapshot = true;
  return filters;
}

function maintenanceCleanupFiltersFromBody(
  body: Record<string, unknown>,
): StorageMaintenanceCleanupFilters {
  const statuses = Array.isArray(body.statuses)
    ? body.statuses
        .map((status) =>
          maintenanceStatus(typeof status === "string" ? status : null),
        )
        .filter((status): status is MatchStatus => Boolean(status))
    : [];
  const olderThanMinutes = positiveInteger(
    body.olderThanMinutes,
    60,
    1,
    525_600,
  );
  const limit = positiveInteger(body.limit, 100, 1, 500);
  return {
    statuses: [...new Set(statuses)],
    olderThanMinutes,
    limit,
    includeProtected: body.includeProtected === true,
  };
}

function maintenanceCleanupPolicyFromBody(
  body: Record<string, unknown>,
): StorageMaintenanceCleanupPolicyInput {
  const filters = maintenanceCleanupFiltersFromBody({
    statuses: body.statuses,
    olderThanMinutes: 60,
    limit: body.limit,
    includeProtected: body.includeProtected,
  });
  return {
    enabled: body.enabled === true,
    statuses: filters.statuses,
    olderThanDays: positiveInteger(body.olderThanDays, 3, 1, 3650),
    limit: filters.limit ?? 100,
    includeProtected: body.includeProtected === true,
    vacuumAfter: body.vacuumAfter === true,
    createBackup: body.createBackup === true,
  };
}

function maintenanceCleanupApplyFromBody(
  body: Record<string, unknown>,
): StorageMaintenanceCleanupApplyInput | undefined {
  if (typeof body.previewId !== "string" || body.previewId.length === 0)
    return undefined;
  return {
    filters: maintenanceCleanupFiltersFromBody(body),
    previewId: body.previewId,
    ...(body.createBackup === true ? { createBackup: true } : {}),
    ...(body.vacuumAfter === true ? { vacuumAfter: true } : {}),
  };
}

function maintenanceCleanupErrorPayload(error: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const message = error instanceof Error ? error.message : "";
  if (message === "maintenance_preview_mismatch") {
    return {
      status: 409,
      code: "cleanup_preview_mismatch",
      message:
        "Die Vorschau ist nicht mehr aktuell. Bitte neu prüfen und danach löschen.",
    };
  }
  if (message === "maintenance_no_matches") {
    return {
      status: 409,
      code: "cleanup_no_matches",
      message: "Keine Matches erfüllen die aktuellen Löschfilter.",
    };
  }
  if (error instanceof StorageError) {
    return {
      status: 500,
      code: "cleanup_storage_error",
      message: "Cleanup wurde wegen eines Storage-Fehlers abgebrochen.",
    };
  }
  return {
    status: 500,
    code: "cleanup_failed",
    message: "Cleanup konnte nicht abgeschlossen werden.",
  };
}

function maintenanceStatus(value: string | null): MatchStatus | undefined {
  if (
    value === "pending" ||
    value === "waiting_for_runner" ||
    value === "waiting_for_corp" ||
    value === "waiting_for_joiner_decks" ||
    value === "ready_check" ||
    value === "countdown" ||
    value === "active" ||
    value === "cancelled" ||
    value === "abandoned" ||
    value === "forfeited" ||
    value === "finished"
  ) {
    return value;
  }
  return undefined;
}

function maintenanceMode(value: string | null): MatchMode | undefined {
  if (
    value === "human_vs_human" ||
    value === "human_runner_vs_corp_ai" ||
    value === "human_corp_vs_runner_ai" ||
    value === "ai_vs_ai"
  )
    return value;
  return undefined;
}

function numberParam(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function nonNegativeIntegerParam(value: string | null): number | undefined {
  const parsed = numberParam(value);
  return parsed === undefined || parsed < 0 ? undefined : Math.floor(parsed);
}

function positiveInteger(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed =
    typeof value === "number" || typeof value === "string"
      ? Number(value)
      : NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

export function isMaintenanceClientAddressAllowed(
  value: string | undefined,
): boolean {
  const address = normalizeClientAddress(value);
  if (!address) return false;
  if (address === "::1" || address === "localhost") return true;
  const parts = address.split(".").map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  )
    return false;
  return parts[0] === 127;
}

function normalizeClientAddress(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().toLowerCase();
  if (trimmed.startsWith("::ffff:")) return trimmed.slice("::ffff:".length);
  return trimmed;
}

function bearerToken(request: IncomingMessage): string | undefined {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return undefined;
  return header.slice("Bearer ".length);
}

function opposite(side: Side): Side {
  return side === "runner" ? "corp" : "runner";
}

function originOfHeader(
  value: string | string[] | undefined,
): string | undefined {
  const header = Array.isArray(value) ? value[0] : value;
  if (!header) return undefined;
  try {
    return new URL(header).origin;
  } catch {
    return undefined;
  }
}

function safeCloseReason(reason: string | undefined): string | undefined {
  if (!reason) return undefined;
  return redactSensitiveText(reason).slice(0, 120);
}

function isDifficulty(value: unknown): value is AiDifficulty {
  return value === "easy" || value === "normal" || value === "hard";
}

function isAiPacingMode(
  value: unknown,
): value is NonNullable<
  Parameters<MultiplayerService["createMatch"]>[0]["aiPacingMode"]
> {
  return value === "fast" || value === "paced" || value === "manual";
}

function isAiDecisionTraceMode(
  value: unknown,
): value is NonNullable<
  Parameters<MultiplayerService["createMatch"]>[0]["aiTraceMode"]
> {
  return value === "summary" || value === "detailed";
}

/** The stored receipt also binds the state hash, which stays on the server. */
function clientActionReceipt(
  receipt: ActionReceipt,
): Omit<ActionReceipt, "stateHashAfter"> {
  const { stateHashAfter: _stateHashAfter, ...clientReceipt } = receipt;
  return clientReceipt;
}

function replayPerspectiveFromParam(
  value: string | null,
): ReplayPerspective | undefined {
  if (!value) return "runner";
  if (value === "runner" || value === "corp" || value === "local_analysis")
    return value;
  return undefined;
}

function deckErrorMessage(error: unknown): string {
  if (isAiDeckSnapshotRuntimeError(error))
    return aiDeckSnapshotHttpErrorMessage(error.code);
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

function deckErrorCode(error: unknown): string {
  return isAiDeckSnapshotRuntimeError(error) ? error.code : "deck_invalid";
}

function aiDeckSnapshotHttpErrorMessage(code: string): string {
  switch (code) {
    case "ai_deck_snapshot_missing":
      return "Der Deck-Snapshot des Bots fehlt.";
    case "ai_deck_snapshot_empty":
      return "Der Deck-Snapshot des Bots enthält keine Karten.";
    case "ai_deck_snapshot_side_mismatch":
      return "Der Deck-Snapshot des Bots passt nicht zur Seite des Bots.";
    case "ai_deck_snapshot_unknown_card":
      return "Der Deck-Snapshot des Bots enthält eine Karte außerhalb des Runtime-Card-Pools.";
    case "ai_deck_snapshot_stale":
      return "Der Deck-Snapshot des Bots passt nicht zum gewählten Deck.";
    case "ai_deck_snapshot_invalid":
      return "Der Deck-Snapshot des Bots ist ungültig.";
    default:
      return "Der Deck-Snapshot des Bots ist nicht matchstartfähig.";
  }
}
import { isWindowHoldMode, type WindowHoldMode } from "@netgrid/shared";
