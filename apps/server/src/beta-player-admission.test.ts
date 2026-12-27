import { describe, expect, it } from "vitest";
import {
  BetaPlayerAdmission,
  DEFAULT_BETA_ADMISSION_SETTINGS,
  type BetaAdmissionSettings,
} from "./beta-player-admission";

const minute = 60_000;

function fixture(options: Partial<BetaAdmissionSettings> = {}) {
  let now = 1_000_000;
  const clock = () => now;
  const beta = new BetaPlayerAdmission({ now: clock });
  beta.configure(options);
  return {
    beta,
    advance: (ms: number) => {
      now += ms;
    },
    now: clock,
    restore: () =>
      new BetaPlayerAdmission({
        now: clock,
        snapshot: JSON.parse(JSON.stringify(beta.snapshot())),
      }),
  };
}

function enter(beta: BetaPlayerAdmission, accountId: string) {
  beta.connect(accountId, `${accountId}:primary`);
  return beta.join(accountId);
}

describe("internet beta player admission policy", () => {
  it("admits exactly 20 simultaneous accounts, counting each account once", async () => {
    const { beta } = fixture();
    const accounts = Array.from({ length: 21 }, (_, i) => `player-${i}`);
    const starts = await Promise.all(
      accounts.map(async (id) => enter(beta, id)),
    );
    expect(starts.filter(({ state }) => state === "seated")).toHaveLength(20);
    expect(starts[20]).toMatchObject({
      state: "waiting",
      position: 1,
      occupied: 20,
    });
    beta.connect(accounts[0]!, "second tab");
    expect(beta.join(accounts[0]!)).toMatchObject({
      state: "seated",
      occupied: 20,
      connectedCount: 2,
    });
    expect(beta.join(accounts[20]!)).toMatchObject({
      state: "waiting",
      position: 1,
      waiting: 1,
    });
  });

  it("preserves FIFO within priority and normal groups, even with repeated joins", () => {
    const { beta, advance } = fixture({ limit: 1 });
    enter(beta, "incumbent");
    beta.join("normal-1");
    beta.join("normal-2");
    beta.join("priority-1", true);
    beta.join("priority-2", true);
    beta.join("normal-1");
    expect(
      ["priority-1", "priority-2", "normal-1", "normal-2"].map(
        (id) => beta.status(id).position,
      ),
    ).toEqual([1, 2, 3, 4]);
    beta.release("incumbent");
    const first = beta.status("priority-1");
    expect(first).toMatchObject({ state: "offered", occupied: 0, offered: 1 });
    beta.accept("normal-1", first.offerId!); // The selector is scoped to the current account.
    expect(beta.status("normal-1")).toMatchObject({ state: "waiting" });
    beta.setPriority("normal-2", true);
    expect(beta.status("priority-1").offerId).toBe(first.offerId);
    advance(89_999);
    expect(beta.status("priority-1").state).toBe("offered");
    advance(1);
    expect(beta.accept("priority-1", first.offerId!).state).toBe("outside");
    // Promoting a queued account keeps its original arrival time and does not
    // displace any earlier offer. Here its original arrival precedes priority-2.
    expect(beta.status("normal-2").state).toBe("offered");
    beta.leave("normal-2");
    expect(beta.status("priority-2").state).toBe("offered");
    beta.leave("priority-2");
    const normal = beta.status("normal-1");
    expect(normal.state).toBe("offered");
    expect(beta.accept("normal-1", normal.offerId!).state).toBe("seated");
    expect(beta.accept("normal-1", normal.offerId!).occupied).toBe(1);
  });

  it("offers multiple open places once and preserves outstanding reservations on reduction", () => {
    const { beta } = fixture({ limit: 1 });
    enter(beta, "first");
    for (const id of ["second", "third", "fourth"]) enter(beta, id);
    beta.configure({ limit: 3 });
    const firstOffers = ["second", "third"].map(
      (id) => beta.status(id).offerId,
    );
    expect(firstOffers.every(Boolean)).toBe(true);
    expect(new Set(firstOffers).size).toBe(2);
    beta.configure({ limit: 1 });
    expect(beta.status("fourth").state).toBe("waiting");
    expect(beta.accept("second", firstOffers[0]!).state).toBe("seated");
    expect(beta.accept("third", firstOffers[1]!).state).toBe("seated");
    expect(beta.capacity()).toMatchObject({
      occupied: 3,
      offered: 0,
      waiting: 1,
    });
    beta.release("first");
    beta.release("second");
    expect(beta.status("fourth").state).toBe("waiting");
    beta.release("third");
    expect(beta.status("fourth").state).toBe("offered");
  });

  it("leaves a place until the last device disconnects and rejoins before five minutes", () => {
    const { beta, advance, now } = fixture({ limit: 1 });
    expect(beta.join("not-connected").state).toBe("seated");
    expect(beta.isOnline("not-connected")).toBe(false);
    beta.release("not-connected");
    enter(beta, "player");
    beta.connect("player", "secondary");
    beta.disconnect("player", "player:primary");
    advance(5 * minute);
    expect(beta.status("player")).toMatchObject({
      state: "seated",
      reservationExpiresAt: null,
      connectedCount: 1,
    });
    beta.disconnect("player", "secondary");
    expect(beta.isOnline("player")).toBe(true);
    advance(10_000);
    expect(beta.isOnline("player")).toBe(false);
    beta.join("waiter");
    advance(5 * minute - 10_001);
    beta.connect("player", "returned");
    expect(beta.status("player")).toMatchObject({
      state: "seated",
      reservationExpiresAt: null,
      connectedCount: 1,
    });
    beta.activity("player", "confirm");
    const deadline = now() + 6 * minute;
    beta.disconnect("player", "returned", deadline);
    // Replayed close from the transport can't shift the deadline.
    beta.disconnect("player", "returned", deadline + minute);
    advance(6 * minute - 1);
    expect(beta.status("player").reservationExpiresAt).toBe(deadline);
    advance(1);
    expect(beta.status("player").state).toBe("outside");
    expect(beta.status("waiter").state).toBe("offered");
  });

  it("preserves a disconnected queue position briefly, then removes the stale request", () => {
    const { beta, advance } = fixture({ limit: 1 });
    enter(beta, "first");
    enter(beta, "second");
    enter(beta, "third");
    beta.disconnect("second", "second:primary");
    advance(5 * minute - 1);
    expect(beta.status("third").position).toBe(2);
    advance(1);
    expect(beta.status("third").position).toBe(1);
    beta.release("first");
    expect(beta.status("third").state).toBe("offered");
  });

  it("bounds recovery after restart and never restores stale device IDs", () => {
    const { beta, advance, restore, now } = fixture({ limit: 3 });
    enter(beta, "connected");
    enter(beta, "already-disconnected");
    beta.disconnect("already-disconnected", "already-disconnected:primary");
    enter(beta, "releasable");
    enter(beta, "gets-offer");
    beta.release("releasable");
    const offer = beta.status("gets-offer").offerId;
    beta.join("waiter", true);
    advance(60_000);
    const restored = restore();
    expect(restored.status("connected")).toMatchObject({
      state: "seated",
      connectedCount: 0,
      reservationExpiresAt: now() + 5 * minute,
    });
    expect(restored.status("already-disconnected")).toMatchObject({
      state: "seated",
      reservationExpiresAt: now() + 4 * minute,
    });
    expect(restored.status("gets-offer").offerId).toBe(offer);
    expect(restored.status("waiter").position).toBe(1);
    advance(30_000);
    expect(restored.accept("gets-offer", offer!).state).toBe("outside");
    expect(restored.status("waiter").state).toBe("offered");
  });

  it("shows a menu warning on time and ignores status and connection traffic", () => {
    const { beta, advance } = fixture();
    enter(beta, "player");
    beta.activity("player", "input", "deck_editor");
    advance(13 * minute - 1);
    expect(beta.status("player")).toMatchObject({
      state: "seated",
      warning: false,
      area: "deck_editor",
    });
    advance(1);
    expect(beta.status("player").warning).toBe(true);
    beta.connect("player", "secondary");
    expect(beta.status("player").warning).toBe(true);
    beta.activity("player", "confirm");
    expect(beta.status("player").warning).toBe(false);
    advance(15 * minute - 1);
    expect(beta.status("player")).toMatchObject({
      state: "seated",
      warning: true,
    });
    advance(1);
    expect(beta.activity("player", "input").state).toBe("outside");
  });

  it("keeps an idle AI game resumable without turning its interactions into menu activity", () => {
    const { beta, advance } = fixture();
    enter(beta, "player");
    expect(beta.beginMatch("player", "game-1", "ai")).toBe(true);
    advance(20 * minute - 1);
    expect(beta.status("player").warning).toBe(false);
    advance(1);
    expect(beta.status("player").warning).toBe(true);
    beta.activity("player", "input");
    expect(beta.status("player").warning).toBe(true);
    beta.activity("player", "game");
    expect(beta.status("player").warning).toBe(false);
    advance(25 * minute - 1);
    expect(beta.status("player")).toMatchObject({
      state: "seated",
      warning: true,
    });
    advance(1);
    expect(beta.status("player")).toMatchObject({
      state: "outside",
      matchId: "game-1",
    });
    beta.join("player");
    expect(beta.beginMatch("player", "game-2", "ai")).toBe(false);
    beta.configure({ newMatchesOpen: false });
    expect(beta.beginMatch("player", "game-1", "ai")).toBe(true);
    beta.endMatch("player", "different");
    expect(beta.status("player").matchId).toBe("game-1");
    beta.endMatch("player", "game-1");
    expect(beta.status("player").matchId).toBe(null);
  });

  it("switches from practice to the human match only on lobby activation", () => {
    const { beta, advance } = fixture();
    enter(beta, "a");
    expect(beta.beginMatch("a", "waiting", "lobby")).toBe(true);
    expect(beta.beginMatch("a", "practice", "ai")).toBe(true);
    expect(beta.hasBinding("a", "waiting")).toBe(true);
    expect(beta.beginMatch("a", "another", "ai")).toBe(false);
    beta.activateLobby("waiting");
    expect(beta.hasBinding("a", "practice")).toBe(false);
    expect(beta.status("a")).toMatchObject({
      matchId: "waiting",
      area: "human",
    });
    advance(30 * minute);
    expect(beta.status("a").state).toBe("seated");
    beta.endMatch("a", "waiting");
    expect(beta.resumeMatch("a", "practice", "ai")).toBe(true);
  });

  it("requires explicit opt-in before opening existing installations to self-registration", () => {
    const { beta, restore } = fixture();
    const snapshot = beta.snapshot();
    const { selfRegistrationOpen: _, ...settings } = snapshot.settings;
    const existing = new BetaPlayerAdmission({
      snapshot: { ...snapshot, settings: settings as BetaAdmissionSettings },
    });
    expect(existing.settings().selfRegistrationOpen).toBe(false);
    beta.configure({ selfRegistrationOpen: true });
    expect(restore().settings().selfRegistrationOpen).toBe(true);
    expect(() =>
      beta.configure({ selfRegistrationOpen: "yes" as unknown as boolean }),
    ).toThrow(RangeError);
  });

  it("keeps registration without an address allowed for older snapshots", () => {
    const { beta, restore } = fixture();
    const snapshot = beta.snapshot();
    const { registrationWithoutEmailOpen: _, ...settings } = snapshot.settings;
    const existing = new BetaPlayerAdmission({
      snapshot: { ...snapshot, settings: settings as BetaAdmissionSettings },
    });
    expect(existing.settings().registrationWithoutEmailOpen).toBe(true);
    beta.configure({ registrationWithoutEmailOpen: false });
    expect(restore().settings().registrationWithoutEmailOpen).toBe(false);
    expect(() =>
      beta.configure({
        registrationWithoutEmailOpen: "no" as unknown as boolean,
      }),
    ).toThrow(RangeError);
  });

  it("keeps AI-vs-AI games allowed for snapshots without that setting", () => {
    const { beta } = fixture({ newMatchesOpen: false });
    const snapshot = beta.snapshot();
    const { aiVsAiOpen: _, ...settings } = snapshot.settings;
    const restored = new BetaPlayerAdmission({
      snapshot: { ...snapshot, settings: settings as BetaAdmissionSettings },
    });
    expect(restored.settings()).toMatchObject({
      newMatchesOpen: false,
      aiVsAiOpen: true,
    });
    restored.configure({ aiVsAiOpen: false });
    expect(
      new BetaPlayerAdmission({ snapshot: restored.snapshot() }).capacity(),
    ).toMatchObject({ newMatchesOpen: false, aiVsAiOpen: false });
    expect(() =>
      restored.configure({ aiVsAiOpen: "false" as unknown as boolean }),
    ).toThrow(RangeError);
  });

  it("counts AI games only while their players hold seats", () => {
    const { beta, advance } = fixture({ aiMatchLimit: 2 });
    for (const id of ["one", "two", "three"]) enter(beta, id);
    beta.beginMatch("one", "ai-1", "ai");
    beta.beginMatch("two", "ai-2", "ai");
    expect(beta.capacity().aiMatchesInUse).toBe(2);
    expect(beta.reserveAiMatch("three")).toBeUndefined();
    // The account's own game never blocks its replacement.
    beta.reserveAiMatch("one")!();

    // Leaving for good frees the place; coming back is always possible.
    beta.disconnect("one", "one:primary");
    advance(DEFAULT_BETA_ADMISSION_SETTINGS.disconnectGraceMs);
    expect(beta.capacity().aiMatchesInUse).toBe(1);
    const release = beta.reserveAiMatch("three")!;
    expect(beta.beginMatch("three", "ai-3", "ai")).toBe(true);
    release();
    expect(beta.capacity().aiMatchesInUse).toBe(2);
    enter(beta, "one");
    expect(beta.resumeMatch("one", "ai-1", "ai")).toBe(true);
    expect(beta.capacity().aiMatchesInUse).toBe(3);

    beta.endMatch("one", "ai-1");
    beta.endMatch("two", "ai-2");
    expect(beta.capacity().aiMatchesInUse).toBe(1);
  });

  it("counts multiple explicitly allowed active matches and releases only the completed binding",()=>{
    const {beta}=fixture({maxActiveMatchesPerAccount:2,aiMatchLimit:2});enter(beta,"one");enter(beta,"two");
    expect(beta.beginMatch("one","ai-one","ai")).toBe(true);
    const claim=beta.reserveAiMatch("one",true);expect(claim).toBeDefined();
    expect(beta.beginMatch("one","ai-two","ai")).toBe(true);claim?.();
    expect(beta.activeMatchIds("one").sort()).toEqual(["ai-one","ai-two"]);
    expect(beta.capacity().aiMatchesInUse).toBe(2);expect(beta.reserveAiMatch("two",true)).toBeUndefined();
    expect(beta.beginMatch("one","third","human")).toBe(false);
    beta.endMatch("one","ai-one");expect(beta.hasBinding("one","ai-two")).toBe(true);
    expect(beta.capacity().aiMatchesInUse).toBe(1);
  });
  it("keeps the AI observer's follow-up separate from seats and live games", () => {
    const { beta, restore } = fixture({ aiMatchLimit: 1 });
    enter(beta, "observer");
    enter(beta, "other");
    expect(beta.beginMatch("observer", "game-1", "ai")).toBe(true);
    beta.endMatch("observer", "game-1", true);
    const resumed = restore();
    expect(resumed.status("observer")).toMatchObject({
      matchId: null,
      aiMatchesInUse: 0,
    });
    expect(resumed.observedCompletedMatch("observer", "game-1")).toBe(true);
    expect(resumed.observedCompletedMatch("other", "game-1")).toBe(false);
    expect(resumed.observedCompletedMatch("observer", "game-2")).toBe(false);
    resumed.configure({ aiMatchLimit: 0 });
    expect(resumed.reserveAiMatch("observer")).toBeUndefined();
    expect(resumed.beginMatch("observer", "game-2", "ai")).toBe(true);
    expect(resumed.capacity().aiMatchesInUse).toBe(1);
  });

  it("holds the last AI place while a match is being created", () => {
    const { beta } = fixture({ aiMatchLimit: 1 });
    enter(beta, "one");
    enter(beta, "two");
    const release = beta.reserveAiMatch("one")!;
    expect(beta.reserveAiMatch("two")).toBeUndefined();
    release();
    expect(beta.reserveAiMatch("two")).toBeDefined();
  });

  it("defaults older saved settings to 100 conscious-storage days independently of technical policies", () => {
    const { beta, restore } = fixture({
      humanHumanPauseTimeoutMs: 3 * 24 * 60 * minute,
      maxStoredHumanMatchesPerHost: 4,
      maxStoredAiMatchesPerAccount: 2,
    });
    const snapshot = beta.snapshot();
    const { consciousStorageDays: _, ...settings } = snapshot.settings;
    const existing = new BetaPlayerAdmission({
      snapshot: { ...snapshot, settings: settings as BetaAdmissionSettings },
    });
    expect(existing.settings()).toMatchObject({
      consciousStorageDays: 100,
      humanHumanPauseTimeoutMs: 3 * 24 * 60 * minute,
      maxStoredHumanMatchesPerHost: 4,
      maxStoredAiMatchesPerAccount: 2,
    });
    expect(restore().settings().consciousStorageDays).toBe(100);
    expect(existing.configure({ consciousStorageDays: 37 }).consciousStorageDays).toBe(37);
    const restarted = new BetaPlayerAdmission({
      snapshot: JSON.parse(JSON.stringify(existing.snapshot())),
    });
    expect(restarted.settings().consciousStorageDays).toBe(37);
    for (const invalid of [0, -1, 1.5, 3651, Number.NaN, Number.POSITIVE_INFINITY, "100", null]) {
      expect(() => restarted.configure({
        consciousStorageDays: invalid as number,
        maxActiveMatchesPerAccount: 2,
      })).toThrow(RangeError);
      expect(restarted.settings()).toMatchObject({
        consciousStorageDays: 37,
        maxActiveMatchesPerAccount: 1,
      });
    }
    expect(restarted.configure({ consciousStorageDays: 1 }).consciousStorageDays).toBe(1);
    expect(restarted.configure({ consciousStorageDays: 3650 }).consciousStorageDays).toBe(3650);
    expect(restarted.settings()).toMatchObject({
      humanHumanPauseTimeoutMs: 3 * 24 * 60 * minute,
      maxStoredHumanMatchesPerHost: 4,
      maxStoredAiMatchesPerAccount: 2,
    });
  });

  it("keeps AI games unlimited by default and validates the limit", () => {
    const { beta } = fixture();
    const snapshot = beta.snapshot();
    const { aiMatchLimit: _, ...settings } = snapshot.settings;
    const restored = new BetaPlayerAdmission({
      snapshot: { ...snapshot, settings: settings as BetaAdmissionSettings },
    });
    expect(restored.settings().aiMatchLimit).toBeNull();
    restored.configure({ aiMatchLimit: 0 });
    enter(restored, "one");
    expect(restored.reserveAiMatch("one")).toBeUndefined();
    expect(
      new BetaPlayerAdmission({ snapshot: restored.snapshot() }).settings()
        .aiMatchLimit,
    ).toBe(0);
    for (const aiMatchLimit of [-1, 1.5, "10" as unknown as number])
      expect(() => restored.configure({ aiMatchLimit })).toThrow(RangeError);
    expect(restored.configure({ aiMatchLimit: null }).aiMatchLimit).toBeNull();
  });

  it("rejects incomplete access rules even in snapshots predating the AI switch", () => {
    const snapshot = fixture().beta.snapshot();
    const { aiVsAiOpen: _, newMatchesOpen: __, ...settings } = snapshot.settings;
    expect(
      () =>
        new BetaPlayerAdmission({
          snapshot: { ...snapshot, settings: settings as BetaAdmissionSettings },
        }),
    ).toThrow(RangeError);
  });

  it("claims both human players atomically and exempts their ongoing match from inactivity", () => {
    const { beta, advance } = fixture();
    enter(beta, "player-one");
    beta.join("player-two");
    beta.release("player-two");
    expect(
      beta.beginMatches(["player-one", "player-two"], "game", "human"),
    ).toBe(false);
    expect(beta.status("player-one").matchId).toBe(null);
    enter(beta, "player-two");
    expect(
      beta.beginMatches(["player-one", "player-two"], "game", "human"),
    ).toBe(true);
    advance(60 * minute);
    for (const id of ["player-one", "player-two"]) {
      expect(beta.status(id)).toMatchObject({
        state: "seated",
        expiresAt: null,
        warning: false,
      });
    }
  });

  it("keeps the three operational switches independent and rejects invalid settings", () => {
    const { beta } = fixture({ limit: 1 });
    beta.configure({ admissionOpen: false });
    expect(beta.join("player").state).toBe("waiting");
    expect(beta.capacity()).toMatchObject({
      admissionOpen: false,
      registrationOpen: true,
      newMatchesOpen: true,
    });
    beta.configure({
      registrationOpen: false,
      newMatchesOpen: false,
      admissionOpen: true,
    });
    const own = beta.status("player");
    beta.accept("player", own.offerId!);
    expect(beta.beginMatch("player", "game", "ai")).toBe(false);
    beta.configure({ newMatchesOpen: true });
    expect(beta.beginMatch("player", "game", "ai")).toBe(true);
    beta.setPriority("player", true);
    beta.configure({ maintenance: "drain" });
    expect(beta.beginMatch("player", "game", "ai")).toBe(true);
    expect(beta.resumeMatch("player", "another-game", "ai")).toBe(false);
    beta.endMatch("player", "game");
    expect(beta.beginMatch("player", "legacy-game", "ai")).toBe(false);
    expect(beta.resumeMatch("player", "legacy-game", "ai")).toBe(true);
    expect(beta.join("waiting").state).toBe("waiting");
    beta.configure({ maintenance: "closed" });
    expect(beta.resumeMatch("player", "legacy-game", "ai")).toBe(false);
    expect(beta.status("player").matchId).toBe("legacy-game");
    expect(() =>
      beta.configure({
        menuWarningMs: DEFAULT_BETA_ADMISSION_SETTINGS.menuIdleMs,
      }),
    ).toThrow(RangeError);
    expect(beta.settings().menuWarningMs).toBe(13 * minute);
  });
});
