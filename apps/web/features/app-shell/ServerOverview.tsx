"use client";

import { ChevronDown, ChevronUp, Users } from "lucide-react";
import { createPortal } from "react-dom";
import { UpdateDeadline } from "../account/ServerUpdate";
import { useContext, useEffect, useId, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import { configuredServerHttp } from "../../lib/server-endpoint";

type Notice = { text: string; deadlineAt: number | null; important: boolean };
type Player = {
  displayName: string;
  guest: boolean;
  status: "online" | "waiting" | "playing";
};
type Event = {
  id: number;
  at: number;
} & (
  | {
      kind: "join" | "leave" | "lobbyOpened" | "matchStarted" | "matchEnded";
      displayNames: string[];
      aiSides?: ("runner" | "corp")[];
      winnerAi?: "runner" | "corp";
      winner?: string;
    }
  | { kind: "serverStarted" }
  | { kind: "versionChanged"; build: string }
  | { kind: "updateScheduled"; deadlineAt: number }
  | { kind: "updateCancelled" }
  | { kind: "announcementChanged"; text?: string; deadlineAt?: number }
);
type Snapshot = {
  announcementOnly?: boolean;
  serverTime: number;
  players: Player[];
  selfIndex: number | null;
  events: Event[];
  announcement: Notice | null;
};

const pollIntervalMs = 8_000;
let connectionId: string | undefined;

function getConnectionId() {
  // Works in an HTTP LAN environment too. This is a presence lease key,
  // not authentication, and is shared by start and match chrome in this tab.
  connectionId ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  return connectionId;
}

export function remainingServerNoticeSeconds(
  deadlineAt: number,
  serverTime: number,
): number {
  return Math.max(0, Math.ceil((deadlineAt - serverTime) / 1_000));
}

export function ServerOverview({
  initiallyOpen = false,
  seatBlocked = false,
  noticeTarget,
  csrf,
}: {
  initiallyOpen?: boolean;
  seatBlocked?: boolean | undefined;
  noticeTarget?: HTMLElement | null;
  csrf?: string | undefined;
}) {
  const t = useTranslations("ServerOverview");
  const board = useTranslations("Board.page");
  const locale = useLocale() as AppLocale;
  const format = useFormatter();
  const panelId = useId();
  const updateAt = useContext(UpdateDeadline);
  const [open, setOpen] = useState(initiallyOpen);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [interrupted, setInterrupted] = useState(false);
  const [clock, setClock] = useState<{ offset: number; now: number }>();

  useEffect(() => {
    let running = true;
    let pending = false;
    let timer: number | undefined;
    let controller: AbortController | undefined;
    async function refresh() {
      if (!running || pending) return;
      pending = true;
      window.clearTimeout(timer);
      controller = new AbortController();
      const requestTimeout = window.setTimeout(
        () => controller?.abort(),
        6_000,
      );
      try {
        const response = await fetch(
          `${configuredServerHttp()}/api/server/overview`,
          {
            method: "POST",
            credentials: "include",
            cache: "no-store",
            headers: {
              "content-type": "application/json",
              ...(csrf ? { "x-netgrid-csrf": csrf } : {}),
            },
            body: JSON.stringify({ connectionId: getConnectionId() }),
            signal: controller.signal,
          },
        );
        if (!running) return;
        // An unavailable or forbidden representation must not keep showing
        // the previously accessible player list after losing play access.
        if ([401, 403, 404].includes(response.status)) {
          setSnapshot(undefined);
          setClock(undefined);
          setInterrupted(false);
          return;
        }
        if (!response.ok) throw new Error("server_overview_unavailable");
        const incoming = (await response.json()) as Snapshot;
        if (!running) return;
        if (
          !Number.isFinite(incoming.serverTime) ||
          !Array.isArray(incoming.players) ||
          !Array.isArray(incoming.events)
        )
          throw new Error("server_overview_response_invalid");
        setSnapshot(incoming);
        setClock({
          offset: incoming.serverTime - Date.now(),
          now: incoming.serverTime,
        });
        setInterrupted(false);
      } catch {
        if (running) setInterrupted(true);
      } finally {
        window.clearTimeout(requestTimeout);
        pending = false;
        if (running) timer = window.setTimeout(refresh, pollIntervalMs);
      }
    }
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      running = false;
      controller?.abort();
      window.clearTimeout(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [csrf, seatBlocked]);

  const deadlineAt = snapshot?.announcement?.deadlineAt;
  useEffect(() => {
    if (deadlineAt == null) return;
    const pulse = window.setInterval(() => {
      setClock((previous) =>
        previous
          ? { ...previous, now: Date.now() + previous.offset }
          : previous,
      );
    }, 1_000);
    return () => window.clearInterval(pulse);
  }, [deadlineAt]);

  if (!snapshot) return null;
  const seconds =
    deadlineAt != null && clock
      ? remainingServerNoticeSeconds(deadlineAt, clock.now)
      : undefined;
  const notice = seconds === 0 ? null : snapshot.announcement;
  const sameUpdateMinute =
    updateAt != null &&
    deadlineAt != null &&
    Math.floor(updateAt / 60000) === Math.floor(deadlineAt / 60000);
  const eventTime = (at: number) =>
    formatAppDateTime(at, locale, {
      hour: "numeric",
      minute: "2-digit",
    });
  function eventText(event: Event) {
    if (event.kind === "updateScheduled")
      return t("events.updateScheduled", { time: eventTime(event.deadlineAt) });
    if (event.kind === "updateCancelled") return t("events.updateCancelled");
    if (event.kind === "serverStarted") return t("events.serverStarted");
    if (event.kind === "versionChanged")
      return t("events.versionChanged", { build: event.build });
    if (event.kind === "announcementChanged") {
      if (event.text && event.deadlineAt != null)
        return t("events.timedAnnouncement", {
          text: event.text,
          time: eventTime(event.deadlineAt),
        });
      return event.text
        ? t("events.announcement", { text: event.text })
        : t("events.announcementWithdrawn");
    }
    const aiName = (side: "runner" | "corp") =>
      board(side === "runner" ? "runnerAi" : "corpAi");
    const names = new Intl.ListFormat(locale).format([
      ...event.displayNames.map((name) => name || t("anonymousGuest")),
      ...(event.aiSides ?? []).map(aiName),
    ]);
    const winner = event.winnerAi ? aiName(event.winnerAi) : event.winner;
    return event.kind === "matchEnded" && winner
      ? t("events.matchWon", { names, winner })
      : t(`events.${event.kind}`, { names });
  }

  const banner = notice ? (
    <aside className="serverOverviewNotice" data-important={notice.important}>
      <div role={notice.important ? "alert" : "status"}>
        <strong>{t("announcement")}</strong> {notice.text}
      </div>
      {!sameUpdateMinute && seconds !== undefined && deadlineAt != null ? (
        <small>
          {t("deadline", {
            time: eventTime(deadlineAt),
            minutes: format.number(Math.floor(seconds / 60), {
              minimumIntegerDigits: 2,
            }),
            seconds: format.number(seconds % 60, {
              minimumIntegerDigits: 2,
            }),
          })}
        </small>
      ) : null}
    </aside>
  ) : null;

  return (
    <>
      {!seatBlocked && !snapshot.announcementOnly ? (
        <button
          type="button"
          className="button serverOverviewToggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
        >
          <Users size={15} aria-hidden="true" />
          {t("count", { count: snapshot.players.length })}
          {open ? (
            <ChevronUp size={15} aria-hidden="true" />
          ) : (
            <ChevronDown size={15} aria-hidden="true" />
          )}
        </button>
      ) : null}
      {banner && noticeTarget && notice?.important
        ? createPortal(banner, noticeTarget)
        : banner}
      {interrupted ? (
        <p className="serverOverviewInterrupted" role="status">
          {t("interrupted")}
        </p>
      ) : null}
      {!seatBlocked && !snapshot.announcementOnly ? (
        <section
          id={panelId}
          className="serverOverviewPanel"
          hidden={!open}
          aria-label={t("title")}
        >
          <div>
            <strong>{t("onlinePlayers")}</strong>
            {snapshot.players.length ? (
              <ul>
                {snapshot.players.map(
                  ({ displayName, guest, status }, index) => (
                    <li key={index}>
                      <span>
                        {guest
                          ? displayName
                            ? t("guest", { name: displayName })
                            : t("anonymousGuest")
                          : displayName}
                        {snapshot.selfIndex === index && (
                          <b className="serverOverviewSelf">{t("self")}</b>
                        )}
                      </span>
                      <small>{t(`status.${status}`)}</small>
                    </li>
                  ),
                )}
              </ul>
            ) : (
              <p>{t("noPlayers")}</p>
            )}
          </div>
          <div>
            <strong>{t("activity")}</strong>
            {snapshot.events.length ? (
              <ol>
                {snapshot.events.map((event) => (
                  <li key={event.id}>
                    <time dateTime={new Date(event.at).toISOString()}>
                      {eventTime(event.at)}
                    </time>{" "}
                    {eventText(event)}
                  </li>
                ))}
              </ol>
            ) : (
              <p>{t("noEvents")}</p>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}
