import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition } from "@netgrid/shared";
import { metaTenStandardDecks } from "../meta-ten-standard-decks.test-support";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

function deck(id: string): DeckDefinition {
  const source = metaTenStandardDecks.decks.find(
    (entry) => entry.standardDeckId === id,
  );
  if (!source) throw new Error(`missing_liquidity_fixture_deck:${id}`);
  return {
    id,
    name: source.name,
    side: source.side,
    identity: source.identityCardId,
    cards: source.cards.map((entry) => ({
      id: entry.cardId,
      quantity: entry.quantity,
    })),
  };
}

afterEach(resetResidentPlanPortfolioMemory);

it("scores Liquidity Release through the existing Score owner and receives its real Engine payout", () => {
  const corpDeck = deck("standard_corp_code_rot_bitte_eintreten_2026_07_16");
  corpDeck.id = "mw-liquidity-native-corp";
  corpDeck.cards = corpDeck.cards.map((entry) =>
    entry.id === 63 ? { ...entry, id: 623 } : entry,
  );
  const runnerDeck = deck("standard_runner_rd_express_v2");
  let state = createGameAfterSetup({
    seed: "mw-liquidity-native-score",
    corpDeck,
    runnerDeck,
  });
  const draw = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  )!;
  const drawn = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!drawn.ok) throw new Error(JSON.stringify(drawn.error));
  state = drawn.state;
  RealEngineFixtureBuilder.forState(state)
    .withCorpRemoteRoot("r1", 623, 4)
    .withCorpHqSize(0)
    .withCorpCredits(0);
  const initial = structuredClone(state);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((entry) => ({
        cardId: entry.id,
        quantity: entry.quantity,
      })),
    },
  });
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(selected.type).toBe("score_agenda");
  expect(state.cardInstances[selected.source]!.definitionId).toBe(623);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(
    plan.portfolio.find(
      (entry) => entry.instanceId === plan.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
  expect(plan.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: state.stateVersion,
    stepId: expect.any(String),
  });
  expect(plan.selectedStep.stepId).toBe(plan.route!.stepId);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: selected.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw new Error(JSON.stringify(applied.error));
  state = applied.state;
  expect(state.corp.credits).toBe(3);
  expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
    onScoreGainCredits: 3,
    cardDefinitionId: 623,
  });
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
