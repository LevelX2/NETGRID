import { expect, it } from "vitest";
import first from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-g35-d371-bank-original.json";
import second from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-g37-d305-bank-original.json";
import fundedControl from "../../../../../data/scenarios/ai-decision-checkpoints/cp-p719-g35-d372-bank-funded-hold-control.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

// Unmodified side-safe inputs and resident runtime from P719/R1. These are
// funding-prefix proofs; unrevealed ICE never becomes guaranteed access.
it.each([
  ["G35/D371", first],
  ["G37/D305", second],
] as const)(
  "holds the ready bank when the native terminal contest needs no speculative reserve: %s",
  (_label, original) => {
    const cp = structuredClone(original) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const bank = cp.input.legalActions.find(
      (action) => action.payload?.cardImplementationAbilityId === 441,
    )!;
    expect(bank).toBeDefined();
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      cp.input,
      cp.input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    const decision = chooseAiAction(cp.input);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      evaluateRunnerRunTargets({ input: cp.input }).find(
        (target) => target.actionId === "rs.r1",
      )?.prerunReserveQuote,
    ).toMatchObject({
      riskTolerance: "terminal_remote_last_chance",
      creditGap: 0,
      requiredCredits: 0,
    });
    expect(decision.actionId).toBe("rs.r1");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
      selectedPlan: {
        moduleId: "runner.contest_remote",
      },
      leafExecutorInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
      route: {
        actionId: decision.actionId,
        stateVersion: cp.input.playerView.stateVersion,
      },
    });
  },
);

it("preserves the funded run and holds the bank once the concrete need is gone", () => {
  const cp = structuredClone(fundedControl) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  expect(cp.input.playerView.own.clicks).toBe(3);
  expect(
    cp.input.legalActions.some(
      (action) => action.payload?.cardImplementationAbilityId === 441,
    ),
  ).toBe(true);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(cp.input);
  expect(decision.actionId).toBe("rs.r1");
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.contest_remote");
});
