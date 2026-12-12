import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { describe, expect, it } from "vitest";

import fundExposedRemoteJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c10-01-fund-exposed-remote-seed003-d117.json";
import safeLowCreditAdvanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c10-02-safe-low-credit-advance-seed004-d120.json";
import safeAdvanceControlJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c5-01-advance-over-passive-support-seed002-d177.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("Rent-I-Con versus CODE ROT cycle-ten remediation checkpoints", () => {
  it.each([
    [
      "funds the first exact Corporate Coup score parent instead of drawing redundant ICE",
      fundExposedRemoteJson,
      true,
      "P3",
    ],
    [
      "converts exact burst economy before the reused Corporate Coup defense draw",
      safeAdvanceControlJson,
      false,
      "P4",
    ],
    [
      "converts exact burst economy before the second Corporate Coup defense draw",
      safeLowCreditAdvanceJson,
      true,
      "P3",
    ],
  ] as const)(
    "%s",
    (_label, json, expectsDelegation, expectedPriorityClass) => {
      const checkpoint = structuredClone(
        json,
      ) as unknown as AiDecisionCheckpointV1;
      const result = runAiDecisionCheckpoint(checkpoint);

      expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
      expect(result.decision?.evidence).toContain(
        `plan_priority_class:${expectedPriorityClass}`,
      );
      const state = checkpoint.engine.testOnlyGameState;
      state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
      const action = result.selectedAction!;
      const basic = json === fundExposedRemoteJson;
      const gain = basic ? 1 : 3;
      expect(action.costs).toEqual(
        basic ? [{ clicks: 1 }] : [{ clicks: 1, credits: 0 }],
      );
      expect(action.payload?.gainCreditsAmount).toBe(gain);
      const after = applyNativeDecision(state, "corp", result.decision!);
      expect(after.corp.clicks).toBe(state.corp.clicks - 1);
      expect(after.corp.credits).toBe(state.corp.credits + gain);
      if (basic) expect(action.source).toBe("basic_action");
      else {
        expect(state.corp.hq).toContain(action.source);
        expect(after.cardInstances[action.source!]!.zone.zone).toBe("archives");
      }
      if (expectsDelegation) {
        const { root, executor, plan } = expectCurrentPlanBinding(
          result.input,
          result.decision!,
          {
            root: "corp.score_agenda",
            executor: "corp.economy",
          },
        );
        expect(plan.priority?.delegatedFromPlanInstanceId).toBe(
          root.instanceId,
        );
        expect(plan.priority?.parentNeedId).toBeDefined();
        expect(executor.parentNeedId).toBe(plan.priority!.parentNeedId);
        const signal = (root.moduleState as ScoreState).signal;
        const remote = state.corp.servers.find((s) => s.id === "r1")!;
        expect(signal).toMatchObject({
          agendaDefinitionId: 405,
          serverId: remote.id,
          phase: "advance_agenda",
          fundingGap: basic ? 4 : 2,
        });
        expect(remote.root).toContain(signal.agendaInstanceId);
        expect(
          state.cardInstances[signal.agendaInstanceId!]!.definitionId,
        ).toBe(405);
      } else {
        const { root, executor } = expectCurrentPlanBinding(
          result.input,
          result.decision!,
          {
            root: "corp.economy",
            target: { kind: "card", id: action.source! },
          },
        );
        expect(root.instanceId).toBe(executor.instanceId);
      }
    },
  );
});
