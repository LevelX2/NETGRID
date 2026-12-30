import assert from "node:assert/strict";
import { test } from "node:test";
import catalog from "../../data/decks/standard-deck-catalog-1.0.0.json";
import guides from "../../data/decks/standard-deck-guides-2.0.0.json";
import classification from "../../docs/architecture/deck-library/deck-purpose-classification.json";
import { validatePurposeClassification } from "./deck-purpose-classification";

test("binds every active deck to its exact catalog and guide revision", () => {
  const result = validatePurposeClassification(catalog, guides, classification);
  assert.deepEqual(result.issues, []);
  const active = catalog.decks.filter((d) => d.status === "active");
  assert.equal(result.activeCount, active.length);
  assert.deepEqual(
    new Set(classification.decks.map((d) => d.deckId)),
    new Set(active.map((d) => d.standardDeckId)),
  );
  assert.equal(classification.decks.length, active.length);
  for (const side of ["corp", "runner"])
    assert.equal(
      classification.decks.filter((d) => d.side === side).length,
      active.filter((d) => d.side === side).length,
    );
  for (const d of active) {
    const actual = classification.decks.find(
      (c) => c.deckId === d.standardDeckId,
    )!;
    assert.deepEqual(actual.evidence.source, d.source);
  }
});
test("rejects a missing or duplicated active mapping and a changed version", () => {
  const absent = structuredClone(classification);
  const first = absent.decks.shift()!;
  assert.ok(
    validatePurposeClassification(catalog, guides, absent).issues.includes(
      "missing_classification:" + first.deckId,
    ),
  );
  absent.decks.push(absent.decks[0]!);
  assert.ok(
    validatePurposeClassification(catalog, guides, absent).issues.some((i) =>
      i.startsWith("duplicate_classification:"),
    ),
  );
  const changed = structuredClone(catalog);
  changed.decks.find((d) => d.standardDeckId === first.deckId)!.version =
    "different";
  assert.ok(
    validatePurposeClassification(
      changed,
      guides,
      classification,
    ).issues.includes("version_mismatch:" + first.deckId),
  );
});
test("rejects changed card quantities under an unchanged version", () => {
  const changed = structuredClone(catalog);
  changed.decks[0]!.cards[0]!.quantity++;
  assert.ok(
    validatePurposeClassification(changed, guides, classification).issues.some(
      (i) => i.startsWith("card_or_source_mismatch:"),
    ),
  );
});

const mutations = [
  [
    "analysis hash",
    (g: typeof guides, _c: typeof classification) => {
      g.guides[0]!.sourceAnalysisHash = "false-analysis";
    },
  ],
  [
    "coordinated deck hash",
    (g: typeof guides, c: typeof classification) => {
      g.guides[0]!.sourceDeckHash = "false-deck";
      c.decks.find(
        (d) => d.deckId === g.guides[0]!.standardDeckId,
      )!.evidence.guideSourceDeckHash = "false-deck";
    },
  ],
  [
    "empty key cards",
    (g: typeof guides, c: typeof classification) => {
      const a = g.guides[0]!;
      for (const lang of Object.values(a.contentByLocale)) lang.keyCards = [];
      c.decks.find(
        (d) => d.deckId === a.standardDeckId,
      )!.evidence.guideKeyCards = [];
    },
  ],
  [
    "contradictory confidence",
    (_g: typeof guides, c: typeof classification) => {
      c.decks[0]!.confidence = "high";
      c.decks[0]!.purposeEvidenceStatus = "open";
    },
  ],
  [
    "wrong strategy label",
    (_g: typeof guides, c: typeof classification) => {
      c.decks[0]!.strategyLabels[0] = "unrelated label";
    },
  ],
] as const;
for (const [title, mutate] of mutations)
  test("rejects falsified " + title, () => {
    const g = structuredClone(guides),
      c = structuredClone(classification);
    mutate(g, c);
    const result = validatePurposeClassification(catalog, g, c);
    const prefix =
      title === "empty key cards"
        ? "guide_mismatch:"
        : title === "contradictory confidence"
          ? "purpose_invalid:"
          : "guide_mismatch:";
    const id =
      title === "contradictory confidence" || title === "wrong strategy label"
        ? c.decks[0]!.deckId
        : g.guides[0]!.standardDeckId;
    assert.ok(result.issues.includes(prefix + id), result.issues.join(", "));
  });

test("catalog expansion rejects a missing new active deck without hard-coded counts", () => {
  const growing = structuredClone(catalog);
  const added = structuredClone(
    growing.decks.find((d) => d.status === "active")!,
  );
  added.standardDeckId = "synthetic-catalog-growth";
  growing.decks.push(added);
  assert.ok(
    validatePurposeClassification(
      growing,
      guides,
      classification,
    ).issues.includes("missing_classification:synthetic-catalog-growth"),
  );
  const c = structuredClone(classification);
  c.decks[0]!.side = c.decks[0]!.side === "runner" ? "corp" : "runner";
  assert.ok(
    validatePurposeClassification(catalog, guides, c).issues.includes(
      "metadata_mismatch:" + c.decks[0]!.deckId,
    ),
  );
  const other = structuredClone(classification);
  other.decks[0]!.evidence.source = other.decks[1]!.evidence.source;
  assert.ok(
    validatePurposeClassification(catalog, guides, other).issues.includes(
      "card_or_source_mismatch:" + other.decks[0]!.deckId,
    ),
  );
});

test("N2 rejects a missing purposeStatus individually including open purpose", () => {
  for (const purposeStatus of ["open", "direct", "inferred"]) {
    const c = structuredClone(classification);
    const row = c.decks.find((d) => d.purposeStatus === purposeStatus)!;
    delete (row as Partial<typeof row>).purposeStatus;
    assert.ok(
      validatePurposeClassification(catalog, guides, c).issues.includes(
        "purpose_status_missing:" + row.deckId,
      ),
    );
  }
});
test("N2 rejects missing purposeStatus for all active decks", () => {
  const c = structuredClone(classification);
  for (const row of c.decks) delete (row as Partial<typeof row>).purposeStatus;
  const issues = validatePurposeClassification(catalog, guides, c).issues;
  assert.deepEqual(
    new Set(
      issues
        .filter((i) => i.startsWith("purpose_status_missing:"))
        .map((i) => i.slice("purpose_status_missing:".length)),
    ),
    new Set(c.decks.map((x) => x.deckId)),
  );
});
test("N2 rejects same-sum falsified status totals on the Corp side", () => {
  const c = structuredClone(classification);
  c.statusDistribution.corp.direct++;
  c.statusDistribution.corp.inferred--;
  assert.ok(
    validatePurposeClassification(catalog, guides, c).issues.includes(
      "purpose_status_distribution_mismatch:corp",
    ),
  );
});
test("N2 rejects inferred high confidence inconsistent with specified status", () => {
  const c = structuredClone(classification),
    row = c.decks.find((d) => d.purposeStatus === "inferred")!;
  row.confidence = "high";
  assert.ok(
    validatePurposeClassification(catalog, guides, c).issues.includes(
      "purpose_confidence_mismatch:" + row.deckId,
    ),
  );
});
const cardTestRowId = "standard_proteus_corp_hidden_node_control_2026_05_25";
function opportunityMutation(change: (o: Record<string, unknown>) => void) {
  const c = structuredClone(classification),
    row = c.decks.find((d) => d.deckId === cardTestRowId)!;
  // Mutate one in-memory opportunity; N1 ignored card identities entirely.
  const o = row.cardTestOpportunities[0]! as Record<string, unknown>;
  Object.assign(o, {
    kind: "cards",
    cards: [
      { cardId: 70, title: "Bug Zapper", displayName: "Bug Zapper" },
      { cardId: 62, title: "Fetal AI", displayName: "Fetal AI" },
    ],
  });
  change(o);
  return validatePurposeClassification(catalog, guides, c).issues;
}
test("N2 rejects invented card name and nonexistent ID", () => {
  const issues = opportunityMutation((o) => {
    o.card = "Invented card";
    o.cards = [
      { cardId: 999999, title: "Invented card", displayName: "Invented card" },
    ];
  });
  assert.ok(
    issues.includes("card_test_card_mismatch:" + cardTestRowId + ":999999"),
  );
});
test("N2 rejects a known correct card identity belonging to another deck", () => {
  const issues = opportunityMutation((o) => {
    o.card = "Artificial Security Directors";
    o.cards = [
      {
        cardId: 401,
        title: "Artificial Security Directors",
        displayName: "Artificial Security Directors",
      },
    ];
  });
  assert.ok(
    issues.includes("card_test_card_mismatch:" + cardTestRowId + ":401"),
  );
});
test("N2 rejects incorrect displayed name with a correct in-deck ID", () => {
  const issues = opportunityMutation((o) => {
    o.card = "Bogus name";
    o.cards = [{ cardId: 70, title: "Bug Zapper", displayName: "Bogus name" }];
  });
  assert.ok(
    issues.includes("card_test_card_mismatch:" + cardTestRowId + ":70"),
  );
});
test("N2 validates every card in an opportunity, not just the first", () => {
  const issues = opportunityMutation((o) => {
    o.card = "Bug Zapper / Artificial Security Directors";
    o.cards = [
      { cardId: 70, title: "Bug Zapper", displayName: "Bug Zapper" },
      {
        cardId: 401,
        title: "Artificial Security Directors",
        displayName: "Artificial Security Directors",
      },
    ];
  });
  assert.ok(
    issues.includes("card_test_card_mismatch:" + cardTestRowId + ":401"),
  );
});
test("N2 rejects a falsified aggregate display even when every individual ID and title stays valid", () => {
  const issues = opportunityMutation((o) => {
    o.card = "Bug Zapper / Incorrect card";
  });
  assert.ok(issues.includes("card_test_display_mismatch:" + cardTestRowId));
});
test("N2 accepts a named pure mechanism test with explicit observation and no card assertion", () => {
  const issues = opportunityMutation((o) => {
    delete o.cards;
    delete o.card;
    o.kind = "mechanic";
    o.mechanic = "Hidden node access";
    o.opportunity = "Runner accesses the installed node with valid access.";
    o.observableResult = "Observe legal access and actual resolved outcome.";
  });
  assert.deepEqual(issues, []);
});
test("N2 accepts explicitly reviewed aliases on real deck cards, never aliases from other IDs", () => {
  const expected = [
    ["Gypsy Schedule Analyzer", 42, "Gypsy™ Schedule Analyzer"],
    ["Kavitation", 714, "Cavitation"],
    ["TENEBRUM Roundhouse", 1051, "TENEBRUM™ Roundhouse"],
    ["Runabout", 1053, "TENEBRUM™ Runabout"],
    ["Sidecar", 1054, "TENEBRUM™ Sidecar"],
    ["Headmaster", 1061, "Headmaster, Wilson Memorial Academy"],
  ] as const;
  const refs = classification.decks.flatMap((d) =>
    d.cardTestOpportunities.flatMap((o) => o.cards),
  );
  for (const [displayName, cardId, title] of expected)
    assert.ok(
      refs.some(
        (c) =>
          c.cardId === cardId &&
          c.displayName === displayName &&
          c.title === title,
      ),
    );
  const result = validatePurposeClassification(catalog, guides, classification);
  const actualStatus = Object.fromEntries(
    ["corp", "runner"].map((side) => [
      side,
      Object.fromEntries(
        ["direct", "inferred", "open"].map((status) => [
          status,
          classification.decks.filter(
            (d) => d.side === side && d.purposeStatus === status,
          ).length,
        ]),
      ),
    ]),
  );
  assert.deepEqual(result.statusDistribution, actualStatus);
  assert.deepEqual(result.issues, []);
  const c = structuredClone(classification);
  const d = c.decks.find((d) =>
    d.cardTestOpportunities.some((o) =>
      o.cards.some((ref) => ref.cardId === 1053),
    ),
  )!;
  const o = d.cardTestOpportunities.find((o) =>
    o.cards.some((ref) => ref.cardId === 1053),
  )!;
  const ref = o.cards.find((r) => r.cardId === 1053)!;
  ref.displayName = "Sidecar";
  o.card = o.cards.map((r) => r.displayName).join(" / ");
  assert.ok(
    validatePurposeClassification(catalog, guides, c).issues.includes(
      "card_test_card_mismatch:" + d.deckId + ":1053",
    ),
  );
});
