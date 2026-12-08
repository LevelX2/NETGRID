import { isRemoteServerId } from "@netgrid/shared";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function capture(index: number, preserveLiveCommitment = true) {
  const checkpoint = JSON.parse(
    readFileSync(
      new URL(`./fixtures/match-c0b46/d${index}.json`, import.meta.url),
      "utf8",
    ),
  ) as {
    schemaVersion: string;
    provenance: string;
    actor: string;
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(checkpoint).toMatchObject({
    schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
    provenance: "reconstructed_from_persisted_decision_sources",
    actor: "runner",
  });
  expect(Object.values(checkpoint.validation)).toEqual(Array(9).fill(true));
  const input = checkpoint.input;
  expect(input.matchId).toBe("match_c0b46c4beb8850a5");
  const deckId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckId) throw new Error("Captured Runner deck binding is required.");
  restoreAiRuntimeCheckpoint(input, deckId, checkpoint.runtime, {
    preserveLiveCommitment,
  });
  return input;
}

describe("human match c0b46: funded Runner development", () => {
  it("builds a reserve for the established scoring Remote before another cheap HQ information run in D184", () => {
    const input = capture(184);
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("gain_credit");
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.economy");
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });
  it("funds the same terminal Remote parent before its last uncertain attack in D243", () => {
    const input = capture(243);
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("gain_credit");
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan?.selectedPlan?.moduleId).toBe("runner.economy");
    expectCurrentPlanBinding(input, decision, {
      root: "runner.contest_remote",
      executor: "runner.economy",
      target: { kind: "server", id: "r1" },
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });
  it.each([105, 178])(
    "executes a funded current run or builds its actual reserve instead of speculative coverage in D%i",
    (index) => {
      const input = capture(index);
      const decision = chooseAiAction(input);
      const remote = evaluateRunnerRunTargets({ input }).find(
        (t) =>
          t.targetServerId === "r1" &&
          t.runActionProjection.actionType === "start_run",
      )!;
      if (index === 105) {
        expect(remote).toMatchObject({
          pathCost: 2,
          creditsAfterRun: 3,
          routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
          fundingNeed: { reason: "none" },
        });
        const selected = input.legalActions.find(
          (a) => a.actionId === decision.actionId,
        )!;
        expect(selected.type).toBe("start_run");
        const target = evaluateRunnerRunTargets({ input }).find(
          (t) => t.actionId === selected.actionId,
        )!;
        expect(target).toMatchObject({
          routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
          fundingNeed: { reason: "none" },
        });
        expectCurrentPlanBinding(input, decision, {
          root: isRemoteServerId(target.targetServerId)
            ? "runner.contest_remote"
            : "runner.pressure_central",
          target: { kind: "server", id: target.targetServerId },
        });
      } else {
        expect(
          input.legalActions.find((a) => a.actionId === decision.actionId)
            ?.type,
        ).toBe("gain_credit");
        expect(
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        ).toBe("runner.economy");
      }
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    },
  );
  it.each([true, false])(
    "retains both affordable Score! copies in D43 (live commitment: %s)",
    (preserveLiveCommitment) => {
      const input = capture(43, preserveLiveCommitment);
      expect(input.playerView.own).toMatchObject({ credits: 5, clicks: 0 });
      expect(
        input.playerView.own.gripOrHq.filter(
          (card) => card.definitionId === 320,
        ),
      ).toHaveLength(2);
      const original = JSON.stringify(input);
      const decision = chooseAiAction(input);
      const choice = input.playerView.pendingChoice!;
      expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
      const optionIds = decision.selectedChoices?.selectedOptionIds;
      if (
        !Array.isArray(optionIds) ||
        optionIds.some((id) => typeof id !== "string")
      )
        throw Error("Expected current discard option IDs");
      const discarded = optionIds.map((id) => {
        const option = choice.options.find((o) => o.id === id)!;
        return input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === option.value,
        )!;
      });
      expect(discarded.map((c) => c.title)).toEqual(["Fall Guy"]);
      expect(
        input.playerView.own.gripOrHq.filter(
          (c) => !discarded.includes(c) && c.title === "Score!",
        ),
      ).toHaveLength(2);
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("runner.defense_and_recovery");
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(JSON.stringify(input)).toBe(original);
    },
  );
});
