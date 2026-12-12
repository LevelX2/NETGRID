import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint() {
  const cp = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-495-r1-g33-d141.json",
      import.meta.url,
    ),
  );
  return cp;
}

it.each([false, true])(
  "retains the exact selected action and plan evidence in a bounded debug window (selected first: %s)",
  (selectedFirst) => {
    const cp = checkpoint();
    const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
    expect(input.legalActions.length).toBeGreaterThan(32);
    const agenda = input.playerView.servers
      .find((s) => s.id === "r2")
      ?.root.find((c) => c.definitionId === 5);
    if (!agenda) throw Error("Missing Data Fort Remapping in r2");
    const actions = input.legalActions.filter(
      (a) =>
        a.type === "advance_card" &&
        a.source === agenda.instanceId &&
        a.payload?.cardId === agenda.instanceId,
    );
    expect(actions).toHaveLength(1);
    const advance = actions[0]!;
    const { actionId } = advance;
    expect(advance.costs).toEqual([{ clicks: 1, credits: 1 }]);
    expect(input.legalActions.indexOf(advance)).toBeGreaterThanOrEqual(32);
    if (selectedFirst)
      input.legalActions = [
        advance,
        ...input.legalActions.filter((a) => a !== advance),
      ];
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    restoreResidentPlanPortfolioMemorySnapshot(
      input,
      structuredClone(cp.runtime.residentPlanPortfolio),
    );
    const before = JSON.stringify([input.playerView, input.legalActions]);
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.decisionDebug?.planKind).toBe("corp.score_agenda");
    const executor = residentPlanPortfolioSnapshot(input)!.instances.find(
      (instance) =>
        instance.instanceId ===
        decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    );
    expect(executor).toMatchObject({
      moduleId: "corp.score_agenda",
      executionState: "executor",
    });
    const alternatives = decision.decisionDebug?.actionAlternatives ?? [];
    expect(alternatives).toHaveLength(32);
    expect(alternatives.filter((alternative) => alternative.selected)).toEqual([
      expect.objectContaining({
        actionId,
        selected: true,
        actionType: "advance_card",
        whyChosen: expect.arrayContaining([
          `selected_by_plan:${executor!.instanceId}`,
          "selected_for_step:advance_score_agenda",
        ]),
      }),
    ]);
    expect(
      new Set(alternatives.map((alternative) => alternative.actionId)).size,
    ).toBe(32);
    expect(JSON.stringify([input.playerView, input.legalActions])).toBe(before);
  },
);
