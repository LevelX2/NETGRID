import type { ApiSidePayload } from "@netgrid/shared";
import type { SessionInfo } from "../../app/session-recovery";
export function isCurrentPlay(
  session: Pick<SessionInfo, "side" | "matchId"> | null,
  payload: Pick<ApiSidePayload, "matchId" | "side" | "pendingUndo"> | null,
) {
  return Boolean(
    session &&
    payload &&
    session.matchId === payload.matchId &&
    session.side === payload.side &&
    !payload.pendingUndo,
  );
}
