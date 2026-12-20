import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyFullExit } from "./corp-linear-full-exit.mts";
const finished = {
  terminationKind: "game_result",
  winner: "corp",
  replayOk: true,
  replayErrors: [],
  errors: [],
} as const;
test("only a regular replay-valid game supplies a winner", () => {
  assert.deepEqual(classifyFullExit(finished), {
    termination: "game_result",
    replay: true,
    winner: "corp",
    error: null,
  });
  assert.deepEqual(
    classifyFullExit({ ...finished, terminationKind: "action_limit" }),
    {
      termination: "action_limit",
      replay: true,
      winner: null,
      error: null,
    },
  );
  assert.deepEqual(
    classifyFullExit({
      ...finished,
      runtimeFailures: [{ code: "missing_plan_module_coverage" }],
    }),
    {
      termination: "runtime_failure",
      replay: true,
      winner: null,
      error: "missing_plan_module_coverage",
    },
  );
  assert.deepEqual(
    classifyFullExit({ ...finished, replayErrors: ["invalid"] }),
    {
      termination: "replay_failure",
      replay: false,
      winner: null,
      error: "replay_failure",
    },
  );
  assert.throws(
    () => classifyFullExit({ ...finished, winner: "action_limit_reached" }),
    /corp_linear_full:bad_winner/,
  );
});
