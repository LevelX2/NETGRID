import type { Side } from "@netgrid/shared";

/** The exact public binding of an action rejection or stale-state error. */
export type ActionNoticeBinding = {
  matchId?: string;
  side?: Side;
  actionFailure?: true;
  failureVersion?: number;
  minVersion?: number;
};

export type ConfirmedActionObservation = {
  matchId?: string;
  side?: Side;
  stateVersion: number;
  /** A non-accepted receipt and a state update cannot resolve an ordinary rejection. */
  acceptedAction: boolean;
};

export function isStaleNoticeCode(code: string): boolean {
  return code === "stale_state" || code === "ERR_STALE_STATE";
}

export function actionNoticeCanResolve(
  notice: ActionNoticeBinding,
  observed: ConfirmedActionObservation,
): boolean {
  if (
    observed.matchId === undefined || observed.side === undefined ||
    observed.matchId !== notice.matchId || observed.side !== notice.side
  ) return false;
  return notice.minVersion !== undefined
    ? observed.stateVersion >= notice.minVersion
    : observed.acceptedAction && notice.actionFailure === true &&
      observed.stateVersion >= (notice.failureVersion ?? 0);
}

export type MatchNoticeEvent =
  | { kind: "receipt"; matchId: string; side: Side; accepted: boolean; stateVersion: number; code?: string }
  | { kind: "state"; matchId: string; side: Side; stateVersion: number }
  | { kind: "error"; matchId: string; side: Side; code: string; text: string; area: "game" | "lobby"; minVersion?: number }
  | { kind: "cardOrderRejected"; matchId: string; side: Side; code: string; text: string };
