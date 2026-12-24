import { describe, expect, it } from "vitest";
import { ServerOverview } from "./server-overview";

const alice = {
  identity: "account-token-a",
  displayName: "Alice",
  guest: false,
};
const guestA = { identity: "guest-secret-a", displayName: "Sam", guest: true };
const guestB = { identity: "guest-secret-b", displayName: "Sam", guest: true };

describe("server overview privacy and presence", () => {
  it("counts accounts once without collapsing guests with the same name", () => {
    let now = 0;
    const tracker = new ServerOverview({ now: () => now, graceMs: 30 });
    tracker.heartbeat(alice, "tab-1");
    tracker.heartbeat(guestA, "tab-1");
    tracker.heartbeat(guestB, "tab-1");
    now = 10;
    tracker.heartbeat(alice, "tab-2");
    tracker.disconnect(alice.identity, "tab-1");
    expect(tracker.snapshot().players).toEqual([
      { displayName: "Alice", guest: false, status: "online" },
      { displayName: "Sam", guest: true, status: "online" },
      { displayName: "Sam", guest: true, status: "online" },
    ]);
    now = 30;
    expect(tracker.snapshot().players).toHaveLength(1);
    now = 39;
    tracker.heartbeat(alice, "replacement");
    now = 40;
    expect(
      tracker.snapshot().events.filter((event) => event.kind === "join"),
    ).toHaveLength(3);
    now = 69;
    expect(tracker.snapshot().players).toEqual([]);
    expect(
      tracker.snapshot().events.filter((event) => event.kind === "leave"),
    ).toHaveLength(3);
  });

  it("never signals a private match while preserving an open public lobby", () => {
    const tracker = new ServerOverview();
    tracker.heartbeat(alice, "tab-1");
    tracker.recordPublicMatch({
      matchId: "internal-lobby-id",
      public: true,
      participants: [alice],
      status: "pending",
    });
    tracker.recordPublicMatch({
      matchId: "internal-hidden-id",
      public: false,
      participants: [
        alice,
        { identity: "private-ai", displayName: "Private AI" },
      ],
      status: "active",
    });
    expect(tracker.snapshot().players[0]?.status).toBe("waiting");
    expect(JSON.stringify(tracker.snapshot())).not.toMatch(
      /internal-|private-ai|Private AI|account-token|tab-1/,
    );
    const match = {
      matchId: "internal-lobby-id",
      public: true,
      participants: [alice, guestA],
      status: "active",
    } as const;
    tracker.recordPublicMatch(match);
    tracker.recordPublicMatch(match);
    expect(tracker.snapshot().players[0]?.status).toBe("playing");
    tracker.recordPublicMatch({
      ...match,
      status: "finished",
      winner: "Alice",
    });
    tracker.recordPublicMatch({
      ...match,
      status: "finished",
      winner: "Alice",
    });
    expect(tracker.snapshot().players[0]?.status).toBe("online");
    expect(tracker.snapshot().events.map((event) => event.kind)).toEqual([
      "matchEnded",
      "matchStarted",
      "lobbyOpened",
      "join",
      "serverStarted",
    ]);
    expect(tracker.snapshot().events[0]).toMatchObject({ winner: "Alice" });
    tracker.remove(alice.identity);
    expect(tracker.snapshot().players).toEqual([]);
  });

  it("keeps public history when a lobby is temporarily unlisted", () => {
    const tracker = new ServerOverview();
    tracker.heartbeat(alice, "tab-1");
    const match = {
      matchId: "internal-lobby-id",
      public: true,
      participants: [alice],
      status: "pending",
    } as const;
    tracker.recordPublicMatch(match);
    expect(tracker.snapshot().players[0]?.status).toBe("waiting");
    tracker.hidePublicMatch(match.matchId);
    expect(tracker.snapshot().players[0]?.status).toBe("online");
    expect(tracker.snapshot().events[0]).toMatchObject({ kind: "lobbyOpened" });
    tracker.recordPublicMatch(match);
    expect(tracker.snapshot().players[0]?.status).toBe("waiting");
    expect(
      tracker.snapshot().events.filter(({ kind }) => kind === "lobbyOpened"),
    ).toHaveLength(1);
    tracker.recordPublicMatch({ ...match, status: "active" });
    expect(tracker.snapshot().players[0]?.status).toBe("playing");
  });

  it("removes stale events and player status if a published match becomes private", () => {
    const tracker = new ServerOverview();
    tracker.heartbeat(alice, "tab-1");
    const match = {
      matchId: "internal-lobby-id",
      public: true,
      participants: [alice],
      status: "pending",
    } as const;
    tracker.recordPublicMatch(match);
    expect(tracker.snapshot().events[0]).toMatchObject({ kind: "lobbyOpened" });
    tracker.recordPublicMatch({ ...match, public: false });
    expect(tracker.snapshot().events.map((event) => event.kind)).toEqual([
      "join",
      "serverStarted",
    ]);
    expect(tracker.snapshot().players[0]?.status).toBe("online");
  });

  it("reports confirmed version changes, keeps just 100 events, and expires notices without an operation", () => {
    let now = 0;
    const tracker = new ServerOverview({ build: "7", now: () => now });
    tracker.setBuild("7");
    tracker.setBuild("8");
    const notice = {
      text: "Planned maintenance",
      deadlineAt: 100,
      important: true,
    };
    tracker.setAnnouncement(notice);
    tracker.setAnnouncement(notice);
    expect(tracker.snapshot().events.map((event) => event.kind)).toEqual([
      "announcementChanged",
      "versionChanged",
      "serverStarted",
    ]);
    expect(tracker.snapshot().announcement).toEqual(notice);
    now = 100;
    expect(tracker.snapshot().announcement).toBeNull();
    for (let n = 0; n < 101; n++)
      tracker.setAnnouncement({ ...notice, deadlineAt: null, text: String(n) });
    expect(tracker.snapshot().events).toHaveLength(100);
    expect(tracker.snapshot().events[0]).toMatchObject({ text: "100" });
    expect(tracker.snapshot().events.at(-1)).toMatchObject({ text: "1" });
    tracker.setAnnouncement(null);
    expect(tracker.snapshot().announcement).toBeNull();
  });
});

describe("shared server overview section snapshots", () => {
  it("prepares each visible change once for 20 readers", () => {
    const overview = new ServerOverview();
    const people = Array.from({ length: 20 }, (_, i) => ({
      identity: "account-" + i,
      displayName: "Spieler" + i,
      guest: false,
    }));
    for (const person of people) overview.heartbeat(person, "lease");
    const initial = overview.details(people[0]!.identity);
    const cursor = {
      ...initial.versions,
      afterEventId: initial.history?.events[0]?.id,
    };
    expect(initial.players).toHaveLength(20);
    expect(initial.history?.events).toHaveLength(10);
    expect(overview.cacheMetrics()).toEqual({ players: 1, history: 1 });
    for (const person of people) {
      overview.heartbeat(person, "lease");
      const unchanged = overview.details(person.identity, cursor);
      expect(unchanged.players).toBeUndefined();
      expect(unchanged.history).toBeUndefined();
    }
    expect(overview.cacheMetrics()).toEqual({ players: 1, history: 1 });
    overview.heartbeat({ ...people[0]!, displayName: "Neu" }, "lease");
    const expectedNames = people.map((person, i) =>
      i === 0 ? "Neu" : person.displayName,
    );
    for (const [i, person] of people.entries()) {
      const updated = overview.details(person.identity, cursor);
      expect(updated.players).toHaveLength(people.length);
      expect(updated.players?.map((row) => row.displayName).sort()).toEqual(
        [...expectedNames].sort(),
      );
      expect(updated.selfIndex).not.toBeNull();
      expect(updated.players?.[updated.selfIndex!]).toEqual({
        displayName: expectedNames[i],
        guest: false,
        status: "online",
      });
      expect(updated.versions.players).not.toBe(cursor.players);
      expect(updated.history).toBeUndefined();
    }
    expect(overview.cacheMetrics()).toEqual({ players: 2, history: 1 });
    const extra = overview.details(undefined, {
      ...initial.versions,
      olderThan: initial.history?.events.at(-1)?.id,
    });
    expect(extra.history?.mode).toBe("older");
    expect(extra.history?.events).toHaveLength(10);
  });

  it("tells players who watches their own match and nobody else", () => {
    let now = 0;
    const overview = new ServerOverview({ now: () => now });
    const bob = { identity: "account-bob", displayName: "Bob", guest: false };
    const axel = {
      identity: "account-axel",
      displayName: "Axel",
      guest: false,
    };
    const beat = () => {
      for (const person of [alice, bob, axel, guestA])
        overview.heartbeat(person, "tab");
    };
    beat();
    const match = (matchId: string, participants: (typeof alice)[]) =>
      overview.recordPublicMatch({
        matchId,
        public: true,
        status: "active",
        participants,
      });
    match("match-a", [alice]);
    match("match-b", [bob]);
    const watched = (viewer: string) => overview.details(viewer).spectators;
    expect(watched(alice.identity)).toEqual({});
    expect(overview.summary(alice.identity)).not.toHaveProperty(
      "spectatorCounts",
    );

    overview.watch(axel.identity, "match-a");
    // A participant looking at the own match is not a spectator of it.
    overview.watch(alice.identity, "match-a");
    // A player can watch somebody else and still counts as playing.
    overview.watch(bob.identity, "match-a");
    overview.watch("account-unknown", "match-a");
    const players = overview.details(alice.identity).players!;
    expect(players.map(({ status }) => status)).toEqual([
      "playing",
      "playing",
      "watching",
      "online",
    ]);
    const rows = (names: string[]) =>
      names.map((name) =>
        players.findIndex(({ displayName }) => displayName === name),
      );
    expect(watched(alice.identity)).toEqual({
      "match-a": rows(["Axel", "Bob"]),
    });
    expect(overview.summary(alice.identity).spectatorCounts).toEqual({
      "match-a": 2,
    });
    expect(overview.isWatching(axel.identity)).toBe(true);
    for (const other of [bob.identity, axel.identity, undefined])
      expect(JSON.stringify(overview.details(other))).not.toContain("match-a");

    // Changing the match alters no player row but still needs a new version.
    now = 5_000;
    overview.watch(axel.identity, "match-b");
    const before = overview.summary().versions.players;
    now = 12_000;
    beat();
    expect(overview.summary().versions.players).toBeGreaterThan(before);
    expect(watched(alice.identity)).toEqual({});
    expect(watched(bob.identity)).toEqual({ "match-b": rows(["Axel"]) });
    now = 17_000;
    expect(watched(bob.identity)).toEqual({});
    expect(overview.details(undefined).players?.[2]?.status).toBe("online");
    expect(
      overview.snapshot().events.every(({ kind }) => kind !== "leave"),
    ).toBe(true);
  });

  it("resets revocations without signalling never-public matches", () => {
    const overview = new ServerOverview();
    overview.heartbeat(alice, "lease");
    const initial = overview.details(alice.identity);
    const match = {
      matchId: "internal-only",
      public: false,
      status: "pending" as const,
      participants: [alice],
    };
    overview.recordPublicMatch(match);
    expect(overview.summary().versions).toEqual(initial.versions);
    overview.recordPublicMatch({ ...match, public: true });
    const added = overview.details(alice.identity, {
      ...initial.versions,
      afterEventId: initial.history?.events[0]?.id,
    });
    expect(added.history?.mode).toBe("append");
    expect(added.history?.events.map((x) => x.kind)).toEqual(["lobbyOpened"]);
    overview.recordPublicMatch({ ...match, public: false });
    const removed = overview.details(alice.identity, {
      ...added.versions,
      afterEventId: added.history?.events[0]?.id,
    });
    expect(removed.history?.mode).toBe("replace");
    expect(removed.history?.events.some((x) => x.kind === "lobbyOpened")).toBe(
      false,
    );
    expect(JSON.stringify(removed)).not.toContain("internal-only");
    const afterRestart = new ServerOverview().details(
      alice.identity,
      initial.versions,
    );
    expect(afterRestart.history?.mode).toBe("replace");
    expect(afterRestart.versions.epoch).not.toEqual(initial.versions.epoch);
  });
});
