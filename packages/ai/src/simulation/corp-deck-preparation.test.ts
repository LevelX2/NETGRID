import { describe, expect, it } from "vitest";
import {
  classicFormatProfile,
  createDeckSnapshot,
  type DeckSnapshot,
} from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  prepareCorpDeck,
  simulateAiGame,
  type AiSimulationConfig,
  type CorpStudyBatch,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import { corpOfferDeck, type CorpReviewedDeckAdvice } from "./corp-offer-deck";

const lists = [
  "standard_corp_trq25_p3r_1",
  "standard_corp_ivory_bastion",
  "standard_corp_trq16_a6_1",
  "standard_corp_universal_fast_advance",
] as const;
const profile = classicFormatProfile("unlimited");

function freeze(
  deck: DeckSnapshot,
  deckId = deck.sourceDeckId,
  cards = deck.cards,
  name = deck.name,
) {
  return createDeckSnapshot(
    {
      ...deck,
      deckId,
      name,
      cards,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    {
      snapshotId: "prepare-" + deckId,
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}
function pilot(id: string) {
  return freeze(standardSnapshot(id));
}
const prepare = (deck: DeckSnapshot) => prepareCorpDeck(deck, "unlimited");

function replace(deck: DeckSnapshot, from: number, to: number, n: number) {
  const cards = deck.cards
    .map((c) => (c.cardId === from ? { ...c, quantity: c.quantity - n } : c))
    .filter((c) => c.quantity > 0);
  cards.push({ cardId: to, quantity: n });
  return freeze(deck, deck.sourceDeckId, cards);
}

describe("Corp deck preparation before setup", () => {
  it("binds reviewed offline hypotheses to this custom list and its real tools", () => {
    const standard = pilot(lists[2]);
    const own = prepare(
      freeze(standard, "my-deck", [...standard.cards].reverse(), "My deck"),
    );
    const advice: CorpReviewedDeckAdvice = {
      source: "reviewed_external_analysis",
      revision: 1,
      binding: { ...own.binding },
      hypotheses: [
        { goal: "installment_score", reconsiderOn: "term_unfunded" },
      ],
    };
    const plain = corpOfferDeck(own);
    const enriched = corpOfferDeck(own, advice);
    expect(plain.external).toBeNull();
    expect(enriched.automatic).toEqual(plain.automatic);
    expect(enriched.reviewed).toBeNull();
    expect(enriched.external?.hypotheses).toEqual(advice.hypotheses);
    expect(() => corpOfferDeck(prepare(standard), advice)).toThrow(
      "advice_binding",
    );
    expect(() =>
      corpOfferDeck(own, {
        ...advice,
        binding: {
          ...own.binding,
          profileRevision: own.binding.profileRevision + 1,
        } as typeof own.binding,
      }),
    ).toThrow("advice_binding");
    const missing = prepare(replace(standard, 109, 105, 14));
    expect(() =>
      corpOfferDeck(missing, { ...advice, binding: missing.binding }),
    ).toThrow("unsupported_hypothesis");
    const injected = {
      ...advice,
      hypotheses: [{ ...advice.hypotheses[0]!, actionId: "execute" }],
    };
    expect(() => corpOfferDeck(own, injected)).toThrow("advice_fields");
    expect(() =>
      corpOfferDeck(own, {
        ...advice,
        hypotheses: [
          { goal: "central_protection", reconsiderOn: "term_unfunded" },
        ],
      }),
    ).toThrow("unsupported_hypothesis");
  });
  it.each(lists)(
    "derives the same automatic tools and plans from private copies of %s",
    (id) => {
      const standard = pilot(id);
      const copy = freeze(
        standard,
        "my-deck",
        [...standard.cards].reverse(),
        "My deck",
      );
      const before = structuredClone(copy);
      const original = prepare(standard);
      const own = prepare(copy);
      expect(copy).toEqual(before);
      expect(original.binding.deckHash).not.toBe(own.binding.deckHash);
      expect(own.automatic).toEqual(original.automatic);
      expect(own.reviewed).toBeNull();
      expect(original.reviewed !== null).toBe(id === lists[2]);
      expect(
        own.automatic.inventory.cards.reduce((n, c) => n + c.quantity, 0),
      ).toBe(own.automatic.cardCount);
      for (const line of own.automatic.strategies) {
        for (const group of [line.anchors, line.support]) {
          expect(group.copies).toBeLessThanOrEqual(own.automatic.cardCount);
          expect(new Set(group.sources).size).toBe(group.sources.length);
        }
      }
    },
  );

  it("distinguishes a rare partner from an absent one even at unchanged strategy scores", () => {
    const deck = pilot(lists[2]);
    const original = prepare(deck);
    expect(original.reviewed?.opening).toBe("protected_score");
    expect(corpOfferDeck(original).reviewed?.preferredCombination).toBe(
      "transfer",
    );
    expect(original.automatic.combinations).toContainEqual(
      expect.objectContaining({ kind: "transfer", source: 559, partner: 406 }),
    );
    expect(original.automatic.combinations).toContainEqual(
      expect.objectContaining({
        kind: "installment",
        source: 109,
        partner: 73,
      }),
    );
    for (const n of [1, 13, 14]) {
      const variant = prepare(replace(deck, 109, 105, n));
      expect(variant.reviewed).toBeNull();
      const a = variant.automatic;
      const way = a.opportunities.find((w) => w.goal === "installment_score")!;
      expect(way.needs).toMatchObject({
        financing: { copies: 14 - n },
        ice: { copies: 14 },
        short: { copies: 9 },
      });
      expect(way.missing).toEqual(n === 14 ? ["financing"] : []);
      expect(way.minCopies).toBe(Math.min(9, 14 - n));
      expect(way.otherScoreRoutes).toContain("banked_score");
      expect(a.playbook).toMatchObject({ financed: n < 14, banking: true });
      expect(a.primary).toEqual(original.automatic.primary);
      expect(
        a.opportunities.find((w) => w.goal === "banked_score")?.missing,
      ).toEqual([]);
    }
    const bank = original.automatic.opportunities.find(
      (w) => w.goal === "banked_score",
    )!;
    expect(bank.sharedTools).toContainEqual({
      goal: "fund_setup",
      sources: [418, 559],
    });
    expect(
      original.automatic.inventory.cards.find((x) => x.cardId === 559)
        ?.abilities,
    ).toMatchObject([
      { costs: [{ kind: "advancement_counter", amount: 1 }] },
      { costs: [{ kind: "action", amount: 1 }] },
    ]);
  });

  it("matches printed ICE subtypes, discount scope, and independent action/counter sources", () => {
    const walls = prepare(pilot(lists[0])).automatic;
    expect(walls.inventory.discounts).toMatchObject([
      {
        kind: "rez_cost",
        amount: 2,
        subtype: "wall",
        targetCopies: 10,
        sameServer: false,
      },
    ]);
    const ivory = prepare(pilot(lists[1])).automatic;
    expect(ivory.inventory.discounts).toContainEqual(
      expect.objectContaining({
        kind: "install_cost",
        targetCopies: 18,
        amount: 1,
      }),
    );
    expect(ivory.inventory.discounts).toContainEqual(
      expect.objectContaining({
        kind: "rez_cost",
        subtype: "wall",
        targetCopies: 15,
        sameServer: true,
      }),
    );
    expect(
      ivory.opportunities.find((w) => w.goal === "accelerated_score")?.needs,
    ).toMatchObject({ acceleration: { copies: 2 } });
    const rapid = prepare(pilot(lists[3])).automatic;
    expect(
      rapid.opportunities.find((w) => w.goal === "accelerated_score")?.needs,
    ).toMatchObject({
      acceleration: { copies: 13, sources: expect.arrayContaining([413]) },
    });
    // Executive Extraction enables Corporate Downsizing after scoring.
    expect(rapid.inventory.cards.find((c) => c.cardId === 413)).toMatchObject({
      discountTargets: [406],
      agendaDiscounts: [
        {
          amount: 1,
          activeWhile: "scored",
          subtype: "gray_ops",
          sameServer: false,
        },
      ],
    });
    expect(
      rapid.inventory.cards.find((c) => c.cardId === 524)?.abilities,
    ).toMatchObject([
      {
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 3 },
        ],
        effects: [{ amount: 2 }],
      },
    ]);
  });

  it("analyzes a custom mix, including absent compatible targets, without a standard guide", () => {
    const deck = freeze(
      pilot(lists[0]),
      "custom-mixed",
      [
        { cardId: 6, quantity: 9 },
        { cardId: 73, quantity: 10 },
        { cardId: 529, quantity: 4 },
        { cardId: 500, quantity: 7 },
        { cardId: 493, quantity: 8 },
        { cardId: 516, quantity: 7 },
      ],
      "Panzer Division",
    );
    const result = prepare(deck);
    expect(result.reviewed).toBeNull();
    const a = result.automatic;
    expect(a.inventory.discounts).toMatchObject([
      { subtype: "wall", targets: [], targetCopies: 0 },
    ]);
    expect(
      a.opportunities.find((w) => w.goal === "fund_setup")?.needs,
    ).toMatchObject({ income: { copies: 15 } });
    expect(
      a.opportunities.find((w) => w.goal === "find_material")?.sharedTools,
    ).toContainEqual({ goal: "fund_setup", sources: [500] });
    expect(
      a.opportunities.find((w) => w.goal === "protected_score")?.sharedTools,
    ).toContainEqual({ goal: "central_protection", sources: [73] });
    expect(a.playbook).toMatchObject({ financed: false, banking: false });
    expect(
      prepare(replace(deck, 73, 15, 2)).automatic.inventory.discounts,
    ).toMatchObject([{ targetCopies: 2, targets: [15] }]);
  });

  it("keeps facts and gaps for a legal editor list without a strategic anchor", () => {
    const source = freeze(pilot(lists[2]), "no-specialization", [
      { cardId: 6, quantity: 9 },
      { cardId: 493, quantity: 36 },
    ]);
    const a = prepare(source).automatic;
    expect(a).toMatchObject({
      hasStrategyAnchor: false,
      primary: [],
      secondary: [],
    });
    expect(
      a.opportunities.find((w) => w.goal === "protected_score"),
    ).toMatchObject({
      missing: ["ice"],
      otherScoreRoutes: [],
      sharedTools: [],
    });
    expect(a.opportunities.find((w) => w.goal === "fund_setup")).toMatchObject({
      missing: [],
      needs: { income: { copies: 36 } },
    });
  });

  it("rejects foreign sides, stale content, wrong format and missing study snapshots", () => {
    const corp = pilot(lists[0]);
    expect(() =>
      prepare(pilot("standard_runner_ice_destruction_runner")),
    ).toThrow("simulation_deck_snapshot_mismatch");
    expect(() => prepareCorpDeck(corp, "revised_constructed")).toThrow(
      "simulation_deck_snapshot_mismatch",
    );
    corp.cards[0]!.quantity++;
    expect(() => prepare(corp)).toThrow("simulation_deck_snapshot_mismatch");
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        corpDeckPreparationCapture: () => {
          throw Error("unexpected capture");
        },
      }),
    ).toThrow("corp_preparation:missing_corp_snapshot");
  });

  it("isolates pre-game preparation from draw order, opponents, decisions and the replay", () => {
    const corp = freeze(pilot(lists[2]), "personal");
    const expected = prepare(corp);
    const records: Parameters<
      NonNullable<AiSimulationConfig["corpDeckPreparationCapture"]>
    >[0][] = [];
    for (const [index, runnerId] of [
      "standard_runner_ice_destruction_runner",
      "standard_runner_bit_denial_lock",
    ].entries()) {
      const config = {
        rulesFormatId: "unlimited",
        deckSnapshots: { corp, runner: pilot(runnerId) },
        matchId: "prepare-corp-control-" + index,
        seed: "technical-deck-preparation-" + index,
        maxActions: 8,
      } as const;
      const reference = simulateAiGame({ ...config, replayPolicy: "always" });
      const measured = simulateAiGame({
        replayPolicy: "always",
        ...config,
        ...(index === 0
          ? {
              corpStudyCapture: (batch: CorpStudyBatch) => {
                expect(batch.source.corpDeckHash).toBe(
                  expected.binding.deckHash,
                );
                expect(batch).not.toHaveProperty("preparation");
              },
            }
          : {}),
        corpDeckPreparationCapture: (record) => records.push(record),
        diagnosticAppliedActionCapture({ input }) {
          expect(input).not.toHaveProperty("preparation");
          expect(input).not.toHaveProperty("corpDeckPreparation");
        },
      });
      expect(measured.errors).toEqual([]);
      expect(measured.replayOk).toBe(true);
      expect(measured.actionSequence).toEqual(reference.actionSequence);
      expect(measured.finalStateHash).toBe(reference.finalStateHash);
      expect(measured).not.toHaveProperty("preparation");
      expect(records).toHaveLength(index + 1);
      expect(records[index]).toEqual({
        matchId: config.matchId,
        finalStateHash: reference.finalStateHash,
        preparation: expected,
      });
    }
  }, 90000);
});
