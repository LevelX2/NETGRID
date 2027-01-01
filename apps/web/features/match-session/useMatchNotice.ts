"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Side } from "@netgrid/shared";
import { isStaleNoticeCode, type MatchNoticeEvent } from "./match-notice";
import {
  changeNotice, confirmMatchAction, decodeHistory, emptyNoticeHistory, encodeHistory, applyScopedNoticeUpdate, readNotices,
  NOTICE_HISTORY_KEY, mayRestoreNoticeHistory, problem, recordNotice, resolveNotices, sortNotices,
  type NoticeEntry, type NoticeHistory, type NoticeInput, type NoticeSource, type ScopedNoticeHistory,
} from "./notice-history";

// A page can remount its game root when authentication or the beta gate changes.
// A genuinely new browser tab gets its own JS document, even if its opener
// copied sessionStorage.
const initializedWindows = new WeakSet<Window>();
export const TRANSIENT_NOTICE_MS = 4_000;
type Stored = ScopedNoticeHistory;
type MatchBinding = { matchId: string; side: Side; stateVersion: number; revision: number };


export function useMatchNotice(
  scope: string | null,
  area: string,
  binding: MatchBinding | undefined,
  genericInvalidRequest: string,
) {
  const [stored, setStored] = useState<Stored>({ scope: null, history: emptyNoticeHistory() });
  const [storageFailed, setStorageFailed] = useState(false);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const readyScope = useRef<string | null>(null);
  const earlyUpdates = useRef<Array<{scope:string; update:(history:NoticeHistory)=>NoticeHistory}>>([]);
  const pending = useRef(new Map<string, {code:string; version:number}>());
  const pendingScope = useRef({scope, revision:binding?.revision});
  if (pendingScope.current.scope !== scope || pendingScope.current.revision !== binding?.revision) {
    pendingScope.current = {scope, revision:binding?.revision};
    pending.current.clear();
  }
  useEffect(() => {
    if (scope === null) { readyScope.current = null; earlyUpdates.current = []; return; }
    if (scopeRef.current !== scope) return;
    let history = emptyNoticeHistory();
    try {
      // sessionStorage is separate per tab, but an opener may copy its initial value.
      // Only a reload/back-forward (or a remount within an already bound page) may restore.
      const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      if (mayRestoreNoticeHistory(initializedWindows.has(window), navigation?.type)) {
        history = decodeHistory(window.sessionStorage.getItem(NOTICE_HISTORY_KEY), scope);
      }
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
      try { window.sessionStorage.removeItem(NOTICE_HISTORY_KEY); } catch { /* inaccessible storage */ }
    }
    initializedWindows.add(window);
    for (const queued of earlyUpdates.current) if (queued.scope === scope) history = queued.update(history);
    earlyUpdates.current = [];
    try { window.sessionStorage.setItem(NOTICE_HISTORY_KEY, encodeHistory(scope, history)); }
    catch { setStorageFailed(true); }
    readyScope.current = scope;
    setStored({ scope, history });
  }, [scope]);
  useEffect(() => {
    if (!scope || stored.scope !== scope || scopeRef.current !== scope) return;
    try {
      window.sessionStorage.setItem(NOTICE_HISTORY_KEY, encodeHistory(scope, stored.history));
    } catch { setStorageFailed(true); }
  }, [scope, stored]);
  const mutate = useCallback((update: (history: NoticeHistory) => NoticeHistory) => {
    if (!scope || scopeRef.current !== scope) return;
    if (readyScope.current !== scope) { earlyUpdates.current.push({scope, update}); return; }
    setStored((current) => applyScopedNoticeUpdate(current, scopeRef.current, scope, update));
  }, [scope]);
  const publish = useCallback((input: NoticeInput) => {
    const now = Date.now();
    mutate((history) => recordNotice(history, input, now));
  }, [mutate]);
  const resolve = useCallback((source: NoticeSource, cause: string, matchId?: string, side?: Side) => {
    const now = Date.now();
    mutate((history) => resolveNotices(history, (entry) =>
      entry.source === source && entry.cause === cause && entry.matchId === matchId && entry.side === side, now));
  }, [mutate]);
  const observeProblem = useCallback((input: NoticeInput) => {
    const now = Date.now();
    mutate((history) => history.entries.some((entry) => problem(entry) && entry.resolvedAt === undefined &&
      entry.source === input.source && entry.cause === input.cause && entry.area === input.area &&
      entry.matchId === input.matchId && entry.side === input.side)
      ? history : recordNotice(history, input, now));
  }, [mutate]);
  const syncAnnouncement = useCallback((announcement: { cause: string; text: string; important: boolean } | null) => {
    const now = Date.now();
    mutate((history) => {
      const updated = resolveNotices(history, (entry) => entry.source === "server" &&
        entry.area === "announcement" && entry.cause !== announcement?.cause, now);
      return announcement ? recordNotice(updated, {
        source: "server", cause: announcement.cause, text: announcement.text,
        area: "announcement", kind: announcement.important ? "warning" : "information", once: true,
      }, now) : updated;
    });
  }, [mutate]);
  const resolveDeckLoad = useCallback((text: string) => {
    const now = Date.now();
    mutate((history) => {
      const updated = resolveNotices(history, (entry) => entry.source === "decks" &&
        entry.cause === "personal_load" && entry.matchId === undefined, now);
      return updated === history ? history : recordNotice(updated, {
        source: "decks", cause: "personal_load_success", kind: "success",
        area: "decks", text,
      }, now);
    });
  }, [mutate]);
  const resolveConnection = useCallback((matchId: string, side: Side, text: string) => {
    const now = Date.now();
    mutate((history) => {
      const updated = resolveNotices(history, (entry) => entry.source === "connection" &&
        entry.cause === "connection" && entry.matchId === matchId && entry.side === side, now);
      return updated === history ? history : recordNotice(updated, {
        source: "connection", cause: "reconnected", kind: "success",
        area: "game", matchId, side, text,
      }, now);
    });
  }, [mutate]);
  const scoped = useCallback((text: string, kind: NoticeInput["kind"], source?: NoticeSource, cause = "") => {
    const named = source ?? (area === "decks" || area === "catalog" || area === "options" || area === "account" || area === "lobby" ? area : area === "game" ? "match" : "setup");
    const isMatchArea = area === "game" || area === "lobby";
    publish({ source: named, kind, cause, text, area, ...(binding && isMatchArea ? { matchId: binding.matchId, side: binding.side } : {}) });
  }, [area, binding?.matchId, binding?.side, publish]);
  const dismiss = useCallback((id: number) => mutate((history) => changeNotice(history, id, { dismissed: true })), [mutate]);
  const toggleCollapse = useCallback((id: number) => mutate((history) => {
    const entry = history.entries.find((e) => e.id === id);
    return entry ? changeNotice(history, id, { collapsed: !entry.collapsed, dismissed: false }) : history;
  }), [mutate]);
  const markRead = useCallback((ids: readonly number[]) => mutate((history) => readNotices(history, ids)), [mutate]);
  const setNotice = useCallback((text: string, kind?: NoticeInput["kind"]) => {
    if (text) scoped(text, kind ?? (text === genericInvalidRequest ? "warning" : "error"));
    // Starting another action does not imply resolution of an earlier problem.
  }, [scoped, genericInvalidRequest]);
  const confirmNotice = useCallback((text: string) => scoped(text, "success"), [scoped]);
  const onMatchEvent = useCallback((event: MatchNoticeEvent) => {
    if (!scope || scopeRef.current !== scope) return;
    const key = `${event.matchId}:${event.side}`;
    if (event.kind === "receipt" || event.kind === "state") {
      if (event.kind === "receipt" && !event.accepted) {
        if (event.code) pending.current.set(key, {code:event.code, version:event.stateVersion});
        return;
      }
      if (event.kind === "receipt") pending.current.delete(key);
      const now = Date.now();
      mutate((history) => confirmMatchAction(history, { ...event, acceptedAction: event.kind === "receipt" }, now));
      return;
    }
    if (event.kind === "cardOrderRejected") {
      publish({ source:"action", kind:"error", cause:`card_order:${event.code}`, text:event.text, area:"game", matchId:event.matchId, side:event.side });
      return;
    }
    const rejected = pending.current.get(key);
    const actionFailure = rejected?.code === event.code;
    if (actionFailure) pending.current.delete(key);
    const stale = isStaleNoticeCode(event.code) && event.minVersion !== undefined;
    publish({
      source: actionFailure || stale ? "action" : event.code.startsWith("undo_") ? "undo" : "server",
      kind: "error", cause: event.code, text: event.text, area: event.code.startsWith("undo_") ? "undo-owner" : event.area,
      matchId: event.matchId, side: event.side,
      ...(actionFailure ? { actionFailure: true, failureVersion: rejected!.version } : {}),
      ...(stale ? { minVersion: event.minVersion! } : {}),
    });
  }, [scope, mutate, publish]);
  const entries = stored.scope === scope && scope !== null ? stored.history.entries : [];
  const visibleProblems = sortNotices(entries.filter((e) => problem(e) && e.resolvedAt === undefined &&
    (e.area === area || e.source === "connection") && (!e.matchId || e.matchId === binding?.matchId && (!e.side || e.side === binding?.side)) &&
    (!e.dismissed || e.kind === "critical")));
  const success = [...entries].reverse().find((e) => e.kind === "success" && !e.dismissed && Date.now() - e.firstAt < TRANSIENT_NOTICE_MS &&
    (e.area === area || e.source === "connection") && (!e.matchId || e.matchId === binding?.matchId && (!e.side || e.side === binding?.side)));
  useEffect(() => {
    if (!success) return;
    const remaining = Math.max(0, TRANSIENT_NOTICE_MS - (Date.now() - success.firstAt));
    const timer = window.setTimeout(() => dismiss(success.id), remaining);
    return () => window.clearTimeout(timer);
  }, [success?.id, success?.firstAt, dismiss]);
  return { ready: scope !== null && stored.scope === scope, entries, visibleProblems, success, storageFailed,
    unread: entries.filter((e) => problem(e) && !e.read).length,
    publish, observeProblem, resolve, resolveConnection, resolveDeckLoad, syncAnnouncement, setNotice, confirmNotice, onMatchEvent, dismiss, toggleCollapse, markRead };
}
