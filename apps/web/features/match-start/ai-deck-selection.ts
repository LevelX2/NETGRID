import type { Side } from "@netgrid/shared";
import type {
  AiDeckPolicySelection,
  HumanAiSideSelection,
  MatchFormatSelection,
  PlayMode,
} from "../../app/match-start";
import type {
  AccountMatchStartDeckSelection,
  AccountMatchStartPreferences,
} from "../account/account-match-start-preferences-client";
import type { DeckSlotSelection } from "../decks/deck-slot-selection";
import type { DeckSlotSnapshot } from "../decks/standard-deck-guide-ui";

export type AiDeckPair = NonNullable<AccountMatchStartPreferences["aiDecks"]>;

// A policy alone never authorizes reuse of the joiner's two fields.
export function matchAiDeckPolicy(
  playMode: PlayMode,
  policy: AiDeckPolicySelection,
  aiDecks: AiDeckPair | undefined,
): AiDeckPolicySelection {
  return playMode === "human_vs_ai" && policy === "selected" && !aiDecks
    ? "same_as_participant_a"
    : policy;
}

export function primaryDeckNeedsAi(
  playMode: PlayMode,
  format: MatchFormatSelection,
  policy: AiDeckPolicySelection,
  humanSide: HumanAiSideSelection,
  side: Side,
): boolean {
  if (playMode === "ai_vs_ai") return true;
  if (playMode !== "human_vs_ai") return false;
  if (format !== "rules_match") return policy === "same_as_participant_a";
  return (
    (policy === "same_as_participant_a" || policy === "selected") &&
    humanSide !== side
  );
}

export function aiDeckSlot(
  deck: AccountMatchStartDeckSelection | undefined,
  snapshots: readonly DeckSlotSnapshot[],
): DeckSlotSelection {
  return {
    source:
      deck?.kind === "account"
        ? "local"
        : deck?.kind === "random_standard"
          ? "random_standard"
          : "snapshot",
    selectedLocalDeckId: deck?.kind === "account" ? deck.cloudDeckId : "",
    selectedSnapshotId:
      deck?.kind === "standard"
        ? (snapshots.find((entry) => entry.sourceDeckId === deck.standardDeckId)
            ?.deckSnapshotId ?? "")
        : "",
  };
}
