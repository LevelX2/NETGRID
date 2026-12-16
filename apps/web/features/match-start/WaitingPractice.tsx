"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl/react";
import { Bot, ArrowUpRight } from "lucide-react";
import type { ApiLobbyPayload } from "@netgrid/shared";
import { playerSlotForSide } from "./lobby-format";
import { currentPracticeLobby } from "./practice-context";

type Status = "waiting" | "joined" | "offline" | "closed";
type Update = {
  type: "netgrid:lobby-status";
  matchId: string;
  status: Status;
  name?: string;
};

export function practiceStatus(
  lobby: ApiLobbyPayload | null,
  online: boolean,
  matchId: string,
): Update {
  const base = { type: "netgrid:lobby-status" as const, matchId };
  if (!lobby || lobby.matchId !== matchId) return { ...base, status: "closed" };
  if (!online) return { ...base, status: "offline" };
  if (lobby.matchStatus === "pending") return { ...base, status: "waiting" };
  if (
    lobby.matchStatus === "ready_check" ||
    lobby.matchStatus === "countdown"
  ) {
    const name =
      lobby.opponentStatus.displayName ??
      lobby.startLobby?.participants.player_b.displayName;
    return { ...base, status: "joined", ...(name ? { name } : {}) };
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
) {
  const child = useRef<{ tab: Window; id: string } | null>(null);
  const [blocked, setBlocked] = useState(false);
  const t = useTranslations("MatchStart.practice");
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
      if (
        event.origin !== window.location.origin ||
        event.data?.type !== "netgrid:practice-ready" ||
        !event.source
      )
        return;
      const id = event.data.matchId;
      if (event.source !== child.current?.tab) {
        if (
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

export function WaitingPractice({ matchId }: { matchId: string }) {
  const t = useTranslations("MatchStart.practice");
  const access = useTranslations("MatchStart.access");
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => {
    const opener = window.opener as Window | null;
    const origin = window.location.origin;
    function receive(event: MessageEvent) {
      if (!opener || event.source !== opener || event.origin !== origin) return;
      const data = event.data;
      if (
        data?.type !== "netgrid:lobby-status" ||
        data.matchId !== matchId ||
        !["waiting", "joined", "offline", "closed"].includes(data.status)
      )
        return;
      setUpdate(data);
    }
    function refresh() {
      if (!opener || opener.closed) {
        setUpdate({ type: "netgrid:lobby-status", matchId, status: "closed" });
        return;
      }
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
  const status = update?.status ?? "offline";
  return (
    <aside className={`practiceStatus ${status}`} data-testid="practice-status">
      <strong role="status">
        {status === "joined" && update?.name
          ? access("joined", { name: update.name })
          : t(status)}
      </strong>
      {status !== "closed" && (
        <button
          type="button"
          className="button"
          onClick={() => window.opener?.focus()}
        >
          {t("back")}
        </button>
      )}
    </aside>
  );
}
