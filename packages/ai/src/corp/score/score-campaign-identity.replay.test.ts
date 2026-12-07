import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { afterEach, expect, it } from "vitest";

import beforeInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-4ecd-score-identity-d20.replay.json";
import afterInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-4ecd-score-identity-d21.replay.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { reconcileCorpCampaignContinuity } from "../../plans/corp-opponent-campaign-continuity";
import { corpResidentScoreProjectIdentities } from "./corp-score-defense-continuity";

type Replay = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

afterEach(resetResidentPlanPortfolioMemory);

function requiredCampaigns(
  portfolio: AiRuntimeCheckpointV1["residentPlanPortfolio"],
) {
  const campaigns = portfolio?.campaigns;
  if (!campaigns) throw Error("Missing captured campaign records");
  return campaigns;
}

function restore(json: unknown, preserveLiveCommitment = true): Replay {
  const replay = structuredClone(json) as Replay;
  restoreAiRuntimeCheckpoint(
    replay.input,
    replay.input.ownDeckSnapshot!.deckSnapshotId,
    replay.runtime,
    { preserveLiveCommitment },
  );
  return replay;
}

it("keeps the dormant prepared agenda campaign when its installation becomes affordable", () => {
  const { input, runtime } = restore(beforeInstallJson);
  const original = requiredCampaigns(runtime.residentPlanPortfolio).find(
    (campaign) => campaign.origin.targetCardInstanceId === "c41y",
  )!;
  expect(original.identity.objectiveKey).toBe("agenda:c41y:new_remote");
  const decision = chooseAiAction(input, { persistTacticalPlanMemory: true });
  expect(decision.actionId).toBe("cc.c41y.r1.c41y");
  expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    original.origin.rootPlanInstanceId,
  );
  const after = structuredClone(afterInstallJson) as unknown as Replay;
  const continuation = chooseAiAction(after.input, {
    persistTacticalPlanMemory: true,
  });
  expect(
    continuation.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
  ).toBe(original.origin.rootPlanInstanceId);
  expect(
    after.input.legalActions.find((a) => a.actionId === continuation.actionId),
  ).toMatchObject({ type: "advance_card", source: "c41y" });
});

it.each([true, false])(
  "continues the captured failed decision and retires its obsolete draft (live commitment: %s)",
  (preserveLiveCommitment) => {
    const { input, runtime } = restore(
      afterInstallJson,
      preserveLiveCommitment,
    );
    const owner = runtime.residentPlanPortfolio!.rootForegroundInstanceId;
    const decision = chooseAiAction(input, { persistTacticalPlanMemory: true });
    expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      owner,
    );
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId),
    ).toMatchObject({ type: "advance_card", source: "c41y" });
    const campaigns = requiredCampaigns(
      residentPlanPortfolioSnapshot(input),
    ).filter((campaign) => campaign.origin.targetCardInstanceId === "c41y");
    expect(campaigns.filter((c) => c.status !== "abandoned")).toHaveLength(1);
    expect(
      campaigns.find((c) => c.origin.rootPlanInstanceId !== owner),
    ).toMatchObject({
      status: "abandoned",
      requote: {
        reasonCode: "campaign_agenda_installed_by_another_score_plan",
      },
    });
    const paused = reconcileCorpCampaignContinuity({
      input,
      previous: campaigns,
      descriptors: [],
    });
    expect(
      paused.find((c) => c.origin.rootPlanInstanceId !== owner)?.status,
    ).toBe("abandoned");
  },
);

it("still rejects conflicting agenda identities without an exact resident owner", () => {
  const { input, runtime } = restore(afterInstallJson);
  const portfolio = runtime.residentPlanPortfolio!;
  delete portfolio.rootForegroundInstanceId;
  delete portfolio.executorInstanceId;
  delete portfolio.turnPlanCommitment;
  delete portfolio.turnPlanExecutionLease;
  expect(() =>
    corpResidentScoreProjectIdentities(portfolio, input),
  ).toThrowError(expect.objectContaining({ code: "invalid_plan_identity" }));
});
