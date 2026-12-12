import type { ApiPlayerClockSnapshot, Side } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import {
  formatMatchTimerDuration,
  formatPlayerClockDuration,
  playerClockIsPaused,
  playerClockLiveConsumed,
  playerClockLiveElapsed,
  playerClockLiveRemaining,
} from "../../app/match-timer-ui";

export function matchDuration(snapshot: ApiPlayerClockSnapshot, nowMs: number) {
  return formatMatchTimerDuration(
    (snapshot.matchFinishedAtMs ?? nowMs) - snapshot.matchStartedAtMs,
  );
}

export function PlayerClockStrip({
  snapshot,
  nowMs,
  side,
}: {
  snapshot: ApiPlayerClockSnapshot;
  nowMs: number;
  side?: Side;
}) {
  const t = useTranslations("Board.clock");
  const isNoLimit = snapshot.mode === "none";
  const runnerValueMs = isNoLimit
    ? playerClockLiveConsumed(snapshot, "runner", nowMs)
    : playerClockLiveRemaining(snapshot, "runner", nowMs);
  const corpValueMs = isNoLimit
    ? playerClockLiveConsumed(snapshot, "corp", nowMs)
    : playerClockLiveRemaining(snapshot, "corp", nowMs);
  const ownerLabel = snapshot.expiredSide
    ? t("expired", { side: t(`side.${snapshot.expiredSide}`) })
    : playerClockIsPaused(snapshot, nowMs)
      ? t("paused")
      : snapshot.decisionOwnerSide
        ? t("deciding", { side: t(`side.${snapshot.decisionOwnerSide}`) })
        : t("waiting");
  const valueLabel = isNoLimit ? t("consumed") : t("remaining");
  const clock = (clockSide: Side) => (
    <span
      className={`playerClockSide ${clockSide} ${snapshot.decisionOwnerSide === clockSide ? "active" : ""}`}
    >
      <strong>{t(`side.${clockSide}`)}</strong>
      <span className="playerClockValue">
        {formatPlayerClockDuration(
          clockSide === "runner" ? runnerValueMs : corpValueMs,
        )}
      </span>
      {isNoLimit || side ? <small>{valueLabel}</small> : null}
    </span>
  );
  return (
    <span
      className={`playerClockStrip ${snapshot.warningLevel} ${isNoLimit ? "countUp" : "countDown"}`}
      aria-label={t("ariaLabel", { value: valueLabel, owner: ownerLabel })}
      data-testid="player-clock"
    >
      {side ? (
        clock(side)
      ) : (
        <>
          {clock("runner")}
          {clock("corp")}
        </>
      )}
    </span>
  );
}

export function playerClockGraceDisplay(
  snapshot: ApiPlayerClockSnapshot | undefined,
  nowMs: number,
  labels: { grace(duration: string): string; over: string },
): string | null {
  if (
    !snapshot ||
    snapshot.mode !== "player_clock" ||
    snapshot.decisionOwnerSide === undefined ||
    snapshot.expiredSide
  )
    return null;
  const remainingMs = playerClockLiveGraceRemaining(snapshot, nowMs);
  if (remainingMs === null) return null;
  return remainingMs > 0
    ? labels.grace(formatPlayerClockDuration(remainingMs))
    : labels.over;
}

export function playerClockLiveGraceRemaining(
  snapshot: ApiPlayerClockSnapshot,
  nowMs: number,
): number | null {
  if (snapshot.decisionOwnerSide === undefined) return null;
  if (
    snapshot.activityStartedAtMs !== undefined &&
    snapshot.gracePeriodMs !== undefined
  ) {
    const elapsedMs = playerClockLiveElapsed(snapshot, nowMs) ?? 0;
    return Math.max(0, snapshot.gracePeriodMs - elapsedMs);
  }
  if (snapshot.graceRemainingMs !== undefined)
    return Math.max(0, snapshot.graceRemainingMs);
  return null;
}
