import { afterEach, describe, expect, it } from "vitest";
import resolvedFutureDamageJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-c41a-085-resolved-future-encounter-damage.json";
import { runnerFutureEncounterDamageJackOutAssessment } from "../../runner-damage-threat-assessment";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  nativeCheckpointPosition,
  currentNativeDecision,
  applyNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);
describe("match c41a runner resolved future damage decision checkpoint", () => {
  it("jacks out under the existing remote contest plan after the source resolves", () => {
    const p = nativeCheckpointPosition(resolvedFutureDamageJson);
    const run = p.state.run!;
    const damage = run.nextEncounterFatalDamage!;
    expect(damage).toBeGreaterThan(0);
    expect(run.nextEncounterFatalDamageSourceDefinitionId).toBe(
      p.state.cardInstances[run.lastPassedIceId!]!.definitionId,
    );
    expect(p.state.runner.grip.length - damage).toBeGreaterThanOrEqual(0);
    const risk = runnerFutureEncounterDamageJackOutAssessment(p.input)!;
    expect(risk).toMatchObject({
      projectedDamage: damage,
      sourceDefinitionId: run.nextEncounterFatalDamageSourceDefinitionId,
      handCount: p.state.runner.grip.length,
      projectedHandAfterDamage: p.state.runner.grip.length - damage,
    });
    expect(risk.projectedHandAfterDamage).toBeLessThan(risk.requiredHandFloor);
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
    expect(result.plan.assessmentEvidenceCodes).toContain(risk.evidenceCode);
    const after = applyNativeDecision(p.state, "runner", result.decision);
    expect(after.run).toBeFalsy();
    expect(after.runner.grip).toEqual(p.state.runner.grip);
    expect(after.runner.credits).toBe(p.state.runner.credits);
    expectNativeReplay(p.state, after);
  });
  it.each([-1, 0])(
    "revalidates the actual damage hand floor at offset %s",
    (offset) => {
      const base = nativeCheckpointPosition(resolvedFutureDamageJson);
      const risk = runnerFutureEncounterDamageJackOutAssessment(base.input)!;
      expect(risk).toBeDefined();
      const handSize = risk.projectedDamage + risk.requiredHandFloor + offset;
      const p = nativeCheckpointPosition(resolvedFutureDamageJson, (state) => {
        while (state.runner.grip.length < handSize) {
          const id = state.runner.stack.at(-1)!;
          if (!id)
            throw Error("Missing physical card for the hand-floor control");
          removeFromAllZones(state, id);
          state.runner.grip.push(id);
          state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
        }
      });
      expect(p.input.playerView.own.gripOrHq).toHaveLength(handSize);
      expect(p.state.run!.nextEncounterFatalDamage).toBe(
        base.state.run!.nextEncounterFatalDamage,
      );
      const current = runnerFutureEncounterDamageJackOutAssessment(p.input);
      if (offset < 0) {
        expect(current).toMatchObject({
          projectedHandAfterDamage: risk.requiredHandFloor - 1,
          requiredHandFloor: risk.requiredHandFloor,
        });
      } else expect(current).toBeUndefined();
      // Releasing this one need does not erase the next ICE's independent damage.
      const result = currentNativeDecision(p.input);
      expect(
        result.plan.assessmentEvidenceCodes.some((e) =>
          e.startsWith("runner_future_encounter_damage_requires_jack_out|"),
        ),
      ).toBe(offset < 0);
      const after = applyNativeDecision(p.state, "runner", result.decision);
      expectNativeReplay(p.state, after);
    },
  );
});
