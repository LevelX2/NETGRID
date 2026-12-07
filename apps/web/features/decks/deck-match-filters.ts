import {
  isRulesFormatId,
  RULES_FORMAT_REVISION,
  DEFAULT_RULES_FORMAT,
  type RulesFormatId,
  matchCardPoolIncludes,
  type CardDefinitionId,
} from "@netgrid/shared";
import type { Side } from "@netgrid/shared";
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "@netgrid/runtime-data/product-default-decks";

import type { MatchCardPoolSelection } from "../../app/match-start";
import type { DeckCardEntry, EditableDeck } from "./deck-table-model";

export const DEFAULT_RUNNER_SNAPSHOT_ID = PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID;
export const DEFAULT_CORP_SNAPSHOT_ID = PRODUCT_DEFAULT_CORP_SNAPSHOT_ID;
export const DEFAULT_DECK_CARD_POOL_SNAPSHOT_ID = "card-snapshot-0.8";
export const DEFAULT_DECK_CARD_POOL_VERSION = "private-local-onr-v1";
export const DEFAULT_DECK_FORMAT_PROFILE_ID = DEFAULT_RULES_FORMAT;
export const DEFAULT_DECK_FORMAT_PROFILE_VERSION = RULES_FORMAT_REVISION;
export const CLASSIC_DECK_CARD_POOL_VERSION =
  "private-local-onr-v1-plus-classic-playtest";
export const CLASSIC_DECK_FORMAT_PROFILE_ID =
  "netgrid_private_local_classic_playtest_v1";
export const CLASSIC_DECK_FORMAT_PROFILE_VERSION = "1.0.0";
export const PROTEUS_DECK_CARD_POOL_VERSION =
  "private-local-onr-v1-plus-proteus-playtest";
export const PROTEUS_DECK_FORMAT_PROFILE_ID =
  "netgrid_private_local_proteus_playtest_v1";
export const PROTEUS_DECK_FORMAT_PROFILE_VERSION = "1.0.0";
export const CLASSIC_PROTEUS_DECK_CARD_POOL_VERSION =
  "private-local-onr-v1-plus-classic-proteus-playtest";
export const CLASSIC_PROTEUS_DECK_FORMAT_PROFILE_ID =
  "netgrid_private_local_classic_proteus_playtest_v1";
export const CLASSIC_PROTEUS_DECK_FORMAT_PROFILE_VERSION = "1.0.0";
export const DEFAULT_IDENTITY_BY_SIDE: Record<Side, CardDefinitionId> = {
  runner: 587,
  corp: 3,
};

const ADDITIVE_FORMAT_PROFILE_IDS = new Set([
  CLASSIC_DECK_FORMAT_PROFILE_ID,
  PROTEUS_DECK_FORMAT_PROFILE_ID,
  CLASSIC_PROTEUS_DECK_FORMAT_PROFILE_ID,
]);

export function matchCardPoolIncludesClassic(
  matchCardPool: MatchCardPoolSelection,
): boolean {
  return matchCardPoolIncludes(matchCardPool, "classic");
}

export function matchCardPoolIncludesProteus(
  matchCardPool: MatchCardPoolSelection,
): boolean {
  return matchCardPoolIncludes(matchCardPool, "proteus");
}

export function deckProfileForMatchCardPool(
  matchCardPool: MatchCardPoolSelection,
  rulesFormatId: RulesFormatId = DEFAULT_RULES_FORMAT,
) {
  return {
    cardPoolVersion: matchCardPool,
    formatProfileId: rulesFormatId,
    formatProfileVersion: RULES_FORMAT_REVISION,
  };
}

type CardSetsById = Readonly<Record<CardDefinitionId, { setId: string }>>;

type DeckSnapshotForMatchPool = {
  formatProfileId: string;
  cards: DeckCardEntry[];
};

type CatalogCardForDeckEditor = {
  side: Side;
  type: string;
  statuses: {
    catalog_ready: boolean;
    playable: boolean;
    deck_legal: boolean;
  };
};

export function snapshotAllowedForMatchCardPool(
  snapshot: DeckSnapshotForMatchPool,
  matchCardPool: MatchCardPoolSelection,
  cardSetsById: CardSetsById,
): boolean {
  return snapshot.cards.every((entry) =>
    cardIdAllowedForMatchCardPool(entry.cardId, matchCardPool, cardSetsById),
  );
}

export function editableDeckAllowedForMatchCardPool(
  deck: EditableDeck,
  matchCardPool: MatchCardPoolSelection,
  cardSetsById: CardSetsById,
): boolean {
  return deck.cards.every((entry) =>
    cardIdAllowedForMatchCardPool(entry.cardId, matchCardPool, cardSetsById),
  );
}

export function catalogCardAllowedForDeckEditor(
  card: CatalogCardForDeckEditor,
  deck: EditableDeck | null,
): boolean {
  if (deck && card.side !== deck.side) return false;
  if (card.type === "identity") return false;
  if (
    deck &&
    (isRulesFormatId(deck.formatProfileId) ||
      ADDITIVE_FORMAT_PROFILE_IDS.has(deck.formatProfileId))
  )
    return card.statuses.catalog_ready;
  return card.statuses.playable && card.statuses.deck_legal;
}

function cardIdAllowedForMatchCardPool(
  cardId: CardDefinitionId,
  matchCardPool: MatchCardPoolSelection,
  cardSetsById: CardSetsById,
): boolean {
  const cardSet = cardSetsById[cardId];
  if (!cardSet) return false;
  return (
    cardSet.setId === "system" ||
    cardSet.setId === "testset" ||
    matchCardPoolIncludes(matchCardPool, cardSet.setId)
  );
}
