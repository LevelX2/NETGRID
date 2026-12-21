import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { DeckDefinition } from "@netgrid/shared";
import { expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import fixture from "./fixtures/wartungsfenster-test-decks.json";

const runnerId = (id: number) => (id === 686 ? 313 : id === 687 ? 217 : id);

function resetNeed(clicks: number, wall: boolean, grip: number, cash = false) {
  const { runner, corp } = fixture.decks;
  const state = toRunnerTurn(
    createGameAfterSetup({
      matchId: "recycle-coverage",
      seed: "recycle-coverage",
      runnerDeck: {
        ...runner,
        cards: runner.cards.map((c) => ({ ...c, id: runnerId(c.id) })),
      } as DeckDefinition,
      corpDeck: {
        ...corp,
        cards: corp.cards.map((c) => (c.id === 622 ? { ...c, id: 491 } : c)),
      } as DeckDefinition,
    }),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(3)
    .withRunnerClicks(clicks)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(313)
    .withRunnerCardInGrip(217)
    .withRunnerCardInGrip(643)
    .withRunnerCardInGrip(644);
  if (grip >= 5) builder.withRunnerCardInGrip(cash ? 309 : 650);
  if (grip >= 6) builder.withRunnerCardInGrip(647);
  if (grip === 7) builder.withRunnerCardInGrip(653);
  if (wall) builder.withRezzedCorpIceOnServer("rd", 491);
  expect(validateGameState(state).ok).toBe(true);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      ...fixture.snapshots.runner,
      cards: fixture.snapshots.runner.cards.map((c) => ({
        ...c,
        cardId: runnerId(c.cardId),
      })),
    } as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
  });
  const reset = evaluateRunnerHandDevelopment({
    input,
    actionCandidates,
    deckCapabilities: input.ownDeckCapabilities!,
  }).find((c) => c.definitionId === 313)!;
  expect(reset.developmentRole).toBe("draw_or_search_engine");
  return reset.currentNeed;
}

it.each([4, 5])(
  "preserves a fundable wall answer when recycling %i cards",
  (size) => {
    expect(resetNeed(2, true, size)).toBe("none");
    expect(resetNeed(1, true, size)).not.toBe("none");
    expect(resetNeed(2, false, size)).not.toBe("none");
  },
);

it("keeps a free payout usable before a shrinking generic shuffle", () => {
  expect(resetNeed(3, false, 7, true)).toBe("none");
  expect(resetNeed(1, false, 7, true)).not.toBe("none");
  expect(resetNeed(3, false, 7)).not.toBe("none");
  expect(resetNeed(3, false, 5, true)).not.toBe("none");
});
