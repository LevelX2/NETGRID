import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import type { DevelopmentState } from "../../runner/hand-development/development-types";
import { describe, expect, it } from "vitest";
import { hashGameState } from "@netgrid/engine";

import noNeedSearchJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c7-01-no-need-search-seed001-d122.json";
import unrezzableMatchpointIceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c7-02-unrezzable-matchpoint-ice-seed002-d404.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

const FIXTURES = [
  [
    "installs currently available restricted run income before funding setup",
    noNeedSearchJson,
  ],
  [
    "advances the score agenda instead of installing unrezzable matchpoint ice",
    unrezzableMatchpointIceJson,
  ],
] as const;

describe("Rent-I-Con versus CODE ROT cycle-seven remediation checkpoints", () => {
  it.each(FIXTURES)("%s", (_label, checkpoint) => {
    const current = structuredClone(
      checkpoint,
    ) as unknown as AiDecisionCheckpointV1;
    const result = runAiDecisionCheckpoint(current);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const state = current.engine.testOnlyGameState;
    state.eventLog = structuredClone(current.engine.eventPrefix);
    const after = applyNativeDecision(state, current.actor, result.decision!);
    const source = result.selectedAction!.source!;
    if (checkpoint === noNeedSearchJson) {
      expect(state.cardInstances[source]!.definitionId).toBe(247);
      const { root, executor, action } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        {
          root: "runner.recurring_economy",
          target: { kind: "card", id: source },
        },
      );
      expect(root.instanceId).toBe(executor.instanceId);
      expect(action.costs).toEqual([{ clicks: 1, credits: 0 }]);
      expect(state.runner.grip).toContain(source);
      expect(after.runner.rig.programs).toContain(source);
      expect(after.runner.credits).toBe(state.runner.credits);
      expect(after.runner.clicks).toBe(state.runner.clicks - 1);
    } else {
      const { root, executor, action } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        { root: "corp.score_agenda" },
      );
      expect(root.instanceId).toBe(executor.instanceId);
      const signal = (root.moduleState as ScoreState).signal;
      expect(signal).toMatchObject({
        phase: "advance_agenda",
        agendaInstanceId: source,
        agendaDefinitionId: 63,
        serverId: "r1",
      });
      expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        source,
      );
      expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
      expect(after.corp.clicks).toBe(state.corp.clicks - 1);
      expect(after.corp.credits).toBe(state.corp.credits - 1);
      expect(after.cardInstances[source]!.advancementCounters).toBe(
        state.cardInstances[source]!.advancementCounters + 1,
      );
    }
  });

  it("retains the original setup funding when the free recurring source is unavailable", () => {
    const checkpoint = structuredClone(
      noNeedSearchJson,
    ) as unknown as AiDecisionCheckpointV1;
    const state = checkpoint.engine.testOnlyGameState;
    const recurring = state.runner.grip.filter(
      (id) => state.cardInstances[id]!.definitionId === 247,
    );
    expect(recurring).toHaveLength(1);
    const id = recurring[0]!;
    state.runner.grip = state.runner.grip.filter((cardId) => cardId !== id);
    state.runner.stack.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "stack" },
      faceup: false,
      rezzed: false,
    });
    checkpoint.source.kind = "synthetic_companion";
    checkpoint.engine.stateHash = hashGameState(state);
    checkpoint.expectation = {
      acceptableActions: [{ type: "gain_credit" }],
      planExecution: {
        acceptablePlanKinds: ["runner.economy"],
        acceptableCapabilities: ["gain_general_liquid_credits"],
      },
    };
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const { root, executor, plan, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.develop_board_and_hand",
        executor: "runner.economy",
      },
    );
    const cards = state.runner.grip.filter(
      (i) => state.cardInstances[i]!.definitionId === 388,
    );
    expect(cards).toHaveLength(1);
    const signal = (root.moduleState as DevelopmentState).signal;
    expect(signal).toMatchObject({
      developmentId: `card:${cards[0]}`,
      definitionId: 388,
      phase: "fund",
      fundingGap: 2,
    });
    expect(signal.supportNeedId).toBeDefined();
    expect(executor.parentNeedId).toBe(signal.supportNeedId);
    expect(signal.fundingRouteActionIds).toContain(action.actionId);
    expect(plan.assessmentEvidenceCodes).toContain(
      `runner_development_funding:${signal.developmentId}`,
    );
    expect(action).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    const after = applyNativeDecision(state, "runner", result.decision!);
    expect(after.runner.credits).toBe(state.runner.credits + 1);
    expect(after.runner.clicks).toBe(state.runner.clicks - 1);
  });
});
