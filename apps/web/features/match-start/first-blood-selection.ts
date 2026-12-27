import type {
  AiDifficulty,
  ApiMatchCardPool,
  CorpAiVariant,
  RulesFormatId,
  Side,
  TraceRulesProfile,
} from "@netgrid/shared";
import { deckFingerprint, type EditableDeck } from "../decks/deck-table-model";
import type { DeckSlotSnapshot } from "../decks/standard-deck-guide-ui";
import type { DeckSlotSelection } from "../decks/deck-slot-selection";
import type { DeckPlan } from "../decks/DeckPlanRows";
import type {
  AiDeckPolicySelection,
  HumanAiSideSelection,
  MatchFormatSelection,
  PlayMode,
} from "./match-start";
import { usesSecondaryDeckSelection } from "./deck-selection-payload";
import { WEB_AI_LEVELS } from "./match-setup-form";
import { primaryDeckNeedsAi } from "./ai-deck-selection";

export type AdviceRequest = {
  side: Side;
  variant: "runner" | CorpAiVariant;
  difficulty: AiDifficulty;
  format: RulesFormatId;
  pool: ApiMatchCardPool;
  traceRules: TraceRulesProfile;
  agendaPointsToWin: number;
  list:
    | { source: "snapshot"; id: string; version: string }
    | { source: "local"; deck: EditableDeck };
};
export type DeckWarning = {
  method: DeckPlan["goals"][number]["methods"][number];
  secondary: boolean;
  reason: "missedHit" | "setup" | "transition" | "finish" | "pivot";
};
export type RouteSupport = {
  goal: DeckPlan["goals"][number]["goal"];
  method: DeckWarning["method"];
  level: "supported" | "partial" | "unsupported" | "unverified";
  scope?: "immediateHit";
};
export type AdviceResult =
  | { status: "unavailable" }
  | {
      status: "ready";
      plan: DeckPlan;
      support: RouteSupport[];
      warnings: DeckWarning[];
    };
type SlotPair = Record<Side, DeckSlotSelection>;
export type AdviceContext = {
  playMode: PlayMode;
  matchFormat: MatchFormatSelection;
  aiDeckPolicy: AiDeckPolicySelection;
  humanSide: HumanAiSideSelection;
  primary: SlotPair;
  secondary: SlotPair;
  snapshots: Record<Side, DeckSlotSnapshot[]>;
  localDecks: (EditableDeck & Pick<DeckSlotSnapshot, "formatReports">)[];
  savedFingerprints: Readonly<Record<string, string>>;
  corpAiVariant: CorpAiVariant;
  rules: Pick<
    AdviceRequest,
    "format" | "pool" | "traceRules" | "agendaPointsToWin"
  >;
};

// The raw selection is the authority. Never consult a seed, a resolved random
// snapshot or the other player's saved preferences.
export function adviceSelections(input: AdviceContext) {
  const { playMode, matchFormat, aiDeckPolicy, humanSide } = input;
  if (
    playMode === "human_vs_human" ||
    (aiDeckPolicy !== "selected" && aiDeckPolicy !== "same_as_participant_a")
  )
    return [];
  const separate = usesSecondaryDeckSelection({
    ...input,
    testSetupMode: false,
  });
  const swapping = matchFormat === "two_game_side_swap";
  const conditional =
    playMode === "human_vs_ai" && !swapping && humanSide === "random";
  const entries = [];
  for (const slot of ["primary", "secondary"] as const) {
    if (slot === "secondary" && !separate) continue;
    for (const side of ["runner", "corp"] as const) {
      if (
        slot === "primary" &&
        !primaryDeckNeedsAi(
          playMode,
          matchFormat,
          aiDeckPolicy,
          humanSide,
          side,
        )
      )
        continue;
      if (playMode === "human_vs_ai" && !swapping && humanSide === side)
        continue;
      const selection = input[slot][side];
      if (selection.source === "random_standard") continue;
      const eligible = (deck: Pick<DeckSlotSnapshot, "formatReports">) =>
        deck.formatReports?.some(
          (r) =>
            r.rulesFormatId === input.rules.format &&
            r.playable &&
            r.aiPlayable,
        );
      let deckName: string;
      let list: AdviceRequest["list"];
      if (selection.source === "snapshot") {
        const snapshot = input.snapshots[side].find(
          (s) => s.deckSnapshotId === selection.selectedSnapshotId,
        );
        if (!snapshot?.standardDeckVersion || !eligible(snapshot)) continue;
        deckName = snapshot.name;
        list = {
          source: "snapshot",
          id: snapshot.sourceDeckId,
          version: snapshot.standardDeckVersion,
        };
      } else {
        const local = input.localDecks.find(
          (d) => d.side === side && d.deckId === selection.selectedLocalDeckId,
        );
        if (
          !local ||
          !eligible(local) ||
          input.savedFingerprints[local.deckId] !== deckFingerprint(local)
        )
          continue;
        const {
          deckId,
          deckVersion,
          identityCardId,
          cardPoolSnapshotId,
          formatProfileId,
          createdAt,
          updatedAt,
          cards,
          name,
        } = local;
        deckName = name;
        list = {
          source: "local",
          deck: {
            side,
            deckId,
            deckVersion,
            identityCardId,
            cardPoolSnapshotId,
            formatProfileId,
            createdAt,
            updatedAt,
            cards,
            name,
            ...(local.cardPoolVersion
              ? { cardPoolVersion: local.cardPoolVersion }
              : {}),
            ...(local.formatProfileVersion
              ? { formatProfileVersion: local.formatProfileVersion }
              : {}),
          },
        };
      }
      const request: AdviceRequest = {
        ...input.rules,
        side,
        list,
        variant: side === "runner" ? "runner" : input.corpAiVariant,
        difficulty:
          side === "runner"
            ? WEB_AI_LEVELS.runnerDifficulty
            : WEB_AI_LEVELS.corpDifficulty,
      };
      const participant =
        playMode === "human_vs_ai" ||
        slot === "secondary" ||
        (!swapping && side === "corp")
          ? "B"
          : "A";
      const pair = playMode === "ai_vs_ai" && separate ? participant : null;
      const body = JSON.stringify(request);
      entries.push({
        deckName,
        request,
        body,
        conditional,
        pair,
        key: JSON.stringify([
          playMode,
          matchFormat,
          aiDeckPolicy,
          humanSide,
          participant,
          slot,
          body,
        ]),
      });
    }
  }
  return entries;
}
export type AdviceSelection = ReturnType<typeof adviceSelections>[number];
