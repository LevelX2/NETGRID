import { afterEach, expect, it } from "vitest";
import game27 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r05-g27-d211-composite-funding.json";
import game25 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r06-g25-d351-bank-debt-credit.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

it.each([game27, game25])(
  "uses only the complete funding still required by the current contest (%#)",
  (source) => {
    const cp = structuredClone(source) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const payout = cp.input.legalActions.find(
      (action) => action.payload?.cardImplementationAbilityId === 441,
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
          (target) => target.actionId === "rs.r1",
        )?.prerunReserveQuote,
      ).toMatchObject({
        requiredCredits: 0,
        creditGap: 0,
        riskTolerance: "terminal_remote_last_chance",
      });
      expect(decision.actionId).toBe("rs.r1");
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        rootPlanInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
        leafExecutorInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
        selectedPlan: { moduleId: "runner.contest_remote" },
      });
      expect(JSON.stringify(cp.input)).toBe(before);
      return;
    }
    expect(decision.actionId).toBe(payout.actionId);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
      selectedPlan: {
        moduleId: "runner.credit_bank",
        parentInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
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
