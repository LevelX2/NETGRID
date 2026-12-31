import { playerActionFor } from "../test-fixtures/player-action";
import { mandatoryDrawLegalAction } from "../test-fixtures/mandatory-draw-legal-action";
import type { PlayerAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyAction as engineApplyAction, getLegalActions } from "../index";
import {
  applyAction,
  buildApplyAction,
  configureApplyActionCoreHost,
  type ApplyActionCoreHost,
} from "./apply-action";
import { createGame } from "./create-game";
import { spendCredits } from "./state/economy-mutation";
import { validateGameState } from "./validation";
import { hashState } from "./hash";
import { replayGameEvents } from "./replay";

describe("game apply-action core", () => {
  it("fails closed when the mandatory Corp draw is no longer offered", () => {
    const initial = createGame({ seed: "arch-61-missing-mandatory-draw", setupMode: "completed" });
    const result = engineApplyAction(initial, playerActionFor(initial, mandatoryDrawLegalAction(initial)));
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.message);
    expect(() => mandatoryDrawLegalAction(result.state)).toThrow("Missing mandatory draw action.");
  });

  it("matches the public Engine API for a simple Corp action", () => {
    const state = createGame({
      seed: "arch-61-apply-action-corp",
      setupMode: "completed",
    });
    const action = playerActionFor(state, mandatoryDrawLegalAction(state));

    const before = structuredClone(state);
    const stale = applyAction(state, { ...action, clientKnownStateVersion: state.stateVersion - 1 });
    expect(stale).toMatchObject({ ok: false, error: { code: "ERR_STALE_STATE" } });
    expect(stale.state).toEqual(before);
    expect(state).toEqual(before);

    const result = applyAction(state, action);
    expect(result).toEqual(engineApplyAction(state, action));
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.corp.hq).toEqual([...before.corp.hq, before.corp.rd[0]]);
    expect(result.state.corp.rd).toEqual(before.corp.rd.slice(1));
    expect(result.state.stateVersion).toBe(before.stateVersion + 1);
    expect(result.event.publicPayload).toMatchObject({ actionType: "mandatory_draw", actor: "corp" });
    expect(result.stateHash).toBe(hashState(result.state));
    expect(state).toEqual(before);
  });

  it("matches the public Engine API for a simple Runner action", () => {
    const state = createGame({
      seed: "arch-61-apply-action-runner",
      setupMode: "completed",
    });
    state.activeSide = "runner";
    state.timingPoint = "runner_action.main";
    state.runner.clicks = 4;
    const legalAction = getLegalActions(state, "runner").find(
      (action) => action.type === "gain_credit",
    );
    if (!legalAction) throw new Error("Missing Runner credit action.");
    const action = playerActionFor(state, legalAction);

    const before = structuredClone(state);
    const wrongSide = applyAction(state, { ...action, side: "corp" });
    expect(wrongSide).toMatchObject({ ok: false, error: { code: "ERR_WRONG_SIDE" } });
    expect(wrongSide.state).toEqual(before);
    const result = applyAction(state, action);
    expect(result).toEqual(engineApplyAction(state, action));
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.runner.credits).toBe(before.runner.credits + 1);
    expect(result.state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(result.state.corp).toEqual(before.corp);
    expect(result.state.stateVersion).toBe(before.stateVersion + 1);
    expect(state).toEqual(before);
  });

  it("uses the core host once and preserves EventLog, stateVersion and StateHash timing", () => {
    const state = createGame({
      seed: "arch-61-apply-action-host",
      setupMode: "completed",
    });
    const legalAction = mandatoryDrawLegalAction(state);
    const action = playerActionFor(state, legalAction);
    const calls: PlayerAction[] = [];
    const host: ApplyActionCoreHost = {
      actions: {
        performAction: (_state, _legalAction, playerAction) => {
          calls.push(playerAction);
        },
      },
    };

    const result = buildApplyAction(host, state, action, {
      publicEventsMode: "latest",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(calls).toEqual([action]);
    expect(result.state.stateVersion).toBe(state.stateVersion + 1);
    expect(result.state.eventLog).toHaveLength(state.eventLog.length + 1);
    expect(result.event.stateVersionBefore).toBe(state.stateVersion);
    expect(result.event.stateVersionAfter).toBe(state.stateVersion + 1);
    expect(result.event.stateHashAfter).toBe(result.stateHash);
    expect(result.publicEvents).toHaveLength(1);
    expect(result.publicEvents[0]).not.toHaveProperty("stateHashAfter");
    expect(result.publicEvents[0]).toEqual({
      eventId: result.event.eventId,
      type: result.event.type,
      stateVersionBefore: result.event.stateVersionBefore,
      stateVersionAfter: result.event.stateVersionAfter,
      turnSerial: 0,
      visibilityClass: result.event.visibilityClass,
      publicPayload: result.event.publicPayload,
    });
  });

  it("binds a nested PendingChoice to the state version produced by its parent action", () => {
    const state = createGame({
      seed: "nested-pending-choice-state-version",
      setupMode: "completed",
    });
    const action = playerActionFor(state, mandatoryDrawLegalAction(state));
    const result = buildApplyAction(
      {
        actions: {
          performAction: (next) => {
            next.pendingChoice = {
              choiceId: "nested_pending_choice",
              side: "runner",
              source: "setup.mulligan",
              kind: "select_option",
              prompt: "Nested Choice",
              options: [{ id: "ok", label: "OK" }],
              minSelections: 1,
              maxSelections: 1,
              stateVersion: next.stateVersion,
              visibility: "public",
            };
          },
        },
      },
      state,
      action,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.pendingChoice?.stateVersion).toBe(
      result.state.stateVersion,
    );
    expect(state.pendingChoice).toBeUndefined();
  });

  it("keeps invalid and stale action behavior stable", () => {
    const state = createGame({
      seed: "arch-61-apply-action-invalid",
      setupMode: "completed",
    });
    const unknownAction: PlayerAction = {
      matchId: state.matchId,
      side: "corp",
      actionId: "arch_61_unknown_action",
      clientKnownStateVersion: state.stateVersion,
    };
    const staleAction = {
      ...playerActionFor(state, mandatoryDrawLegalAction(state)),
      clientKnownStateVersion: state.stateVersion - 1,
    };

    expect(applyAction(state, unknownAction)).toEqual(
      engineApplyAction(state, unknownAction),
    );
    expect(applyAction(state, staleAction)).toEqual(
      engineApplyAction(state, staleAction),
    );
  });

  it("rejects foreign-match, stale, wrong-side and unknown actions before executing the host", () => {
    const state = createGame({
      seed: "arch-61-apply-action-rejection-order",
      setupMode: "completed",
    });
    const legalAction = mandatoryDrawLegalAction(state);
    const validAction = playerActionFor(state, legalAction);
    const before = structuredClone(state);
    const calls: PlayerAction[] = [];
    const host: ApplyActionCoreHost = {
      actions: {
        performAction: (_next, _legalAction, playerAction) => {
          calls.push(playerAction);
        },
      },
    };

    const cases: Array<{
      name: string;
      action: PlayerAction;
      errorCode:
        | "ERR_INVALID_TARGET"
        | "ERR_STALE_STATE"
        | "ERR_WRONG_SIDE"
        | "ERR_UNKNOWN_ACTION";
    }> = [
      {
        name: "foreign match",
        action: { ...validAction, matchId: `${state.matchId}_foreign` },
        errorCode: "ERR_INVALID_TARGET",
      },
      {
        name: "stale state",
        action: {
          ...validAction,
          clientKnownStateVersion: state.stateVersion - 1,
        },
        errorCode: "ERR_STALE_STATE",
      },
      {
        name: "wrong side",
        action: { ...validAction, side: "runner" },
        errorCode: "ERR_WRONG_SIDE",
      },
      {
        name: "unrecognized side",
        action: { ...validAction, side: "invalid" as PlayerAction["side"] },
        errorCode: "ERR_WRONG_SIDE",
      },
      {
        name: "unknown action",
        action: { ...validAction, actionId: "arch_61_unknown_action" },
        errorCode: "ERR_UNKNOWN_ACTION",
      },
    ];

    for (const testCase of cases) {
      const result = buildApplyAction(host, state, testCase.action);

      expect(result, testCase.name).toMatchObject({
        ok: false,
        error: { code: testCase.errorCode },
      });
      expect(result.state, testCase.name).toBe(state);
    }
    expect(calls).toEqual([]);
    expect(state).toEqual(before);
    expect(hashState(state)).toBe(hashState(before));
  });

  it("recomputes the legal-action window instead of trusting a matching version and action id", () => {
    const state = createGame({
      seed: "arch-61-apply-action-timing-revalidation",
      setupMode: "completed",
    });
    const action = playerActionFor(state, mandatoryDrawLegalAction(state));
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 3;
    const before = structuredClone(state);
    let hostCalled = false;

    const result = buildApplyAction(
      {
        actions: {
          performAction: () => {
            hostCalled = true;
          },
        },
      },
      state,
      action,
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: "ERR_UNKNOWN_ACTION" },
    });
    expect(hostCalled).toBe(false);
    expect(result.state).toBe(state);
    expect(state).toEqual(before);
  });

  it("rejects malformed choice payloads before executing the host", () => {
    const state = createGame({
      seed: "arch-61-apply-action-invalid-choice",
      setupMode: "completed",
    });
    state.pendingChoice = {
      choiceId: "arch_61_private_choice",
      side: "runner",
      source: "setup.mulligan",
      kind: "select_option",
      prompt: "ARCH-61 Private Choice",
      options: [{ id: "ok", label: "OK" }],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion,
      visibility: "hidden_info_barrier",
    };
    const legalAction = getLegalActions(state, "runner").find(
      (action) => action.type === "resolve_choice",
    );
    if (!legalAction) throw new Error("Missing resolve-choice action.");
    const before = structuredClone(state);
    let hostCalled = false;

    const result = buildApplyAction(
      {
        actions: {
          performAction: () => {
            hostCalled = true;
          },
        },
      },
      state,
      playerActionFor(state, legalAction),
    );

    expect(result).toMatchObject({
      ok: false,
      error: { code: "ERR_INVALID_CHOICE" },
    });
    expect(hostCalled).toBe(false);
    expect(result.state).toBe(state);
    expect(state).toEqual(before);
  });

  it("discards failed transitions when the host throws or a payment exceeds available credits", () => {
    const state = createGame({
      seed: "arch-61-apply-action-host-failures",
      setupMode: "completed",
    });
    const action = playerActionFor(state, mandatoryDrawLegalAction(state));
    const before = structuredClone(state);

    const thrown = buildApplyAction(
      {
        actions: {
          performAction: (next) => {
            next.corp.credits = -99;
            throw new Error("synthetic host failure");
          },
        },
      },
      state,
      action,
    );
    expect(thrown).toMatchObject({
      ok: false,
      error: {
        code: "ERR_INVALID_TARGET",
        message: "synthetic host failure",
      },
    });
    expect(thrown.state).toBe(state);
    expect(state).toEqual(before);

    const invalid = buildApplyAction(
      {
        actions: {
          performAction: (next) => {
            spendCredits(next, "corp", next.corp.credits + 1);
          },
        },
      },
      state,
      action,
    );
    expect(invalid).toMatchObject({
      ok: false,
      error: {
        code: "ERR_INVALID_TARGET",
        message: "Die Korp kann die Kosten nicht bezahlen.",
      },
    });
    expect(invalid.state).toBe(state);
    expect(state).toEqual(before);
    expect(hashState(state)).toBe(hashState(before));

    const corrupt = structuredClone(state);
    corrupt.corp.credits = -1;
    expect(validateGameState(corrupt).errors).toContain("Credits must not be negative.");
  });

  it("keeps PendingChoice validation and replay integration stable", () => {
    const state = createGame({
      seed: "arch-61-apply-action-choice",
    });
    const choice = state.pendingChoice;
    if (!choice) throw new Error("Missing setup choice.");
    const legalAction = getLegalActions(state, "runner").find(
      (action) => action.type === "resolve_choice",
    );
    expect(legalAction).toBeDefined();
    if (!legalAction) return;
    const action: PlayerAction = {
      ...playerActionFor(state, legalAction),
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["keep"],
      },
    };

    const result = applyAction(state, action);
    expect(result).toEqual(engineApplyAction(state, action));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.pendingChoice?.side).toBe("corp");
    const replay = replayGameEvents(state, [result.event]);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(result.stateHash);
  });

  it("throws clearly without a configured default host", () => {
    const state = createGame({
      seed: "arch-61-apply-action-unconfigured",
      setupMode: "completed",
    });
    const action = playerActionFor(state, mandatoryDrawLegalAction(state));
    const previousHost = configureApplyActionCoreHost(undefined);
    try {
      expect(() => applyAction(state, action)).toThrow(
        "ApplyActionCore-Host ist nicht initialisiert.",
      );
    } finally {
      configureApplyActionCoreHost(previousHost);
    }
  });
});
