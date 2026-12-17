import { expect, it } from "vitest";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { runnerDamageThreatAssessment } from "../runner-damage-threat-assessment";
import {
  apply,
  assertReplay,
  offer,
  surgeRunnerDeck,
  surgeState,
  throughDamagingEncounter,
} from "../../../../tests/chrysalid-matrix/surge-suppressor/fixture";

const snapshot = {
  deckSnapshotId: surgeRunnerDeck.id,
  side: "runner" as const,
  cards: surgeRunnerDeck.cards.map(({ id, quantity }) => ({
    cardId: id,
    quantity,
  })),
};

it("uses the actual turn-end liability to draw in Defense instead of taking an otherwise legal turn action", () => {
  const cases = [1, 4].map((grip) => {
    const f = surgeState({ installed: true, grip });
    const due = throughDamagingEncounter(f.state);
    const input = buildAiDecisionInput(due, "runner", {
      ownDeckSnapshot: snapshot,
      difficulty: "hard",
      decisionId: "surge-r012-native-defense",
    });
    expect(input.playerView.deferredRunnerDamage?.minimumDamage).toBe(2);
    expect(input.legalActions.some((a) => a.type === "end_turn")).toBe(true);
    expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    const chosen = offer(
      due,
      "runner",
      (a) => a.actionId === decision.actionId,
    );
    const after = apply(due, chosen, decision.selectedChoices);
    const assessment = runnerDamageThreatAssessment(input).flatlineRisk;
    return { chosen, after, f, assessment, decision };
  });
  const [lethal, safe] = cases;
  expect(lethal!.assessment.level).toBe("critical");
  expect(lethal!.chosen.type).toBe("draw_card");
  expect(
    lethal!.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.defense_and_recovery");
  expect(lethal!.after.runner.grip).toHaveLength(2);
  expect(safe!.assessment.criticalRunSuppression).toBe(false);
  expect(safe!.chosen.type).not.toBe("draw_card");
  const ended = apply(
    lethal!.after,
    offer(lethal!.after, "runner", (a) => a.type === "end_turn"),
  );
  expect(ended.winner).toBeNull();
  expect(ended.runner.grip).toHaveLength(0);
  assertReplay(lethal!.f.state, ended);
});
