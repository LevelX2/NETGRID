import { describe, expect, it, vi } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  afterRunnerTurn,
  operation,
  runnerTurnAfterRun,
  submit,
  VISITOR_TRANSFER,
  visitorFixture,
} from "../../../../../tests/maintenance-window/visitor-transfer/fixture";

vi.mock(
  "../../../../../packages/cards/src/specs/maintenance-window/mw_c690_security-pays.card-spec",
  async (importOriginal) => {
    const { transferOperation } =
      await import("../../../../../tests/maintenance-window/visitor-transfer/test-operation");
    return transferOperation(await importOriginal());
  },
);

describe("synthetic conditional transfer: eligibility, payment and replay", () => {
  it.each(["successful", "aborted", "stopped"] as const)(
    "transfers exactly two credits after a %s run, consumes one action and replays",
    (outcome) => {
      let state = runnerTurnAfterRun(visitorFixture(), outcome);
      expect(state.runnerTurnFlags?.successfulRunThisTurn).toBe(
        outcome === "successful",
      );
      state = apply(state, "runner", (a) => a.type === "end_turn");
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
      expect(state.runnerTurnFlags?.runAttemptsLastTurn).toBe(1);
      expect(
        state.eventLog.some(
          (event) => event.publicPayload.actionType === "jack_out",
        ),
      ).toBe(outcome === "aborted");
      state.runner.credits = 2;
      const before = structuredClone(state);
      const action = operation(state)!;
      expect(action).toBeDefined();
      const result = submit(state, action);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
      expect([state.corp.credits, state.runner.credits]).toEqual([2, 0]);
      expect(state.corp.clicks).toBe(before.corp.clicks - 1);
      expect(state.corp.archives).toContain(action.source);
      expect(state.corp.hq).not.toContain(action.source);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.randomCounter).toBe(before.randomCounter);
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          actionType: "play_operation",
          cardDefinitionId: VISITOR_TRANSFER,
          resolvedEffects: expect.arrayContaining([
            expect.objectContaining({
              kind: "lose_credits",
              side: "runner",
              amount: 2,
              sourceDefinitionId: VISITOR_TRANSFER,
            }),
            expect.objectContaining({
              kind: "gain_credits",
              side: "corp",
              amount: 2,
              sourceDefinitionId: VISITOR_TRANSFER,
            }),
          ]),
        });
        expect(JSON.stringify(event.publicPayload)).not.toContain(
          "privatePayload",
        );
      }
      const runnerView = getPlayerView(state, "runner");
      expect(runnerView.opponent.handCount).toBe(state.corp.hq.length);
      for (const id of state.corp.hq)
        expect(JSON.stringify(runnerView)).not.toContain(
          `"instanceId":"${id}"`,
        );
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(state),
      });
    },
  );

  it("rejects before the first Runner turn, a turn without runs, and a run from an older turn", () => {
    const first = visitorFixture();
    expect(operation(first)).toBeUndefined();
    expect(operation(afterRunnerTurn(first, "none"))).toBeUndefined();
    let state = afterRunnerTurn(visitorFixture(), "successful");
    expect(operation(state)).toBeDefined();
    state = afterRunnerTurn(state, "none");
    expect(state.runnerTurnFlags?.runAttemptsLastTurn).toBe(0);
    expect(operation(state)).toBeUndefined();
  });

  it.each([0, 1, 2])(
    "uses the current Runner pool of %s, not its previous turn balance",
    (credits) => {
      const state = afterRunnerTurn(visitorFixture());
      expect(state.runner.credits).toBe(5);
      state.runner.credits = credits;
      expect(Boolean(operation(state))).toBe(credits >= 2);
      if (credits < 2) {
        const source = state.corp.hq.find(
          (id) => state.cardInstances[id]!.definitionId === VISITOR_TRANSFER,
        )!;
        const quotedState = structuredClone(state);
        quotedState.runner.credits = 2;
        const quoted = operation(quotedState)!;
        const before = hashState(state);
        expect(submit(state, quoted).ok).toBe(false);
        expect(state.corp.hq).toContain(source);
        expect(hashState(state)).toBe(before);
      }
    },
  );

  it("allows successive copies until the pool falls below two and rejects stale or forged actions atomically", () => {
    let state = afterRunnerTurn(visitorFixture());
    const before = structuredClone(state);
    const first = operation(state)!;
    for (const mutation of [
      { side: "runner" as const },
      { actionId: first.actionId + "-forged" },
      { clientKnownStateVersion: state.stateVersion - 1 },
    ]) {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: first.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...mutation,
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(hashState(before));
    }
    const originalVersion = state.stateVersion;
    for (const balances of [
      [2, 3],
      [4, 1],
    ]) {
      const played = submit(state, operation(state)!);
      if (!played.ok) throw new Error(played.error.message);
      state = played.state;
      expect([state.corp.credits, state.runner.credits]).toEqual(balances);
    }
    expect(state.corp.clicks).toBe(before.corp.clicks - 2);
    expect(operation(state)).toBeUndefined();
    const currentHash = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: first.actionId,
        clientKnownStateVersion: originalVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(currentHash);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: currentHash,
    });
  });

  it("does not allow the operation during the Runner turn", () => {
    const state = afterRunnerTurn(visitorFixture());
    const quoted = operation(state)!;
    const runnerTurn = apply(state, "corp", (a) => a.type === "end_turn");
    const before = hashState(runnerTurn);
    expect(submit(runnerTurn, quoted).ok).toBe(false);
    expect(
      getLegalActions(runnerTurn, "corp").some(
        (a) => a.type === "play_operation",
      ),
    ).toBe(false);
    expect(hashState(runnerTurn)).toBe(before);
  });
});
