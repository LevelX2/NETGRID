import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { terminalLayerImpact } from "../../corp/defense/corp-terminal-agenda-defense";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { corpConditionalScoreCreditProfile } from "../../runtime/corp-canonical-credit-facts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

const checkpointJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-score-threshold-d222.json",
    import.meta.url,
  ),
);

function isolateScoreThreshold(input: AiDecisionInputWithDeckCapabilities) {
  const current = corpVisibleBoardCompanion(input, {
    missingVisibility: "standard_installation",
  }).input;
  Object.assign(input, current);
  // Isolate the funding threshold from optional R&D reinforcement.
  // This control tests funding versus the free Score head itself.
  input.legalActions = input.legalActions.filter(
    (action) => action.type !== "install_card",
  );
  input.playerView.legalActions = input.legalActions;
}

it("funds a reachable conditional score threshold before a nonterminal free score", () => {
  const { input, runtime } = structuredClone(checkpointJson);
  isolateScoreThreshold(input);
  expect(input.playerView.own).toMatchObject({
    credits: 11,
    clicks: 1,
    agendaPoints: 0,
  });
  const score = input.legalActions.find((a) => a.type === "score_agenda")!;
  expect(score.costs).toEqual([]);
  expect(currentOffer(input, "gain_credit")).toMatchObject({
    costs: [{ clicks: 1 }],
    payload: { gainCreditsAmount: 1 },
  });
  expect(corpConditionalScoreCreditProfile(408)).toEqual({
    threshold: 12,
    gainAmount: 12,
  });
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(currentOffer(input, "gain_credit").actionId);
  expect(decision.fallbackUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const root = portfolio.instances.find(
    (p) => p.instanceId === portfolio.rootForegroundInstanceId,
  )!;
  expect(root.moduleId).toBe("corp.score_agenda");
  const selected = decision.decisionDebug!.planFirstDecision!;
  expect(selected.selectedPlan).toMatchObject({
    moduleId: "corp.economy",
    parentInstanceId: root.instanceId,
    parentNeedId: `score-support:${root.dedupeKey}`,
  });
  expect(selected.selectedStep).toMatchObject({
    parentInstanceId: root.instanceId,
    needId: `score-support:${root.dedupeKey}`,
  });
});

it.each([
  { credits: 11, clicks: 0, agendaPoints: 0, label: "no remaining capacity" },
  { credits: 10, clicks: 1, agendaPoints: 0, label: "unreachable threshold" },
  {
    credits: 12,
    clicks: 1,
    agendaPoints: 0,
    label: "threshold already funded",
  },
  { credits: 11, clicks: 1, agendaPoints: 4, label: "terminal score" },
])("scores immediately with $label", ({ credits, clicks, agendaPoints }) => {
  const { input, runtime } = structuredClone(checkpointJson);
  Object.assign(input.playerView.own, { credits, clicks, agendaPoints });
  if (credits === 10 && clicks === 1 && agendaPoints === 0) {
    // This countermodel changes the bank. Regenerate its bound native score
    // outcome instead of carrying the old eleven-credit projection forward.
    const current = corpVisibleBoardCompanion(input, {
      missingVisibility: "standard_installation",
    }).input;
    Object.assign(input, current);
  }
  isolateScoreThreshold(input);
  if (clicks === 0)
    input.legalActions = input.legalActions.filter(
      (a) => !a.costs.some((cost) => (cost.clicks ?? 0) > 0),
    );
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  expect(chooseAiAction(input).actionId).toBe(
    input.legalActions.find((a) => a.type === "score_agenda")!.actionId,
  );
});

it("binds a two-credit gap only when both basic credits fit in the current turn", () => {
  const { input, runtime } = structuredClone(checkpointJson);
  Object.assign(input.playerView.own, { credits: 10, clicks: 2 });
  isolateScoreThreshold(input);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(currentOffer(input, "gain_credit").actionId);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(
    portfolio.instances.find(
      (p) => p.instanceId === portfolio.rootForegroundInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
});

it("funds the score threshold when the existing R&D stop already prevents access", () => {
  const { input: captured, runtime } = structuredClone(checkpointJson);
  const { input } = corpVisibleBoardCompanion(captured, {
    missingVisibility: "standard_installation",
  });
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    input,
    decision,
    { root: "corp.score_agenda", executor: "corp.economy" },
  );
  expect(action.actionId).toBe(currentOffer(input, "gain_credit").actionId);
  expect(executor.parentNeedId).toBe(`score-support:${root.dedupeKey}`);
  expect(plan.priority?.effectiveClass).toBe("P3");
  expect(plan.assessmentEvidenceCodes).toContain(
    "corp_conditional_score_credit_funding:12:1",
  );
  const rd = input.playerView.servers.find((s) => s.id === "rd")!;
  expect(rd.ice).toMatchObject([{ definitionId: 449, rezzed: true }]);
  const cards = input.playerView.own.gripOrHq.filter(
    (c) => c.definitionId === 434,
  );
  expect(cards).toHaveLength(2);
  for (const card of cards) {
    const install = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === card.instanceId &&
        a.payload?.serverId === "rd",
    )!;
    expect(install).toMatchObject({
      expiresAtStateVersion: input.playerView.stateVersion,
      costs: [{ clicks: 1, credits: 1 }],
      payload: { placement: "ice", cardId: card.instanceId },
    });
    expect(terminalLayerImpact(input, "rd", install.actionId)).toBe(
      "already_stopped",
    );
  }
  expect(residentPlanPortfolioSnapshot(input)!.instances).toContainEqual(
    expect.objectContaining({
      moduleId: "corp.score_agenda",
      moduleState: expect.objectContaining({
        signal: expect.objectContaining({
          fundingGap: 1,
          sameTurnCloseout: true,
        }),
      }),
    }),
  );
});
