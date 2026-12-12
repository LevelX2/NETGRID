import { byCurrentRun } from "../../test-fixtures/current-offer.test-support";
import { expectBoundTerminalCashPreparation } from "../../test-fixtures/terminal-remote-liquidity.test-support";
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

// Captured side-safe inputs retain their known-cost admission. Today's Owner
// may use spare clicks for bounded cash before the still-uncertain attack.
it.each([
  ["G35/D371", first],
  ["G37/D305", second],
] as const)(
  "keeps the ready bank while funding only the bounded current uncertain-Run preparation: %s",
  (_label, original) => {
    const cp = structuredClone(original) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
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
    const decision = chooseAiAction(cp.input);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      evaluateRunnerRunTargets({ input: cp.input }).find(
        byCurrentRun(cp.input, "r1"),
      )?.prerunReserveQuote,
    ).toMatchObject({
      riskTolerance: "terminal_remote_last_chance",
      creditGap: 0,
      requiredCredits: 0,
    });
    const target = evaluateRunnerRunTargets({ input: cp.input }).find(
      (evaluation) =>
        evaluation.targetServerId === "r1" &&
        evaluation.runActionProjection.sourceKind === "basic_action",
    )!;
    const { action } = expectBoundTerminalCashPreparation(
      cp.input,
      decision,
      target,
    );
    expect(action.source).not.toBe(bank.source);
  },
);

it("keeps known Run costs funded while binding the remaining optional cash preparation", () => {
  const cp = structuredClone(fundedControl) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  expect(cp.input.playerView.own.clicks).toBe(3);
  expect(
    cp.input.legalActions.some(
      (action) => action.payload?.cardImplementationTakesHostedCredits === true,
    ),
  ).toBe(true);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(cp.input);
  const target = evaluateRunnerRunTargets({ input: cp.input }).find(
    (evaluation) =>
      evaluation.targetServerId === "r1" &&
      evaluation.runActionProjection.sourceKind === "basic_action",
  )!;
  expectBoundTerminalCashPreparation(cp.input, decision, target);
});
