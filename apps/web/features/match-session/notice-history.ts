import type { Side } from "@netgrid/shared";
import { actionNoticeCanResolve, type ConfirmedActionObservation } from "./match-notice";

export type NoticeKind = "success" | "information" | "warning" | "error" | "critical";
export type NoticeSource = "account" | "decks" | "catalog" | "options" | "lobby" | "setup" | "action" | "connection" | "ai" | "undo" | "server" | "storage" | "match";
export type NoticeInput = {
  source: NoticeSource;
  kind: NoticeKind;
  cause: string;
  text: string;
  area: string;
  matchId?: string;
  side?: Side;
  minVersion?: number;
  /** A rejected action with a matching localized error; other errors are independent. */
  actionFailure?: true;
  failureVersion?: number;
  once?: true;
};
export type NoticeEntry = Omit<NoticeInput, "once"> & {
  id: number;
  firstAt: number;
  lastAt: number;
  count: number;
  read: boolean;
  collapsed: boolean;
  dismissed: boolean;
  resolvedAt?: number;
};
export type NoticeHistory = { nextId: number; entries: NoticeEntry[] };
export const emptyNoticeHistory = (): NoticeHistory => ({ nextId: 1, entries: [] });

export function problem(entry: Pick<NoticeEntry, "kind">) {
  return entry.kind === "error" || entry.kind === "warning" || entry.kind === "critical";
}

function sameCause(a: NoticeEntry, b: NoticeInput) {
  return a.source === b.source && a.cause === b.cause && a.area === b.area &&
    a.matchId === b.matchId && a.side === b.side;
}

export function recordNotice(history: NoticeHistory, input: NoticeInput, now: number): NoticeHistory {
  if (!input.text) return history;
  const previous = input.cause ? [...history.entries].reverse().find((e) => sameCause(e, input) &&
    (input.once || (problem(input) && problem(e) && e.resolvedAt === undefined))) : undefined;
  if (previous && input.once) return history;
  if (previous) {
    if (now < previous.lastAt) return history;
    const updated = {
      ...previous, text: input.text, lastAt: now, count: previous.count + 1,
      read: false,
      ...(input.minVersion !== undefined
        ? { minVersion: Math.max(previous.minVersion ?? input.minVersion, input.minVersion) }
        : {}),
      ...(input.failureVersion !== undefined ? { failureVersion: Math.max(previous.failureVersion ?? input.failureVersion, input.failureVersion) } : {}),
    };
    return { ...history, entries: history.entries.map((e) => e.id === previous.id ? updated : e) };
  }
  // Copy only the presentation contract. In particular a future caller's
  // extra receipt, token, hidden view or raw Error can never enter storage.
  const { source, kind, cause, text, area, matchId, side, minVersion, actionFailure, failureVersion } = input;
  return { nextId: history.nextId + 1, entries: [...history.entries, {
    source, kind, cause: cause || "local:" + history.nextId, text, area,
    ...(matchId === undefined ? {} : { matchId }),
    ...(side === undefined ? {} : { side }),
    ...(minVersion === undefined ? {} : { minVersion }),
    ...(actionFailure ? { actionFailure } : {}),
    ...(failureVersion === undefined ? {} : { failureVersion }),
    id: history.nextId, firstAt: now, lastAt: now, count: 1,
    read: false, collapsed: false, dismissed: false,
  }] };
}

export function resolveNotices(history: NoticeHistory, predicate: (entry: NoticeEntry) => boolean, now: number): NoticeHistory {
  let changed = false;
  const entries = history.entries.map((entry) => {
    if (!problem(entry) || entry.resolvedAt !== undefined || now < entry.lastAt || !predicate(entry)) return entry;
    changed = true;
    return { ...entry, resolvedAt: now };
  });
  return changed ? { ...history, entries } : history;
}

export function confirmMatchAction(
  history: NoticeHistory,
  event: ConfirmedActionObservation,
  now: number,
) {
  return resolveNotices(history, (entry) =>
    entry.source === "action" && actionNoticeCanResolve(entry, event), now);
}

export function changeNotice(history: NoticeHistory, id: number, patch: Partial<Pick<NoticeEntry, "read" | "collapsed" | "dismissed">>): NoticeHistory {
  return { ...history, entries: history.entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) };
}

export function readNotices(history: NoticeHistory, ids: readonly number[]) {
  const selected = new Set(ids);
  if (!history.entries.some((e) => selected.has(e.id) && !e.read)) return history;
  return { ...history, entries: history.entries.map((e) => selected.has(e.id) ? { ...e, read: true } : e) };
}

export function filterNotices(entries: readonly NoticeEntry[], filter: "all" | "problems" | "current", matchId?: string) {
  return sortNotices(entries.filter((entry) => filter === "all" ||
    (filter === "problems" ? problem(entry) : matchId !== undefined && entry.matchId === matchId)));
}

export type ScopedNoticeHistory = { scope: string | null; history: NoticeHistory };
/** A queued reply cannot cross an account/login or unbound scope. */
export function applyScopedNoticeUpdate(current: ScopedNoticeHistory, authorizedScope: string | null, requestedScope: string, update: (history:NoticeHistory)=>NoticeHistory): ScopedNoticeHistory {
  if (current.scope !== requestedScope || authorizedScope !== requestedScope) return current;
  const history = update(current.history);
  return history === current.history ? current : { scope: requestedScope, history };
}

export function sortNotices(entries: readonly NoticeEntry[]): NoticeEntry[] {
  return [...entries].sort((a,b) =>
    Number(problem(b) && b.resolvedAt === undefined) - Number(problem(a) && a.resolvedAt === undefined) ||
    b.lastAt - a.lastAt || b.id - a.id);
}

/** Fresh navigation includes a new tab whose opener copied sessionStorage.
 * Only reload/back-forward or a same-page login remount can offer saved history. */
export function mayRestoreNoticeHistory(initialized: boolean, navigationType: string | undefined) {
  return initialized || navigationType === "reload" || navigationType === "back_forward";
}
export { NOTICE_HISTORY_STORAGE_KEY as NOTICE_HISTORY_KEY } from "../../lib/storage-keys";
const kinds: readonly NoticeKind[] = ["success","information","warning","error","critical"];
const sources: readonly NoticeSource[] = ["account","decks","catalog","options","lobby","setup","action","connection","ai","undo","server","storage","match"];
function integer(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function decodeEntry(value: unknown): NoticeEntry | undefined {
  if (!record(value)) return;
  const { id, source, kind, cause, text, area, matchId, side, minVersion, actionFailure, failureVersion,
    firstAt, lastAt, count, read, collapsed, dismissed, resolvedAt } = value;
  if (!integer(id) || id === 0 || !kinds.includes(kind as NoticeKind) || !sources.includes(source as NoticeSource) ||
    typeof cause !== "string" || typeof text !== "string" || typeof area !== "string" ||
    (matchId !== undefined && typeof matchId !== "string") ||
    (side !== undefined && side !== "corp" && side !== "runner") ||
    (minVersion !== undefined && !integer(minVersion)) ||
    (failureVersion !== undefined && !integer(failureVersion)) ||
    (actionFailure !== undefined && actionFailure !== true) ||
    !integer(firstAt) || !integer(lastAt) || lastAt < firstAt || lastAt > 8_640_000_000_000_000 ||
    !integer(count) || count === 0 || typeof read !== "boolean" ||
    typeof collapsed !== "boolean" || typeof dismissed !== "boolean" ||
    (resolvedAt !== undefined && (!integer(resolvedAt) || resolvedAt < lastAt || resolvedAt > 8_640_000_000_000_000))) return;
  // Only presentation fields are restored; never deserialize arbitrary payloads.
  return { id, source: source as NoticeSource, kind: kind as NoticeKind, cause, text, area, firstAt, lastAt, count, read, collapsed, dismissed,
    ...(matchId === undefined ? {} : { matchId }), ...(side === undefined ? {} : { side }),
    ...(minVersion === undefined ? {} : { minVersion }), ...(actionFailure ? { actionFailure } : {}),
    ...(failureVersion === undefined ? {} : { failureVersion }),
    ...(resolvedAt === undefined ? {} : { resolvedAt }) };
}
export function decodeHistory(raw: string | null, scope: string): NoticeHistory {
  if (!raw) return emptyNoticeHistory();
  const value: unknown = JSON.parse(raw);
  if (!record(value) || value.scope !== scope || value.version !== 1) return emptyNoticeHistory();
  if (!integer(value.nextId) || value.nextId < 1 || !Array.isArray(value.entries)) throw Error("notice_history_invalid");
  const entries: NoticeEntry[] = [];
  for (const row of value.entries) {
    const entry = decodeEntry(row);
    if (!entry || entry.id >= value.nextId || entries.some((e) => e.id === entry.id)) throw Error("notice_history_invalid");
    entries.push(entry);
  }
  return { nextId: value.nextId, entries };
}
export function encodeHistory(scope: string, value: NoticeHistory): string {
  return JSON.stringify({ version: 1, scope, nextId: value.nextId, entries: value.entries });
}
