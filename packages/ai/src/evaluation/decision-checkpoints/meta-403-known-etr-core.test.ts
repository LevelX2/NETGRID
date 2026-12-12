import { byCurrentRun, currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

const checkpointJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-known-etr-core-d195.json",
    import.meta.url,
  ),
);

describe("meta 403 known ETR plus core damage", () => {
  it("keeps an unbreakable ETR binding when a terminal contest waives only the damage floor", () => {
    const capture = structuredClone(checkpointJson);
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      capture.input,
      capture.input.ownDeckSnapshot!.deckSnapshotId,
      capture.runtime,
    );
    const target = evaluateRunnerRunTargets({ input: capture.input }).find(
      byCurrentRun(capture.input, "r1"),
    );
    expect(target).toMatchObject({
      pathPassability: "blocked_by_visible_damage_hand_buffer",
      routeQuote: {
        reachability: "no_access",
        noAccessReason: "missing_breaker_coverage",
      },
    });
    const decision = chooseAiAction(capture.input);
    expect(decision.actionId).not.toBe(currentOffer(capture.input, "start_run", "r1").actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      capture.input.legalActions.some((a) => a.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          actionId: currentOffer(capture.input, "start_run", "r1").actionId,
          ownerModuleId: "runner.contest_remote",
          disposition: "explicitly_nonproductive",
        }),
      ]),
    );
  });
});
