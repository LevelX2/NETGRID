import type {
  ApiLobbyPayload,
  ApiServerMessage,
  ApiSidePayload,
  BoardCardZone,
} from "@netgrid/shared";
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
      // Reordering a row does not advance matchVersion. Late HTTP snapshots
      // for this same board must not roll back a newer WebSocket order.
      const previous = snapshot.view;
      if (
        previous &&
        "playerView" in previous &&
        "playerView" in view &&
        previous.matchVersion === view.matchVersion &&
        previous.cardOrders
      ) {
        for (const zone of Object.keys(
          previous.cardOrders,
        ) as BoardCardZone[]) {
          const order = previous.cardOrders[zone]!;
          if (order.revision > (view.cardOrders?.[zone]?.revision ?? 0))
            view = {
              ...view,
              cardOrders: { ...view.cardOrders, [zone]: order },
            };
        }
      }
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
    updateCardOrder(
      update: Extract<
        ApiServerMessage,
        { type: "card_order_update" }
      >["payload"],
      binding: MatchSessionBinding,
    ) {
      const view = snapshot.view;
      if (
        !isCurrent(binding) ||
        !view ||
        !("playerView" in view) ||
        update.matchId !== view.matchId ||
        update.side !== view.side ||
        update.matchVersion !== view.matchVersion ||
        update.order.revision <= (view.cardOrders?.[update.zone]?.revision ?? 0)
      )
        return;
      publish({
        ...snapshot,
        view: {
          ...view,
          cardOrders: { ...view.cardOrders, [update.zone]: update.order },
        },
      });
    },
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
