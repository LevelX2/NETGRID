import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import catalog from "../data/decks/standard-deck-catalog-1.0.0.json";
import {
  classicFormatProfile,
  createDeckSnapshot,
} from "../packages/decks/src/index";
import { cardSpecSetIdsForDefinitionId } from "../packages/cards/src/engine/index";
import { RUNTIME_CARDS } from "../packages/ai/src/ai-hints";

export const hash = (x: unknown) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
export const stableSets = ["originalset-v1", "proteus", "classic"];
export const base = "c714760124e047348065303012d52dae640e7eab";
export const maxActions = 600;
export const timeoutMs = 420_000;
const corpTraining = [
  "standard_corp_original_speed_v10",
  "standard_corp_universal_fast_advance",
  "standard_corp_rent_to_own_war_engine",
  "standard_corp_shadoe_tag_bag",
  "standard_corp_ivory_bastion",
  "standard_corp_trq10_a3_2",
  "standard_classic_corp_remote_lab_deflection_2026_07_01",
  "standard_proteus_corp_hidden_node_control_2026_05_25",
];
const corpHeldout = [
  "standard_corp_tycho_ice_stack",
  "standard_proteus_corp_variable_ice_gauntlet_2026_05_25",
];
const runners = [
  "standard_runner_rd_express",
  "standard_runner_bit_denial_lock",
  "standard_runner_ice_destruction_runner",
  "standard_classic_runner_prep_economy_pressure_2026_07_01",
];

export function prepare(id: string) {
  const d = catalog.decks.find((c) => c.standardDeckId === id);
  assert(d, `missing catalog deck: ${id}`);
  const side = d.side === "corp" ? "corp" : "runner";
  assert.equal(d.side, side);
  const cards = d.cards.map(({ cardId, quantity }) => ({ cardId, quantity }));
  const contentHash = hash([
    side,
    d.identityCardId,
    [...cards].sort((a, b) => a.cardId - b.cardId),
  ]);
  for (const cardId of [
    d.identityCardId,
    ...cards.map((entry) => entry.cardId),
  ]) {
    const setIds = cardSpecSetIdsForDefinitionId(cardId);
    assert(setIds?.length, `missing card set in ${id}: ${cardId}`);
    // Internal virtual identities are not draw cards; no other internal cards are allowed.
    if (
      cardId === d.identityCardId &&
      RUNTIME_CARDS[cardId]?.type === "identity" &&
      setIds.every((s) => s === "system")
    )
      continue;
    assert(
      setIds.some((s) => stableSets.includes(s)),
      `unstable card in ${id}: ${cardId} (${setIds.join(",")})`,
    );
  }
  const createdAt = `${catalog.curatedAt}T00:00:00.000Z`;
  const profile = classicFormatProfile("unlimited");
  assert(d.cardPoolVersion, `missing card pool version for ${id}`);
  assert(profile.version, `missing format version for ${profile.profileId}`);
  const snapshot = createDeckSnapshot(
    {
      deckId: id,
      deckVersion: d.version,
      name: d.name,
      side,
      identityCardId: d.identityCardId,
      cardPoolSnapshotId: d.cardPoolSnapshotId,
      cardPoolVersion: d.cardPoolVersion,
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
      createdAt,
      updatedAt: createdAt,
      cards,
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
  return {
    side,
    cards,
    identityCardId: d.identityCardId,
    version: d.version,
    contentHash,
    snapshot,
  };
}
export type Phase = "pilot" | "training" | "known" | "heldout";

export function assertGroups(
  train: readonly string[],
  heldout: readonly string[],
) {
  assert.equal(
    new Set(train).size,
    train.length,
    "duplicate training Corp content",
  );
  assert.equal(
    new Set(heldout).size,
    heldout.length,
    "duplicate held-out Corp content",
  );
  assert(
    heldout.every((h) => !train.includes(h)),
    "Corp content leakage between groups",
  );
}

export function design() {
  const decks = Object.fromEntries(
    [...corpTraining, ...corpHeldout, ...runners].map((id) => {
      const { snapshot, ...meta } = prepare(id);
      return [id, { ...meta, nativeDeckHash: snapshot.deckHash }];
    }),
  );
  assertGroups(
    corpTraining.map((id) => decks[id]!.contentHash),
    corpHeldout.map((id) => decks[id]!.contentHash),
  );
  const starts = (phase: Phase, length: number, corps: string[]) =>
    Array.from({ length }, (_, i) => {
      const id = `${phase}-${String(i + 1).padStart(3, "0")}`;
      const corp = corps[i % corps.length]!;
      const runner =
        runners[(Math.floor(i / corps.length) + i) % runners.length]!;
      return {
        id,
        phase,
        block: 1 + Math.floor(i / 20),
        corp,
        runner,
        corpGroup: decks[corp]!.contentHash,
        seed: hash(["corp-paired-v1", id]),
        simulationRngSeed: hash(["corp-paired-rng-v1", id]),
      };
    });
  return {
    base,
    stableSets,
    decks,
    maxActions,
    timeoutMs,
    format: "unlimited",
    difficulty: "hard",
    agendaPointsToWin: 7,
    selection: "free-complete-role-priority-v1",
    model: "scalar-difference-v1",
    modelInfluence: 12,
    starts: [
      ...starts("pilot", 8, corpTraining),
      ...starts("training", 200, corpTraining),
      ...starts("known", 20, corpTraining),
      ...starts("heldout", 20, corpHeldout),
    ],
  };
}
export type Start = ReturnType<typeof design>["starts"][number];
