import { CHRONICLE_START_SLOTS } from "@netgrid/shared";
import type {
  ExecutionFrame,
  GameState,
  FirstDamageDrawFrame,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  advanceExecutionStack,
  currentExecution,
  suspendExecution,
} from "./execution-stack";

function suspendedDraw(source: string): FirstDamageDrawFrame {
  return {
    kind: "first_damage_draw",
    chronicle: {
      originStateVersion: 2,
      startId: CHRONICLE_START_SLOTS.firstDamage,
      step: 0,
      lastReportedStateVersion: 2,
    },
    damageId: "damage.1.557",
    sourceCardId: source,
    sourceDefinitionId: 732,
    amount: 1,
    drawnCount: 1,
    drawSequenceId: 4,
  };
}

function waiting() {
  const state: Pick<GameState, "winner" | "executionStack"> = { winner: null };
  suspendExecution(state, {
    kind: "access_damage",
    sourceCardId: "trap",
    sourceDefinitionId: 557,
    damageId: "damage.1.557",
    step: "continue_effects",
    runId: 1,
    effectIndex: 0,
    damageStepIndex: 0,
    nextStepIndex: 1,
    paidCredits: 4,
    accessZone: "rd",
  });
  suspendExecution(state, suspendedDraw("pharmacy"));
  return state;
}

function unexpected(): never {
  throw Error("unexpected_execution");
}

it("waits at the top, survives serialization and returns to the immediate caller", () => {
  const state = waiting();
  advanceExecutionStack(state, {
    ready: (frame) => frame.kind === "access_damage",
    resume: unexpected,
    finishTerminal: unexpected,
  });
  expect(currentExecution(state)).toEqual(suspendedDraw("pharmacy"));
  const restored: typeof state = JSON.parse(JSON.stringify(state));
  const order: ExecutionFrame[] = [];
  advanceExecutionStack(restored, {
    ready: () => true,
    resume(frame) {
      order.push(frame);
    },
    finishTerminal: unexpected,
  });
  expect(order).toEqual([...state.executionStack!].reverse());
  expect(restored).not.toHaveProperty("executionStack");
  expect(state.executionStack).toHaveLength(2);
});

it("checks a newly opened window before its parent can continue", () => {
  const state = waiting();
  const order: string[] = [];
  let open = false;
  const driver = {
    ready: () => !open,
    resume(frame: ExecutionFrame) {
      if (frame.kind === "run_start_damage") throw Error("unexpected_marker");
      order.push(frame.sourceCardId);
      if (frame.sourceCardId === "pharmacy") {
        open = true;
        suspendExecution(state, suspendedDraw("next"));
      }
    },
    finishTerminal: unexpected,
  };
  advanceExecutionStack(state, driver);
  expect(order).toEqual(["pharmacy"]);
  expect(currentExecution(state)).toMatchObject({sourceCardId:"next"});
  open = false;
  advanceExecutionStack(state, driver);
  expect(order).toEqual(["pharmacy", "next", "trap"]);
  expect(state).not.toHaveProperty("executionStack");
});

it("retains the terminal result once and cancels all dependent work", () => {
  const state = waiting();
  const caller = state.executionStack![0]!;
  if (caller.kind !== "access_damage") throw Error("missing_caller");
  state.executionStack = [{ ...caller, step: "finish_damage" }];
  state.winner = "corp";
  const receipts: string[] = [];
  const driver = {
    ready: unexpected,
    resume: unexpected,
    finishTerminal(frame: ExecutionFrame) {
      if (frame.kind === "run_start_damage") throw Error("unexpected_marker");
      receipts.push(frame.sourceCardId);
    },
  };
  advanceExecutionStack(state, driver);
  advanceExecutionStack(state, driver);
  expect(receipts).toEqual(["trap"]);
  expect(state).not.toHaveProperty("executionStack");
  expect(() => suspendExecution(state, suspendedDraw("late"))).toThrow(
    "execution_after_game_end",
  );
});

it("does not publish damage again when the game ends in a nested reaction", () => {
  const state = waiting();
  advanceExecutionStack(state, {
    ready: () => true,
    resume(frame) {
      expect(frame.kind).toBe("first_damage_draw");
      state.winner = "corp";
    },
    finishTerminal: unexpected,
  });
  expect(state).not.toHaveProperty("executionStack");
});

it("propagates a binding error without executing a waiting parent", () => {
  const before = waiting();
  const work = structuredClone(before);
  const receipts: string[] = [];
  expect(() =>
    advanceExecutionStack(work, {
      ready: () => true,
      resume(frame) {
        if (frame.kind === "run_start_damage") throw Error("unexpected_marker");
        receipts.push(frame.sourceCardId);
        throw Error("invalid_child_binding");
      },
      finishTerminal: unexpected,
    }),
  ).toThrow("invalid_child_binding");
  expect(receipts).toEqual(["pharmacy"]);
  expect(before).toEqual(waiting());
});
