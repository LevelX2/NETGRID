import type { SessionInfo } from "../../app/session-recovery";
import { isCurrentPlay } from "./current-play";
import { useEffect } from "react";
import type { ApiSidePayload } from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import {
  confirmedNextAccessAction,
  type AccessPresentationId,
  type PendingAccessContinuation,
} from "../../app/access-reveal-ui";
import { type ConnectionState } from "../app-shell/AppShell";

export function useAccessContinuation({
  session,
  payload,
  connection,
  actionPending,
  pendingAccessContinuationRef,
  latestEventId,
  dismissAccessPresentation,
  submitAction,
}: {
  session: SessionInfo | null;
  payload: ApiSidePayload | null;
  connection: ConnectionState;
  actionPending: boolean;
  pendingAccessContinuationRef: { current: PendingAccessContinuation | null };
  latestEventId: AccessPresentationId | undefined;
  dismissAccessPresentation: (id: AccessPresentationId) => void;
  submitAction: (action: LegalAction) => boolean;
}) {
  useEffect(() => {
    const continuation = pendingAccessContinuationRef.current;
    if (!continuation) return;
    if (
      !session ||
      !payload ||
      !isCurrentPlay(session, payload) ||
      connection !== "online"
    ) {
      pendingAccessContinuationRef.current = null;
      return;
    }
    if (
      latestEventId !== undefined &&
      latestEventId !== continuation.accessEventId
    ) {
      pendingAccessContinuationRef.current = null;
      dismissAccessPresentation(continuation.accessEventId);
      return;
    }
    if (actionPending || continuation.nextAccessSubmitted) return;
    const nextAccessAction = confirmedNextAccessAction(
      continuation,
      payload.playerView,
      payload.playerView.legalActions,
    );
    if (!nextAccessAction) return;
    continuation.nextAccessSubmitted = true;
    if (!submitAction(nextAccessAction))
      continuation.nextAccessSubmitted = false;
  }, [
    actionPending,
    connection,
    dismissAccessPresentation,
    latestEventId,
    payload?.pendingUndo,
    payload?.matchId,
    payload?.side,
    payload?.playerView,
    session,
  ]);
}
