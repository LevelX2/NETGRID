import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectBoundTerminalCashPreparation } from "../../test-fixtures/terminal-remote-liquidity.test-support";
import { afterEach, expect, it } from "vitest";
import original from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r03-g26-d349-hazard-bank.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { quoteRunnerRunTarget } from "../../runner-run-target-evaluation";
import { createDeckCapabilitiesContext } from "../../runtime/deck-capabilities-context";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

it.each([true, false])(
  "uses the installed prevention or finances the terminal hazard (installed=%s)",
  (installed) => {
    const cp = structuredClone(original) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    if (!installed) {
      cp.input.playerView.own.rig = cp.input.playerView.own.rig!.filter(
        (card) => card.definitionId !== 347,
      );
    }
    const runActionId = currentOffer(cp.input, "start_run", "r1").actionId;
    const { target } = quoteRunnerRunTarget({
      input: cp.input,
      runActionId,
      targetServerId: "r1",
      deckCapabilities:
        createDeckCapabilitiesContext().deckCapabilitiesForInput(cp.input),
    })!;
    expect(target.visibleIceRunHazards).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "trace_tag",
          unavoidable: !installed,
          ...(installed ? { minimumAvoidanceCost: 3 } : {}),
        }),
      ]),
    );
    const bank = cp.input.legalActions.find(
      (action) => action.payload?.cardImplementationTakesHostedCredits === true,
    )!;
    expect(bank).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      cp.input,
      cp.input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    cp.input.planningStateIdentity = buildPlanningStateIdentity(cp.input);
    const before = JSON.stringify(cp.input);
    const decision = chooseAiAction(cp.input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    if (installed) {
      expectBoundTerminalCashPreparation(cp.input, decision, target);
    } else {
      expect(decision.actionId).toBe(bank.actionId);
      const plan = decision.decisionDebug!.planFirstDecision!;
      const root = residentPlanPortfolioSnapshot(cp.input)!.instances.find(
        (instance) => instance.instanceId === plan.rootPlanInstanceId,
      )!;
      expect(root).toMatchObject({
        moduleId: "runner.contest_remote",
        target: { kind: "server", id: target.targetServerId },
      });
      expect(plan.selectedPlan).toMatchObject({
        moduleId: "runner.credit_bank",
        parentInstanceId: root.instanceId,
      });
      expect(plan.route).toMatchObject({
        actionId: bank.actionId,
        stateVersion: cp.input.playerView.stateVersion,
      });
    }
    expect(JSON.stringify(cp.input)).toBe(before);
  },
);
