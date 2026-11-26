import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps the larger agenda out of an equally exposed emergency install", () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta927-g2-flood-exposure.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    stateHash: string;
  };
  expect(fixture.stateHash).toBe("fnv1a:fb35915f");
  const { input, runtime } = fixture;
  expect(input.playerView.stateVersion).toBe(60);
  expect(input.playerView.own.clicks).toBe(3);
  expect(input.playerView.own.gripOrHq).toHaveLength(6);
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
    { preserveLiveCommitment: true },
  );
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find((action) => action.actionId === decision.actionId);
  expect(selected).toMatchObject({ type: "install_card", payload: { serverId: "new_remote" } });
  const agenda = input.playerView.own.gripOrHq.find((card) => card.instanceId === selected!.source);
  expect(agenda?.agendaPoints).toBe(1);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.score_agenda");
});
