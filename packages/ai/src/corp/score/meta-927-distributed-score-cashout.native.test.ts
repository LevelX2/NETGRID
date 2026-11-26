import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

function loadOriginalPosition() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta927-g24-distributed-score-cashout.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    stateHash: string;
  };
}

function decideAtOriginalPosition(
  fixture: ReturnType<typeof loadOriginalPosition>,
) {
  const { input, runtime } = fixture;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
    { preserveLiveCommitment: true },
  );
  return chooseAiAction(input);
}

afterEach(resetResidentPlanPortfolioMemory);

it("binds spare distributed advancement to a same-turn liquid counter bank", () => {
  const fixture = loadOriginalPosition();
  expect(fixture.stateHash).toBe("fnv1a:b6ba70fd");
  const { input } = fixture;
  expect(input.playerView.stateVersion).toBe(223);
  expect(input.playerView.own.clicks).toBe(2);
  expect(input.playerView.own.credits).toBe(2);
  expect(input.playerView.own.gripOrHq).toHaveLength(6);
  const decision = decideAtOriginalPosition(fixture);
  expect(decision.actionId).toBe("ci.c371.c371");
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.score_agenda");
  const score = residentPlanPortfolioSnapshot(input)?.instances.find(
    (instance) =>
      instance.instanceId ===
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.instanceId,
  );
  expect(score?.moduleState).toMatchObject({
    signal: {
      advancementCounterChoiceBinding: {
        kind: "place_advancement",
        placements: [
          { targetCardId: "cet", amount: 1 },
          { targetCardId: "c3gd", amount: 1 },
        ],
      },
      sameTurnConversionCreditHorizon: {
        stateVersion: 223,
        creditsBeforeScorePayout: 1,
      },
    },
  });
});

it("keeps the exact normal scoring head when the second target lacks a live bank quote", () => {
  const fixture = loadOriginalPosition();
  const bank = fixture.input.playerView.servers
    .flatMap((server) => server.root)
    .find((card) => card.instanceId === "c3gd");
  expect(bank?.counterBankPreparationQuote).toBeDefined();
  delete bank!.counterBankPreparationQuote;
  expect(decideAtOriginalPosition(fixture).actionId).toBe("c2.cet.cet");
});
