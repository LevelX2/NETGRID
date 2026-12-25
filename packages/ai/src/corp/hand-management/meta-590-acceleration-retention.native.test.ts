import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  {
    name: "funded next-turn matchpoint support",
    points: 5,
    credits: 10,
    runnerPoints: 0,
    keep: true,
  },
  {
    name: "exact credit floor",
    points: 5,
    credits: 7,
    runnerPoints: 0,
    keep: true,
  },
  {
    name: "ordinary nonterminal agenda retention",
    points: 0,
    credits: 10,
    runnerPoints: 0,
    keep: false,
  },
  {
    name: "unfunded accelerator plus advancement",
    points: 5,
    credits: 6,
    runnerPoints: 0,
    keep: false,
  },
  {
    name: "immediate terminal Archives exposure",
    points: 5,
    credits: 10,
    runnerPoints: 5,
    keep: false,
  },
])("$name", ({ points, credits, runnerPoints, keep }) => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta590-overtime-discard.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assertReplayFacts(cp.validation);
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  input.playerView.own.agendaPoints = points;
  input.playerView.own.credits = credits;
  input.playerView.opponent.agendaPoints = runnerPoints;
  const view = JSON.stringify(input.playerView),
    legal = JSON.stringify(input.legalActions);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const d = chooseAiAction(input);
  const choice = input.playerView.pendingChoice!;
  const expectedDiscard = input.playerView.own.gripOrHq.find(
    (card: { instanceId: string }) => card.instanceId === (keep ? "cel" : "c359"),
  )!;
  expect(expectedDiscard.definitionId).toBe(keep ? 65 : 509);
  const intended = choice.options.find(
    (option: { value?: unknown }) => option.value === expectedDiscard.instanceId,
  )!;
  expect(d.actionId).toBe(currentOffer(input, "resolve_choice").actionId);
  expect(d.selectedChoices).toMatchObject({
    choiceId: choice.choiceId,
    selectedOptionIds: [intended.id],
  });
  const { root, executor, plan } = expectCurrentPlanBinding(input, d, {
    root: "corp.hand_and_agenda_management",
    executor: "corp.hand_and_agenda_management",
  });
  expect(root.instanceId).toBe(executor.instanceId);
  expect(plan.selectedPlan?.phase).toBe("discard_window");
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(JSON.stringify(input.playerView)).toBe(view);
  expect(JSON.stringify(input.legalActions)).toBe(legal);
});
