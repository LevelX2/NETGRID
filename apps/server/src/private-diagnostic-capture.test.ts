import { hashState, replayEvents } from "@netgrid/engine";
import { describe, expect, it } from "vitest";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import {
  PrivateDiagnosticCaptureStore,
  PRIVATE_DIAGNOSTIC_CAPTURE_TTL_MS,
} from "./private-diagnostic-capture";

describe("private diagnostic capture", () => {
  it("authenticates the exact dialog position and freezes it without writing the game", async () => {
    const store = new InMemoryMatchStorage();
    const service = new MultiplayerService(store);
    const match = await service.createMatch({
      mode: "human_runner_vs_corp_ai",
      hostSide: "runner",
      seed: "diagnostic-seed-marker",
      displayName: "diagnostic-account-marker",
    });
    const before = (await store.load(match.matchId))!;
    const request = {
      matchId: match.matchId,
      side: "runner" as const,
      sessionToken: match.hostSessionToken,
      stateVersion: before.gameState.stateVersion,
      matchVersion: before.match.matchVersion,
      resolveAccountSlot: async () => "player_a" as const,
    };
    expect(
      await service.preparePrivateDiagnosticCapture({
        ...request,
        side: "corp",
      }),
    ).toBeUndefined();
    expect(
      await service.preparePrivateDiagnosticCapture({
        ...request,
        matchVersion: request.matchVersion + 1,
      }),
    ).toBeUndefined();
    expect(
      await service.preparePrivateDiagnosticCapture({
        ...request,
        resolveAccountSlot: async () => "player_b",
      }),
    ).toBeUndefined();
    const capture = await service.preparePrivateDiagnosticCapture(request);
    expect(capture?.slot).toBe("player_a");
    expect(capture?.game.expectedStateHash).toBe(hashState(before.gameState));
    expect(capture?.game.failedAttempt.source).toBe("missing");
    expect(capture?.game.decks.source).toBe("stored");
    expect(await store.load(match.matchId)).toEqual(before);
    const serialized = JSON.stringify(capture);
    expect(serialized).not.toContain("diagnostic-account-marker");
    expect(serialized).not.toContain(match.hostSessionToken);
    expect(serialized).toContain("diagnostic-seed-marker");
    expect(capture?.game.preErrorState.source).toBe("stored");
    if (capture?.game.preErrorState.source !== "stored")
      throw new Error("Missing bound state");
    capture.game.preErrorState.value.seed = "mutated-capture";
    const reference = capture.reference;
    const reread = await service.revalidatePrivateDiagnosticCapture({
      ...request,
      reference,
    });
    expect(JSON.stringify(reread)).not.toContain("mutated-capture");
    const joined = await service.setConnected(
      match.matchId,
      "runner",
      match.hostSessionToken,
      true,
    );
    expect(joined).not.toHaveProperty("error");
    expect(
      await service.revalidatePrivateDiagnosticCapture({
        ...request,
        reference,
      }),
    ).toBeDefined();
    const current = (await store.load(match.matchId))!;
    current.gameState.eventLog = [];
    await store.save(current);
    expect(
      await service.revalidatePrivateDiagnosticCapture({
        ...request,
        reference,
      }),
    ).toBeUndefined();
  });

  it("ties a genuine AI failure to an opaque reference without inserting a failed event", async () => {
    const store = new InMemoryMatchStorage();
    const service = new MultiplayerService(store, {
      chooseAiAction: () => {
        throw Object.assign(new Error("RAW-ERROR-SECRET-MARKER"), {
          code: "window_origin_missing",
        });
      },
    });
    const match = await service.createMatch({
      mode: "human_runner_vs_corp_ai",
      hostSide: "runner",
      seed: "private-ai-attempt-seed",
      aiPacingMode: "paced",
    });
    const initial = (await store.load(match.matchId))!;
    const legal = await import("@netgrid/engine").then(({ getLegalActions }) =>
      getLegalActions(initial.gameState, "runner").find(
        (action) => action.type === "resolve_choice",
      ),
    );
    expect(legal).toBeDefined();
    const keep = await service.submitAction({
      matchId: match.matchId,
      side: "runner",
      sessionToken: match.hostSessionToken,
      clientKnownStateVersion: initial.gameState.stateVersion,
      clientKnownMatchVersion: initial.match.matchVersion,
      idempotencyKey: "test-keep-runner-hand",
      actionId: legal!.actionId,
      selectedChoices: {
        choiceId: initial.gameState.pendingChoice!.choiceId,
        selectedOptionIds: ["keep"],
      },
    });
    expect(keep.ok).toBe(true);
    const before = (await store.load(match.matchId))!;
    const request = {
      matchId: match.matchId,
      side: "runner" as const,
      sessionToken: match.hostSessionToken,
      stateVersion: before.gameState.stateVersion,
      matchVersion: before.match.matchVersion,
    };
    const failed = await service.advanceAi({
      ...request,
      knownStateVersion: request.stateVersion,
      knownMatchVersion: request.matchVersion,
      mode: "single_step",
    });
    expect(failed.ok).toBe(false);
    if (failed.ok) throw new Error("Expected recorded failure");
    const safeContext = service.privateDiagnosticFailureContext(
      match.matchId,
      failed.error.diagnosticCode,
    );
    expect(safeContext?.facts.errorClass).toBe("ai_decision_failed");
    expect(safeContext?.reference).toMatch(/^[a-f0-9-]{36}$/);
    expect(JSON.stringify(safeContext)).not.toContain(match.matchId);
    expect(JSON.stringify(safeContext)).not.toContain(
      "private-ai-attempt-seed",
    );
    const capture = await service.preparePrivateDiagnosticCapture(request);
    expect(capture?.reference).toBe(safeContext?.reference);
    expect(JSON.stringify(failed)).not.toContain("private-ai-attempt-seed");
    expect(JSON.stringify(failed)).not.toContain("RAW-ERROR-SECRET-MARKER");
    const restarted = new MultiplayerService(store);
    const recovered = await restarted.preparePrivateDiagnosticCapture({
      ...request,
      incidentReference: capture!.reference,
    });
    expect(recovered?.reference).toBe(capture?.reference);
    expect(recovered?.game.expectedStateHash).toBe(
      capture?.game.expectedStateHash,
    );
    expect(recovered?.game.failedAttempt).toEqual(capture?.game.failedAttempt);

    expect(capture?.game.failedAttempt).toMatchObject({
      source: "stored",
      value: {
        outcome: "failed",
        phase: "choose",
        code: "ai_decision_exception",
        error: { code: "window_origin_missing" },
      },
    });
    expect(capture?.game.aiDecision).toMatchObject({
      source: "stored",
      value: {
        inputSource: "stored",
        legalActions: { schemaVersion: "netgrid-historical-legal-actions-v1" },
      },
    });
    expect(JSON.stringify(capture?.game)).not.toContain(
      "RAW-ERROR-SECRET-MARKER",
    );
    const { initialState, replayPrefix, expectedStateHash } = capture!.game;
    expect(initialState.source).toBe("stored");
    expect(replayPrefix.source).toBe("reconstructed");
    expect(JSON.stringify(replayPrefix)).not.toContain("test-keep-runner-hand");
    if (initialState.source === "missing" || replayPrefix.source === "missing")
      throw new Error("Missing replay data");
    expect(replayEvents(initialState.value, replayPrefix.value)).toMatchObject({
      ok: true,
      actualFinalStateHash: expectedStateHash,
    });
    expect((await store.load(match.matchId))?.gameState.eventLog).toEqual(
      before.gameState.eventLog,
    );
  });

  it("marks incomplete history and expires private material without extending on reads", async () => {
    const store = new InMemoryMatchStorage();
    const service = new MultiplayerService(store);
    const match = await service.createMatch({
      mode: "human_runner_vs_corp_ai",
      hostSide: "runner",
    });
    const record = (await store.load(match.matchId))!;
    record.stateSnapshots = [];
    const rebuilt = new PrivateDiagnosticCaptureStore().capture(
      record,
      "runner",
      "2026-12-21T00:00:00.000Z",
    );
    expect(rebuilt?.game.initialState.source).toBe("reconstructed");
    record.gameState.eventLog = [];
    let now = 100;
    const captures = new PrivateDiagnosticCaptureStore(() => now);
    const snapshot = captures.capture(
      record,
      "runner",
      "2026-12-21T00:00:00.000Z",
    )!;
    expect(snapshot.game.replayPrefix.source).toBe("missing");
    expect(snapshot.game.initialState.source).toBe("missing");
    expect(
      captures.byReference(record, snapshot.reference),
    ).not.toBeUndefined();
    now += PRIVATE_DIAGNOSTIC_CAPTURE_TTL_MS;
    expect(captures.byReference(record, snapshot.reference)).toBeUndefined();
  });
});
