import { afterEach, expect, it } from "vitest";
import {
  createGame,
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedRunnerUniqueCleanup } from "./unique-cleanup";

afterEach(resetResidentPlanPortfolioMemory);
function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
it.each([true, false])(
  "binds Unique cleanup to Development and keeps the active copy (old active: %s)",
  (oldActive) => {
    const runnerDeck = {
      id: "unique-ai",
      name: "Unique AI probe",
      side: "runner" as const,
      identity: 587,
      cards: [{ id: 204, quantity: 2 }],
    };
    let state = createGame({
      seed: "unique-ai",
      rulesFormatId: "revised_constructed",
      setupMode: "completed",
      runnerDeck,
    });
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runner.credits = 20;
    state.runner.clicks = 4;
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (action) => action.type === "install_card",
      )!,
    );
    const oldId = state.runner.rig.resources[0]!;
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (action) => action.type === "install_card",
      )!,
    );
    const newId = state.runner.rig.resources.find((id) => id !== oldId)!;
    const inactive = state.cardInstances[oldActive ? newId : oldId]!;
    inactive.maintenance = true;
    const initial = structuredClone(state);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((entry) => ({
          cardId: entry.id,
          quantity: entry.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    if (!decision.actionId) throw Error(JSON.stringify(decision));
    const keepId = oldActive ? oldId : newId;
    const optionIds = decision.selectedChoices?.selectedOptionIds;
    const selectedCards = Array.isArray(optionIds)
      ? optionIds.map(
          (id: unknown) =>
            state.pendingChoice!.options.find((option) => option.id === id)?.value,
        )
      : undefined;
    expect({
      choiceId: decision.selectedChoices?.choiceId,
      selectedCards,
    }).toEqual({
      choiceId: state.pendingChoice!.choiceId,
      selectedCards: [keepId],
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (entry) => entry.instanceId === portfolio.executorInstanceId,
    )!;
    expect(executor.moduleId).toBe("runner.develop_board_and_hand");
    expect(executor.moduleState).toMatchObject({
      signal: {
        uniqueCleanupChoice: {
          choiceId: state.pendingChoice!.choiceId,
          actionId: decision.actionId,
          stateVersion: state.stateVersion,
          keptInstanceId: keepId,
        },
      },
    });
    const action = getLegalActions(state, "runner").find(
      (entry) => entry.actionId === decision.actionId,
    )!;
    expect(() =>
      selectedRunnerUniqueCleanup(
        input,
        { ...action, actionId: "stale" },
        portfolio,
      ),
    ).toThrow();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.rig.resources).toEqual([keepId]);
    const replay = replayEvents(
      initial,
      result.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  },
);
