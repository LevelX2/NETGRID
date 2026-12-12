import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

const checkpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-536-r1-g27-d297-agenda-payment.json",
    import.meta.url,
  ),
);
const fundingCheckpoint = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-536-exact-g27-d424-obligation-funding.json",
    import.meta.url,
  ),
);

it("projects a known agenda payment on the native zero-click ACME payout route", () => {
  const { input, runtime } = structuredClone(checkpoint);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const action = input.legalActions.find(
    (action) => action.type === "rez_card",
  )!;
  expect(input.playerView.own).toMatchObject({
    clicks: 0,
    credits: 3,
    agendaPoints: 3,
  });
  expect(action.payload).toMatchObject({
    agendaPointCost: 1,
    rootRezCreditOutcomeQuoteNetCreditGain: 12,
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) => instance.instanceId === decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe("corp.economy");
});

it("preserves the current payment reserve when an unfinished score needs funding", () => {
  const { input, runtime } = structuredClone(fundingCheckpoint);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: currentOffer(input, "gain_credit").actionId,
    fallbackUsed: false,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) => instance.instanceId === decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe("corp.economy");
  expect(
    decision.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) => instance.instanceId === decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
});
