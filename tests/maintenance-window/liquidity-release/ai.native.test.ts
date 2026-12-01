import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { apply, openModes } from "../modal-ice/fixture";
import { liquidityEncounter } from "./fixture";
import { listPlanningCardsWithFacts } from "../../../packages/cards/src/planning/index";
import { deriveCardSpecAiHint } from "../../../packages/ai/src/card-spec-ai-hint-compiler";

afterEach(resetResidentPlanPortfolioMemory);
it("keeps contingent overload income out of guaranteed score and turn-start funding hints", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 638,
  )!;
  const hint = deriveCardSpecAiHint(entry);
  const credits = hint.effects!.filter(
    (effect) => effect.kind === "economy" && effect.resource === "credits",
  );
  expect(credits).toEqual([
    expect.objectContaining({ timing: "when_scored", amount: 3, finite: true }),
  ]);
});
it("keeps native Defense ownership and earns the automatic bonus through its bound Iris overload", () => {
  const fixture = liquidityEncounter(659, 1);
  const state = openModes(fixture.state);
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances).filter(
    (card) => card.owner === "corp",
  ))
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "liquidity-native",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  const before = hashState(state);
  const decision = chooseCorpAction(input);
  expect(hashState(state)).toBe(before);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["maintenance"]);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.selectedStep?.planInstanceId).toBe(
    debug.selectedPlan?.instanceId,
  );
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const action = getLegalActions(state, "corp").find(
    (action) => action.actionId === decision.actionId,
  )!;
  const after = apply(state, action, decision.selectedChoices);
  expect(after.corp.credits).toBe(state.corp.credits + 2);
  expect(after.cardInstances[fixture.source]!.maintenance).toBe(true);
  const replay = replayEvents(
    state,
    after.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
});
