import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  putCorpRootInRemote,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../../../engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedNormalMaintenanceDraw } from "./normal-maintenance-draw";

afterEach(resetResidentPlanPortfolioMemory);

it.each(["draw", "empty", "unfunded_tax"] as const)(
  "natively resolves %s through the current Development plan",
  (mode) => {
    const f = normalMaintenanceRewardFixture(2);
    if (mode === "empty") {
      for (const id of f.state.runner.stack.splice(0)) {
        f.state.runner.heap.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      }
    }
    if (mode === "unfunded_tax") {
      const city = putCorpRootInRemote(f.state, 525);
      f.state.cardInstances[city]!.faceup = true;
      f.state.cardInstances[city]!.rezzed = true;
      f.state.runner.credits = 2;
    }
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "repair_card" && a.source === f.targets[0],
    );
    const initial = structuredClone(state);
    const grip = state.runner.grip.length;
    for (let copy = 0; copy < 2; copy++) {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        eventTail: state.eventLog,
        ownDeckSnapshot: {
          deckSnapshotId: "normal-maintenance-runner",
          side: "runner",
          cards: f.runnerDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const action = getLegalActions(state, "runner")[0]!;
      expect(
        input.playerView.pendingChoice?.options[0]?.runnerDrawProjection,
      ).toBeDefined();
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(decision.actionId).toBe(action.actionId);
      expect(decision.selectedChoices).toMatchObject({
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [mode === "draw" ? "draw" : "decline"],
      });
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const executor = portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!;
      expect(executor.moduleId).toBe("runner.develop_board_and_hand");
      expect(executor.moduleState).toMatchObject({
        kind: "development",
        signal: {
          actionIds: [action.actionId],
          normalMaintenanceDrawChoice: {
            choiceId: state.pendingChoice!.choiceId,
            actionId: action.actionId,
            stateVersion: state.stateVersion,
            selectedOptionId: mode === "draw" ? "draw" : "decline",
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
    expect(state.runner.grip).toHaveLength(grip + (mode === "draw" ? 4 : 0));
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);
