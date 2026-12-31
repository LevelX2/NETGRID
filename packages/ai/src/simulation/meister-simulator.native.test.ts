import { expect, it } from "vitest";
import {
  simulateAiGame,
  maestroPlanCompetition,
  explainCorpDecisions,
  type CorpStrategyBatch,
} from "../simulation";
import { setup } from "./corp-strategy-choice.test-support";
import type { CorpSearchMethod } from "../plans/corp-strategy-choice";

const comparison = {
  ...setup,
  corpProfileId: "corp-maestro-v0.1-hard",
  replayPolicy: "always",
  maxActions: 6,
  corpDecisionDetails: true,
} as const;

// Only a short native opening. Capture the common prefix, including all
// setup choices, without pairing any later decision on a divergent board.
function opening(searchMethod: CorpSearchMethod) {
  const batches: CorpStrategyBatch[] = [];
  const game = simulateAiGame({
    ...comparison,
    corpOrderTrial: { ...maestroPlanCompetition, searchMethod },
    corpStrategyCapture: (b) => batches.push(b),
  });
  expect(game.errors).toEqual([]);
  expect(game.replayOk).toBe(true);
  expect(batches).toHaveLength(1);
  const batch = batches[0]!;
  const decisions = batch.windows.filter(
    (w) => w.domain?.search.strategicChoice?.independentComparison,
  );
  expect(decisions.length).toBeGreaterThan(0);
  for (const w of decisions) {
    const choice = w.domain!.search.strategicChoice!;
    const obs = w.observation!;
    expect(choice.actionReviews?.length).toBeGreaterThan(1);
    expect(obs.procedure).toBe("plan_competition");
    expect(!!choice.preStage2).toBe(searchMethod === "pre_stage_2");
    if (searchMethod === "uniform" || searchMethod === "guided")
      expect(obs.search?.method).toBe(searchMethod);
    else expect(obs.search).toBeUndefined();
  }
  expect(explainCorpDecisions(batch)).toHaveLength(batch.windows.length);
  expect(JSON.stringify(game)).not.toContain("coverageVisits");
  return { game, decisions };
}

it("uses the chosen H search inside the simulator without changing the prior history", () => {
  const runs = (["reference", "pre_stage_2", "uniform", "guided"] as const).map(
    opening,
  );
  const end = runs[0]!.decisions[0]!.index;
  for (const run of runs.slice(1)) {
    expect(run.decisions[0]!.index).toBe(end);
    expect(run.game.actionSequence.slice(0, end)).toEqual(
      runs[0]!.game.actionSequence.slice(0, end),
    );
  }
}, 120000);

it("rejects a search comparison with a different evaluator, controller or search method", () => {
  const valid = { ...maestroPlanCompetition, searchMethod: "guided" } as const;
  const config = {
    ...comparison,
    corpStrategyCapture: () => {},
    corpOrderTrial: valid,
  };
  for (const invalid of [
    { ...config, corpProfileId: "corp-ai-v0.9-hard" },
    {
      ...setup,
      corpProfileId: comparison.corpProfileId,
      corpOrderTrial: {
        ...maestroPlanCompetition,
        searchMethod: "pre_stage_2" as const,
      },
    },
    { ...config, corpOrderTrial: { ...valid, developmentDiscount: 0.1 } },
    {
      ...config,
      corpOrderTrial: { ...valid, searchMethod: "other" as CorpSearchMethod },
    },
  ])
    expect(() => simulateAiGame(invalid)).toThrow("corp_order:config");
});
