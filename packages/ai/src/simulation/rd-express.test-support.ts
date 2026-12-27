import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import profilesData from "../../../../data/decks/deck-format-profiles-0.8.json";
import profilesData130 from "../../../../data/decks/deck-format-profiles-1.3.0.json";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  buildEngineDeck,
  CLASSIC_FORMAT_PROFILES,
  createDeckSnapshot,
  type DeckFormatProfile,
  type DeckValidationContext,
  type EditableDeck,
} from "@netgrid/decks";
import { expect } from "vitest";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";

import { simulateAiGame } from "../simulation";

export const RUNNER_DECK_ID = "standard_runner_rd_express";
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
  difficulty?: "hard";
  runnerDeckId?: string;
  corpDeckId: string;
  seed: string;
  maxActions: number;
  diagnostics?: ReturnType<typeof captureDiagnostic>[];
}) {
  const runner = standardSnapshot(params.runnerDeckId ?? RUNNER_DECK_ID);
  const corp = standardSnapshot(params.corpDeckId);
  return simulateAiGame({
    replayPolicy: "always",
    ...(params.difficulty
      ? {
          runnerDifficulty: params.difficulty,
          corpDifficulty: params.difficulty,
        }
      : {}),
    seed: params.seed,
    maxActions: params.maxActions,
    runnerDeck: buildEngineDeck(runner),
    corpDeck: buildEngineDeck(corp),
    runnerDeckMetadata: runner.publicMetadata,
    corpDeckMetadata: corp.publicMetadata,
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    ...(params.diagnostics
      ? {
          testOnlyDecisionCheckpointCapture: {
            select: ({ stateVersion }) => stateVersion >= params.maxActions - 2,
            captureOnFailure: true,
            capture: (snapshot: AiSimulationDecisionCheckpointCapture) => {
              // Avoid retaining every full game state and its growing event log.
              params.diagnostics!.push(captureDiagnostic(snapshot));
            },
          },
        }
      : {}),
  });
}

function captureDiagnostic(capture: AiSimulationDecisionCheckpointCapture) {
  return {
    actionIndex: capture.actionIndex,
    side: capture.side,
    stateVersion: capture.state.stateVersion,
    timingPoint: capture.state.timingPoint,
    clicks: capture.input.playerView.own.clicks,
    credits: capture.input.playerView.own.credits,
    stackOrRdCount: capture.input.playerView.own.stackOrRdCount,
    agendaPoints: capture.input.playerView.own.agendaPoints,
    maxHandSize: capture.input.playerView.own.maxHandSize,
    tags: capture.input.playerView.own.tags,
    pendingChoice: capture.input.playerView.pendingChoice,
    eventTail: capture.input.eventTail?.slice(-4),
    grip: capture.input.playerView.own.gripOrHq.map((card) => ({
      instanceId: card.instanceId,
      definitionId: card.definitionId,
      type: card.type,
      subtypes: card.subtypes,
      rulesText: card.rulesText,
    })),
    rig: capture.input.playerView.own.rig?.map((card) => ({
      instanceId: card.instanceId,
      definitionId: card.definitionId,
      type: card.type,
      subtypes: card.subtypes,
    })),
    legalActions: capture.input.legalActions.map((action) => ({
      actionId: action.actionId,
      type: action.type,
      source: action.source,
      payload: action.payload,
    })),
  };
}

function standardDeck(standardDeckId: string): StandardDeck {
  const deck = (standardDeckCatalog as { decks: StandardDeck[] }).decks.find(
    (candidate) => candidate.standardDeckId === standardDeckId,
  );
  if (!deck) throw new Error(`Missing standard deck ${standardDeckId}.`);
  return deck;
}

export function standardSnapshot(standardDeckId: string) {
  return snapshot(standardDeck(standardDeckId));
}

export function standardSnapshotWithReplacement(
  standardDeckId: string,
  from: number,
  to: number,
) {
  const deck = standardDeck(standardDeckId);
  return snapshot({
    ...deck,
    standardDeckId: `${standardDeckId}_${from}_to_${to}`,
    cards: deck.cards.map((c) =>
      c.cardId === from ? { ...c, cardId: to } : c,
    ),
  });
}

function snapshot(deck: StandardDeck) {
  const profile = [
    ...(profilesData.profiles as DeckFormatProfile[]),
    ...(profilesData130.profiles as DeckFormatProfile[]),
    ...CLASSIC_FORMAT_PROFILES,
  ]
    .reverse()
    .find(
      (candidate) =>
        candidate.profileId === deck.formatProfileId &&
        candidate.version === deck.formatProfileVersion,
    );
  if (!profile)
    throw new Error(`Missing deck format profile for ${deck.standardDeckId}.`);

  const now = `${standardDeckCatalog.curatedAt}T00:00:00.000Z`;
  const editable: EditableDeck = {
    deckId: deck.standardDeckId,
    deckVersion: "1",
    name: deck.name,
    side: deck.side,
    identityCardId: deck.identityCardId,
    cardPoolSnapshotId: deck.cardPoolSnapshotId,
    cardPoolVersion: deck.cardPoolVersion,
    formatProfileId: deck.formatProfileId,
    formatProfileVersion: deck.formatProfileVersion,
    cards: deck.cards,
    createdAt: now,
    updatedAt: now,
  };
  const context: DeckValidationContext = {
    cardsById: createRuntimeCardsById(),
    profile,
  };
  return createDeckSnapshot(editable, context, {
    snapshotId: `standard_${deck.standardDeckId}_${deck.version}`,
    ...(profile.rulesBaselineIds[0]
      ? { rulesBaselineId: profile.rulesBaselineIds[0] }
      : {}),
  });
}

export function assertSimulation({
  runnerDeckId,
  corpDeckId,
  seed,
  maxActions,
}: {
  runnerDeckId?: string;
  corpDeckId: string;
  seed: string;
  maxActions: number;
}) {
  const diagnostics: ReturnType<typeof captureDiagnostic>[] = [];
  const summary = simulateStandardGame({
    ...(runnerDeckId ? { runnerDeckId } : {}),
    corpDeckId,
    seed,
    maxActions,
    diagnostics,
  });

  expect(summary.errors, JSON.stringify(diagnostics, undefined, 2)).toEqual([]);
  expect(summary.runtimeFailures).toEqual([]);
  expect(summary.metrics.illegalActions).toBe(0);
  expect(summary.replayOk).toBe(true);
}
