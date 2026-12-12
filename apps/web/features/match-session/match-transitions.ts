import type {
  ApiCreateMatchResponse,
  ApiJoinMatchResponse,
  ApiLobbyPayload,
  ApiSidePayload,
} from "@netgrid/shared";
import type { useTranslations } from "use-intl/react";
import { persistSession, type SessionInfo } from "../../app/session-recovery";
import {
  fromInitialResponse,
  fromJoinedResponse,
  lobbyFromInitialResponse,
  lobbyFromJoinedResponse,
} from "../../lib/client-api";
export type MatchView = ApiLobbyPayload | ApiSidePayload;
export type MatchFeedback = {
  noticeT: ReturnType<typeof useTranslations<"Notices">>;
  setNotice: (message: string) => void;
  localizedUserError: (error: { code: string }) => string;
};
export function joinedView(response: ApiJoinMatchResponse): MatchView {
  return response.lobby || !response.playerView
    ? lobbyFromJoinedResponse(response)
    : fromJoinedResponse(response);
}
export function matchTransitions({
  setSession,
  setPayload,
  setLobby,
  presentMatchStartLogo,
}: {
  setSession: (value: SessionInfo | null) => void;
  setPayload: (value: ApiSidePayload | null) => void;
  setLobby: (value: ApiLobbyPayload | null) => void;
  presentMatchStartLogo: (id: string) => void;
}) {
  const showView = (view: MatchView | null) => {
    setPayload(view && "playerView" in view ? view : null);
    setLobby(view && !("playerView" in view) ? view : null);
  };
  function openHost(created: ApiCreateMatchResponse, displayName: string) {
    const view =
      created.lobby || created.pendingDeckHandshake || !created.playerView
        ? lobbyFromInitialResponse(created, created.hostSide)
        : fromInitialResponse(created, created.hostSide);
    const nextSession: SessionInfo = {
      matchId: created.matchId,
      side: created.hostSide,
      sessionToken: created.hostSessionToken,
      reconnectToken: created.hostReconnectToken,
      webSocketUrl: created.webSocketUrl,
      displayName,
      mode: created.mode,
      ...(created.pendingDeckHandshake ? { pendingDeckHandshake: true } : {}),
      ...(created.joinUrl ? { joinUrl: created.joinUrl } : {}),
    };
    persistSession(nextSession);
    setSession(nextSession);
    if ("playerView" in view) presentMatchStartLogo(created.matchId);
    showView(view);
    return view;
  }
  function openJoined(joined: ApiJoinMatchResponse, displayName: string) {
    const view = joinedView(joined);
    const nextSession: SessionInfo = {
      matchId: joined.matchId,
      side: joined.side,
      sessionToken: joined.sessionToken,
      reconnectToken: joined.reconnectToken,
      webSocketUrl: joined.webSocketUrl,
      displayName,
    };
    persistSession(nextSession);
    setSession(nextSession);
    showView(view);
  }
  return { showView, openHost, openJoined, setSession };
}
export type MatchTransitions = ReturnType<typeof matchTransitions>;
