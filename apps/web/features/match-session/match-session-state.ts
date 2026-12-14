import type { ApiLobbyPayload, ApiSidePayload } from "@netgrid/shared";
import type { SessionInfo } from "../../app/session-recovery";

export type MatchView = ApiLobbyPayload | ApiSidePayload;
export type MatchSessionBinding = {
  session: SessionInfo | null;
  revision: number;
};
type MatchSessionSnapshot = MatchSessionBinding & { view: MatchView | null };

/** One synchronous owner for HTTP and WebSocket views of the active session. */
export function createMatchSessionState() {
  const sessionRef: { current: SessionInfo | null } = { current: null };
  let snapshot: MatchSessionSnapshot = {
    session: null,
    revision: 0,
    view: null,
  };
  let latestMatchVersion: number | undefined;
  const listeners = new Set<() => void>();
  const publish = (next: MatchSessionSnapshot) => {
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const captureSession = (): MatchSessionBinding => ({
    session: snapshot.session,
    revision: snapshot.revision,
  });
  const isCurrent = (binding: MatchSessionBinding) =>
    binding.session === snapshot.session &&
    binding.revision === snapshot.revision;
  const setSession = (session: SessionInfo | null): MatchSessionBinding => {
    if (session === snapshot.session) return captureSession();
    const sameMatchSide =
      session &&
      snapshot.session &&
      session.matchId === snapshot.session.matchId &&
      session.side === snapshot.session.side;
    // Credential renewal keeps the accepted version of the same match side.
    // Leaving or choosing another side/match explicitly starts a new scope.
    if (!sameMatchSide) latestMatchVersion = undefined;
    sessionRef.current = session;
    publish({
      session,
      revision: snapshot.revision + 1,
      view: sameMatchSide ? snapshot.view : null,
    });
    return captureSession();
  };
  const acceptView = (
    view: MatchView | null,
    binding: MatchSessionBinding,
  ): boolean => {
    if (!isCurrent(binding)) return false;
    if (view) {
      if (
        !snapshot.session ||
        view.matchId !== snapshot.session.matchId ||
        view.side !== snapshot.session.side ||
        (latestMatchVersion !== undefined &&
          view.matchVersion < latestMatchVersion)
      )
        return false;
      latestMatchVersion = view.matchVersion;
    }
    if (snapshot.view !== view) publish({ ...snapshot, view });
    return true;
  };
  return {
    sessionRef,
    captureSession,
    isCurrent,
    setSession,
    acceptView,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    updateOpponentStatus(
      opponentStatus: MatchView["opponentStatus"],
      binding: MatchSessionBinding,
    ) {
      if (!isCurrent(binding) || !snapshot.view) return;
      publish({ ...snapshot, view: { ...snapshot.view, opponentStatus } });
    },
  };
}

export type MatchSessionState = ReturnType<typeof createMatchSessionState>;
