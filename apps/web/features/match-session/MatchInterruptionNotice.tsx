"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import type { ApiAccountMatchCapacity, ApiSidePayload } from "@netgrid/shared";
import { normalizeAppLocale } from "../../i18n/locale";
import { formatAppDateTime } from "../../i18n/format";

export type PauseAction = "request" | "accept" | "decline" | "withdraw";

/** A countdown is display-only, anchored to authoritative server time, never to the wall clock. */
export function serverRemainingMs(
  deadline: string,
  serverTime: string,
  elapsedMs = 0,
) {
  const remaining =
    Date.parse(deadline) - Date.parse(serverTime) - Math.max(0, elapsedMs);
  return Number.isFinite(remaining) ? Math.max(0, remaining) : null;
}

export function useServerRemaining(deadline: string, serverTime: string) {
  const [sample, setSample] = useState({ serverTime, elapsed: 0 });
  useEffect(() => {
    const received = performance.now();
    const tick = () =>
      setSample({ serverTime, elapsed: performance.now() - received });
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [serverTime]);
  return serverRemainingMs(
    deadline,
    serverTime,
    sample.serverTime === serverTime ? sample.elapsed : 0,
  );
}

export function durationLabel(ms: number, locale: string) {
  const seconds = Math.ceil(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rem = seconds % 60;
  const format = (value: number, unit: Intl.NumberFormatOptions["unit"]) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "short",
    }).format(value);
  return [
    hours > 0 && format(hours, "hour"),
    minutes > 0 && format(minutes, "minute"),
    !hours && (!minutes || rem > 0) && format(rem, "second"),
  ]
    .filter(Boolean)
    .join(" ");
}

export function fullStorageQuote(
  capacity: ApiAccountMatchCapacity | undefined,
) {
  if (
    !capacity ||
    capacity.storedHuman.used < capacity.storedHuman.limit ||
    !Number.isSafeInteger(capacity.fullStorageReconnectGraceMs) ||
    capacity.fullStorageReconnectGraceMs <= 0
  )
    return null;
  return {
    saved: capacity.storedHuman.used,
    graceMs: capacity.fullStorageReconnectGraceMs,
  };
}

export function FullStorageWarning({
  capacity,
}: {
  capacity: ApiAccountMatchCapacity | undefined;
}) {
  const t = useTranslations("MatchInterruption");
  const locale = useLocale();
  const quote = fullStorageQuote(capacity);
  if (!quote) return null;
  const wholeMinutes = quote.graceMs % 60000 === 0;
  const duration = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: wholeMinutes ? "minute" : "second",
    unitDisplay: "long",
    maximumFractionDigits: 3,
  }).format(quote.graceMs / (wholeMinutes ? 60000 : 1000));
  return (
    <p className="matchStartNote" role="status">
      {t("fullStorageWarning", { count: quote.saved, duration })}
    </p>
  );
}

export function ServerCountdown({
  deadline,
  serverTime,
}: {
  deadline: string;
  serverTime: string;
}) {
  const remaining = useServerRemaining(deadline, serverTime);
  const locale = useLocale();
  return <>{remaining !== null ? durationLabel(remaining, locale) : "—"}</>;
}

export function InterruptionDetails({
  interruption,
}: {
  interruption: NonNullable<ApiSidePayload["matchInterruption"]>;
}) {
  const t = useTranslations("MatchInterruption");
  const locale = normalizeAppLocale(useLocale());
  return (
    <>
      <div>
        {t(`reason.${interruption.reason}`)} ·{" "}
        {t(interruption.clockFrozen ? "clockFrozen" : "clockRuns")}
      </div>
      <div>
        {t("resumeUntil", {
          date: formatAppDateTime(interruption.resumeDeadline, locale, {
            dateStyle: "short",
            timeStyle: "short",
          }),
        })}{" "}
        (
        {
          <ServerCountdown
            deadline={interruption.resumeDeadline}
            serverTime={interruption.serverTime}
          />
        }
        )
      </div>
      {interruption.fullStorage === true && (
        <p className="muted">{t("activeHold")}</p>
      )}
    </>
  );
}

export function MatchInterruptionNotice({
  payload,
  pending,
  onPause,
  onActivity,
  onAbort,
  onOverview,
}: {
  payload: ApiSidePayload;
  pending: boolean;
  onPause: (action: PauseAction, requestId?: string) => void;
  onActivity: () => void;
  onAbort: () => void;
  onOverview: () => void;
}) {
  const t = useTranslations("MatchInterruption");
  const locale = useLocale();
  const interruption = payload.matchInterruption;
  const request = payload.matchPauseRequest;
  const warning =
    payload.matchInactivityWarning?.side === payload.side
      ? payload.matchInactivityWarning
      : undefined;
  if (payload.matchResumePending)
    return (
      <section className="matchInterruptionNotice" role="status">
        {t("resumePending")}
      </section>
    );
  if (!interruption && !request && !warning) return null;
  return (
    <section className="matchInterruptionNotice" aria-label={t("title")}>
      {interruption && (
        <details open>
          <summary>
            {t(
              interruption.status === "disconnect_grace"
                ? "disconnectGrace"
                : "title",
            )}
          </summary>
          <InterruptionDetails interruption={interruption} />
          {interruption.reason === "offline" && (
            <>
              <p>{t("technicalClock")}</p>
              {interruption.abortAvailableAt &&
                Date.parse(interruption.abortAvailableAt) <
                  Date.parse(interruption.resumeDeadline) &&
                !payload.canAbortWithoutRating && (
                  <p>
                    {t("abortAfter")}{" "}
                    <ServerCountdown
                      deadline={interruption.abortAvailableAt}
                      serverTime={interruption.serverTime}
                    />
                  </p>
                )}
            </>
          )}
          <div className="toolbar">
            {payload.canAbortWithoutRating === true && (
              <button
                className="button dangerButton"
                type="button"
                disabled={pending}
                onClick={onAbort}
              >
                {t("abort")}
              </button>
            )}
            <button
              className="button"
              type="button"
              disabled={pending}
              onClick={onOverview}
            >
              {t("overview")}
            </button>
          </div>
        </details>
      )}
      {request && (
        <div role="status">
          <p>
            {t(
              request.requestedBy === payload.side
                ? "pauseRequested"
                : "pauseOffered",
              { duration: durationLabel(request.durationMs, locale) },
            )}
          </p>
          <p>{t("pauseClockHelp")}</p>
          <div className="toolbar">
            {request.requestedBy === payload.side ? (
              <button
                className="button"
                disabled={pending}
                type="button"
                onClick={() => onPause("withdraw", request.requestId)}
              >
                {t("withdraw")}
              </button>
            ) : (
              <>
                <button
                  className="button primary"
                  disabled={pending}
                  type="button"
                  onClick={() => onPause("accept", request.requestId)}
                >
                  {t("accept")}
                </button>
                <button
                  className="button"
                  disabled={pending}
                  type="button"
                  onClick={() => onPause("decline", request.requestId)}
                >
                  {t("decline")}
                </button>
              </>
            )}
          </div>
        </div>
      )}
      {warning && (
        <div role="alert">
          <p>
            {t("inactivityWarning")}{" "}
            <ServerCountdown
              deadline={warning.deadline}
              serverTime={warning.serverTime}
            />
          </p>
          <button
            className="button primary"
            disabled={pending}
            type="button"
            onClick={onActivity}
          >
            {t("stillHere")}
          </button>
        </div>
      )}
    </section>
  );
}
