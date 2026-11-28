import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function native(decision: 31 | 32 | 44 | 69) {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-757024a15fb8ef47-d${decision}-replay.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    schemaVersion: string;
    actor: string;
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(capture.schemaVersion).toBe(
    "netgrid-ai-decision-checkpoint-replay-v1",
  );
  expect(capture.actor).toBe("runner");
  expect(Object.values(capture.validation)).toEqual(Array(9).fill(true));
  expect(capture.input.matchId).toBe("match_757024a15fb8ef47");
  const input = capture.input;
  const deckId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckId) throw new Error("Captured Runner deck binding is required.");
  restoreAiRuntimeCheckpoint(input, deckId, capture.runtime);
  return input;
}

describe("match 757024a15fb8ef47 Runner remediation", () => {
  it("uses the last action for an admitted central run instead of unbound bank liquidity", () => {
    const input = native(44);
    expect(input.playerView.own).toMatchObject({ credits: 8, clicks: 1 });
    const run = input.legalActions.find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!;
    const before = JSON.stringify({
      view: input.playerView,
      legal: input.legalActions,
    });
    const decision = chooseAiAction(input as AiDecisionInput);
    expect(decision.actionId).toBe(run.actionId);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: planInstanceIdForProposal({
        moduleId: "runner.pressure_central",
        dedupeKey: "central:rd",
      }),
      selectedPlan: { moduleId: "runner.pressure_central" },
      route: { actionId: run.actionId, stateVersion: 84 },
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      JSON.stringify({ view: input.playerView, legal: input.legalActions }),
    ).toBe(before);
  });

  it("discards a redundant unaffordable payout before the sole visible bypass tool", () => {
    const input = native(69);
    const choice = input.playerView.pendingChoice!;
    const bypass = input.playerView.own.gripOrHq.find(
      (card) => card.definitionId === 306,
    )!;
    const payoutIds = input.playerView.own.gripOrHq
      .filter((card) => card.definitionId === 320)
      .map((card) => `card_${card.instanceId}`);
    expect(payoutIds).toHaveLength(3);
    expect(bypass.title).toBe("Inside Job");
    const before = JSON.stringify({
      view: input.playerView,
      legal: input.legalActions,
    });
    const decision = chooseAiAction(input as AiDecisionInput);
    expect(decision.actionId).toBe(input.legalActions[0]!.actionId);
    expect(decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
    });
    const selected = decision.selectedChoices?.selectedOptionIds as string[];
    expect(selected).toHaveLength(1);
    expect(payoutIds).toContain(selected[0]);
    expect(selected).not.toContain(`card_${bypass.instanceId}`);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: {
        moduleId: "runner.defense_and_recovery",
        phase: "discard_window",
      },
      route: { actionId: input.legalActions[0]!.actionId, stateVersion: 117 },
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      JSON.stringify({ view: input.playerView, legal: input.legalActions }),
    ).toBe(before);
  });

  it("admits a bounded information probe before an unknown zero-cost rez changes the risk", () => {
    const input = native(31);
    expect(input.playerView.opponent.credits).toBe(0);
    expect(input.playerView.own).toMatchObject({ credits: 3, clicks: 3 });
    const run = input.legalActions.find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!;
    expect(
      input.playerView.servers
        .find((server) => server.id === "rd")!
        .ice.filter((card) => !card.known),
    ).toHaveLength(3);
    const decision = chooseAiAction(input as AiDecisionInput);
    expect(
      decision.decisionDebug?.planFirstDecision?.turnPlanning?.heads,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionId: run.actionId,
          moduleId: "runner.pressure_central",
          rootEligible: true,
          assessment: expect.objectContaining({
            readiness: "executable_now",
            resourceGaps: [],
            blockers: [],
          }),
        }),
      ]),
    );
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });

  it("reassesses the probe after the Corp gains rez income instead of forcing an unsafe payment", () => {
    const input = native(32);
    expect(input.playerView.opponent.credits).toBe(3);
    expect(input.playerView.own.credits).toBe(3);
    expect(
      input.playerView.servers
        .find((server) => server.id === "rd")!
        .ice.filter((card) => !card.known),
    ).toHaveLength(2);
    const stop = input.legalActions.find(
      (action) =>
        action.type === "continue_run" &&
        action.payload?.encounterWillEndRun === true,
    )!;
    const pay = input.legalActions.find(
      (action) => action.payload?.payOrEndRunSubroutinePayment === 1,
    )!;
    expect(pay).toBeDefined();
    const decision = chooseAiAction(input as AiDecisionInput);
    expect(decision.actionId).toBe(stop.actionId);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: { actionId: stop.actionId, stateVersion: 62 },
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });
});
