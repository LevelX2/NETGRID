import type { ApiPlayerClockSnapshot, Side, Winner } from "@netgrid/shared";
import type { useTranslations } from "use-intl/react";
import type { LegalAction, PlayerView } from "../lib/presented-player-view";

export type MatchTimerSnapshotInput = {
  matchId: string;
  playerView: PlayerView;
  legalActions: LegalAction[];
  winner?: Winner | undefined;
};

export function formatMatchTimerDuration(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);
  if (hours > 0)
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function matchTimerDecisionKey(input: MatchTimerSnapshotInput): string {
  const choice = input.playerView.pendingChoice;
  const choiceKey = choice
    ? `${choice.choiceId}:${choice.side}:${choice.stateVersion}`
    : "none";
  const legalActionKey = input.legalActions
    .map((action) => action.actionId)
    .join(",");
  return [
    input.matchId,
    input.playerView.stateVersion,
    input.playerView.activeSide,
    input.playerView.phase,
    choiceKey,
    legalActionKey,
    input.winner ?? input.playerView.winner ?? "open",
  ].join("|");
}

export function matchTimerScopeLabel(
  view: PlayerView,
  legalActions: LegalAction[],
  t: ReturnType<typeof useTranslations<"Board">>,
): string {
  const sideLabel = (side: Side) => t(`clock.side.${side}`);
  if (view.winner) return t("page.gameEnded");
  if (view.pendingChoice)
    return t("clock.deciding", { side: sideLabel(view.pendingChoice.side) });
  if (
    legalActions.length > 0 &&
    legalActions.every((action) => action.side === view.side)
  )
    return t("clock.deciding", { side: sideLabel(view.side) });
  if (view.phase === "setup") return t("clock.setup");
  return t(view.phase === "run" ? "clock.inRun" : "clock.onTurn", {
    side: sideLabel(view.activeSide),
  });
}

export function playerClockLiveRemaining(
  snapshot: ApiPlayerClockSnapshot,
  side: Side,
  nowMs: number,
): number {
  const remainingMs = snapshot.remainingMs?.[side] ?? 0;
  if (snapshot.expiredSide === side) return 0;
  if (
    snapshot.decisionOwnerSide !== side ||
    snapshot.activityStartedAtMs === undefined ||
    snapshot.gracePeriodMs === undefined
  )
    return remainingMs;
  const elapsedMs = playerClockLiveElapsed(snapshot, nowMs) ?? 0;
  const liveChargeableMs = Math.max(0, elapsedMs - snapshot.gracePeriodMs);
  const serverChargeableMs = snapshot.chargeableElapsedMs ?? 0;
  return Math.max(
    0,
    remainingMs - Math.max(0, liveChargeableMs - serverChargeableMs),
  );
}

export function playerClockLiveConsumed(
  snapshot: ApiPlayerClockSnapshot,
  side: Side,
  nowMs: number,
): number {
  const consumedMs = snapshot.consumedMs?.[side] ?? 0;
  if (
    snapshot.mode !== "none" ||
    snapshot.decisionOwnerSide !== side ||
    snapshot.activityStartedAtMs === undefined
  )
    return consumedMs;
  const elapsedMs = playerClockLiveElapsed(snapshot, nowMs) ?? 0;
  const serverElapsedMs = snapshot.elapsedActivityMs ?? 0;
  return Math.max(0, consumedMs + Math.max(0, elapsedMs - serverElapsedMs));
}

export function playerClockLiveElapsed(
  snapshot: ApiPlayerClockSnapshot,
  nowMs: number,
): number | undefined {
  if (snapshot.paused || snapshot.activityStartedAtMs === undefined)
    return snapshot.elapsedActivityMs;
  const throughMs = Math.min(nowMs, snapshot.visibilityExpiresAtMs ?? nowMs);
  return Math.max(
    snapshot.elapsedActivityMs ?? 0,
    throughMs - snapshot.activityStartedAtMs,
  );
}

export function playerClockIsPaused(
  snapshot: ApiPlayerClockSnapshot | undefined,
  nowMs: number,
): boolean {
  return (
    snapshot?.paused === true ||
    (snapshot?.visibilityExpiresAtMs !== undefined &&
      nowMs >= snapshot.visibilityExpiresAtMs)
  );
}

export function formatPlayerClockDuration(valueMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(valueMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
