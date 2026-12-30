import {
  applyAction,
  createGame,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type DeckDefinition } from "@netgrid/shared";
import { beforeEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../ai-runtime-public-entrypoints";
import { evaluateRunnerOpeningHand } from "../deck-opening-hand";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "./real-engine-fixture-builder";

// Controlled current-rules position from P694/SP-828's five visible cards.
// This compares the setup decision, not a purported better whole-game outcome.
const historical = [50, 37, 54, 56, 51];
const runnerDeck: DeckDefinition = {
  ...DEMO_DECKS.demo_runner_001,
  id: "opening-economy-consumer",
  name: "opening-economy-consumer",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[...historical, 41, 31].map((id) => ({ id, quantity: 1 })),
  ],
};
beforeEach(() => resetResidentPlanPortfolioMemory());

it.each([
  {
    name: "the original restricted-only hand",
    cards: historical,
    choice: "mulligan",
    economy: 0,
  },
  {
    name: "a real income event alongside the restricted provider",
    cards: [50, 37, 41, 56, 51],
    choice: "keep",
    economy: 1,
  },
  {
    name: "real breaker access alongside the restricted provider",
    cards: [31, 37, 54, 56, 51],
    choice: "keep",
    economy: 0,
  },
])(
  "evaluates $name through the native setup action",
  ({ cards, choice, economy }) => {
    const state = createGame({ seed: "sp828-opening-consumer", runnerDeck });
    const fixture =
      RealEngineFixtureBuilder.forState(state).withRunnerGripSize(0);
    for (const id of cards) fixture.withRunnerCardInGrip(id);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const assessment = evaluateRunnerOpeningHand(input);
    expect(assessment.evidence).toContain(`opening_economy:${economy}`);
    expect(assessment.decision).toBe(choice);
    const decision = chooseRunnerAction(input);
    const setupAction = getLegalActions(state, "runner").find((action) =>
      action.choiceRequirements?.some(
        (requirement) =>
          requirement.choiceId === input.playerView.pendingChoice?.choiceId &&
          requirement.optionIds?.includes(choice),
      ),
    );
    expect(decision.actionId).toBe(setupAction?.actionId);
    expect(decision.selectedChoices).toEqual({
      choiceId: input.playerView.pendingChoice?.choiceId,
      selectedOptionIds: [choice],
    });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "rules",
      leafExecutorInstanceId: "rules.window_resolution",
    });
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw new Error(applied.error.message);
    expect(applied.state.runner.grip).toHaveLength(5);
    expect(
      replayEvents(state, applied.state.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(applied.state),
    });
    if (choice === "keep")
      expect(applied.state.runner.grip).toEqual(state.runner.grip);
    else
      expect(applied.state.randomCounter).toBeGreaterThan(state.randomCounter);
  },
);
