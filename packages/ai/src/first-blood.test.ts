import { describe, expect, it } from "vitest";
import {
  computeStandardDeckGuideAnalysisHash,
  exportDeck,
  importDeck,
  type EditableDeck,
} from "@netgrid/decks";
import catalogue from "../../../data/decks/standard-deck-catalog-1.0.0.json";
import guides from "../../../data/decks/standard-deck-guides-2.0.0.json";
import references from "../../../docs/architecture/deck-library/first-blood-referenzlisten.json";
import { buildDeckDoctrineV2Diagnostic } from "./deck-doctrine-diagnostic";
import { buildDeckStrategyProfile } from "./deck-doctrine-strategy";
import {
  analyzeFirstBlood,
  deriveFirstBloodPaths,
  selectionChance,
  type FirstBloodRules,
} from "./first-blood";

const rules: FirstBloodRules = {
  format: "revised_constructed",
  pool: "originalset_proteus",
  agendaPointsToWin: 7,
  traceRules: null,
};

function standard(id: "R2" | "R3" | "K2"): EditableDeck {
  const ref = references.cases.find((entry) => entry.id === id)!;
  const source = catalogue.decks.find(
    (d) => d.standardDeckId === ref.standardDeckId && d.version === ref.version,
  )!;
  if (source.side !== "runner" && source.side !== "corp") throw Error("side");
  return {
    deckId: source.standardDeckId,
    name: source.name,
    side: source.side,
    identityCardId: source.identityCardId,
    deckVersion: source.version,
    formatProfileId: source.formatProfileId,
    cardPoolSnapshotId: source.cardPoolSnapshotId,
    cards: structuredClone(source.cards),
    createdAt: catalogue.curatedAt,
    updatedAt: catalogue.curatedAt,
  };
}

function ready(deck: EditableDeck, context = rules) {
  const result = analyzeFirstBlood(deck, context);
  if (result.status !== "ready") throw Error(JSON.stringify(result.issues));
  return result.profile;
}

function variant(id: "R2-7" | "R2-6" | "R2-1" | "R2-0" | "K2a" | "K2b") {
  const ref = references.cases.find((entry) => entry.id === id)!;
  if (ref.base !== "R2" && ref.base !== "K2") throw Error(id);
  const deck = standard(ref.base);
  for (const [from, to, count] of ref.swap!) {
    if (!from || !to || !count) throw Error(id);
    deck.cards.find((entry) => entry.cardId === from)!.quantity -= count;
    deck.cards.push({ cardId: to, quantity: count });
  }
  deck.cards = deck.cards.filter((c) => c.quantity > 0);
  return deck;
}

function runnerUses(deck: EditableDeck) {
  const result = deriveFirstBloodPaths(ready(deck));
  if (result.side !== "runner") throw Error("runner expected");
  return result.directives;
}

describe("First Blood – phase directives without a playing AI", () => {
  it("separates setup, support targets, activation and the cost of delayed damage", () => {
    const uses = runnerUses(standard("R2"));
    const find = (purpose: string) => uses.find((d) => d.purpose === purpose);
    expect(find("reserve_extra_actions")).toMatchObject({
      cardId: 383,
      use: "install",
      phases: { setup: "prioritize" },
    });
    expect(find("bridge_action_gap")).toMatchObject({
      cardId: 383,
      use: "activate",
      phases: { setup: "hold", preparation: "hold", finish: "prioritize" },
      effect: {
        actions: 1,
        endOfTurnDamage: 1,
        preventable: false,
        limit: "once_per_turn_per_source",
      },
    });
    expect(find("extend_hand_limit")).toMatchObject({
      cardId: 345,
      effect: { increase: 3 },
      conditions: expect.arrayContaining(["not_damage_prevention"]),
    });
    expect(find("fund_sequence")).toMatchObject({
      cardId: 380,
      effect: { gain: 12, lossPerTurn: 1, payOnExitOrLose: 10 },
    });
    expect(find("find_missing_component")).toMatchObject({
      cardId: 311,
      targetIds: [166, 345, 380, 381, 383],
    });
    expect(find("take_needed_components")).toMatchObject({
      cardId: 381,
      targetIds: [166, 311, 380, 383],
    });
    expect(find("concentrate_remaining_hits")).toMatchObject({
      hitIds: [166],
      nonHitIds: [311, 380, 381, 383],
      phases: { finish: "hold" },
    });
    expect(find("replenish_damage_buffer")).toMatchObject({
      eligibleIds: [166, 311, 380, 381, 383],
      phases: { setup: "hold", finish: "prioritize" },
    });
  });
  it("accounts for the observed four-hit finish without requiring its exact order", () => {
    const uses = runnerUses(standard("R2"));
    const hit = uses.find((d) => d.purpose === "credit_publicity");
    const selection = uses.find((d) => d.purpose === "replenish_damage_buffer");
    const extra = uses.find((d) => d.purpose === "bridge_action_gap");
    const loan = uses.find((d) => d.purpose === "fund_sequence");
    const need = hit?.requirements?.find((row) => row.plays === 4);
    if (!need || !selection || !extra || !loan || need.credits === null)
      throw Error("missing inputs");
    expect(need).toEqual({
      plays: 4,
      credits: 20,
      cardsToSurvive: 12,
      cardsIfFinalCreditWinsDespiteFlatline: 10,
      handLimitLossWithoutPrevention: 8,
    });
    // Aggregate observations only. No private state, deck order or match key.
    const taken = [4, 2, 3, 4].reduce((n, count) => n + count, 0);
    expect(1 + taken - 1 - need.cardsToSurvive).toBe(1);
    expect(
      27 +
        loan.effect.gain -
        taken * selection.effect.creditsPerCard -
        need.credits,
    ).toBe(6);
    expect(need.plays + 4 * selection.effect.actions + 1).toBe(
      4 + 5 * extra.effect.actions,
    );
    expect(hit?.requirements?.[0]?.cardsIfFinalCreditWinsDespiteFlatline).toBe(
      1,
    );
    expect(hit?.requirements?.[0]?.cardsToSurvive).toBe(3);
  });
  it("estimates selection only from remaining counts, not a known order", () => {
    for (const hits of [9, 10]) {
      expect(selectionChance(23, hits, 4)).toBeGreaterThan(
        selectionChance(39, hits, 4)!,
      );
    }
    expect(selectionChance(23, 9, 4)).toBeCloseTo(0.887, 4);
    expect(selectionChance(23, 10, 4)).toBeCloseTo(0.9193, 4);
    expect(selectionChance(3, 2, 4)).toBeNull();
  });
  it("follows a different hand-limit card and drops selection that cannot reach a single card", () => {
    const deck = standard("R2");
    deck.deckId = "edited";
    deck.cards.find((c) => c.cardId === 345)!.cardId = 346;
    deck.cards.find((c) => c.cardId === 381)!.cardId = 363;
    const uses = runnerUses(deck);
    expect(
      uses.find((d) => d.purpose === "find_missing_component"),
    ).toMatchObject({
      targetIds: [166, 346, 380, 383],
    });
    expect(uses.find((d) => d.purpose === "extend_hand_limit")).toMatchObject({
      cardId: 346,
      effect: { increase: 2 },
    });
    expect(
      uses.some(
        (d) => d.cardId === 363 || d.cardId === 345 || d.cardId === 381,
      ),
    ).toBe(false);
  });
  it("keeps a shortage visible and does not apply the whole plan to incidental hits", () => {
    expect(
      runnerUses(variant("R2-6")).find((d) => d.purpose === "credit_publicity"),
    ).toMatchObject({ missingFromSinglePass: 1 });
    for (const deck of [variant("R2-1"), variant("R2-0"), standard("R3")])
      expect(runnerUses(deck)).toEqual([]);
  });
  it("requires a matching damage use, preserves external tags and charges a dual trigger once", () => {
    const uses = (deck: EditableDeck) =>
      deriveFirstBloodPaths(ready(deck, { ...rules, format: "unlimited" }))
        .directives;
    const base = uses(standard("K2"));
    expect(base.filter((d) => d.cardId === 557)).toMatchObject([
      {
        use: "on_access",
        createsTagWindow: true,
        source: { trigger: { cost: { amount: 4 } } },
      },
    ]);
    expect(base.find((d) => d.cardId === 496)).toMatchObject({
      purpose: "create_tag_window",
      source: { needsSuccessfulTrace: true },
      payoffIds: [513, 514],
    });
    expect(uses(variant("K2a")).find((d) => d.cardId === 514)).toMatchObject({
      purpose: "convert_existing_tag",
      phases: { setup: "hold", finish: "prioritize" },
    });
    const noPayoff = uses(variant("K2b"));
    expect(noPayoff.every((d) => d.use === "on_access")).toBe(true);
    expect(noPayoff.find((d) => d.cardId === 557)).toMatchObject({
      createsTagWindow: false,
    });
  });
});

describe("First Blood – partial paths from effects, without a guide", () => {
  it.each([
    ["R2-7", 7, 0, "closeout_candidate"],
    ["R2-6", 6, 1, "closeout_candidate"],
    ["R2-1", 1, 6, "contribution_only"],
  ] as const)(
    "separates direct intent, supply and costs in %s",
    (id, printedPoints, missing, intent) => {
      const result = deriveFirstBloodPaths(ready(variant(id)));
      if (result.side !== "runner") throw Error(id);
      expect(result.directPublicity).toMatchObject({
        intent,
        singlePassFromZero: { threshold: 7, printedPoints, missing },
        sources: [
          {
            cardId: 166,
            quantity: printedPoints,
            fromZero: { plays: 7, credits: 35 },
            effects: [
              { selfDamage: [{ type: "core", amount: 2, preventable: false }] },
            ],
          },
        ],
        requires: [
          "pay_each_play",
          "survive_until_credit",
          "reach_credited_threshold",
        ],
      });
      if (id === "R2-6")
        expect(result.directPublicity?.openingFiveWithSource).toBeCloseTo(
          646002 / 1221759,
          10,
        );
    },
  );
  it("does not promote economy and extra actions to direct publicity", () => {
    expect(deriveFirstBloodPaths(ready(variant("R2-0")))).toMatchObject({
      directPublicity: null,
    });
  });
  it("keeps the previous-turn conditions, trace, paid access and payoffs separate", () => {
    const result = deriveFirstBloodPaths(
      ready(standard("K2"), { ...rules, format: "unlimited" }),
    );
    if (result.side !== "corp") throw Error("K2");
    expect(result.tagAndBag).toMatchObject({
      evidence: "conditional_chain",
      requires: "tag_at_damage_play",
      tagSources: {
        operations: [
          {
            cardId: 496,
            window: "previous_runner_turn",
            needsSuccessfulTrace: true,
            trigger: { kind: "run_attempts", minimumRuns: 1, traceLimit: 5 },
          },
          {
            cardId: 518,
            window: "previous_runner_turn",
            needsSuccessfulTrace: false,
            trigger: { kind: "agenda_stolen" },
          },
        ],
        access: [
          {
            cardId: 557,
            trigger: {
              cost: { kind: "corp_may_pay_credits", amount: 4 },
              ignoreIfAccessedFrom: ["archives"],
            },
          },
        ],
      },
      payoffs: [
        { cardId: 513, damage: 2, credits: 0, minimumTags: 1 },
        { cardId: 514, damage: 4, credits: 3, minimumTags: 1 },
      ],
    });
    expect(result.tagAndBag?.openingFiveWithBothOperations).toBeCloseTo(
      266250 / 1221759,
      10,
    );
    expect(result.accessDamage?.sources.find((s) => s.cardId === 557)).toBe(
      result.tagAndBag?.tagSources.access[0],
    );
  });
  it.each(["K2a", "K2b"] as const)(
    "keeps access damage when one half of the operation chain disappears in %s",
    (id) => {
      const result = deriveFirstBloodPaths(
        ready(variant(id), { ...rules, format: "unlimited" }),
      );
      if (result.side !== "corp") throw Error(id);
      const chain = result.tagAndBag!;
      expect(chain.evidence).toBe(
        id === "K2a" ? "no_identified_tag_source" : "no_identified_payoff",
      );
      expect(chain.payoffs.map((c) => c.cardId)).toEqual(
        id === "K2a" ? [513, 514] : [],
      );
      expect(chain.tagSources.operations.length).toBe(id === "K2a" ? 0 : 2);
      expect(chain.tagSources.access.length).toBe(id === "K2a" ? 0 : 1);
      expect(chain.openingFiveWithBothOperations).toBe(0);
      expect(result.accessDamage?.sources.map((s) => s.cardId)).toEqual(
        id === "K2a" ? [62, 552] : [62, 552, 557],
      );
    },
  );
});

describe("First Blood – static facts outside match decisions", () => {
  it("counts R2-6 once per copy and keeps damage and price attached to the event", () => {
    const profile = ready(variant("R2-6"));
    expect(profile.totalCards).toBe(45);
    expect(profile.directPublicity).toEqual({ printedPoints: 6, threshold: 7 });
    expect(profile.cards.find((c) => c.cardId === 166)).toMatchObject({
      quantity: 6,
      playCost: { kind: "fixed", credits: 5 },
      directPublicity: [
        {
          points: 1,
          selfDamage: [{ type: "core", amount: 2, preventable: false }],
        },
      ],
    });
  });

  it("does not count the six R3 connection sacrifices as unconditional points", () => {
    const profile = ready(standard("R3"));
    expect(profile.directPublicity?.printedPoints).toBe(1);
    expect(profile.cards.find((c) => c.cardId === 175)).toMatchObject({
      quantity: 6,
      connectionPublicity: { points: 1, consumed: 2 },
      directPublicity: [],
    });
  });

  it("separates K2 tag sources from tagged damage and payment on access", () => {
    const result = ready(standard("K2"), { ...rules, format: "unlimited" });
    const fact = (id: number) => result.cards.find((c) => c.cardId === id);
    expect(result.agendaPoints).toBe(21);
    expect(fact(518)).toMatchObject({
      tagOperation: { credits: 2, tags: 1, trigger: { kind: "agenda_stolen" } },
      taggedMeatDamage: null,
    });
    expect(fact(496)).toMatchObject({
      tagOperation: {
        trigger: { kind: "run_attempts", minimumRuns: 1, traceLimit: 5 },
      },
    });
    expect(fact(514)).toMatchObject({
      tagOperation: null,
      taggedMeatDamage: { minimumTags: 1, credits: 3, damage: 4 },
    });
    expect(fact(513)).toMatchObject({
      taggedMeatDamage: { minimumTags: 1, credits: 0, damage: 2 },
    });
    expect(fact(557)).toMatchObject({
      access: [
        {
          ignoreIfAccessedFrom: ["archives"],
          cost: { kind: "corp_may_pay_credits", amount: 4 },
          effects: [{ kind: "damage" }, { kind: "add_tags" }],
        },
      ],
    });
  });

  it.each(["R2", "K2"] as const)(
    "reuses %s across a split, renamed copy and import without changing the existing profile",
    (id) => {
      const deck = standard(id);
      const context: FirstBloodRules = {
        ...rules,
        format: id === "K2" ? "unlimited" : "revised_constructed",
      };
      const snapshot = {
        deckSnapshotId: `standard_${deck.deckId}_${deck.deckVersion}`,
        side: deck.side,
        cards: deck.cards,
      };
      const before = buildDeckStrategyProfile(snapshot);
      const baseline = structuredClone(before);
      const original = structuredClone(deck);
      const catalogueProfile = ready(deck, context);
      const paths = deriveFirstBloodPaths(catalogueProfile);
      const copy = structuredClone(deck);
      copy.deckId = "other-id";
      copy.name = "renamed";
      copy.cards.reverse();
      const first = copy.cards.find((entry) => entry.quantity > 1)!;
      first.quantity--;
      copy.cards.push({ cardId: first.cardId, quantity: 1 });
      const imported = importDeck(exportDeck(copy));
      if (!imported.ok) throw Error(imported.errors.join(","));
      const candidate = JSON.parse(JSON.stringify(catalogueProfile));
      for (const list of [copy, imported.deck]) {
        const reading = analyzeFirstBlood(list, context, candidate);
        if (reading.status !== "ready") throw Error("expected valid copy");
        expect(reading.reused).toBe(true);
        expect(reading.profile).toBe(candidate);
        expect(ready(list, context)).toEqual(catalogueProfile);
        expect(deriveFirstBloodPaths(ready(list, context))).toEqual(paths);
      }
      const roles = buildDeckDoctrineV2Diagnostic(snapshot, before).cardRoles;
      for (const entry of roles) {
        expect(
          catalogueProfile.cards.find((c) => c.cardId === entry.cardId)
            ?.evidence,
        ).toEqual({
          roles: entry.roles,
          functionSignals: entry.functionSignals,
        });
      }
      expect(deck).toEqual(original);
      const after = buildDeckStrategyProfile(snapshot);
      expect(after).toEqual(baseline);
      const guide = guides.guides.find(
        (g) => g.standardDeckId === deck.deckId,
      )!;
      expect(computeStandardDeckGuideAnalysisHash(after)).toEqual(
        guide.sourceAnalysisHash,
      );
    },
  );

  it("rejects stale precomputation on changed quantity, rule context or revision", () => {
    const deck = standard("R2");
    const prepared = ready(deck);
    const changed = analyzeFirstBlood(variant("R2-6"), rules, prepared);
    expect(changed).toMatchObject({
      status: "ready",
      reused: false,
      profile: { directPublicity: { printedPoints: 6 } },
    });
    const contexts: FirstBloodRules[] = [
      { ...rules, agendaPointsToWin: 6 },
      { ...rules, format: "unlimited" },
      { ...rules, traceRules: "classic_blind_corp_ties" },
      { ...rules, pool: "originalset_classic_proteus" },
    ];
    for (const context of contexts)
      expect(analyzeFirstBlood(deck, context, prepared)).toMatchObject({
        status: "ready",
        reused: false,
      });
    const stale = JSON.parse(JSON.stringify(prepared));
    stale.revision = "fb02-expired";
    expect(analyzeFirstBlood(deck, rules, stale)).toMatchObject({
      reused: false,
    });
  });

  it("keeps a short draft separate and refuses an unknown card or invalid format", () => {
    const deck = variant("R2-6");
    const prepared = ready(deck);
    expect(
      analyzeFirstBlood(deck, { ...rules, pool: "originalset" }, prepared),
    ).toMatchObject({
      status: "unavailable",
      issues: expect.arrayContaining([
        expect.objectContaining({ code: "card_outside_pool" }),
      ]),
    });
    deck.cards.find((c) => c.cardId === 320)!.quantity--;
    expect(analyzeFirstBlood(deck, rules, prepared)).toMatchObject({
      status: "draft",
      reused: false,
      profile: { totalCards: 44 },
    });
    deck.cards.push({ cardId: 999999, quantity: 1 });
    const unknown = analyzeFirstBlood(deck, rules, prepared);
    expect(unknown.status).toBe("unavailable");
    expect(unknown).not.toHaveProperty("profile");
    expect(unknown.issues).toContainEqual(
      expect.objectContaining({ code: "unknown_card" }),
    );
    expect(
      analyzeFirstBlood(
        standard("R2"),
        { ...rules, format: "one_fifteenth" },
        prepared,
      ).status,
    ).toBe("unavailable");
  });
});
