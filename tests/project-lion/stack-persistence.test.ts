import { fakedHit } from "../chrysalid-matrix/plausible-deniability/faked-hit";
import {
  impending,
  frameUp,
} from "../chrysalid-matrix/plausible-deniability/fixture";
import { DatabaseSync } from "node:sqlite";
import { loanSetup, programSale, mixedDeparture } from "./loan-fixture";
import { compareMove } from "./players";
import { departure } from "./departure-fixture";
import { paidReturnFixture } from "./paid-return-fixture";
import { markerFixture, start, answer, concealedPair } from "./marker-fixture";
import {
  setCardCounterForTest,
  toCorpTurnFromRunnerMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { useAvoidanceDrawFixture } from "../maintenance-window/repair-reactive-group/avoidance-draw-fixture";
import { expect, it, onTestFinished, vi } from "vitest";
import {
  InMemoryMatchStorage,
  MultiplayerService,
} from "../../apps/server/src/multiplayer";
import { SqliteMatchStorage } from "../../apps/server/src/storage-sqlite";
import {
  projectEngineEventToServerRecord,
  projectReplayEventsForPerspective,
} from "../../apps/server/src/event-projection";
import { INITIAL_STATE_SNAPSHOT_ID } from "../../apps/server/src/state-snapshot-id";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import type { GameState, Side } from "../../packages/shared/src/index";
import { paidStressTestFixture } from "../../packages/engine/src/test-fixtures/paid-stress-test";
import { firstDamageRewardFixture } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import {
  installRunnerHardwareForTest,
  putCorpCardOnTopOfRd,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { schlaghundHit } from "../../packages/engine/src/test-fixtures/schlaghund-damage";
import { nativeInput } from "../maintenance-window/final-support/fixture";
import { scriptedPlayer, type Move } from "./scripted-player";

const sides = ["runner", "corp"] as const;

function publicOnly(value: unknown) {
  const internal =
    /pendingRunnerOnPlay|firstDamageTurnReturn|publicityProgress|runnerBadPublicityAttempts|pendingRunnerDeparturePayments|runEndCreditProgress|pendingRunnerSale|departureProgress|pendingRunnerOwnDepartureDamage|tagReturn|receiptPublished|startDamage|windowAmount|counter_\d+_start_damage|"damageId":|"sourceOrder":|"endSource":|executionStack|stackDepth|stackOrder|"returnTo":|"kind":"(?:on_play_damage|access_damage|trash_damage_source|first_damage_draw)"|continue_effects|finish_damage|damageEffectIndex|damageStepIndex|creditGainOrdinal|drawSequenceId/;
  expect(JSON.stringify(value).match(internal)?.[0]).toBeUndefined();
}

async function sqliteGame(fixture: GameState) {
  const dir = await mkdtemp(join(tmpdir(), "netgrid-lion-"));
  const file = {
    dbPath: join(dir, "match.sqlite"),
    backupDir: join(dir, "backups"),
  };
  const options = { tokenSalt: "lion-test", allowTestCards: true };
  const lobby = new InMemoryMatchStorage();
  const setup = new MultiplayerService(lobby, options);
  const created = await setup.createMatch({ hostSide: "corp" });
  const { matchId } = created;
  const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
  const joined = await setup.joinMatch(matchId, {
    token,
    displayName: "Runner",
  });
  if ("error" in joined) throw Error(joined.error.message);
  const seats = {
    corp: {
      sessionToken: created.hostSessionToken,
      reconnectToken: created.hostReconnectToken,
    },
    runner: {
      sessionToken: joined.sessionToken,
      reconnectToken: joined.reconnectToken,
    },
  };

  // Treat the prepared board as the initial game. No setup moves in this journal.
  const record = (await lobby.load(matchId))!;
  setup.closeStorage();
  const initial = structuredClone(fixture);
  initial.matchId = matchId;
  initial.stateVersion = 0;
  initial.eventLog = [
    { ...initial.eventLog[0]!, stateHashAfter: hashState(initial) },
  ];
  expect(validateGameState(initial).errors).toEqual([]);
  record.gameState = initial;
  if (initial.reinforcedWindowHold)
    record.windowHoldModes = {
      ...(initial.reinforcedWindowHold.runner
        ? { runner: "reinforced" as const }
        : {}),
      ...(initial.reinforcedWindowHold.corp
        ? { corp: "reinforced" as const }
        : {}),
    };
  record.match.baseline = initial.baseline;
  record.eventLog = initial.eventLog.map((event) =>
    projectEngineEventToServerRecord(matchId, event, false, 0),
  );
  record.stateSnapshots = [
    {
      matchId,
      snapshotId: INITIAL_STATE_SNAPSHOT_ID,
      stateVersion: 0,
      matchVersion: record.match.matchVersion,
      stateHash: hashState(initial),
      gameState: structuredClone(initial),
      createdAt: record.match.createdAt,
      hiddenInfoBarrier: false,
    },
  ];
  // SQLite keeps the initial snapshot immutable. Insert the fixture only once.
  let storage = new SqliteMatchStorage(file);
  let service = new MultiplayerService(storage, options);
  onTestFinished(() => service.closeStorage());
  await storage.save(record);

  const pharmacyIds = Object.values(initial.cardInstances)
    .filter((card) => card.owner === "runner" && card.definitionId === 732)
    .map((card) => card.instanceId);
  function sideSafe(value: unknown, side: Side) {
    publicOnly(value);
    if (side === "corp")
      for (const id of pharmacyIds)
        expect(JSON.stringify(value)).not.toContain(id);
  }

  async function view(side: Side) {
    const payload = await service.bootstrap(
      matchId,
      side,
      seats[side].sessionToken,
    );
    if ("error" in payload) throw Error(payload.error.message);
    sideSafe(payload, side);
    return payload;
  }

  let attempt = 0;
  async function play(side: Side, move: Move, optionId?: string | string[]) {
    const before = await view(side);
    const input = scriptedPlayer(matchId, before.playerView, move);
    if (optionId) {
      const choice = before.playerView.pendingChoice!;
      const ids = Array.isArray(optionId) ? optionId : [optionId];
      for (const id of ids)
        expect(
          choice.options.some((o) => o.id === id && o.selectable !== false),
        ).toBe(true);
      input.selectedChoices = {
        choiceId: choice.choiceId,
        selectedOptionIds: ids,
      };
    }
    const result = await service.submitAction({
      ...input,
      sessionToken: seats[side].sessionToken,
      clientKnownMatchVersion: before.matchVersion,
      idempotencyKey: "lion-" + ++attempt,
    });
    if (!result.ok) throw Error(result.error.message);
    sideSafe(result.actorPayload, side);
    sideSafe(result.opponentPayload, side === "runner" ? "corp" : "runner");
    sideSafe(result.publicEvent, "corp");
    return result.publicEvent!.eventId;
  }

  async function reopen(
    ...frames: NonNullable<GameState["executionStack"]>[number]["kind"][]
  ) {
    const before = (await storage.load(matchId))!.gameState!;
    const views = [await view("runner"), await view("corp")];
    service.closeStorage();
    storage = new SqliteMatchStorage(file);
    service = new MultiplayerService(storage, options);
    const loaded = (await storage.load(matchId))!;
    const state = loaded.gameState!;
    expect(validateGameState(state).errors).toEqual([]);
    expect(state.executionStack?.map((f) => f.kind)).toEqual(
      frames.length ? frames : undefined,
    );
    expect(hashState(state)).toBe(hashState(before));
    expect(state.executionStack).toEqual(before.executionStack);
    expect(state.eventLog).toEqual(before.eventLog);
    expect(state.eventLog).toHaveLength(state.stateVersion + 1);
    expect(state.randomDrawRecords).toEqual(before.randomDrawRecords);
    expect(await service.replayMatch(matchId)).toEqual({
      ok: true,
      finalStateHash: hashState(state),
      errors: [],
    });
    const replay = replayEvents(initial, state.eventLog);
    expect(replay.ok).toBe(true);
    expect(replay.state.executionStack).toEqual(state.executionStack);
    expect(replay.state.randomCounter).toBe(state.randomCounter);
    expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
    // A projection probe only. All three questions already carry their
    // public facts. Never resume or submit an action against this copy.
    const projection = structuredClone(state);
    delete projection.executionStack;
    for (const [index, side] of sides.entries()) {
      const reconnect = await service.reconnectMatch(matchId, {
        side,
        ...seats[side],
      });
      if ("error" in reconnect) throw Error(reconnect.error.message);
      expect(reconnect.playerView).toEqual(views[index]!.playerView);
      sideSafe(reconnect, side);
      sideSafe(projectReplayEventsForPerspective(loaded.eventLog, side), side);
      const input = nativeInput(state, side);
      sideSafe(input, side);
      if (state.executionStack) {
        const view = getPlayerView(state, side);
        const comparison = getPlayerView(projection, side);
        expect(view).toEqual(comparison);
        expect(buildMatchPlayerOffer(view)).toEqual(
          buildMatchPlayerOffer(comparison),
        );
        expect(input).toEqual(nativeInput(projection, side));
      }
    }
    return state;
  }

  async function undo(side: Side, targetEventId: number, blocked: boolean) {
    const result = await service.requestUndo({
      matchId,
      side,
      sessionToken: seats[side].sessionToken,
      targetEventId,
      clientKnownMatchVersion: (await view(side)).matchVersion,
    });
    publicOnly(result);
    if (blocked) {
      expect(result).toMatchObject({
        ok: false,
        error: { code: "undo_blocked" },
      });
      return;
    }
    if (!result.ok) throw Error(result.error.code);
    const opponent = side === "corp" ? "runner" : "corp";
    for (const seat of sides)
      expect((await view(seat)).pendingUndo).toEqual({
        undoRequestId: result.undoRequest!.undoRequestId,
        requestedBy: side,
        targetEventId,
        needsResponse: seat === opponent,
      });
    const accepted = await service.acceptUndo({
      matchId,
      side: opponent,
      sessionToken: seats[opponent].sessionToken,
      undoRequestId: result.undoRequest!.undoRequestId,
    });
    expect(accepted.ok).toBe(true);
    publicOnly(accepted);
  }
  async function stale(side: Side, oldVersion: number, optionId: string) {
    const current = await view(side);
    expect(current.matchVersion).toBeGreaterThan(oldVersion);
    const input = scriptedPlayer(matchId, current.playerView, {
      type: "resolve_choice",
    });
    const result = await service.submitAction({
      ...input,
      selectedChoices: {
        choiceId: current.playerView.pendingChoice!.choiceId,
        selectedOptionIds: [optionId],
      },
      sessionToken: seats[side].sessionToken,
      clientKnownMatchVersion: oldVersion,
      idempotencyKey: "stale-" + ++attempt,
    });
    expect(result).toMatchObject({ ok: false, error: { code: "stale_state" } });
    publicOnly(result);
  }
  async function checkStoredCopy(
    table: "game_states" | "state_snapshots",
    expected: GameState,
    mutate: ((s: GameState) => void) | "shiftVersion",
  ) {
    // Change one isolated row, keeping both journal and hash columns intact.
    service.closeStorage();
    const db = new DatabaseSync(file.dbPath);
    const key = [matchId, expected.stateVersion] as const;
    const rows = db
      .prepare(
        `SELECT game_state_json AS json FROM ${table} WHERE match_id=? AND state_version=?`,
      )
      .all(...key);
    expect(rows).toHaveLength(1);
    const original = String(rows[0]!.json);
    const copy = JSON.parse(original);
    const shift = mutate === "shiftVersion";
    if (!shift) mutate(copy);
    const update = db.prepare(
      `UPDATE ${table} SET ${shift ? "state_version" : "game_state_json"}=? WHERE match_id=? AND state_version=?`,
    );
    const shifted = expected.stateVersion + 1000;
    update.run(shift ? shifted : JSON.stringify(copy), ...key);
    const reader = new SqliteMatchStorage(file);
    const connection = new MultiplayerService(reader, options);
    try {
      const bad = "stored_match_invalid";
      const side = expected.pendingChoice!.side;
      const probes = [
        reader.load(matchId),
        connection.reconnectMatch(matchId, { side, ...seats[side] }),
        reader.loadForAction(matchId, { side }),
      ];
      const outcomes = await Promise.allSettled(probes);
      const rejected = outcomes.map((r) =>
        r.status === "rejected"
          ? r.reason.code
          : r.value && !("error" in r.value)
            ? "accepted"
            : "missing",
      );
      expect(rejected, table).toEqual(
        table === "game_states"
          ? Array(3).fill(bad)
          : [bad, "accepted", "accepted"],
      );
    } finally {
      connection.closeStorage();
      if (shift) update.run(expected.stateVersion, matchId, shifted);
      else update.run(original, ...key);
      db.close();
      storage = new SqliteMatchStorage(file);
      service = new MultiplayerService(storage, options);
    }
    const intact = (await storage.load(matchId))!;
    const restored =
      table === "game_states"
        ? intact.gameState!
        : intact.stateSnapshots.find(
            (s) => s.stateVersion === expected.stateVersion,
          )!.gameState;
    expect(hashState(restored)).toBe(hashState(expected));
    expect(restored.eventLog.at(-1)?.stateHashAfter).toBe(hashState(expected));
  }
  return {
    play,
    reopen,
    undo,
    view,
    stale,
    checkStoredCopy,
    initial: structuredClone(initial),
  };
}

it("restores both frames on Undo, keeps hidden damage private and pays once on either branch", async () => {
  const { initial, event, firm } = paidStressTestFixture(1, true);
  const game = await sqliteGame(initial);
  const damage = await game.play("runner", {
    type: "play_event",
    source: event,
  });
  const first = await game.reopen("on_play_damage");
  await game.undo("runner", damage, true);
  expect(hashState(await game.reopen("on_play_damage"))).toBe(hashState(first));
  await game.play("runner", { type: "resolve_choice", option: "draw" });
  const pending = await game.reopen("on_play_damage", "first_damage_draw");
  expect(pending.runner.credits).toBe(0);
  expect(pending.randomCounter - initial.randomCounter).toBe(3);
  const paid = await game.play(
    "corp",
    { type: "resolve_choice" },
    "redirect_0",
  );
  const pool = await game.reopen();
  expect(pool.runner.credits).toBe(5);
  expect(pool.corp.credits).toBe(initial.corp.credits + 1);
  await game.undo("corp", paid, false);
  const restored = await game.reopen("on_play_damage", "first_damage_draw");
  expect(hashState(restored)).toBe(hashState(pending));
  expect(restored.randomDrawRecords).toEqual(pending.randomDrawRecords);
  expect(restored.executionStack).toEqual(pending.executionStack);
  await game.play("corp", { type: "resolve_choice" }, "redirect_1");
  const hosted = await game.reopen();
  expect(hosted.runner.credits).toBe(5);
  expect(hosted.corp.credits).toBe(initial.corp.credits);
  expect(hosted.cardInstances[firm]!.counters?.recurring_credit).toBe(2);
  expect(hosted.randomDrawRecords).toEqual(pending.randomDrawRecords);
  expect(hosted.runner.grip).toEqual(pool.runner.grip);
});

it("resumes a paid TRAP with the second R&D access still queued", async () => {
  const { state } = firstDamageRewardFixture(1, { rdInterface: true });
  installRunnerHardwareForTest(state, 351);
  const next = putCorpCardOnTopOfRd(state, 470);
  const first = putCorpCardOnTopOfRd(state, 557);
  const game = await sqliteGame(state);
  await game.play("runner", { type: "start_run", server: "rd" });
  await game.play("runner", { type: "access_card" });
  await game.play("corp", { type: "resolve_choice", option: "pay" });
  const pending = await game.reopen("access_damage");
  expect(pending.runner.tags).toBe(0);
  await game.play("runner", { type: "resolve_choice", option: "draw" });
  const complete = await game.reopen();
  expect(complete.runner.tags).toBe(1);
  expect(complete.corp.credits).toBe(state.corp.credits - 4);
  expect(complete.run?.accessedCardId).toBe(first);
  await game.play("runner", { type: "decline_trash" });
  const second = await game.reopen();
  expect(second.run?.breach?.currentIndex).toBe(1);
  expect(second.run?.breach?.queue[1]?.cardInstanceId).toBe(next);
});

it("applies the source trash after resuming replaced damage", async () => {
  const { initial, id } = schlaghundHit();
  const game = await sqliteGame(initial);
  const hit = (await game.view("corp")).playerView.legalActions.find(
    (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
  )!;
  await game.play("corp", { type: hit.type, source: id });
  const rolled = await game.reopen("trash_damage_source");
  expect(rolled.randomCounter - initial.randomCounter).toBe(1);
  const question = (await game.view("runner")).playerView.pendingChoice!;
  const option = question.options.find((o) => o.id !== "pass")!;
  await game.play("runner", { type: "resolve_choice" }, option.id);
  const after = await game.reopen();
  expect(after.winner).toBeNull();
  expect(after.corp.archives.filter((c) => c === id)).toHaveLength(1);
  expect(after.randomDrawRecords).toEqual(rolled.randomDrawRecords);
});

async function markerGame(fixture: GameState) {
  const service = await sqliteGame(fixture);
  let native = service.initial;
  async function checkpoint() {
    const actual = await service.reopen(
      ...(native.executionStack ?? []).map((f) => f.kind),
    );
    expect(actual.stateVersion).toBe(native.stateVersion);
    expect(actual.randomDrawRecords).toEqual(native.randomDrawRecords);
    expect(actual.executionStack).toEqual(native.executionStack);
    expect(actual.pendingFirstDamageRewards).toEqual(
      native.pendingFirstDamageRewards,
    );
    expect(hashState(actual)).toBe(hashState(native));
    for (const side of sides) {
      const a = buildMatchPlayerOffer(getPlayerView(actual, side)),
        b = buildMatchPlayerOffer(getPlayerView(native, side));
      expect(a).toEqual(b);
      publicOnly(a);
      if (actual.pendingChoice && side !== actual.pendingChoice.side)
        expect(a.pendingChoice).toBeUndefined();
    }
    return actual;
  }
  async function step(option?: string) {
    const side = native.pendingChoice?.side ?? native.activeSide;
    const choice = native.pendingChoice;
    const id =
      option === "use"
        ? choice!.options.find((o) => o.id !== "pass")!.id
        : option;
    const event = id
      ? await service.play(side, { type: "resolve_choice" }, id)
      : await service.play(side, { type: "start_run", server: "rd" });
    native = id ? answer(native, id) : start(native);
    return { event, state: await checkpoint() };
  }
  return {
    ...service,
    step,
    checkpoint,
    resetNative(s: GameState) {
      native = s;
    },
  };
}

it.each([373, 724, 1226])(
  "reopens every marker, tax and tag stop around %i",
  async (id) => {
    const game = await markerGame(
      markerFixture({
        hardware: 340,
        hand: id === 724 ? 4 : 2,
        copies: 2,
        tax: true,
        install: id === 724 ? [] : [id],
        agendas: id === 724 ? [724] : [],
      }),
    );
    await game.step();
    const damage = await game.step("pass");
    await game.undo("runner", damage.event, true);
    await game.checkpoint();
    const draw = await game.step("draw");
    await game.undo("runner", draw.event, true);
    await game.checkpoint();
    await game.step("take_tag");
    const second = await game.step(id === 724 ? "pass" : "use");
    expect(second.state.pendingChoice?.source).toBe(
      "damage.first_suffered_draw",
    );
    await game.step("draw");
    const paid = await game.step("pay_credit");
    if (id === 1226) {
      expect(paid.state.run).toBeUndefined();
      return;
    }
    const end = await game.step("pass");
    expect(end.state.runner.grip).toHaveLength(0);
    expect(end.state.run?.approachedIceId).toBeTruthy();
  },
  30000,
);

it("reopens the private Crash choice, remaining copy and final lethal packet", async () => {
  const game = await markerGame(
    markerFixture({ copies: 2, install: [369], hand: 2, hardware: 340 }),
  );
  await game.step();
  await game.step("pass");
  const discard = await game.step("draw");
  expect(
    discard.state.pendingChoice?.options.some((o) => o.id.startsWith("trash_")),
  ).toBe(true);
  await game.undo("runner", discard.event, true);
  const corp = JSON.stringify([
    await game.view("corp"),
    nativeInput(discard.state, "corp"),
    projectReplayEventsForPerspective(
      discard.state.eventLog.map((event) =>
        projectEngineEventToServerRecord(
          discard.state.matchId,
          event,
          false,
          0,
        ),
      ),
      "corp",
    ),
  ]);
  for (const id of discard.state.runner.grip) {
    expect(corp).not.toContain(id);
    expect(corp).not.toContain("trash_" + id);
    expect(corp).not.toContain("top_" + id);
  }
  expect(corp).not.toContain("p3_61.crash_draw:");
  const trashed = await game.step("use");
  await game.undo("runner", trashed.event, true);
  await game.step("decline");
  const end = await game.step("pass");
  expect(end.state.winner).toBe("corp");
  expect(end.state.executionStack).toBeUndefined();
}, 30000);

it("restores the marker and draw after public allocation, rejects the stale match and redirects without another die", async () => {
  const { initial, firm } = paidStressTestFixture(2, true);
  setGripCount(initial, 5);
  setCardCounterForTest(initial, initial.runner.identity, "cerberus", 2);

  const game = await markerGame(initial);
  await game.step();
  const draw = await game.step("draw");
  expect(draw.state.pendingChoice?.side).toBe("corp");
  const oldVersion = (await game.view("corp")).matchVersion;
  const allocated = await game.step("redirect_0");
  expect(allocated.state.pendingChoice?.source).toBe(
    "damage.first_suffered_draw",
  );
  expect(allocated.state.corp.credits).toBe(initial.corp.credits + 1);
  await game.undo("corp", allocated.event, false);
  game.resetNative(draw.state);
  await game.checkpoint();
  await game.stale("corp", oldVersion, "redirect_1");
  await game.checkpoint();
  const redirected = await game.step("redirect_1");
  expect(redirected.state.cardInstances[firm]!.counters?.recurring_credit).toBe(
    2,
  );
  expect(redirected.state.corp.credits).toBe(initial.corp.credits);
  expect(redirected.state.randomDrawRecords).toEqual(
    draw.state.randomDrawRecords,
  );
  const end = await game.step("decline");
  expect(end.state.runner.grip).toHaveLength(2);
  expect(end.state.randomCounter - initial.randomCounter).toBe(5);
}, 30000);

it.each([false, true])(
  "reconnects indistinguishable Corp views for concealed 373/397 (hold %s)",
  async (hold) => {
    const [a, b] = concealedPair(hold);
    const left = await markerGame(a),
      right = await markerGame(b);
    async function same() {
      const l = (await left.view("corp")).playerView,
        r = (await right.view("corp")).playerView;
      expect(l).toEqual(r);
      expect(l.pendingChoice).toBeUndefined();
    }
    await same();
    await left.step();
    await right.step();
    await same();
    if (hold) {
      await left.step("pass");
      await right.step("pass");
      await same();
    }
    expect((await left.view("runner")).playerView.pendingChoice?.source).toBe(
      "damage.first_suffered_draw",
    );
    const l = await left.step("draw"),
      r = await right.step("draw");
    if (hold) {
      await same();
      expect(l.state.runner.grip).not.toEqual(r.state.runner.grip);
      await left.step("pass");
      await right.step("pass");
    }
  },
  30000,
);

it("reopens replacement, protection and the original exposure choice", async () => {
  const game = await markerGame(
    markerFixture({ install: [234, 679], hand: 1, count: 1, hardware: 340 }),
  );
  const open = await game.step();
  await game.step("pass");
  await game.step("use");
  const exposed = await game.step("draw");
  expect(exposed.state.pendingChoice?.source).toBe(
    "runner_run_start.expose_ice",
  );
  await game.step("use");
  const finished = await game.step("done");
  expect(finished.state.run?.runId).toBe(open.state.run?.runId);
  expect(finished.state.run?.approachedIceId).toBeTruthy();
}, 30000);

it("blocks Undo for each new card in a taxed Crash draw", async () => {
  const game = await markerGame(
    markerFixture({ copies: 1, install: [369], hand: 3, tax: true }),
  );
  await game.step();
  const first = await game.step("draw");
  expect(first.state.runner.grip).toHaveLength(2);
  await game.undo("runner", first.event, true);
  const second = await game.step("pay_credit");
  expect(second.state.runner.grip).toHaveLength(3);
  await game.undo("runner", second.event, true);
  const discard = await game.step("pay_credit");
  expect(discard.state.pendingChoice?.source).toContain("crash_draw");
  const end = await game.step("use");
  expect(end.state.runner.grip).toHaveLength(0);
  expect(end.state.run?.approachedIceId).toBeTruthy();
}, 30000);

it("prevents Undo across 724 hand loss without a prevention window", async () => {
  const game = await markerGame(
    markerFixture({ hand: 4, tax: true, agendas: [724], copies: 2 }),
  );
  await game.step();
  await game.step("draw");
  const hit = await game.step("take_tag");
  await game.undo("runner", hit.event, true);
  await game.checkpoint();
  await game.step("draw");
  const end = await game.step("pay_credit");
  expect(end.state.runner.grip).toHaveLength(0);
  expect(end.state.run?.approachedIceId).toBeTruthy();
}, 30000);

it("synthetic 373 only: restores two parked taxes and the innermost draw after each SQLite reopen", async () => {
  useAvoidanceDrawFixture();
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const game = await markerGame(
    markerFixture({ hand: 3, count: 1, install: [373, 373], tax: true }),
  );
  await game.step();
  const outer = (await game.step("draw")).state;
  const tag = (await game.step("take_tag")).state;
  const first = (await game.step("use")).state;
  const innerTag = (await game.step("take_tag")).state;
  const second = (await game.step("use")).state;
  const seq = (s: GameState) => s.runnerDrawSequence!.sequenceId;
  expect(new Set([seq(outer), seq(first), seq(second)]).size).toBe(3);
  for (const opening of [outer, first, second])
    expect(opening.runnerDrawSequence!.drawnCardIds).toHaveLength(1);
  expect(first.runner.grip).toHaveLength(outer.runner.grip.length + 1);
  expect(second.runner.grip).toHaveLength(outer.runner.grip.length + 2);
  function parked(s: GameState, parents: GameState[], child: GameState) {
    const frames = s.tagAvoidanceDrawFrames!;
    expect(frames).toHaveLength(parents.length);
    expect(s.runnerDrawSequence!.sequenceId).toBe(seq(child));
    for (const [i, parent] of parents.entries()) {
      const frame = frames[i]!;
      const draw = parent.runnerDrawSequence!;
      expect(frame.parentDrawSequence).toEqual(draw);
      expect(frame.event).toEqual(parent.imminentEvent);
      expect(frame.parentTagContinuation).toEqual(
        parent.pendingAddTagContinuation,
      );
      expect(frame.parentTagContinuation).toMatchObject({
        kind: "runner_draw_tax",
        sequenceId: draw.sequenceId,
        sourceCardId: draw.currentDrawTaxSourceIds[0],
        sourceIndex: 0,
      });
      expect(draw.currentDrawTaxSourceIndex).toBe(1);
      const next = parents[i + 1]?.runnerDrawSequence ?? s.runnerDrawSequence!;
      expect(frame.drawing).toEqual({
        drawSequenceId: next.sequenceId,
        drawnCount: next.drawnCardIds.length,
      });
    }
    expect(s.pendingFirstDamageRewards!.drawing).toMatchObject({
      drawSequenceId: seq(outer),
      drawnCount: 1,
    });
  }
  parked(first, [tag], first);
  parked(second, [tag, innerTag], second);
  const two = (await game.step("pay_credit")).state;
  parked(two, [tag, innerTag], second);
  expect(two.runnerDrawSequence!.drawnCardIds).toHaveLength(2);
  const one = (await game.step("pay_credit")).state;
  parked(one, [tag], first);
  expect(one.runnerDrawSequence!.drawnCardIds).toHaveLength(2);
  const end = (await game.step("pay_credit")).state;
  expect(first.runner.credits).toBe(outer.runner.credits);
  expect(second.runner.credits).toBe(outer.runner.credits);
  expect(two.runner.credits).toBe(outer.runner.credits - 1);
  expect(one.runner.credits).toBe(outer.runner.credits - 2);
  expect(end.runner.credits).toBe(outer.runner.credits - 3);
  expect(end.runner.grip).toHaveLength(outer.runner.grip.length + 4);
  expect(end.runner.tags).toBe(0);
  expect(end.runnerTagReceiptTurnSerial).not.toBe(end.turnSerial);
  expect(end.run?.approachedIceId).toBeTruthy();
  finishedTax(end);
}, 30000);

// LION-13 uses the shipped cards and dispatcher. No run or counter.
async function drawTaxGame(
  agendas: number[],
  hardware?: number,
  install: number[] = [],
  hand = 2,
) {
  const game = await sqliteGame(
    markerFixture({
      hand,
      count: 0,
      ice: false,
      tax: true,
      agendas,
      install,
      ...(hardware ? { hardware } : {}),
    }),
  );
  await game.play("runner", { type: "draw_card" });
  const tax = await game.reopen();
  expect(tax.run).toBeUndefined();
  expect(tax.runner.grip).toHaveLength(hand + 1);
  expect(tax.pendingChoice?.presentationKey).toBe("runner_draw_tax");
  async function step(id: string, drawing = false) {
    await game.play("runner", { type: "resolve_choice" }, id);
    return drawing ? game.reopen("first_damage_draw") : game.reopen();
  }
  return { tax, step };
}

function finishedTax(s: GameState) {
  expect(s.pendingChoice).toBeUndefined();
  expect(s.eventModificationWindow).toBeUndefined();
  expect(s.imminentEvent).toBeUndefined();
  expect(s.pendingAddTagContinuation).toBeUndefined();
  expect(s.runnerDrawSequence).toBeUndefined();
  expect(s.pendingTagDamageReactions).toBeUndefined();
  expect(s.pendingFirstDamageRewards).toBeUndefined();
  expect(s.tagAvoidanceDrawFrames).toBeUndefined();
}

it.each([1, 2])(
  "LION-13: paying or avoiding 525 preserves the first receipt with %i agendas",
  async (n) => {
    const agendas = Array<number>(n).fill(724);
    const pay = await drawTaxGame(agendas);
    const paid = await pay.step("pay_credit");
    expect(paid.runner.credits).toBe(pay.tax.runner.credits - 1);
    const avoid = await drawTaxGame(agendas, undefined, [373]);
    const tag = await avoid.step("take_tag");
    expect(tag.imminentEvent?.eventType).toBe("add_tag");
    const source = tag.runner.rig.resources.find(
      (id) => tag.cardInstances[id]!.definitionId === 373,
    )!;
    const candidate = tag.eventModificationWindow!.candidates.find(
      (c) => c.sourceRef.instanceId === source,
    )!;
    const avoided = await avoid.step(candidate.candidateId);
    expect(avoided.runner.heap).toContain(source);
    expect(avoided.runner.credits).toBe(avoid.tax.runner.credits);
    for (const end of [paid, avoided]) {
      expect(end.runner.grip).toHaveLength(3);
      expect(end.runner.tags).toBe(0);
      expect(end.runnerTagReceiptTurnSerial).not.toBe(end.turnSerial);
      expect(end.firstRunnerDamageThisTurn).toBeUndefined();
      finishedTax(end);
    }
  },
  30000,
);

it.each(["pay_credit", "take_tag"])(
  "LION-13: one 724 permits a separately taxed draw, then %s",
  async (option) => {
    const { tax, step } = await drawTaxGame([724]);
    const first = await step("take_tag");
    expect(first.runner.grip).toHaveLength(1);
    expect(first.runnerTagReceiptTurnSerial).toBe(first.turnSerial);
    expect(first.pendingChoice?.source).toBe("damage.first_suffered_draw");
    const child = await step("draw", true);
    expect(child.runnerDrawSequence!.sequenceId).not.toBe(
      tax.runnerDrawSequence!.sequenceId,
    );
    expect(child.runner.grip).toHaveLength(2);
    const end = await step(option);
    expect(end.runner.tags).toBe(option === "take_tag" ? 2 : 1);
    expect(end.runner.credits).toBe(
      tax.runner.credits - Number(option === "pay_credit"),
    );
    expect(end.runner.grip).toHaveLength(2);
    expect(end.randomCounter - tax.randomCounter).toBe(2);
    expect(end.winner).toBeNull();
    finishedTax(end);
  },
  30000,
);

// The first hit must interrupt both direct and preventable damage.
it.each([false, true])(
  "LION-13: B-08 without drawing between hits, 340 = %s",
  async (protectedHit) => {
    const { tax, step } = await drawTaxGame(
      [724, 724],
      protectedHit ? 340 : undefined,
    );
    const receipt = await step("take_tag");
    if (protectedHit)
      expect(receipt.pendingTagDamageReactions?.resolving?.sourceCardId).toBe(
        tax.corp.scoreArea[0],
      );
    const afterFirst = protectedHit ? await step("pass") : receipt;
    expect(afterFirst.winner).toBeNull();
    expect(afterFirst.runner.grip).toHaveLength(1);
    expect(afterFirst.pendingChoice?.source).toBe("damage.first_suffered_draw");
    expect(
      afterFirst.pendingFirstDamageRewards?.tagReturn?.remaining[0]
        ?.sourceCardId,
    ).toBe(tax.corp.scoreArea[1]);
    const second = await step("decline");
    if (protectedHit) {
      expect(second.pendingTagDamageReactions?.resolving?.sourceCardId).toBe(
        tax.corp.scoreArea[1],
      );
      expect(second.pendingChoice?.source).toBe(
        "v120.event_modification.prevent",
      );
    }
    const end = protectedHit ? await step("pass") : second;
    expect(end.runner.tags).toBe(1);
    expect(end.runner.credits).toBe(tax.runner.credits);
    expect(end.runnerTagReceiptTurnSerial).toBe(end.turnSerial);
    expect(end.winner).toBe("corp");
    expect(end.gameEndReason).toBe("flatline");
    expect(end.randomCounter - tax.randomCounter).toBe(3);
    const packets = end.eventLog
      .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .filter((e) => e.kind === "damage");
    expect(packets).toMatchObject([
      {
        sourceCardInstanceId: "corp-score-1",
        sourceDefinitionId: 724,
        amount: 2,
        cardsTrashed: 2,
        flatline: false,
      },
      {
        sourceCardInstanceId: "corp-score-2",
        sourceDefinitionId: 724,
        amount: 2,
        cardsTrashed: 1,
        flatline: true,
      },
    ]);
    finishedTax(end);
  },
  30000,
);

it("LION-13: lethal first 724 after passing 373 cancels the second and every reward", async () => {
  const { tax, step } = await drawTaxGame([724, 724], undefined, [373], 0);
  await step("take_tag");
  const end = await step("pass");
  expect(end.runner.tags).toBe(1);
  expect(end.runnerTagReceiptTurnSerial).toBe(end.turnSerial);
  expect(end.winner).toBe("corp");
  expect(end.randomCounter - tax.randomCounter).toBe(1);
  expect(
    end.eventLog
      .at(-1)!
      .publicPayload.resolvedEffects?.filter((e) => e.kind === "damage"),
  ).toMatchObject([
    { sourceDefinitionId: 724, amount: 2, cardsTrashed: 1, flatline: true },
  ]);
  finishedTax(end);
}, 30000);

it("LION-13: distinguish all three outer taxes from the first-damage draw on a paid 732", async () => {
  const initial = markerFixture({
    hand: 2,
    count: 0,
    ice: false,
    tax: true,
    agendas: [724],
  });
  const game = await sqliteGame(initial);
  const source = initial.runner.rig.resources.find(
    (id) => initial.cardInstances[id]!.definitionId === 732,
  )!;
  await game.play("runner", { type: "activated_card_ability", source });
  const first = await game.reopen();
  const outer = first.runnerDrawSequence!.sequenceId;
  expect(first.runnerDrawSequence!.drawnCardIds).toHaveLength(1);
  expect(first.runner.credits).toBe(initial.runner.credits - 1);
  await game.play("runner", { type: "resolve_choice" }, "take_tag");
  let next = await game.reopen();
  expect(next.runner.grip).toHaveLength(1);
  expect(next.pendingChoice?.source).toBe("damage.first_suffered_draw");
  const outerOrdinals: number[] = [];
  let childCount = 0;
  // Accept the reward when offered and pay for each new card. Distinguish
  // the timing observation from the invariant cost of the same four draws.
  for (let i = 0; i < 4; i++) {
    const reward = next.pendingChoice?.source === "damage.first_suffered_draw";
    if (reward) {
      expect(outerOrdinals).toEqual([]);
    } else {
      expect(next.pendingChoice?.presentationKey).toBe("runner_draw_tax");
      const sequence = next.runnerDrawSequence!;
      if (sequence.sequenceId === outer)
        outerOrdinals.push(sequence.drawnCardIds.length);
      else {
        expect(next.pendingFirstDamageRewards?.drawing?.drawSequenceId).toBe(
          sequence.sequenceId,
        );
        childCount++;
      }
    }
    await game.play(
      "runner",
      { type: "resolve_choice" },
      reward ? "draw" : "pay_credit",
    );
    next = reward
      ? await game.reopen("first_damage_draw")
      : await game.reopen();
  }
  expect(outerOrdinals).toEqual([2, 3]);
  expect(childCount).toBe(1);
  expect(next.runner.credits).toBe(initial.runner.credits - 4);
  expect(next.runner.clicks).toBe(initial.runner.clicks - 1);
  expect(next.runner.tags).toBe(1);
  expect(next.runner.stack).toHaveLength(initial.runner.stack.length - 4);
  expect(next.runner.grip).toHaveLength(4);
  expect(next.randomCounter - initial.randomCounter).toBe(2);
  expect(next.pendingCardEffectDrawContinuation).toBeUndefined();
  finishedTax(next);
}, 30000);

it.each([false, true])(
  "LION-13b: reopen both sides of the nested payment, 340 = %s",
  async (protect) => {
    const { tax, step } = await drawTaxGame(
      [724, 724],
      protect ? 340 : undefined,
    );
    const receipt = await step("take_tag");
    const first = protect ? await step("pass") : receipt;
    const child = await step("draw", true);
    expect(child.pendingFirstDamageRewards!.tagReturn).toEqual(
      first.pendingFirstDamageRewards!.tagReturn,
    );
    expect(child.runnerDrawSequence!.sequenceId).not.toBe(
      tax.runnerDrawSequence!.sequenceId,
    );
    const paid = await step("pay_credit");
    const end = protect ? await step("pass") : paid;
    expect(end.runner.credits).toBe(tax.runner.credits - 1);
    expect(end.runner.tags).toBe(1);
    expect(end.runner.grip).toHaveLength(0);
    expect(end.winner).toBeNull();
    finishedTax(end);
  },
  30000,
);

it("reopens the remaining PDCA point after Runner prevention", async () => {
  const game = await markerGame(
    markerFixture({ hardware: 340, count: 1, agendas: [64] }),
  );
  await game.step();
  const paid = await game.step("use");
  expect(paid.state.pendingChoice?.side).toBe("corp");
  const agenda = paid.state.corp.scoreArea[0]!;
  const { state } = await game.step(`replace_${agenda}_1`);
  expect(state.cardInstances[agenda]!.counters?.pdca).toBe(1);
  expect(state.run?.approachedIceId).toBeTruthy();
}, 30000);

it("reloads an interleaved marker order across PDCA, the pharmacy and the last automatic packet", async () => {
  const initial = markerFixture({ agendas: [64], hand: 5 });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const game = await markerGame(initial);
  const opening = await game.step();
  const id = opening.state.corp.scoreArea[0]!;
  const old = (await game.view("corp")).matchVersion;
  await game.step("marker_cerberus");
  await game.step(`replace_${id}_0`);
  const second = await game.step("draw");
  expect(second.state.pendingChoice?.side).toBe("corp");
  await game.stale("corp", old, "marker_mastiff");
  await game.checkpoint();
  await game.step("marker_mastiff");
  await game.step(`replace_${id}_1`);
  const end = await game.step(`replace_${id}_0`);
  expect(end.state.runner.grip).toHaveLength(2);
  expect(end.state.runner.coreDamage).toBe(0);
  expect(end.state.run?.approachedIceId).toBeTruthy();
}, 30000);

it.each([false, true])(
  "LION-21 reloads tax, first damage and PDCA before the next marker or run end (%s)",
  async (endRun) => {
    const initial = markerFixture({
      hand: 5,
      agendas: [64, 724],
      tax: true,
      ...(endRun ? { copies: 2, install: [1226] } : {}),
    });
    initial.agendaPointsToWin = 7;
    setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
    const game = await markerGame(initial);
    const id = initial.corp.scoreArea[0]!;
    let expected = game.initial;
    async function check(option?: string) {
      const choice = expected.pendingChoice;
      const index = choice?.options.findIndex((o) =>
        option === "use" ? o.id !== "pass" : o.id === option,
      );
      expected = compareMove(
        expected,
        expected.activeSide,
        index === undefined
          ? { type: "start_run", server: "rd" }
          : { type: "resolve_choice", optionIndex: index },
      );
      const result = await game.step(option);
      expect(hashState(result.state)).toBe(hashState(expected));
      return result;
    }
    await check();
    await check("marker_cerberus");
    await check(`replace_${id}_0`);
    const draw = await check("draw");
    await game.undo("runner", draw.event, true);
    await game.checkpoint();
    await check("take_tag");
    if (endRun) {
      const pass = compareMove(expected, "runner", {
        type: "resolve_choice",
        optionIndex: expected.pendingChoice!.options.findIndex(
          (o) => o.id === "pass",
        ),
      });
      expect(pass.runner.tags).toBe(1);
      expect(pass.run?.endAfterPrevention).toBeUndefined();
      await check("use");
      expect(expected.runner.tags).toBe(0);
      await check("draw");
      await check("take_tag");
      expect(expected.run?.endAfterPrevention?.runId).toBe(expected.run!.runId);
    }
    expect(expected.executionStack?.map((f) => f.kind)).toEqual([
      "run_start_damage",
      "first_damage_draw",
    ]);
    expect(
      expected.pendingTagDamageReactions?.resolving?.sourceDefinitionId,
    ).toBe(724);
    const version = (await game.view("corp")).matchVersion;
    const held = expected;
    const misdirect = (s: GameState) => {
      s.imminentEvent!.payload.pdcaReturnPhase = "runner_action_phase";
    };
    if (!endRun) {
      await game.checkStoredCopy("game_states", held, misdirect);
      await game.checkStoredCopy("game_states", held, (s) => {
        delete s.imminentEvent!.payload.pdcaReturnPhase;
      });
    }
    await check(`replace_${id}_1`);
    if (!endRun) await game.checkStoredCopy("state_snapshots", held, misdirect);
    if (!endRun) {
      await game.stale("corp", version, "marker_mastiff");
      await game.checkpoint();
      await check("marker_mastiff");
      await check(`replace_${id}_1`);
      await check(`replace_${id}_0`);
      expect(expected.run?.approachedIceId).toBeTruthy();
    } else expect(expected.run).toBeUndefined();
    expect(expected.runner.grip).toHaveLength(endRun ? 4 : 1);
    expect(expected.runner.tags).toBe(1);
    finishedTax(expected);
  },
  30000,
);

it("LION-21 reopens both Mateo departures before the first damage draw", async () => {
  const { s, event, ids } = departure(2, 3);
  const game = await sqliteGame(s);
  await game.play("runner", { type: "play_event", source: event });
  const opened = await game.reopen();
  const options = ids.map(
    (id) => opened.pendingChoice!.options.find((o) => o.value === id)!.id,
  );
  await game.play("runner", { type: "resolve_choice" }, options);
  const held = await game.reopen();
  expect(
    held.pendingRunnerOwnDepartureDamage?.map((r) => [
      r.sourceCardId,
      r.nextPacket,
    ]),
  ).toEqual([
    [ids[0], 1],
    [ids[1], 0],
  ]);
  expect(held.runner.heap).toEqual(expect.arrayContaining(ids));
  expect(held.runner.credits).toBe(s.runner.credits);
  expect(held.pendingRunnerSale?.trashedCardIds).toEqual(ids);
  const rewind = (s: GameState) => {
    s.pendingRunnerOwnDepartureDamage![0]!.nextPacket = 0;
  };
  await game.checkStoredCopy("game_states", held, rewind);
  await game.play("runner", { type: "resolve_choice" }, "draw");
  const end = await game.reopen();
  expect(end.runner.grip).toHaveLength(0);
  expect(end.winner).toBeNull();
  expect(end.pendingRunnerOwnDepartureDamage).toBeUndefined();
  await game.checkStoredCopy("state_snapshots", held, rewind);
  await game.checkStoredCopy("state_snapshots", held, "shiftVersion");
  expect(end.runner.credits).toBe(s.runner.credits + 6);
  expect(end.pendingRunnerSale).toBeUndefined();
  expect(end.runner.coreDamage).toBe(2);
  expect(
    end.eventLog
      .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .filter((e) => e.reason === "runner_own_departure_damage")
      .map((e) => e.damageType),
  ).toEqual(["core", "meat", "core", "meat"]);
}, 30000);

it("LION-21 restores the pharmacy across both Anika replacements in SQLite", async () => {
  const { initial, source, cash } = paidReturnFixture();
  const game = await sqliteGame(initial);
  await game.play("runner", { type: "play_event", source, server: "hq" });
  let next = await game.reopen();
  for (let n = 0; n < 8 && next.run; n++) {
    const side = next.activeSide;
    const actions = getPlayerView(next, side).legalActions;
    const move =
      actions.find((a) => a.type === "jack_out") ??
      actions.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    if (!move) throw Error("missing_run_offer");
    await game.play(side, { type: move.type });
    next = await game.reopen();
  }
  const inflate = (s: GameState) => {
    s.pendingRunEndCreditRewards!.remaining[0]!.amount = 5;
  };
  await game.checkStoredCopy("game_states", next, inflate);
  const saved = next.pendingRunEndCreditRewards!.suspendedChoice!;
  await game.play("corp", { type: "resolve_choice" }, "redirect_1");
  expect(
    (await game.reopen()).pendingRunEndCreditRewards!.suspendedChoice,
  ).toEqual(saved);
  await game.checkStoredCopy("state_snapshots", next, inflate);
  await game.play("corp", { type: "resolve_choice" }, "redirect_0");
  const resumed = await game.reopen();
  expect(resumed.pendingChoice?.options).toEqual(saved.options);
  expect(resumed.pendingChoice?.choiceId).not.toBe(saved.choiceId);
  await game.play("runner", { type: "resolve_choice" }, "draw");
  const end = await game.reopen();
  expect(end.runner.grip.length).toBe(resumed.runner.grip.length + 1);
  expect(end.corp.credits).toBe(cash + 3);
  finishedTax(end);
}, 30000);

it.each([278, 223])(
  "LION-23 reopens the loan sale before and after payment (%i)",
  async (def) => {
    const { s, loan, event } = loanSetup(def);
    const game = await sqliteGame(s);
    await game.play("runner", { type: "play_event", source: event });
    const open = await game.reopen();
    const id = open.pendingChoice!.options.find((o) => o.value === loan)!.id;
    await game.play("runner", { type: "resolve_choice" }, id);
    const end = await game.reopen();
    expect(end.runner.credits).toBe(def === 278 ? 7 : 3);
    expect(end.winner).toBe(def === 278 ? "corp" : null);
    expect(end.runner.heap).toContain(loan);
  },
  30000,
);

it("LION-25 checks the tag return at load and snapshot restore", async () => {
  const initial = markerFixture({
    hand: 2,
    count: 0,
    ice: false,
    tax: true,
    agendas: [724, 724],
  });
  initial.agendaPointsToWin = 7;
  const game = await sqliteGame(initial);
  await game.play("runner", { type: "draw_card" });
  await game.play("runner", { type: "resolve_choice" }, "take_tag");
  const held = await game.reopen();
  const misdirect = (s: GameState) => {
    s.pendingFirstDamageRewards!.resumeTurn = "runner_end";
  };
  await game.checkStoredCopy("game_states", held, misdirect);
  await game.play("runner", { type: "resolve_choice" }, "draw");
  await game.reopen("first_damage_draw");
  await game.checkStoredCopy("state_snapshots", held, misdirect);
  await game.play("runner", { type: "resolve_choice" }, "pay_credit");
  const end = await game.reopen();
  expect(end.phase).toBe("runner_action_phase");
}, 30000);

it("LION-28 binds a sale during Joan protection in SQLite", async () => {
  const { s, event, p } = programSale(250);
  const game = await sqliteGame(s);
  await game.play("runner", { type: "play_event", source: event });
  const open = await game.reopen();
  const id = open.pendingChoice!.options.find((o) => o.value === p)!.id;
  await game.play("runner", { type: "resolve_choice" }, id);
  const held = await game.reopen();
  const inflate = (s: GameState) => {
    s.imminentEvent!.payload.gainPerTrashed = 8;
  };
  await game.checkStoredCopy("game_states", held, inflate);
  await game.checkStoredCopy("game_states", held, (s) => {
    s.imminentEvent!.payload.source = "other";
  });
  await game.play("runner", { type: "resolve_choice" }, "pass");
  await game.checkStoredCopy("state_snapshots", held, inflate);
  await game.play("runner", { type: "resolve_choice" }, "pass");
  const sold = await game.reopen();
  expect(sold.runner.credits).toBe(s.runner.credits + 3);
  expect(sold.runner.heap).toContain(p);
}, 30000);

it.each([false, true])(
  "LION-28 resumes both mixed departure windows with the debt still bound (Corp trash %s)",
  async (corp) => {
    const { s, source, ids, side } = mixedDeparture(corp);
    const game = await sqliteGame(s);
    await game.play(side, {
      type: corp ? "play_operation" : "play_event",
      source,
    });
    const open = await game.reopen();
    // Corp receives opaque option IDs. Submit the same positions through the seat offer.
    await game.play(side, {
      type: "resolve_choice",
      optionIndices: ids.map((id) =>
        open.pendingChoice!.options.findIndex((o) => o.value === id),
      ),
    });
    const held = await game.reopen();
    expect(held.pendingChoice?.source).toBe("runner.departure_order");
    const omit = (x: GameState) => {
      delete x.pendingRunnerDeparturePayments;
    };
    await game.checkStoredCopy("game_states", held, omit);
    await game.play("runner", { type: "resolve_choice" }, "damage");
    const repl = await game.reopen();
    await game.checkStoredCopy("game_states", repl, omit);
    await game.play(
      "runner",
      { type: "resolve_choice" },
      repl.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
    );
    const end = await game.reopen();
    expect(end.runner.credits).toBe(corp ? 7 : 13);
    expect(end.pendingRunnerDeparturePayments).toBeUndefined();
  },
  30000,
);

it.each([true, false])(
  "LION-30 protects the seventh point across reopens (prevent %s)",
  async (prevent) => {
    const { before, source, sysop } = impending(2);
    const game = await sqliteGame(before);
    const event = before.runner.grip.find(
      (id) => before.cardInstances[id]!.definitionId === frameUp,
    )!;
    await game.play("runner", { type: "play_event", source: event });
    const held = await game.reopen();
    const changeSource = (s: GameState) => {
      s.runnerBadPublicityAttempts!.attempts[0]!.sourceDefinitionId = 166;
    };
    await game.checkStoredCopy("game_states", held, changeSource);
    await game.checkStoredCopy("game_states", held, (s) => {
      s.runnerBadPublicityAttempts!.attempts[0]!.remaining = 2;
    });
    await game.checkStoredCopy("game_states", held, (s) => {
      delete s.runnerBadPublicityAttempts;
    });
    if (prevent) {
      await game.play("corp", { type: "resolve_choice" }, "rez:" + source);
      const rezzed = await game.reopen();
      await game.checkStoredCopy("game_states", rezzed, changeSource);
      await game.play(
        "corp",
        { type: "resolve_choice" },
        "prevent:" + source + ":" + sysop,
      );
    } else await game.play("corp", { type: "resolve_choice" }, "decline");
    await game.checkStoredCopy("state_snapshots", held, changeSource);
    const end = await game.reopen();
    expect(end.corp.badPublicity).toBe(prevent ? 6 : 7);
    expect(end.winner).toBe(prevent ? null : "runner");
    expect(end.runnerBadPublicityAttempts).toBeUndefined();
    if (!prevent)
      expect(end.eventLog.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "add_bad_publicity",
          amount: 1,
          sourceDefinitionId: frameUp,
        }),
      );
  },
  30000,
);

it("LION-31 restores the actual Runner start after Corp discard and a database reopen", async () => {
  const s = markerFixture({ hand: 3, count: 0, ice: false, install: [202] });
  const drip = s.runner.rig.hardware.find(
    (id) => s.cardInstances[id]!.definitionId === 202,
  )!;
  setCardCounterForTest(s, drip, "drip", 2);
  const game = await sqliteGame(toCorpTurnFromRunnerMain(s));
  await game.play("corp", { type: "end_turn" });
  const discard = await game.reopen();
  expect(discard.pendingChoice?.source).toBe("discard_phase");
  await game.play("corp", { type: "resolve_choice", optionIndex: 0 });
  const held = await game.reopen();
  expect(held.pendingFirstDamageRewards?.resumeTurn).toBe("runner_start");
  await game.checkStoredCopy("game_states", held, (x) => {
    delete x.pendingFirstDamageRewards!.resumeTurn;
  });
  await game.play("runner", { type: "resolve_choice" }, "draw");
  const end = await game.reopen();
  expect(end.phase).toBe("runner_action_phase");
  expect(end.runner.coreDamage).toBe(1);
  expect(end.pendingFirstDamageRewards).toBeUndefined();
}, 30000);

it("LION-30 Publicity keeps the paid Prep bound across reinforced pass, reconnect and replay", async () => {
  const { before } = fakedHit({
    hold: true,
    defense: false,
    lethal: false,
    points: 5,
  });
  const game = await sqliteGame(before);
  const source = before.runner.grip.find(
    (id) => before.cardInstances[id]!.definitionId === 166,
  )!;
  await game.play("runner", { type: "play_event", source });
  const held = await game.reopen();
  expect(held.pendingChoice?.options.map((o) => o.id)).toEqual(["decline"]);
  expect(held.runner.coreDamage).toBe(0);
  expect(held.pendingRunnerOnPlay?.sourceCardId).toBe(source);
  const omit = (s: GameState) => {
    delete s.pendingRunnerOnPlay;
  };
  await game.checkStoredCopy("game_states", held, omit);
  await game.play("corp", { type: "resolve_choice" }, "decline");
  await game.checkStoredCopy("state_snapshots", held, omit);
  const end = await game.reopen();
  expect(end.runner.coreDamage).toBe(2);
  expect(end.corp.badPublicity).toBe(6);
  expect(end.pendingRunnerOnPlay).toBeUndefined();
}, 30000);
