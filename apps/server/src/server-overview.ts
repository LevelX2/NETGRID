export type ServerOverviewPlayer = {
  displayName: string;
  guest: boolean;
  status: "online" | "waiting" | "playing";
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

type Person = { identity: string; displayName: string; guest: boolean };
type Match = PublicAi & {
  matchId: string;
  public: boolean;
  status: "pending" | "active" | "finished" | "cancelled";
  participants: readonly Pick<Person, "identity" | "displayName">[];
  winner?: string;
};
type SeenPerson = {
  displayName: string;
  guest: boolean;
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
  private readonly events: Array<{
    value: ServerOverviewSnapshot["events"][number];
    matchId?: string;
  }> = [];
  private announcement: ServerOverviewAnnouncement | null = null;
  private updateDeadline: number | null = null;
  private build: string | undefined;
  private nextId = 1;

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
    let seen = this.people.get(person.identity);
    if (!seen) {
      seen = {
        displayName: person.displayName,
        guest: person.guest,
        connections: new Map(),
      };
      this.people.set(person.identity, seen);
      this.push({ kind: "join", displayNames: [person.displayName] });
    }
    if (person.displayName || !seen.guest)
      seen.displayName = person.displayName;
    seen.guest = person.guest;
    seen.connections.set(connectionId, this.now() + this.graceMs);
  }

  // All LAN tabs in one browser share its current guest/profile cookies.
  // Switching profiles must not leave the previous identity counted as well.
  lanHeartbeat(person: Person, browser: string): void {
    this.leaveBrowser(browser, person.identity);
    this.heartbeat(person, browser);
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
    if (seen?.guest && displayName.trim()) seen.displayName = displayName;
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
    this.push({ kind: "leave", displayNames: [seen.displayName] });
  }

  /** Temporarily unlisted (e.g. readiness or host reconnect) is not private.
   * Keep the previously published history and deduplication state. */
  hidePublicMatch(matchId: string): void {
    if (this.publicMatches.has(matchId)) this.hiddenMatches.add(matchId);
  }

  recordPublicMatch(input: Match): void {
    if (!input.public) {
      this.hiddenMatches.delete(input.matchId);
      this.publicMatches.delete(input.matchId);
      this.completed.delete(input.matchId);
      // A revoked visibility must not survive as a stale public event.
      for (let i = this.events.length - 1; i >= 0; i--) {
        if (this.events[i]?.matchId === input.matchId) this.events.splice(i, 1);
      }
      return;
    }
    if (this.completed.has(input.matchId)) return;
    const previous = this.publicMatches.get(input.matchId);
    if (previous?.status === "active" && input.status === "pending") return;
    this.hiddenMatches.delete(input.matchId);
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

  snapshot(viewer?: string): ServerOverviewSnapshot {
    this.sweep();
    const statuses = new Map<string, "waiting" | "playing">();
    for (const match of this.publicMatches.values()) {
      if (this.hiddenMatches.has(match.matchId)) continue;
      for (const { identity } of match.participants) {
        if (match.status === "active") statuses.set(identity, "playing");
        else if (!statuses.has(identity)) statuses.set(identity, "waiting");
      }
    }
    let selfIndex: number | null = null;
    const players = Array.from(
      this.people,
      ([identity, { displayName, guest }], index) => {
        if (identity === viewer) selfIndex = index;
        return {
          displayName,
          guest,
          status: statuses.get(identity) ?? ("online" as const),
        };
      },
    );
    return {
      serverTime: this.now(),
      players,
      selfIndex,
      events: structuredClone(this.events.map(({ value }) => value)),
      announcement: this.announcement ? { ...this.announcement } : null,
    };
  }

  sweep(): void {
    const now = this.now();
    for (const [id, seen] of this.people) {
      for (const [connectionId, expires] of seen.connections) {
        if (expires <= now) seen.connections.delete(connectionId);
      }
      if (seen.connections.size === 0) this.remove(id);
    }
    if (
      this.announcement?.deadlineAt != null &&
      this.announcement.deadlineAt <= now
    )
      this.announcement = null;
  }

  private push(event: ServerOverviewEvent, matchId?: string): void {
    this.events.unshift({
      value: { ...event, id: this.nextId++, at: this.now() },
      ...(matchId ? { matchId } : {}),
    });
    if (this.events.length > 100) this.events.length = 100;
  }
}
