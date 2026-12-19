import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { freshlyRiggedFixture } from "../../../engine/src/test-fixtures/freshly-rigged-fixture";
import { addRezzedCorpIceForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { moveRunnerCardCopyToGrip } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "freshly-rigged-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function execute(state: GameState, decision: AiDecision) {
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
it("takes the paid mandatory install and re-evaluates the post-install central choice through the actual Engine", () => {
  const f = freshlyRiggedFixture(false);
  const target = moveRunnerCardCopyToGrip(f.state, 351);
  addRezzedCorpIceForTest(f.state, 465, "hq", "exposed-hq-wall");
  const before = structuredClone(f.state);
  const event = getLegalActions(f.state, "runner").find(
    (a) => a.type === "play_event" && a.source === f.id,
  )!;
  const played = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: event.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!played.ok) throw Error(JSON.stringify(played.error));
  const offer = input(played.state);
  expect(offer.playerView.pendingChoice?.minSelections).toBe(1);
  const decision = chooseAiAction(offer);
  expect(decision.selectedChoices?.selectedOptionIds).toHaveLength(1);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  const ids = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids)) throw Error("missing install selection");
  const selected = offer.playerView.pendingChoice!.options.find(
    (o) => o.id === ids[0],
  )!.card!.instanceId;
  const installed = execute(played.state, decision);
  expect([
    ...installed.runner.rig.hardware,
    ...installed.runner.rig.programs,
  ]).toContain(selected);
  expect(played.state.runner.grip).toContain(selected);
  expect(installed.runner.grip).not.toContain(selected);
  expect(
    offer.playerView.pendingChoice?.options.some(
      (o) => o.card?.instanceId === target,
    ),
  ).toBe(true);
  const destination = input(installed);
  const chooseFort = chooseAiAction(destination);
  const plan = chooseFort.decisionDebug?.planFirstDecision;
  expect(plan?.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(plan?.route?.actionId).toBe(chooseFort.actionId);
  expect(chooseFort.selectedChoices?.selectedOptionIds).toEqual(["rd"]);
  const run = execute(installed, chooseFort);
  expect(run.run?.attackedServerId).toBe("rd");
  expect(
    replayEvents(before, run.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(run) });
});
