import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import fixture from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-411-run-boundary-d166.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { runnerFutureEncounterDamageJackOutAssessment } from "../../runner-damage-threat-assessment";

function capture() {
  return structuredClone(fixture) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
}

describe("meta 411 future damage belongs to the creating run", () => {
  it("continues the real event-started contest after bypassing the source", () => {
    const { input, runtime } = capture();
    expect(input.eventTail.at(-1)).toMatchObject({
      type: "play_event",
      stateVersionAfter: input.playerView.run!.runId,
      publicPayload: { cardDefinitionId: 306 },
    });
    expect(runnerFutureEncounterDamageJackOutAssessment(input)).toBeUndefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const result = chooseAiAction(input, { runnerTurnPlannerMode: "cutover" });
    const {
      root,
      executor,
      action: chosen,
      plan,
    } = expectCurrentPlanBinding(input, result, {
      root: "runner.contest_remote",
      target: { kind: "server", id: "r1" },
      executor: "runner.convert_run_window",
    });
    const run = input.playerView.run!;
    expect(run.attackedServerId).toBe("r1");
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      target: { kind: "window", id: "run:" + run.runId },
    });
    expect(plan).toMatchObject({
      selectedStep: { parentInstanceId: root.instanceId },
      route: { capabilityId: "convert_active_run_window" },
    });
    expect(run.phase).toBe("movement");
    expect(chosen).toMatchObject({
      type: "continue_run",
      source: "game_rule",
      costs: [],
      timingPoint: "run.jack_out_window",
    });
  });

  it.each([
    "start_run",
    "play_event",
    "activated_card_ability",
    "trigger_ability",
  ])("uses the Engine run identity for a %s origin", (type) => {
    const { input } = capture();
    for (const events of [input.eventTail, input.playerView.publicEvents]) {
      const origin = events.find(
        (e) => e.stateVersionAfter === input.playerView.run!.runId,
      )!;
      origin.type = type;
      origin.publicPayload!.actionType = type;
    }
    expect(runnerFutureEncounterDamageJackOutAssessment(input)).toBeUndefined();
  });

  it("does not let an unrelated event erase a current-run threat", () => {
    const { input } = capture();
    input.playerView.run!.runId = 1;
    expect(runnerFutureEncounterDamageJackOutAssessment(input)).toBeDefined();
  });

  it("still guards a source resolved after the new run started", () => {
    const { input } = capture();
    const original = input.eventTail.find(
      (e) =>
        e.type === "continue_run" &&
        e.publicPayload?.sourceDefinitionId === 454 &&
        e.publicPayload?.resolvedEffects?.some(
          (x) => x.kind === "resolve_subroutine",
        ),
    )!;
    const current = structuredClone(original);
    current.eventId = input.eventTail.at(-1)!.eventId + 1;
    current.stateVersionBefore = input.playerView.stateVersion;
    current.stateVersionAfter = current.stateVersionBefore + 1;
    input.playerView.stateVersion = current.stateVersionAfter;
    input.eventTail.push(current);
    expect(runnerFutureEncounterDamageJackOutAssessment(input)).toMatchObject({
      sourceDefinitionId: 454,
      projectedDamage: 3,
    });
  });
});
