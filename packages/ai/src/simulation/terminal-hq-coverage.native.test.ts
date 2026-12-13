import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { runnerCentralPressureCadence } from "../runner/central-pressure/central-pressure-signals";
import { panzerDecision, panzerPosition } from "./panzer-position.test-support";
import { prefix33 } from "./panzer-33.test-support";
afterEach(resetResidentPlanPortfolioMemory);

it("uses the idle repeat to seek coverage and still spends the final click on a winning chance", () => {
  const start = panzerPosition(prefix33, 141, "4dfd0900");
  const draw = panzerDecision(start, "runner");
  expect(
    runnerCentralPressureCadence(draw.input, "hq").previousHqAccess,
  ).toEqual({ informative: false, depth: 1 });
  expect(
    draw.input.legalActions.some(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  ).toBe(true);
  expect(draw.plan.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
  expect(draw.action.type).toBe("play_event");
  expect(draw.after.runner.stack.length).toBeLessThan(
    start.runner.stack.length,
  );
  expect(draw.after.runner.clicks).toBe(1);
  const last = panzerDecision(draw.after, "runner");
  expect(last.plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
  expect(last.action).toMatchObject({
    type: "start_run",
    payload: { serverId: "hq" },
  });
  expect(last.after.run?.attackedServerId).toBe("hq");
});

it.each([
  [131, "b8821902", undefined],
  [136, "74740194", true],
  [146, "17667d10", false],
] as const)(
  "retains a first, informative or last-click HQ attempt at %i",
  (version, hash, informative) => {
    const result = panzerDecision(
      panzerPosition(prefix33, version, hash),
      "runner",
    );
    expect(
      runnerCentralPressureCadence(result.input, "hq").previousHqAccess
        ?.informative,
    ).toBe(informative);
    expect(result.input.legalActions.some((a) => a.type === "draw_card")).toBe(
      true,
    );
    expect(result.plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
    expect(result.action).toMatchObject({
      type: "start_run",
      payload: { serverId: "hq" },
    });
    expect(result.after.run?.attackedServerId).toBe("hq");
  },
);
