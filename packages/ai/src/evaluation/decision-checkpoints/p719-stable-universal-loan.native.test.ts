import { afterEach, expect, it } from "vitest";
import game16 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r04-g16-d309-stable-loan.json";
import game37 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-r04-g37-d298-stable-loan.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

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
      (entry) => entry.actionId === "rs.r1",
    )!;
    expect(target.prerunReserveQuote).toMatchObject({
      riskTolerance: "terminal_remote_last_chance",
      requiredCredits: 0,
      creditGap: game === 16 ? 0 : 2,
    });
    expect(decision.actionId).toBe(game === 16 ? "rs.r1" : "rb");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
      ...(game === 16
        ? {
            leafExecutorInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
            selectedPlan: { moduleId: "runner.contest_remote" },
          }
        : {
            selectedPlan: {
              moduleId: "runner.economy",
              parentInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
              parentNeedId: "run-support:remote:r1",
            },
          }),
      route: {
        actionId: decision.actionId,
        stateVersion: cp.input.playerView.stateVersion,
      },
    });
    expect(JSON.stringify(cp.input)).toBe(before);
  },
);
