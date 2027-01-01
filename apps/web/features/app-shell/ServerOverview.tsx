"use client";

import { ChevronDown, ChevronUp, Eye, User, Users } from "lucide-react";
import { isPortraitId, type PortraitId } from "@netgrid/shared";
import { PlayerIdentity } from "../account/PlayerPortrait";
import { createPortal } from "react-dom";
import { ServerNotice, type Notice } from "./ServerNotice";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ToggleEvent,
} from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { formatAppDateTime } from "../../i18n/format";
import type { AppLocale } from "../../i18n/locale";
import { configuredServerHttp } from "../../lib/server-endpoint";

type Player = {
  displayName: string;
  guest: boolean;
  portraitId?: PortraitId;
  status: "online" | "waiting" | "playing" | "watching";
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
type Versions = {
  epoch: string;
  players: number;
  history: number;
  announcement: number;
};
export type OverviewSummary = {
  announcementOnly?: boolean;
  serverTime: number;
  playerCount?: number;
  versions?: Versions;
  announcement: Notice | null;
  /** Number of spectators for each of the reader's own running matches. */
  spectatorCounts?: Record<string, number>;
};
type Details = OverviewSummary & {
  players?: Player[];
  selfIndex: number | null;
  /** Player rows watching each of the reader's own running matches. */
  spectators?: Record<string, number[]>;
  history?:
    | { mode: "replace" | "older"; events: Event[]; hasOlder: boolean }
    | { mode: "append"; events: Event[]; minimumId: number | null };
};
type DetailState = {
  versions: Versions;
  players: Player[];
  selfIndex: number | null;
  spectators: Record<string, number[]>;
  events: Event[];
  hasOlder: boolean;
};

function reconcileDetails(
  previous: DetailState | undefined,
  incoming: Details,
): DetailState {
  const versions = incoming.versions;
  if (!versions) throw Error("missing_overview_versions");
  const valid =
    previous?.versions.epoch === versions.epoch ? previous : undefined;
  const h = incoming.history;
  let events = valid?.events ?? [];
  let hasOlder = valid?.hasOlder ?? false;
  if (h?.mode === "replace") {
    events = h.events;
    hasOlder = h.hasOlder;
  } else if (h?.mode === "older") {
    events = [...events, ...h.events].slice(0, 100);
    hasOlder = h.hasOlder;
  } else if (h?.mode === "append") {
    const minimum = h.minimumId;
    events = [...h.events, ...events]
      .filter((e) => minimum !== null && e.id >= minimum)
      .slice(0, 100);
    hasOlder = events.at(-1)?.id !== minimum;
  }
  return {
    versions,
    events,
    hasOlder,
    players: incoming.players ?? valid?.players ?? [],
    selfIndex: incoming.selfIndex,
    spectators: incoming.spectators ?? {},
  };
}

/** Waiting players come first: they are the ones a reader can join. */
const playerGroups = ["waiting", "playing", "watching", "online"] as const;

const leaseIntervalMs = 8_000;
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
  seatBlocked = false,
  noticeTarget,
  playersTarget,
  historyTarget,
  beta = false,
  betaSummary,
  csrf,
  matchId,
  onAnnouncement,
}: {
  seatBlocked?: boolean | undefined;
  noticeTarget?: HTMLElement | null;
  playersTarget?: HTMLElement | null;
  historyTarget?: HTMLElement | null;
  beta?: boolean | undefined;
  betaSummary?: OverviewSummary | undefined;
  csrf?: string | undefined;
  /** The match on screen. Only its spectators are marked with an eye. */
  matchId?: string | undefined;
  onAnnouncement?: ((notice: { cause: string; text: string; important: boolean } | null) => void) | undefined;
}) {
  const t = useTranslations("ServerOverview");
  const board = useTranslations("Board.page");
  const locale = useLocale() as AppLocale;
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(true);
  const [summary, setSummary] = useState<OverviewSummary>();
  const [detail, setDetail] = useState<DetailState>();
  const detailRef = useRef<DetailState>(undefined);
  const [older, setOlder] = useState<number>();
  const [detailRetry, setDetailRetry] = useState(0);
  const [interrupted, setInterrupted] = useState(false);
  const [clock, setClock] = useState<{ offset: number; now: number }>();
  const inline = Boolean(playersTarget && historyTarget);
  const snapshot = beta && betaSummary ? betaSummary : summary;
  const mayReadDetails = Boolean(
    !seatBlocked && !snapshot?.announcementOnly && snapshot?.versions,
  );

  function updateDetail(value: DetailState | undefined) {
    detailRef.current = value;
    setDetail(value);
  }

  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  const panelAvailable = mayReadDetails && !inline;
  useEffect(() => {
    // An unmounted popover reports no close event of its own.
    if (!panelAvailable) setOpen(false);
  }, [panelAvailable]);

  function placePanel() {
    if (!toggle.current || !panel.current) return;
    const { bottom, right } = toggle.current.getBoundingClientRect();
    const { style } = panel.current;
    style.setProperty("--overview-top", `${Math.round(bottom)}px`);
    style.setProperty("--overview-right", `${Math.round(right)}px`);
  }

  function onPanelToggle(event: ToggleEvent<HTMLDivElement>) {
    const opening = event.newState === "open";
    if (opening) placePanel();
    setOpen(opening);
  }

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", placePanel);
    return () => window.removeEventListener("resize", placePanel);
  }, [open]);

  useEffect(() => {
    updateDetail(undefined);
    setOlder(undefined);
  }, [csrf, beta, seatBlocked]);

  useEffect(() => {
    let own = true;
    let timer: number | undefined;
    let controller: AbortController | undefined;
    async function refresh() {
      if (!own || controller || (beta && (!visible || !seatBlocked))) return;
      window.clearTimeout(timer);
      controller = new AbortController();
      const cut = window.setTimeout(() => controller?.abort(), 6_000);
      try {
        const response = await fetch(
          `${configuredServerHttp()}/api/server/overview?view=summary`,
          {
            method: beta ? "GET" : "POST",
            credentials: "include",
            cache: "no-store",
            ...(!beta && {
              headers: {
                "content-type": "application/json",
                ...(csrf ? { "x-netgrid-csrf": csrf } : {}),
              },
              body: JSON.stringify({ connectionId: getConnectionId() }),
            }),
            signal: controller.signal,
          },
        );
        if (!own) return;
        if ([401, 403, 404].includes(response.status)) {
          setSummary(undefined);
          updateDetail(undefined);
          setInterrupted(false);
          return;
        }
        if (!response.ok) throw Error("server_overview_unavailable");
        const incoming = (await response.json()) as OverviewSummary;
        if (!own) return;
        if (!Number.isFinite(incoming.serverTime))
          throw Error("server_overview_invalid");
        setSummary(incoming);
        setInterrupted(false);
      } catch {
        if (own) setInterrupted(true);
      } finally {
        window.clearTimeout(cut);
        controller = undefined;
        if (own && (visible || !beta))
          timer = window.setTimeout(refresh, beta ? 30_000 : leaseIntervalMs);
      }
    }
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      own = false;
      controller?.abort();
      window.clearTimeout(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [csrf, seatBlocked, beta, visible]);

  const epoch = snapshot?.versions?.epoch;
  const playersVersion = snapshot?.versions?.players;
  const historyVersion = snapshot?.versions?.history;
  useEffect(() => {
    if (!mayReadDetails || !visible || (!inline && !open)) return;
    const prev = detailRef.current;
    const alreadyCurrent =
      prev?.versions.epoch === epoch &&
      prev?.versions.players === playersVersion &&
      prev?.versions.history === historyVersion;
    if (alreadyCurrent && older === undefined) return;
    const query = new URLSearchParams({ view: "detail" });
    if (prev) {
      query.set("epoch", prev.versions.epoch);
      query.set("players", String(prev.versions.players));
      query.set("history", String(prev.versions.history));
      if (prev.events[0]) query.set("after", String(prev.events[0].id));
      if (alreadyCurrent && older !== undefined)
        query.set("older", String(older));
    }
    let own = true;
    const controller = new AbortController();
    let retryTimer: number | undefined;
    const cut = window.setTimeout(() => controller.abort(), 6_000);
    void (async () => {
      try {
        const response = await fetch(
          `${configuredServerHttp()}/api/server/overview?${query}`,
          {
            credentials: "include",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!own) return;
        if (!response.ok) throw Error("server_overview_detail_unavailable");
        const incoming = (await response.json()) as Details;
        if (!own) return;
        if (incoming.announcementOnly) {
          updateDetail(undefined);
          return;
        }
        updateDetail(reconcileDetails(prev, incoming));
        setInterrupted(false);
      } catch {
        if (own) {
          updateDetail(undefined);
          setInterrupted(true);
          retryTimer = window.setTimeout(() => setDetailRetry((n) => n + 1), 15_000);
        }
      } finally {
        window.clearTimeout(cut);
        if (own && older !== undefined) setOlder(undefined);
      }
    })();
    return () => {
      own = false;
      controller.abort();
      window.clearTimeout(cut);
      window.clearTimeout(retryTimer);
    };
  }, [
    csrf,
    inline,
    open,
    visible,
    mayReadDetails,
    epoch,
    playersVersion,
    historyVersion,
    older,
    detailRetry,
  ]);

  const serverTime = snapshot?.serverTime;
  useEffect(() => {
    setClock(
      serverTime === undefined
        ? undefined
        : {
            offset: serverTime - Date.now(),
            now: serverTime,
          },
    );
  }, [serverTime]);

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

  const seconds =
    deadlineAt != null && clock
      ? remainingServerNoticeSeconds(deadlineAt, clock.now)
      : undefined;
  const notice = seconds === 0 ? null : snapshot?.announcement;
  // A confirmed removal/expiry closes the incident; a missing snapshot is not confirmation.
  const announcementCause = notice ? JSON.stringify([snapshot?.versions?.epoch, snapshot?.versions?.announcement, notice.text, notice.deadlineAt, notice.important]) : null;
  const announcementText = notice ? notice.deadlineAt != null
    ? t("events.timedAnnouncement", { text: notice.text, time: formatAppDateTime(notice.deadlineAt, locale, { hour: "numeric", minute: "2-digit" }) })
    : notice.text : "";
  useEffect(() => {
    if (!snapshot || !onAnnouncement) return;
    onAnnouncement(announcementCause && notice ? { cause: announcementCause, text: announcementText, important: notice.important } : null);
  }, [Boolean(snapshot), announcementCause, announcementText, notice?.important, onAnnouncement]);
  if (!snapshot) return null;
  const eventTime = (at: number) =>
    formatAppDateTime(at, locale, {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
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
    <ServerNotice notice={notice} seconds={seconds} />
  ) : null;

  function playerName(player: Player) {
    if (!player.guest) return player.displayName;
    return player.displayName
      ? t("guest", { name: player.displayName })
      : t("anonymousGuest");
  }

  const shown = (detail?.players ?? [])
    .map((player, index) => ({ player, index }))
    .sort(
      (a, b) =>
        Number(b.player.status === "waiting") -
        Number(a.player.status === "waiting"),
    );
  const renderedPlayers = (
    <section
      className="serverOverviewInlinePlayers"
      aria-label={t("onlinePlayers")}
    >
      <strong>{t("onlinePlayers")}</strong>
      {shown.length ? (
        <ul>
          {(expanded ? shown : shown.slice(0, 10)).map(({ player, index }) => {
            const name = playerName(player);
            return (
              <li key={index}>
                <span className="serverOverviewName" title={name} tabIndex={0}>
                  <PlayerIdentity
                    name={name}
                    portraitId={
                      isPortraitId(player.portraitId)
                        ? player.portraitId
                        : undefined
                    }
                  />
                </span>
                {detail?.selfIndex === index ? (
                  <b className="serverOverviewSelf">{t("self")}</b>
                ) : null}
                <small>{t(`status.${player.status}`)}</small>
              </li>
            );
          })}
        </ul>
      ) : detail ? (
        <p>{t("noPlayers")}</p>
      ) : null}
      {shown.length > 10 ? (
        <button
          className="button"
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? t("less") : t("more", { count: shown.length - 10 })}
        </button>
      ) : null}
    </section>
  );
  const watchingYou = new Set(matchId ? detail?.spectators[matchId] : []);
  const spectatorCount = (matchId && snapshot.spectatorCounts?.[matchId]) || 0;
  const groupedPlayers = (
    <section
      className="serverOverviewPanelPlayers"
      aria-label={t("onlinePlayers")}
    >
      <strong>
        {t("onlinePlayers")}
        <span className="serverOverviewCount">{snapshot.playerCount ?? 0}</span>
      </strong>
      {(["watchingYou", ...playerGroups] as const).map((status) => {
        const members = shown.filter(({ player, index }) =>
          status === "watchingYou"
            ? watchingYou.has(index)
            : player.status === status && !watchingYou.has(index),
        );
        if (!members.length) return null;
        return (
          <div key={status} className="serverOverviewGroup" data-status={status}>
            <h3>
              {status === "watchingYou"
                ? t("watchingYou")
                : t(`status.${status}`)}
              <span>{members.length}</span>
            </h3>
            <ul>
              {members.map(({ player, index }) => {
                const name = playerName(player);
                const portraitId = isPortraitId(player.portraitId)
                  ? player.portraitId
                  : undefined;
                return (
                  <li
                    key={index}
                    title={name}
                    data-self={detail?.selfIndex === index || undefined}
                  >
                    {portraitId ? null : (
                      <span
                        className="serverOverviewNoPortrait"
                        aria-hidden="true"
                      >
                        <User size={15} />
                      </span>
                    )}
                    <span className="serverOverviewPanelName">
                      <PlayerIdentity name={name} portraitId={portraitId} />
                    </span>
                    {status === "watchingYou" ? (
                      <Eye
                        className="serverOverviewEye"
                        size={15}
                        aria-hidden="true"
                      />
                    ) : null}
                    {detail?.selfIndex === index ? (
                      <b className="serverOverviewSelf">{t("self")}</b>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {detail && !shown.length ? <p>{t("noPlayers")}</p> : null}
    </section>
  );
  const renderedHistory = (
    <section className="serverOverviewInlineHistory" aria-label={t("activity")}>
      <strong>{t("activity")}</strong>
      {detail?.events.length ? (
        <ol>
          {detail.events.map((event) => (
            <li key={event.id}>
              <time dateTime={new Date(event.at).toISOString()}>
                {eventTime(event.at)}
              </time>{" "}
              {eventText(event)}
            </li>
          ))}
        </ol>
      ) : detail ? (
        <p>{t("noEvents")}</p>
      ) : null}
      {detail?.hasOlder ? (
        <button
          className="button"
          type="button"
          disabled={older !== undefined}
          onClick={() => setOlder(detail.events.at(-1)?.id)}
        >
          {t("older")}
        </button>
      ) : null}
    </section>
  );

  const count = t("count", { count: snapshot.playerCount ?? 0 });
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <>
      {mayReadDetails && inline ? (
        <button type="button" className="button serverOverviewToggle">
          <Users size={15} aria-hidden="true" />
          {count}
        </button>
      ) : null}
      {panelAvailable ? (
        <>
          <button
            ref={toggle}
            type="button"
            className="button serverOverviewToggle"
            popoverTarget={panelId}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={panelId}
          >
            <Users size={15} aria-hidden="true" />
            {count}
            {spectatorCount > 0 ? (
              <span
                className="serverOverviewSpectators"
                title={t("spectators", { count: spectatorCount })}
              >
                <Eye size={15} aria-hidden="true" />
                <span aria-hidden="true">{spectatorCount}</span>
                <span className="srOnly">
                  {t("spectators", { count: spectatorCount })}
                </span>
              </span>
            ) : null}
            <Chevron size={14} aria-hidden="true" />
          </button>
          {/* The browser closes it on a second press, outside press or Escape. */}
          <div
            ref={panel}
            id={panelId}
            popover="auto"
            role="dialog"
            aria-label={t("title")}
            className="serverOverviewPanel"
            onBeforeToggle={onPanelToggle}
          >
            {open ? (
              <>
                {groupedPlayers}
                {renderedHistory}
              </>
            ) : null}
          </div>
        </>
      ) : null}
      {banner && noticeTarget && notice?.important
        ? createPortal(banner, noticeTarget)
        : banner}
      {interrupted ? (
        <p className="serverOverviewInterrupted" role="status">
          {t("interrupted")}
        </p>
      ) : null}
      {mayReadDetails && inline && playersTarget && historyTarget ? (
        <>
          {createPortal(renderedPlayers, playersTarget)}
          {createPortal(renderedHistory, historyTarget)}
        </>
      ) : null}
    </>
  );
}
