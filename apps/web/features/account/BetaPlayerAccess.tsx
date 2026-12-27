"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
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
  offered?: number;
  revision?: string;
  announcement?: {
    text: string;
    important: boolean;
    deadlineAt: number | null;
  } | null;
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
  /** Absent in the waiting room, where no match can start. */
  aiVsAiOpen?: boolean;
  /** Absent in the waiting room; null means unlimited. */
  aiMatchLimit?: number | null;
  aiMatchesInUse?: number;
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

export function betaAiMatchesFull(
  status: Pick<BetaStatus, "aiMatchLimit" | "aiMatchesInUse"> | undefined,
) {
  return (
    typeof status?.aiMatchLimit === "number" &&
    typeof status.aiMatchesInUse === "number" &&
    status.aiMatchesInUse >= status.aiMatchLimit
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

    let poll: number;
    const schedule = () => {
      if (!active) return;
      window.clearTimeout(poll);
      poll = window.setTimeout(
        () => run("presence"),
        latest.current?.state === "seated" &&
          latest.current.maintenance !== "closed"
          ? 4000
          : 15000,
      );
    };
    const request = async (
      action: Command,
      fields: { offerId?: string; confirmation?: boolean } = {},
      keepalive = false,
    ): Promise<BetaStatus> => {
      const previous = latest.current;
      const response = await accountRequest<
        BetaStatus | { unchanged: true; serverTime: number }
      >(fetch, "/api/account/beta", {
        method: "POST",
        headers: { "x-netgrid-csrf": csrf },
        body: JSON.stringify({
          action,
          connectionId,
          area: currentArea.current,
          waitingRoom: true,
          ...(action === "presence" && previous?.revision
            ? { knownRevision: previous.revision }
            : {}),
          ...fields,
        }),
        cache: "no-store",
        keepalive,
        ...(!keepalive ? { signal: AbortSignal.timeout(10000) } : {}),
      });
      if ("unchanged" in response) {
        if (!previous?.revision || !Number.isFinite(response.serverTime))
          throw new Error("invalid_waiting_room_response");
        offset.current = response.serverTime - Date.now();
        return previous;
      }
      return response;
    };

    const record = (next: BetaStatus) => {
      if (!active) return;
      setError(false);
      if (next === latest.current) return;
      offset.current = next.serverTime - Date.now();
      setEstimatedServerTime(next.serverTime);
      if (
        latest.current?.state === "seated" &&
        (next.state !== "seated" || next.maintenance === "closed")
      )
        setInitiallyLost(true);
      latest.current = next;
      setStatus(next);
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
      if (explicit && blocked) return;
      if (!explicit && (backgroundPending || blocked)) {
        if (action === "presence") schedule();
        return;
      }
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
          if (action !== "activity" || latest.current?.state !== "seated")
            schedule();
        }
      });
    };
    command.current = run;

    tail = (async () => {
      try {
        const first = await request("presence");
        if (!active) return;
        if (first.state !== "outside") {
          joined();
          record(first);
        } else if (
          autoJoin &&
          !previouslyJoined &&
          first.admissionOpen &&
          first.maintenance === "off"
        ) {
          const next = await request("join").catch((error) => {
            record(first);
            throw error;
          });
          if (!active) return;
          joined();
          record(next);
        } else record(first);
      } catch {
        if (active) setError(true);
      } finally {
        schedule();
      }
    })();

    const ticker = window.setInterval(() => {
      const current = latest.current;
      const now = Date.now() + offset.current;
      if (
        (current?.state === "seated" &&
          current.warningAt != null &&
          now >= current.warningAt) ||
        current?.state === "offered" ||
        current?.announcement?.deadlineAt != null
      )
        setEstimatedServerTime(now);
    }, 500);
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
      window.clearTimeout(poll);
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
    aiVsAiOpen: !enabled || status?.aiVsAiOpen !== false,
    aiMatchesFull: enabled && betaAiMatchesFull(status),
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
  const settings = useTranslations("Settings");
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
  const free =
    status && used != null
      ? Math.max(0, status.limit - used - (status.offered ?? 0))
      : undefined;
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
          <div role="status">
            {!admissionClosed && free !== undefined && (
              <h1>{free ? t("free", { count: free }) : t("full")}</h1>
            )}
            <p>{t(initiallyLost ? "released" : "outside")}</p>
          </div>
          {area === "decks" && initiallyLost && <span>{t("draft")}</span>}
          <button
            className="button"
            type="button"
            disabled={pending || admissionClosed}
            onClick={() => send("join")}
          >
            {t(!admissionClosed && free === 0 ? "queue" : "enter")}
          </button>
        </>
      )}
      {status?.state === "waiting" && (
        <>
          <div role="status" aria-atomic="true">
            <p className="queueEyebrow">{t("waiting")}</p>
            {position != null && position > 0 && (
              <>
                <h1>{t("position", { position })}</h1>
                <p className="queueAhead">
                  {position === 1
                    ? t("next")
                    : t("ahead", { count: position - 1 })}
                </p>
              </>
            )}
          </div>
          <div className="queueExplanation">
            <p>{t("explanation")}</p>
            <a
              className="queueGuide"
              href="https://boardgamegeek.com/thread/736406/guide-how-to-play-netrunner"
              hrefLang="en"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("playGuide")}
              <ExternalLink size={14} aria-hidden="true" />
              <span className="srOnly"> {t("playGuideTarget")}</span>
            </a>
            <p>{t("hosting")}</p>
            <a
              className="queueGuide"
              href="https://github.com/LevelX2/NETGRID/wiki/Installation"
              hrefLang="en"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("installation")}
              <ExternalLink size={14} aria-hidden="true" />
              <span className="srOnly"> {settings("wikiNewTab")}</span>
            </a>
          </div>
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
            <h1 role="status">{t("offered")}</h1>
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
              {t("accept")}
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
