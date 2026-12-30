import { describe, it, expect } from "vitest";
import { listSealedCardFacts } from "@netgrid/catalog";
import {
  DEFAULT_SEALED_RECIPE,
  generateSealedPools,
  prepareSealedCatalog,
  classicFormatProfile,
  validateEditableDeck,
  type DeckCardEntry,
  type DeckSide,
  type SealedRecipe,
} from "@netgrid/decks";
import { keyedRandomFraction } from "@netgrid/shared";
import { RUNTIME_CARDS } from "./ai-hints";
import { catalogAiHintReadModelForCardId } from "./catalog-ai-hint-authority";
import {
  buildSealedBotDeck,
  SEALED_DECKBUILD_REVISION,
  type SealedBotDeckbuildInput,
  type SealedBotDeckbuildResult,
} from "./sealed-deckbuild";

const catalog = prepareSealedCatalog(listSealedCardFacts());
const options = { seed: "1234".repeat(16), sessionId: "S3-native" };
const original = generateSealedPools(catalog, DEFAULT_SEALED_RECIPE, options);
const source = (
  side: DeckSide,
  pool = original.pools[1].possession,
): SealedBotDeckbuildInput => ({
  pool,
  side,
  matchCardPool: original.matchCardPool,
  seed: "a".repeat(64),
  sessionId: options.sessionId,
  participant: 1,
  buildId: "bot-" + side,
});
function valid(
  result: SealedBotDeckbuildResult,
  pool: readonly DeckCardEntry[],
) {
  if (!result.ok) throw Error(result.reason);
  const own = new Map(pool.map((card) => [card.cardId, card.quantity]));
  expect(result.deck.cards.reduce((sum, c) => sum + c.quantity, 0)).toBe(45);
  expect(new Set(result.deck.cards.map((c) => c.cardId)).size).toBe(
    result.deck.cards.length,
  );
  for (const entry of result.deck.cards) {
    expect(entry.quantity).toBeLessThanOrEqual(own.get(entry.cardId) ?? 0);
    expect(RUNTIME_CARDS[entry.cardId]!.statuses.ai_supported).toBe(true);
    expect(RUNTIME_CARDS[entry.cardId]!.side).toBe(result.deck.side);
  }
  expect(
    validateEditableDeck(result.deck, {
      cardsById: RUNTIME_CARDS,
      profile: classicFormatProfile("unlimited"),
      matchCardPool: result.deck
        .cardPoolVersion as SealedBotDeckbuildInput["matchCardPool"],
      requireAiSupported: true,
    }).ok,
  ).toBe(true);
  return result;
}

function canonicalCards(cards: readonly DeckCardEntry[]) {
  return cards
    .map(({ cardId, quantity }) => [cardId, quantity] as const)
    .sort((a, b) => a[0] - b[0]);
}

function deckSelection(result: ReturnType<typeof valid>) {
  const { deck, revision } = result;
  return {
    revision,
    side: deck.side,
    identityCardId: deck.identityCardId,
    cardPoolVersion: deck.cardPoolVersion,
    formatProfileId: deck.formatProfileId,
    cards: canonicalCards(deck.cards),
  };
}

describe("S3 private pre-match Bot deckbuilder", () => {
  it.each(["corp", "runner"] as const)(
    "reproduces %s choices from exact own pool, varies alternatives with private build seed and ignores pool ordering",
    (side) => {
      const input = source(side);
      const before = keyedRandomFraction(
        "b".repeat(64),
        "independent-game-random-counter:0",
      );
      const first = valid(buildSealedBotDeck(input), input.pool);
      expect(first.revision).toBe(SEALED_DECKBUILD_REVISION);
      const reordered = valid(
        buildSealedBotDeck({ ...input, pool: [...input.pool].reverse() }),
        input.pool,
      );
      expect(deckSelection(reordered)).toEqual(deckSelection(first));
      const variants = ["c", "d", "e"].map((ch) =>
        valid(
          buildSealedBotDeck({ ...input, seed: ch.repeat(64) }),
          input.pool,
        ),
      );
      expect(
        new Set(
          [first, ...variants].map((result) =>
            JSON.stringify(canonicalCards(result.deck.cards)),
          ),
        ).size,
      ).toBeGreaterThan(1);
      expect(
        keyedRandomFraction(
          "b".repeat(64),
          "independent-game-random-counter:0",
        ),
      ).toBe(before);
    },
  );

  it.each(["corp", "runner"] as const)(
    "keeps %s selection unchanged under different seeds when the own legal pool forces every copy",
    (side) => {
      const baseline = valid(
        buildSealedBotDeck(source(side)),
        original.pools[1].possession,
      );
      const forced = source(side, baseline.deck.cards);
      const one = valid(buildSealedBotDeck(forced), forced.pool);
      const another = valid(
        buildSealedBotDeck({ ...forced, seed: "8".repeat(64) }),
        forced.pool,
      );
      expect(canonicalCards(one.deck.cards)).toEqual(
        canonicalCards(baseline.deck.cards),
      );
      expect(canonicalCards(another.deck.cards)).toEqual(
        canonicalCards(one.deck.cards),
      );
    },
  );

  it("uses the available early income and affordable ETR ICE; does not promise quotas in a tight pool", () => {
    const result = valid(
      buildSealedBotDeck(source("corp")),
      original.pools[1].possession,
    );
    const d = result.diagnostics;
    expect(d.agendaPoints).toBe(18);
    expect(d.ice).toBeGreaterThanOrEqual(15);
    expect(d.affordableIce).toBeGreaterThanOrEqual(8);
    expect(d.cheapEndTheRun).toBeGreaterThan(0);
    expect(d.earlyEconomy).toBeGreaterThan(0);
    const voucher = original.pools[1].possession.find((c) =>
      catalogAiHintReadModelForCardId(c.cardId)?.hint.functionSignals?.includes(
        "economy.conditional_operation",
      ),
    );
    if (voucher)
      expect(result.deck.cards.some((c) => c.cardId === voucher.cardId)).toBe(
        true,
      );
  });

  it("chooses three simultaneously usable primary classes with a legal MU estimate from Original Vital", () => {
    const result = valid(
      buildSealedBotDeck(source("runner")),
      original.pools[1].possession,
    );
    expect(result.diagnostics.primaryRigTypes).toEqual([
      "wall",
      "code_gate",
      "sentry",
    ]);
    expect(result.diagnostics.primaryRigMemory).toBeLessThanOrEqual(
      result.diagnostics.primaryRigCapacity,
    );
    expect(result.diagnostics.maximumStaticBreakerTypes).toBe(3);
    expect(result.diagnostics.reliableBreakerCopies).toBeGreaterThanOrEqual(3);
    expect(result.diagnostics.economy).toBeGreaterThanOrEqual(8);
    expect(
      result.diagnostics.drawSupport + result.diagnostics.searchSupport,
    ).toBeGreaterThan(0);
  });

  it("fails closed with insufficient legal cards, points or malformed own stock", () => {
    const legal = valid(
      buildSealedBotDeck(source("corp")),
      original.pools[1].possession,
    ).deck.cards;
    const less = legal.map((c) => ({ ...c }));
    less[0]!.quantity--;
    const short = less.filter((c) => c.quantity > 0);
    expect(buildSealedBotDeck(source("corp", short))).toMatchObject({
      ok: false,
      code: "sealed_bot_deck_unavailable",
      reason: "insufficient_legal_cards",
    });
    const noAgendas = original.pools[1].possession.filter(
      (c) =>
        RUNTIME_CARDS[c.cardId]!.side === "corp" &&
        RUNTIME_CARDS[c.cardId]!.type !== "agenda",
    );
    expect(
      noAgendas.reduce((n, c) => n + c.quantity, 0),
    ).toBeGreaterThanOrEqual(45);
    expect(buildSealedBotDeck(source("corp", noAgendas))).toMatchObject({
      ok: false,
      reason: "insufficient_agendas",
    });
    for (const stock of [
      [{ cardId: 99999999, quantity: 45 }],
      [{ cardId: legal[0]!.cardId, quantity: -1 }],
      [{ cardId: legal[0]!.cardId, quantity: 1.5 }],
    ])
      expect(buildSealedBotDeck(source("corp", stock))).toMatchObject({
        ok: false,
        reason: "invalid_pool",
      });
  });

  it("treats out-of-product or other-side cards as unavailable rather than taking them into an own deck", () => {
    const baseline = valid(
      buildSealedBotDeck(source("corp")),
      original.pools[1].possession,
    );
    const outside = listSealedCardFacts().find(
      (c) => c.side === "corp" && c.setId === "proteus",
    )!;
    expect(
      buildSealedBotDeck(
        source("corp", [
          ...baseline.deck.cards,
          { cardId: outside.cardId, quantity: 5 },
        ]),
      ),
    ).toEqual(buildSealedBotDeck(source("corp", baseline.deck.cards)));
  });

  it("keeps a true absence of affordable direct coverage visible despite legal fills", () => {
    const pool = original.pools[1].possession.filter(
      (c) =>
        !catalogAiHintReadModelForCardId(c.cardId)?.hint.functionSignals?.some(
          (signal) => signal.startsWith("breaker."),
        ),
    );
    const count = pool
      .filter((c) => RUNTIME_CARDS[c.cardId]!.side === "runner")
      .reduce((n, c) => n + c.quantity, 0);
    expect(count).toBeGreaterThanOrEqual(45);
    const result = valid(buildSealedBotDeck(source("runner", pool)), pool);
    expect(result.diagnostics.primaryRigTypes).toEqual([]);
    expect(result.diagnostics.missingPrimaryRigTypes).toEqual([
      "wall",
      "code_gate",
      "sentry",
    ]);
    expect(result.diagnostics.maximumStaticBreakerTypes).toBe(0);
  });

  it.each([
    ["extended", "originalset-v1", 10, "extended-vital", 0],
    ["9+2", "originalset-v1", 9, null, 2],
    ["10+2", "originalset-v1", 10, null, 2],
    ["11+2", "originalset-v1", 11, null, 2],
    ["Chrysalid+Vital", "chrysalid-matrix", 10, "original-vital", 0],
    ["Proteus+Vital", "proteus", 10, "original-vital", 0],
    ["Classic+Vital", "classic", 19, "original-vital", 0],
  ] as const)(
    "constructs actual own legal lists for %s generated fixture",
    (_label, setId, count, vital, chrysalid) => {
      const boosters: SealedRecipe["boosters"] = [
        { setId, count, revision: "v1" },
        ...(chrysalid
          ? [
              {
                setId: "chrysalid-matrix" as const,
                count: chrysalid,
                revision: "v1" as const,
              },
            ]
          : []),
      ];
      const pools = generateSealedPools(
        catalog,
        {
          ...DEFAULT_SEALED_RECIPE,
          boosters,
          vital: vital ? { id: vital, revision: "v1" } : null,
        },
        options,
      );
      for (const side of ["corp", "runner"] as const) {
        const input = {
          ...source(side, pools.pools[1].possession),
          matchCardPool: pools.matchCardPool,
        };
        const result = valid(buildSealedBotDeck(input), input.pool);
        if (side === "corp")
          expect(result.diagnostics.agendaPoints).toBeGreaterThanOrEqual(18);
        if (side === "runner" && vital)
          expect(result.diagnostics.primaryRigTypes).toHaveLength(3);
      }
    },
  );
});
