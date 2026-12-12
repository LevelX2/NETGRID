import type { ApiPlayerClockSnapshot, Side } from "@netgrid/shared";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "use-intl/react";
import {
  formatMatchTimerDuration,
  formatPlayerClockDuration,
  playerClockIsPaused,
  playerClockLiveConsumed,
  playerClockLiveElapsed,
  playerClockLiveRemaining,
} from "../../app/match-timer-ui";
import { matchDuration, playerClockLiveGraceRemaining } from "./PlayerClock";

type ClockProps = {
  snapshot: ApiPlayerClockSnapshot;
  side: Side;
  nowMs: number;
};

export function ClockDetails({ snapshot, side, nowMs }: ClockProps) {
  const t = useTranslations("Board.clock");
  const owner = snapshot.decisionOwnerSide;
  const elapsed = playerClockLiveElapsed(snapshot, nowMs);
  const timed = snapshot.mode === "player_clock";
  const remaining = timed
    ? playerClockLiveRemaining(snapshot, side, nowMs)
    : undefined;
  const grace =
    timed && owner === side && !snapshot.expiredSide
      ? playerClockLiveGraceRemaining(snapshot, nowMs)
      : null;
  const used =
    remaining !== undefined && snapshot.startingTimeMs !== undefined
      ? snapshot.startingTimeMs - remaining
      : playerClockLiveConsumed(snapshot, side, nowMs);
  return (
    <>
      <strong>{t("matchDuration")}</strong>
      <time>{matchDuration(snapshot, nowMs)}</time>
      {owner && elapsed !== undefined && !snapshot.expiredSide && (
        <>
          <span>{t("deciding", { side: t(`side.${owner}`) })}</span>
          <time>{formatMatchTimerDuration(elapsed)}</time>
        </>
      )}
      <strong className="clockDetailSide">{t(`side.${side}`)}</strong>
      {timed && snapshot.startingTimeMs !== undefined && (
        <>
          <span>{t("budget")}</span>
          <time>{formatPlayerClockDuration(snapshot.startingTimeMs)}</time>
        </>
      )}
      <span>{t("usedTime")}</span>
      <time>{formatPlayerClockDuration(used)}</time>
      {remaining !== undefined && (
        <>
          <span>{t("timeLeft")}</span>
          <time>{formatPlayerClockDuration(remaining)}</time>
        </>
      )}
      {grace !== null && grace > 0 && remaining !== undefined && (
        <>
          <span>{t("graceLeft")}</span>
          <time>{formatPlayerClockDuration(grace)}</time>
          <strong>{t("untilExpiry")}</strong>
          <time>{formatPlayerClockDuration(remaining + grace)}</time>
        </>
      )}
      {snapshot.expiredSide ? (
        <strong className="clockDetailSide">
          {t("expired", { side: t(`side.${snapshot.expiredSide}`) })}
        </strong>
      ) : playerClockIsPaused(snapshot, nowMs) ? (
        <strong className="clockDetailSide">{t("paused")}</strong>
      ) : null}
    </>
  );
}

export function ClockHelp({
  children,
  ...clock
}: ClockProps & { children: ReactNode }) {
  const t = useTranslations("Board.clock");
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const trigger = button.current;
    const panel = tooltip.current;
    if (!open || !trigger || !panel) return;
    const place = () => {
      const rect = trigger.getBoundingClientRect();
      const left = Math.max(
        8,
        Math.min(
          rect.right - panel.offsetWidth,
          window.innerWidth - panel.offsetWidth - 8,
        ),
      );
      const above = rect.top - panel.offsetHeight - 8;
      panel.style.left = left + "px";
      panel.style.top =
        (rect.bottom + panel.offsetHeight + 16 <= window.innerHeight
          ? rect.bottom + 8
          : Math.max(8, above)) + "px";
    };
    const closeOutside = (event: PointerEvent) => {
      if (!trigger.contains(event.target as Node)) setOpen(false);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(panel);
    observer.observe(trigger);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);
  return (
    <>
      <button
        type="button"
        className="barClock"
        ref={button}
        aria-describedby={open ? id : undefined}
        aria-label={t("clockDetails", { side: t(`side.${clock.side}`) })}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") setOpen(false);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            id={id}
            role="tooltip"
            ref={tooltip}
            className="statHelpTooltip statHelpTooltipFloating clockDetails"
          >
            <ClockDetails {...clock} />
          </div>,
          document.body,
        )}
    </>
  );
}
