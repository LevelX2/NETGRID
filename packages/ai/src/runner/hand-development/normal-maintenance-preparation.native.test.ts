import { afterEach, expect, it } from "vitest";
import {
  apply,
  moveRunnerCardCopyToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../../../engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { currentNormalMaintenanceDrawPreparation } from "../../actions/runner-normal-maintenance-preparation-facts";

afterEach(resetResidentPlanPortfolioMemory);

it("does not advertise a draw preparation for Back Online, even with live repairs and draw replacements", () => {
  for (const crash of [false, true]) {
    const f = normalMaintenanceRewardFixture(0, false, crash);
    const source = moveRunnerCardCopyToGrip(f.state, 694);
    const { state, runnerDeck } = f;
    const snapshot = {
      deckSnapshotId: "no-legacy-maintenance-draw",
      side: "runner" as const,
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    };
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    const install = input.legalActions.find(
      (a) => a.source === source && a.type === "install_card",
    )!;
    expect(install).toBeDefined();
    expect(
      currentNormalMaintenanceDrawPreparation(input, install),
    ).toBeUndefined();
    const installed = apply(
      state,
      "runner",
      (a) => a.actionId === install.actionId,
    );
    const repaired = apply(
      installed,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    expect(repaired.pendingChoice).toBeUndefined();
    expect(repaired.runner.grip).toEqual(installed.runner.grip);
    const current = buildAiDecisionInput(repaired, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    const decision = chooseAiAction(current);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const route = current.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(
      route.payload?.optionalBonusRun === true ||
        route.payload?.optionalBonusRunDecision === "decline",
    ).toBe(true);
  }
});
