import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  moveCorpCardCopyToHq,
  putCorpRootInRemote,
  putCorpIceOnServer,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  firstDamageRewardFixture,
  setGripCount,
  startDamageEncounter,
  sufferEncounterDamage,
  finishTurn,
} from "../../../../engine/src/test-fixtures/first-damage-reward-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedNormalMaintenanceDraw } from "./normal-maintenance-draw";

afterEach(resetResidentPlanPortfolioMemory);

it.each(["run", "corp_turn", "empty", "unfunded_tax"] as const)(
  "natively resolves the first-damage choice in %s through Development and applies it",
  (mode) => {
    const f = firstDamageRewardFixture(2);
    if (mode === "empty") {
      for (const id of f.state.runner.stack.splice(0)) {
        f.state.runner.heap.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
        f.state.cardInstances[id]!.faceup = true;
      }
    }
    if (mode === "unfunded_tax") {
      const city = putCorpRootInRemote(f.state, 525);
      f.state.cardInstances[city]!.faceup = true;
      f.state.cardInstances[city]!.rezzed = true;
      f.state.runner.credits = 0;
    }
    let state: typeof f.state;
    if (mode === "corp_turn") {
      state = finishTurn(f.state);
      state.runner.tags = 1;
      const operation = moveCorpCardCopyToHq(state, 514);
      state = apply(
        state,
        "corp",
        (a) => a.type === "play_operation" && a.source === operation,
      );
    } else state = sufferEncounterDamage(startDamageEncounter(f.state, 469));
    const initial = structuredClone(state);
    const grip = state.runner.grip.length;
    const takeDraw = mode === "run" || mode === "corp_turn";
    for (let copy = 0; copy < 2; copy++) {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        eventTail: state.eventLog,
        ownDeckSnapshot: {
          deckSnapshotId: "first-damage-runner",
          side: "runner",
          cards: f.runnerDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const action = getLegalActions(state, "runner").find(
        (offered) => offered.type === "resolve_choice" &&
          offered.choiceRequirements?.some(
            (requirement) => requirement.choiceId === state.pendingChoice!.choiceId,
          ),
      )!;
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(decision.actionId).toBe(action.actionId);
      expect(decision.selectedChoices).toMatchObject({
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [takeDraw ? "draw" : "decline"],
      });
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const executor = portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!;
      expect(executor.moduleId).toBe("runner.develop_board_and_hand");
      const lease = portfolio.turnPlanExecutionLease!;
      const commitment = portfolio.turnPlanCommitment!;
      expect(lease).toMatchObject({
        sourcePlanId: commitment.sourcePlanId,
        commitmentId: commitment.commitmentId,
        actionType: "resolve_choice",
        currentBinding: {
          actionId: action.actionId,
          stateVersion: state.stateVersion,
        },
      });
      const phase = commitment.phases.find((p) => p.phaseId === lease.phaseId)!;
      expect(phase.root.planInstanceId).toBe(executor.instanceId);
      expect(phase.nodes.find((n) => n.nodeId === lease.nodeId)).toMatchObject({
        invocation: { routeKey: lease.routeKey },
        expectation: { actionType: "resolve_choice" },
      });
      expect(executor.phase).toBe("execute");
      expect(executor.moduleState).toMatchObject({
        kind: "development",
        signal: {
          actionIds: [action.actionId],
          normalMaintenanceDrawChoice: {
            choiceId: state.pendingChoice!.choiceId,
            choiceSource: "damage.first_suffered_draw",
            actionId: action.actionId,
            stateVersion: state.stateVersion,
            selectedOptionId: takeDraw ? "draw" : "decline",
          },
        },
      });
      expect(() =>
        selectedNormalMaintenanceDraw(
          input,
          { ...action, actionId: "stale" },
          portfolio,
        ),
      ).toThrow();
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      if (!applied.ok) throw Error(applied.error.message);
      state = applied.state;
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.grip).toHaveLength(grip + (takeDraw ? 2 : 0));
    if (mode === "corp_turn") expect(state.activeSide).toBe("corp");
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it("uses the native paid draw for current hand development", () => {
  const f = firstDamageRewardFixture(1);
  setGripCount(f.state, 0);
  f.state.runner.clicks = 1;
  // Every central has known damage; with an empty Grip the current need is hand growth.
  for (const [server, ice] of [
    ["hq", 469],
    ["rd", 470],
    ["archives", 446],
  ] as const) {
    const id = putCorpIceOnServer(f.state, server, ice);
    f.state.cardInstances[id]!.faceup = true;
    f.state.cardInstances[id]!.rezzed = true;
  }
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    eventTail: f.state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "first-damage-paid-draw",
      side: "runner",
      cards: f.runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const decision = chooseAiAction(input);
  const action = getLegalActions(f.state, "runner").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(action).toMatchObject({
    type: "activated_card_ability",
    source: f.sources[0],
  });
  const applied = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.runner.grip).toHaveLength(3);
  expect(applied.state.runner.credits).toBe(f.state.runner.credits - 1);
});
