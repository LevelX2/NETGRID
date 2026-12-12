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
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { projectRunnerRunActions } from "../actions/run-action-projection";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";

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
it.each(["hq", "rd"] as const)(
  "chooses the native paid %s multiaccess route under central pressure and reaches its actual breach",
  (server) => {
    const f = freshlyRiggedFixture();
    addRezzedCorpIceForTest(
      f.state,
      465,
      server === "hq" ? "rd" : "hq",
      "other-central-wall",
    );
    f.state.runner.clicks = 1;
    const before = structuredClone(f.state);
    const i = input(before),
      decision = chooseAiAction(i);
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(i.legalActions.some((a) => a.type === "start_run")).toBe(true);
    expect(action).toMatchObject({
      type: "play_event",
      source: f.id,
      payload: { runnerEventRun: true, serverId: server },
    });
    expect(
      buildAiDecisionInputDto(i).legalActions.find(
        (a) => a.actionId === action.actionId,
      ),
    ).toMatchObject({ source: f.id, payload: { runnerEventRun: true } });
    expect(
      projectRunnerRunActions({ input: i }).filter(
        (p) => p.actionId === action.actionId,
      ),
    ).toMatchObject([{ baseAccessDepth: 3 }]);
    const candidate = buildActionSemanticCandidates({
      legalActions: [action],
      observerSide: "runner",
      stateVersion: before.stateVersion,
    })[0]!;
    expect(candidate.costProfile).toMatchObject({
      creditCost: 1,
      clickCost: 1,
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: before.stateVersion,
    });
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    let state = execute(before, decision);
    expect(state.runner.credits).toBe(before.runner.credits - 1);
    expect(state.runner.clicks).toBe(0);
    for (let n = 0; n < 10 && state.run?.phase !== "access"; n++) {
      expect(state.activeSide).toBe("runner");
      state = execute(state, chooseAiAction(input(state)));
    }
    expect(state.run).toMatchObject({
      successful: true,
      accessCount: 3,
      attackedServerId: action.payload?.serverId,
    });
    expect(
      state.run!.breach!.queue.filter(
        (e) => e.zone === action.payload?.serverId,
      ),
    ).toHaveLength(3);
    // One real access decision is applied as well as the run's ordinary continuation.
    state = execute(state, chooseAiAction(input(state)));
    expect(state.eventLog.at(-1)!.type).toBe("access_card");
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);
it("does not anticipate an uncompleted spare-part installation", () => {
  const f = freshlyRiggedFixture(false);
  f.state.runner.clicks = 1;
  expect(
    getLegalActions(f.state, "runner").some((a) => a.source === f.id),
  ).toBe(false);
  const i = input(f.state),
    decision = chooseAiAction(i);
  expect(
    i.legalActions.find((a) => a.actionId === decision.actionId)?.source,
  ).not.toBe(f.id);
  const state = execute(f.state, decision);
  expect(
    replayEvents(f.state, state.eventLog.slice(f.state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});
it("keeps a legal and affordable event unused when neither central has additional stored cards", () => {
  const f = freshlyRiggedFixture();
  for (const zone of ["hq", "rd"] as const)
    for (const id of f.state.corp[zone].splice(1)) {
      f.state.corp.archives.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      f.state.cardInstances[id]!.faceup = false;
    }
  f.state.runner.clicks = 1;
  const i = input(f.state);
  expect(i.legalActions.filter((a) => a.source === f.id)).toHaveLength(2);
  const d = chooseAiAction(i);
  expect(
    i.legalActions.find((a) => a.actionId === d.actionId),
  ).not.toMatchObject({ source: f.id });
  execute(f.state, d);
});
