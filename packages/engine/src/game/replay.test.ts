import type { ApplyActionOptions, GameEvent, GameState, PlayerAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  replayEvents as engineReplayEvents,
} from "../index";
import { assertSafeEventPayloadForSurface } from "./view/surface-policy";
import { createGame } from "./create-game";
import { hashState } from "./hash";
import { buildReplayEvents, replayGameEvents, type ReplayHost } from "./replay";

describe("game replay facade", () => {
  it.each([
    ["keep", "keep"],
    ["keep", "mulligan"],
    ["mulligan", "keep"],
    ["mulligan", "mulligan"],
  ] as const)("replays both mulligan decisions (%s, %s)", (runner, corp) => {
    const initial = createGame({ seed: "setup-choice-replay" });
    let state = initial;
    for (const side of ["runner", "corp"] as const) {
      const other = side === "runner" ? "corp" : "runner";
      const choiceId = `setup_mulligan_${side}_${state.stateVersion}`;
      expect(state.pendingChoice).toMatchObject({
        choiceId,
        side,
        stateVersion: state.stateVersion,
        visibility: "hidden_info_barrier",
      });
      expect(getPlayerView(state, side).pendingChoice?.options.map((o) => o.id))
        .toEqual(["keep", "mulligan"]);
      expect(getPlayerView(state, other).pendingChoice).toBeUndefined();
      expect(getLegalActions(state, other)).toHaveLength(0);
      const [action] = getLegalActions(state, side);
      expect(action?.type).toBe("resolve_choice");
      const request = {
        ...replayAction(state, side, action!.actionId),
        selectedChoices: {
          choiceId,
          selectedOptionIds: [side === "runner" ? runner : corp],
        },
      };
      const before = hashState(state);
      const stale = applyAction(state, {
        ...request,
        clientKnownStateVersion: state.stateVersion - 1,
      });
      expect(stale.ok).toBe(false);
      expect(hashState(state)).toBe(before);
      const result = applyAction(state, request);
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
      expect(state.eventLog.at(-1)?.visibilityClass).toBe("hidden_info_barrier");
    }
    expect(state.setup?.resolved).toEqual({ runner, corp });
    expect(state.timingPoint).toBe("corp_draw.mandatory_draw");
    const replay = engineReplayEvents(initial, state.eventLog);
    expect(replay.ok).toBe(true);
    expect(replay.state.randomDrawRecords).toEqual(state.randomDrawRecords);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("replays the server random stream through deal and mulligan with identical hashes", () => {
    const config = {
      seed: "ab".repeat(32),
      randomAlgorithm: "hmac-sha256-v1" as const,
    };
    const initial = createGame(config);
    // Reference vector from node:crypto HMAC over ["hmac-sha256-v1","engine",[1],0].
    expect(initial.randomDrawRecords[0]?.value).toBe(0.11853929717577538);
    expect(createGame({ seed: config.seed }).randomDrawRecords).not.toEqual(
      initial.randomDrawRecords,
    );
    const action = getLegalActions(initial, "runner").find(
      (item) => item.type === "resolve_choice",
    )!;
    const result = applyAction(initial, {
      ...replayAction(initial, "runner", action.actionId),
      selectedChoices: {
        choiceId: initial.pendingChoice!.choiceId,
        selectedOptionIds: ["mulligan"],
      },
    });
    if (!result.ok) throw Error(result.error.message);
    const replay = engineReplayEvents(
      createGame(config),
      result.state.eventLog,
    );
    expect(replay.ok).toBe(true);
    expect(replay.state.randomCounter).toBeGreaterThan(initial.randomCounter);
    expect(replay.state.randomCounter).toBe(
      result.state.randomDrawRecords.length,
    );
    expect(replay.state.randomDrawRecords).toEqual(
      result.state.randomDrawRecords,
    );
    expect(hashState(replay.state)).toBe(result.stateHash);
    expect(() => createGame({ ...config, seed: "invalid" })).toThrow(
      "invalid_match_random_source",
    );
  });

  it("replays the actual draw and credit gain with the same ordered end state", () => {
    const config = {
      seed: "arch-58-replay-real-action",
      setupMode: "completed" as const,
    };
    const initial = createGame(config);
    const mandatoryDraw = getLegalActions(initial, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!;
    const drawn = applyAction(
      initial,
      replayAction(initial, "corp", mandatoryDraw.actionId),
    );
    if (!drawn.ok) throw new Error(drawn.error.message);
    const gainCredit = getLegalActions(drawn.state, "corp").find(
      (action) => action.type === "gain_credit",
    )!;
    const gained = applyAction(
      drawn.state,
      replayAction(drawn.state, "corp", gainCredit.actionId),
    );
    if (!gained.ok) throw new Error(gained.error.message);

    // Independent game-rule expectations, not a second invocation of replay.
    expect(gained.state.corp.hq).toEqual([
      ...initial.corp.hq,
      initial.corp.rd[0],
    ]);
    expect(gained.state.corp.rd).toEqual(initial.corp.rd.slice(1));
    expect(gained.state.corp.credits).toBe(initial.corp.credits + 1);
    expect(gained.state.corp.clicks).toBe(drawn.state.corp.clicks - 1);

    const events = gained.state.eventLog;
    const checks: Array<{ eventId: number; ok: boolean }> = [];
    const replay = replayGameEvents(createGame(config), events, {
      onEventChecked: ({ eventId, ok }) => checks.push({ eventId, ok }),
    });
    expect(checks).toEqual(
      events.map(({ eventId }) => ({ eventId, ok: true })),
    );
    expect(replay.ok).toBe(true);
    expect(replay.state.corp).toEqual(gained.state.corp);
    expect(replay.state.runner).toEqual(gained.state.runner);
    expect(replay.state.randomDrawRecords).toEqual(
      gained.state.randomDrawRecords,
    );
    expect(replay.state.stateVersion).toBe(gained.state.stateVersion);
    expect(replay.actualFinalStateHash).toBe(gained.stateHash);
    expect(hashState(replay.state)).toBe(gained.stateHash);
    expect(
      engineReplayEvents(initial, [drawn.event, gained.event])
        .actualFinalStateHash,
    ).toBe(gained.stateHash);

    // A real, correctly encoded checkpoint of the previous action is not the
    // checkpoint of this action. Fail at gain and retain exactly the draw.
    const mismatched = replayGameEvents(createGame(config), [
      ...events.slice(0, -1),
      { ...gained.event, stateHashAfter: drawn.stateHash },
    ]);
    expect(mismatched.ok).toBe(false);
    expect(mismatched.errors).toEqual([
      `StateHash mismatch at ${gained.event.eventId}.`,
    ]);
    expect(mismatched.state.corp).toEqual(drawn.state.corp);
    expect(mismatched.actualFinalStateHash).toBe(drawn.stateHash);
  });

  it("rejects a wrong state hash in the creation event", () => {
    const initial = createGame({ seed: "replay-creation-hash" });
    const creation = initial.eventLog[0]!;
    const replay = replayGameEvents(initial, [
      { ...creation, stateHashAfter: "wrong-hash" },
    ]);

    expect(replay.ok).toBe(false);
    expect(replay.errors).toEqual(["StateHash mismatch at 1."]);
    expect(replay.actualFinalStateHash).toBe(creation.stateHashAfter);
  });

  it.each(["duplicate creation", "wrong event type"] as const)(
    "rejects %s in a replay of a successful action",
    (defect) => {
      const initial = createGame({
        seed: "replay-invalid-journal",
        setupMode: "completed",
      });
      const draw = getLegalActions(initial, "corp").find(
        (action) => action.type === "mandatory_draw",
      )!;
      const result = applyAction(
        initial,
        replayAction(initial, "corp", draw.actionId),
      );
      if (!result.ok) throw new Error(result.error.message);

      const creation = initial.eventLog[0]!;
      const duplicateCreation = defect === "duplicate creation";
      const events = duplicateCreation
        ? [...result.state.eventLog, creation]
        : [creation, { ...result.event, type: "end_turn" }];
      const replay = replayGameEvents(initial, events);

      expect(replay.ok).toBe(false);
      expect(replay.errors).toEqual([
        duplicateCreation
          ? "Unexpected game creation at event 1."
          : "Event type mismatch at 2.",
      ]);
      expect(replay.state.stateVersion).toBe(duplicateCreation ? 1 : 0);
    },
  );

  it("uses the configured ReplayHost action application in event order", () => {
    const initial = createGame({
      seed: "arch-58-replay-host-order",
      setupMode: "completed",
    });
    const action1 = replayAction(initial, "corp", "arch_58_action_1");
    const state1 = nextReplayState(initial, 1);
    const action2 = replayAction(state1, "corp", "arch_58_action_2");
    const state2 = nextReplayState(state1, 2);
    const calls: PlayerAction[] = [];
    const options: ApplyActionOptions[] = [];
    const host: ReplayHost = {
      actions: {
        applyAction: (_state, action, actionOptions) => {
          calls.push(action);
          options.push(actionOptions);
          const state = calls.length === 1 ? state1 : state2;
          return {
            ok: true,
            state,
            event: replayEvent(action, state),
            publicEvents: [],
            stateHash: hashState(state),
          };
        },
      },
    };

    const replay = buildReplayEvents(host, initial, [
      replayEvent(action1, state1),
      replayEvent(action2, state2),
    ]);

    expect(replay.ok).toBe(true);
    expect(calls).toEqual([action1, action2]);
    expect(options).toEqual([
      { publicEventsMode: "latest" },
      { publicEventsMode: "latest" },
    ]);
    expect(replay.actualFinalStateHash).toBe(hashState(state2));
  });

  it("rejects malformed replay action payloads", () => {
    const initial = createGame({
      seed: "arch-58-replay-invalid-payload",
      setupMode: "completed",
    });
    const event: GameEvent = {
      eventId: 2,
      type: "test_invalid_replay_payload",
      stateVersionBefore: 0,
      stateVersionAfter: 1,
      stateHashAfter: hashState(initial),
      publicPayload: { actor: "corp" },
      privatePayload: { corp: { action: { actionId: "missing_fields" } } },
    };

    const replay = replayGameEvents(initial, [event]);

    expect(replay.ok).toBe(false);
    expect(replay.errors).toEqual([
      "Event 2 has no replayable action.",
    ]);
  });

  it("rejects a private replay action bound to a different actor", () => {
    const initial = createGame({ seed: "replay-actor-mismatch" });
    const action = replayAction(initial, "corp", "unused");
    const event = {
      ...replayEvent(action, nextReplayState(initial, 1)),
      publicPayload: { actor: "runner" as const },
      privatePayload: { runner: { action } },
    };

    const replay = replayGameEvents(initial, [event]);

    expect(replay.ok).toBe(false);
    expect(replay.errors).toEqual(["Actor mismatch at event 2."]);
    expect(replay.state.stateVersion).toBe(initial.stateVersion);
  });

  it("rejects events whose ID does not match the state version", () => {
    const initial = createGame({
      seed: "replay-invalid-match-event-id",
      setupMode: "completed",
    });
    const event = replayEvent(
      replayAction(initial, "corp", "unused"),
      nextReplayState(initial, 1),
    );
    for (const invalidId of ["2", 0, 3]) {
      const replay = replayGameEvents(initial, [
        { ...event, eventId: invalidId } as GameEvent,
      ]);
      expect(replay.ok).toBe(false);
      expect(replay.errors).toEqual([
        "Invalid match event ID at state version 1.",
      ]);
    }
  });

  it("rejects a journal entry whose transition starts at a different state version", () => {
    const initial = createGame({ seed: "replay-invalid-transition", setupMode: "completed" });
    const draw = getLegalActions(initial, "corp").find((action) => action.type === "mandatory_draw")!;
    const result = applyAction(initial, replayAction(initial, "corp", draw.actionId));
    if (!result.ok) throw new Error(result.error.message);

    const replay = replayGameEvents(initial, [{ ...result.event, stateVersionBefore: 1 }]);

    expect(replay.ok).toBe(false);
    expect(replay.errors).toEqual(["Invalid state version transition at event 2."]);
    expect(replay.state.stateVersion).toBe(initial.stateVersion);
  });

  it("never falls back to direct action replay for an invalid randomized command", () => {
    const initial = createGame({
      seed: "arch-58-replay-invalid-randomized-command",
      setupMode: "completed",
    });
    const event: GameEvent = {
      eventId: 2,
      type: "test_invalid_randomized_replay_payload",
      stateVersionBefore: 0,
      stateVersionAfter: 1,
      stateHashAfter: hashState(initial),
      publicPayload: { actor: "corp" },
      privatePayload: {
        corp: {
          action: {
            kind: "engine_randomized_ice_install_selection",
            matchId: initial.matchId,
            side: "corp",
            actionId: "must_not_fall_back",
            clientKnownStateVersion: initial.stateVersion,
            quote: { complete: false },
          },
        },
      },
    };

    const replay = replayGameEvents(initial, [event]);

    expect(replay.ok).toBe(false);
    expect(replay.errors).toEqual([
      "Event 2 has no replayable action.",
    ]);
  });

  it("keeps invalid replay action failure behavior stable", () => {
    const initial = createGame({
      seed: "arch-58-replay-stale-action",
      setupMode: "completed",
    });
    const action = replayAction(initial, "corp", "arch_58_unknown_action");
    const event = replayEvent(action, nextReplayState(initial, 1));

    const replay = replayGameEvents(initial, [event]);

    expect(replay.ok).toBe(false);
    expect(replay.errors).toEqual([
      "Replay failed at 2: ERR_UNKNOWN_ACTION",
    ]);
  });

  it("audits public replay fields separately from deterministic reconstruction", () => {
    const initial = createGame({
      seed: "arch-58-replay-hidden-payload",
      setupMode: "completed",
    });
    const draw = getLegalActions(initial, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!;
    const result = applyAction(initial, replayAction(initial, "corp", draw.actionId));
    if (!result.ok) throw new Error(result.error.message);
    const event = {
      ...result.event,
      publicPayload: { ...result.event.publicPayload, hqCardIds: "secret_card" },
    };

    expect(() =>
      assertSafeEventPayloadForSurface(event.publicPayload, "replay_public"),
    ).toThrow(/hidden card data/);
    const replay = replayGameEvents(initial, [event]);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(result.stateHash);
  });
});

function replayAction(
  state: GameState,
  side: "corp" | "runner",
  actionId: string,
): PlayerAction {
  return {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
  };
}

function nextReplayState(state: GameState, version: number): GameState {
  return {
    ...structuredClone(state),
    stateVersion: version,
  };
}

function replayEvent(
  action: PlayerAction,
  stateAfter: GameState,
): GameEvent {
  return {
    eventId: stateAfter.stateVersion + 1,
    type: "test_replay_action",
    stateVersionBefore: Math.max(0, stateAfter.stateVersion - 1),
    stateVersionAfter: stateAfter.stateVersion,
    stateHashAfter: hashState(stateAfter),
    publicPayload: { actor: action.side },
    privatePayload: { [action.side]: { action } },
  };
}
