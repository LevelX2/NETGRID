"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import { Bot, ArrowUpRight, ChevronDown, ChevronUp } from "lucide-react";
import type { ApiLobbyPayload } from "@netgrid/shared";
import { playerSlotForSide } from "./lobby-format";
import { LobbyBadges } from "./LobbyControls";
import { WaitTime } from "./StartLobbyPanel";
import { currentPracticeLobby } from "./practice-context";

type Status = "waiting" | "joined" | "offline" | "closed";
type Update = {
  type: "netgrid:lobby-status";
  matchId: string;
  status: Status;
  name?: string;
  version?: number;
  createdAt?: string;
  options?: import("@netgrid/shared").LobbyOptions;
  side?: "runner" | "corp" | "random_pending";
};

export function practiceStatus(
  lobby: ApiLobbyPayload | null,
  online: boolean,
  matchId: string,
): Update {
  const base = { type: "netgrid:lobby-status" as const, matchId };
  if (!lobby || lobby.matchId !== matchId) return { ...base, status: "closed" };
  if (!["pending", "ready_check", "countdown"].includes(lobby.matchStatus))
    return { ...base, status: "closed" };
  if (!online) return { ...base, status: "offline" };
  const start = lobby.startLobby;
  const details: Partial<Update> = {};
  if (start && playerSlotForSide(start, lobby.side) === "player_a") {
    if (lobby.matchStatus !== "countdown") details.version = lobby.matchVersion;
    if (start.createdAt) details.createdAt = start.createdAt;
    if (start.lobbyOptions) {
      const { access, tags } = start.lobbyOptions;
      details.options = { access, tags: [...tags] };
    }
    details.side =
      start.sideAssignmentMode === "random_pending"
        ? "random_pending"
        : lobby.side;
  }
  if (lobby.matchStatus === "pending")
    return { ...base, ...details, status: "waiting" };
  if (
    lobby.matchStatus === "ready_check" ||
    lobby.matchStatus === "countdown"
  ) {
    const name =
      lobby.opponentStatus.displayName ??
      lobby.startLobby?.participants.player_b.displayName;
    return { ...base, ...details, status: "joined", ...(name ? { name } : {}) };
  }
  return { ...base, status: "closed" };
}

export function usePracticeTab() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => setId(currentPracticeLobby()), []);
  return id;
}

export function usePracticeHost(
  lobby: ApiLobbyPayload | null,
  online: boolean,
  cancelLobby: (id: string, version: number) => Promise<boolean>,
) {
  const child = useRef<{ tab: Window; id: string } | null>(null);
  const cancelling = useRef(false);
  const [blocked, setBlocked] = useState(false);
  const t = useTranslations("MatchStart.practice");
  const isLobbyTab =
    !!lobby &&
    ["pending", "ready_check", "countdown"].includes(lobby.matchStatus);
  const tabTitle = t("tab");
  useEffect(() => {
    if (!isLobbyTab) return;
    const previous = document.title;
    document.title = tabTitle;
    return () => {
      if (document.title === tabTitle) document.title = previous;
    };
  }, [isLobbyTab, tabTitle]);
  const cancel = useEffectEvent(
    async (target: Window, id: string, version: number) => {
      if (
        cancelling.current ||
        !online ||
        child.current?.id !== id ||
        child.current.tab !== target
      )
        return;
      cancelling.current = true;
      try {
        const ok = await cancelLobby(id, version);
        if (!ok && !target.closed)
          target.postMessage(
            { type: "netgrid:lobby-cancel-failed", matchId: id },
            window.location.origin,
          );
      } finally {
        cancelling.current = false;
      }
    },
  );
  useEffect(() => {
    function publish() {
      const target = child.current;
      if (!target || target.tab.closed) return;
      target.tab.postMessage(
        practiceStatus(lobby, online, target.id),
        window.location.origin,
      );
    }
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || !event.source) return;
      const id = event.data?.matchId;
      if (event.data?.type === "netgrid:lobby-cancel") {
        const target = child.current;
        if (
          target &&
          event.source === target.tab &&
          target.id === id &&
          lobby &&
          id === lobby.matchId &&
          event.data.version === lobby.matchVersion &&
          online
        ) {
          void cancel(target.tab, id, event.data.version);
        } else if (target && event.source === target.tab) {
          publish();
          target.tab.postMessage(
            { type: "netgrid:lobby-cancel-failed", matchId: id },
            window.location.origin,
          );
        }
        return;
      }
      if (event.data?.type !== "netgrid:practice-ready") return;
      if (event.source !== child.current?.tab) {
        if (
          (child.current &&
            !child.current.tab.closed &&
            child.current.id === lobby?.matchId) ||
          !lobby ||
          id !== lobby.matchId ||
          !("opener" in event.source) ||
          event.source.opener !== window
        )
          return;
        child.current = { tab: event.source as Window, id };
      }
      publish();
    }
    window.addEventListener("message", onMessage);
    publish();
    return () => window.removeEventListener("message", onMessage);
  }, [lobby, online]);

  if (
    !lobby ||
    lobby.matchStatus !== "pending" ||
    !lobby.startLobby ||
    playerSlotForSide(lobby.startLobby, lobby.side) !== "player_a"
  )
    return null;
  const id = lobby.matchId;
  function open() {
    if (child.current?.id === id && !child.current.tab.closed) {
      child.current.tab.focus();
      return;
    }
    const url = new URL("/", window.location.origin);
    url.searchParams.set("practiceFor", id);
    const tab = window.open(url.href, "_blank");
    setBlocked(!tab);
    if (tab) child.current = { tab, id };
  }
  return (
    <>
      <button
        type="button"
        className="button primary"
        onClick={open}
        disabled={!online}
        title={t("help")}
        data-testid="practice-open"
      >
        <Bot size={16} aria-hidden="true" />
        {t("open")}
        <ArrowUpRight size={14} aria-hidden="true" />
      </button>
      {blocked && <span role="alert">{t("blocked")}</span>}
    </>
  );
}

export function WaitingPractice({
  matchId,
  canExit,
}: {
  matchId: string;
  canExit: boolean;
}) {
  const t = useTranslations("MatchStart.practice");
  const access = useTranslations("MatchStart.access");
  const lobby = useTranslations("MatchStart.lobby");
  const [update, setUpdate] = useState<Update | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    const opener = window.opener as Window | null;
    const origin = window.location.origin;
    let lastReply = Date.now();
    function receive(event: MessageEvent) {
      if (
        !opener ||
        event.source !== opener ||
        event.origin !== origin ||
        event.data?.matchId !== matchId
      )
        return;
      const data = event.data;
      if (data.type === "netgrid:lobby-cancel-failed") {
        setPending(false);
        setFailed(true);
        return;
      }
      if (
        data.type !== "netgrid:lobby-status" ||
        !["waiting", "joined", "offline", "closed"].includes(data.status)
      )
        return;
      lastReply = Date.now();
      if (data.status === "closed") {
        setPending(false);
        setFailed(false);
        setExpanded(false);
      }
      setUpdate(data);
    }
    function refresh() {
      if (!opener || opener.closed || Date.now() - lastReply > 12000) {
        setUpdate((current) =>
          current?.status === "closed"
            ? current
            : { type: "netgrid:lobby-status", matchId, status: "offline" },
        );
      }
      if (opener && !opener.closed)
        opener.postMessage({ type: "netgrid:practice-ready", matchId }, origin);
    }
    window.addEventListener("message", receive);
    window.addEventListener("focus", refresh);
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [matchId]);
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => {
      setFailed(true);
      setPending(false);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [pending]);
  const status = update?.status ?? "offline";
  const open = status === "waiting" || status === "joined";
  function cancel() {
    const opener = window.opener as Window | null;
    if (!opener || opener.closed || !open || update?.version === undefined) {
      setFailed(true);
      return;
    }
    if (!window.confirm(t("confirm"))) return;
    if (opener.closed) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setPending(true);
    opener.postMessage(
      { type: "netgrid:lobby-cancel", matchId, version: update.version },
      window.location.origin,
    );
  }
  function exit() {
    if (!canExit) return;
    if (!window.opener || window.opener.closed) {
      window.location.replace("/");
      return;
    }
    setManual(true);
    window.close();
  }
  return (
    <aside
      className={`practiceStatus ${status}${expanded ? " expanded" : ""}`}
      data-testid="practice-status"
    >
      {open && (
        <button
          type="button"
          className="button subtle"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (
            <ChevronUp size={16} aria-hidden="true" />
          ) : (
            <ChevronDown size={16} aria-hidden="true" />
          )}
          {access(expanded ? "collapse" : "expand")}
        </button>
      )}
      <strong role="status">
        {status === "joined" && update?.name
          ? access("joined", { name: update.name })
          : t(status)}
      </strong>
      {status === "waiting" && update?.createdAt && (
        <WaitTime createdAt={update.createdAt} />
      )}
      {open && update?.version !== undefined && (
        <button
          type="button"
          className="button dangerButton"
          disabled={pending}
          onClick={cancel}
          data-testid="practice-cancel"
        >
          {t(pending ? "cancelling" : "cancel")}
        </button>
      )}
      {canExit && (
        <button className="button" type="button" onClick={exit}>
          {t("exit")}
        </button>
      )}
      {expanded && open && (
        <div className="practiceDetails">
          {update?.options && <LobbyBadges options={update.options} />}
          {update?.side && (
            <span>
              {update.side === "random_pending"
                ? lobby("sideRandomized")
                : lobby("startsAs", { side: lobby(`side.${update.side}`) })}
            </span>
          )}
          <span>{t("instructions", { tab: t("tab") })}</span>
        </div>
      )}
      {failed && status !== "closed" && <span role="alert">{t("failed")}</span>}
      {manual && <span role="alert">{t("manual")}</span>}
    </aside>
  );
}
