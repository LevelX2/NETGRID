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
