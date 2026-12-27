import {
  isApiMatchCardPool,
  type ReplaySharing,
  isReplaySharing,
  isLobbyOptions,
  type LobbyOptions,
  isRulesFormatId,
  RULES_FORMAT_REVISION,
  type RulesFormatId,
  isApiUserErrorCode,
  type ApiMatchCardPool,
} from "@netgrid/shared";
import { configuredServerHttp } from "../../lib/server-endpoint";

export class JoinCardPoolError extends Error {
  readonly owner = "match_join_info";
  constructor(readonly code: string) {
    super(code);
    this.name = "JoinCardPoolError";
  }
}

/** The invitation's server-owned pool is independent of local host preferences. */
export async function fetchJoinCardPool(
  matchId: string,
  token: string,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<{
  lobbyOptions?: LobbyOptions;
  hostReplaySharing?: ReplaySharing;
  preselectedDecks?: boolean;
  cardPool: ApiMatchCardPool;
  rulesFormatId: RulesFormatId;
}> {
  const query = new URLSearchParams();
  if (token) query.set("token", token);
  const response = await fetcher(
    `${configuredServerHttp()}/api/matches/${encodeURIComponent(matchId)}/join-info?${query}`,
    { cache: "no-store", credentials: "include", signal },
  );
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new JoinCardPoolError("join_info_response_invalid");
  }
  if (!payload || typeof payload !== "object")
    throw new JoinCardPoolError("join_info_response_invalid");
  if ("code" in payload && typeof payload.code === "string") {
    if (
      "diagnosticCode" in payload &&
      (payload.diagnosticCode === "join_info_card_pool_missing" ||
        payload.diagnosticCode === "join_info_card_pool_invalid")
    )
      throw new JoinCardPoolError(payload.diagnosticCode);
    throw new JoinCardPoolError(
      isApiUserErrorCode(payload.code) ? payload.code : "join_info_rejected",
    );
  }
  if (!response.ok) throw new JoinCardPoolError("join_info_request_failed");
  if (!("matchId" in payload) || payload.matchId !== matchId)
    throw new JoinCardPoolError("join_info_match_mismatch");
  if (!("cardPool" in payload))
    throw new JoinCardPoolError("join_info_card_pool_missing");
  const pool = payload.cardPool;
  if (!isApiMatchCardPool(pool))
    throw new JoinCardPoolError("join_info_card_pool_invalid");
  if (
    !("rulesFormatId" in payload) ||
    !isRulesFormatId(payload.rulesFormatId) ||
    !("rulesFormatRevision" in payload) ||
    payload.rulesFormatRevision !== RULES_FORMAT_REVISION
  )
    throw new JoinCardPoolError("join_info_rules_format_invalid");
  const lobbyOptions =
    "lobbyOptions" in payload ? payload.lobbyOptions : undefined;
  if (lobbyOptions !== undefined && !isLobbyOptions(lobbyOptions))
    throw new JoinCardPoolError("invalid_lobby_options");
  const hostReplaySharing =
    "hostReplaySharing" in payload ? payload.hostReplaySharing : undefined;
  if (hostReplaySharing !== undefined && !isReplaySharing(hostReplaySharing))
    throw new JoinCardPoolError("join_info_response_invalid");
  return {
    ...(hostReplaySharing && { hostReplaySharing }),
    cardPool: pool,
    ...("preselectedDecks" in payload && payload.preselectedDecks === true
      ? { preselectedDecks: true }
      : {}),
    rulesFormatId: payload.rulesFormatId,
    ...(lobbyOptions ? { lobbyOptions } : {}),
  };
}

export type JoinCardPoolState = { matchId: string; token: string } & (
  | Awaited<ReturnType<typeof fetchJoinCardPool>>
  | { error: { owner: "match_join_info"; code: string } }
);

export function beginJoinCardPoolPolling(
  matchId: string,
  token: string,
  publish: (state: JoinCardPoolState) => void,
  fetcher: typeof fetch = fetch,
): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let inFlight = false;
  const refresh = async () => {
    if (signal.aborted || inFlight) return;
    inFlight = true;
    let state: JoinCardPoolState;
    try {
      const context = await fetchJoinCardPool(matchId, token, signal, fetcher);
      state = { matchId, token, ...context };
    } catch (error) {
      state = {
        matchId,
        token,
        error: {
          owner: "match_join_info",
          code:
            error instanceof JoinCardPoolError
              ? error.code
              : "join_info_request_failed",
        },
      };
    } finally {
      inFlight = false;
    }
    if (!signal.aborted) publish(state);
  };
  const timer = setTimeout(refresh, 200);
  const interval = setInterval(refresh, 5000);
  return () => {
    controller.abort();
    clearTimeout(timer);
    clearInterval(interval);
  };
}
