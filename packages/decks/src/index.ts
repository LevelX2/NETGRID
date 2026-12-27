import {
  isDeckIconId,
  type DeckIconId,
  isCardDefinitionId,
  matchCardPoolIncludes,
  type ApiMatchCardPool,
  type CardDefinitionId,
  type RulesFormatId,
} from "@netgrid/shared";
import type { CatalogCard, CatalogStatusKey } from "@netgrid/catalog";
import {
  createDeckValidationIssue,
  type DeckValidationIssue,
  type DeckValidationIssueCode,
  type DeckValidationIssueParams,
} from "./validation-issues";
export {
  createDeckValidationIssue,
  assertDeckValidationIssues,
  DECK_VALIDATION_ISSUE_PARAMETERS,
  type DeckValidationIssue,
  type DeckValidationIssueCode,
} from "./validation-issues";

export {
  STANDARD_DECK_GUIDE_SCHEMA_VERSION,
  STANDARD_DECK_GUIDE_FALLBACK_LOCALE,
  computeStandardDeckGuideAnalysisHash,
  computeStandardDeckGuideAnalysisInputHash,
  computeStandardDeckGuideSourceHash,
  resolveStandardDeckGuide,
  resolveStandardDeckGuideContent,
  validateStandardDeckGuideEntry,
  type StandardDeckGuideContent,
  type StandardDeckGuideDeckSource,
  type StandardDeckGuideEntry,
  type StandardDeckGuideKeyCard,
  type StandardDeckGuideManifest,
  type StandardDeckGuideResolution,
  type ResolvedStandardDeckGuideContent,
  type StandardDeckGuideStatus,
} from "./standard-deck-guides";

export type DeckSide = "runner" | "corp";
export * from "./classic-formats";

export type DeckCardEntry = {
  cardId: CardDefinitionId;
  quantity: number;
};

export function isDeckCardEntry(value: unknown): value is DeckCardEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<DeckCardEntry>;
  return (
    isCardDefinitionId(entry.cardId) &&
    typeof entry.quantity === "number" &&
    Number.isSafeInteger(entry.quantity) &&
    entry.quantity > 0
  );
}

export class DeckCardIdentifierError extends Error {
  readonly code = "deck_invalid";
  readonly name = "DeckCardIdentifierError";

  constructor() {
    super("Deck enthält eine ungültige Karten-ID.");
  }
}

export type DeckTableLayoutEntry = {
  cardId: CardDefinitionId;
  quantity: number;
  order: number;
};

export type DeckTablePileSortMode =
  | "free"
  | "name"
  | "type"
  | "install"
  | "rez"
  | "trash"
  | "cost"
  | "strength"
  | "agenda";

export type DeckTablePile = {
  id: string;
  name?: string;
  order: number;
  sortMode?: DeckTablePileSortMode;
  entries: DeckTableLayoutEntry[];
};

export type DeckTableLayout = {
  schemaVersion: "deck-table-layout-v0.1";
  showPileNames: boolean;
  piles: DeckTablePile[];
};

export function isDeckTableLayout(value: unknown): value is DeckTableLayout {
  if (!value || typeof value !== "object") return false;
  const layout = value as Partial<DeckTableLayout>;
  return (
    layout.schemaVersion === "deck-table-layout-v0.1" &&
    typeof layout.showPileNames === "boolean" &&
    Array.isArray(layout.piles) &&
    layout.piles.every(
      (pile) =>
        pile &&
        typeof pile.id === "string" &&
        (pile.name === undefined || typeof pile.name === "string") &&
        Number.isFinite(pile.order) &&
        (pile.sortMode === undefined ||
          [
            "free",
            "name",
            "type",
            "install",
            "rez",
            "trash",
            "cost",
            "strength",
            "agenda",
          ].includes(pile.sortMode)) &&
        Array.isArray(pile.entries) &&
        pile.entries.every(
          (entry: DeckTableLayoutEntry) =>
            isDeckCardEntry(entry) && Number.isFinite(entry.order),
        ),
    )
  );
}

export type EditableDeck = {
  iconId?: DeckIconId;
  deckId: string;
  deckVersion: string;
  name: string;
  side: DeckSide;
  identityCardId: CardDefinitionId;
  cardPoolSnapshotId: string;
  cardPoolVersion?: string;
  formatProfileId: string;
  formatProfileVersion?: string;
  validationStatus?: "valid" | "invalid" | "needs_revalidation";
  cards: DeckCardEntry[];
  createdAt: string;
  updatedAt: string;
  notes?: string;
  tableLayout?: DeckTableLayout;
};

export type DeckTemplate = {
  templateId: string;
  sourceDeckId: string;
  name: string;
  side: DeckSide;
  identityCardId: CardDefinitionId;
  editableCopyAllowed: boolean;
  versionedTemplate: boolean;
  cards: DeckCardEntry[];
};

export type DeckFormatProfile = {
  profileId: string;
  name: string;
  version?: string;
  scope?: "private_local" | "test_fixture";
  cardPoolSnapshotId: string;
  cardPoolVersion?: string;
  rulesBaselineIds: string[];
  allowedCardStatuses: CatalogStatusKey[];
  rulesFormatId?: RulesFormatId;
  copyPolicy?:
    | { kind: "unlimited" }
    | { kind: "per_deck_cards"; cardsPerCopy: number };
  bannedCardIds?: CardDefinitionId[];
  maxCopiesPerCard?: number;
  copyLimit?: {
    defaultLimit: number;
    exceptions?: Array<{
      cardId?: CardDefinitionId;
      title?: string;
      canonicalGroup?: string;
      limit: number;
      reason: string;
    }>;
  };
  minimumDeckCards: Record<DeckSide, number>;
  minimumAgendaPoints: { corp: number };
  agenda?: {
    policy:
      | "points_minimum"
      | "density_range"
      | "local_profile"
      | "classic_minimum"
      | "official_size_range";
    missingDataPolicy: "block" | "warn";
    minimumAgendaPoints?: { corp: number };
    density?: {
      minAgendaPointsPerCards?: number;
      maxAgendaPointsPerCards?: number;
    };
  };
  requireIdentity: boolean;
  allowedIdentityCards: Record<DeckSide, CardDefinitionId[]>;
  identityRules?: Record<
    DeckSide,
    Record<
      string,
      {
        faction: string;
        influenceLimit: number;
        minimumDeckCards?: number;
        allowedFactions?: string[];
      }
    >
  >;
  influence?: {
    enabled: boolean;
    missingDataPolicy: "block" | "warn";
    neutralFactions: string[];
    defaultInfluenceCost: number;
    cardInfluenceCosts?: Record<string, number>;
  };
  formatLegal?: {
    privateLocalOnly: boolean;
    requiresDeckLegal: boolean;
    requiresHumanPlayable: boolean;
  };
  ai?: {
    requireAiSupportedForAiDecks: boolean;
  };
  hiddenInfoPolicy: {
    opponentDecklistPrivateByDefault: boolean;
    publicMetadataFields: string[];
  };
  nonGoals: string[];
};

export type DeckValidationResult = {
  issues: DeckValidationIssue[];
  ok: boolean;
  /** Technical diagnostics; normal UI renders structured issues instead. */
  errors: string[];
  errorCodes?: string[];
  warnings: string[];
  totalCards: number;
  agendaPoints: number | null;
  influenceSpent?: number | null;
};

export type DeckPublicMetadata = {
  side: DeckSide;
  identityCardId: CardDefinitionId;
  deckName: string;
  cardPoolSnapshotId: string;
  cardPoolVersion?: string;
  formatProfileId: string;
  formatProfileVersion?: string;
  deckHash: string;
};

export type DeckSnapshot = {
  iconId?: DeckIconId;
  deckSnapshotId: string;
  sourceDeckId: string;
  deckVersion: string;
  name: string;
  side: DeckSide;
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

export type DeckValidationContext = {
  cardsById: Record<string, CatalogCard>;
  profile: DeckFormatProfile;
  matchCardPool?: ApiMatchCardPool;
  requireAiSupported?: boolean;
};

export type DeckImportResult =
  | { ok: true; deck: EditableDeck; warnings: string[] }
  | { ok: false; errors: string[] };

export type EngineDeckDefinition = {
  id: string;
  sourceDeckId?: string;
  name: string;
  side: DeckSide;
  identity: CardDefinitionId;
  cards: Array<{ id: CardDefinitionId; quantity: number }>;
};

export const FORBIDDEN_DECK_PAYLOAD_KEYS = [
  "GameState",
  "cardInstances",
  "privatePayload",
  "sessionToken",
  "reconnectToken",
  "joinToken",
  "tokenHash",
  "fullState",
  "stateSnapshots",
  "undoSnapshots",
];

export function createEditableDeckFromTemplate(
  template: DeckTemplate,
  now = new Date().toISOString(),
): EditableDeck {
  return {
    deckId: `local_${template.sourceDeckId}_${hashText(`${template.templateId}:${now}`).slice(-8)}`,
    deckVersion: "0.6.0-local",
    name: `${template.name} Copy`,
    side: template.side,
    identityCardId: template.identityCardId,
    cardPoolSnapshotId: "card-snapshot-0.5",
    formatProfileId: "local-demo-v0.6",
    cards: normalizeCards(template.cards),
    createdAt: now,
    updatedAt: now,
  };
}

export function validateEditableDeck(
  deck: EditableDeck,
  context: DeckValidationContext,
): DeckValidationResult {
  return validateDeckLike(deck, context);
}

export function validateDeckSnapshot(
  snapshot: DeckSnapshot,
  context: DeckValidationContext,
): DeckValidationResult {
  const validation = validateDeckLike(
    {
      name: snapshot.name,
      side: snapshot.side,
      identityCardId: snapshot.identityCardId,
      cardPoolSnapshotId: snapshot.cardPoolSnapshotId,
      ...(snapshot.cardPoolVersion
        ? { cardPoolVersion: snapshot.cardPoolVersion }
        : {}),
      formatProfileId: snapshot.formatProfileId,
      ...(snapshot.formatProfileVersion
        ? { formatProfileVersion: snapshot.formatProfileVersion }
        : {}),
      cards: snapshot.cards,
    },
    context,
  );
  if (
    context.profile.rulesFormatId &&
    (snapshot.formatProfileId !== context.profile.profileId ||
      snapshot.formatProfileVersion !== context.profile.version)
  ) {
    validation.errors.push(
      "Snapshot does not bind the selected format revision.",
    );
    validation.issues.push(
      createDeckValidationIssue("format_profile_version_mismatch", {}),
    );
  }
  if (!snapshot.immutable) {
    validation.errors.push("Deck snapshot must be immutable.");
    validation.issues.push(
      createDeckValidationIssue("snapshot_not_immutable", {}),
    );
  }
  const expectedHash = computeDeckHash(snapshot);
  if (
    snapshot.publicMetadata.side !== snapshot.side ||
    snapshot.publicMetadata.identityCardId !== snapshot.identityCardId ||
    snapshot.publicMetadata.deckName !== snapshot.name ||
    snapshot.publicMetadata.cardPoolSnapshotId !==
      snapshot.cardPoolSnapshotId ||
    snapshot.publicMetadata.cardPoolVersion !== snapshot.cardPoolVersion ||
    snapshot.publicMetadata.formatProfileId !== snapshot.formatProfileId ||
    snapshot.publicMetadata.formatProfileVersion !==
      snapshot.formatProfileVersion
  ) {
    validation.errors.push(
      "Deck snapshot public metadata does not match its bound content.",
    );
    validation.issues.push(
      createDeckValidationIssue("snapshot_metadata_mismatch", {}),
    );
  }
  if (
    snapshot.deckHash !== expectedHash ||
    snapshot.publicMetadata.deckHash !== expectedHash
  ) {
    validation.errors.push("Deck snapshot hash mismatch.");
    validation.issues.push(
      createDeckValidationIssue("snapshot_hash_mismatch", {}),
    );
  }
  return withErrorCodes({ ...validation, ok: validation.errors.length === 0 });
}

export function createDeckSnapshot(
  deck: EditableDeck,
  context: DeckValidationContext,
  options: { snapshotId?: string; rulesBaselineId?: string } = {},
): DeckSnapshot {
  // A draft's preference is not its legality. Freeze the explicitly selected context.
  if (context.profile.rulesFormatId)
    deck = {
      ...deck,
      cardPoolSnapshotId: context.profile.cardPoolSnapshotId,
      ...(context.matchCardPool
        ? { cardPoolVersion: context.matchCardPool }
        : {}),
      formatProfileId: context.profile.profileId,
      ...(context.profile.version
        ? { formatProfileVersion: context.profile.version }
        : {}),
    };
  const validation = validateEditableDeck(deck, context);
  if (deck.iconId !== undefined && !isDeckIconId(deck.iconId))
    throw new Error("invalid_deck_icon");
  const snapshot: DeckSnapshot = {
    ...(deck.iconId !== undefined && { iconId: deck.iconId }),
    deckSnapshotId: options.snapshotId ?? `${deck.deckId}_snapshot_v0_6`,
    sourceDeckId: deck.deckId,
    deckVersion: deck.deckVersion,
    name: deck.name,
    side: deck.side,
    identityCardId: deck.identityCardId,
    cardPoolSnapshotId: deck.cardPoolSnapshotId,
    ...(deck.cardPoolVersion || context.profile.cardPoolVersion
      ? {
          cardPoolVersion:
            deck.cardPoolVersion ?? context.profile.cardPoolVersion,
        }
      : {}),
    formatProfileId: deck.formatProfileId,
    ...(deck.formatProfileVersion || context.profile.version
      ? {
          formatProfileVersion:
            deck.formatProfileVersion ?? context.profile.version,
        }
      : {}),
    rulesBaselineId: options.rulesBaselineId ?? "rules-baseline-mvp-0.4",
    immutable: true,
    cards: normalizeCards(deck.cards),
    validation,
    publicMetadata: {
      side: deck.side,
      identityCardId: deck.identityCardId,
      deckName: deck.name,
      cardPoolSnapshotId: deck.cardPoolSnapshotId,
      ...(deck.cardPoolVersion || context.profile.cardPoolVersion
        ? {
            cardPoolVersion:
              deck.cardPoolVersion ?? context.profile.cardPoolVersion,
          }
        : {}),
      formatProfileId: deck.formatProfileId,
      ...(deck.formatProfileVersion || context.profile.version
        ? {
            formatProfileVersion:
              deck.formatProfileVersion ?? context.profile.version,
          }
        : {}),
      deckHash: "pending",
    },
    deckHash: "pending",
  };
  const hash = computeDeckHash(snapshot);
  snapshot.deckHash = hash;
  snapshot.publicMetadata.deckHash = hash;
  return snapshot;
}

export function computeDeckHash(snapshot: DeckSnapshot): string {
  const input = structuredClone(snapshot);
  // Presentation is never part of the engine or replay identity.
  delete input.iconId;
  input.cards = normalizeCards(input.cards);
  input.deckHash = "pending";
  input.publicMetadata.deckHash = "pending";
  return fnv1a(stableStringify(input));
}

export function buildEngineDeck(snapshot: DeckSnapshot): EngineDeckDefinition {
  return {
    id: snapshot.deckSnapshotId,
    sourceDeckId: snapshot.sourceDeckId,
    name: snapshot.name,
    side: snapshot.side,
    identity: snapshot.identityCardId,
    cards: normalizeCards(snapshot.cards).map((entry) => ({
      id: entry.cardId,
      quantity: entry.quantity,
    })),
  };
}

export function exportDeck(deck: EditableDeck): string {
  return `${JSON.stringify({ schemaVersion: "editable-deck-v0.6", deck }, null, 2)}\n`;
}

export function importDeck(
  text: string,
  now = new Date().toISOString(),
): DeckImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["Deck JSON konnte nicht gelesen werden."] };
  }
  if (!parsed || typeof parsed !== "object")
    return { ok: false, errors: ["Deck JSON enthält kein Deck."] };
  const record = parsed as { deck?: Partial<EditableDeck> };
  const deck = record.deck;
  if (!deck || typeof deck !== "object")
    return { ok: false, errors: ["Deck JSON enthält kein Deck."] };
  if (deck.side !== "runner" && deck.side !== "corp")
    return { ok: false, errors: ["Deck Side ist ungültig."] };
  if (
    typeof deck.name !== "string" ||
    !deck.name.trim() ||
    !isCardDefinitionId(deck.identityCardId) ||
    !Array.isArray(deck.cards)
  )
    return { ok: false, errors: ["Deck Pflichtfelder fehlen."] };
  if (!deck.cards.every(isDeckCardEntry))
    return {
      ok: false,
      errors: ["Deck enthält eine ungültige Karten-ID oder Kartenanzahl."],
    };
  if (deck.iconId !== undefined && !isDeckIconId(deck.iconId))
    return { ok: false, errors: ["Deck enthält ein ungültiges Symbol."] };
  if (deck.tableLayout !== undefined && !isDeckTableLayout(deck.tableLayout))
    return {
      ok: false,
      errors: ["Deck enthält eine ungültige Tischanordnung."],
    };
  const cards = normalizeCards(deck.cards);
  if (!cards.every(isDeckCardEntry))
    return { ok: false, errors: ["Deck enthält eine ungültige Kartenanzahl."] };
  return {
    ok: true,
    deck: {
      deckId:
        typeof deck.deckId === "string"
          ? sanitizeId(deck.deckId)
          : `local_import_${hashText(text).slice(-8)}`,
      deckVersion:
        typeof deck.deckVersion === "string" ? deck.deckVersion : "0.6.0-local",
      name: deck.name.slice(0, 120),
      side: deck.side,
      identityCardId: deck.identityCardId,
      cardPoolSnapshotId:
        typeof deck.cardPoolSnapshotId === "string"
          ? deck.cardPoolSnapshotId
          : "card-snapshot-0.5",
      ...(typeof deck.cardPoolVersion === "string"
        ? { cardPoolVersion: deck.cardPoolVersion }
        : {}),
      formatProfileId:
        typeof deck.formatProfileId === "string"
          ? deck.formatProfileId
          : "local-demo-v0.6",
      ...(typeof deck.formatProfileVersion === "string"
        ? { formatProfileVersion: deck.formatProfileVersion }
        : {}),
      validationStatus: "needs_revalidation",
      cards,
      createdAt: typeof deck.createdAt === "string" ? deck.createdAt : now,
      updatedAt: now,
      ...(typeof deck.notes === "string"
        ? { notes: deck.notes.slice(0, 500) }
        : {}),
      ...(deck.iconId !== undefined && { iconId: deck.iconId }),
      ...(deck.tableLayout === undefined
        ? {}
        : { tableLayout: deck.tableLayout }),
    },
    warnings: [],
  };
}

export function assertDeckPayloadSafe(payload: unknown): DeckValidationResult {
  const serialized = stableStringify(payload);
  const errors = FORBIDDEN_DECK_PAYLOAD_KEYS.filter((key) =>
    serialized.includes(key),
  ).map((key) => `Forbidden payload key ${key}.`);
  return withErrorCodes({
    ok: errors.length === 0,
    errors,
    issues: errors.map(() =>
      createDeckValidationIssue("forbidden_payload", {}),
    ),
    warnings: [],
    totalCards: 0,
    agendaPoints: null,
  });
}

function validateDeckLike(
  deck: Pick<
    EditableDeck,
    | "name"
    | "side"
    | "identityCardId"
    | "cards"
    | "cardPoolSnapshotId"
    | "cardPoolVersion"
    | "formatProfileId"
    | "formatProfileVersion"
  >,
  context: DeckValidationContext,
): DeckValidationResult {
  if (!isCardDefinitionId(deck.identityCardId))
    throw new DeckCardIdentifierError();
  const cards = normalizeCards(deck.cards);
  const errors: string[] = [];
  const errorCodes: string[] = [];
  const warnings: string[] = [];
  const issues: DeckValidationIssue[] = [];
  const addError = <C extends DeckValidationIssueCode>(
    code: C,
    message: string,
    params: DeckValidationIssueParams<C>,
  ) => {
    errorCodes.push(code);
    errors.push(message);
    issues.push(createDeckValidationIssue(code, params));
  };
  if (!deck.name.trim())
    addError("deck_name_required", "Deck name is required.", {});
  if (
    !context.profile.rulesFormatId &&
    deck.cardPoolSnapshotId !== context.profile.cardPoolSnapshotId
  )
    addError(
      "card_pool_mismatch",
      "Deck card pool does not match format profile.",
      {},
    );
  if (
    !context.profile.rulesFormatId &&
    context.profile.cardPoolVersion &&
    deck.cardPoolVersion &&
    deck.cardPoolVersion !== context.profile.cardPoolVersion
  )
    addError(
      "card_pool_version_mismatch",
      "Deck card pool version does not match format profile.",
      {},
    );
  if (
    !context.profile.rulesFormatId &&
    deck.formatProfileId !== context.profile.profileId
  )
    addError(
      "format_profile_unsupported",
      "Deck format profile is not supported.",
      {},
    );
  if (
    !context.profile.rulesFormatId &&
    context.profile.version &&
    deck.formatProfileVersion &&
    deck.formatProfileVersion !== context.profile.version
  )
    addError(
      "format_profile_version_mismatch",
      "Deck format profile version does not match.",
      {},
    );
  const identity = context.cardsById[deck.identityCardId];
  const identityRule =
    context.profile.identityRules?.[deck.side]?.[deck.identityCardId];
  if (!identity)
    addError("identity_missing", `Missing identity ${deck.identityCardId}.`, {
      cardId: deck.identityCardId,
    });
  else {
    if (identity.side !== deck.side)
      addError(
        "identity_wrong_side",
        `Identity ${deck.identityCardId} has wrong side.`,
        { cardId: deck.identityCardId },
      );
    if (!identity.statuses.playable || !identity.statuses.deck_legal)
      addError(
        "identity_not_deck_legal",
        `Identity ${deck.identityCardId} is not deck legal.`,
        { cardId: deck.identityCardId },
      );
    if (
      context.profile.requireIdentity &&
      !context.profile.allowedIdentityCards[deck.side]?.includes(
        deck.identityCardId,
      )
    ) {
      addError(
        "identity_not_allowed",
        `Identity ${deck.identityCardId} is not allowed in this format.`,
        { cardId: deck.identityCardId },
      );
    }
    if (context.profile.identityRules?.[deck.side] && !identityRule) {
      addError(
        "identity_rule_missing",
        `Identity ${deck.identityCardId} is missing format identity rules.`,
        { cardId: deck.identityCardId },
      );
    }
  }

  const totalCards = cards.reduce((sum, entry) => sum + entry.quantity, 0);
  const quantitiesByRuleCard = new Map<CardDefinitionId, number>();
  for (const entry of cards) {
    const ruleId =
      context.cardsById[entry.cardId]?.engineCardId ?? entry.cardId;
    quantitiesByRuleCard.set(
      ruleId,
      (quantitiesByRuleCard.get(ruleId) ?? 0) + entry.quantity,
    );
  }
  let agendaPoints = 0;
  let influenceSpent = 0;
  for (const entry of cards) {
    const card = context.cardsById[entry.cardId];
    if (!Number.isInteger(entry.quantity) || entry.quantity <= 0)
      addError("invalid_quantity", `Invalid quantity for ${entry.cardId}.`, {
        cardId: entry.cardId,
      });
    const copyLimit = copyLimitForEntry(
      entry,
      card,
      context.profile,
      totalCards,
    );
    if (
      copyLimit !== null &&
      (quantitiesByRuleCard.get(card?.engineCardId ?? entry.cardId) ?? 0) >
        copyLimit
    )
      addError(
        "too_many_copies",
        `Too many copies of ${entry.cardId}; maximum is ${copyLimit}.`,
        { cardId: entry.cardId, maximum: copyLimit },
      );
    if (!card) {
      addError("unknown_card", `Unknown card ${entry.cardId}.`, {
        cardId: entry.cardId,
      });
      continue;
    }
    if (
      context.profile.bannedCardIds?.includes(card.engineCardId ?? entry.cardId)
    )
      addError(
        "card_banned",
        `Card ${entry.cardId} is banned in this format.`,
        { cardId: entry.cardId },
      );
    if (card.type === "identity")
      addError(
        "identity_in_deck",
        `Identity ${entry.cardId} is not a deck card.`,
        { cardId: entry.cardId },
      );
    if (
      context.matchCardPool &&
      card.setId !== "system" &&
      card.setId !== "testset" &&
      !matchCardPoolIncludes(context.matchCardPool, card.setId)
    )
      addError(
        "card_outside_pool",
        `Card ${entry.cardId} is outside the selected pool.`,
        { cardId: entry.cardId },
      );
    if (context.requireAiSupported && !card.statuses.ai_supported)
      addError(
        "card_not_ai_supported",
        `Card ${entry.cardId} is not AI supported.`,
        { cardId: entry.cardId },
      );
    if (card.side !== deck.side)
      addError("wrong_side_card", `Wrong-side card ${entry.cardId}.`, {
        cardId: entry.cardId,
      });
    const missingStatus = context.profile.allowedCardStatuses.find(
      (status) => !card.statuses[status],
    );
    if (missingStatus)
      addError(
        "card_missing_required_status",
        `Card ${entry.cardId} is not playable and deck legal; missing required status ${missingStatus}.`,
        { cardId: entry.cardId, status: missingStatus },
      );
    if (
      card.statuses.deck_legal &&
      Object.prototype.hasOwnProperty.call(card.statuses, "human_playable") &&
      !card.statuses.human_playable
    ) {
      addError(
        "deck_legal_without_human_playable",
        `Card ${entry.cardId} is deck legal without human_playable status.`,
        { cardId: entry.cardId },
      );
    }
    if (
      context.profile.formatLegal?.requiresDeckLegal &&
      !card.statuses.deck_legal
    )
      addError(
        "format_legal_requires_deck_legal",
        `Card ${entry.cardId} is not deck legal and cannot be format legal.`,
        { cardId: entry.cardId },
      );
    if (
      context.profile.formatLegal?.requiresHumanPlayable &&
      !card.statuses.human_playable
    )
      addError(
        "format_legal_requires_human_playable",
        `Card ${entry.cardId} is not human playable and cannot be format legal.`,
        { cardId: entry.cardId },
      );
    const influence = influenceCostForCard(
      card,
      deck.side,
      identityRule,
      context.profile,
    );
    if (influence === null)
      addError(
        "influence_data_missing",
        `Card ${entry.cardId} is missing influence or faction data for this format.`,
        { cardId: entry.cardId },
      );
    else influenceSpent += influence * entry.quantity;
    if (
      card.type === "agenda" &&
      card.numeric.agendaPoints === null &&
      context.profile.agenda?.missingDataPolicy === "block"
    ) {
      addError(
        "agenda_points_missing",
        `Agenda ${entry.cardId} is missing agenda points.`,
        { cardId: entry.cardId },
      );
    }
    agendaPoints += (card.numeric.agendaPoints ?? 0) * entry.quantity;
  }

  const officialAgendaRange =
    deck.side === "corp" &&
    context.profile.agenda?.policy === "official_size_range";
  const minimumDeckCards = Math.max(
    identityRule?.minimumDeckCards ??
      context.profile.minimumDeckCards[deck.side],
    officialAgendaRange ? 40 : 0,
  );
  const minimumAgendaPoints = agendaPointBounds(
    totalCards,
    context.profile,
  ).minimum;
  if (totalCards < minimumDeckCards)
    addError(
      "minimum_deck_size",
      `Deck has ${totalCards} cards, expected at least ${minimumDeckCards}.`,
      { actual: totalCards, minimum: minimumDeckCards },
    );
  if (officialAgendaRange && totalCards >= 40) {
    const minimum = 2 * Math.floor(totalCards / 5) + 2;
    const maximum = minimum + 1;
    if (agendaPoints < minimum)
      addError(
        "agenda_points_too_low",
        `Corp deck has ${agendaPoints} agenda points; ${totalCards} cards require ${minimum} to ${maximum}.`,
        { actual: agendaPoints, cards: totalCards, minimum, maximum },
      );
    if (agendaPoints > maximum)
      addError(
        "agenda_points_too_high",
        `Corp deck has ${agendaPoints} agenda points; ${totalCards} cards require ${minimum} to ${maximum}.`,
        { actual: agendaPoints, cards: totalCards, minimum, maximum },
      );
  }
  if (
    !officialAgendaRange &&
    deck.side === "corp" &&
    agendaPoints < minimumAgendaPoints
  )
    addError(
      "minimum_agenda_points",
      `Corp deck has ${agendaPoints} agenda points, expected at least ${minimumAgendaPoints}.`,
      { actual: agendaPoints, minimum: minimumAgendaPoints },
    );
  const agendaDensity = context.profile.agenda?.density;
  if (
    !officialAgendaRange &&
    deck.side === "corp" &&
    agendaDensity?.minAgendaPointsPerCards &&
    agendaPoints <
      Math.floor((totalCards / 5) * agendaDensity.minAgendaPointsPerCards)
  ) {
    addError(
      "agenda_density_too_low",
      "Corp deck agenda density is below the format minimum.",
      {},
    );
  }
  if (
    !officialAgendaRange &&
    deck.side === "corp" &&
    agendaDensity?.maxAgendaPointsPerCards &&
    agendaPoints >
      Math.ceil((totalCards / 5) * agendaDensity.maxAgendaPointsPerCards)
  ) {
    addError(
      "agenda_density_too_high",
      "Corp deck agenda density is above the format maximum.",
      {},
    );
  }
  if (
    context.profile.influence?.enabled &&
    identityRule &&
    influenceSpent > identityRule.influenceLimit
  ) {
    addError(
      "influence_limit_exceeded",
      `Deck spends ${influenceSpent} influence, limit is ${identityRule.influenceLimit}.`,
      { actual: influenceSpent, maximum: identityRule.influenceLimit },
    );
  }
  if (deck.side === "runner" && agendaPoints > 0) {
    warnings.push("Runner deck contains agenda points.");
    issues.push(
      createDeckValidationIssue("runner_agenda_points", {}, "warning"),
    );
  }

  return withErrorCodes({
    ok: errors.length === 0,
    errors,
    errorCodes,
    warnings,
    issues,
    totalCards,
    agendaPoints: deck.side === "corp" ? agendaPoints : null,
    influenceSpent: context.profile.influence?.enabled ? influenceSpent : null,
  });
}

function withErrorCodes(result: DeckValidationResult): DeckValidationResult {
  result.errorCodes = result.issues
    .filter((issue) => issue.severity === "error")
    .map((issue) => issue.code);
  if (!result.errorCodes || result.errorCodes.length === 0) {
    const { errorCodes: _unused, ...withoutCodes } = result;
    return withoutCodes;
  }
  return result;
}

export function deckCopyLimit(
  profile: DeckFormatProfile,
  totalCards: number,
): number | null {
  if (profile.copyPolicy?.kind === "unlimited") return null;
  if (profile.copyPolicy?.kind === "per_deck_cards")
    return Math.floor(totalCards / profile.copyPolicy.cardsPerCopy);
  const limit = profile.copyLimit?.defaultLimit ?? profile.maxCopiesPerCard;
  if (limit === undefined) throw new Error("deck_copy_policy_missing");
  return limit;
}

export function agendaPointBounds(
  totalCards: number,
  profile: DeckFormatProfile,
): { minimum: number; maximum: number | null } {
  if (profile.agenda?.policy === "classic_minimum")
    return { minimum: 2 * Math.ceil(totalCards / 5), maximum: null };
  if (profile.agenda?.policy === "official_size_range") {
    const minimum = 2 * Math.floor(totalCards / 5) + 2;
    return { minimum, maximum: minimum + 1 };
  }
  return {
    minimum:
      profile.agenda?.minimumAgendaPoints?.corp ??
      profile.minimumAgendaPoints.corp,
    maximum: null,
  };
}

function copyLimitForEntry(
  entry: DeckCardEntry,
  card: CatalogCard | undefined,
  profile: DeckFormatProfile,
  totalCards: number,
): number | null {
  const exception = profile.copyLimit?.exceptions?.find(
    (candidate) =>
      candidate.cardId === entry.cardId ||
      (candidate.title && candidate.title === card?.title),
  );
  return exception?.limit ?? deckCopyLimit(profile, totalCards);
}

function influenceCostForCard(
  card: CatalogCard,
  side: DeckSide,
  identityRule:
    | NonNullable<DeckFormatProfile["identityRules"]>[DeckSide][string]
    | undefined,
  profile: DeckFormatProfile,
): number | null {
  if (!profile.influence?.enabled || card.type === "identity") return 0;
  if (!card.faction)
    return profile.influence.missingDataPolicy === "block" ? null : 0;
  if (!identityRule)
    return profile.influence.missingDataPolicy === "block" ? null : 0;
  if (
    card.faction === identityRule.faction ||
    profile.influence.neutralFactions.includes(card.faction)
  )
    return 0;
  if (
    identityRule.allowedFactions &&
    !identityRule.allowedFactions.includes(card.faction)
  )
    return profile.influence.missingDataPolicy === "block" ? null : 0;
  return (
    profile.influence.cardInfluenceCosts?.[card.catalogCardId] ??
    profile.influence.defaultInfluenceCost
  );
}

export { normalizeCards as normalizeDeckCards };

function normalizeCards(cards: DeckCardEntry[]): DeckCardEntry[] {
  if (!Array.isArray(cards)) throw new DeckCardIdentifierError();
  const byId = new Map<CardDefinitionId, number>();
  for (const entry of cards) {
    if (!entry || !isCardDefinitionId(entry.cardId))
      throw new DeckCardIdentifierError();
    if (!Number.isSafeInteger(entry.quantity) || entry.quantity <= 0)
      throw new DeckCardIdentifierError();
    byId.set(entry.cardId, (byId.get(entry.cardId) ?? 0) + entry.quantity);
    if (!Number.isSafeInteger(byId.get(entry.cardId)))
      throw new DeckCardIdentifierError();
  }
  return [...byId.entries()]
    .filter(([, quantity]) => quantity > 0)
    .map(([cardId, quantity]) => ({ cardId, quantity }))
    .sort((left, right) => left.cardId - right.cardId);
}

function sanitizeId(value: string): string {
  return (
    value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) ||
    `local_${hashText(value).slice(-8)}`
  );
}

function hashText(value: string): string {
  return fnv1a(value).replace("fnv1a:", "");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export * from "./sealed";

export * from "./sealed-session";
