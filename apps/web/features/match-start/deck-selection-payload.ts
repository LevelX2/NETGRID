import type {
  AiDeckPolicySelection,
  MatchFormatSelection,
  PlayMode,
} from "../../app/match-start";

type DeckSelectionContext = {
  playMode: PlayMode;
  matchFormat: MatchFormatSelection;
  aiDeckPolicy: AiDeckPolicySelection;
  testSetupMode: boolean;
};

export function usesSecondaryDeckSelection(
  input: DeckSelectionContext,
): boolean {
  return (
    (input.playMode === "human_vs_human" && input.testSetupMode) ||
    (((input.playMode === "human_vs_ai" &&
      input.matchFormat !== "rules_match") ||
      (input.playMode === "ai_vs_ai" &&
        input.matchFormat === "two_game_side_swap")) &&
      input.aiDeckPolicy === "selected")
  );
}

export function buildMatchStartDeckPayload<T>(
  input: DeckSelectionContext & { primaryDecks: T; secondaryDecks?: T },
): {
  participantADecks: T;
  participantBDecks?: T;
  aiDeckPolicy?: AiDeckPolicySelection;
} {
  const separate = usesSecondaryDeckSelection(input);
  if (separate && input.secondaryDecks === undefined)
    throw new Error("match_start_secondary_deck_selection_missing");
  const opponentDecks = separate
    ? input.secondaryDecks
    : input.playMode !== "human_vs_human" && input.aiDeckPolicy === "selected"
      ? input.primaryDecks
      : undefined;
  return {
    participantADecks: input.primaryDecks,
    ...(opponentDecks !== undefined
      ? { participantBDecks: opponentDecks }
      : {}),
    ...(input.playMode !== "human_vs_human"
      ? { aiDeckPolicy: input.aiDeckPolicy }
      : {}),
  };
}
