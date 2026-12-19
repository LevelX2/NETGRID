import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { getLegalActions, hashState } from "@netgrid/engine";
import { deckMetrics } from "@netgrid/ai/deck-performance";
import { MultiplayerService } from "./multiplayer";
import { SqliteMatchStorage } from "./storage-sqlite";
import { measureStoredGame } from "./deck-performance";

it("measures the committed SQLite branch without traces, even after a restart", async () => {
  const directory = await mkdtemp(join(tmpdir(), "netgrid-performance-"));
  const options = {
    dbPath: join(directory, "match.sqlite"),
    backupDir: join(directory, "backups"),
  };
  const storage = new SqliteMatchStorage(options);
  const service = new MultiplayerService(storage);
  let id: string;
  try {
    const created = await service.createMatch({
      hostSide: "runner",
      mode: "human_runner_vs_corp_ai",
      aiPacingMode: "manual",
      aiTraceMode: "off",
      seed: "performance-human",
    });
    id = created.matchId;
    const auth = {
      matchId: id,
      side: "runner" as const,
      sessionToken: created.hostSessionToken,
    };
    const initial = (await storage.load(id))!;
    const keep = getLegalActions(initial.gameState, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const submit = {
      ...auth,
      actionId: keep.actionId,
      clientKnownMatchVersion: initial.match.matchVersion,
      clientKnownStateVersion: initial.gameState.stateVersion,
      idempotencyKey: "keep",
      selectedChoices: {
        choiceId: initial.gameState.pendingChoice!.choiceId,
        selectedOptionIds: ["keep"],
      },
    };
    expect((await service.submitAction(submit)).ok).toBe(true);
    const accepted = (await storage.load(id))!.gameState.stateVersion;
    expect((await service.submitAction(submit)).ok).toBe(true);
    expect((await storage.load(id))!.gameState.stateVersion).toBe(accepted);
    for (let i = 0; i < 2; i++)
      expect(
        (await service.advanceAi({ ...auth, mode: "single_step" })).ok,
      ).toBe(true);
    const before = (await storage.load(id))!;
    expect(measureStoredGame(before, storage)).toBeUndefined();
    const response = await service.forfeitMatch(auth);
    expect(response.ok).toBe(true);
    expect(JSON.stringify(response)).not.toMatch(
      /listHash|deckPerformance|performanceFrames/,
    );
  } finally {
    service.closeStorage();
  }
  const reopened = new SqliteMatchStorage(options);
  try {
    const stored = (await reopened.load(id, { includeStateSnapshots: false }))!;
    expect(stored.aiDecisionTraces ?? []).toHaveLength(0);
    const game = measureStoredGame(stored, reopened)!;
    expect(game).toMatchObject({
      status: "interrupted",
      reason: "forfeit",
      finalHash: hashState(stored.gameState),
      players: { runner: { controller: "human" }, corp: { controller: "ai" } },
    });
    expect(deckMetrics(game, "corp")).toMatchObject({
      turns: 1,
      effectiveness: null,
    });
    expect(JSON.stringify(game)).not.toMatch(
      /cardInstances|definitionId|sessionToken|privatePayload|selectedChoices/,
    );
    const frames = [...reopened.performanceFrames(id)];
    expect(frames).toHaveLength(stored.gameState.stateVersion);
    expect(() =>
      measureStoredGame(stored, {
        *performanceFrames() {
          yield* frames.slice(1);
        },
      }),
    ).toThrow(/performance_transition_gap/);
  } finally {
    reopened.close();
  }
}, 60000);

it("ignores a credit click undone by two humans before the final save", async () => {
  const dir = await mkdtemp(join(tmpdir(), "netgrid-performance-undo-"));
  const storage = new SqliteMatchStorage({
    dbPath: join(dir, "match.sqlite"),
    backupDir: join(dir, "backups"),
  });
  const service = new MultiplayerService(storage);
  try {
    const game = await service.createMatch({
      hostSide: "corp",
      seed: "measurement-undo",
    });
    const matchId = game.matchId;
    const joined = await service.joinMatch(matchId, {
      token: new URL(game.joinUrl!).searchParams.get("joinToken")!,
      displayName: "Runner",
    });
    if ("error" in joined) throw Error(joined.error.code);
    const runner = {
      side: "runner" as const,
      matchId,
      sessionToken: joined.sessionToken,
    };
    const corp = {
      side: "corp" as const,
      matchId,
      sessionToken: game.hostSessionToken,
    };
    async function act(
      auth: typeof runner | typeof corp,
      type: string,
      key: string,
    ) {
      const { match, gameState } = (await storage.load(matchId))!;
      const action = getLegalActions(gameState, auth.side).find(
        (a) => a.type === type,
      )!;
      const result = await service.submitAction({
        ...auth,
        actionId: action.actionId,
        clientKnownMatchVersion: match.matchVersion,
        clientKnownStateVersion: gameState.stateVersion,
        idempotencyKey: key,
        ...(type === "resolve_choice"
          ? {
              selectedChoices: {
                choiceId: gameState.pendingChoice!.choiceId,
                selectedOptionIds: ["keep"],
              },
            }
          : {}),
      });
      if (!result.ok) throw Error(result.error.code);
      return result;
    }
    await act(runner, "resolve_choice", "r");
    await act(corp, "resolve_choice", "c");
    await act(corp, "mandatory_draw", "draw");
    const gain = await act(corp, "gain_credit", "gain");
    const undo = await service.requestUndo({
      ...corp,
      clientKnownMatchVersion: gain.actorPayload.matchVersion,
      targetEventId: gain.receipt.stateVersionAfter + 1,
    });
    if (!undo.ok || !undo.undoRequest) throw Error("missing undo request");
    expect(
      (
        await service.acceptUndo({
          ...runner,
          undoRequestId: undo.undoRequest.undoRequestId,
        })
      ).ok,
    ).toBe(true);
    await act(corp, "draw_card", "instead");
    expect((await service.forfeitMatch(corp)).ok).toBe(true);
    const measured = measureStoredGame(
      (await storage.load(matchId))!,
      storage,
    )!;
    expect(measured.players.runner.controller).toBe("human");
    expect(measured.players.corp.controller).toBe("human");
    expect(deckMetrics(measured, "corp")).toMatchObject({
      turns: 1,
      clicks: 0,
      net: 0,
      economy: null,
    });
  } finally {
    service.closeStorage();
  }
});
