import { expect, it } from "vitest";
import { runnerEvaluationValues } from "./runner-turn-planner-values";

it("subtracts cleanup costs from existing development value", () => {
  expect(
    runnerEvaluationValues("runner.develop_board_and_hand", 1_800, -1_000),
  ).toEqual({ hand_quality: 800 });
  expect(
    runnerEvaluationValues("runner.economy", 1_800, -1_000),
  ).toEqual({ economy: 1_800, hand_quality: -1_000 });
});

it("keeps proven wins distinct from ordinary run progress", () => {
  for (const id of ["runner.secure_terminal_win", "runner.pressure_central", "runner.contest_remote"] as const) {
    expect(runnerEvaluationValues(id, 17, 0, true)).toEqual({ terminal_outcome: 17 });
    expect(runnerEvaluationValues(id, 17, 0, false)).toEqual({ agenda_progress: 17 });
  }
});
