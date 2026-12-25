import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  putCorpIceOnServer,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../../../engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedNormalMaintenanceWear } from "./normal-maintenance-draw";

afterEach(resetResidentPlanPortfolioMemory);

it("binds the current normal-maintenance ICE wear decision to Development and the exact native target", () => {
  const f = normalMaintenanceRewardFixture(0, false, false, 1);
  const target = putCorpIceOnServer(f.state, "hq", 461);
  f.state.cardInstances[target]!.rezzed = true;
  f.state.cardInstances[target]!.faceup = true;
  const state = apply(
    f.state,
    "runner",
    (a) => a.type === "repair_card" && a.source === f.targets[0],
  );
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
  const targetRef = state.cardInstances[target]!.publicInstallation;
  expect(targetRef).toBeDefined();
  expect(targetRef).not.toBe(target);
  expect(state.pendingChoice!.options.some((option) => option.id === target)).toBe(true);
  const action = getLegalActions(state, "runner")[0]!;
  const decision = chooseAiAction(input);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(decision.actionId).toBe(action.actionId);
  expect(decision.selectedChoices).toMatchObject({
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [targetRef],
  });
  expect(executor.moduleId).toBe("runner.develop_board_and_hand");
  expect(executor.moduleState).toMatchObject({
    kind: "development",
    signal: {
      normalMaintenanceWearChoice: {
        choiceId: state.pendingChoice!.choiceId,
        stateVersion: state.stateVersion,
        actionId: action.actionId,
        selectedOptionId: targetRef,
      },
    },
  });
  expect(() =>
    selectedNormalMaintenanceWear(
      input,
      { ...action, actionId: "stale" },
      portfolio,
    ),
  ).toThrow();
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.cardInstances[target]!.counters?.strain).toBe(2);
  expect(result.state.runner.heap).toContain(f.wear[0]);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});
