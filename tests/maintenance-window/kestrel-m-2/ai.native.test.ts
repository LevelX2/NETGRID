import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { fixture, install, moveRunnerCardCopyToGrip } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

function prepared() {
  const f = fixture(257, 266, "Simple Sentry ICE");
  f.state = install(f.state, moveRunnerCardCopyToGrip(f.state, 143));
  f.state = install(f.state, moveRunnerCardCopyToGrip(f.state, 647));
  for (let i = 0; i < 2; i++)
    f.state = install(f.state, moveRunnerCardCopyToGrip(f.state, 226));
  f.state.cardInstances[f.ice]!.rezzed = true;
  f.state.cardInstances[f.ice]!.faceup = true;
  for (const id of f.state.runner.grip.filter((id) => id !== f.target)) {
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    f.state.cardInstances[id]!.faceup = false;
  }
  f.state.runner.grip = [f.target];
  f.state.runner.credits = 8;
  f.state.runner.clicks = 3;
  expect(f.state.runner.memoryUsed).toBe(6);
  expect(validateGameState(f.state).ok).toBe(true);
  return f;
}

it("chooses and applies a native hardware exchange under the existing Coverage plan, preserving source and exact Engine route", () => {
  const f = prepared();
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(f.state.cardInstances))
    if (c.owner === "runner" && id !== f.state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "kestrel-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  const decision = chooseAiAction(input);
  const chosen = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(
    chosen.type,
    JSON.stringify(decision.decisionDebug?.planFirstDecision),
  ).toBe("activated_card_ability");
  expect(chosen.source).toBe(f.source);
  expect(chosen.runnerProgramSwapQuote?.programCardId).toBe(f.target);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan?.moduleId).toBe("runner.rig_and_coverage");
  expect(pf.route).toMatchObject({
    actionId: chosen.actionId,
    stateVersion: f.state.stateVersion,
  });
  expect(pf.executionOrigin?.leafPlanInstanceId).toBe(
    pf.leafExecutorInstanceId,
  );
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: f.state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok, JSON.stringify(result)).toBe(true);
  expect(result.state.runner.rig.hardware).toContain(f.source);
  expect(result.state.runner.rig.programs).toContain(f.target);
  expect(result.state.runner.grip).toContain(
    chosen.runnerProgramSwapQuote!.returnedProgramId,
  );
  expect(result.state.runner.clicks).toBe(f.state.runner.clicks - 1);
  const replay = replayEvents(
    f.state,
    result.state.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});
