import { matchInterruptionPolicy } from "./match-interruption-policy";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { once } from "node:events";
import { createNetgridHttpServer } from "./http-server";
import { AccountMatchStatisticsService } from "./account-statistics";
import { hashState, buildMatchPlayerOffer } from "@netgrid/engine";
import { DatabaseSync } from "node:sqlite";
import {
  matchChronicleCursor,
  buildMatchChronicleDelta,
  applyMatchChronicleDelta,
  buildMatchViewDeltaV1,
  applyMatchViewDeltaV1,
} from "@netgrid/shared";
import {
  InMemoryMatchStorage,
  MultiplayerService,
  type MultiplayerStorage,
} from "./multiplayer";
import { SqliteMatchStorage,inspectSqliteUpdateReadiness } from "./storage-sqlite";
import { inspectUpdateCopy } from "./update-snapshot";

const start = Date.parse("2026-12-24T12:00:00Z");
function fixture(storage: MultiplayerStorage = new InMemoryMatchStorage()) {
  let now = start;
  const options = {
    tokenSalt: "isolated-interruption-test",
    now: () => new Date(now).toISOString(),
  };
  const makeService = (store: MultiplayerStorage) =>
    new MultiplayerService(store, options);
  return {
    service: makeService(storage),
    makeService,
    set: (elapsed: number) => {
      now = start + elapsed;
    },
  };
}
async function create(
  service: MultiplayerService,
  side: "runner" | "corp" = "runner",
  visibility: { isPublic: boolean; spectatorsAllowed?: boolean } = {
    isPublic: true,
  },
) {
  return service.createMatch({
    hostSide: side,
    humanSide: side,
    playMode: "human_vs_ai",
    seed: "native-interruption",
    identityKind: "account",
    ...visibility,
  });
}
function ownBinding(matchId: string) {
  return [{ matchId, participantSlot: "player_a" as const }];
}

describe("human versus AI interruption", () => {
  it("snapshots configured deadlines for each new offline interval", async () => {
    const { service, set } = fixture();
    let policy = matchInterruptionPolicy({ matchInterruptVisibilityMs: 10_000, humanAiPreparationTimeoutMs: 60_000 });
    service.configureMatchInterruptionPolicy(() => policy);
    const game = await create(service);
    const socket = {};
    await service.setConnected(game.matchId, "runner", game.hostSessionToken, true, undefined, socket);
    set(1_000);
    await service.setConnected(game.matchId, "runner", game.hostSessionToken, false, undefined, socket);
    policy = matchInterruptionPolicy({ matchInterruptVisibilityMs: 20_000, humanAiPreparationTimeoutMs: 90_000 });
    set(10_999);
    expect(await service.loadPublicSpectatorView(game.matchId)).toMatchObject({ status: "active" });
    set(11_000);
    expect(await service.loadPublicSpectatorView(game.matchId)).toMatchObject({ status: "interrupted" });
    expect((await service.loadForTest(game.matchId))!.match.humanAiExpireAt).toBe(new Date(start + 61_000).toISOString());
    await service.setConnected(game.matchId, "runner", game.hostSessionToken, true, undefined, socket);
    set(12_000);
    await service.setConnected(game.matchId, "runner", game.hostSessionToken, false, undefined, socket);
    expect((await service.loadForTest(game.matchId))!.match.humanAiExpireAt).toBe(new Date(start + 102_000).toISOString());
  });

  it.each(["runner", "corp"] as const)(
    "uses the last valid %s socket, not replaced connections or menu reads",
    async (side) => {
      const { service, set } = fixture();
      const game = await create(service, side);
      const id = game.matchId,
        token = game.hostSessionToken;
      const a = {},
        b = {};
      await service.setConnected(id, side, token, true, undefined, a);
      await service.setConnected(id, side, token, true, undefined, b);
      set(1);
      await service.setConnected(id, side, token, false, undefined, a);
      expect(
        (await service.loadForTest(id))!.match.humanAiOfflineSince,
      ).toBeUndefined();
      await service.setConnected(id, side, token, false, undefined, b);
      const saved = (await service.loadForTest(id))!;
      const hash = hashState(saved.gameState);
      const disconnectedVersion = saved.match.matchVersion;
      set(30_000);
      expect(await service.loadPublicSpectatorView(id)).toMatchObject({
        status: "active",
      });
      expect(
        (await service.listPublicMatches()).some((m) => m.matchId === id),
      ).toBe(true);
      expect(
        (await service.listAccountActiveMatches(ownBinding(id)))[0]
          ?.humanAiInterruption,
      ).toBeUndefined();
      set(30_001);
      await service.advanceHumanAiPresence(id);
      expect(
        (await service.listPublicMatches()).some((m) => m.matchId === id),
      ).toBe(false);
      expect(await service.loadPublicSpectatorView(id)).toEqual({
        ok: true,
        status: "interrupted",
      });
      const mine = (await service.listAccountActiveMatches(ownBinding(id)))[0]!;
      expect(mine.humanAiInterruption?.offlineSince).toBe(
        new Date(start + 1).toISOString(),
      );
      expect(
        (await service.loadForTest(id))!.match.matchVersion,
      ).toBeGreaterThan(disconnectedVersion);
      // Token refresh / bootstrap alone must not revive the public view or the deadline.
      await service.reconnectMatch(id, {
        side,
        sessionToken: token,
        reconnectToken: game.hostReconnectToken,
      });
      await service.bootstrap(id, side, token);
      expect(await service.loadPublicSpectatorView(id)).toEqual({
        ok: true,
        status: "interrupted",
      });
      const restored = await service.setConnected(
        id,
        side,
        token,
        true,
        undefined,
        b,
      );
      expect("error" in restored).toBe(false);
      expect(
        (await service.loadForTest(id))!.match.humanAiOfflineSince,
      ).toBeUndefined();
      expect(hashState((await service.loadForTest(id))!.gameState)).toBe(hash);
      expect(
        (await service.listPublicMatches()).some((m) => m.matchId === id),
      ).toBe(true);
      set(40_000);
      await service.setConnected(id, side, token, false, undefined, b);
      set(69_999);
      expect(await service.loadPublicSpectatorView(id)).toMatchObject({
        status: "active",
      });
      set(70_000);
      await service.advanceHumanAiPresence(id);
      expect(await service.loadPublicSpectatorView(id)).toEqual({
        ok: true,
        status: "interrupted",
      });
    },
  );

  it.each([{ isPublic: false }, { isPublic: true, spectatorsAllowed: false }])(
    "does not grant spectators on reconnect (%j)",
    async (visibility) => {
      const { service, set } = fixture();
      const game = await create(service, "runner", visibility);
      const id = game.matchId,
        token = game.hostSessionToken;
      await service.setConnected(id, "runner", token, true);
      expect(await service.loadPublicSpectatorView(id)).toMatchObject({
        ok: false,
      });
      await service.setConnected(id, "runner", token, false);
      set(30_000);
      await service.advanceHumanAiPresence(id);
      expect(await service.loadPublicSpectatorView(id)).toMatchObject({
        ok: false,
      });
      await service.setConnected(id, "runner", token, true);
      expect(await service.loadPublicSpectatorView(id)).toMatchObject({
        ok: false,
      });
    },
  );

  it("persists the original offline instant in SQLite across server restart, but never retroactively ages a match without a connection", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-interruption-"));
    const opts = {
      dbPath: join(dir, "match.sqlite"),
      backupDir: join(dir, "backup"),
    };
    let storage = new SqliteMatchStorage(opts);
    const { service, makeService, set } = fixture(storage);
    try {
      const connected = await create(service);
      const neverConnected = await create(service);
      await service.setConnected(
        connected.matchId,
        "runner",
        connected.hostSessionToken,
        true,
      );
      set(2_000);
      await service.setConnected(
        connected.matchId,
        "runner",
        connected.hostSessionToken,
        false,
      );
      storage.close();
      storage = new SqliteMatchStorage(opts);
      const restarted = makeService(storage);
      expect((await restarted.listHumanAiPresenceMatches()).sort()).toEqual([connected.matchId,neverConnected.matchId].sort());
      set(2_000);await restarted.advanceHumanAiPresence(neverConnected.matchId,true);
      expect((await restarted.loadForTest(neverConnected.matchId))!.match.humanAiOfflineSince).toBe(new Date(start+2_000).toISOString());
      set(31_999);
      await restarted.advanceHumanAiPresence(connected.matchId, true);
      expect(
        await restarted.loadPublicSpectatorView(connected.matchId),
      ).toMatchObject({ status: "active" });
      set(32_000);
      await restarted.advanceHumanAiPresence(connected.matchId, true);
      const mine = (
        await restarted.listAccountActiveMatches(ownBinding(connected.matchId))
      )[0]!;
      expect(mine.humanAiInterruption?.offlineSince).toBe(
        new Date(start + 2_000).toISOString(),
      );
      expect(
        await restarted.loadPublicSpectatorView(connected.matchId),
      ).toEqual({ ok: true, status: "interrupted" });
      await restarted.advanceHumanAiPresence(neverConnected.matchId,true);
      expect(await restarted.loadPublicSpectatorView(neverConnected.matchId)).toMatchObject({status:"interrupted"});
      expect((await restarted.loadForTest(neverConnected.matchId))!.match.humanAiOfflineSince).toBe(new Date(start+2_000).toISOString());
      const resumed = await restarted.setConnected(
        connected.matchId,
        "runner",
        connected.hostSessionToken,
        true,
      );
      expect("error" in resumed).toBe(false);
      expect(
        await restarted.loadPublicSpectatorView(connected.matchId),
      ).toMatchObject({ status: "active" });
    } finally {
      storage.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});

type Created = Awaited<ReturnType<typeof create>>;
async function submitNative(
  service: MultiplayerService,
  game: Created,
  type: string,
  key: string,
  choice = false,
) {
  const view = await service.bootstrap(
    game.matchId,
    game.hostSide,
    game.hostSessionToken,
  );
  if ("error" in view) throw new Error(view.error.code);
  const action = view.playerView.legalActions.find((a) => a.type === type);
  expect(action, "native legal action").toBeDefined();
  const pending = choice ? view.playerView.pendingChoice : undefined;
  if (choice) expect(pending?.source).toBe("setup.mulligan");
  const result = await service.submitAction({
    matchId: game.matchId,
    side: game.hostSide,
    sessionToken: game.hostSessionToken,
    actionId: action!.actionId,
    clientKnownMatchVersion: view.matchVersion,
    clientKnownStateVersion: view.playerView.stateVersion,
    idempotencyKey: key,
    ...(pending && {
      selectedChoices: {
        choiceId: pending.choiceId,
        selectedOptionIds: [pending.options[0]!.id],
      },
    }),
  });
  if (!result.ok) throw new Error(result.error.code);
  return result;
}
async function prepareCorp(service: MultiplayerService) {
  const game = await create(service, "corp");
  await submitNative(service, game, "resolve_choice", "corp-mulligan", true);
  await submitNative(service, game, "mandatory_draw", "first-mandatory");
  const view = await service.bootstrap(
    game.matchId,
    "corp",
    game.hostSessionToken,
  );
  if ("error" in view) throw new Error(view.error.code);
  expect(view.canAbortWithoutRating).toBe(true);
  expect(
    view.playerView.legalActions.some((a) => a.type === "gain_credit"),
  ).toBe(true);
  return game;
}
async function abort(
  service: MultiplayerService,
  game: Created,
  version?: number,
  token = game.hostSessionToken,
) {
  const record = (await service.loadForTest(game.matchId))!;
  return service.abortHumanAiMatch({
    matchId: game.matchId,
    side: game.hostSide,
    sessionToken: token,
    knownMatchVersion: version ?? record.match.matchVersion,
  });
}

describe("human versus AI abort without rating", () => {
  it.each(["runner", "corp"] as const)(
    "allows initial runner choice and corp after both choices / mandatory draw (%s), but never a stale or foreign request",
    async (side) => {
      const { service } = fixture();
      const game =
        side === "corp" ? await prepareCorp(service) : await create(service);
      const before = (await service.loadForTest(game.matchId))!;
      expect(before.match.humanAiRegularActionStarted).toBe(false);
      if (side === "runner") expect(game.canAbortWithoutRating).toBe(true);
      expect(
        await abort(service, game, before.match.matchVersion, "foreign-token"),
      ).toMatchObject({ ok: false, error: { code: "unauthorized" } });
      expect(
        await abort(service, game, before.match.matchVersion - 1),
      ).toMatchObject({ ok: false, error: { code: "stale_match" } });
      const result = await abort(service, game);
      expect(result).toMatchObject({
        ok: true,
        actorPayload: {
          matchStatus: "cancelled",
          lifecycleResult: { reason: "match_aborted" },
        },
      });
      const final = (await service.loadForTest(game.matchId))!;
      expect(final.match.winner).toBeUndefined();
      expect(final.resultSnapshot).toBeUndefined();
      expect(final.lifecycleResult?.winnerSide).toBeUndefined();
      expect(hashState(final.gameState)).toBe(hashState(before.gameState));
      expect(final.gameState.eventLog).toEqual(before.gameState.eventLog);
      expect((await service.replayMatch(game.matchId)).ok).toBe(true);
      expect(
        await service.listAccountActiveMatches(ownBinding(game.matchId)),
      ).toEqual([]);
      expect(
        await service.reconnectMatch(game.matchId, {
          side,
          sessionToken: game.hostSessionToken,
          reconnectToken: game.hostReconnectToken,
        }),
      ).toHaveProperty("error");
      expect(await abort(service, game)).toMatchObject({ ok: false });
      expect(await create(service, side)).toMatchObject({
        matchStatus: "active",
      });
    },
  );

  it("latches real regular action on either side, also after undo; stale abort does not concede", async () => {
    const { service } = fixture();
    const game = await prepareCorp(service);
    const before = (await service.loadForTest(game.matchId))!;
    const gained = await submitNative(
      service,
      game,
      "gain_credit",
      "regular-corp",
    );
    expect(gained.actorPayload.canAbortWithoutRating).toBeUndefined();
    expect(await abort(service, game, before.match.matchVersion)).toMatchObject(
      { ok: false, error: { code: "match_abort_unavailable" } },
    );
    expect((await service.loadForTest(game.matchId))!.match.status).toBe(
      "active",
    );
    const undo = await service.requestUndo({
      matchId: game.matchId,
      side: "corp",
      sessionToken: game.hostSessionToken,
      clientKnownMatchVersion: gained.actorPayload.matchVersion,
      targetEventId: gained.publicEvent!.eventId,
    });
    expect(undo.ok).toBe(true);
    const rewound = (await service.loadForTest(game.matchId))!;
    expect(rewound.match.humanAiRegularActionStarted).toBe(true);
    expect(await abort(service, game)).toMatchObject({
      ok: false,
      error: { code: "match_abort_unavailable" },
    });
    const forfeited = await service.forfeitMatch({
      matchId: game.matchId,
      side: "corp",
      sessionToken: game.hostSessionToken,
    });
    expect(forfeited).toMatchObject({
      ok: true,
      actorPayload: {
        matchStatus: "forfeited",
        winner: "runner",
        lifecycleResult: { reason: "forfeit" },
      },
    });

    const runner = await create(service);
    await submitNative(
      service,
      runner,
      "resolve_choice",
      "runner-mulligan",
      true,
    );
    let ai = await service.advanceAi({
      matchId: runner.matchId,
      side: "runner",
      sessionToken: runner.hostSessionToken,
      mode: "single_step",
    });
    expect(ai.ok).toBe(true);
    expect(
      (await service.loadForTest(runner.matchId))!.match
        .humanAiRegularActionStarted,
    ).toBe(false);
    ai = await service.advanceAi({
      matchId: runner.matchId,
      side: "runner",
      sessionToken: runner.hostSessionToken,
      mode: "single_step",
    });
    expect(ai.ok).toBe(true);
    expect(
      (await service.loadForTest(runner.matchId))!.match
        .humanAiRegularActionStarted,
    ).toBe(true);
    expect(await abort(service, runner)).toMatchObject({
      ok: false,
      error: { code: "match_abort_unavailable" },
    });
  });

  it.each([
    ["runner-before-setup", 300_000],
    ["corp-after-preparation", 300_000],
    ["corp-progressed", 86_400_000],
  ] as const)(
    "expires %s at the single 5 minute / 24 hour deadline, with replay unchanged",
    async (scenario, expiry) => {
      const { service, set } = fixture();
      const game =
        scenario === "runner-before-setup"
          ? await create(service)
          : await prepareCorp(service);
      if (scenario === "corp-progressed")
        await submitNative(service, game, "gain_credit", "regular");
      const side = game.hostSide,
        token = game.hostSessionToken;
      await service.setConnected(game.matchId, side, token, true);
      await service.setConnected(game.matchId, side, token, false);
      const before = (await service.loadForTest(game.matchId))!;
      set(expiry - 1);
      await service.advanceHumanAiPresence(game.matchId);
      const entry = (
        await service.listAccountActiveMatches(ownBinding(game.matchId))
      )[0]!;
      expect(entry.humanAiInterruption?.resumeDeadline).toBe(
        new Date(start + expiry).toISOString(),
      );
      expect((await service.loadForTest(game.matchId))!.match.status).toBe(
        "active",
      );
      set(expiry);
      // A late authenticated reconnect cannot revive or convert the expiration into defeat.
      const late = await service.setConnected(game.matchId, side, token, true);
      expect(late).toMatchObject({ error: { code: "match_terminal" } });
      await service.advanceHumanAiPresence(game.matchId);
      const after = (await service.loadForTest(game.matchId))!;
      expect(after.lifecycleResult).toMatchObject({
        status: "cancelled",
        reason: "match_offline_timeout",
      });
      expect(after.resultSnapshot).toBeUndefined();
      expect(after.match.winner).toBeUndefined();
      expect(hashState(after.gameState)).toBe(hashState(before.gameState));
      expect(after.gameState.eventLog).toEqual(before.gameState.eventLog);
      expect((await service.replayMatch(game.matchId)).ok).toBe(true);
      expect(
        await service.listAccountActiveMatches(ownBinding(game.matchId)),
      ).toEqual([]);
    },
  );

  it("a timely return cancels the old deadline, while a later offline period gets its own timer", async () => {
    const { service, set } = fixture();
    const game = await create(service);
    await service.setConnected(
      game.matchId,
      "runner",
      game.hostSessionToken,
      true,
    );
    await service.setConnected(
      game.matchId,
      "runner",
      game.hostSessionToken,
      false,
    );
    set(299_000);
    await service.setConnected(
      game.matchId,
      "runner",
      game.hostSessionToken,
      true,
    );
    set(299_500);
    await service.setConnected(
      game.matchId,
      "runner",
      game.hostSessionToken,
      false,
    );
    // Delivery of the *old* deadline callback after a new disconnect must
    // use the current offline interval, not terminate the revived match.
    set(300_000);
    await service.advanceHumanAiPresence(game.matchId);
    expect((await service.loadForTest(game.matchId))!.match.status).toBe(
      "active",
    );
    expect(
      (await service.loadForTest(game.matchId))!.match.humanAiOfflineSince,
    ).toBe(new Date(start + 299_500).toISOString());
    set(599_499);
    await service.advanceHumanAiPresence(game.matchId);
    expect((await service.loadForTest(game.matchId))!.match.status).toBe(
      "active",
    );
    set(599_500);
    await service.advanceHumanAiPresence(game.matchId);
    expect(
      (await service.loadForTest(game.matchId))!.lifecycleResult?.reason,
    ).toBe("match_offline_timeout");
  });
});

describe("human versus AI authoritative HTTP and timer integration", () => {
  it("versioned public list and spectator cache invalidate at the exact interruption boundary; direct and ongoing viewers receive no game view", async () => {
    const { service, set } = fixture();
    const handle = createNetgridHttpServer(service);
    handle.server.listen(0, "127.0.0.1");
    await once(handle.server, "listening");
    const address = handle.server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing isolated port");
    const base = `http://127.0.0.1:${address.port}`;
    try {
      const game = await create(service);
      const id = game.matchId,
        token = game.hostSessionToken;
      await service.setConnected(id, "runner", token, true);
      const publicList = async (version?: string) =>
        (
          await fetch(
            base +
              "/api/public/matches?view=versioned" +
              (version ? "&version=" + version : ""),
          )
        ).json();
      const spectate = async (version?: string) =>
        (
          await fetch(
            base +
              `/api/public/matches/${id}/spectator` +
              (version ? "?version=" + version : ""),
          )
        ).json();
      await service.setConnected(id, "runner", token, false);
      set(29_999);
      const listBefore = await publicList();
      const before = await spectate();
      expect(
        listBefore.matches.some(
          (row: { matchId: string }) => row.matchId === id,
        ),
      ).toBe(true);
      expect(before.status).toBe("active");
      expect(before.view).toBeDefined();
      set(30_000);
      const changed = await publicList(listBefore.version);
      expect(changed.version).not.toBe(listBefore.version);
      expect(
        changed.matches.some((row: { matchId: string }) => row.matchId === id),
      ).toBe(false);
      const interrupted = await spectate(before.version);
      expect(interrupted.status).toBe("interrupted");
      expect(interrupted.version).not.toBe(before.version);
      expect(interrupted.view).toBeUndefined();
      expect((await spectate()).view).toBeUndefined();
      await service.setConnected(id, "runner", token, true);
      expect((await spectate(interrupted.version)).status).toBe("active");
      expect(
        (await publicList(changed.version)).matches.some(
          (row: { matchId: string }) => row.matchId === id,
        ),
      ).toBe(true);

      const current = (await service.loadForTest(id))!;
      const postAbort = (knownMatchVersion: number, sessionToken: string) =>
        fetch(base + `/api/matches/${id}/abort`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            side: "runner",
            sessionToken,
            knownMatchVersion,
          }),
        });
      const stale = await postAbort(current.match.matchVersion - 1, token);
      expect(stale.status).toBe(409);
      expect((await stale.json()).error.code).toBe("stale_match");
      expect(
        (await postAbort(current.match.matchVersion, "foreign")).status,
      ).toBe(409);
      const accepted = await postAbort(current.match.matchVersion, token);
      expect(accepted.status).toBe(200);
      expect(await accepted.json()).toMatchObject({
        ok: true,
        actorPayload: {
          matchStatus: "cancelled",
          lifecycleResult: { reason: "match_aborted" },
        },
      });
      expect((await spectate()).status).toBe("ended");
    } finally {
      await handle.close();
    }
  });

  it("automatically expires a disconnected match with no client or list request", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { service, set } = fixture();
    const handle = createNetgridHttpServer(service);
    handle.server.listen(0, "127.0.0.1");
    await once(handle.server, "listening");
    try {
      const game = await create(service);
      await service.setConnected(
        game.matchId,
        "runner",
        game.hostSessionToken,
        true,
      );
      await service.setConnected(
        game.matchId,
        "runner",
        game.hostSessionToken,
        false,
      );
      set(30_000);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(
        (await service.loadForTest(game.matchId))!.match.humanAiInterrupted,
      ).toBe(true);
      set(300_000);
      await vi.advanceTimersByTimeAsync(270_000);
      expect(
        (await service.loadForTest(game.matchId))!.lifecycleResult?.reason,
      ).toBe("match_offline_timeout");
    } finally {
      vi.useRealTimers();
      await handle.close();
    }
  });

  it("keeps earlier series points and account results but records neither the aborted game nor a series loss", async () => {
    const { service } = fixture();
    const statistics = new AccountMatchStatisticsService();
    const stop = service.addPersistenceObserver(async (record) => {
      await statistics.recordTerminalMatch(record);
      await statistics.reconcileSeriesNextParticipantBindings(record);
    });
    try {
      const game = await service.createMatch({
        hostSide: "corp",
        humanSide: "corp",
        playMode: "human_vs_ai",
        seed: "native-series-abort",
        identityKind: "account",
        settings: { matchFormat: "two_game_side_swap" },
        isPublic: false,
      });
      await statistics.bindAuthenticatedParticipant({
        matchId: game.matchId,
        participantSlot: "player_a",
        accountId: "synthetic-series-player",
        bindingSource: "authenticated_create",
      });
      expect(
        await service.forfeitMatch({
          matchId: game.matchId,
          side: "corp",
          sessionToken: game.hostSessionToken,
        }),
      ).toMatchObject({ ok: true });
      const previousResults = await statistics.gameResultsForAccount(
        "synthetic-series-player",
      );
      expect(previousResults).toHaveLength(1);
      expect(previousResults[0]!.outcome).toBe("loss");
      const next = await service.startNextSeriesGame(game.matchId, {
        side: "corp",
        sessionToken: game.hostSessionToken,
      });
      if ("error" in next) throw new Error(next.error.code);
      const before = (await service.loadForTest(next.matchId))!;
      expect(before.match.series?.results).toHaveLength(1);
      expect(await abort(service, next)).toMatchObject({ ok: true });
      const after = (await service.loadForTest(next.matchId))!;
      expect(after.match.series?.status).toBe("abandoned");
      expect(after.match.series?.results).toEqual(before.match.series?.results);
      expect(after.resultSnapshot).toBeUndefined();
      expect(
        await statistics.gameResultsForAccount("synthetic-series-player"),
      ).toEqual(previousResults);
      expect(
        await statistics.seriesResultsForAccount("synthetic-series-player"),
      ).toEqual([]);
    } finally {
      stop();
      statistics.close();
    }
  });
});

describe("human versus AI concurrency, delta and deck-rating boundaries", () => {
  it("discards a computed but unapplied AI decision when the valid human connection has already closed", async () => {
    const { service, set } = fixture();
    const game = await create(service);
    const socket = {};
    await service.setConnected(
      game.matchId,
      "runner",
      game.hostSessionToken,
      true,
      undefined,
      socket,
    );
    await submitNative(service, game, "resolve_choice", "runner-keep", true);
    expect(
      (
        await service.advanceAi({
          matchId: game.matchId,
          side: "runner",
          sessionToken: game.hostSessionToken,
        })
      ).ok,
    ).toBe(true);
    const before = (await service.loadForTest(game.matchId))!;
    expect(before.match.humanAiRegularActionStarted).toBe(false);
    // Only the asynchronous worker completion is gated. Its actual selected
    // action is still computed by the original production decision method.
    const internals = service as unknown as {
      chooseMatchAiAction(...args: unknown[]): Promise<unknown>;
    };
    const choose = internals.chooseMatchAiAction.bind(service);
    let release!: () => void;
    let entered!: () => void;
    const ready = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const unblock = new Promise<void>((resolve) => {
      release = resolve;
    });
    const gate = vi
      .spyOn(internals, "chooseMatchAiAction")
      .mockImplementation(async (...args) => {
        const actual = await choose(...args);
        entered();
        await unblock;
        return actual;
      });
    try {
      const deciding = service.advanceAi({
        matchId: game.matchId,
        side: "runner",
        sessionToken: game.hostSessionToken,
      });
      await ready;
      set(1);
      const closing = service.setConnected(
        game.matchId,
        "runner",
        game.hostSessionToken,
        false,
        undefined,
        socket,
      );
      release();
      await deciding;
      await closing;
      const after = (await service.loadForTest(game.matchId))!;
      expect(hashState(after.gameState)).toBe(hashState(before.gameState));
      expect(after.match.humanAiRegularActionStarted).toBe(false);
      expect(after.match.humanAiOfflineSince).toBe(
        new Date(start + 1).toISOString(),
      );
      expect(service.aiFailure(game.matchId)).toBeUndefined();
      set(300_001);
      await service.advanceHumanAiPresence(game.matchId);
      expect(
        (await service.loadForTest(game.matchId))!.lifecycleResult?.reason,
      ).toBe("match_offline_timeout");
    } finally {
      release();
      gate.mockRestore();
    }
  });

  it("retains compact side updates and removes the server abort grant on the actual first regular action", async () => {
    const { service } = fixture();
    const game = await prepareCorp(service);
    const before = await service.bootstrap(
      game.matchId,
      "corp",
      game.hostSessionToken,
    );
    if ("error" in before) throw new Error(before.error.code);
    const base = {
      ...before,
      playerView: buildMatchPlayerOffer(before.playerView),
    };
    const gained = await submitNative(
      service,
      game,
      "gain_credit",
      "grant-removal",
    );
    const full = {
      ...gained.actorPayload,
      playerView: buildMatchPlayerOffer(gained.actorPayload.playerView),
    };
    const legacy = buildMatchChronicleDelta(matchChronicleCursor(base)!, full)!;
    expect(
      applyMatchChronicleDelta(base, legacy)?.canAbortWithoutRating,
    ).toBeUndefined();
    const delta = buildMatchViewDeltaV1(base, legacy)!;
    expect(delta.payload.sideFields.remove).toContain("canAbortWithoutRating");
    expect(
      applyMatchViewDeltaV1(base, delta)?.canAbortWithoutRating,
    ).toBeUndefined();

    // Codec-only synthetic variant: an optional field can be transmitted and
    // removed by the existing guarded format; real interruption itself uses
    // a full snapshot because the Engine version deliberately does not change.
    const status = {
      status: "interrupted" as const,
      offlineSince: new Date(start).toISOString(),
      resumeDeadline: new Date(start + 86_400_000).toISOString(),
    };
    const withStatus = buildMatchViewDeltaV1(base, {
      ...legacy,
      payload: { ...legacy.payload, humanAiInterruption: status },
    })!;
    expect(
      applyMatchViewDeltaV1(base, withStatus)?.humanAiInterruption,
    ).toEqual(status);
    const withoutStatus = buildMatchViewDeltaV1(
      { ...base, humanAiInterruption: status },
      legacy,
    )!;
    expect(withoutStatus.payload.sideFields.remove).toContain(
      "humanAiInterruption",
    );
    expect(
      applyMatchViewDeltaV1(
        { ...base, humanAiInterruption: status },
        withoutStatus,
      )?.humanAiInterruption,
    ).toBeUndefined();
  });

  it("persists 5 minute and 24 hour deadlines over SQLite restart; cancelled observations never enter deck rating samples", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-interruption-rating-"));
    const performancePath = join(dir, "rating.sqlite");
    const opts = {
      dbPath: join(dir, "games.sqlite"),
      backupDir: join(dir, "backups"),
      performanceTarget: {
        path: performancePath,
        revision: "18a0db405960d06fc7fa8047eabd57e52301ee6d",
        channel: "local" as const,
      },
    };
    let storage = new SqliteMatchStorage(opts);
    const { service, makeService, set } = fixture(storage);
    try {
      const early = await prepareCorp(service);
      const advanced = await prepareCorp(service);
      const beforeGain = (await service.loadForTest(advanced.matchId))!;
      const gained = await submitNative(
        service,
        advanced,
        "gain_credit",
        "progress-before-disconnect",
      );
      const undone = await service.requestUndo({
        matchId: advanced.matchId,
        side: "corp",
        sessionToken: advanced.hostSessionToken,
        targetEventId: gained.publicEvent!.eventId,
        clientKnownMatchVersion: gained.actorPayload.matchVersion,
      });
      expect(undone.ok).toBe(true);
      const rewound = (await service.loadForTest(advanced.matchId))!;
      expect(hashState(rewound.gameState)).toBe(
        hashState(beforeGain.gameState),
      );
      expect(rewound.match.humanAiRegularActionStarted).toBe(true);
      for (const game of [early, advanced]) {
        await service.setConnected(
          game.matchId,
          "corp",
          game.hostSessionToken,
          true,
        );
        await service.setConnected(
          game.matchId,
          "corp",
          game.hostSessionToken,
          false,
        );
      }
      storage.close();
      storage = new SqliteMatchStorage(opts);
      const restarted = makeService(storage);
      set(300_000);
      await restarted.advanceHumanAiPresence(early.matchId, true);
      await restarted.advanceHumanAiPresence(advanced.matchId, true);
      expect(
        (await restarted.loadForTest(early.matchId))!.lifecycleResult?.reason,
      ).toBe("match_offline_timeout");
      expect(
        (await restarted.loadForTest(advanced.matchId))!.match.status,
      ).toBe("active");
      const reloaded = await restarted.bootstrap(
        advanced.matchId,
        "corp",
        advanced.hostSessionToken,
      );
      expect("error" in reloaded).toBe(false);
      if ("error" in reloaded) throw Error(reloaded.error.code);
      expect(reloaded.canAbortWithoutRating).toBeUndefined();
      expect(reloaded.humanAiInterruption?.resumeDeadline).toBe(
        new Date(start + 86_400_000).toISOString(),
      );
      set(86_400_000);
      await restarted.advanceHumanAiPresence(advanced.matchId, true);
      expect(
        (await restarted.loadForTest(advanced.matchId))!.lifecycleResult
          ?.reason,
      ).toBe("match_offline_timeout");
      const rating = new DatabaseSync(performancePath, { readOnly: true });
      try {
        expect(
          rating
            .prepare(
              "SELECT COUNT(*) AS n FROM deck_performance_games WHERE result->>'$.status'='interrupted'",
            )
            .get()?.n,
        ).toBe(2);
        expect(
          rating
            .prepare("SELECT COUNT(*) AS n FROM deck_performance_samples")
            .get()?.n,
        ).toBe(0);
        expect(
          rating
            .prepare("SELECT COUNT(*) AS n FROM deck_performance_summaries")
            .get()?.n,
        ).toBe(0);
      } finally {
        rating.close();
      }
    } finally {
      storage.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});


describe("B human-human native lifecycle", () => {
  async function humanGame(service: MultiplayerService, set: (elapsed:number)=>void, base=0, timed=false) {
    set(base);
    const decks={runnerDeckSnapshotId:"standard_standard_runner_bit_denial_lock_1.1.0",corpDeckSnapshotId:"standard_standard_corp_cheap_bag_tricks_1.1.0"};
    const host = await service.createMatch({hostSide:"runner",mode:"human_vs_human", identityKind:"account", isPublic:true, countdownSeconds:3,participantADecks:decks,...(timed?{settings:{playerClock:{mode:"player_clock" as const,startingTimeMs:120_000,gracePeriodMs:10_000}}}:{})});
    const matchId=host.matchId;
    const guest=await service.joinMatch(matchId,{token:new URL(host.joinUrl!).searchParams.get("joinToken")!,identityKind:"account",...decks});
    if("error" in guest) throw new Error(guest.error.code);
    expect(guest.mode).toBe("human_vs_human");
    const a={matchId,side:host.hostSide,sessionToken:host.hostSessionToken};
    const b={matchId,side:guest.side,sessionToken:guest.sessionToken};
    const aSocket={},bSocket={};
    await service.setConnected(matchId,a.side,a.sessionToken,true,undefined,aSocket);
    await service.setConnected(matchId,b.side,b.sessionToken,true,undefined,bSocket);
    const ar=await service.setLobbyReady({...a,ready:true});if(!ar.ok)throw new Error(ar.error.code);
    const br=await service.setLobbyReady({...b,ready:true});if(!br.ok)throw new Error(br.error.code);
    set(base+4_000);
    const started=await service.activateLobbyCountdown(matchId);
    if(!started.ok)throw new Error(started.error.code);
    return {matchId,a,b,aSocket,bSocket};
  }
  it("retains one original full-storage deadline, hides at 30s and saves only when a slot frees",async()=>{
    const {service,set}=fixture();
    let full=true;
    service.configureMatchStorageQuota(async()=>!full);
    const {matchId,b,bSocket}=await humanGame(service,set);
    const before=(await service.loadForTest(matchId))!;
    set(5_000);await service.setConnected(matchId,b.side,b.sessionToken,false,undefined,bSocket);
    expect((await service.loadForTest(matchId))!.match.matchInterruption?.resumeDeadline).toBe(new Date(start+305_000).toISOString());
    set(34_999);expect(await service.loadPublicSpectatorView(matchId)).toMatchObject({status:"active"});
    set(35_000);await service.advanceHumanAiPresence(matchId);
    expect(await service.loadPublicSpectatorView(matchId)).toMatchObject({status:"interrupted"});
    expect((await service.loadForTest(matchId))!.match.matchInterruption?.storage).toBe("active_hold");
    expect((await service.listAccountActiveMatches(ownBinding(matchId)))[0]?.matchInterruption?.fullStorage).toBe(true);
    full=false;set(36_000);await service.advanceHumanAiPresence(matchId);
    const after=(await service.loadForTest(matchId))!;
    expect(after.match.matchInterruption).toMatchObject({storage:"saved",startedAt:new Date(start+5_000).toISOString(),resumeDeadline:new Date(start+5_000+48*60*60_000).toISOString()});
    expect(hashState(after.gameState)).toBe(hashState(before.gameState));
  });
  it("honors the actual five hosted storage slots, expires sixth unrated, and keeps guest quota independent",async()=>{
    const {service,set}=fixture();const statistics=new AccountMatchStatisticsService();
    const handle=createNetgridHttpServer(service,{accountStatistics:statistics});
    handle.server.listen(0,"127.0.0.1");await once(handle.server,"listening");
    try {
      const hostId="synthetic-B-host",guestId="synthetic-B-guest";
      const stored: string[]=[];
      const hashes:string[]=[];
      const bind=async(id:string)=>{
        await statistics.bindAuthenticatedParticipant({matchId:id,participantSlot:"player_a",accountId:hostId,bindingSource:"authenticated_create"});
        await statistics.bindAuthenticatedParticipant({matchId:id,participantSlot:"player_b",accountId:guestId,bindingSource:"authenticated_join"});
      };
      for(let i=0;i<5;i++) {
        const {matchId,a,b}=await humanGame(service,set,10_000*i);await bind(matchId);
        const before=(await service.loadForTest(matchId))!;
        expect((await service.pauseMatch({...a,knownMatchVersion:before.match.matchVersion,action:"request"})).ok).toBe(true);
        const waiting=(await service.loadForTest(matchId))!;
        expect((await service.pauseMatch({...b,knownMatchVersion:waiting.match.matchVersion,action:"accept",requestId:waiting.match.matchPauseRequest!.requestId})).ok).toBe(true);
        stored.push(matchId);hashes.push(hashState(before.gameState));
      }
      const {matchId,a,b,bSocket}=await humanGame(service,set,50_000);await bind(matchId);
      const before=(await service.loadForTest(matchId))!;
      expect(await service.pauseMatch({...b,knownMatchVersion:before.match.matchVersion,action:"request"})).toMatchObject({ok:false,error:{code:"match_storage_limit"}});
      set(55_000);await service.setConnected(matchId,b.side,b.sessionToken,false,undefined,bSocket);
      set(85_000);await service.advanceHumanAiPresence(matchId);
      const held=(await service.loadForTest(matchId))!;
      expect(held.match.matchInterruption).toMatchObject({storage:"active_hold",resumeDeadline:new Date(start+355_000).toISOString()});
      expect(await service.abortHumanAiMatch({...a,knownMatchVersion:held.match.matchVersion})).toMatchObject({ok:false,error:{code:"match_abort_unavailable"}});
      set(355_000);await service.advanceHumanAiPresence(matchId);
      const final=(await service.loadForTest(matchId))!;
      expect(final.lifecycleResult).toMatchObject({reason:"match_offline_timeout"});expect(final.match.winner).toBeUndefined();
      expect(await service.expiredMatchNotice(matchId,a.side,a.sessionToken)).toMatchObject({lifecycleResult:{reason:"match_offline_timeout"}});
      expect(await service.expiredMatchNotice(matchId,a.side,"foreign")).toBeUndefined();
      expect(final.resultSnapshot).toBeUndefined();expect(hashState(final.gameState)).toBe(hashState(before.gameState));
      const own=await statistics.bindingsForAccount(hostId);const invited=await statistics.bindingsForAccount(guestId);
      expect((await service.listAccountActiveMatches(own)).map(m=>m.matchId).sort()).toEqual(stored.slice().sort());
      expect(invited.every(b=>b.participantSlot==="player_b")).toBe(true);
      for(let i=0;i<stored.length;i++){const record=(await service.loadForTest(stored[i]!))!;expect(record.match.matchInterruption?.storage).toBe("saved");expect(hashState(record.gameState)).toBe(hashes[i]);}
      expect(await service.listPersonalRecentGameResults([matchId])).toEqual([expect.objectContaining({entryType:"unrated",matchId,reason:"match_offline_timeout"})]);
      expect((await service.listRecentGameResults()).some(result=>result.entryType==="unrated")).toBe(false);
      expect(await statistics.gameResultsForAccount(hostId)).toEqual([]);
    }finally{await handle.close();statistics.close();}
  });
  it("uses real decision ownership for warning and activity, not the waiting opponent",async()=>{
    const {service,set}=fixture();const {matchId,a,b}=await humanGame(service,set);
    const first=(await service.loadForTest(matchId))!;const activity=first.match.matchDecisionActivity!;
    expect(activity).toBeDefined();const owner=activity.side===a.side?a:b;const other=activity.side===a.side?b:a;
    set(Date.parse(activity.warningAt)-start-1);await service.advanceHumanAiPresence(matchId);
    expect((await service.loadForTest(matchId))!.match.matchDecisionActivity?.warned).toBeUndefined();
    set(Date.parse(activity.warningAt)-start);await service.advanceHumanAiPresence(matchId);
    const warned=(await service.loadForTest(matchId))!;expect(warned.match.matchDecisionActivity?.warned).toBe(true);
    expect((await service.acknowledgeMatchInactivity({...other,knownMatchVersion:warned.match.matchVersion})).ok).toBe(false);
    expect((await service.acknowledgeMatchInactivity({...owner,knownMatchVersion:warned.match.matchVersion})).ok).toBe(true);
    const renewed=(await service.loadForTest(matchId))!;expect(Date.parse(renewed.match.matchDecisionActivity!.deadline)).toBeGreaterThan(Date.parse(activity.deadline));
    set(Date.parse(renewed.match.matchDecisionActivity!.deadline)-start);await service.advanceHumanAiPresence(matchId);
    const final=(await service.loadForTest(matchId))!;expect(final.match.matchInterruption).toMatchObject({reason:"inactivity",clockFrozen:false});
    expect(hashState(final.gameState)).toBe(hashState(first.gameState));
  });
  it("rejects at exact original full-storage expiry and ignores an earlier interval timer after return",async()=>{
    const {service,set}=fixture();service.configureMatchStorageQuota(async()=>false);
    let policy=matchInterruptionPolicy({matchInterruptVisibilityMs:10_000,fullStorageReconnectGraceMs:80_000,humanHumanAbortAfterMs:120_000});service.configureMatchInterruptionPolicy(()=>policy);
    const {matchId,b,bSocket}=await humanGame(service,set);
    set(5_000);await service.setConnected(matchId,b.side,b.sessionToken,false,undefined,bSocket);
    set(10_000);await service.setConnected(matchId,b.side,b.sessionToken,true,undefined,bSocket);
    set(12_000);await service.setConnected(matchId,b.side,b.sessionToken,false,undefined,bSocket);
    policy=matchInterruptionPolicy({matchInterruptVisibilityMs:20_000,fullStorageReconnectGraceMs:150_000,humanHumanAbortAfterMs:180_000});
    set(15_000);await service.advanceHumanAiPresence(matchId);expect(await service.loadPublicSpectatorView(matchId)).toMatchObject({status:"active"});
    set(22_000);await service.advanceHumanAiPresence(matchId);
    const hidden=(await service.loadForTest(matchId))!;expect(hidden.match.matchInterruption?.resumeDeadline).toBe(new Date(start+92_000).toISOString());
    set(92_000);const rejected=await service.resumeAccountMatch({matchId,knownMatchVersion:hidden.match.matchVersion,actorSlot:"player_a",ready:async()=>true});
    expect(rejected).toMatchObject({error:{code:"match_terminal"}});
    expect((await service.loadForTest(matchId))!.lifecycleResult?.reason).toBe("match_offline_timeout");
  });
  it("technical loss keeps the configured player clock and its timed result wins",async()=>{
    const {service,set}=fixture();const {matchId,b,bSocket}=await humanGame(service,set,0,true);
    const record=(await service.loadForTest(matchId))!;const clock=record.match.playerClock!;
    if(clock.mode!=="player_clock"||!clock.activity)throw new Error("native clock missing");
    const owner=clock.activity.decisionOwnerSide;
    const expiry=clock.activity.startedAtMs+clock.gracePeriodMs+clock.activity.chargedMs+clock.remainingMs[owner];
    set(5_000);await service.setConnected(matchId,b.side,b.sessionToken,false,undefined,bSocket);
    set(35_000);await service.advanceHumanAiPresence(matchId);
    const hidden=(await service.loadForTest(matchId))!;expect(hidden.match.matchInterruption?.clockFrozen).toBe(false);
    set(expiry-start);await service.advanceHumanAiPresence(matchId);
    const terminal=(await service.loadForTest(matchId))!;
    expect(terminal.lifecycleResult).toMatchObject({reason:"time_expired",loserSide:owner});
    expect(terminal.resultSnapshot).toBeDefined();
  });
  it("failed handoff has no one-side activation, no renewed deadline and no live action offers",async()=>{
    const {service,set}=fixture();const {matchId,a,b}=await humanGame(service,set,0,true);
    const initial=(await service.loadForTest(matchId))!;
    expect((await service.pauseMatch({...a,knownMatchVersion:initial.match.matchVersion,action:"request"})).ok).toBe(true);
    const request=(await service.loadForTest(matchId))!;
    expect((await service.pauseMatch({...b,knownMatchVersion:request.match.matchVersion,action:"accept",requestId:request.match.matchPauseRequest!.requestId})).ok).toBe(true);
    const paused=(await service.loadForTest(matchId))!;const savedDeadline=paused.match.matchInterruption!.resumeDeadline;
    set(60_000);const first=await service.resumeAccountMatch({matchId,knownMatchVersion:paused.match.matchVersion,actorSlot:"player_a",ready:async()=>true});
    if("error" in first||!first.opponent)throw new Error("resume rejected");
    const socket={};const waiting=await service.setConnected(matchId,first.actor.side,first.actor.sessionToken,true,undefined,socket);
    expect(waiting).toMatchObject({matchResumePending:true,playerView:{legalActions:[]}});
    set(61_000);await service.setConnected(matchId,first.actor.side,first.actor.sessionToken,false,undefined,socket);
    const failed=(await service.loadForTest(matchId))!;
    expect(failed.match.matchResumePending).toBeUndefined();expect(failed.match.matchInterruption?.resumeDeadline).toBe(savedDeadline);
    expect(failed.sessions.every(seat=>!seat.connected)).toBe(true);
    expect(await service.setConnected(matchId,first.opponent.side,first.opponent.sessionToken,true,undefined,{})).toHaveProperty("error");
    expect(await service.loadPublicSpectatorView(matchId)).toMatchObject({status:"interrupted"});
    expect(hashState(failed.gameState)).toBe(hashState(initial.gameState));
    expect(failed.match.playerClock).toEqual(paused.match.playerClock);
  });
  it("keeps saved SQLite games in complete recovery inventory without blocking an idle update",async()=>{
    const dir=await mkdtemp(join(tmpdir(),"netgrid-saved-copy-"));const dbPath=join(dir,"match.sqlite");
    const storage=new SqliteMatchStorage({dbPath,backupDir:dir});
    try {
      const {service,set}=fixture(storage);
      const {matchId,a,b}=await humanGame(service,set);
      const before=(await service.loadForTest(matchId))!;
      expect((await service.pauseMatch({...a,knownMatchVersion:before.match.matchVersion,action:"request"})).ok).toBe(true);
      const waiting=(await service.loadForTest(matchId))!;
      expect((await service.pauseMatch({...b,knownMatchVersion:waiting.match.matchVersion,action:"accept",requestId:waiting.match.matchPauseRequest!.requestId})).ok).toBe(true);
      expect(await storage.maintenanceSummary()).toMatchObject({nonTerminalCount:1,activeForUpdateCount:0});
      expect(inspectSqliteUpdateReadiness(dbPath)).toMatchObject({updateAllowed:true,activeMatchCount:0});
      const first=await inspectUpdateCopy(dbPath);
      expect(first.matches).toEqual([expect.objectContaining({id:matchId,compatible:true,state:hashState(before.gameState)})]);
      const live=await create(service);
      expect(inspectSqliteUpdateReadiness(dbPath)).toMatchObject({updateAllowed:false,activeMatchCount:1});
      const both=await inspectUpdateCopy(dbPath);
      expect(both.matches.map(m=>m.id).sort()).toEqual([matchId,live.matchId].sort());
      expect(both.matches.every(m=>m.compatible)).toBe(true);
      const saved=(await service.loadForTest(matchId))!;
      expect(saved.match.matchInterruption).toMatchObject({clockFrozen:true,resumeDeadline:new Date(start+4_000+100*24*60*60_000).toISOString()});
      expect(hashState(saved.gameState)).toBe(hashState(before.gameState));
    }finally{storage.close();await rm(dir,{recursive:true,force:true});}
  });
  it("accepts pause only from other side, resumes only after both live game sockets",async()=>{
    const {service,set}=fixture();
    const {matchId,a,b}=await humanGame(service,set);
    const initial=(await service.loadForTest(matchId))!;
    const requested=await service.pauseMatch({...a,knownMatchVersion:initial.match.matchVersion,action:"request"});
    expect(requested.ok).toBe(true);
    const waiting=(await service.loadForTest(matchId))!;
    const requestId=waiting.match.matchPauseRequest!.requestId;
    expect((await service.pauseMatch({...a,knownMatchVersion:waiting.match.matchVersion,action:"accept",requestId})).ok).toBe(false);
    const accepted=await service.pauseMatch({...b,knownMatchVersion:waiting.match.matchVersion,action:"accept",requestId});
    expect(accepted.ok).toBe(true);
    const paused=(await service.loadForTest(matchId))!;
    expect(paused.match.matchInterruption).toMatchObject({reason:"agreed_pause",clockFrozen:true,storage:"saved"});
    const denied=await service.resumeAccountMatch({matchId,knownMatchVersion:paused.match.matchVersion,actorSlot:"player_a",ready:async()=>false});
    expect("error" in denied).toBe(true);
    expect((await service.loadForTest(matchId))!.match.matchVersion).toBe(paused.match.matchVersion);
    const resumed=await service.resumeAccountMatch({matchId,knownMatchVersion:paused.match.matchVersion,actorSlot:"player_a",ready:async()=>true});
    if("error" in resumed||!resumed.opponent)throw new Error("resume rejected");
    await service.setConnected(matchId,resumed.actor.side,resumed.actor.sessionToken,true,undefined,{});
    expect((await service.loadForTest(matchId))!.match.matchResumePending).toBeDefined();
    await service.setConnected(matchId,resumed.opponent.side,resumed.opponent.sessionToken,true,undefined,{});
    const final=(await service.loadForTest(matchId))!;
    expect(final.match.matchResumePending).toBeUndefined();expect(final.match.matchInterruption).toBeUndefined();
    expect(hashState(final.gameState)).toBe(hashState(initial.gameState));
  });
});
