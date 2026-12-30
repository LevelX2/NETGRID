import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import catalog from "../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  analyzeDecks,
  drawChance,
  canFundBreakerExample,
} from "./standard-deck-scoring";
import {
  exportDeck,
  validateClassicFormats,
  type EditableDeck,
} from "../../packages/decks/src/index";
import { createRuntimeCardsById } from "../../packages/catalog/src/index";

const all = catalog.decks
  .filter((d) => d.status === "active")
  .map((d) => ({
    id: d.standardDeckId,
    side: d.side as "runner" | "corp",
    name: d.name,
    version: d.version,
    cards: d.cards,
    formatProfileId: d.formatProfileId,
  }));
const deck = all.find((d) => d.id === "standard_runner_gestohlenes_feuer")!;
const approximate = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.00001, `${a} vs ${b}`);

test("hypergeometric probability for 3/4/5 copies, two thresholds, draw extremes", () => {
  for (const [copies, one, two] of [
    [3, 0.53876, 0.11945],
    [4, 0.64858, 0.2093],
    [5, 0.73429, 0.30573],
  ] as const) {
    approximate(drawChance(45, copies, 10), one);
    approximate(drawChance(45, copies, 10, 2), two);
  }
  assert.equal(drawChance(45, 5, 0), 0);
  assert.equal(drawChance(45, 5, 45, 5), 1);
  assert.equal(drawChance(45, 0, 10), 0);
  assert.equal(drawChance(45, 5, 10, 6), 0);
  assert.throws(() => drawChance(45, 46, 10));
  assert.throws(() => drawChance(45, 5, 46));
});
test("actual physical copies overlap, unique denominators and unknown costs stay explicit", () => {
  const standardDecks = all;
  const p = analyzeDecks(
    [...standardDecks, { ...deck, id: "private-trial-reference", trial: true }],
    [5, 10, 15],
  ).find((p) => p.deck.id === deck.id)!;
  assert.equal(p.size, 45);
  assert.equal(
    Object.values(p.byType).reduce((s, x) => s + x.copies, 0),
    45,
  );
  assert.ok(
    p.roleOverlap.cards.some(
      (x) =>
        x.cardId === 1217 &&
        x.roles.includes("draw") &&
        x.roles.includes("tag_protection"),
    ),
  );
  const prom = p.cardDetails.find((c) => c.cardId === 1322)!;
  assert.equal(prom.copies, 5);
  assert.equal(prom.cost.credits, 12);
  assert.equal(prom.memory, 3);
  const occurrences = standardDecks.filter((d) =>
    d.cards.some((c) => c.cardId === 1322 && c.quantity > 0),
  ).length;
  assert.equal(prom.standardDeckOccurrences, occurrences);
  assert.ok(prom.repeatedCopiesRisk?.highPrintedCost);
  assert.equal(
    p.rareCards.some((c) => c.cardId === 1322),
    occurrences === 1,
  );
  assert.ok("coverage" in p.side);
  const dummy = p.side.coverage!.wall!.candidates.find(
    (c) => c.cardId === 1220,
  )!;
  assert.equal(dummy.exampleRunCredits, null);
  assert.equal(dummy.conditional, true);
  assert.deepEqual(dummy.oneUseAdditionalCosts, [
    { kind: "trash_source", amount: 1 },
  ]);
  assert.equal(p.side.coverage!.wall!.nominalCopies, 7);
  assert.throws(
    () =>
      analyzeDecks([{ ...deck, cards: [{ cardId: 999999, quantity: 45 }] }]),
    /Ungültiger Karteneintrag/,
  );
  const variable = analyzeDecks([
    all.find((d) => d.id === "standard_corp_manhunt_pressure_bureau")!,
  ])[0]!;
  assert.ok(
    variable.missingData.some(
      (c) => c.cardId === 511 && c.cost.credits === null,
    ),
  );
});
test("shared validator reports distinct classical format legality", () => {
  const d = catalog.decks.find((d) => d.standardDeckId === deck.id)!;
  const actual: EditableDeck = {
    deckId: d.standardDeckId,
    deckVersion: d.version,
    name: d.name,
    side: "runner",
    identityCardId: d.identityCardId,
    cardPoolSnapshotId: d.cardPoolSnapshotId,
    ...(d.cardPoolVersion === undefined
      ? {}
      : { cardPoolVersion: d.cardPoolVersion }),
    formatProfileId: d.formatProfileId,
    formatProfileVersion: d.formatProfileVersion,
    cards: d.cards,
    createdAt: catalog.curatedAt,
    updatedAt: catalog.curatedAt,
  };
  const formats = validateClassicFormats(actual, {
    cardsById: createRuntimeCardsById(),
  });
  assert.deepEqual(
    formats.map((f) => [f.rulesFormatId, f.formatLegal]),
    [
      ["unlimited", true],
      ["revised_constructed", true],
      ["one_fifteenth", false],
    ],
  );
  assert.ok(
    formats[2]!.validation.issues.some((i) => i.code === "too_many_copies"),
  );
});
test("legacy HTML remains equal with optional detailed output, all catalog bindings and probability models", () => {
  const dir = mkdtempSync(join(tmpdir(), "deckbuilding-output-"));
  try {
    const d = catalog.decks.find((d) => d.standardDeckId === deck.id)!;
    const trial = join(dir, "trial.json");
    writeFileSync(
      trial,
      exportDeck({
        deckId: "trial-gf",
        deckVersion: d.version,
        name: "Synthetic trial",
        side: "runner",
        identityCardId: d.identityCardId,
        cardPoolSnapshotId: d.cardPoolSnapshotId,
        formatProfileId: d.formatProfileId,
        formatProfileVersion: d.formatProfileVersion,
        cards: d.cards,
        createdAt: catalog.curatedAt,
        updatedAt: catalog.curatedAt,
      }),
    );
    const first = join(dir, "legacy.html"),
      second = join(dir, "enhanced.html"),
      details = join(dir, "details.json");
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/score-standard-decks.ts", first, trial],
      { stdio: "pipe" },
    );
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "scripts/score-standard-decks.ts",
        second,
        trial,
        "--details-json",
        details,
        "--draw-counts=5,10,15",
      ],
      { stdio: "pipe" },
    );
    assert.deepEqual(readFileSync(first), readFileSync(second));
    const x = JSON.parse(readFileSync(details, "utf8"));
    assert.equal(x.profiles.length, all.length + 1);
    assert.deepEqual(
      new Set(x.profiles.map((p: { deck: { id: string } }) => p.deck.id)),
      new Set([...all.map((d) => d.id), "trial-gf"]),
    );
    const testProfile = x.profiles.find(
      (p: { deck: { id: string } }) => p.deck.id === "trial-gf",
    );
    assert.equal(testProfile.purpose, null);
    assert.equal(testProfile.guide, null);
    assert.ok(
      x.profiles.every(
        (p: {
          formats: { rulesFormatId: string; formatLegal: boolean }[];
          preferredFormat: string;
        }) =>
          p.formats.find((f) => f.rulesFormatId === p.preferredFormat)
            ?.formatLegal,
      ),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("structured reserve cash-out, paid advancement and central run access don't disappear behind role hints", () => {
  const [runner, corp] = analyzeDecks([
    deck,
    all.find((d) => d.id === "standard_corp_modellcup_auftragstakt")!,
  ]);
  assert.ok(
    runner!.roles.economy!.cards.some(
      (c) => c.cardId === 1222 && c.copies === 5,
    ),
  );
  assert.ok(
    runner!.roles.cash_out_reserve!.cards.some(
      (c) => c.cardId === 1222 && c.copies === 5,
    ),
  );
  assert.ok(
    runner!.roles.central_access_candidate!.cards.some(
      (c) => c.cardId === 701 && c.copies === 2,
    ),
  );
  assert.ok(
    runner!.roles.central_access_candidate!.cards.some(
      (c) => c.title === "Through the Sparks" && c.copies === 3,
    ),
  );
  assert.ok(
    !runner!.roles.remote_pressure_candidate!.cards.some(
      (c) => c.cardId === 701 || c.title === "Through the Sparks",
    ),
  );
  assert.ok(
    corp!.roles.scoring_support!.cards.some(
      (c) => c.cardId === 722 && c.copies === 5,
    ),
  );
});
test("Corp agenda requirement changes at 46 cards; no universal static point minimum", () => {
  const d = catalog.decks.find(
    (d) => d.standardDeckId === "standard_corp_trq10_a3_1",
  )!;
  const cardsById = createRuntimeCardsById();
  const actual: EditableDeck = {
    deckId: d.standardDeckId,
    deckVersion: d.version,
    name: d.name,
    side: "corp",
    identityCardId: d.identityCardId,
    cardPoolSnapshotId: d.cardPoolSnapshotId,
    formatProfileId: d.formatProfileId,
    formatProfileVersion: d.formatProfileVersion,
    cards: structuredClone(d.cards),
    createdAt: catalog.curatedAt,
    updatedAt: catalog.curatedAt,
  };
  assert.equal(
    validateClassicFormats(actual, { cardsById })[0]!.formatLegal,
    true,
  );
  const nonAgenda = actual.cards.find(
    (c) => cardsById[c.cardId]?.type === "operation",
  )!;
  nonAgenda.quantity++;
  const result = validateClassicFormats(actual, { cardsById });
  assert.equal(result[0]!.formatLegal, false);
  assert.equal(result[1]!.formatLegal, false);
  assert.ok(
    result[0]!.validation.issues.some(
      (i) =>
        i.code === "minimum_agenda_points" ||
        i.code === "agenda_points_too_low",
    ),
  );
});

test("opening stopper draw groups exclude a required agenda-point payment", () => {
  const actual = analyzeDecks(all);
  const old = actual.filter(
    (p) =>
      p.deck.side === "corp" &&
      p.cardDetails.some((c) => c.title === "Glacier"),
  );
  assert.ok(old.length > 0); // derive from active catalog; nine on bound basis
  for (const p of old) {
    assert.ok(
      !p.roles.early_direct_stop_candidate!.cards.some(
        (c) => c.title === "Glacier",
      ),
      p.deck.name,
    );
    assert.ok(
      p.roles.conditional_early_stop!.cards.some((c) => c.title === "Glacier"),
      p.deck.name,
    );
  }
  for (const [id, copies, probability] of [
    ["standard_corp_trq20_a2_1", 4, 0.35303951367781156],
    ["standard_corp_trq25_p4l_1", 0, 0],
  ] as const) {
    const p = actual.find((p) => p.deck.id === id)!;
    assert.equal(p.roles.early_direct_stop_candidate!.copies, copies);
    approximate(
      p.roles.early_direct_stop_candidate!.drawChances.find(
        (d) => d.draws === 5,
      )!.atLeastOne,
      probability,
    );
  }
});

test("uniqueness depends on the selected format rather than deck legality", () => {
  const bound = analyzeDecks(all);
  const observed = bound.flatMap((p) =>
    p.cardDetails
      .filter(
        (c) =>
          c.repeatedCopiesRisk?.uniqueOnlyInFormats &&
          p.deck.formatProfileId === "unlimited",
      )
      .map((c) => ({
        id: p.deck.id,
        title: c.title,
        excluded: c.repeatedCopiesRisk!.exclusiveUnique,
      })),
  );
  assert.ok(observed.length > 0);
  assert.ok(observed.every((c) => !c.excluded));
  const universal = all.find(
    (p) => p.id === "standard_runner_mobile_werkstatt",
  )!;
  for (const formatProfileId of ["unlimited", "revised_constructed"]) {
    assert.equal(
      analyzeDecks([{ ...universal, formatProfileId }])[0]!.cardDetails.find(
        (c) => c.title === "Front Money",
      )!.repeatedCopiesRisk!.exclusiveUnique,
      true,
    );
  }
  const d = all.find(
    (p) => p.id === "standard_proteus_runner_hidden_sabotage_2026_05_25",
  )!;
  const profiles = analyzeDecks([
    { ...d, formatProfileId: "unlimited" },
    { ...d, formatProfileId: "revised_constructed" },
  ]);
  for (const name of ["Scaldan", "Viral Pipeline"]) {
    assert.equal(
      profiles[0]!.cardDetails.find((c) => c.title === name)!
        .repeatedCopiesRisk!.exclusiveUnique,
      false,
    );
    assert.equal(
      profiles[1]!.cardDetails.find((c) => c.title === name)!
        .repeatedCopiesRisk!.exclusiveUnique,
      true,
    );
  }
});

test("restricted icebreaker illustration cannot be bought with ordinary credits", () => {
  const profiles = analyzeDecks(
    all.filter((d) =>
      [
        "standard_runner_werkstatt_am_nebengleis",
        "standard_runner_schlagzeilenjaeger",
      ].includes(d.id),
    ),
  );
  for (const [id, title, amounts] of [
    ["standard_runner_werkstatt_am_nebengleis", "One Hand Clapping", [4, 4, 4]],
    ["standard_runner_schlagzeilenjaeger", "Redirector", [5, 5, 7]],
  ] as const) {
    const p = profiles.find((p) => p.deck.id === id)!;
    for (const [i, f] of (["wall", "code_gate", "sentry"] as const).entries()) {
      const c = p.side.coverage![f]!.candidates.find((c) => c.title === title)!;
      assert.equal(c.creditSourceRestriction, "stealth");
      assert.equal(c.exampleRequiredStealthCredits, amounts[i]);
      assert.equal(c.exampleOrdinaryCreditsSufficient, false);
      assert.equal(c.exampleStealthCreditsSufficient, true);
      assert.equal(
        canFundBreakerExample(amounts[i]!, "stealth", {
          ordinary: amounts[i]!,
          stealth: 0,
        }),
        false,
      );
      assert.equal(
        canFundBreakerExample(amounts[i]!, "stealth", {
          ordinary: 0,
          stealth: amounts[i]!,
        }),
        true,
      );
      assert.equal(
        canFundBreakerExample(amounts[i]!, "stealth", {
          ordinary: 1,
          stealth: amounts[i]! - 1,
        }),
        false,
      );
    }
  }
});
