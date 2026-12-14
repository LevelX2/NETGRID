import type { SessionInfo } from "../../app/session-recovery";
import { isCurrentPlay } from "./current-play";
import { useEffect } from "react";
import type { ApiSidePayload } from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import {
  confirmedNextAccessAction,
  type AccessPresentationId,
  type AccessPresentationIdentity,
  type PendingAccessContinuation,
} from "../../app/access-reveal-ui";
import { type ConnectionState } from "../app-shell/AppShell";
import { presentationIdentityIsCurrent } from "../match-session/match-presentation-dismissals";

type AccessContinuationInput = {
  session: Pick<SessionInfo, "matchId" | "side"> | null;
  payload: ApiSidePayload | null;
  connection: ConnectionState;
  actionPending: boolean;
  pendingAccessContinuationRef: { current: PendingAccessContinuation | null };
  latestEventId: AccessPresentationId | undefined;
  dismissAccessPresentation: (identity: AccessPresentationIdentity) => void;
  submitAction: (action: LegalAction) => boolean;
};

export function useAccessContinuation(input: AccessContinuationInput) {
  useEffect(
    () => advanceAccessContinuation(input),
    [
      input.actionPending,
      input.connection,
      input.dismissAccessPresentation,
      input.latestEventId,
      input.payload?.pendingUndo,
      input.payload?.matchId,
      input.payload?.side,
      input.payload?.playerView,
      input.session,
    ],
  );
}

export function advanceAccessContinuation({
  session,
  payload,
  connection,
  actionPending,
  pendingAccessContinuationRef,
  latestEventId,
  dismissAccessPresentation,
  submitAction,
}: AccessContinuationInput) {
  const continuation = pendingAccessContinuationRef.current;
  if (!continuation) return;
  const view = payload?.playerView;
  const breach = view?.run?.breach;
  if (
    !view ||
    !isCurrentPlay(session, payload) ||
    connection !== "online" ||
    (breach && breach.breachId !== continuation.breachId) ||
    !presentationIdentityIsCurrent(continuation.access, view.publicEvents)
  ) {
    pendingAccessContinuationRef.current = null;
    return;
  }
  if (
    latestEventId !== undefined &&
    latestEventId !== continuation.access.eventId
  ) {
    pendingAccessContinuationRef.current = null;
    dismissAccessPresentation(continuation.access);
    return;
  }
  if (!breach) {
    pendingAccessContinuationRef.current = null;
    return;
  }
  if (actionPending || continuation.nextAccessSubmitted) return;
  const nextAccessAction = confirmedNextAccessAction(
    continuation,
    view,
    view.legalActions,
  );
  if (!nextAccessAction) return;
  continuation.nextAccessSubmitted = true;
  if (!submitAction(nextAccessAction)) continuation.nextAccessSubmitted = false;
}
