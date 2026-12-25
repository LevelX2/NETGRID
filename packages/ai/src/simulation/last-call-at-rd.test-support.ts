import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import type { DeckDefinition } from "@netgrid/shared";
import { expect } from "vitest";
import { simulateAiGame } from "../simulation";
import type {
  AiSimulationDecisionCheckpointCapture,
  AiSimulationAppliedActionCapture,
} from "./ai-simulation-config";
export const RUNNER_DECK_ID = "standard_runner_last_call_at_rd";
const RUNNER_DECK_HASH = "standard-deck:76a00e66";
type StandardDeck = {
  standardDeckId: string;
  version: string;
  name: string;
  side: "runner" | "corp";
  identityCardId: number;
  cards: Array<{ cardId: number; quantity: number }>;
  cardPoolSnapshotId: string;
  cardPoolVersion: string;
  formatProfileId: string;
  formatProfileVersion: string;
  deckHash?: string;
};

export function simulateStandardGame(params: {
  seed: string;
  corpDeckId: string;
  maxActions?: number;
  captures?: AiSimulationDecisionCheckpointCapture[];
  runnerCards?: StandardDeck["cards"];
  runnerDeckHash?: string;
  capturePredicate?: (
    snapshot: AiSimulationDecisionCheckpointCapture,
  ) => boolean;
  onApplied?: (capture: AiSimulationAppliedActionCapture) => void;
  onCapture?: (snapshot: AiSimulationDecisionCheckpointCapture) => void;
}) {
  const runner = standardDeck(RUNNER_DECK_ID);
  const runnerForSimulation =
    params.runnerCards === undefined
      ? runner
      : { ...runner, cards: params.runnerCards };
  const corp = standardDeck(params.corpDeckId);
  const maxActions = params.maxActions ?? 480;
  return simulateAiGame({
    replayPolicy: "always",
    seed: params.seed,
    ...(params.onApplied
      ? { diagnosticAppliedActionCapture: params.onApplied }
      : {}),
    maxActions,
    runnerDeck: deckDefinition(runnerForSimulation),
    corpDeck: deckDefinition(corp),
    runnerDeckMetadata: deckMetadata(
      runnerForSimulation,
      params.runnerDeckHash ?? RUNNER_DECK_HASH,
    ),
    corpDeckMetadata: deckMetadata(
      corp,
      corp.deckHash ?? `standard-deck:${corp.standardDeckId}`,
    ),
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    ...(params.captures && params.capturePredicate
      ? {
          testOnlyDecisionCheckpointCapture: {
            actionIndices: Array.from(
              { length: maxActions },
              (_, index) => index,
            ),
            capture: (snapshot: AiSimulationDecisionCheckpointCapture) => {
              params.onCapture?.(snapshot);
              if (params.capturePredicate!(snapshot))
                params.captures!.push(snapshot);
            },
          },
        }
      : {}),
  });
}

export function singletonKeyCardRegressionCards(): StandardDeck["cards"] {
  const quantities = new Map([
    [288, 2],
    [298, 2],
    [335, 1],
    [391, 1],
  ]);
  return standardDeck(RUNNER_DECK_ID).cards.map((card) => ({
    ...card,
    quantity: quantities.get(card.cardId) ?? card.quantity,
  }));
}

export function standardDeck(standardDeckId: string): StandardDeck {
  const deck = (standardDeckCatalog as { decks: StandardDeck[] }).decks.find(
    (candidate) => candidate.standardDeckId === standardDeckId,
  );
  if (!deck) throw new Error(`Missing standard deck ${standardDeckId}.`);
  return deck;
}

export function deckDefinition(deck: StandardDeck): DeckDefinition {
  return {
    id: `${deck.standardDeckId}_${deck.version}`,
    name: deck.name,
    side: deck.side,
    identity: deck.identityCardId,
    cards: deck.cards.map((card) => ({
      id: card.cardId,
      quantity: card.quantity,
    })),
  };
}

function deckMetadata(deck: StandardDeck, deckHash: string) {
  return {
    side: deck.side,
    identityCardId: deck.identityCardId,
    deckName: deck.name,
    cardPoolSnapshotId: deck.cardPoolSnapshotId,
    cardPoolVersion: deck.cardPoolVersion,
    formatProfileId: deck.formatProfileId,
    formatProfileVersion: deck.formatProfileVersion,
    deckHash,
  };
}

export function assertRegularReplay(
  summary: ReturnType<typeof simulateAiGame>,
): void {
  expect(summary.runtimeFailures).toEqual([]);
  expect(summary.errors).toEqual([]);
  expect(summary.terminationKind).toBe("game_result");
  expect(summary.metrics.illegalActions).toBe(0);
  expect(summary.replayOk).toBe(true);
  expect(summary.replayErrors).toEqual([]);
}
