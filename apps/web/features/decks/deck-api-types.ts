import { type CardDefinitionId } from "@netgrid/shared";
import type { DeckPublicMetadata, Side } from "@netgrid/shared";

import type { DeckCardEntry, EditableDeck } from "./deck-table-model";

export type DeckTemplate = {
  templateId: string;
  sourceDeckId: string;
  name: string;
  side: Side;
  identityCardId: CardDefinitionId;
  editableCopyAllowed: boolean;
  cards: DeckCardEntry[];
};

import type { DeckValidationResult } from "@netgrid/decks";
export type { DeckValidationResult } from "@netgrid/decks";

export type DeckSnapshot = {
  iconId?: import("@netgrid/shared").DeckIconId;
  deckSnapshotId: string;
  sourceDeckId: string;
  deckVersion: string;
  name: string;
  side: Side;
  identityCardId: CardDefinitionId;
  cardPoolSnapshotId: string;
  cardPoolVersion?: string;
  formatProfileId: string;
  formatProfileVersion?: string;
  rulesBaselineId: string;
  immutable: boolean;
  cards: DeckCardEntry[];
  validation: DeckValidationResult;
  publicMetadata: DeckPublicMetadata;
  deckHash: string;
};

export type DeckSnapshotsResponse = {
  snapshots: DeckSnapshot[];
};

export type DeckTemplatesResponse = {
  templates: DeckTemplate[];
};

export type DeckValidationResponse = {
  validation: DeckValidationResult;
  snapshot: DeckSnapshot | null;
  error?: { message: string };
};

export type DeckLibraryResponse = {
  decks?: EditableDeck[];
  storagePath?: string;
  error?: { message: string };
};
