import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  cyberpunkBreachFixture,
  hitOnHqId,
} from "../../../../tests/cards/cyberpunk-breach/fixture";

const drawNext = <
  T extends ReturnType<typeof cyberpunkBreachFixture>["before"],
>(
  s: T,
) => apply(s, "runner", (a) => a.type === "access_card");
function enterBreach(
  state: ReturnType<typeof cyberpunkBreachFixture>["before"],
) {
  for (let i = 0; i < 12 && !state.run?.breach; ++i) {
    const offers = getLegalActions(state, state.activeSide);
    const head = offers.find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!head)
      throw Error(
        `No neutral approach at ${state.timingPoint}: ${offers.map((a) => a.type).join(",")}`,
      );
    state = apply(state, state.activeSide, (a) => a.actionId === head.actionId);
  }
  expect(state.run?.breach).toBeDefined();
  return state;
}
const freeTrash = (s: ReturnType<typeof cyberpunkBreachFixture>["before"]) =>
  getLegalActions(s, "runner").find(
    (a) =>
      a.type === "trash_accessed_card" &&
      a.payload?.cyberpunkBreachTrashSource === hitOnHqId,
  );

it.each([
  { cops: 0, solos: 0 },
  { cops: 2, solos: 1 },
  { cops: 1, solos: 2 },
])(
  "binds HQ extra-access and Solo grants independently (%o)",
  ({ cops, solos }) => {
    const f = cyberpunkBreachFixture({
      cops,
      solos,
      seed: `hit-${cops}-${solos}`,
    });
    f.before.runner.credits = 0;
    const p = apply(
      f.before,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    const breach = enterBreach(p);
    const q = breach.run?.breach?.queue ?? [];
    expect(q).toHaveLength(1 + cops);
    expect(new Set(q.map((a) => a.cardInstanceId)).size).toBe(q.length);
    expect(
      q.every((a) => a.zone === "hq" && f.targetIds.includes(a.cardInstanceId)),
    ).toBe(true);
    expect(breach.run!.cyberpunkBreach).toMatchObject({
      sourceDefinitionId: hitOnHqId,
      accessBonus: cops,
      freeTrashesRemaining: solos,
    });
    expect(breach.runner.credits).toBe(0);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(breach, side).publicEvents;
      const grant = events.find(
        (ev) => ev.publicPayload.cyberpunkBreachSource === hitOnHqId,
      );
      expect(grant?.publicPayload).toMatchObject({
        cyberpunkBreachAccessBonus: cops,
        cyberpunkBreachFreeTrashes: solos,
      });
      for (const id of f.targetIds)
        expect(JSON.stringify(grant)).not.toContain(id);
    }
    let n = breach;
    let trashed = 0;
    for (let index = 0; index < q.length; index++) {
      n = drawNext(n);
      const open = freeTrash(n);
      if (trashed < solos) {
        expect(open).toBeDefined();
        expect(open!.costs).toEqual([]);
        const stale = applyAction(n, {
          matchId: n.matchId,
          side: "runner",
          actionId: open!.actionId,
          clientKnownStateVersion: n.stateVersion - 1,
          idempotencyKey: `hq-stale-${index}`,
        });
        expect(stale.ok).toBe(false);
        const accessed = n.run!.accessedCardId!;
        expect(n.corp.hq).toContain(accessed);
        const beforeTrash = n;
        n = apply(n, "runner", (a) => a.actionId === open!.actionId);
        expect(n.corp.archives).toContain(accessed);
        expect(n.corp.hq).toEqual(beforeTrash.corp.hq.filter((id) => id !== accessed));
        expect(n.cardInstances[accessed]!.zone).toEqual({ side: "corp", zone: "archives" });
        trashed++;
        const change = getPlayerView(n, "corp").publicEvents.at(
          -1,
        )?.publicPayload;
        expect(change).toMatchObject({
          cyberpunkBreachTrashSource: hitOnHqId,
          cyberpunkBreachFreeTrashes: solos - trashed,
        });
      } else {
        expect(open).toBeUndefined();
        if (n.run?.accessedCardId)
          n = apply(n, "runner", (a) => a.type === "decline_trash");
      }
    }
    expect(n.run).toBeUndefined();
    expect(n.runner.credits).toBe(0);
    expect(trashed).toBe(Math.min(solos, q.length));
    expect(
      replayEvents(f.before, n.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(n));
  },
);

it("ordinary HQ run from the same position does not gain the Prep bonuses", () => {
  const f = cyberpunkBreachFixture({ seed: "hit-ordinary-alternative" });
  const n = enterBreach(
    apply(
      f.before,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.source === "basic_action" &&
        a.payload?.serverId === "hq",
    ),
  );
  expect(n.run?.breach?.queue).toHaveLength(1);
  expect(freeTrash(drawNext(n))).toBeUndefined();
});

it("lets the Runner spend credits on a root upgrade or decline it, preserving the Solo for a later HQ operation", () => {
  const f = cyberpunkBreachFixture({
    cops: 1,
    solos: 1,
    seed: "hq-root-competing-trash",
  });
  const upgrade = "hit-hq-root-upgrade";
  f.before.cardInstances[upgrade] = {
    instanceId: upgrade,
    definitionId: 578,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverRoot", serverId: "hq" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  f.before.corp.servers.find((s) => s.id === "hq")!.root.push(upgrade);
  const start = enterBreach(
    apply(
      f.before,
      "runner",
      (a) => a.source === f.source && a.type === "play_event",
    ),
  );
  const root = drawNext(start);
  expect(root.run!.accessedCardId).toBe(upgrade);
  const allTrash = getLegalActions(root, "runner").filter(
    (a) => a.type === "trash_accessed_card",
  );
  const grant = freeTrash(root)!;
  const standard = allTrash.find((a) => a.actionId !== grant.actionId)!;
  expect(standard.costs[0]?.credits).toBeGreaterThan(0);
  const paid = apply(root, "runner", (a) => a.actionId === standard.actionId);
  expect(paid.corp.archives).toContain(upgrade);
  expect(paid.runner.credits).toBe(
    root.runner.credits - standard.costs[0]!.credits!,
  );
  expect(paid.run!.cyberpunkBreach?.freeTrashesRemaining).toBe(1);
  const declined = apply(root, "runner", (a) => a.type === "decline_trash");
  expect(declined.corp.archives).not.toContain(upgrade);
  const next = drawNext(declined);
  const hqCard = next.run!.accessedCardId!;
  expect(f.before.corp.hq).toContain(hqCard);
  const spent = apply(
    next,
    "runner",
    (a) => a.actionId === freeTrash(next)!.actionId,
  );
  expect(spent.corp.archives).toContain(hqCard);
  expect(spent.runner.credits).toBe(root.runner.credits);
  expect(spent.run?.cyberpunkBreach?.freeTrashesRemaining).toBe(0);
  for (const state of [paid, spent]) {
    expect(
      replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  }
});
