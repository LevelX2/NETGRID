import type {
  DeckIconId,
  ApiMatchCardPool,
  CorpAiVariant,
  TraceRulesProfile,
  PlayerClockGraceReset,
} from "@netgrid/shared";
import type {
  DeckCardEntry,
  DeckSide,
  DeckTableLayout,
  EditableDeck,
} from "./index";
import type {
  GeneratedSealedPools,
  SealedBooster,
  SealedCard,
  SealedParticipantPool,
  SealedRecipe,
  SealedVitalPack,
} from "./sealed";

/** Server-owned acquisition mode; never accept an editable snapshot as admission. */
export type SealedDraftInput = {
  name: string;
  side: DeckSide;
  cards: (DeckCardEntry & { printingId?: string })[];
  notes?: string;
  iconId?: DeckIconId;
  tableLayout?: DeckTableLayout;
};

export type SealedDraftRecord = Readonly<{
  draftId: string;
  version: number;
  deck: EditableDeck;
}>;
export type SealedRegistrationView = Readonly<{
  side: DeckSide;
  draftId: string;
  draftVersion: number;
}>;
/** Immutable pre-allocation choices; absent only on earlier stored preparations. */
export type SealedPlaySettings = Readonly<{
  traceRulesProfile: TraceRulesProfile;
  playerClock:
    | { mode: "none" }
    | {
        mode: "player_clock";
        startingTimeMs: number;
        gracePeriodMs: number;
        graceReset: PlayerClockGraceReset;
      };
  corpAiVariant?: CorpAiVariant;
  aiTraceMode?: "off" | "detailed";
}>;
export const DEFAULT_SEALED_PLAY_SETTINGS: SealedPlaySettings = {
  traceRulesProfile: "modern_open",
  playerClock: { mode: "none" },
};
export type SealedBuildSettings = Readonly<{
  play?: SealedPlaySettings;
  timing: "sync" | "async";
  initialMinutes: 15 | 30 | 45 | 60 | 90;
  deckChange: boolean;
  betweenMinutes: 5 | 10 | 15;
  allowFallback: boolean;
  matchFormat: "rules_match" | "two_game_side_swap" | "fixed_pairing_repeat";
  gamesPlanned?: 2 | 3 | 4 | 5 | 6;
}>;
/** New requests omit inactive timing/round parameters. Stored views remain canonical. */
export type SealedBuildSettingsRequest = Omit<
  SealedBuildSettings,
  "initialMinutes" | "betweenMinutes" | "allowFallback"
> &
  Partial<
    Pick<
      SealedBuildSettings,
      "initialMinutes" | "betweenMinutes" | "allowFallback"
    >
  >;
export type SealedBuildAction = Readonly<{
  action: "begin" | "select" | "extend" | "cancel" | "postpone" | "unregister";
  draftId?: string;
  expectedVersion?: number;
  minutes?: number;
  side?: DeckSide;
}>;
export type SealedBuildView = Readonly<{
  settings: SealedBuildSettings;
  phase: "initial" | "between";
  state: "waiting" | "building" | "expired" | "frozen" | "cancelled";
  poolVisible: boolean;
  startedAt?: string;
  deadlineAt?: string;
  ownReady: boolean;
  opponentReady?: boolean;
  ownStarted: boolean;
  opponentStarted?: boolean;
  selectedDrafts: readonly SealedRegistrationView[];
  previousMatchId?: string;
  nextSide?: DeckSide;
  postponed?: boolean;
  postponeAgreed?: boolean;
  cancelAgreed?: boolean;
  /** Consent flags only, scoped to the participant; never expose pool data. */
  ownCancelRequested?: boolean;
  opponentCancelRequested?: boolean;
  consumed?: boolean;
  ownExtensionMinutes?: number;
  opponentExtensionMinutes?: number;
}>;
export type SealedSessionSummary = Readonly<{
  sessionId: string;
  createdAt: string;
  initialSide: DeckSide;
  status: "building" | "registered";
  pvp?: true;
  invitationPending?: true;
  opponentReady?: boolean;
  expiresAt?: string;
  serverTime?: string;
  matchId?: string;
  build?: SealedBuildView;
}>;
/** Preview exposes settings only, including when private pools already exist. */
export type SealedPvpProposalView = Readonly<{
  proposalId: string;
  invitationCode?: string;
  expiresAt: string;
  createdAt: string;
  recipe: SealedRecipe;
  buildSettings?: SealedBuildSettings;
  initialSide: DeckSide | "random";
  role: "owner" | "invitee";
  status: "proposed" | "accepted";
}>;
/** Only the authenticated participant's view. No seed, opponent card data,
 * private snapshot, fingerprint or hash belongs here. */
export type SealedSessionView = SealedSessionSummary &
  Readonly<{
    recipe: SealedRecipe;
    participant: 0 | 1;
    poolId: string;
    requiredSides: readonly DeckSide[];
    matchCardPool: ApiMatchCardPool;
    boosterCards: readonly SealedBooster[];
    vitalPack: SealedVitalPack | null;
    possession: readonly DeckCardEntry[];
    diagnostics: SealedParticipantPool["diagnostics"];
    drafts: readonly SealedDraftRecord[];
    registrations: readonly SealedRegistrationView[];
  }>;

export type SealedOwnershipIssue =
  | "sealed_card_invalid"
  | "sealed_card_not_owned"
  | "sealed_card_wrong_side"
  | "sealed_quantity_exceeded"
  | "sealed_printing_not_owned";

export class SealedOwnershipError extends Error {
  constructor(readonly code: SealedOwnershipIssue) {
    super(code);
    this.name = "SealedOwnershipError";
  }
}

/** Canonical quantities across rows and physical printings are compared with
 * the actual participant pool, not the set union. Copies are not consumed. */
export function validateSealedOwnership(
  entries: readonly (DeckCardEntry & { printingId?: string })[],
  side: DeckSide,
  ownCards: readonly SealedCard[],
): DeckCardEntry[] {
  const available = new Map<
    number,
    { side: DeckSide; count: number; printings: Set<string> }
  >();
  for (const card of ownCards) {
    const current = available.get(card.cardId);
    if (current) {
      if (current.side !== card.side)
        throw new SealedOwnershipError("sealed_card_invalid");
      current.count++;
      current.printings.add(card.printingId);
    } else
      available.set(card.cardId, {
        side: card.side,
        count: 1,
        printings: new Set([card.printingId]),
      });
  }
  const requested = new Map<number, number>();
  if (!Array.isArray(entries))
    throw new SealedOwnershipError("sealed_card_invalid");
  for (const entry of entries) {
    if (
      !entry ||
      !Number.isSafeInteger(entry.cardId) ||
      entry.cardId <= 0 ||
      !Number.isSafeInteger(entry.quantity) ||
      entry.quantity <= 0
    )
      throw new SealedOwnershipError("sealed_card_invalid");
    const own = available.get(entry.cardId);
    if (!own) throw new SealedOwnershipError("sealed_card_not_owned");
    if (own.side !== side)
      throw new SealedOwnershipError("sealed_card_wrong_side");
    if (entry.printingId !== undefined && !own.printings.has(entry.printingId))
      throw new SealedOwnershipError("sealed_printing_not_owned");
    const total = (requested.get(entry.cardId) ?? 0) + entry.quantity;
    if (!Number.isSafeInteger(total) || total > own.count)
      throw new SealedOwnershipError("sealed_quantity_exceeded");
    requested.set(entry.cardId, total);
  }
  return [...requested]
    .sort(([a], [b]) => a - b)
    .map(([cardId, quantity]) => ({ cardId, quantity }));
}

/** Called only with the server-owned immutable production. */
export function ownSealedCards(
  production: GeneratedSealedPools,
  participant: 0 | 1,
): SealedCard[] {
  const pool = production.pools[participant];
  const packIds = new Set(pool.boosterIds);
  return [
    ...production.boosters
      .filter((pack) => packIds.has(pack.packId))
      .flatMap((pack) => pack.cards),
    ...(pool.vitalPack?.cards.map(({ card }) => card) ?? []),
  ];
}
