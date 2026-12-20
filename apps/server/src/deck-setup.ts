import { isDeckIconId } from "@netgrid/shared";
import { DEFAULT_RULES_FORMAT, type RulesFormatId } from "@netgrid/shared";
import type { CardDefinitionId } from "@netgrid/shared";
import { aiDeckPoolData } from "@netgrid/runtime-data/ai-deck-pool";
import {
  deckFormatProfiles08Data as profilesData,
  deckFormatProfiles130Data as profilesData130,
} from "@netgrid/runtime-data/deck-format-profiles";
import { deckSnapshots08Data as snapshotsData } from "@netgrid/runtime-data/legacy-demo-decks";
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "@netgrid/runtime-data/product-default-decks";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { createHash, randomInt } from "node:crypto";
import {
  aiSupportStageReady,
  createRuntimeCardsById,
  type AiSupportReadinessStage,
} from "@netgrid/catalog";
import {
  buildEngineDeck,
  createDeckSnapshot,
  classicFormatProfile,
  CLASSIC_FORMAT_PROFILES,
  validateEditableDeck,
  validateDeckSnapshot,
  type DeckCardEntry,
  type DeckFormatProfile,
  type DeckSnapshot,
  type DeckValidationContext,
  type EditableDeck,
} from "@netgrid/decks";
import {
  TEST_CARD_SET_ID,
  matchCardPoolIncludes,
  resolveTestCardAvailability,
  type ApiMatchCardPool,
  type StandardDeckGuideRef,
} from "@netgrid/shared";

export type SeriesPlayerSlot = "player_a" | "player_b";
export type AiDeckPolicy =
  | "fixed"
  | "selected"
  | "seeded_random"
  | "same_as_participant_a";
export type MatchCardPool = ApiMatchCardPool;

export type ParticipantDeckPairInput = {
  runnerDeckSnapshotId?: string;
  corpDeckSnapshotId?: string;
  runnerDeckSnapshot?: DeckSnapshot;
  corpDeckSnapshot?: DeckSnapshot;
};

export type MatchDeckSelectionInput = {
  participantADecks?: ParticipantDeckPairInput;
  participantBDecks?: ParticipantDeckPairInput;
  aiDeckPolicy?: AiDeckPolicy;
};

export type ResolvedDeckSetup = {
  runnerSnapshot: DeckSnapshot;
  corpSnapshot: DeckSnapshot;
  runnerDeck: ReturnType<typeof buildEngineDeck>;
  corpDeck: ReturnType<typeof buildEngineDeck>;
};

export type ResolvedParticipantDeckPair = {
  runnerSnapshot: DeckSnapshot;
  corpSnapshot: DeckSnapshot;
  runnerDeck: ReturnType<typeof buildEngineDeck>;
  corpDeck: ReturnType<typeof buildEngineDeck>;
};

export type ResolvedParticipantDeckSetup = Record<
  SeriesPlayerSlot,
  ResolvedParticipantDeckPair
>;

const DEFAULT_RUNNER_SNAPSHOT_ID = PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID;
const DEFAULT_CORP_SNAPSHOT_ID = PRODUCT_DEFAULT_CORP_SNAPSHOT_ID;
const CLASSIC_PLAYTEST_PROFILE_ID = "netgrid_private_local_classic_playtest_v1";
const PROTEUS_PLAYTEST_PROFILE_ID = "netgrid_private_local_proteus_playtest_v1";
const CLASSIC_PROTEUS_PLAYTEST_PROFILE_ID =
  "netgrid_private_local_classic_proteus_playtest_v1";
const cardsById =
  createRuntimeCardsById() as DeckValidationContext["cardsById"];
const profiles = [
  ...(profilesData.profiles as DeckFormatProfile[]),
  ...(profilesData130.profiles as DeckFormatProfile[]),
  ...CLASSIC_FORMAT_PROFILES,
];
const curatedStandardSnapshotBindings = curatedStandardSnapshots();
const frozenSnapshots = [
  ...(snapshotsData.snapshots as DeckSnapshot[]),
  ...curatedStandardSnapshotBindings.map((binding) => binding.snapshot),
];
const curatedStandardSnapshotBindingsById = new Map(
  curatedStandardSnapshotBindings.map((binding) => [
    binding.snapshot.deckSnapshotId,
    binding,
  ]),
);
const aiDeckPool = aiDeckPoolData.entries as Array<{
  snapshotId: string;
  side: "runner" | "corp";
  tags: string[];
}>;

type CuratedStandardDeck = {
  standardDeckId: string;
  version: string;
  status: "active";
  name: string;
  side: "runner" | "corp";
  identityCardId: CardDefinitionId;
  cardPoolSnapshotId: string;
  cardPoolVersion?: string;
  formatProfileId: string;
  formatProfileVersion?: string;
  cards: DeckCardEntry[];
};

type CuratedStandardSnapshotBinding = {
  standardDeckId: string;
  snapshot: DeckSnapshot;
};

function curatedStandardSnapshots(): CuratedStandardSnapshotBinding[] {
  const curatedAt = `${standardDeckCatalogData.curatedAt}T00:00:00.000Z`;
  return (standardDeckCatalogData.decks as CuratedStandardDeck[])
    .filter((deck) => deck.status === "active")
    .flatMap((deck) => {
      const profile = [...profiles]
        .reverse()
        .find(
          (candidate) =>
            candidate.profileId === deck.formatProfileId &&
            (!deck.formatProfileVersion ||
              candidate.version === deck.formatProfileVersion),
        );
      if (!profile) {
        console.error(
          `Skipping standard deck ${deck.standardDeckId} (${deck.name}): format profile not found`,
        );
        return [];
      }
      const editable: EditableDeck = {
        deckId: deck.standardDeckId,
        deckVersion: "1",
        name: deck.name,
        side: deck.side,
        identityCardId: deck.identityCardId,
        cardPoolSnapshotId: deck.cardPoolSnapshotId,
        ...(deck.cardPoolVersion
          ? { cardPoolVersion: deck.cardPoolVersion }
          : {}),
        formatProfileId: deck.formatProfileId,
        ...(deck.formatProfileVersion
          ? { formatProfileVersion: deck.formatProfileVersion }
          : {}),
        cards: deck.cards.map((entry) => ({ ...entry })),
        createdAt: curatedAt,
        updatedAt: curatedAt,
      };
      const rulesBaselineId = profile.rulesBaselineIds[0];
      const snapshot = createDeckSnapshot(
        editable,
        { cardsById, profile },
        {
          snapshotId: `standard_${deck.standardDeckId}_${deck.version}`,
          ...(rulesBaselineId ? { rulesBaselineId } : {}),
        },
      );
      if (!snapshot.validation.ok) {
        console.error(
          `Skipping standard deck ${deck.standardDeckId} (${deck.name}): ${snapshot.validation.errors.join(" | ")}`,
        );
        return [];
      }
      return [{ standardDeckId: deck.standardDeckId, snapshot }];
    });
}

export function standardDeckGuideRefForSnapshot(
  snapshot: DeckSnapshot,
): StandardDeckGuideRef | undefined {
  const binding = curatedStandardSnapshotBindingsById.get(
    snapshot.deckSnapshotId,
  );
  if (
    !binding ||
    JSON.stringify(binding.snapshot.cards) !== JSON.stringify(snapshot.cards) ||
    binding.snapshot.identityCardId !== snapshot.identityCardId ||
    binding.snapshot.sourceDeckId !== snapshot.sourceDeckId ||
    binding.snapshot.name !== snapshot.name ||
    binding.snapshot.side !== snapshot.side
  ) {
    return undefined;
  }
  return { standardDeckId: binding.standardDeckId };
}

export function resolveDeckSetup(
  input: ParticipantDeckPairInput = {},
  options: {
    seed?: string;
    aiDeckPolicy?: AiDeckPolicy;
    cardPool?: MatchCardPool;
    rulesFormatId?: RulesFormatId;
    allowTestCards?: boolean;
  } = {},
): ResolvedDeckSetup {
  if (options.aiDeckPolicy === "fixed")
    return pairToDeckSetup(
      resolveParticipantPair(
        fixedDeckInput(options.cardPool, options.rulesFormatId),
        options.cardPool,
        testCardAvailability(options.allowTestCards),
        options.rulesFormatId,
      ),
    );
  if (options.aiDeckPolicy === "seeded_random") {
    return pairToDeckSetup(
      resolveParticipantPair(
        {
          runnerDeckSnapshotId: deterministicSnapshotId(
            "runner",
            options.seed ?? "seeded-random",
            "runner",
            options.cardPool,
            testCardAvailability(options.allowTestCards),
            options.rulesFormatId,
          ),
          corpDeckSnapshotId: deterministicSnapshotId(
            "corp",
            options.seed ?? "seeded-random",
            "corp",
            options.cardPool,
            testCardAvailability(options.allowTestCards),
            options.rulesFormatId,
          ),
        },
        options.cardPool,
        testCardAvailability(options.allowTestCards),
        options.rulesFormatId,
      ),
    );
  }
  return pairToDeckSetup(
    resolveParticipantPair(
      input,
      options.cardPool,
      testCardAvailability(options.allowTestCards),
      options.rulesFormatId,
    ),
  );
}

export function resolveParticipantDeckSetup(
  input: MatchDeckSelectionInput = {},
  options: {
    seed: string;
    aiPlayer?: SeriesPlayerSlot;
    aiPlayers?: SeriesPlayerSlot[];
    aiRequiredSides?: Partial<
      Record<SeriesPlayerSlot, Array<"runner" | "corp">>
    >;
    aiDeckPolicy?: AiDeckPolicy;
    cardPool?: MatchCardPool;
    rulesFormatId?: RulesFormatId;
    allowTestCards?: boolean;
  } = { seed: "default" },
): ResolvedParticipantDeckSetup {
  const policy = options.aiDeckPolicy ?? input.aiDeckPolicy ?? "selected";
  const aiPlayers =
    options.aiPlayers ?? (options.aiPlayer ? [options.aiPlayer] : []);
  const participantAInput = input.participantADecks ?? {};
  const setup: ResolvedParticipantDeckSetup = {
    player_a: resolveParticipantPair(
      deckInputForPlayer(
        "player_a",
        participantAInput,
        participantAInput,
        options.seed,
        aiPlayers.includes("player_a"),
        policy,
        options.cardPool,
        testCardAvailability(options.allowTestCards),
        options.rulesFormatId,
      ),
      options.cardPool,
      testCardAvailability(options.allowTestCards),
      options.rulesFormatId,
    ),
    player_b: resolveParticipantPair(
      deckInputForPlayer(
        "player_b",
        input.participantBDecks ?? {},
        participantAInput,
        options.seed,
        aiPlayers.includes("player_b"),
        policy,
        options.cardPool,
        testCardAvailability(options.allowTestCards),
        options.rulesFormatId,
      ),
      options.cardPool,
      testCardAvailability(options.allowTestCards),
      options.rulesFormatId,
    ),
  };
  for (const aiPlayer of aiPlayers) {
    const aiPair = setup[aiPlayer];
    if (
      !participantPairUsesAiSupportedCards(
        aiPair,
        options.aiRequiredSides?.[aiPlayer],
      )
    ) {
      throw new Error("ai_deck_snapshot_not_supported");
    }
    assertAiPairReadiness(aiPair, policy);
  }
  return setup;
}

export function deckSetupForParticipants(
  participants: ResolvedParticipantDeckSetup,
  assignment: { runnerPlayer: SeriesPlayerSlot; corpPlayer: SeriesPlayerSlot },
): ResolvedDeckSetup {
  const runnerOwner = participants[assignment.runnerPlayer];
  const corpOwner = participants[assignment.corpPlayer];
  return pairToDeckSetup({
    runnerSnapshot: runnerOwner.runnerSnapshot,
    corpSnapshot: corpOwner.corpSnapshot,
    runnerDeck: runnerOwner.runnerDeck,
    corpDeck: corpOwner.corpDeck,
  });
}

export function resolveParticipantDeckPair(
  input: ParticipantDeckPairInput,
  options: {
    cardPool?: MatchCardPool;
    allowTestCards?: boolean;
    rulesFormatId?: RulesFormatId;
  } = {},
): ResolvedParticipantDeckPair {
  return resolveParticipantPair(
    input,
    options.cardPool,
    testCardAvailability(options.allowTestCards),
    options.rulesFormatId,
  );
}

function pairToDeckSetup(pair: ResolvedParticipantDeckPair): ResolvedDeckSetup {
  return {
    runnerSnapshot: pair.runnerSnapshot,
    corpSnapshot: pair.corpSnapshot,
    runnerDeck: pair.runnerDeck,
    corpDeck: pair.corpDeck,
  };
}

function resolveParticipantPair(
  input: ParticipantDeckPairInput,
  cardPool: MatchCardPool | undefined,
  allowTestCards: boolean,
  rulesFormatId?: RulesFormatId,
): ResolvedParticipantDeckPair {
  const runnerSnapshot = resolveSnapshot(
    "runner",
    input.runnerDeckSnapshot,
    input.runnerDeckSnapshotId,
    DEFAULT_RUNNER_SNAPSHOT_ID,
    cardPool,
    allowTestCards,
    rulesFormatId,
  );
  const corpSnapshot = resolveSnapshot(
    "corp",
    input.corpDeckSnapshot,
    input.corpDeckSnapshotId,
    DEFAULT_CORP_SNAPSHOT_ID,
    cardPool,
    allowTestCards,
    rulesFormatId,
  );
  return {
    runnerSnapshot,
    corpSnapshot,
    runnerDeck: buildEngineDeck(runnerSnapshot),
    corpDeck: buildEngineDeck(corpSnapshot),
  };
}

function deckInputForPlayer(
  player: SeriesPlayerSlot,
  selected: ParticipantDeckPairInput,
  participantAInput: ParticipantDeckPairInput,
  seed: string,
  isAiPlayer: boolean,
  policy: AiDeckPolicy,
  cardPool: MatchCardPool | undefined,
  allowTestCards: boolean,
  rulesFormatId?: RulesFormatId,
): ParticipantDeckPairInput {
  if (!isAiPlayer) return selected;
  if (policy === "fixed") return fixedDeckInput(cardPool, rulesFormatId);
  if (policy === "same_as_participant_a") return participantAInput;
  if (policy === "seeded_random") {
    return {
      runnerDeckSnapshotId: deterministicSnapshotId(
        "runner",
        seed,
        `${player}:runner`,
        cardPool,
        allowTestCards,
        rulesFormatId,
      ),
      corpDeckSnapshotId: deterministicSnapshotId(
        "corp",
        seed,
        `${player}:corp`,
        cardPool,
        allowTestCards,
        rulesFormatId,
      ),
    };
  }
  return selected;
}

export function defaultAgendaPointsToWin(_setup: ResolvedDeckSetup): number {
  return 7;
}

function resolveSnapshot(
  side: "runner" | "corp",
  supplied: DeckSnapshot | undefined,
  requestedId: string | undefined,
  fallbackId: string,
  cardPool: MatchCardPool | undefined,
  allowTestCards: boolean,
  rulesFormatId?: RulesFormatId,
): DeckSnapshot {
  if (requestedId === "random_standard") {
    if (supplied || !rulesFormatId || !cardPool)
      throw new Error("deck_random_invalid");
    const eligible = curatedStandardSnapshotBindings.filter(
      ({ snapshot }) =>
        snapshot.side === side &&
        snapshotAllowedForCardPool(snapshot, cardPool, allowTestCards) &&
        snapshotLegalForFormat(snapshot, rulesFormatId, cardPool),
    );
    if (!eligible.length) throw new Error("deck_random_pool_empty");
    requestedId = eligible[randomInt(eligible.length)]!.snapshot.deckSnapshotId;
  }
  const snapshot =
    supplied ??
    frozenSnapshots.find(
      (candidate) => candidate.deckSnapshotId === (requestedId || fallbackId),
    );
  if (!snapshot) throw new Error("deck_snapshot_not_found");
  if (snapshot.iconId !== undefined && !isDeckIconId(snapshot.iconId))
    throw new Error("deck_snapshot_invalid");
  if (snapshot.side !== side) throw new Error("deck_snapshot_wrong_side");
  if (
    !snapshotAllowedForCardPool(
      snapshot,
      cardPool ?? "originalset",
      allowTestCards,
    )
  )
    throw new Error("deck_snapshot_card_pool_mismatch");
  if (!snapshot.validation.ok) throw new Error("deck_snapshot_not_validated");
  const profile = profiles.find(
    (candidate) => candidate.profileId === snapshot.formatProfileId,
  );
  if (!profile) throw new Error("deck_format_profile_not_found");
  const validation = validateDeckSnapshot(snapshot, { cardsById, profile });
  if (!validation.ok) throw new Error("deck_snapshot_invalid");
  if (
    snapshot.formatProfileId === "netgrid_private_local_v1" &&
    (!snapshot.formatProfileVersion || !snapshot.cardPoolVersion)
  )
    throw new Error("deck_snapshot_needs_revalidation");
  if (rulesFormatId) {
    if (
      supplied &&
      (snapshot.formatProfileId !== rulesFormatId ||
        snapshot.formatProfileVersion !==
          classicFormatProfile(rulesFormatId).version)
    )
      throw new Error("deck_snapshot_format_mismatch");
    const target = createDeckSnapshot(
      {
        ...snapshot,
        deckId: snapshot.sourceDeckId,
        createdAt: "",
        updatedAt: "",
      },
      {
        cardsById,
        profile: classicFormatProfile(rulesFormatId),
        matchCardPool: cardPool ?? "originalset",
      },
      {
        snapshotId: snapshot.deckSnapshotId,
        rulesBaselineId: snapshot.rulesBaselineId,
      },
    );
    if (!target.validation.ok) throw new Error("deck_snapshot_format_invalid");
    return target;
  }
  return structuredClone(snapshot) as DeckSnapshot;
}

function snapshotAllowedForCardPool(
  snapshot: DeckSnapshot,
  cardPool: MatchCardPool,
  allowTestCards: boolean,
): boolean {
  return [
    snapshot.identityCardId,
    ...snapshot.cards.map((entry) => entry.cardId),
  ].every((cardId) =>
    cardIdAllowedForCardPool(cardId, cardPool, allowTestCards),
  );
}

function profileAllowedForCardPool(
  formatProfileId: string,
  cardPool: MatchCardPool,
): boolean {
  if (formatProfileId === CLASSIC_PLAYTEST_PROFILE_ID)
    return cardPoolIncludesClassic(cardPool);
  if (formatProfileId === PROTEUS_PLAYTEST_PROFILE_ID)
    return cardPoolIncludesProteus(cardPool);
  if (formatProfileId === CLASSIC_PROTEUS_PLAYTEST_PROFILE_ID)
    return (
      cardPoolIncludesClassic(cardPool) && cardPoolIncludesProteus(cardPool)
    );
  return true;
}

function cardIdAllowedForCardPool(
  cardId: CardDefinitionId,
  cardPool: MatchCardPool,
  allowTestCards: boolean,
): boolean {
  const card = cardsById[cardId];
  if (!card) return false;
  if (card.setId === TEST_CARD_SET_ID) return allowTestCards;
  return card.setId === "system" || matchCardPoolIncludes(cardPool, card.setId);
}

function cardPoolIncludesClassic(cardPool: MatchCardPool): boolean {
  return matchCardPoolIncludes(cardPool, "classic");
}

function cardPoolIncludesProteus(cardPool: MatchCardPool): boolean {
  return matchCardPoolIncludes(cardPool, "proteus");
}

function testCardAvailability(override: boolean | undefined): boolean {
  return resolveTestCardAvailability(process.env, override);
}

function deterministicSnapshotId(
  side: "runner" | "corp",
  seed: string,
  salt: string,
  cardPool?: MatchCardPool,
  allowTestCards = false,
  rulesFormatId?: RulesFormatId,
): string {
  const candidates = rulesFormatId
    ? automaticStandardSnapshotIds(
        side,
        cardPool ?? "originalset",
        rulesFormatId,
      )
    : frozenSnapshots
        .filter(
          (candidate) =>
            candidate.side === side &&
            candidate.validation.ok &&
            (!rulesFormatId ||
              snapshotLegalForFormat(
                candidate,
                rulesFormatId,
                cardPool ?? "originalset",
              )) &&
            snapshotAllowedForCardPool(
              candidate,
              cardPool ?? "originalset",
              allowTestCards,
            ) &&
            aiDeckPool.some(
              (entry) =>
                entry.side === side &&
                entry.snapshotId === candidate.deckSnapshotId &&
                poolEntryAllowedForCardPool(entry, cardPool ?? "originalset"),
            ) &&
            snapshotUsesAiSupportedCards(candidate),
        )
        .map((candidate) => candidate.deckSnapshotId)
        .sort();
  if (candidates.length === 0) throw new Error("deck_random_pool_empty");
  const digest = createHash("sha256").update(`${seed}:${salt}`).digest();
  const value = digest.readUInt32BE(0);
  return candidates[value % candidates.length]!;
}

function fixedDeckInput(
  cardPool: MatchCardPool | undefined,
  rulesFormatId?: RulesFormatId,
): ParticipantDeckPairInput {
  const effectivePool = cardPool ?? "originalset";
  if (rulesFormatId) {
    const runnerDeckSnapshotId = automaticStandardSnapshotIds(
      "runner",
      effectivePool,
      rulesFormatId,
    )[0];
    const corpDeckSnapshotId = automaticStandardSnapshotIds(
      "corp",
      effectivePool,
      rulesFormatId,
    )[0];
    if (!runnerDeckSnapshotId || !corpDeckSnapshotId)
      throw Error("deck_fixed_pool_empty");
    return { runnerDeckSnapshotId, corpDeckSnapshotId };
  }
  const hasClassic = cardPoolIncludesClassic(effectivePool);
  const hasProteus = cardPoolIncludesProteus(effectivePool);
  const fixedTag =
    hasClassic && hasProteus
      ? "fixed_combined"
      : hasClassic
        ? "fixed_classic"
        : hasProteus
          ? "fixed_proteus"
          : "fixed_originalset";
  const snapshotIdFor = (side: "runner" | "corp") =>
    aiDeckPool.find(
      (entry) =>
        entry.side === side &&
        entry.tags.includes(fixedTag) &&
        (!rulesFormatId ||
          frozenSnapshots.some(
            (snapshot) =>
              snapshot.deckSnapshotId === entry.snapshotId &&
              snapshotLegalForFormat(snapshot, rulesFormatId, effectivePool),
          )),
    )?.snapshotId;
  const runnerDeckSnapshotId = snapshotIdFor("runner"),
    corpDeckSnapshotId = snapshotIdFor("corp");
  if (!runnerDeckSnapshotId || !corpDeckSnapshotId)
    throw new Error("deck_fixed_pool_empty");
  return { runnerDeckSnapshotId, corpDeckSnapshotId };
}

/** Product AI policies select current standard lists for this exact rule/pool context. */
function automaticStandardSnapshotIds(
  side: "runner" | "corp",
  cardPool: MatchCardPool,
  rulesFormatId: RulesFormatId,
): string[] {
  const preferred =
    side === "runner" ? DEFAULT_RUNNER_SNAPSHOT_ID : DEFAULT_CORP_SNAPSHOT_ID;
  return curatedStandardSnapshotBindings
    .map((binding) => binding.snapshot)
    .filter(
      (snapshot) =>
        snapshot.side === side &&
        snapshotUsesAiSupportedCards(snapshot) &&
        snapshotLegalForFormat(snapshot, rulesFormatId, cardPool),
    )
    .map((snapshot) => snapshot.deckSnapshotId)
    .sort(
      (a, b) =>
        Number(b === preferred) - Number(a === preferred) || a.localeCompare(b),
    );
}

function poolEntryAllowedForCardPool(
  entry: (typeof aiDeckPool)[number],
  cardPool: MatchCardPool,
): boolean {
  const classic = cardPoolIncludesClassic(cardPool);
  const proteus = cardPoolIncludesProteus(cardPool);
  if (proteus && !classic) return entry.tags.includes("proteus");
  if (classic && !proteus) return entry.tags.includes("classic");
  if (!classic && !proteus)
    return !entry.tags.includes("proteus") && !entry.tags.includes("classic");
  return true;
}

function snapshotUsesAiSupportedCards(snapshot: DeckSnapshot): boolean {
  return snapshot.cards.every(
    (entry) => cardsById[entry.cardId]?.statuses.ai_supported === true,
  );
}

function participantPairUsesAiSupportedCards(
  pair: ResolvedParticipantDeckPair,
  sides: Array<"runner" | "corp"> = ["runner", "corp"],
): boolean {
  return sides.every((side) =>
    snapshotUsesAiSupportedCards(
      side === "runner" ? pair.runnerSnapshot : pair.corpSnapshot,
    ),
  );
}

function assertAiPairReadiness(
  pair: ResolvedParticipantDeckPair,
  policy: AiDeckPolicy,
): void {
  if (!participantPairUsesSet(pair, "proteus")) return;
  const requiredStage: AiSupportReadinessStage =
    policy === "fixed" || policy === "seeded_random"
      ? "default_pool_ready"
      : "selected_ai_playtest_ready";
  if (!aiSupportStageReady("proteus", requiredStage)) {
    throw new Error("ai_deck_readiness_stage_not_approved");
  }
}

function participantPairUsesSet(
  pair: ResolvedParticipantDeckPair,
  setId: string,
): boolean {
  return [pair.runnerSnapshot, pair.corpSnapshot].some((snapshot) =>
    snapshot.cards.some((entry) => cardsById[entry.cardId]?.setId === setId),
  );
}

export function snapshotLegalForFormat(
  snapshot: DeckSnapshot,
  rulesFormatId: RulesFormatId,
  matchCardPool: MatchCardPool,
): boolean {
  return validateEditableDeck(
    {
      ...snapshot,
      deckId: snapshot.sourceDeckId,
      createdAt: "",
      updatedAt: "",
    },
    { cardsById, profile: classicFormatProfile(rulesFormatId), matchCardPool },
  ).ok;
}

/** An explicit lobby format change re-freezes the same authoritative list. */
export function rebindSnapshotFormat(
  snapshot: DeckSnapshot,
  rulesFormatId: RulesFormatId,
  matchCardPool: MatchCardPool,
): DeckSnapshot {
  const sourceProfile = profiles.find(
    (profile) => profile.profileId === snapshot.formatProfileId,
  );
  if (
    !sourceProfile ||
    !validateDeckSnapshot(snapshot, { cardsById, profile: sourceProfile }).ok
  )
    throw Error("deck_snapshot_invalid");
  const target = createDeckSnapshot(
    {
      ...snapshot,
      deckId: snapshot.sourceDeckId,
      createdAt: "",
      updatedAt: "",
    },
    { cardsById, profile: classicFormatProfile(rulesFormatId), matchCardPool },
    {
      snapshotId: snapshot.deckSnapshotId,
      rulesBaselineId: snapshot.rulesBaselineId,
    },
  );
  if (!target.validation.ok) throw Error("deck_format_invalid");
  return target;
}
