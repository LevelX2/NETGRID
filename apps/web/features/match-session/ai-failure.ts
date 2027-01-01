import type { ApiAiFailureNotice, ApiSidePayload } from "@netgrid/shared";

/** A retry repeats the report. A known ticket stays visible meanwhile. */
export function mergeAiFailure(
  current: ApiAiFailureNotice | null,
  next: ApiAiFailureNotice,
): ApiAiFailureNotice {
  return next.report.status === "sending" &&
    current?.matchId === next.matchId &&
    current.side === next.side &&
    current.stateVersion === next.stateVersion
    ? current
    : next;
}

/** The failure belongs to exactly one position of a running game. */
export function isCurrentAiFailure(
  failure: ApiAiFailureNotice,
  payload: ApiSidePayload,
): boolean {
  return (
    payload.matchStatus === "active" &&
    !payload.winner &&
    payload.matchId === failure.matchId &&
    payload.side === failure.side &&
    payload.playerView.stateVersion === failure.stateVersion
  );
}

export type AiFailureRetry = {
  matchId: string;
  side: import("@netgrid/shared").Side;
  stateVersion: number;
  aiSide: import("@netgrid/shared").Side;
};

/** A retry is only recovered when the accepted side-safe journal has a native
 * action by the AI from the exact failed position. A send or a human action
 * in another window is not the acknowledgement. */
export function confirmedAiRetry(
  retry: AiFailureRetry,
  payload: Pick<ApiSidePayload, "matchId" | "side"> & { playerView: Pick<ApiSidePayload["playerView"], "stateVersion" | "publicEvents"> },
): boolean {
  return payload.matchId === retry.matchId && payload.side === retry.side &&
    payload.playerView.stateVersion > retry.stateVersion &&
    payload.playerView.publicEvents.some((event) =>
      event.publicPayload.actor === retry.aiSide &&
      typeof event.publicPayload.actionType === "string" &&
      event.publicPayload.actionType !== "game_created" &&
      event.stateVersionBefore === retry.stateVersion &&
      event.stateVersionAfter > retry.stateVersion);
}
