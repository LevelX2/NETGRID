"use client";

import type { ApiPlayerClockSnapshot, Side } from "@netgrid/shared";
import { Clock } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useTranslations } from "use-intl/react";

import {
  formatMatchTimerDuration,
  playerClockIsPaused,
  playerClockLiveElapsed,
} from "../../app/match-timer-ui";
import {
  currentPlayerClockObservation,
  type PlayerClockUpdates,
} from "../match-session/player-clock-updates";
import {
  PlayerClockStrip,
  playerClockGraceDisplay,
  matchDuration,
} from "./PlayerClock";
import { ClockHelp } from "./ClockHelp";

const ClockContext = createContext<{
  snapshot: ApiPlayerClockSnapshot | undefined;
  side: Side;
  clockNowMs: number;
  wallMs: number;
} | null>(null);

export function MatchClockProvider({
  children,
  snapshot: matchSnapshot,
  matchId,
  matchVersion,
  side,
  updates,
}: {
  children: ReactNode;
  snapshot: ApiPlayerClockSnapshot | undefined;
  matchId: string;
  matchVersion: number;
  side: Side;
  updates: PlayerClockUpdates;
}) {
  const update = useSyncExternalStore(
    updates.subscribe,
    updates.getSnapshot,
    () => null,
  );
  const observation = currentPlayerClockObservation(update, {
    matchId,
    matchVersion,
    side,
  });
  const snapshot = observation?.clock ?? matchSnapshot;
  const receivedAtMs = useMemo(() => performance.now(), [matchSnapshot]);
  const [time, setTime] = useState(readClock);

  useEffect(() => {
    const tick = () => setTime(readClock());
    tick();
    const handle = window.setInterval(tick, 1000);
    return () => window.clearInterval(handle);
  }, [snapshot]);

  const clockNowMs = snapshot
    ? snapshot.serverNowMs +
      Math.max(
        0,
        time.monotonicMs - (observation?.receivedAtMs ?? receivedAtMs),
      )
    : time.wallMs;
  return (
    <ClockContext.Provider
      value={{ snapshot, side, clockNowMs, wallMs: time.wallMs }}
    >
      {children}
    </ClockContext.Provider>
  );
}

/** Same authoritative snapshot as the existing clock, also in mode none.
 * Shared observer/replay components without a matching provider get no owner. */
export function useConfirmedDecisionOwnerSide(
  viewingSide: Side,
): Side | undefined {
  const clock = useContext(ClockContext);
  return clock?.side === viewingSide
    ? clock.snapshot?.decisionOwnerSide
    : undefined;
}

function useMatchClock() {
  const clock = useContext(ClockContext);
  if (!clock) throw new Error("match_clock_provider_missing");
  return clock;
}

export function BarClock({ side }: { side: Side }) {
  const { snapshot, clockNowMs } = useMatchClock();
  return snapshot ? (
    <ClockHelp side={side} snapshot={snapshot} nowMs={clockNowMs}>
      <PlayerClockStrip side={side} snapshot={snapshot} nowMs={clockNowMs} />
    </ClockHelp>
  ) : null;
}

export function MatchClockCluster({
  anchor,
  scopeLabel,
  showPlayerClocks,
}: {
  anchor: { matchStartedAtMs: number; decisionStartedAtMs: number } | null;
  scopeLabel: string;
  showPlayerClocks: boolean;
}) {
  const t = useTranslations("Board.page");
  const clockT = useTranslations("Board.clock");
  const { snapshot, clockNowMs, wallMs } = useMatchClock();
  const paused = playerClockIsPaused(snapshot, clockNowMs);
  const playerDecisionMs = snapshot?.decisionOwnerSide
    ? playerClockLiveElapsed(snapshot, clockNowMs)
    : undefined;
  const clockLabel = paused
    ? clockT("paused")
    : playerClockGraceDisplay(snapshot, clockNowMs, {
        grace: (duration) => t("grace", { duration }),
        over: t("graceOver"),
      });

  return (
    <div className="clockCluster" aria-label={t("clockArea")}>
      {anchor ? (
        <div
          className="matchClockStrip"
          aria-label={t("matchClock")}
          data-testid="match-clock"
        >
          <span className="matchClockIcon" aria-hidden="true">
            <Clock size={15} />
          </span>
          <span>
            <strong>{t("match")}</strong>{" "}
            {snapshot
              ? matchDuration(snapshot, clockNowMs)
              : formatMatchTimerDuration(wallMs - anchor.matchStartedAtMs)}
          </span>
          <span>
            <strong>{scopeLabel}</strong>{" "}
            {formatMatchTimerDuration(
              playerDecisionMs ?? wallMs - anchor.decisionStartedAtMs,
            )}
          </span>
          {clockLabel ? <small>{clockLabel}</small> : null}
        </div>
      ) : null}
      {snapshot && showPlayerClocks ? (
        <PlayerClockStrip snapshot={snapshot} nowMs={clockNowMs} />
      ) : null}
    </div>
  );
}

function readClock() {
  return { wallMs: Date.now(), monotonicMs: performance.now() };
}
