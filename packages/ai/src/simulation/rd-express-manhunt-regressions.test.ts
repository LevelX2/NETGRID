import {
  simulateStandardGame,
  assertSimulation,
} from "./rd-express.test-support";
import { describe, expect, it } from "vitest";

describe("Manhunt pressure selfplay runtime regressions", () => {
  it.each([
    {
      label: "keeps Vacuum Link bound to the selected run continuation",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-07",
      maxActions: 65,
    },
    {
      label:
        "keeps Vacuum Link bound across approach, rez, and subroutine events",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-03",
      maxActions: 100,
    },
    {
      label:
        "keeps Vacuum Link bound when the run plan starts the run directly",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-08",
      maxActions: 205,
    },
  ])("$label", assertSimulation, 360_000);

  it("finishes the former Manhunt action-limit seed", () => {
    const summary = simulateStandardGame({
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "rd-express-corp-panel-05",
      maxActions: 1_000,
    });

    expect(summary.terminationKind).toBe("game_result");
    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.metrics.illegalActions).toBe(0);
    expect(summary.replayOk).toBe(true);
  }, 120_000);

  it("keeps a Vacuum Link continuation bound across every contiguous Corp rez pass", () => {
    const summary = simulateStandardGame({
      runnerDeckId: "standard_proteus_runner_breaker_lab_2026_05_25",
      corpDeckId: "standard_corp_manhunt_pressure_bureau",
      seed: "selfplay-014-54ad6e1cf68b6922230d1f4bc7d4bab0",
      maxActions: 286,
    });

    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.metrics.illegalActions).toBe(0);
    expect(summary.replayOk).toBe(true);
  }, 120_000);
});
