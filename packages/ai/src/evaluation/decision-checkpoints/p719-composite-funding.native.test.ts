import { byCurrentRun } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expectBoundTerminalCashPreparation } from "../../test-fixtures/terminal-remote-liquidity.test-support";
import { afterEach, expect, it } from "vitest";
import storedGame27 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r05-g27-d211-composite-funding.json";
import storedGame25 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r06-g25-d351-bank-debt-credit.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { currentStoredAiInputs } from "./stored-ai-input.test-support";

const game27 = currentStoredAiInputs(storedGame27);
const game25 = currentStoredAiInputs(storedGame25);

afterEach(resetResidentPlanPortfolioMemory);

it.each([game27, game25])(
  "uses only the complete funding still required by the current contest (%#)",
  (source) => {
    const cp = structuredClone(source) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const payout = cp.input.legalActions.find(
      (action) => action.payload?.cardImplementationTakesHostedCredits === true,
    )!;
    expect(payout).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      cp.input,
      cp.input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    const before = JSON.stringify(cp.input);
    const decision = chooseAiAction(cp.input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    if (source === game27) {
      expect(
        evaluateRunnerRunTargets({ input: cp.input }).find(
          byCurrentRun(cp.input, "r1"),
        )?.prerunReserveQuote,
      ).toMatchObject({
        requiredCredits: 0,
        creditGap: 0,
        riskTolerance: "terminal_remote_last_chance",
      });
      const target = evaluateRunnerRunTargets({ input: cp.input }).find(
        (candidate) =>
          candidate.targetServerId === "r1" &&
          candidate.runActionProjection.sourceKind === "basic_action",
      )!;
      expectBoundTerminalCashPreparation(cp.input, decision, target);
      expect(JSON.stringify(cp.input)).toBe(before);
      return;
    }
    expect(decision.actionId).toBe(payout.actionId);
    expectCurrentPlanBinding(cp.input, decision, {
      root: "runner.contest_remote",
      executor: "runner.credit_bank",
      target: { kind: "server", id: "r1" },
    });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: {
        moduleId: "runner.credit_bank",
        parentNeedId: "run-support:remote:r1",
      },
      route: {
        actionId: payout.actionId,
        stateVersion: cp.input.playerView.stateVersion,
      },
    });
    expect(JSON.stringify(cp.input)).toBe(before);
  },
);
