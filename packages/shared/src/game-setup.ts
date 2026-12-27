import type { MatchRandomAlgorithm } from "./random-algorithm";
import type { Side, TraceRulesProfile } from "./game-types";
import type { CardDefinitionId } from "./identifiers";
import type { RulesBaseline } from "./baselines";

export type DeckDefinition = {
  id: string;
  name: string;
  side: Side;
  identity: CardDefinitionId;
  cards: Array<{ id: CardDefinitionId; quantity: number }>;
};

export type DeckPublicMetadata = {
  side: Side;
  identityCardId: CardDefinitionId;
  deckName: string;
  cardPoolSnapshotId: string;
  cardPoolVersion?: string;
  formatProfileId: string;
  formatProfileVersion?: string;
  deckHash: string;
};

/** What a player may know about the opposing deck: the open identity and the
 * agreed card pool. Name and hash would identify a known deck list. */
export type OpponentDeckPublicMetadata = Pick<
  DeckPublicMetadata,
  | "side"
  | "identityCardId"
  | "cardPoolSnapshotId"
  | "cardPoolVersion"
  | "formatProfileId"
  | "formatProfileVersion"
> & {
  /** Added by the server for an assigned AI deck only. */
  deckName?: string;
};

export function opponentDeckPublicMetadata(
  deck: DeckPublicMetadata,
): OpponentDeckPublicMetadata {
  return {
    side: deck.side,
    identityCardId: deck.identityCardId,
    cardPoolSnapshotId: deck.cardPoolSnapshotId,
    ...(deck.cardPoolVersion ? { cardPoolVersion: deck.cardPoolVersion } : {}),
    formatProfileId: deck.formatProfileId,
    ...(deck.formatProfileVersion
      ? { formatProfileVersion: deck.formatProfileVersion }
      : {}),
  };
}

export type StandardDeckGuideRef = {
  standardDeckId: string;
};

export type PlayerController = {
  controllerId: string;
  side: Side;
  type: "human_local" | "human_remote" | "ai" | "replay";
  displayName?: string;
  profileId?: string;
  difficulty?: AiDifficulty;
};

export type AiDifficulty = "easy" | "normal" | "hard";

export const CORP_AI_VARIANTS = {
  oldboy: { name: "OldBoy", version: "0.9" },
  maestro: { name: "Maestro", version: "0.1" },
} as const;
export type CorpAiVariant = keyof typeof CORP_AI_VARIANTS;
/** Product wording only; persisted controller metadata and profile IDs stay unchanged. */
export function corpBotDisplayName(variant: CorpAiVariant): string {
  const { name, version } = CORP_AI_VARIANTS[variant];
  return `${variant === "oldboy" ? "Oldboy" : name} ${version}`;
}

export function isCorpAiVariant(value: unknown): value is CorpAiVariant {
  return typeof value === "string" && Object.hasOwn(CORP_AI_VARIANTS, value);
}

export type CreateGameConfig = {
  rulesFormatId?: import("./rules-format").RulesFormatId;
  matchId?: string;
  seed?: string;
  randomAlgorithm?: MatchRandomAlgorithm;
  baseline?: RulesBaseline;
  runnerDeck?: DeckDefinition;
  corpDeck?: DeckDefinition;
  runnerDeckMetadata?: DeckPublicMetadata;
  corpDeckMetadata?: DeckPublicMetadata;
  agendaPointsToWin?: number;
  traceRulesProfile?: TraceRulesProfile;
  setupMode?: "explicit" | "completed";
  controllers?: {
    runner: PlayerController;
    corp: PlayerController;
  };
};

export type SetupState = {
  status: "mulligan_runner" | "mulligan_corp" | "complete";
  initialHandSize: number;
  resolved: Partial<Record<Side, "keep" | "mulligan">>;
  mulligansTaken: Partial<Record<Side, number>>;
};
