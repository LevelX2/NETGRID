"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { OverviewSummary } from "../app-shell/ServerOverview";
import { accountRequest } from "./account-client";

export type BetaArea =
  | "menu"
  | "collection"
  | "decks"
  | "lobby"
  | "ai"
  | "human";

export type BetaStatus = {
  state: "outside" | "waiting" | "offered" | "seated";
  used?: number;
  occupied?: number;
  limit: number;
  queuePosition?: number | null;
  position?: number | null;
  offerId?: string | null;
  offerExpiresAt?: number | null;
  warningAt?: number | null;
  expiresAt?: number | null;
  serverTime: number;
  overviewSummary?: OverviewSummary;
  admissionOpen: boolean;
  newMatchesOpen: boolean;
  maintenance: "off" | "drain" | "closed";
};

type Command =
  | "join"
  | "leave"
  | "accept"
  | "activity"
  | "presence"
  | "disconnect";

export function betaSecondsRemaining(
  deadline: number,
  estimatedServerTime: number,
) {
  return Math.max(0, Math.ceil((deadline - estimatedServerTime) / 1000));
}

export function recordsMenuActivity(
  area: BetaArea,
  event: {
    isTrusted: boolean;
    type: string;
    repeat?: boolean;
  },
) {
  return (
    area !== "ai" &&
    area !== "human" &&
    event.isTrusted &&
    !event.repeat &&
    ["pointerdown", "keydown", "input", "wheel", "touchmove"].includes(
      event.type,
    )
  );
}

export function useBetaPlayerAccess(
  enabled: boolean,
  sessionId: string | undefined,
  csrf: string | undefined | null,
  area: BetaArea,
  autoJoin = true,
) {
  const [status, setStatus] = useState<BetaStatus>();
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [estimatedServerTime, setEstimatedServerTime] = useState(0);
  const latest = useRef<BetaStatus>(undefined);
  const offset = useRef(0);
  const command = useRef<
    (
      action: Command,
      fields?: { offerId?: string; confirmation?: boolean },
    ) => void
  >(() => {});
  const currentArea = useRef(area);
  currentArea.current = area;
  const [initiallyLost, setInitiallyLost] = useState(false);

  useEffect(() => {
    latest.current = undefined;
    setStatus(undefined);
    setError(false);
    setPending(false);
    setInitiallyLost(false);
    if (!enabled || !csrf || !sessionId) return;
    let active = true;
    let blocked = false;
    let backgroundPending = false;
    let tail: Promise<unknown> = Promise.resolve();
    let lastActivitySent = -Infinity;
    const connectionId = crypto.randomUUID();
    const acceptedKey = "netgrid.beta.joined." + sessionId;
    let previouslyJoined = false;
    try {
      previouslyJoined = sessionStorage.getItem(acceptedKey) === "1";
    } catch {
      /* admission remains available through the explicit button */
    }

    const request = (
      action: Command,
      fields: { offerId?: string; confirmation?: boolean } = {},
      keepalive = false,
    ) =>
      accountRequest<BetaStatus>(fetch, "/api/account/beta", {
        method: "POST",
        headers: { "x-netgrid-csrf": csrf },
        body: JSON.stringify({
          action,
          connectionId,
          area: currentArea.current,
          ...fields,
        }),
        cache: "no-store",
        keepalive,
      });

    const record = (next: BetaStatus) => {
      if (!active) return;
      offset.current = next.serverTime - Date.now();
      setEstimatedServerTime(next.serverTime);
      if (latest.current?.state === "seated" && next.state !== "seated")
        setInitiallyLost(true);
      latest.current = next;
      setStatus(next);
      setError(false);
    };

    const joined = () => {
      previouslyJoined = true;
      try {
        sessionStorage.setItem(acceptedKey, "1");
      } catch {
        /* storage optional */
      }
    };

    const run = (
      action: Command,
      fields: { offerId?: string; confirmation?: boolean } = {},
    ) => {
      const explicit =
        action === "join" ||
        action === "leave" ||
        action === "accept" ||
        Boolean(fields.confirmation);
      if ((explicit && blocked) || (!explicit && backgroundPending)) return;
      if (explicit) {
        blocked = true;
        setPending(true);
      } else {
        backgroundPending = true;
      }
      tail = tail.then(async () => {
        if (!active) return;
        try {
          const next = await request(action, fields);
          if (!active) return;
          if (action === "join" || next.state !== "outside") joined();
          record(next);
        } catch {
          if (active) setError(true);
        } finally {
          if (explicit) {
            blocked = false;
            if (active) setPending(false);
          } else {
            backgroundPending = false;
          }
        }
      });
    };
    command.current = run;

    tail = (async () => {
      try {
        const first = await request("presence");
        if (!active) return;
        record(first);
        if (first.state !== "outside") joined();
        else if (
          autoJoin &&
          !previouslyJoined &&
          first.admissionOpen &&
          first.maintenance === "off"
        ) {
          const next = await request("join");
          if (!active) return;
          joined();
          record(next);
        }
      } catch {
        if (active) setError(true);
      }
    })();

    const poll = window.setInterval(() => run("presence"), 4000);
    const ticker = window.setInterval(
      () => setEstimatedServerTime(Date.now() + offset.current),
      500,
    );
    const onInput = (event: Event) => {
      if (latest.current?.state !== "seated" || blocked) return;
      if (!recordsMenuActivity(currentArea.current, event as KeyboardEvent))
        return;
      const now = performance.now();
      if (now - lastActivitySent < 2500 || backgroundPending) return;
      lastActivitySent = now;
      run("activity");
    };
    const events = [
      "pointerdown",
      "keydown",
      "input",
      "wheel",
      "touchmove",
    ] as const;
    for (const event of events) document.addEventListener(event, onInput, true);
    const disconnect = () => {
      void request("disconnect", {}, true).catch(() => undefined);
    };
    window.addEventListener("pagehide", disconnect);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) run("presence");
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      active = false;
      command.current = () => {};
      window.clearInterval(poll);
      window.clearInterval(ticker);
      for (const event of events)
        document.removeEventListener(event, onInput, true);
      window.removeEventListener("pagehide", disconnect);
      window.removeEventListener("pageshow", onPageShow);
      // A late completed presence must not recreate this old tab lease.
      void tail.then(disconnect);
    };
  }, [enabled, sessionId, csrf, autoJoin]);

  const send = useCallback(
    (
      action: Command,
      fields?: { offerId?: string; confirmation?: boolean },
    ) => {
      command.current(action, fields);
    },
    [],
  );
  return {
    enabled,
    status,
    error,
    pending,
    estimatedServerTime,
    initiallyLost,
    send,
    seatBlocked:
      enabled &&
      (status?.state !== "seated" || status.maintenance === "closed"),
    newMatchBlocked:
      enabled &&
      (status?.state !== "seated" ||
        !status.newMatchesOpen ||
        status.maintenance !== "off"),
  };
}

export function BetaPlayerAccess({
  access,
  area,
}: {
  access: ReturnType<typeof useBetaPlayerAccess>;
  area: BetaArea;
}) {
  const t = useTranslations("BetaPlayerAccess");
  if (!access.enabled) return null;
  const { status, estimatedServerTime, error, pending, initiallyLost, send } =
    access;
  const warning =
    status?.state === "seated" &&
    typeof status.warningAt === "number" &&
    typeof status.expiresAt === "number" &&
    estimatedServerTime >= status.warningAt;
  const used = status?.used ?? status?.occupied;
  const position = status?.queuePosition ?? status?.position;
  const admissionClosed =
    status && (!status.admissionOpen || status.maintenance !== "off");
  if (
    status?.state === "seated" &&
    !warning &&
    !error &&
    !admissionClosed &&
    status.newMatchesOpen
  )
    return null;

  return (
    <aside className="betaPlayerAccess" aria-label={t("title")}>
      {status && typeof used === "number" && (
        <strong>{t("capacity", { used, limit: status.limit })}</strong>
      )}
      {error && <span role="alert">{t("error")}</span>}
      {!status && !error && <span role="status">{t("loading")}</span>}
      {admissionClosed && <span role="status">{t("admissionClosed")}</span>}
      {status?.state === "seated" && !status.newMatchesOpen && (
        <span>{t("newMatchesClosed")}</span>
      )}
      {status?.state === "outside" && (
        <>
          <span role="status">{t(initiallyLost ? "released" : "outside")}</span>
          {area === "decks" && initiallyLost && <span>{t("draft")}</span>}
          <button
            className="button"
            type="button"
            disabled={pending || admissionClosed}
            onClick={() => send("join")}
          >
            {t("enter")}
          </button>
        </>
      )}
      {status?.state === "waiting" && (
        <>
          <span role="status">
            {position == null ? t("waiting") : t("position", { position })}
          </span>
          <button
            className="button"
            type="button"
            disabled={pending}
            onClick={() => send("leave")}
          >
            {t("leave")}
          </button>
        </>
      )}
      {status?.state === "offered" &&
        typeof status.offerExpiresAt === "number" &&
        status.offerId && (
          <>
            <span role="status">{t("offered")}</span>
            <span role="timer">
              {t("remaining", {
                seconds: betaSecondsRemaining(
                  status.offerExpiresAt,
                  estimatedServerTime,
                ),
              })}
            </span>
            <button
              className="button"
              type="button"
              disabled={pending || estimatedServerTime >= status.offerExpiresAt}
              onClick={() => send("accept", { offerId: status.offerId! })}
            >
              {t("enter")}
            </button>
            <button
              className="button"
              type="button"
              disabled={pending}
              onClick={() => send("leave")}
            >
              {t("decline")}
            </button>
          </>
        )}
      {warning && (
        <>
          <span role="alert">
            {t(area === "ai" ? "aiWarning" : "idleWarning")}
          </span>
          <span role="timer">
            {t("remaining", {
              seconds: betaSecondsRemaining(
                status.expiresAt!,
                estimatedServerTime,
              ),
            })}
          </span>
          {area !== "ai" && (
            <button
              className="button"
              type="button"
              disabled={pending}
              onClick={() => send("activity", { confirmation: true })}
            >
              {t("presence")}
            </button>
          )}
        </>
      )}
    </aside>
  );
}
