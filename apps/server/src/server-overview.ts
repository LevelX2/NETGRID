import { randomUUID } from "node:crypto";
import { isPortraitId, type PortraitId } from "@netgrid/shared";

export type ServerOverviewPlayer = {
  displayName: string;
  guest: boolean;
  portraitId?: PortraitId;
  status: "online" | "waiting" | "playing" | "watching";
};

export type ServerOverviewAnnouncement = {
  text: string;
  deadlineAt: number | null;
  important: boolean;
};

type PublicAi = {
  aiSides?: ("runner" | "corp")[];
  winnerAi?: "runner" | "corp";
};

export type ServerOverviewEvent =
  | {
      kind: "join" | "leave" | "lobbyOpened";
      displayNames: string[];
    }
  | ({
      kind: "matchStarted" | "matchEnded";
      displayNames: string[];
      winner?: string;
    } & PublicAi)
  | { kind: "serverStarted" }
  | { kind: "versionChanged"; build: string }
  | { kind: "updateScheduled"; deadlineAt: number }
  | { kind: "updateCancelled" }
  | { kind: "announcementChanged"; text?: string; deadlineAt?: number };

export type ServerOverviewSnapshot = {
  serverTime: number;
  players: ServerOverviewPlayer[];
  selfIndex: number | null;
  events: Array<ServerOverviewEvent & { id: number; at: number }>;
  announcement: ServerOverviewAnnouncement | null;
};

type Person = {
  identity: string;
  displayName: string;
  guest: boolean;
  portraitId?: PortraitId | undefined;
};
type Match = PublicAi & {
  matchId: string;
  public: boolean;
  status: "pending" | "active" | "finished" | "cancelled";
  participants: readonly Pick<Person, "identity" | "displayName">[];
  winner?: string;
};
/** Spectators ask every 1.5 seconds, after an error every 5 seconds. */
const spectatorLeaseMs = 12_000;

type SeenPerson = {
  displayName: string;
  guest: boolean;
  portraitId: PortraitId | undefined;
  connections: Map<string, number>;
};

/** Per-server projection of eligible connections and public lobby data only.
 * Presence leases are deliberately independent of player places and activity. */
export class ServerOverview {
  private readonly now: () => number;
  private readonly graceMs: number;
  private readonly people = new Map<string, SeenPerson>();
  private readonly publicMatches = new Map<string, Match>();
  private readonly hiddenMatches = new Set<string>();
  private readonly completed = new Set<string>();
  /** Spectators of a public match by identity, with the end of their lease. */
  private readonly spectators = new Map<string, Map<string, number>>();
  private spectatorKey = "";
  private readonly events: Array<{
    value: ServerOverviewSnapshot["events"][number];
    matchId?: string;
  }> = [];
  private announcement: ServerOverviewAnnouncement | null = null;
  private updateDeadline: number | null = null;
  private build: string | undefined;
  private nextId = 1;
  private readonly epoch = randomUUID();
  private playersVersion = 0;
  private historyVersion = 0;
  private historyResetVersion = 0;
  private noticeVersion = 0;
  private playersDirty = true;
  private playerRows: ServerOverviewPlayer[] = [];
  private viewerIndex = new Map<string, number>();
  private historyRows: ServerOverviewSnapshot["events"] = [];
  private preparedHistoryVersion = -1;
  private computations = { players: 0, history: 0 };

  constructor(
    options: { now?: () => number; graceMs?: number; build?: string } = {},
  ) {
    this.now = options.now ?? Date.now;
    this.graceMs = options.graceMs ?? 30_000;
    this.build = options.build;
    this.push({ kind: "serverStarted" });
  }

  heartbeat(person: Person, connectionId: string): void {
    this.sweep();
    const portraitId =
      !person.guest && isPortraitId(person.portraitId)
        ? person.portraitId
        : undefined;
    let seen = this.people.get(person.identity);
    if (!seen) {
      seen = {
        displayName: person.displayName,
        guest: person.guest,
        portraitId,
        connections: new Map(),
      };
      this.people.set(person.identity, seen);
      this.playersDirty = true;
      this.push({ kind: "join", displayNames: [person.displayName] });
    }
    const displayName =
      person.displayName || !seen.guest ? person.displayName : seen.displayName;
    if (
      displayName !== seen.displayName ||
      seen.guest !== person.guest ||
      seen.portraitId !== portraitId
    ) {
      this.playersDirty = true;
      seen.displayName = displayName;
      seen.guest = person.guest;
      seen.portraitId = portraitId;
    }
    seen.connections.set(connectionId, this.now() + this.graceMs);
  }

  // All LAN tabs in one browser share its current guest/profile cookies.
  // Switching profiles must not leave the previous identity counted as well.
  lanHeartbeat(person: Person, browser: string): void {
    this.leaveBrowser(browser, person.identity);
    this.heartbeat(person, browser);
  }

  /** Called for every spectator request; a closed view expires by itself. */
  watch(identity: string, matchId: string): void {
    const seen = this.people.get(identity);
    if (!seen) return;
    // Watching is presence too: this view sends no other sign of life in a LAN.
    seen.connections.set("spectator", this.now() + this.graceMs);
    let watching = this.spectators.get(matchId);
    if (!watching) this.spectators.set(matchId, (watching = new Map()));
    if (!watching.has(identity)) this.playersDirty = true;
    watching.set(identity, this.now() + spectatorLeaseMs);
  }

  isWatching(identity: string): boolean {
    this.sweep();
    return [...this.spectators.values()].some((row) => row.has(identity));
  }

  portraitForPresence(identity: string): PortraitId | undefined {
    return this.people.get(identity)?.portraitId;
  }

  hasPresence(identity: string): boolean {
    this.sweep();
    return this.people.has(identity);
  }

  updatePortrait(identity: string, value: unknown): void {
    const row = this.people.get(identity);
    const portraitId = isPortraitId(value) ? value : undefined;
    if (row && !row.guest && row.portraitId !== portraitId) {
      row.portraitId = portraitId;
      this.playersDirty = true;
    }
  }

  leaveBrowser(browser: string, except?: string): void {
    for (const [id, seen] of this.people) {
      if (
        id !== except &&
        seen.connections.delete(browser) &&
        !seen.connections.size
      )
        this.remove(id);
    }
  }

  retainSeats(seats: Set<string>): void {
    for (const id of this.people.keys()) {
      if (!seats.has(id)) this.remove(id);
    }
  }

  updateGuestName(identity: string, displayName: string): void {
    const seen = this.people.get(identity);
    if (seen?.guest && displayName.trim() && seen.displayName !== displayName) {
      seen.displayName = displayName;
      this.playersDirty = true;
    }
  }

  disconnect(identity: string, connectionId: string): void {
    const seen = this.people.get(identity);
    const expires = seen?.connections.get(connectionId);
    // Keep the last lease until the independent grace deadline. Heartbeat
    // refreshes it on reconnect, so switching views does not generate churn.
    if (expires !== undefined)
      seen?.connections.set(
        connectionId,
        Math.min(expires, this.now() + this.graceMs),
      );
    this.sweep();
  }

  remove(identity: string): void {
    const seen = this.people.get(identity);
    if (!seen) return;
    this.people.delete(identity);
    this.playersDirty = true;
    this.push({ kind: "leave", displayNames: [seen.displayName] });
  }

  /** Temporarily unlisted (e.g. readiness or host reconnect) is not private.
   * Keep the previously published history and deduplication state. */
  hidePublicMatch(matchId: string): void {
    if (this.publicMatches.has(matchId) && !this.hiddenMatches.has(matchId)) {
      this.hiddenMatches.add(matchId);
      this.playersDirty = true;
    }
  }

  recordPublicMatch(input: Match): void {
    if (!input.public) {
      this.hiddenMatches.delete(input.matchId);
      if (this.publicMatches.delete(input.matchId)) this.playersDirty = true;
      this.completed.delete(input.matchId);
      // A revoked visibility must not survive as a stale public event.
      const before = this.events.length;
      for (let i = this.events.length - 1; i >= 0; i--) {
        if (this.events[i]?.matchId === input.matchId) this.events.splice(i, 1);
      }
      if (this.events.length !== before)
        this.historyResetVersion = ++this.historyVersion;
      return;
    }
    if (this.completed.has(input.matchId)) return;
    const previous = this.publicMatches.get(input.matchId);
    if (previous?.status === "active" && input.status === "pending") return;
    const wasHidden = this.hiddenMatches.delete(input.matchId);
    if (
      wasHidden ||
      !previous ||
      previous.status !== input.status ||
      previous.participants.length !== input.participants.length ||
      previous.participants.some(
        (p, index) => p.identity !== input.participants[index]?.identity,
      )
    )
      this.playersDirty = true;
    const displayNames = input.participants.map((p) => p.displayName);
    const ai = input.aiSides?.length ? { aiSides: [...input.aiSides] } : {};
    if (input.status === "cancelled" || input.status === "finished") {
      this.publicMatches.delete(input.matchId);
      this.completed.add(input.matchId);
      // Do not announce historical results when loading a persisted match.
      if (input.status === "finished" && previous?.status === "active") {
        const winner =
          input.winner && displayNames.includes(input.winner)
            ? input.winner
            : undefined;
        this.push(
          {
            kind: "matchEnded",
            displayNames,
            ...ai,
            ...(input.winnerAi && input.aiSides?.includes(input.winnerAi)
              ? { winnerAi: input.winnerAi }
              : {}),
            ...(winner ? { winner } : {}),
          },
          input.matchId,
        );
      }
      return;
    }
    this.publicMatches.set(input.matchId, {
      matchId: input.matchId,
      public: true,
      status: input.status,
      participants: input.participants.map(({ identity, displayName }) => ({
        identity,
        displayName,
      })),
    });
    if (input.status === "pending" && !previous)
      this.push({ kind: "lobbyOpened", displayNames }, input.matchId);
    if (input.status === "active" && previous?.status !== "active")
      this.push({ kind: "matchStarted", displayNames, ...ai }, input.matchId);
  }

  setBuild(build: string): void {
    if (this.build !== undefined && this.build !== build)
      this.push({ kind: "versionChanged", build });
    this.build = build;
  }

  observeUpdate(result: unknown): void {
    if (!result || typeof result !== "object") return;
    if (
      "phase" in result &&
      result.phase !== "scheduled" &&
      result.phase !== "cancelled"
    )
      return;
    const at =
      "phase" in result && result.phase === "cancelled"
        ? null
        : "at" in result
          ? result.at
          : undefined;
    if (at === this.updateDeadline) return;
    if (at === null) {
      if (this.updateDeadline !== null && this.updateDeadline > this.now())
        this.push({ kind: "updateCancelled" });
      this.updateDeadline = null;
    } else if (
      typeof at === "number" &&
      Number.isFinite(new Date(at).getTime())
    ) {
      this.updateDeadline = at;
      this.push({ kind: "updateScheduled", deadlineAt: at });
    }
  }

  setAnnouncement(announcement: ServerOverviewAnnouncement | null): void {
    const next = announcement
      ? {
          text: announcement.text,
          deadlineAt: announcement.deadlineAt,
          important: announcement.important,
        }
      : null;
    if (JSON.stringify(this.announcement) === JSON.stringify(next)) return;
    this.announcement = next;
    this.noticeVersion++;
    this.push(
      next
        ? {
            kind: "announcementChanged",
            text: next.text,
            ...(next.deadlineAt !== null
              ? { deadlineAt: next.deadlineAt }
              : {}),
          }
        : { kind: "announcementChanged" },
    );
  }

  currentAnnouncement(): ServerOverviewAnnouncement | null {
    const notice = this.announcement;
    if (
      !notice ||
      (notice.deadlineAt !== null && notice.deadlineAt <= this.now())
    )
      return null;
    return { ...notice };
  }

  /** Compact status used by presence. Never includes identities or detail rows. */
  summary(viewer?: string) {
    this.sweep();
    this.preparePlayers();
    const watched = this.watchedMatches(viewer);
    return {
      serverTime: this.now(),
      playerCount: this.playerRows.length,
      versions: this.versions(),
      announcement: this.announcement ? { ...this.announcement } : null,
      // Only for the viewer's own matches; other spectators stay unassigned.
      ...(watched.length
        ? {
            spectatorCounts: Object.fromEntries(
              watched.map(([matchId, rows]) => [matchId, rows.length]),
            ),
          }
        : {}),
    };
  }

  /** The viewer's own running matches with the player rows watching each. */
  private watchedMatches(viewer: string | undefined): [string, number[]][] {
    if (viewer === undefined) return [];
    return [...this.spectators].flatMap(([matchId, watching]) => {
      const match = this.publicMatches.get(matchId);
      if (!match?.participants.some(({ identity }) => identity === viewer))
        return [];
      const rows = [...watching.keys()].flatMap((identity) => {
        const row = this.viewerIndex.get(identity);
        return row === undefined || this.participates(match, identity)
          ? []
          : [row];
      });
      return rows.length ? [[matchId, rows] as [string, number[]]] : [];
    });
  }

  private participates(match: Match, identity: string): boolean {
    return match.participants.some((person) => person.identity === identity);
  }

  details(
    viewer: string | undefined,
    previous: {
      epoch?: string | undefined;
      players?: number | undefined;
      history?: number | undefined;
      afterEventId?: number | undefined;
      olderThan?: number | undefined;
    } = {},
  ) {
    const summary = this.summary(viewer);
    const sameEpoch = previous.epoch === this.epoch;
    const players =
      !sameEpoch || previous.players !== this.playersVersion
        ? {
            players: this.playerRows.map((row) => ({ ...row })),
            selfIndex: this.viewerIndex.get(viewer ?? "") ?? null,
          }
        : undefined;
    // Do not append over a restart, a revoked visible event or an absent cursor.
    const history = (() => {
      if (
        sameEpoch &&
        previous.history === this.historyVersion &&
        previous.olderThan === undefined
      )
        return undefined;
      this.prepareHistory();
      const last = previous.afterEventId;
      if (
        sameEpoch &&
        previous.olderThan !== undefined &&
        previous.history === this.historyVersion
      ) {
        const offset = this.historyRows.findIndex(
          (e) => e.id === previous.olderThan,
        );
        if (offset >= 0)
          return {
            mode: "older" as const,
            events: this.historyRows.slice(offset + 1, offset + 11),
            hasOlder: this.historyRows.length > offset + 11,
          };
      }
      if (
        sameEpoch &&
        previous.olderThan === undefined &&
        previous.history !== undefined &&
        previous.history >= this.historyResetVersion &&
        previous.history < this.historyVersion &&
        last !== undefined &&
        this.historyRows.some((e) => e.id === last)
      ) {
        const offset = this.historyRows.findIndex((e) => e.id === last);
        return {
          mode: "append" as const,
          events: this.historyRows.slice(0, offset),
          minimumId: this.historyRows.at(-1)?.id ?? null,
        };
      }
      return {
        mode: "replace" as const,
        events: this.historyRows.slice(0, 10),
        hasOlder: this.historyRows.length > 10,
      };
    })();
    return {
      ...summary,
      ...players,
      selfIndex: this.viewerIndex.get(viewer ?? "") ?? null,
      spectators: Object.fromEntries(this.watchedMatches(viewer)),
      ...(history ? { history: structuredClone(history) } : {}),
    };
  }

  snapshot(viewer?: string): ServerOverviewSnapshot {
    const { serverTime, announcement } = this.summary();
    this.prepareHistory();
    return {
      serverTime,
      players: this.playerRows.map((row) => ({ ...row })),
      selfIndex: this.viewerIndex.get(viewer ?? "") ?? null,
      events: structuredClone(this.historyRows),
      announcement,
    };
  }

  /** Internal synthetic load counters, not published by normal HTTP routes. */
  cacheMetrics() {
    return { ...this.computations };
  }

  private versions() {
    return {
      epoch: this.epoch,
      players: this.playersVersion,
      history: this.historyVersion,
      announcement: this.noticeVersion,
    };
  }

  private prepareHistory() {
    if (this.preparedHistoryVersion === this.historyVersion) return;
    this.preparedHistoryVersion = this.historyVersion;
    this.historyRows = this.events.map(({ value }) => value);
    this.computations.history++;
  }

  private preparePlayers() {
    if (!this.playersDirty) return;
    this.playersDirty = false;
    this.computations.players++;
    const statuses = new Map<string, "waiting" | "playing" | "watching">();
    for (const watching of this.spectators.values())
      for (const identity of watching.keys())
        statuses.set(identity, "watching");
    for (const match of this.publicMatches.values()) {
      if (this.hiddenMatches.has(match.matchId)) continue;
      for (const { identity } of match.participants) {
        if (match.status === "active") statuses.set(identity, "playing");
        else if (statuses.get(identity) !== "playing")
          statuses.set(identity, "waiting");
      }
    }
    const index = new Map<string, number>();
    const rows = Array.from(
      this.people,
      ([identity, { displayName, guest, portraitId }], i) => {
        index.set(identity, i);
        return {
          displayName,
          guest,
          ...(portraitId ? { portraitId } : {}),
          status: statuses.get(identity) ?? ("online" as const),
        };
      },
    );
    // Moving from one match to another changes no row, but who watches whom.
    const spectatorKey = JSON.stringify(
      [...this.spectators].map(([matchId, watching]) => [
        matchId,
        [...watching.keys()],
      ]),
    );
    if (
      this.spectatorKey !== spectatorKey ||
      JSON.stringify(this.playerRows) !== JSON.stringify(rows)
    )
      this.playersVersion++;
    this.spectatorKey = spectatorKey;
    this.viewerIndex = index;
    this.playerRows = rows;
  }

  sweep(): void {
    const now = this.now();
    for (const [id, seen] of this.people) {
      for (const [connectionId, expires] of seen.connections) {
        if (expires <= now) seen.connections.delete(connectionId);
      }
      if (seen.connections.size === 0) this.remove(id);
    }
    for (const [matchId, watching] of this.spectators) {
      for (const [identity, expires] of watching)
        if (expires <= now || !this.people.has(identity)) {
          watching.delete(identity);
          this.playersDirty = true;
        }
      if (watching.size === 0) this.spectators.delete(matchId);
    }
    if (
      this.announcement?.deadlineAt != null &&
      this.announcement.deadlineAt <= now
    ) {
      this.announcement = null;
      this.noticeVersion++;
    }
  }

  private push(event: ServerOverviewEvent, matchId?: string): void {
    this.historyVersion++;
    this.events.unshift({
      value: { ...event, id: this.nextId++, at: this.now() },
      ...(matchId ? { matchId } : {}),
    });
    if (this.events.length > 100) this.events.length = 100;
  }
}
