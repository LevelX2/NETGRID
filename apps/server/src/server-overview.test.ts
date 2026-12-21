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
