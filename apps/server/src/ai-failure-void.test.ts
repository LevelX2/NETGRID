import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chooseAiAction } from "@netgrid/ai";
import { getLegalActions } from "@netgrid/engine";
import type { ApiServerWireMessage } from "@netgrid/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import { aiFailureSite } from "./ai-failure-site";
import { transferableAiDecisionError } from "./ai-decision-worker";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { IssueReporter } from "./issue-reporter";
import {
  InMemoryMaintenanceCredentialStore,
  MaintenanceAuthService,
} from "./maintenance-auth";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { SqliteMatchStorage } from "./storage-sqlite";

const cleanup: Array<() => unknown> = [];
afterEach(async () => {
  for (const release of cleanup.splice(0).reverse()) await release();
});

async function blockedGame(series: boolean, durable = false) {
  const directory = durable
    ? await mkdtemp(path.join(tmpdir(), "netgrid-ai-failure-"))
    : undefined;
  if (directory)
    cleanup.push(() => rm(directory, { recursive: true, force: true }));
  const storage = directory
    ? new SqliteMatchStorage({
        dbPath: path.join(directory, "matches.sqlite"),
        backupDir: path.join(directory, "backups"),
      })
    : new InMemoryMatchStorage();
  const ai = { fails: true };
  const service = new MultiplayerService(storage, {
    chooseAiAction: (...args) => {
      if (ai.fails) throw Error("PRIVATE_HIDDEN_CARD");
      return chooseAiAction(...args);
    },
  });
  const created = await service.createMatch({
    mode: "human_runner_vs_corp_ai",
    hostSide: "runner",
    seed: "ai-failure-void",
    aiPacingMode: "paced",
    ...(series
      ? {
          settings: {
            agendaPointsToWin: 7,
            matchFormat: "two_game_side_swap" as const,
          },
        }
      : {}),
  });
  const seat = {
    matchId: created.matchId,
    side: "runner" as const,
    sessionToken: created.hostSessionToken,
  };
  const record = async (matchId = created.matchId) => {
    const stored = await service.loadForTest(matchId);
    if (!stored?.gameState) throw new Error("Missing match");
    return stored;
  };
  const initial = await record();
  const choice = getLegalActions(initial.gameState, "runner").find(
    (action) => action.type === "resolve_choice",
  )!;
  const kept = await service.submitAction({
    ...seat,
    clientKnownStateVersion: initial.gameState.stateVersion,
    clientKnownMatchVersion: initial.match.matchVersion,
    idempotencyKey: "keep",
    actionId: choice.actionId,
    selectedChoices: {
      choiceId: initial.gameState.pendingChoice!.choiceId,
      selectedOptionIds: ["keep"],
    },
  });
  expect(kept.ok).toBe(true);
  const advance = () => service.advanceAi({ ...seat, mode: "single_step" });
  return { ai, service, created, seat, record, advance };
}

describe("ending a game after an AI failure", () => {
  it.each([false, true])(
    "ends a single game without a winner or result (SQLite %s)",
    async (durable) => {
      const game = await blockedGame(false, durable);
      cleanup.push(() => game.service.closeStorage());
      expect(await game.advance()).toMatchObject({
        ok: false,
        error: { code: "ai_decision_failed" },
      });
      expect(
        await game.service.voidAiFailure({
          ...game.seat,
          sessionToken: "foreign",
          continueSeries: false,
        }),
      ).toMatchObject({ ok: false, error: { code: "unauthorized" } });
      const ended = await game.service.voidAiFailure({
        ...game.seat,
        continueSeries: false,
      });
      expect(ended).toMatchObject({
        ok: true,
        actorPayload: {
          matchStatus: "cancelled",
          lifecycleResult: { reason: "ai_failure", actorSide: "runner" },
        },
      });
      const stored = await game.record();
      expect(stored.match.status).toBe("cancelled");
      expect(stored.match.winner).toBeUndefined();
      expect(stored.lifecycleResult?.winnerSide).toBeUndefined();
      expect(stored.resultSnapshot).toBeUndefined();
      expect(stored.tokens.every((token) => token.revokedAt)).toBe(true);
      // The recorded attempt stays available for the analysis.
      expect(stored.aiDecisionTraces?.at(-1)?.schemaVersion).toBe(
        "ai-decision-failure-attempt-v1",
      );
    },
  );

  it("refuses to end the game once a retry has succeeded", async () => {
    const game = await blockedGame(false);
    expect((await game.advance()).ok).toBe(false);
    game.ai.fails = false;
    expect((await game.advance()).ok).toBe(true);
    expect(
      await game.service.voidAiFailure({ ...game.seat, continueSeries: false }),
    ).toMatchObject({ ok: false, error: { code: "ai_failure_not_current" } });
    expect((await game.record()).match.status).toBe("active");
  });

  it("replays a voided series game with the same number and sides", async () => {
    const game = await blockedGame(true);
    await game.advance();
    const input = { ...game.seat, continueSeries: true };
    expect((await game.service.voidAiFailure(input)).ok).toBe(true);
    // A lost answer may be requested again.
    expect((await game.service.voidAiFailure(input)).ok).toBe(true);
    const next = await game.service.startNextSeriesGame(
      game.created.matchId,
      game.seat,
    );
    if ("error" in next) throw new Error(next.error.code);
    expect(next).toMatchObject({
      hostSide: "runner",
      mode: "human_runner_vs_corp_ai",
      matchStatus: "active",
      seriesGame: { gameNumber: 1, gamesPlanned: 2 },
    });
    const [voided, replay] = [
      await game.record(),
      await game.record(next.matchId),
    ];
    expect(voided.match.series).toMatchObject({
      status: "between_games",
      results: [],
      nextMatchId: next.matchId,
    });
    expect(replay.match.series).toMatchObject({
      seriesId: voided.match.series!.seriesId,
      runnerPlayer: voided.match.series!.runnerPlayer,
      corpPlayer: voided.match.series!.corpPlayer,
      results: [],
    });
    expect(replay.gameState.seed).not.toBe(voided.gameState.seed);
  });

  it("can still end the series after its game was voided", async () => {
    const game = await blockedGame(true);
    await game.advance();
    await game.service.voidAiFailure({ ...game.seat, continueSeries: true });
    expect(
      (
        await game.service.voidAiFailure({
          ...game.seat,
          continueSeries: false,
        })
      ).ok,
    ).toBe(true);
    const stored = await game.record();
    expect(stored.match.series).toMatchObject({
      status: "abandoned",
      results: [],
    });
    expect(
      await game.service.startNextSeriesGame(game.created.matchId, game.seat),
    ).toHaveProperty("error");
  });

  async function startReportingGame() {
    const game = await blockedGame(false);
    const post = vi.fn(async (_draft: { title: string; body: string }) => 61);
    const handle = createNetgridHttpServer(game.service, {
      deploymentConfig: loadDeploymentConfig({
        NETGRID_ALLOWED_ORIGINS: "http://127.0.0.1:3100",
      } as NodeJS.ProcessEnv),
      maintenanceAuth: new MaintenanceAuthService(
        new InMemoryMaintenanceCredentialStore(),
      ),
      issueReporter: new IssueReporter(":memory:", "12", post),
    });
    cleanup.push(() => handle.close());
    handle.server.listen(0, "127.0.0.1");
    await once(handle.server, "listening");
    const address = handle.server.address();
    if (!address || typeof address === "string") throw new Error("address");
    await handle.realtime.refreshDueHumanAiPresence();
    return { game, post, address };
  }

  it("includes the failed match in an HTTP AI ticket without private diagnostics", async () => {
    const { game, post, address } = await startReportingGame();
    const { matchId, side, sessionToken } = game.seat;
    const connected = await game.service.setConnected(matchId, side, sessionToken, true);
    expect(connected).not.toHaveProperty("error");
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/matches/${game.created.matchId}/ai-advance`,
      {
        method: "POST",
        headers: {
          origin: "http://127.0.0.1:3100",
          "content-type": "application/json",
          authorization: "Bearer " + game.created.hostSessionToken,
        },
        body: JSON.stringify({ side: "runner", mode: "single_step" }),
      },
    );
    expect(response.status).toBe(409);
    await expect.poll(() => post.mock.calls.length).toBe(1);
    const body = post.mock.calls[0]![0].body;
    expect(body.split("\n")).toContain("Partie: " + game.created.matchId);
    expect(body).not.toContain(game.created.hostSessionToken);
    expect(body).not.toContain("PRIVATE_");
  });

  it("tells the player over the connection which ticket was created", async () => {
    const { game, post, address } = await startReportingGame();
    const socket = new WebSocket(`ws://127.0.0.1:${address.port}/ws`, {
      origin: "http://127.0.0.1:3100",
    });
    cleanup.push(() => socket.terminate());
    const frames: ApiServerWireMessage[] = [];
    socket.on("message", (raw) =>
      frames.push(JSON.parse(raw.toString()) as ApiServerWireMessage),
    );
    await once(socket, "open");
    socket.send(JSON.stringify({ type: "join_match", payload: game.seat }));
    await expect
      .poll(() => frames.some(({ type }) => type === "match_joined"))
      .toBe(true);
    const reports = () =>
      frames.flatMap((frame) =>
        frame.type === "ai_failure" ? [frame.payload.report] : [],
      );
    const send = () =>
      socket.send(
        JSON.stringify({
          type: "advance_ai",
          payload: { mode: "single_step" },
        }),
      );
    send();
    await expect
      .poll(reports)
      .toEqual([{ status: "sending" }, { status: "published", number: 61 }]);
    send();
    await expect
      .poll(() => reports().at(-1))
      .toEqual({ status: "duplicate", number: 61 });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]![0].body.split("\n")).toContain(
      "Partie: " + game.created.matchId,
    );
    expect(post.mock.calls[0]![0].body).not.toContain(
      game.created.hostSessionToken,
    );
    expect(post.mock.calls[0]![0].body).toMatch(/Fehlerstelle: [a-f0-9]{8}/);
    expect(JSON.stringify([post.mock.calls, frames])).not.toContain("PRIVATE_");

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/matches/${game.created.matchId}/ai-void`,
      {
        method: "POST",
        headers: {
          origin: "http://127.0.0.1:3100",
          "content-type": "application/json",
        },
        body: JSON.stringify(game.seat),
      },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      actorPayload: { matchStatus: "cancelled" },
    });
  });
});

describe("AI failure site", () => {
  const first = () => new Error("card 1");
  const second = () => new Error("card 1");

  it("separates code positions but ignores the message", () => {
    const raise = (text: string) => Error(text);
    const [a, b] = ["card 1", "card 2"].map((text) => raise(text));
    expect(aiFailureSite(a)).toBe(aiFailureSite(b));
    expect(aiFailureSite(first())).not.toBe(aiFailureSite(second()));
  });

  it("keeps the position when a worker transfers the error", () => {
    const error = first();
    expect(aiFailureSite(transferableAiDecisionError(error))).toBe(
      aiFailureSite(error),
    );
  });
});
