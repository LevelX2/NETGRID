import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { byCurrentRun } from "../../test-fixtures/current-offer.test-support";
import { expectBoundTerminalCashPreparation } from "../../test-fixtures/terminal-remote-liquidity.test-support";
import { afterEach, expect, it } from "vitest";
import storedGame16 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r04-g16-d309-stable-loan.json";
import storedGame37 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r04-g37-d298-stable-loan.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const game16 = currentStoredAiInputs(storedGame16);
const game37 = currentStoredAiInputs(storedGame37);

afterEach(resetResidentPlanPortfolioMemory);

it.each(["insufficient_exit_reserve", "no_installed_coverage"] as const)(
  "rejects the explicitly modified countermodel: %s",
  (change) => {
    const cp = structuredClone(game37) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    if (change === "insufficient_exit_reserve") {
      cp.input.playerView.own.credits = 17;
      // Only one funding click remains before the run. With another click,
      // Loan plus a basic credit legitimately restores the complete reserve.
      cp.input.playerView.own.clicks = 2;
    } else {
      expect(cp.input.playerView.own.rig).toBeDefined();
      cp.input.playerView.own.rig = cp.input.playerView.own.rig!.filter(
        (card) => card.type !== "program",
      );
    }
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      cp.input,
      cp.input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    const decision = chooseAiAction(cp.input);
    const action = cp.input.legalActions.find(
      (entry) => entry.actionId === decision.actionId,
    )!;
    expect(
      cp.input.playerView.own.gripOrHq.find(
        (card) => card.instanceId === action.source,
      )?.definitionId,
    ).not.toBe(380);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  },
);

it.each([
  { game: 16, checkpoint: game16 },
  { game: 37, checkpoint: game37 },
])(
  "avoids loan debt when game $game's terminal contest needs only its current exact budget",
  ({ game, checkpoint }) => {
    const cp = structuredClone(checkpoint) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const loan = cp.input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        cp.input.playerView.own.gripOrHq.some(
          (card) =>
            card.instanceId === action.source && card.definitionId === 380,
        ),
    )!;
    expect(loan).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      cp.input,
      cp.input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    const before = JSON.stringify(cp.input);
    const decision = chooseAiAction(cp.input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const target = evaluateRunnerRunTargets({ input: cp.input }).find(
      byCurrentRun(cp.input, "r1"),
    )!;
    expect(target.prerunReserveQuote).toMatchObject({
      riskTolerance: "terminal_remote_last_chance",
      requiredCredits: 0,
      creditGap: game === 16 ? 0 : 2,
    });
    expect(decision.actionId).not.toBe(loan.actionId);
    if (game === 16) {
      expectBoundTerminalCashPreparation(cp.input, decision, target);
    } else {
      const action = cp.input.legalActions.find(
        (candidate) => candidate.actionId === decision.actionId,
      )!;
      expect(action.type).toBe("gain_credit");
      const plan = decision.decisionDebug!.planFirstDecision!;
      const root = residentPlanPortfolioSnapshot(cp.input)!.instances.find(
        (instance) => instance.instanceId === plan.rootPlanInstanceId,
      )!;
      expect(root).toMatchObject({
        moduleId: "runner.contest_remote",
        target: { kind: "server", id: target.targetServerId },
      });
      expect(plan.selectedPlan).toMatchObject({
        moduleId: "runner.economy",
        parentInstanceId: root.instanceId,
      });
      expect(plan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: cp.input.playerView.stateVersion,
      });
    }
    expect(JSON.stringify(cp.input)).toBe(before);
  },
);
