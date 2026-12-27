import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";
import { buildNeutralActionSemanticCandidate } from "../../action-semantic-candidate";
import { applyCostAndTimingProfiles } from "../../actions/action-cost-timing";
import { applyActionEconomyProjection } from "../../actions/action-economy-projection";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";

const checkpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-406-funded-consultants-d308.json",
    import.meta.url,
  ),
);

function accountsOffer(input: typeof checkpoint.input) {
  const offers = input.legalActions.filter(
    (action) =>
      action.type === "play_operation" &&
      input.playerView.own.gripOrHq.some(
        (card) => card.instanceId === action.source && card.definitionId === 493,
      ),
  );
  expect(offers).toHaveLength(1);
  return offers[0]!;
}

it("SP-301 funds the exact Accounts → Tycho → Consultants terminal score through Economy support", () => {
  const { input, runtime } = structuredClone(checkpoint);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const funding = accountsOffer(input);
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(funding.actionId);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(
    plan?.portfolio.find(
      (instance) => instance.instanceId === plan?.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
  expect(
    plan?.portfolio.find(
      (instance) => instance.instanceId === plan?.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe("corp.economy");
  expect(plan?.route).toMatchObject({
    actionId: funding.actionId,
    stateVersion: input.playerView.stateVersion,
  });
});

it.each([
  "exact",
  "insufficient_clicks",
  "unaffordable_upfront",
  "missing_gain",
  "contingent",
])("certifies only executable burst funding: %s", (variant) => {
  const input = structuredClone(checkpoint.input);
  const action = accountsOffer(input);
  if (variant === "insufficient_clicks") input.playerView.own.clicks = 2;
  if (variant === "unaffordable_upfront") input.playerView.own.credits = 4;
  if (variant === "missing_gain") delete action.payload!.gainCreditsAmount;
  const candidate = applyActionEconomyProjection(
    applyCostAndTimingProfiles(
      buildNeutralActionSemanticCandidate(action),
      action,
    ),
    action,
  );
  if (variant === "contingent")
    candidate.economyProjection!.reliability = "conditional";
  const paths = corpSameTurnScoreConversionPaths(input, [candidate]).filter(
    (p) => p.fundingPrefix !== undefined,
  );
  if (variant !== "exact") expect(paths).toEqual([]);
  else {
    expect(paths.length).toBeGreaterThan(0);
    expect(paths[0]).toMatchObject({
      clicksRequired: 3,
      creditsRequired: 17,
      agendaPoints: 4,
      fundingPrefix: {
        actionId: action.actionId,
        clickCost: 1,
        creditCost: 5,
        grossCreditGain: 9,
      },
    });
    expect(paths[0]!.steps.map((s) => s.kind)).toEqual([
      "install_score_target",
      "place_advancement",
      "score_ready",
    ]);
  }
});
