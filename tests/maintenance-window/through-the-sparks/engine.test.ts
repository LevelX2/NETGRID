import { choose } from "../repair-reactive-group/fixture";
import { expect, it } from "vitest";
import { RandomPurposeCode } from "../../../packages/shared/src/index";
import {
  validateGameState,
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  fixture,
  play,
  eventId,
  toAccess,
  finish,
  apply,
  offer,
  assertReplay,
  definitionId,
  addRunnerCard,
} from "./fixture";

it.each([
  ["draw", "rd"],
  ["decline", "hq"],
])("resolves %s before starting the paid run on %s", (choice, server) => {
  const start = fixture();
  start.runner.credits = 10;
  addRunnerCard(start, 732, "pharmacy");
  const before = apply(
    start,
    offer(
      start,
      "runner",
      (a) => a.type === "install_card" && a.source === "pharmacy",
    ),
  );
  const pending = play(before, server);
  expect(pending.pendingChoice?.sourceCardDefinitionId).toBe(732);
  expect(pending.run).toBeUndefined();
  expect(validateGameState(pending)).toMatchObject({ ok: true });
  expect(pending.randomCounter).toBe(before.randomCounter + 1);
  const resumed = choose(pending, choice);
  expect(resumed.run?.position.serverId).toBe(server);
  expect(resumed.runner.clicks).toBe(before.runner.clicks - 1);
  expect(resumed.runner.grip.length).toBe(
    before.runner.grip.length - 2 + Number(choice === "draw"),
  );
  expect(
    resumed
      .randomDrawRecords!.slice(before.randomDrawRecords?.length ?? 0)
      .filter((draw) => draw.purpose[0] === RandomPurposeCode.DamageSelection),
  ).toHaveLength(1);
  expect(resumed.executionStack).toBeUndefined();
  assertReplay(before, resumed);
});

it.each([0, 1, 4])(
  "pays random unpreventable damage before the run with %s other grip cards",
  (count) => {
    const before = fixture(count);
    addInstalledRunnerProgramForTest(before, 273, "spark_shield");
    before.runner.memoryUsed = 1;
    const state = play(before);
    expect(state.runner.credits).toBe(0);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.runner.heap).toContain(eventId);
    expect(
      state.runner.heap.filter((id) => id.startsWith("spark_hand_")),
    ).toHaveLength(Math.min(1, count));
    expect(state.runner.grip).toHaveLength(Math.max(0, count - 1));
    const draws = state.randomDrawRecords.slice(
      before.randomDrawRecords.length,
    );
    expect(
      draws.filter(
        (draw) => draw.purpose[0] === RandomPurposeCode.DamageSelection,
      ),
    ).toHaveLength(count ? 1 : 0);
    if (count) {
      expect(draws[0]!.purpose[0]).toBe(RandomPurposeCode.DamageSelection);
      expect(state.runnerTurnFlags?.lastDamageRunnerActionOrdinal).toBe(
        state.runnerTurnFlags?.runnerActionOrdinal,
      );
    }
    expect(state.randomCounter).toBe(before.randomCounter + draws.length);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageType: "net",
      damageAmount: 1,
      unpreventableDamage: true,
      cardsTrashed: count ? 1 : 0,
      flatline: count === 0,
    });
    if (count) {
      expect(state.winner).toBeFalsy();
      expect(state.run?.attackedServerId).toBe("hq");
    } else {
      expect(state.winner).toBe("corp");
      expect(state.phase).toBe("game_over");
      expect(state.run).toBeUndefined();
    }
    expect(hashState(play(structuredClone(before)))).toBe(hashState(state));
    assertReplay(before, state);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      for (const id of [
        ...state.runner.grip,
        ...state.corp.hq,
        ...state.corp.rd,
      ])
        expect(JSON.stringify(event)).not.toContain(id);
    }
  },
);

it.each(["hq", "rd"] as const)(
  "grants two extra stored %s accesses, retains one root access and does not affect a later run",
  (server) => {
    const before = fixture();
    const root = addRezzedCorpRootForTest(
      before,
      definitionId("Red Herrings"),
      server,
      "spark_root",
    );
    before.cardInstances[root]!.rezzed = false;
    before.cardInstances[root]!.faceup = false;
    expect(
      getLegalActions(before, "runner")
        .filter((a) => a.source === eventId)
        .map((a) => a.payload?.serverId)
        .sort(),
    ).toEqual(["hq", "rd"]);
    let state = toAccess(play(before, server));
    expect(
      state.run?.breach?.queue.filter((e) => e.zone === server),
    ).toHaveLength(3);
    expect(
      state.run?.breach?.queue.filter((e) => e.cardInstanceId === root),
    ).toHaveLength(1);
    expect(state.run?.successfulRunEffectTargetServerId).toBe(server);
    state = finish(state);
    state = toAccess(
      apply(
        state,
        offer(
          state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === server,
        ),
      ),
    );
    expect(
      state.run?.breach?.queue.filter((e) => e.zone === server),
    ).toHaveLength(1);
    expect(state.run?.accessCount).toBe(1);
    expect(state.runner.grip).toHaveLength(before.runner.grip.length - 2);
    assertReplay(before, state);
  },
);

it.each([0, 1, 2, 5])(
  "caps stored accesses at stock %s and combines with the normal interface modifier",
  (size) => {
    let state = fixture();
    state.runner.credits = 10;
    addRunnerCard(state, definitionId("R&D Interface"), "spark_interface");
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === "spark_interface",
      ),
    );
    for (const id of state.corp.rd.splice(size)) {
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      state.cardInstances[id]!.faceup = false;
    }
    const before = structuredClone(state);
    state = toAccess(play(before, "rd"));
    if (size === 0) {
      expect(state.run).toBeUndefined();
      expect(state.winner).toBeFalsy();
      expect(state.runnerTurnFlags?.successfulRdRunThisTurn).toBe(true);
    } else {
      expect(
        state.run?.breach?.queue.filter((e) => e.zone === "rd"),
      ).toHaveLength(Math.min(4, size));
    }
    assertReplay(before, state);
  },
);

it.each(["stop", "jack_out", "redirect"] as const)(
  "keeps the damage paid after %s without granting a foreign-fort bonus",
  (mode) => {
    const before = fixture();
    const ice = addRezzedCorpIceForTest(
      before,
      mode === "redirect" ? 18 : definitionId("Wall of Static"),
      "hq",
      "spark_guard",
    );
    if (mode === "redirect")
      addRezzedCorpRootForTest(before, 7, "r1", "spark_remote");
    if (mode === "jack_out") {
      before.cardInstances[ice]!.rezzed = false;
      before.cardInstances[ice]!.faceup = false;
    }
    let state = play(before);
    if (mode === "jack_out") {
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "decline_rez"),
      );
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "jack_out"),
      );
    } else {
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "continue_run"),
      );
      state = toAccess(state);
    }
    expect(state.runner.grip).toHaveLength(before.runner.grip.length - 2);
    expect(state.runner.heap).toContain(eventId);
    if (mode === "redirect") {
      expect(state.run?.attackedServerId).toBe("r1");
      expect(state.run?.accessCount).toBe(1);
    } else expect(state.run).toBeUndefined();
    assertReplay(before, state);
  },
);

it("rejects stale and wrong-side plays before payment or randomness", () => {
  const state = fixture();
  const action = offer(
    state,
    "runner",
    (a) => a.type === "play_event" && a.source === eventId,
  );
  const before = hashState(state);
  for (const [side, version] of [
    ["corp", state.stateVersion],
    ["runner", state.stateVersion - 1],
  ] as const) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: version,
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(before);
  }
});
