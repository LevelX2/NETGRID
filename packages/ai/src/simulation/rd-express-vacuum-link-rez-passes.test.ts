import { describe, expect, it } from "vitest";
import { simulateStandardGame } from "./rd-express.test-support";

describe("Manhunt pressure selfplay runtime regressions", () => {
  // A full 286-action budget with replay took 128.7 s on a busy CI runner.
  // Schedule it independently and keep the same horizon as the original case.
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
    expect(summary.replayErrors).toEqual([]);
    expect(summary.actions).toBeGreaterThan(0);
  }, 240_000);
});
