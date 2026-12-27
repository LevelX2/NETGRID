import type { CatalogSide, SealedCardFact } from "@netgrid/catalog";
import {
  keyedRandomFraction,
  matchKeyedDigest,
  matchCardPoolFromSelection,
  RULES_FORMAT_REVISION,
  type ApiMatchCardPool,
  type RulesFormatId,
} from "@netgrid/shared";
import { agendaPointBounds, type DeckCardEntry } from "./index";
import { classicFormatProfile } from "./classic-formats";
import {
  SEALED_BOOSTER_PROFILES,
  SEALED_VITAL_PROFILES,
  type BoosterProfile,
  type BoosterPattern,
  type SealedSlot,
  type SealedSetId,
  type VitalCardProfile,
  type VitalRole,
} from "./sealed-profiles";

export * from "./sealed-profiles";

export const SEALED_GENERATOR_REVISION = "sealed-collation-v1";
export const SEALED_VERIFIED_FORMAT_REVISION = "classic-2026-12-06";
const FINGERPRINT_KEY = "0".repeat(64);

export type SealedRecipe = Readonly<{
  boosters: readonly Readonly<{
    setId: SealedSetId;
    revision: "v1";
    count: number;
  }>[];
  vital: Readonly<{ id: VitalCardProfile["id"]; revision: "v1" }> | null;
  rulesFormatId: RulesFormatId;
  rulesFormatRevision: string;
  sides: "fixed" | "side-swap";
  /** For fixed sides the server has already decided which participant is Corp. */
  corpParticipant: 0 | 1;
}>;

export const DEFAULT_SEALED_RECIPE: SealedRecipe = {
  boosters: [{ setId: "originalset-v1", revision: "v1", count: 10 }],
  vital: { id: "original-vital", revision: "v1" },
  rulesFormatId: "unlimited",
  rulesFormatRevision: SEALED_VERIFIED_FORMAT_REVISION,
  sides: "fixed",
  corpParticipant: 0,
};

export type SealedIssueCode =
  | "recipe_invalid"
  | "format_not_verified"
  | "profile_unknown"
  | "booster_card_count"
  | "group_invalid"
  | "vital_profile_invalid"
  | "required_side_cards"
  | "agenda_impossible"
  | "agenda_risk";

export class SealedValidationError extends Error {
  constructor(
    readonly code: SealedIssueCode,
    readonly detail: string,
  ) {
    super(code + ": " + detail);
    this.name = "SealedValidationError";
  }
}

function fail(code: SealedIssueCode, detail: string): never {
  throw new SealedValidationError(code, detail);
}

type Group = readonly SealedCardFact[];
type PreparedProduct = Readonly<{
  profile: BoosterProfile;
  groups: ReadonlyMap<string, Group>;
}>;
type PreparedVital = Readonly<{
  profile: VitalCardProfile;
  cards: ReadonlyMap<VitalRole, Group>;
}>;
export type SealedCatalog = Readonly<{
  fingerprint: string;
  products: ReadonlyMap<SealedSetId, PreparedProduct>;
  vital: ReadonlyMap<VitalCardProfile["id"], PreparedVital>;
}>;

function groupKey(slot: Pick<SealedSlot, "side" | "rarity">): string {
  return slot.side + "/" + slot.rarity;
}
function byId(a: SealedCardFact, b: SealedCardFact): number {
  return (
    a.cardId - b.cardId ||
    (a.printingId < b.printingId ? -1 : a.printingId > b.printingId ? 1 : 0)
  );
}
function agenda(card: SealedCardFact): number {
  return card.type === "agenda" ? card.agendaPoints! : 0;
}

/** Validate the versioned registry groups exactly once, for server-owned facts.
 * Deterministic canonical printing selection, one definition per virtual sheet.
 * A contradictory alternate printing/rarity is rejected, not silently counted.
 */
export function prepareSealedCatalog(
  facts: readonly SealedCardFact[],
): SealedCatalog {
  const products = new Map<SealedSetId, PreparedProduct>();
  const allCards: SealedCardFact[] = [];
  const printingOwners = new Map<string, number>();
  for (const profile of SEALED_BOOSTER_PROFILES) {
    const groups = new Map<string, SealedCardFact[]>();
    const byDefinition = new Map<number, SealedCardFact>();
    for (const card of facts
      .filter((item) => item.setId === profile.setId)
      .sort(byId)) {
      if (profile.excludedCardIds.includes(card.cardId)) {
        if (card.rarity !== null)
          fail("group_invalid", profile.setId + "/excluded:" + card.cardId);
        continue;
      }
      if (
        !Number.isSafeInteger(card.cardId) ||
        card.cardId <= 0 ||
        !card.printingId ||
        card.type === "identity" ||
        card.rarity === null ||
        (card.type === "agenda" &&
          (card.side !== "corp" ||
            !Number.isSafeInteger(card.agendaPoints) ||
            card.agendaPoints! < 0))
      )
        fail("group_invalid", profile.setId + "/" + card.cardId);
      const owner = printingOwners.get(card.printingId);
      if (owner !== undefined && owner !== card.cardId)
        fail(
          "group_invalid",
          profile.setId + "/duplicate-printing:" + card.printingId,
        );
      printingOwners.set(card.printingId, card.cardId);
      const old = byDefinition.get(card.cardId);
      if (old) {
        if (
          old.rarity !== card.rarity ||
          old.side !== card.side ||
          old.rulesFingerprint !== card.rulesFingerprint ||
          old.type !== card.type ||
          old.agendaPoints !== card.agendaPoints
        )
          fail(
            "group_invalid",
            profile.setId + "/conflicting-printing:" + card.cardId,
          );
        continue; // one canonical printing per definition in this versioned group
      }
      byDefinition.set(card.cardId, card);
      const key = card.side + "/" + card.rarity;
      const group = groups.get(key) ?? [];
      group.push(card);
      groups.set(key, group);
      allCards.push(card);
    }
    for (const size of profile.groupSizes) {
      if (groups.get(groupKey(size))?.length !== size.count)
        fail("group_invalid", profile.setId + "/" + groupKey(size));
    }
    if (groups.size !== profile.groupSizes.length)
      fail("group_invalid", profile.setId + "/unexpected-group");
    products.set(profile.setId, { profile, groups });
  }
  const vital = new Map<VitalCardProfile["id"], PreparedVital>();
  for (const profile of SEALED_VITAL_PROFILES) {
    const cards = new Map<VitalRole, Group>();
    const seen = new Set<number>();
    for (const role of profile.roles) {
      const candidates = role.candidateIds
        .map((id) => {
          if (seen.has(id))
            fail("vital_profile_invalid", profile.id + "/duplicate:" + id);
          seen.add(id);
          const card = allCards.find(
            (candidate) =>
              candidate.cardId === id &&
              profile.setIds.includes(candidate.setId as SealedSetId),
          );
          if (
            !card ||
            !card.aiSupported ||
            (profile.id === "original-vital" && card.rarity !== "vital") ||
            (role.role === "agenda-2" || role.role === "agenda-3"
              ? card.side !== "corp" ||
                card.type !== "agenda" ||
                card.agendaPoints !== (role.role === "agenda-2" ? 2 : 3)
              : card.side !== "runner" ||
                card.type !== "program" ||
                card.memoryCost !== 1 ||
                card.installCost === null)
          )
            fail(
              "vital_profile_invalid",
              profile.id + "/" + role.role + ":" + id,
            );
          return card;
        })
        .sort(byId);
      if (candidates.length < role.count)
        fail("vital_profile_invalid", profile.id + "/" + role.role);
      cards.set(role.role, candidates);
    }
    const reviewed = matchKeyedDigest(
      FINGERPRINT_KEY,
      JSON.stringify(
        profile.roles.map((role) => [
          role.role,
          cards
            .get(role.role)!
            .map((card) => [card.cardId, card.rulesFingerprint]),
        ]),
      ),
    );
    if (reviewed !== profile.auditedRulesFingerprint)
      fail("vital_profile_invalid", profile.id + "/rules-changed");
    vital.set(profile.id, { profile, cards });
  }
  const fingerprint = matchKeyedDigest(
    FINGERPRINT_KEY,
    JSON.stringify([
      SEALED_GENERATOR_REVISION,
      allCards.map((card) => [
        card.setId,
        card.cardId,
        card.printingId,
        card.side,
        card.rarity,
        card.rulesFingerprint,
        card.printingFingerprint,
        card.aiSupported,
      ]),
      SEALED_BOOSTER_PROFILES,
      SEALED_VITAL_PROFILES,
    ]),
  );
  return { fingerprint, products, vital };
}

type SelectedProduct = Readonly<{ product: PreparedProduct; count: number }>;
type SelectedRecipe = Readonly<{
  recipe: SealedRecipe;
  products: readonly SelectedProduct[];
  vital: PreparedVital | null;
  boosterCards: number;
  matchCardPool: ApiMatchCardPool;
}>;

function selectRecipe(
  catalog: SealedCatalog,
  recipe: SealedRecipe,
): SelectedRecipe {
  if (
    !recipe ||
    !Array.isArray(recipe.boosters) ||
    (recipe.sides !== "fixed" && recipe.sides !== "side-swap") ||
    (recipe.corpParticipant !== 0 && recipe.corpParticipant !== 1)
  )
    fail("recipe_invalid", "sides");
  if (
    recipe.rulesFormatId !== "unlimited" ||
    recipe.rulesFormatRevision !== SEALED_VERIFIED_FORMAT_REVISION ||
    RULES_FORMAT_REVISION !== SEALED_VERIFIED_FORMAT_REVISION
  )
    fail("format_not_verified", String(recipe.rulesFormatId));
  const productCounts = new Map<SealedSetId, number>();
  for (const item of recipe.boosters) {
    if (!item || typeof item !== "object") fail("recipe_invalid", "booster");
    const product = catalog.products.get(item.setId);
    if (!product || item.revision !== product.profile.revision)
      fail("profile_unknown", String(item.setId));
    if (
      productCounts.has(item.setId) ||
      !Number.isSafeInteger(item.count) ||
      item.count <= 0 ||
      item.count > 30
    )
      fail("recipe_invalid", item.setId);
    productCounts.set(item.setId, item.count);
  }
  // Canonical product order independent of caller order.
  const products = [...catalog.products.values()].flatMap((product) => {
    const count = productCounts.get(product.profile.setId);
    return count === undefined ? [] : [{ product, count }];
  });
  const boosterCards = products.reduce(
    (sum, { product, count }) => sum + product.profile.cardsPerPack * count,
    0,
  );
  if (boosterCards < 120 || boosterCards > 240)
    fail("booster_card_count", String(boosterCards));
  let vital: PreparedVital | null = null;
  if (recipe.vital !== null) {
    const selected = catalog.vital.get(recipe.vital?.id);
    if (!selected || selected.profile.revision !== recipe.vital.revision)
      fail("profile_unknown", String(recipe.vital?.id));
    const banned = new Set(
      classicFormatProfile(recipe.rulesFormatId).bannedCardIds ?? [],
    );
    if (
      [...selected.cards.values()].some((group) =>
        group.some((card) => banned.has(card.cardId)),
      )
    )
      fail("format_not_verified", selected.profile.id + "/banned-candidate");
    vital = selected;
  }
  const matchCardPool = matchCardPoolFromSelection(
    Object.fromEntries([
      ...products.map(({ product }) => [product.profile.setId, true]),
      ...(vital?.profile.setIds ?? []).map((setId) => [setId, true]),
    ]),
  );
  return { recipe, products, vital, boosterCards, matchCardPool };
}

/** All possible combined pattern multisets. In this v1 profile the only
 * nondeterministic count choice is the last two Original patterns. */
function patternCountVariants(
  profile: BoosterProfile,
  count: number,
): BoosterPattern[][] {
  if (profile.setId === "originalset-v1") {
    const complete = Array.from(
      { length: Math.floor(count / 2) },
      () => profile.patterns,
    ).flat();
    if (count % 2 === 0) return [[...complete]];
    return [profile.patterns[0]!, profile.patterns[3]!].flatMap((majority) =>
      [profile.patterns[1]!, profile.patterns[2]!].map((minority) => [
        ...complete,
        majority,
        minority,
      ]),
    );
  }
  return [
    Array.from({ length: count }, () => profile.patterns).flatMap((patterns) =>
      profile.cardsPerPack === 8 ? [patterns[0]!, patterns[0]!] : patterns,
    ),
  ];
}

function slotCount(pattern: BoosterPattern, key: string): number {
  return pattern.slots.find((slot) => groupKey(slot) === key)?.count ?? 0;
}

/** Upper/lower bounds do not assume independent competitor draws.
 * Full cycles supply every title; only the final partial cycle is variable. */
function extremeSheet(
  points: readonly number[],
  slots: number,
  best: boolean,
): number[] {
  const order = [...points].sort((a, b) => (best ? b - a : a - b));
  return [
    ...Array.from(
      { length: Math.floor(slots / order.length) },
      () => order,
    ).flat(),
    ...order.slice(0, slots % order.length),
  ].sort((a, b) => (best ? b - a : a - b));
}

export type SealedFeasibility = Readonly<{
  status: "agenda-secured" | "with-risk" | "impossible";
  boosterCardsPerParticipant: number;
  minimumBoosterCardsPerSide: number;
  requiredCorpDecks: 1 | 2;
  minimumDeckCards: number;
  minimumAgendaPointsPerCorpDeck: number;
  combinedAgendaUpperBound: number;
  individualAgendaUpperBound: number;
  individualAgendaLowerBound: number;
  issues: readonly Readonly<{
    code: SealedIssueCode;
    bound: number;
    required: number;
  }>[];
  /** Agenda secured is not a guarantee of affordable or strong decks. */
  advisories: readonly ("no-vital-pack" | "deck-quality-not-verified")[];
  recommendedMix: readonly { setId: SealedSetId; count: number }[];
}>;

function feasibility(selected: SelectedRecipe): SealedFeasibility {
  const format = classicFormatProfile(selected.recipe.rulesFormatId);
  const minimumDeckCards = format.minimumDeckCards.corp;
  const required = agendaPointBounds(minimumDeckCards, format).minimum;
  const requiredCorpDecks = selected.recipe.sides === "side-swap" ? 2 : 1;
  const banned = new Set(format.bannedCardIds ?? []);
  let lower = selected.vital ? 18 : 0;
  let upper = lower;
  let combined = lower * 2;
  for (const { product, count } of selected.products) {
    const variants = patternCountVariants(product.profile, count);
    let productLower = Infinity,
      productUpper = 0,
      productCombined = 0;
    for (const patterns of variants) {
      let variantLower = 0,
        variantUpper = 0,
        variantCombined = 0;
      for (const [key, group] of product.groups) {
        if (!key.startsWith("corp/")) continue;
        const counts = patterns
          .map((pattern) => slotCount(pattern, key))
          .sort((a, b) => a - b);
        const total = counts.reduce((sum, n) => sum + n, 0);
        const minOwn = counts.slice(0, count).reduce((sum, n) => sum + n, 0);
        const maxOwn = counts.slice(count).reduce((sum, n) => sum + n, 0);
        const points = group.map((card) =>
          banned.has(card.cardId) ? 0 : agenda(card),
        );
        const highs = extremeSheet(points, total, true);
        const lows = extremeSheet(points, total, false);
        variantCombined += highs.reduce((sum, n) => sum + n, 0);
        variantUpper += highs.slice(0, maxOwn).reduce((sum, n) => sum + n, 0);
        variantLower += lows.slice(0, minOwn).reduce((sum, n) => sum + n, 0);
      }
      productLower = Math.min(productLower, variantLower);
      productUpper = Math.max(productUpper, variantUpper);
      productCombined = Math.max(productCombined, variantCombined);
    }
    lower += productLower;
    upper += productUpper;
    combined += productCombined;
  }
  const minSide = Math.floor(selected.boosterCards / 2);
  const issues: { code: SealedIssueCode; bound: number; required: number }[] =
    [];
  if (minSide < minimumDeckCards)
    issues.push({
      code: "required_side_cards",
      bound: minSide,
      required: minimumDeckCards,
    });
  if (upper < required || combined < required * requiredCorpDecks)
    issues.push({
      code: "agenda_impossible",
      bound: Math.min(upper * requiredCorpDecks, combined),
      required: required * requiredCorpDecks,
    });
  if (!issues.length && lower < required)
    issues.push({ code: "agenda_risk", bound: lower, required });
  return {
    status: issues.some((issue) => issue.code !== "agenda_risk")
      ? "impossible"
      : issues.length
        ? "with-risk"
        : "agenda-secured",
    boosterCardsPerParticipant: selected.boosterCards,
    minimumBoosterCardsPerSide: minSide,
    requiredCorpDecks,
    minimumDeckCards,
    minimumAgendaPointsPerCorpDeck: required,
    combinedAgendaUpperBound: combined,
    individualAgendaUpperBound: upper,
    individualAgendaLowerBound: lower,
    issues,
    advisories: selected.vital
      ? ["deck-quality-not-verified"]
      : ["no-vital-pack", "deck-quality-not-verified"],
    recommendedMix: [
      { setId: "originalset-v1", count: 10 },
      { setId: "chrysalid-matrix", count: 2 },
    ],
  };
}

/** For untrusted proposed recipe data: structured exceptions for invalid
 * profile/format/input, an explicit status for valid but impossible recipes. */
export function evaluateSealedRecipe(
  catalog: SealedCatalog,
  recipe: SealedRecipe,
): SealedFeasibility {
  return feasibility(selectRecipe(catalog, recipe));
}

export type SealedCard = Readonly<{
  cardId: number;
  printingId: string;
  setId: SealedSetId;
  side: CatalogSide;
  rarity: SealedCardFact["rarity"];
}>;
export type SealedBooster = Readonly<{
  packId: string;
  setId: SealedSetId;
  profileRevision: "v1";
  patternId: string;
  cards: readonly SealedCard[];
}>;
export type SealedVitalPack = Readonly<{
  packId: string;
  profileId: VitalCardProfile["id"];
  profileRevision: "v1";
  cards: readonly Readonly<{ role: VitalRole; card: SealedCard }>[];
}>;
export type SealedParticipantPool = Readonly<{
  participant: 0 | 1;
  poolId: string;
  boosterIds: readonly string[];
  vitalPack: SealedVitalPack | null;
  possession: readonly DeckCardEntry[];
  diagnostics: Readonly<{
    corpCards: number;
    runnerCards: number;
    agendaPoints: number;
    requiredSides: readonly CatalogSide[];
    missingRequiredDeck: boolean;
    /** Copies of reviewed candidates, not an exhaustive breaker assessment. */
    reviewedBreakerCopies: Readonly<
      Record<"wall" | "code-gate" | "sentry", number>
    >;
  }>;
}>;
export type GeneratedSealedPools = Readonly<{
  generatorRevision: typeof SEALED_GENERATOR_REVISION;
  sessionId: string;
  catalogFingerprint: string;
  recipe: SealedRecipe;
  matchCardPool: ApiMatchCardPool;
  boosters: readonly SealedBooster[];
  pools: readonly [SealedParticipantPool, SealedParticipantPool];
}>;

/** Pure private RNG context. No Engine state, seed, or counter is used. */
function shuffled<T>(
  items: readonly T[],
  seed: string,
  context: readonly (string | number)[],
): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(
      keyedRandomFraction(
        seed,
        JSON.stringify([SEALED_GENERATOR_REVISION, ...context, i]),
      ) *
        (i + 1),
    );
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
function cardRecord(card: SealedCardFact): SealedCard {
  return {
    cardId: card.cardId,
    printingId: card.printingId,
    setId: card.setId as SealedSetId,
    side: card.side,
    rarity: card.rarity,
  };
}
function planPatterns(
  profile: BoosterProfile,
  count: number,
  seed: string,
  sessionId: string,
): BoosterPattern[] {
  const variants = patternCountVariants(profile, count);
  const ctx = [
    "production",
    sessionId,
    profile.setId,
    profile.revision,
    "patterns",
  ];
  const variant = shuffled(variants, seed, [...ctx, "variant"])[0]!;
  if (profile.setId === "originalset-v1") {
    const blocks: BoosterPattern[] = [];
    for (let i = 0; i < variant.length; i += 4)
      blocks.push(
        ...shuffled(variant.slice(i, i + 4), seed, [...ctx, "block", i / 4]),
      );
    return blocks;
  }
  if (profile.cardsPerPack === 8) return variant;
  // Alternate which side has the rare card, choosing the starting side.
  const order = shuffled(profile.patterns, seed, [...ctx, "start"]);
  return Array.from({ length: 2 * count }, (_, i) => order[i % 2]!);
}

function produce(
  product: PreparedProduct,
  count: number,
  seed: string,
  sessionId: string,
): SealedBooster[] {
  const profile = product.profile;
  const sheets = new Map<
    string,
    { cards: SealedCardFact[]; index: number; cycle: number }
  >();
  function draw(slot: SealedSlot): SealedCard {
    const key = groupKey(slot);
    const old = sheets.get(key);
    if (!old || old.index === old.cards.length) {
      const cycle = old ? old.cycle + 1 : 0;
      const group = product.groups.get(key)!;
      sheets.set(key, {
        cards: shuffled(group, seed, [
          "production",
          sessionId,
          profile.setId,
          profile.revision,
          "sheet",
          key,
          cycle,
        ]),
        index: 0,
        cycle,
      });
    }
    const sheet = sheets.get(key)!;
    return cardRecord(sheet.cards[sheet.index++]!);
  }
  return planPatterns(profile, count, seed, sessionId).map(
    (pattern, index) => ({
      packId: JSON.stringify([sessionId, "booster", profile.setId, index]),
      setId: profile.setId,
      profileRevision: profile.revision,
      patternId: pattern.id,
      cards: pattern.slots.flatMap((slot) =>
        Array.from({ length: slot.count }, () => draw(slot)),
      ),
    }),
  );
}

function allocate(
  boosters: readonly SealedBooster[],
  selected: SelectedRecipe,
  seed: string,
  sessionId: string,
  allocationRevision: string,
): [SealedBooster[], SealedBooster[]] {
  const pools: [SealedBooster[], SealedBooster[]] = [[], []];
  const base = ["allocation", sessionId, allocationRevision];
  let nextMajority = shuffled([0, 1] as const, seed, [...base, "start"])[0]!;
  for (const { product, count } of selected.products) {
    const profile = product.profile;
    const packs = boosters.filter((pack) => pack.setId === profile.setId);
    if (profile.cardsPerPack === 8) {
      const order = shuffled(packs, seed, [...base, profile.setId, "balanced"]);
      pools[0].push(...order.slice(0, count));
      pools[1].push(...order.slice(count));
      continue;
    }
    const bySide = (side: CatalogSide) =>
      shuffled(
        packs.filter(
          (pack) =>
            pack.cards.filter((card) => card.side === side).length === 8,
        ),
        seed,
        [...base, profile.setId, side],
      );
    const corp = bySide("corp"),
      runner = bySide("runner");
    const half = Math.floor(count / 2);
    const corpTo0 = half + (count % 2 && nextMajority === 0 ? 1 : 0);
    const runnerTo0 = count - corpTo0;
    pools[0].push(...corp.slice(0, corpTo0), ...runner.slice(0, runnerTo0));
    pools[1].push(...corp.slice(corpTo0), ...runner.slice(runnerTo0));
    if (count % 2) nextMajority = nextMajority === 0 ? 1 : 0;
  }
  return pools;
}

function extraPack(
  vital: PreparedVital | null,
  seed: string,
  sessionId: string,
  participant: 0 | 1,
): SealedVitalPack | null {
  if (!vital) return null;
  const { profile, cards } = vital;
  return {
    packId: JSON.stringify([sessionId, "vital", participant]),
    profileId: profile.id,
    profileRevision: profile.revision,
    cards: profile.roles.flatMap((role) =>
      shuffled(cards.get(role.role)!, seed, [
        "vital",
        sessionId,
        profile.id,
        profile.revision,
        participant,
        role.role,
      ])
        .slice(0, role.count)
        .map((card) => ({ role: role.role, card: cardRecord(card) })),
    ),
  };
}

/** Authoritative private result. Persist the returned concrete packs and
 * possession, never regenerate on load. The caller supplies a new secret
 * 256-bit seed unrelated to any match and binds each stable participant slot.
 * allocationRevision can vary allocation without changing production or Vital. */
export function generateSealedPools(
  catalog: SealedCatalog,
  recipe: SealedRecipe,
  options: Readonly<{
    sessionId: string;
    seed: string;
    allocationRevision?: string;
  }>,
): GeneratedSealedPools {
  if (!options.sessionId || !/^[0-9a-f]{64}$/.test(options.seed))
    fail("recipe_invalid", "random-source");
  const selected = selectRecipe(catalog, recipe);
  const check = feasibility(selected);
  if (check.status === "impossible")
    fail("agenda_impossible", JSON.stringify(check.issues));
  const boosters = selected.products.flatMap(({ product, count }) =>
    produce(product, count, options.seed, options.sessionId),
  );
  const assigned = allocate(
    boosters,
    selected,
    options.seed,
    options.sessionId,
    options.allocationRevision ?? "v1",
  );
  const facts = new Map<number, SealedCardFact>();
  for (const { product } of selected.products)
    for (const group of product.groups.values())
      for (const card of group) facts.set(card.cardId, card);
  if (selected.vital)
    for (const group of selected.vital.cards.values())
      for (const card of group) facts.set(card.cardId, card);
  const banned = new Set(
    classicFormatProfile(recipe.rulesFormatId).bannedCardIds ?? [],
  );
  function pool(participant: 0 | 1): SealedParticipantPool {
    const vitalPack = extraPack(
      selected.vital,
      options.seed,
      options.sessionId,
      participant,
    );
    const packs = assigned[participant];
    const cards = [
      ...packs.flatMap((pack) => pack.cards),
      ...(vitalPack?.cards.map(({ card }) => card) ?? []),
    ];
    const possession = new Map<number, number>();
    for (const card of cards)
      possession.set(card.cardId, (possession.get(card.cardId) ?? 0) + 1);
    const legal = cards.filter((card) => !banned.has(card.cardId));
    const corpCards = legal.filter((card) => card.side === "corp").length;
    const runnerCards = legal.length - corpCards;
    const agendaPoints = legal.reduce(
      (sum, card) => sum + agenda(facts.get(card.cardId)!),
      0,
    );
    const requiredSides: CatalogSide[] =
      recipe.sides === "side-swap"
        ? ["corp", "runner"]
        : [recipe.corpParticipant === participant ? "corp" : "runner"];
    const reviewedBreakerCopies = { wall: 0, "code-gate": 0, sentry: 0 };
    for (const role of ["wall", "code-gate", "sentry"] as const) {
      const ids = new Set(
        SEALED_VITAL_PROFILES.flatMap(
          (profile) =>
            profile.roles.find((candidate) => candidate.role === role)!
              .candidateIds,
        ),
      );
      reviewedBreakerCopies[role] = legal.filter((card) =>
        ids.has(card.cardId),
      ).length;
    }
    const missingRequiredDeck = requiredSides.some((side) =>
      side === "corp"
        ? corpCards < check.minimumDeckCards ||
          agendaPoints < check.minimumAgendaPointsPerCorpDeck
        : runnerCards < check.minimumDeckCards,
    );
    return {
      participant,
      poolId: JSON.stringify([options.sessionId, "pool", participant]),
      boosterIds: packs.map((pack) => pack.packId),
      vitalPack,
      possession: [...possession]
        .sort(([a], [b]) => a - b)
        .map(([cardId, quantity]) => ({ cardId, quantity })),
      diagnostics: {
        corpCards,
        runnerCards,
        agendaPoints,
        requiredSides,
        missingRequiredDeck,
        reviewedBreakerCopies,
      },
    };
  }
  const canonicalRecipe: SealedRecipe = {
    sides: recipe.sides,
    corpParticipant: recipe.corpParticipant,
    rulesFormatId: recipe.rulesFormatId,
    rulesFormatRevision: recipe.rulesFormatRevision,
    vital: selected.vital
      ? {
          id: selected.vital.profile.id,
          revision: selected.vital.profile.revision,
        }
      : null,
    boosters: selected.products.map(({ product, count }) => ({
      setId: product.profile.setId,
      revision: product.profile.revision,
      count,
    })),
  };
  return {
    generatorRevision: SEALED_GENERATOR_REVISION,
    sessionId: options.sessionId,
    catalogFingerprint: catalog.fingerprint,
    recipe: canonicalRecipe,
    matchCardPool: selected.matchCardPool,
    boosters,
    pools: [pool(0), pool(1)],
  };
}
