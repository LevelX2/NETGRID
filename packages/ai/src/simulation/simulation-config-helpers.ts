import {
  type DeckSnapshot,
  buildEngineDeck,
  validateDeckSnapshot,
  classicFormatProfile,
} from "@netgrid/decks";
import { DEFAULT_RULES_FORMAT } from "@netgrid/shared";
import { RUNTIME_CARDS } from "../ai-hints";
import type { AiSimulationConfig } from "./ai-simulation-config";
import {
  type DeckDefinition,
  type DeckPublicMetadata,
  type Side,
} from "@netgrid/shared";

import { type AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { type SimulationControllerMode } from "./simulation-types";

type SimulationControllerConfig = {
  readonly runnerControllerMode?: SimulationControllerMode;
  readonly corpControllerMode?: SimulationControllerMode;
};

type SimulationDeckConfigInput<
  RunnerDeckId extends string = string,
  CorpDeckId extends string = string,
> = {
  readonly runnerDeckId?: RunnerDeckId;
  readonly corpDeckId?: CorpDeckId;
  readonly runnerDeck?: DeckDefinition;
  readonly corpDeck?: DeckDefinition;
  readonly runnerDeckMetadata?: DeckPublicMetadata;
  readonly corpDeckMetadata?: DeckPublicMetadata;
};

type SimulationDefaultDeckIds<
  RunnerDeckId extends string,
  CorpDeckId extends string,
> = {
  readonly runnerDeckId: RunnerDeckId;
  readonly corpDeckId: CorpDeckId;
};

export type SimulationDeckConfigSelection<
  RunnerDeckId extends string = string,
  CorpDeckId extends string = string,
> = Pick<
  SimulationDeckConfigInput<RunnerDeckId, CorpDeckId>,
  | "runnerDeckId"
  | "corpDeckId"
  | "runnerDeck"
  | "corpDeck"
  | "runnerDeckMetadata"
  | "corpDeckMetadata"
>;

export function controllerModeForSide(
  side: Side,
  config: SimulationControllerConfig,
): SimulationControllerMode {
  return side === "runner"
    ? (config.runnerControllerMode ?? "current_candidate")
    : (config.corpControllerMode ?? "current_candidate");
}

/** A snapshot is an alternative to raw deck inputs, never a label attached to another list. */
export function bindSimulationDecks(
  config: AiSimulationConfig,
): AiSimulationConfig {
  if (!config.deckSnapshots) return config;
  const bound = { ...config };
  for (const side of ["runner", "corp"] as const) {
    const source = config.deckSnapshots[side];
    if (!source) continue;
    const metadata = source.publicMetadata;
    if (
      config[`${side}Deck`] ||
      config[`${side}DeckId`] ||
      config[`${side}DeckMetadata`] ||
      source.side !== side ||
      !source.sourceDeckId ||
      !validateDeckSnapshot(source, {
        cardsById: RUNTIME_CARDS,
        profile: classicFormatProfile(
          config.rulesFormatId ?? DEFAULT_RULES_FORMAT,
        ),
        requireAiSupported: true,
      }).ok
    )
      throw Error(`simulation_deck_snapshot_mismatch:${side}`);
    bound[`${side}Deck`] = buildEngineDeck(source);
    bound[`${side}DeckMetadata`] = metadata;
  }
  return bound;
}

export function deckSnapshotForSimulation(
  deck: DeckDefinition & { readonly sourceDeckId?: string },
  publicMetadata?: DeckPublicMetadata,
  source?: DeckSnapshot,
): AiDeckStrategyDeckSnapshot {
  if (source) {
    const {
      deckSnapshotId,
      sourceDeckId,
      side,
      cardPoolSnapshotId,
      formatProfileId,
      deckHash,
      cards,
    } = source;
    return {
      deckSnapshotId,
      sourceDeckId,
      side,
      cardPoolSnapshotId,
      formatProfileId,
      deckHash,
      publicMetadata: source.publicMetadata,
      cards: cards.map(({ cardId, quantity }) => ({ cardId, quantity })),
    };
  }
  return {
    deckSnapshotId: `${deck.id}:simulation`,
    ...(deck.sourceDeckId ? { sourceDeckId: deck.sourceDeckId } : {}),
    side: deck.side,
    ...(publicMetadata?.formatProfileId
      ? { formatProfileId: publicMetadata.formatProfileId }
      : {}),
    ...(publicMetadata ? { publicMetadata } : {}),
    cards: deck.cards.map((card) => ({
      cardId: card.id,
      quantity: card.quantity,
    })),
  };
}

export function profileIdForMode(
  side: Side,
  mode: SimulationControllerMode,
): string {
  switch (mode) {
    case "random_legal_bot":
      return side === "runner"
        ? "runner-random-legal-control"
        : "corp-random-legal-control";
    case "current_candidate":
      return side === "runner"
        ? "runner-ai-v1.4.2-normal"
        : "corp-ai-v1.4.2-normal";
  }
}

export function simulationDeckConfig<
  RunnerDeckId extends string,
  CorpDeckId extends string,
>(
  config: SimulationDeckConfigInput<RunnerDeckId, CorpDeckId>,
  defaultDeckIds: SimulationDefaultDeckIds<RunnerDeckId, CorpDeckId>,
): SimulationDeckConfigSelection<RunnerDeckId, CorpDeckId> {
  return {
    ...(config.runnerDeck
      ? { runnerDeck: config.runnerDeck }
      : {
          runnerDeckId: config.runnerDeckId ?? defaultDeckIds.runnerDeckId,
        }),
    ...(config.corpDeck
      ? { corpDeck: config.corpDeck }
      : { corpDeckId: config.corpDeckId ?? defaultDeckIds.corpDeckId }),
    ...(config.runnerDeckMetadata
      ? { runnerDeckMetadata: config.runnerDeckMetadata }
      : {}),
    ...(config.corpDeckMetadata
      ? { corpDeckMetadata: config.corpDeckMetadata }
      : {}),
  };
}
