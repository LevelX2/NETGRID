import { afterEach, describe, expect, it } from "vitest";
import fullyBrokenFutureEffectJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-2c49-096-fully-broken-future-effect.json";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  runnerFutureEncounterDamageJackOutAssessment,
  runnerVisibleLethalIceDamageJackOutAssessment,
} from "../../runner-damage-threat-assessment";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import {
  nativeCheckpointPosition,
  currentNativeDecision,
  applyNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);
describe("match 2c49 runner fully broken future effect decision checkpoint", () => {
  it("ignores the fully broken future effect while the visible damage floor still aborts the route", () => {
    const p = nativeCheckpointPosition(fullyBrokenFutureEffectJson);
    const run = p.state.run!;
    expect(run.fullyBrokenIceIds).toContain(run.lastPassedIceId);
    expect(run.nextEncounterFatalDamage ?? 0).toBe(0);
    const next = currentRunRemainingIce(p.input).at(-1)!;
    expect(
      next.effectiveRunQuote?.subroutines.some(
        (s) =>
          s.type === "do_damage" && s.amount! >= p.state.runner.grip.length,
      ),
    ).toBe(true);
    expect(
      runnerFutureEncounterDamageJackOutAssessment(p.input),
    ).toBeUndefined();
    const visible = runnerVisibleLethalIceDamageJackOutAssessment(
      p.input,
      currentRunRemainingIce(p.input),
    )!;
    expect(visible).toBeDefined();
    expect(visible.projectedHandAfterDamage).toBeLessThan(
      visible.requiredHandFloor,
    );
    const result = currentNativeDecision(p.input);
    expect(result.action).toMatchObject({
      type: "jack_out",
      source: "game_rule",
      costs: [],
    });
    expect(p.input.legalActions.some((a) => a.type === "continue_run")).toBe(
      true,
    );
    expect(run.attackedServerId).toBe("r1");
    expect(result.root).toMatchObject({
      moduleId: "runner.contest_remote",
      target: { kind: "server", id: run.attackedServerId },
    });
    expect(result.plan.route?.capabilityId).toBe("convert_active_run_window");
    expect(result.executor?.moduleId).toBe("runner.convert_run_window");
    expect(result.executor?.parentInstanceId).toBe(result.root!.instanceId);
    expect(
      result.plan.assessmentEvidenceCodes.some((e) =>
        e.startsWith("runner_future_encounter_damage_requires_jack_out|"),
      ),
    ).toBe(false);
    const after = applyNativeDecision(p.state, "runner", result.decision);
    expect(after.run).toBeFalsy();
    expect(after.runner.grip).toEqual(p.state.runner.grip);
    expect(after.runner.credits).toBe(p.state.runner.credits);
    expectNativeReplay(p.state, after);
  });
});
