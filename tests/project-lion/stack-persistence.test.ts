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
    /executionStack|stackDepth|stackOrder|"returnTo":|"kind":"(?:on_play_damage|access_damage|trash_damage_source|first_damage_draw)"|continue_effects|finish_damage|damageEffectIndex|damageStepIndex|creditGainOrdinal|drawSequenceId/;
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

  async function view(side: Side) {
    const payload = await service.bootstrap(
      matchId,
      side,
      seats[side].sessionToken,
    );
    if ("error" in payload) throw Error(payload.error.message);
    publicOnly(payload);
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
    publicOnly(result.actorPayload);
    publicOnly(result.opponentPayload);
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
      publicOnly(reconnect);
      publicOnly(projectReplayEventsForPerspective(loaded.eventLog, side));
      const input = nativeInput(state, side);
      publicOnly(input);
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
    const accepted = await service.acceptUndo({
      matchId,
      side: opponent,
      sessionToken: seats[opponent].sessionToken,
      undoRequestId: result.undoRequest!.undoRequestId,
    });
    expect(accepted.ok).toBe(true);
    publicOnly(accepted);
  }
  return { play, reopen, undo, view };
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
