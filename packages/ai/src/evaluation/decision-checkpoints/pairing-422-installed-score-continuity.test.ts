import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

const checkpointJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-installed-score-continuity-d136.json",
    import.meta.url,
  ),
);

it("finishes the exact installed sole-agenda score before an unrelated rez reserve", () => {
  const { input, runtime } = structuredClone(checkpointJson);
  expect(input.playerView.own).toMatchObject({ credits: 12, clicks: 1 });
  expect(input.playerView.opponent.agendaPoints).toBe(6);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(selected.type).toBe("play_operation");
  expect(selected.costs).toEqual([{ credits: 12, clicks: 1 }]);
  expect(decision.fallbackUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const root = portfolio.instances.find(
    (p) => p.instanceId === portfolio.rootForegroundInstanceId,
  )!;
  expect(root.moduleId).toBe("corp.score_agenda");
  expect(root.phase).toBe("convert_agenda");
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedStep?.planInstanceId,
  ).toBe(root.instanceId);
  expect(
    decision.decisionDebug!.planFirstDecision!.assessmentEvidenceCodes,
  ).toContain("plan_priority_class:P2");
});
