import { markerFixture, start, answer, concealedPair } from "./marker-fixture";
import { setCardCounterForTest } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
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
    /startDamage|windowAmount|counter_\d+_start_damage|"damageId":|"sourceOrder":|"endSource":|executionStack|stackDepth|stackOrder|"returnTo":|"kind":"(?:on_play_damage|access_damage|trash_damage_source|first_damage_draw)"|continue_effects|finish_damage|damageEffectIndex|damageStepIndex|creditGainOrdinal|drawSequenceId/;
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
  if (initial.reinforcedWindowHold?.runner)
    record.windowHoldModes = { runner: "reinforced" };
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
  async function play(side: Side, move: Move, optionId?: string) {
    const before = await view(side);
    const input = scriptedPlayer(matchId, before.playerView, move);
    if (optionId) {
      const choice = before.playerView.pendingChoice!;
      expect(
        choice.options.some((o) => o.id === optionId && o.selectable !== false),
      ).toBe(true);
      input.selectedChoices = {
        choiceId: choice.choiceId,
        selectedOptionIds: [optionId],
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
  return { play, reopen, undo, view, stale, initial: structuredClone(initial) };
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
