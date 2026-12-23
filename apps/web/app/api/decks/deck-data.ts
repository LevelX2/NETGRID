import { type CardDefinitionId } from "@netgrid/shared";
import {
  deckFormatProfiles08Data as profilesData,
  deckFormatProfiles130Data as profilesData130,
} from "@netgrid/runtime-data/deck-format-profiles";
import {
  deckSnapshots08Data as snapshotsData,
  deckTemplates08Data as templatesData,
} from "@netgrid/runtime-data/legacy-demo-decks";
import {
  assertDeckPayloadSafe,
  createDeckValidationIssue,
  createDeckSnapshot,
  validateDeckSnapshot,
  validateEditableDeck,
  CLASSIC_FORMAT_PROFILES,
  validateClassicFormats,
  type DeckFormatProfile,
  type DeckSnapshot,
  type DeckTemplate,
  type DeckValidationContext,
  type EditableDeck,
} from "@netgrid/decks";
import {
  TEST_CARD_SET_ID,
  matchCardPoolIncludes,
  testCardsEnabledFromEnvironment,
  type ApiMatchCardPool,
  type RulesFormatId,
} from "@netgrid/shared";
import { createRuntimeCardsById } from "../card-pool-runtime";

// The card pool is fixed for the lifetime of the process. Building it is
// expensive, so all deck requests share these two views of it.
const allCardsById = createRuntimeCardsById();
const releaseCardsById = Object.fromEntries(
  Object.entries(allCardsById).filter(
    ([, card]) => card.setId !== TEST_CARD_SET_ID,
  ),
);

const profiles = [
  ...(profilesData.profiles as DeckFormatProfile[]),
  ...(profilesData130.profiles as DeckFormatProfile[]),
  ...CLASSIC_FORMAT_PROFILES,
];
const profile =
  profiles.find((candidate) => candidate.profileId === "local-demo-v0.8") ??
  profiles[0]!;
const templates = templatesData.templates as DeckTemplate[];
const snapshots = snapshotsData.snapshots as DeckSnapshot[];

export function deckTemplatesResponse() {
  return safeDeckPayload({
    schemaVersion: templatesData.schemaVersion,
    cardPoolSnapshotId: templatesData.cardPoolSnapshotId,
    formatProfileId: templatesData.formatProfileId,
    templates: templates.filter((template) => deckCardsAvailable(template)),
  });
}

export function deckSnapshotsResponse() {
  return safeDeckPayload({
    schemaVersion: snapshotsData.schemaVersion,
    cardPoolSnapshotId: snapshotsData.cardPoolSnapshotId,
    formatProfileId: snapshotsData.formatProfileId,
    snapshots: snapshots
      .filter((snapshot) => deckCardsAvailable(snapshot))
      .map((snapshot) => ({
        ...snapshot,
        validation: validateDeckSnapshot(
          snapshot,
          contextForSnapshot(snapshot),
        ),
      })),
  });
}

export function deckValidationResponse(
  deck: EditableDeck,
  options: {
    matchCardPool?: ApiMatchCardPool;
    rulesFormatId?: RulesFormatId;
    snapshot?: boolean;
  } = {},
) {
  const deckForValidation = deck;
  const selectedProfile = profiles.find(
    (candidate) =>
      candidate.profileId ===
      (options.rulesFormatId ?? deckForValidation.formatProfileId),
  );
  if (!selectedProfile) {
    return safeDeckPayload({
      validation: {
        ok: false,
        errors: ["Deck format profile is not supported."],
        errorCodes: ["format_profile_unsupported"],
        issues: [createDeckValidationIssue("format_profile_unsupported", {})],
        warnings: [],
        totalCards:
          deckForValidation.cards?.reduce(
            (sum, entry) =>
              sum + (Number.isFinite(entry.quantity) ? entry.quantity : 0),
            0,
          ) ?? 0,
        agendaPoints: null,
      },
      snapshot: null,
    });
  }
  const context = contextForProfile(selectedProfile, options.matchCardPool);
  const validation = validateEditableDeck(deckForValidation, context);
  return safeDeckPayload({
    validation,
    formats: validateClassicFormats(deck, {
      cardsById: availableCardsById(),
      ...(options.matchCardPool
        ? { matchCardPool: options.matchCardPool }
        : {}),
    }),
    snapshot:
      validation.ok && options.snapshot !== false
        ? createDeckSnapshot(deckForValidation, context, {
            rulesBaselineId: rulesBaselineForDeck(deckForValidation),
          })
        : null,
  });
}

function safeDeckPayload(payload: unknown) {
  const safety = assertDeckPayloadSafe(payload);
  if (!safety.ok)
    return {
      status: 500,
      body: {
        error: {
          code: "deck_payload_unsafe",
          message: "Deckantwort wurde aus Sicherheitsgründen blockiert.",
        },
      },
    };
  return { status: 200, body: payload };
}

function contextForSnapshot(snapshot: DeckSnapshot) {
  const snapshotProfile =
    profiles.find(
      (candidate) => candidate.profileId === snapshot.formatProfileId,
    ) ?? profile;
  return contextForProfile(snapshotProfile);
}

function contextForProfile(
  deckProfile: DeckFormatProfile,
  matchCardPool?: ApiMatchCardPool,
): DeckValidationContext {
  const cards = availableCardsById();
  return {
    cardsById: cards,
    profile: deckProfile,
    ...(matchCardPool ? { matchCardPool } : {}),
  };
}

export function deckFormatComparison(
  decks: EditableDeck[],
  matchCardPool?: ApiMatchCardPool,
) {
  const cardsById = availableCardsById();
  return decks.map((deck) =>
    validateClassicFormats(deck, {
      cardsById,
      ...(matchCardPool ? { matchCardPool } : {}),
    }),
  );
}

function availableCardsById(): DeckValidationContext["cardsById"] {
  return testCardsEnabledFromEnvironment(process.env)
    ? allCardsById
    : releaseCardsById;
}

function deckCardsAvailable(deck: {
  identityCardId?: CardDefinitionId;
  identity?: CardDefinitionId;
  cards: Array<{ cardId?: CardDefinitionId; id?: CardDefinitionId }>;
}): boolean {
  if (testCardsEnabledFromEnvironment(process.env)) return true;
  const ids = [
    deck.identityCardId ?? deck.identity,
    ...deck.cards.map((entry) => entry.cardId ?? entry.id),
  ].filter((id): id is CardDefinitionId => typeof id === "number");
  return ids.every((id) => allCardsById[id]?.setId !== TEST_CARD_SET_ID);
}

function rulesBaselineForDeck(deck: EditableDeck): string {
  if (
    deck.cards.some(
      (entry) =>
        allCardsById[entry.cardId]?.setId === "originalset-v1" ||
        allCardsById[entry.cardId]?.printingId.startsWith("v094_"),
    )
  )
    return "rules-baseline-mvp-0.94";
  if (
    deck.cards.some((entry) =>
      allCardsById[entry.cardId]?.printingId.startsWith("v08_"),
    ) ||
    deck.cardPoolSnapshotId === "card-snapshot-0.8"
  )
    return "rules-baseline-mvp-0.8";
  if (deck.deckVersion.startsWith("0.1")) return "rules-baseline-mvp-0.1";
  return "rules-baseline-mvp-0.4";
}
