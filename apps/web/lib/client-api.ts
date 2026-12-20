import {
  isApiMatchCardPool,
  type ApiCreateMatchResponse,
  type ApiJoinMatchResponse,
  type ApiLobbyPayload,
  type ApiPersonalRecentResults,
  type ApiPublicMatchListEntry,
  type ApiSidePayload,
  type Side,
} from "@netgrid/shared";
import type { LegalAction } from "./presented-player-view";

import {
  buildMaintenanceAiTraceDetailPath,
  buildMaintenanceAiTraceEnablePath,
  buildMaintenanceAiTraceIndexPath,
  findForbiddenMaintenanceMarkers,
  type MaintenanceAiTraceDetail,
  type MaintenanceAiTraceIndexEntry,
} from "../app/maintenance";
import type { SessionInfo } from "../app/session-recovery";

import { configuredServerHttp } from "./server-endpoint";
const serverUnreachableNotice = () =>
  `Multiplayer-Server nicht erreichbar (${configuredServerHttp()}). Bitte starte den lokalen Multiplayer-Server und versuche es erneut.`;

type ClientPayload = ApiSidePayload;
type LobbyClientPayload = ApiLobbyPayload;
type CreateMatchResponse = ApiCreateMatchResponse;
type JoinMatchResponse = ApiJoinMatchResponse;

export type AiDecisionPreview = {
  matchId: string;
  matchVersion: number;
  stateVersion: number;
  requestedBy: Side;
  side: Side;
  generatedAt: string;
  actionId: string;
  actionOfferId: number;
  actionType: LegalAction["type"];
  actionLabel: string;
  reasonCode: string;
  explanation: string;
  fallbackUsed: boolean;
  timeoutUsed?: boolean;
  confidence?: number;
  selectedChoices?: Record<string, unknown>;
  advisorProfileId: string;
  advisorDifficulty: "easy" | "normal" | "hard";
  advisorMode: "fresh_human_side_takeover";
  detail: Record<string, unknown>;
};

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

export type PublicMatchEntry = ApiPublicMatchListEntry;

export type PublicMatchesResponse = {
  matches?: PublicMatchEntry[];
  error?: { message: string };
};

export type RecentGameResultsResponse = Partial<ApiPersonalRecentResults> & {
  error?: { message: string };
};

export function fromInitialResponse(
  response: CreateMatchResponse,
  side: Side,
): ClientPayload {
  if (!response.playerView) throw new Error("Match ist noch nicht aktiv.");
  const winner = response.winner ?? response.playerView.winner;
  const payload: ClientPayload = {
    matchId: response.matchId,
    matchStatus:
      response.matchStatus ??
      (response.mode === "human_vs_human" ? "pending" : "active"),
    matchVersion: response.matchVersion,
    isPublic: response.isPublic,
    side,
    playerView: response.playerView,
    ...(response.cardOrders && { cardOrders: response.cardOrders }),
    opponentStatus: response.opponentStatus,
    ...(response.deckIcons && { deckIcons: response.deckIcons }),
    ...(response.ownPortrait && { ownPortrait: response.ownPortrait }),
  };
  if (response.playerClock) payload.playerClock = response.playerClock;
  if (response.aiTurnPresentation)
    payload.aiTurnPresentation = response.aiTurnPresentation;
  if (winner) payload.winner = winner;
  if (response.finalStateHash) payload.finalStateHash = response.finalStateHash;
  if (response.seriesGame) payload.seriesGame = response.seriesGame;
  if (response.resultSummary) payload.resultSummary = response.resultSummary;
  if (response.retentionProtected)
    payload.retentionProtected = response.retentionProtected;
  if (response.retentionProtectedAt)
    payload.retentionProtectedAt = response.retentionProtectedAt;
  return payload;
}

export function fromJoinedResponse(response: JoinMatchResponse): ClientPayload {
  if (!response.playerView) throw new Error("Match ist noch nicht aktiv.");
  const winner = response.winner ?? response.playerView.winner;
  const payload: ClientPayload = {
    matchId: response.matchId,
    matchStatus: response.matchStatus ?? "active",
    matchVersion: response.matchVersion,
    isPublic: response.isPublic,
    side: response.side,
    playerView: response.playerView,
    ...(response.cardOrders && { cardOrders: response.cardOrders }),
    opponentStatus: response.opponentStatus,
    ...(response.deckIcons && { deckIcons: response.deckIcons }),
    ...(response.ownPortrait && { ownPortrait: response.ownPortrait }),
  };
  if (response.playerClock) payload.playerClock = response.playerClock;
  if (response.aiTurnPresentation)
    payload.aiTurnPresentation = response.aiTurnPresentation;
  if (response.pendingUndo) payload.pendingUndo = response.pendingUndo;
  if (winner) payload.winner = winner;
  if (response.finalStateHash) payload.finalStateHash = response.finalStateHash;
  if (response.seriesGame) payload.seriesGame = response.seriesGame;
  if (response.resultSummary) payload.resultSummary = response.resultSummary;
  if (response.retentionProtected)
    payload.retentionProtected = response.retentionProtected;
  if (response.retentionProtectedAt)
    payload.retentionProtectedAt = response.retentionProtectedAt;
  return payload;
}

export function lobbyFromInitialResponse(
  response: CreateMatchResponse,
  side: Side,
): LobbyClientPayload {
  return {
    matchId: response.matchId,
    matchStatus: response.matchStatus ?? "pending",
    matchVersion: response.matchVersion,
    isPublic: response.isPublic,
    side,
    eventTail: [],
    opponentStatus: response.opponentStatus,
    ...(response.playerClock ? { playerClock: response.playerClock } : {}),
    ...(response.pendingDeckHandshake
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
    ...(response.seriesWaitPaused && { seriesWaitPaused: true as const }),
    ...(response.seriesJoinDeadline && { seriesJoinDeadline: response.seriesJoinDeadline }),
    ...(response.lobby ? { startLobby: response.lobby } : {}),
  };
}

export function lobbyFromJoinedResponse(
  response: JoinMatchResponse,
): LobbyClientPayload {
  return {
    matchId: response.matchId,
    matchStatus: response.matchStatus ?? "ready_check",
    matchVersion: response.matchVersion,
    isPublic: response.isPublic,
    side: response.side,
    eventTail: response.eventTail ?? [],
    opponentStatus: response.opponentStatus,
    ...(response.playerClock ? { playerClock: response.playerClock } : {}),
    ...(response.seriesWaitPaused && { seriesWaitPaused: true as const }),
    ...(response.seriesJoinDeadline && { seriesJoinDeadline: response.seriesJoinDeadline }),
    ...(response.lobby ? { startLobby: response.lobby } : {}),
  };
}

export function normalizeWebSocketUrl(value: string): string {
  return value
    .trim()
    .replace(/\s+(:\d+(?:\/|$|[?#]))/g, "$1")
    .replace(/\s+(?=\/ws(?:$|[?#]))/, "");
}

export async function bootstrap(
  session: SessionInfo,
): Promise<ClientPayload | LobbyClientPayload | null> {
  let response: Response;
  try {
    response = await fetch(
      `${configuredServerHttp()}/api/matches/${encodeURIComponent(session.matchId)}/bootstrap?side=${session.side}`,
      {
        headers: { authorization: `Bearer ${session.sessionToken}` },
        cache: "no-store",
      },
    );
  } catch {
    throw new ServerConnectionError();
  }
  if (!response.ok) return null;
  return (await response.json()) as ClientPayload | LobbyClientPayload;
}

export async function fetchPublicMatches(): Promise<PublicMatchesResponse> {
  let response: Response;
  try {
    response = await fetch(`${configuredServerHttp()}/api/public/matches`, {
      cache: "no-store",
    });
  } catch {
    throw new ServerConnectionError();
  }
  if ([502,503,504].includes(response.status)) throw new ServerConnectionError();
  if (!response.ok) {
    let payload: PublicMatchesResponse | undefined;
    try {
      payload = (await response.json()) as PublicMatchesResponse;
    } catch {
      payload = undefined;
    }
    if (payload?.error?.message)
      return { error: { message: payload.error.message } };
    if (response.status === 404) {
      return {
        error: {
          message:
            "Dein Multiplayer-Server unterstützt öffentliche Spiele noch nicht. Bitte den Server neu starten oder auf den aktuellen Stand bringen.",
        },
      };
    }
    return {
      error: { message: "Öffentliche Spiele konnten nicht geladen werden." },
    };
  }
  const payload = (await response.json()) as PublicMatchesResponse;
  if (
    !payload ||
    !Array.isArray(payload.matches) ||
    payload.matches.some(
      (entry) => !entry || !isApiMatchCardPool(entry.cardPool),
    )
  ) {
    return {
      error: {
        message: "public_matches_card_pool_invalid",
      },
    };
  }
  return payload;
}

export async function fetchPersonalRecentGameResults(): Promise<RecentGameResultsResponse> {
  let response: Response;
  try {
    response = await fetch(
      `${configuredServerHttp()}/api/account/recent-results?limit=20`,
      { cache: "no-store", credentials: "include" },
    );
  } catch {
    throw new ServerConnectionError();
  }
  if (!response.ok) {
    let payload: RecentGameResultsResponse | undefined;
    try {
      payload = (await response.json()) as RecentGameResultsResponse;
    } catch {
      payload = undefined;
    }
    if (payload?.error?.message)
      return { error: { message: payload.error.message } };
    if (response.status === 404) {
      return {
        error: {
          message:
            "Dein Multiplayer-Server unterstützt persönliche Spiele noch nicht. Bitte den Server neu starten oder auf den aktuellen Stand bringen.",
        },
      };
    }
    return {
      error: { message: "Meine Spiele konnten nicht geladen werden." },
    };
  }
  return (await response.json()) as RecentGameResultsResponse;
}

export async function enableAiDecisionDebugTracing(
  matchId: string,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(
      `${configuredServerHttp()}${buildMaintenanceAiTraceEnablePath(matchId)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "detailed" }),
      },
    );
  } catch {
    throw new ServerConnectionError();
  }
  const payload = (await response.json()) as {
    match?: unknown;
    error?: { message?: string };
  };
  if (!response.ok)
    throw new Error(
      payload.error?.message ?? "KI-Trace konnte nicht aktiviert werden.",
    );
  const markers = findForbiddenMaintenanceMarkers(payload);
  if (markers.length > 0)
    throw new Error(
      "KI-Trace-Aktivierung wurde wegen Redaktionsprüfung blockiert.",
    );
}

export async function fetchAiDecisionDebugTraceIndex(
  matchId: string,
): Promise<MaintenanceAiTraceIndexEntry[]> {
  let response: Response;
  try {
    response = await fetch(
      `${configuredServerHttp()}${buildMaintenanceAiTraceIndexPath(matchId)}`,
      { cache: "no-store" },
    );
  } catch {
    throw new ServerConnectionError();
  }
  const payload = (await response.json()) as {
    traces?: MaintenanceAiTraceIndexEntry[];
    error?: { message?: string };
  };
  if (!response.ok)
    throw new Error(
      payload.error?.message ??
        "KI-Trace-Timeline konnte nicht geladen werden.",
    );
  const markers = findForbiddenMaintenanceMarkers(payload);
  if (markers.length > 0)
    throw new Error(
      "KI-Trace-Timeline wurde wegen Redaktionsprüfung blockiert.",
    );
  return payload.traces ?? [];
}

export async function fetchAiDecisionDebugTraceDetail(
  matchId: string,
  decisionIndex: number,
): Promise<MaintenanceAiTraceDetail> {
  let response: Response;
  try {
    response = await fetch(
      `${configuredServerHttp()}${buildMaintenanceAiTraceDetailPath(matchId, decisionIndex)}`,
      { cache: "no-store" },
    );
  } catch {
    throw new ServerConnectionError();
  }
  const payload = (await response.json()) as
    | MaintenanceAiTraceDetail
    | { error?: { message?: string } };
  if (!response.ok)
    throw new Error(
      "error" in payload
        ? (payload.error?.message ??
            "KI-Trace-Detail konnte nicht geladen werden.")
        : "KI-Trace-Detail konnte nicht geladen werden.",
    );
  const markers = findForbiddenMaintenanceMarkers(payload);
  if (markers.length > 0)
    throw new Error("KI-Trace-Detail wurde wegen Redaktionsprüfung blockiert.");
  return payload as MaintenanceAiTraceDetail;
}

export async function fetchAiDecisionPreview(
  session: SessionInfo,
  payload: ClientPayload,
): Promise<AiDecisionPreview> {
  let response: Response;
  try {
    response = await fetch(
      `${configuredServerHttp()}/api/matches/${encodeURIComponent(session.matchId)}/ai-preview`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({
          side: session.side,
          targetSide: session.side,
          knownStateVersion: payload.playerView.stateVersion,
          knownMatchVersion: payload.matchVersion,
        }),
      },
    );
  } catch {
    throw new ServerConnectionError();
  }
  const previewPayload = (await response.json()) as {
    ok?: boolean;
    preview?: AiDecisionPreview;
    error?: { message?: string };
  };
  const markers = findForbiddenMaintenanceMarkers(
    previewPayload.preview ?? previewPayload.error ?? {},
  );
  if (markers.length > 0)
    throw new Error("KI-Preview wurde wegen Redaktionsprüfung blockiert.");
  if (!response.ok || !previewPayload.preview)
    throw new Error(
      previewPayload.error?.message ??
        "KI-Preview konnte nicht geladen werden.",
    );
  return previewPayload.preview;
}

export async function fetchPreparedAiDecisionDebug(
  session: SessionInfo,
  payload: ClientPayload,
): Promise<PreparedAiDecisionDebug> {
  let response: Response;
  try {
    response = await fetch(
      `${configuredServerHttp()}/api/matches/${encodeURIComponent(session.matchId)}/ai-decision-debug`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({
          side: session.side,
          knownStateVersion: payload.playerView.stateVersion,
          knownMatchVersion: payload.matchVersion,
        }),
      },
    );
  } catch {
    throw new ServerConnectionError();
  }
  const result = (await response.json()) as {
    ok?: boolean;
    prepared?: PreparedAiDecisionDebug;
    error?: { message?: string };
  };
  // The prepared-decision inspector is an explicit local developer surface.
  // Its separately authenticated payload deliberately contains the acting
  // AI's hand snapshot; normal PlayerViews, events and advisor previews still
  // retain the generic redaction guard above.
  if (!response.ok || !result.prepared)
    throw new Error(
      result.error?.message ??
        "Die nächste KI-Entscheidung konnte nicht vorbereitet werden.",
    );
  return result.prepared;
}

export async function postJson<T>(
  path: string,
  body: unknown,
  csrfToken?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${configuredServerHttp()}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(csrfToken ? { "x-netgrid-csrf": csrfToken } : {}),
      },
      credentials: "include",
      body: JSON.stringify(body),
    });
  } catch {
    throw new ServerConnectionError();
  }
  return (await response.json()) as T;
}

export class ServerConnectionError extends Error {
  constructor() {
    super(serverUnreachableNotice());
    this.name = "ServerConnectionError";
  }
}

export function serverErrorNotice(error: unknown, fallback: string): string {
  if (error instanceof ServerConnectionError) return error.message;
  if (error instanceof TypeError && /fetch|network|failed/i.test(error.message))
    return serverUnreachableNotice();
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
