import type {
  ApiCreateMatchResponse,
  ApiJoinMatchResponse,
} from "@netgrid/shared";
import type { useTranslations } from "use-intl/react";
import type { SessionInfo } from "../../app/session-recovery";
import {
  fromInitialResponse,
  fromJoinedResponse,
  lobbyFromInitialResponse,
  lobbyFromJoinedResponse,
} from "../../lib/client-api";
import type { MatchSessionState, MatchView } from "./match-session-state";
import type { MatchSessionStorage } from "./match-session-storage";
export type { MatchView } from "./match-session-state";
export type MatchFeedback = {
  noticeT: ReturnType<typeof useTranslations<"Notices">>;
  setNotice: (message: string, kind?: import("./notice-history").NoticeKind) => void;
  confirmNotice: (message: string) => void;
  localizedUserError: (error: { code: string }) => string;
};
export function joinedView(response: ApiJoinMatchResponse): MatchView {
  return response.lobby || !response.playerView
    ? lobbyFromJoinedResponse(response)
    : fromJoinedResponse(response);
}
export function matchTransitions({
  sessionState,
  storage,
  presentMatchStartLogo,
}: {
  sessionState: MatchSessionState;
  storage: MatchSessionStorage;
  presentMatchStartLogo: (id: string) => void;
}) {
  const { setSession, acceptView: showView } = sessionState;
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
    const binding = setSession(nextSession);
    if (showView(view, binding) && "playerView" in view)
      presentMatchStartLogo(created.matchId);
    storage.persist(nextSession, sessionState.getSnapshot().view ?? undefined);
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
      ...(joined.mode ? { mode: joined.mode } : {}),
    };
    const binding = setSession(nextSession);
    showView(view, binding);
    storage.persist(nextSession, sessionState.getSnapshot().view ?? undefined);
    return view;
  }
  return { showView, openHost, openJoined, setSession, sessionState, storage };
}
export type MatchTransitions = ReturnType<typeof matchTransitions>;
