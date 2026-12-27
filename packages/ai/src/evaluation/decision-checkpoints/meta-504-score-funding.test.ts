import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

afterEach(() => resetResidentPlanPortfolioMemory());
it("executes the exact bound funding provider before the currently unfunded urgent Score head", () => {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-504-g29-score-funding.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assertReplayFacts(capture.validation);
  const input = capture.input as AiDecisionInputWithDeckCapabilities;
  // The native eight-credit state already covers the current five-credit
  // deckout milestone. Keep this provider test genuinely underfunded.
  expect(input.playerView.own.credits).toBe(8);
  input.playerView.own.credits = 4;
  // Keep the Score provider isolated from the independent terminal HQ
  // reserve, which correctly preempts it at the recorded Runner matchpoint.
  input.playerView.opponent.agendaPoints = 0;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(currentOffer(input, "gain_credit").actionId);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("gain_credit");
  expect(decision.fallbackUsed).toBe(false);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.economy");
  expect(debug.selectedPlan?.parentNeedId).toBe(
    "score-support:agenda:c2md:r1",
  );
  const serialized = JSON.stringify(debug.turnPlanning);
  expect(serialized).toContain('"family":"fund_setup"');
  expect(serialized).not.toContain('"family":"pure_rush"');
  expect(serialized).not.toContain('"semanticActionType":"install.card"');
});
