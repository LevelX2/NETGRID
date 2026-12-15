import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  freshlyRiggedFixture,
  freshlyRiggedFromHand,
} from "../../../engine/src/test-fixtures/freshly-rigged-fixture";
import { addRezzedCorpIceForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { projectRunnerRunActions } from "../actions/run-action-projection";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";

import {
  preparedTrade,
  nextTradeTurn,
} from "../../../engine/src/test-fixtures/reserve-trade-fixture";
import { moveRunnerCardToGrip } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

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
function reserveTurn() {
  const f = preparedTrade(668, [{ id: 1240, quantity: 1 }]);
  const state = nextTradeTurn(f.state);
  const event = moveRunnerCardToGrip(state, 1240);
  return { state, event, target: f.target };
}
it("uses the current reserve offer to unlock a funded multiaccess without committing the following action", () => {
  const { state, event, target } = reserveTurn();
  const before = hashState(state);
  const i = input(state);
  expect(hashState(state)).toBe(before);
  expect(i.runnerReserveRunQuotes?.map((q) => q.serverId).sort()).toEqual([
    "hq",
    "rd",
  ]);
  expect(i.legalActions.some((a) => a.source === event)).toBe(false);
  const stale = structuredClone(i);
  stale.runnerReserveRunQuotes![0]!.stateVersion++;
  expect(() => buildAiDecisionInputDto(stale)).toThrow(
    "runner_reserve_run_quote_invalid",
  );
  const forged = structuredClone(i);
  forged.runnerReserveRunQuotes![0]!.frameVersion--;
  expect(() => buildAiDecisionInputDto(forged)).toThrow(
    "runner_reserve_run_quote_invalid",
  );
  const decision = chooseAiAction(i);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: i.runnerReserveRunQuotes![0]!.actionId,
    stateVersion: state.stateVersion,
  });
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([
    i.runnerReserveRunQuotes![0]!.optionId,
  ]);
  const next = execute(state, decision);
  expect(next.runner.rig.hardware).toContain(target);
  expect(next.runner.credits).toBe(state.runner.credits);
  const j = input(next),
    follow = chooseAiAction(j);
  expect(follow.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.pressure_central",
  );
  expect(
    j.legalActions.find((a) => a.actionId === follow.actionId),
  ).toMatchObject({ type: "play_event", source: event });
  const run = execute(next, follow);
  expect(run.run?.accessCount).toBe(3);
  expect(
    replayEvents(state, run.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(run) });
});
it("keeps the same funded event and installation offers but sells the part when both runs are blocked", () => {
  const { state, target } = reserveTurn();
  for (const server of ["hq", "rd"] as const)
    addRezzedCorpIceForTest(state, 465, server, "wall-" + server);
  const i = input(state);
  expect(i.runnerReserveRunQuotes).toHaveLength(2);
  expect(i.runnerReserveRunQuotes!.every((q) => !q.reachable)).toBe(true);
  const decision = chooseAiAction(i);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["sell"]);
  const sold = execute(state, decision);
  expect(sold.specialZones!.removedFromGame).toContain(target);
  expect(sold.runner.credits).toBe(state.runner.credits + 4);
});
it("does not cycle a useful reserve through a sale preparation without an affordable follow-up", () => {
  const { state, target } = reserveTurn();
  state.runner.credits = 0;
  const i = input(state);
  expect(i.runnerReserveRunQuotes).toBeUndefined();
  const next = execute(state, chooseAiAction(i));
  expect(next.specialZones!.removedFromGame).toContain(target);
  expect(next.runner.credits).toBe(4);
  const j = input(next);
  const prepare = j.legalActions.find(
    (a) =>
      a.payload?.cardImplementationEffectKind ===
        "prepare_next_turn_reserve_trade" && a.payload?.targetCardId === target,
  );
  expect(prepare).toBeUndefined();
});

it.each([
  ["hq", "grip"],
  ["rd", "grip"],
  ["hq", "spare"],
  ["rd", "spare"],
] as const)(
  "chooses the native paid %s multiaccess route after installation from %s and reaches its actual breach",
  (server, origin) => {
    const f =
      origin === "grip" ? freshlyRiggedFromHand() : freshlyRiggedFixture();
    if (origin === "grip")
      expect(f.state.firstRunnerReinstallationThisTurn).toBeUndefined();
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
    // The R&D Interface installed from hand adds one access only on R&D.
    const stored = origin === "grip" && server === "rd" ? 4 : 3;
    expect(state.run).toMatchObject({
      successful: true,
      accessCount: stored,
      attackedServerId: action.payload?.serverId,
    });
    expect(
      state.run!.breach!.queue.filter(
        (e) => e.zone === action.payload?.serverId,
      ),
    ).toHaveLength(stored);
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
