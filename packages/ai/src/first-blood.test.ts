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
import { analyzeFirstBlood, type FirstBloodRules } from "./first-blood";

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

function sixHits() {
  const deck = standard("R2");
  const change = references.cases.find((entry) => entry.id === "R2-6")!
    .swap![0]!;
  const [from, to, count] = change;
  if (!from || !to || !count) throw Error("R2-6 swap");
  deck.cards.find((entry) => entry.cardId === from)!.quantity -= count;
  deck.cards.push({ cardId: to, quantity: count });
  return deck;
}

describe("First Blood – static facts outside match decisions", () => {
  it("counts R2-6 once per copy and keeps damage and price attached to the event", () => {
    const profile = ready(sixHits());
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
    const changed = analyzeFirstBlood(sixHits(), rules, prepared);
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
    const deck = sixHits();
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
