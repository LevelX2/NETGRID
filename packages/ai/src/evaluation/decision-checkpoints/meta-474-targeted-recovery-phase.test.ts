import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [3, 55, 54, "breaker_code_gate"],
  [36, 109, 108, "breaker_sentry"],
] as const)(
  "keeps targeted recovery in its actual draw phase at original game %i decision %i",
  (game, decisionIndex, stateVersion, requiredRole) => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-474-r2-g${game}-current-d${decisionIndex}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    ) as {
      provenance: string;
      actor: string;
      stateVersion: number;
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    expect(cp.provenance).toBe("current_persisted_state");
    expect(cp.actor).toBe("runner");
    expect(cp.stateVersion).toBe(stateVersion);
    const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    if (game === 36) {
      // The current finite bank has a profitable first load at P4. Preserve
      // that native route, then isolate the still-published P5 recovery phase.
      const native = chooseAiAction(input);
      const load = input.legalActions.find(action => action.source === "c29e" && action.payload?.cardImplementationAddsHostedCredits === true);
      expect(load).toBeDefined();
      expect(native.actionId).toBe(load!.actionId);
      expect(
        native.decisionDebug?.planFirstDecision?.priority?.effectiveClass,
      ).toBe("P4");
      input.legalActions = input.legalActions.filter(
        (action) =>
          action.payload?.cardImplementationAddsHostedCredits !== true,
      );
      input.playerView.legalActions = input.legalActions;
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        cp.runtime,
      );
    }
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(currentOffer(input, "draw_card").actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (entry) => entry.instanceId === portfolio.executorInstanceId,
    )!;
    expect(executor.moduleId).toBe("runner.rig_and_coverage");
    expect(executor.moduleState).toMatchObject({
      phase: "draw_for_answer",
      gap: {
        needKind: "cost_ineffective_coverage",
        requiredRole,
        targetServerId: "hq",
        answerInHand: false,
        deckHasAnswer: true,
        installActionIds: [],

      },
    });
    const expectedDrawIds = [decision.actionId];
    if (game === 3) {
      const drawEvent = input.legalActions.find(action => action.type === "play_event" && action.source === "c1xm");
      expect(drawEvent).toBeDefined();
      expectedDrawIds.push(drawEvent!.actionId);
    }
    const drawIds = (executor.moduleState as { gap: { drawForAnswerActionIds: string[] } }).gap.drawForAnswerActionIds;
    expect([...drawIds].sort()).toEqual(expectedDrawIds.sort());
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: executor.instanceId,
      capabilityId: `draw_for_answer_${requiredRole}`,
    });
    expect(plan.selectedStep!.planInstanceId).toBe(executor.instanceId);
    expect(plan.selectedStep!.stepId).toBe(plan.route!.stepId);
    expect(plan.rootPlanInstanceId).toBe(executor.instanceId);
  },
);
