import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  buildReviewEvidence,
  resolveReviewEvidence,
  type ReviewEvidence,
} from "../src/review-evidence.ts";
import { StudioError } from "../src/validation.ts";

const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

function author(id: string, fields: Record<string, unknown> = {}) {
  const input: Record<string, unknown> = {
    setBrief: {
      title: "Maintenance Window",
      body: "Gemeinsame Linie ohne Themenquote.",
    },
    task: {
      id,
      objective: `Prüfe ${id}.`,
      attempt: 1,
      inputHash: "",
      reviewOf: [],
    },
    role: "designer-systems",
    sourceContexts: [
      {
        sourcePath: "docs/cards.md",
        body: "Kosten 2, Wirkung für diesen Run.",
      },
    ],
    ...fields,
  };
  const inputHash = hash(input);
  (input.task as Record<string, unknown>).inputHash = inputHash;
  return { taskId: id, inputHash, input };
}

function freeze(value: unknown) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}

function sharedTextFixture() {
  const prefix =
    "Studiovertrag: alle ursprünglichen Quellen vollständig.\n".repeat(300);
  const suffix = "Unabhängige Prüfung mit konkreter Rückgabe.\n".repeat(300);
  const original = author("set-review", {
    instructions: prefix + "Prüfe das vollständige Set." + suffix,
    titles: {
      candidates: [
        {
          id: "c01",
          body: "Gebundener ursprünglicher Kartenkörper.".repeat(200),
        },
      ],
      registry: ["eindeutiger Titel"],
    },
  });
  const current = {
    instructions:
      prefix + "Prüfe die konkrete Prüfleistung unabhängig." + suffix,
    setOverview: (original.input.titles as { candidates: unknown[] })
      .candidates,
  };
  const evidence = buildReviewEvidence(
    current,
    [original],
    ["instructions", "titles"],
  );
  return { original, current, evidence };
}

test("Große identische Vertragsränder und Titelkandidaten werden vollständig referenziert statt dupliziert", () => {
  const { original, current, evidence } = sharedTextFixture();
  const source = evidence.targets[0]!.sources.instructions!;
  assert.equal(source.kind, "text");
  assert.deepStrictEqual(
    resolveReviewEvidence(current, evidence, original.taskId),
    original.input,
  );
  assert.ok(
    JSON.stringify(evidence).length < JSON.stringify(original.input).length / 3,
  );
  const before = JSON.stringify({ current, original });
  freeze(current);
  freeze(original);
  assert.deepStrictEqual(
    resolveReviewEvidence(current, evidence, original.taskId),
    original.input,
  );
  assert.equal(JSON.stringify({ current, original }), before);
  const titles = evidence.targets[0]!.sources.titles!;
  assert.equal(titles.kind, "record");
  if (titles.kind !== "record") throw new Error("Expected title record");
  assert.deepStrictEqual(titles.fields.candidates, {
    kind: "current_path",
    path: ["setOverview"],
  });
});

for (const corruption of [
  "prefix",
  "suffix",
  "missing_path",
  "prototype_path",
  "source_changed",
  "middle_changed",
  "middle_type",
] as const) {
  test(`Gebundene Textreferenz scheitert bei ${corruption} sichtbar ohne Ersatzquelle`, () => {
    const { original, current, evidence } = sharedTextFixture();
    const reference = evidence.targets[0]!.sources.instructions!;
    assert.equal(reference.kind, "text");
    if (reference.kind !== "text") throw new Error("Expected text reference");
    if (corruption === "prefix") reference.prefix = -1;
    if (corruption === "suffix")
      reference.suffix = current.instructions.length + 1;
    if (corruption === "missing_path") reference.path = ["missing"];
    if (corruption === "prototype_path")
      reference.path = ["__proto__", "instructions"];
    if (corruption === "source_changed")
      current.instructions = "X" + current.instructions.slice(1);
    if (corruption === "middle_changed" || corruption === "middle_type") {
      assert.equal(reference.middle.kind, "object");
      if (reference.middle.kind !== "object")
        throw new Error("Expected literal middle");
      if (corruption === "middle_changed")
        evidence.objects[reference.middle.hash] =
          "Veränderte ursprüngliche Rolle.";
      else {
        reference.middle.hash = hash({ not: "text" });
        evidence.objects[reference.middle.hash] = { not: "text" };
      }
    }
    assert.throws(
      () => resolveReviewEvidence(current, evidence, original.taskId),
      (error) =>
        error instanceof StudioError &&
        error.code.startsWith("REVIEW_EVIDENCE_"),
    );
  });
}

for (const text of [
  "x".repeat(2000),
  "x".repeat(2000) + "🧠alte Rolle",
  "🧬alte Rolle" + "z".repeat(2000),
]) {
  test(`Textreferenzen erhalten leere Mittelstücke, Nullsuffix und Unicode (${text.length})`, () => {
    const original = author("unicode", { instructions: text });
    const current = {
      instructions: text.startsWith("🧬")
        ? "🧠neue Rolle" + "z".repeat(2000)
        : "x".repeat(2000) + "🧬neue Rolle",
    };
    const evidence = buildReviewEvidence(current, [original], ["instructions"]);
    assert.deepStrictEqual(
      resolveReviewEvidence(current, evidence, original.taskId),
      original.input,
    );
  });
}

test("Auch vor der granularen Häufigkeitsprüfung bleiben ungültige Targets strukturierte Diagnosen", () => {
  for (const target of [
    null,
    {},
    { taskId: "x", inputHash: "a".repeat(64), input: null },
  ]) {
    assert.throws(
      () =>
        buildReviewEvidence({}, [target] as never, ["titles", "instructions"]),
      (error) =>
        error instanceof StudioError &&
        error.code.startsWith("REVIEW_EVIDENCE_"),
    );
  }
});

test("Zwei Autoren werden exakt rekonstruiert; gemeinsame Originalquellen liegen nur einmal vor", () => {
  const first = author("author-a");
  const second = author("author-b", { role: "designer-experience" });
  const current = { setBrief: first.input.setBrief, role: "review-acceptance" };
  const evidence = buildReviewEvidence(current, [first, second]);
  assert.deepEqual(
    resolveReviewEvidence(current, evidence, first.taskId),
    first.input,
  );
  assert.deepEqual(
    resolveReviewEvidence(current, evidence, second.taskId),
    second.input,
  );
  const sourceHash = hash(first.input.sourceContexts);
  assert.deepEqual(evidence.objects[sourceHash], first.input.sourceContexts);
  assert.equal(
    Object.keys(evidence.objects).filter((key) => key === sourceHash).length,
    1,
  );
  assert.deepEqual(
    evidence.targets.map((entry) => entry.sources.setBrief),
    [
      { kind: "current_input", field: "setBrief" },
      { kind: "current_input", field: "setBrief" },
    ],
  );
  for (const entry of evidence.targets)
    assert.deepEqual(entry.sources.sourceContexts, {
      kind: "object",
      hash: sourceHash,
    });
});

test("Studioqualität erhält vollständige ursprüngliche Codequellen und Ereignisse", () => {
  const code = "const prüfung = 'vollständig';\n".repeat(1000);
  const environment = {
    revision: "controller-original",
    sources: [{ path: "src/controller.ts", hash: "source-content-hash", code }],
    events: [
      {
        id: 1,
        type: "task.started",
        taskId: "older-task",
        message: "Alter ursprünglicher Verlauf.",
      },
    ],
    tasks: [{ id: "older-task", status: "running", attempt: 1 }],
  };
  const original = author("quality-a", { role: "studio-quality", environment });
  const current = {
    role: "review-acceptance",
    environment: { revision: "controller-newer", events: [] },
  };
  const evidence = buildReviewEvidence(current, [original]);
  const reconstructed = resolveReviewEvidence(
    current,
    evidence,
    original.taskId,
  );
  assert.deepEqual(reconstructed.environment, environment);
  assert.equal(
    (reconstructed.environment as typeof environment).sources[0]!.code.length,
    code.length,
  );
  assert.notDeepEqual(reconstructed.environment, current.environment);
});

test("Geänderter Objektinhalt wird anhand seines gebundenen Hashs zurückgewiesen", () => {
  const original = author("author-a");
  const evidence = buildReviewEvidence({}, [original]);
  const reference = evidence.targets[0]!.sources.sourceContexts!;
  assert.equal(reference.kind, "object");
  if (reference.kind !== "object") throw new Error("Objektreferenz erwartet.");
  evidence.objects[reference.hash] = [{ body: "Nachträglich verändert." }];
  assert.throws(() => resolveReviewEvidence({}, evidence, original.taskId), {
    code: "REVIEW_EVIDENCE_OBJECT_HASH_MISMATCH",
  });
});

test("Auch ein fehlerhaftes unreferenziertes Objekt sperrt das vollständige Paket", () => {
  const original = author("author-a");
  const evidence = buildReviewEvidence({}, [original]);
  evidence.objects["0".repeat(64)] = "Ungebunden ergänzt.";
  assert.throws(() => resolveReviewEvidence({}, evidence, original.taskId), {
    code: "REVIEW_EVIDENCE_OBJECT_HASH_MISMATCH",
  });
});

test("Fehlende Originalquellen werden nicht durch ähnliche aktuelle Inhalte ersetzt", () => {
  const original = author("author-a");
  const evidence = buildReviewEvidence({}, [original]);
  const reference = evidence.targets[0]!.sources.sourceContexts!;
  assert.equal(reference.kind, "object");
  if (reference.kind !== "object") throw new Error("Objektreferenz erwartet.");
  delete evidence.objects[reference.hash];
  assert.throws(
    () =>
      resolveReviewEvidence(
        { sourceContexts: original.input.sourceContexts },
        evidence,
        original.taskId,
      ),
    { code: "REVIEW_EVIDENCE_SOURCE_MISSING" },
  );
  assert.throws(
    () =>
      buildReviewEvidence(original.input, [
        { ...original, input: undefined as unknown as Record<string, unknown> },
      ]),
    StudioError,
  );
});

test("Ein geänderter aktueller Quellenverweis entwertet die rekonstruierte Eingabe", () => {
  const original = author("author-a");
  const current = {
    sourceContexts: structuredClone(original.input.sourceContexts),
  };
  const evidence = buildReviewEvidence(current, [original]);
  current.sourceContexts = [
    { sourcePath: "docs/cards.md", body: "Anderer Inhalt." },
  ];
  assert.throws(
    () => resolveReviewEvidence(current, evidence, original.taskId),
    {
      code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
    },
  );
});

test("Veraltete Taskbindung und nachträglich veränderte Originaleingaben werden blockiert", () => {
  const original = author("author-a");
  assert.throws(
    () => buildReviewEvidence({}, [{ ...original, inputHash: "0".repeat(64) }]),
    {
      code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
    },
  );
  original.input.framework = "Nachträglich ergänzt.";
  assert.throws(() => buildReviewEvidence({}, [original]), {
    code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
  });
});

test("Fremde Task-ID und doppelte Ziele werden bei Bau und Auflösung blockiert", () => {
  const original = author("author-a");
  assert.throws(
    () => buildReviewEvidence({}, [{ ...original, taskId: "other-task" }]),
    {
      code: "REVIEW_EVIDENCE_TASK_MISMATCH",
    },
  );
  assert.throws(() => buildReviewEvidence({}, [original, original]), {
    code: "REVIEW_EVIDENCE_DUPLICATE_TARGET",
  });
  const evidence = buildReviewEvidence({}, [original]);
  evidence.targets.push(structuredClone(evidence.targets[0]!));
  assert.throws(() => resolveReviewEvidence({}, evidence, original.taskId), {
    code: "REVIEW_EVIDENCE_DUPLICATE_TARGET",
  });
});

test("Fehlende Quellenfelder und unbekannte Referenzen erzeugen strukturierte Diagnosen", () => {
  const original = author("author-a");
  const current = { sourceContexts: original.input.sourceContexts };
  const evidence = buildReviewEvidence(current, [original]);
  assert.throws(() => resolveReviewEvidence({}, evidence, original.taskId), {
    code: "REVIEW_EVIDENCE_SOURCE_MISSING",
  });
  const modified = structuredClone(evidence);
  (modified.targets[0]!.sources as Record<string, unknown>).role = {
    kind: "unknown",
  };
  assert.throws(
    () => resolveReviewEvidence(current, modified, original.taskId),
    {
      code: "REVIEW_EVIDENCE_INVALID_REFERENCE",
    },
  );
  assert.throws(
    () => resolveReviewEvidence(current, evidence, "unknown-task"),
    {
      code: "REVIEW_EVIDENCE_TARGET_NOT_FOUND",
    },
  );
});

test("JSON-exakte Gleichheit erhält abweichende Objektreihenfolge und prüft alle Ziele", () => {
  const first = author("author-a", { context: { first: 1, second: 2 } });
  const second = author("author-b");
  const current = { context: { second: 2, first: 1 } };
  const evidence = buildReviewEvidence(current, [first, second]);
  assert.equal(evidence.targets[0]!.sources.context!.kind, "object");
  assert.equal(
    JSON.stringify(resolveReviewEvidence(current, evidence, first.taskId)),
    JSON.stringify(first.input),
  );
  evidence.targets[1]!.inputHash = "0".repeat(64);
  assert.throws(() => resolveReviewEvidence(current, evidence, first.taskId), {
    code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
  });
});

test("Bau und Auflösung verändern keine Eingaben und geben keine veränderbaren Aliasse zurück", () => {
  const original = author("author-a", {
    environment: { events: ["unverändert"] },
  });
  const current = { setBrief: structuredClone(original.input.setBrief) };
  const beforeOriginal = structuredClone(original);
  const beforeCurrent = structuredClone(current);
  freeze(original);
  freeze(current);
  const evidence = buildReviewEvidence(current, [original]);
  const beforeEvidence = structuredClone(evidence);
  freeze(evidence);
  const reconstructed = resolveReviewEvidence(
    current,
    evidence,
    original.taskId,
  );
  (reconstructed.setBrief as Record<string, unknown>).body = "Lokal geändert.";
  (reconstructed.environment as { events: string[] }).events.push(
    "Lokale Ergänzung.",
  );
  assert.deepEqual(original, beforeOriginal);
  assert.deepEqual(current, beforeCurrent);
  assert.deepEqual(evidence, beforeEvidence);
});

test("Verlustbehaftete und nicht gewöhnliche JSON-Eingaben scheitern strukturiert", () => {
  const invalidValues: unknown[] = [
    undefined,
    Number.NaN,
    Infinity,
    new Date(),
    new Array(1),
    { hidden: undefined },
  ];
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  invalidValues.push(cyclic);
  for (const value of invalidValues)
    assert.throws(() => buildReviewEvidence({ value }, []), {
      code: "REVIEW_EVIDENCE_INVALID_JSON",
    });
  const accessor = Object.defineProperty({}, "value", {
    enumerable: true,
    get() {
      throw new Error("Darf nicht gelesen werden.");
    },
  });
  assert.throws(() => buildReviewEvidence(accessor, []), {
    code: "REVIEW_EVIDENCE_INVALID_JSON",
  });
});

test("Leere Zielpakete sind explizit leer und fehlende Ziele bleiben sichtbar", () => {
  const evidence: ReviewEvidence = buildReviewEvidence({}, []);
  assert.deepEqual(evidence, { targets: [], objects: {} });
  assert.throws(() => resolveReviewEvidence({}, evidence, "missing"), {
    code: "REVIEW_EVIDENCE_TARGET_NOT_FOUND",
  });
});

test("Unterschiedliche Faktenpakete und Projektkontexte teilen vollständige Originalteilbäume verlustfrei", () => {
  const common = {
    refId: "same-card",
    source: "bound-source",
    rules: "EXAKTE GEMEINSAME REGEL\n".repeat(500),
  };
  const heads = [{ id: "card:one", text: "Kanonischer Stand\n".repeat(300) }];
  const first = author("first", {
    project: { kind: "design", artifacts: heads, targetIds: ["one"] },
    referenceCardFacts: [common, { refId: "first-only", rules: "A" }],
  });
  const second = author("second", {
    project: { kind: "review", artifacts: heads, targetIds: ["two"] },
    referenceCardFacts: [{ refId: "second-only", rules: "B" }, common],
  });
  const current = {
    project: { kind: "acceptance", artifacts: heads },
    referenceCardFacts: null,
  };
  const evidence = buildReviewEvidence(
    current,
    [first, second],
    ["project", "referenceCardFacts"],
  );
  for (const original of [first, second])
    assert.equal(
      JSON.stringify(resolveReviewEvidence(current, evidence, original.taskId)),
      JSON.stringify(original.input),
    );
  assert.deepEqual(evidence.objects[hash(common)], common);
  assert.equal(
    Object.values(evidence.objects).filter((value) =>
      JSON.stringify(value).includes("EXAKTE GEMEINSAME REGEL"),
    ).length,
    1,
  );
  assert.ok(
    !Object.hasOwn(evidence.objects, hash(first.input.referenceCardFacts)),
  );
  const project = evidence.targets[0]!.sources.project!;
  assert.equal(project.kind, "record");
  if (project.kind !== "record") throw new Error("Projektteilbäume fehlen.");
  assert.deepEqual(project.fields.artifacts, {
    kind: "current_path",
    path: ["project", "artifacts"],
  });
});

test("Identische vollständige Faktenlisten bleiben ein einziges Hashobjekt ohne wiederholte Elementlisten", () => {
  const facts = [
    {
      id: "shared",
      rules: "Vollständiger identischer Quelltext\n".repeat(500),
    },
  ];
  const originals = [
    author("one", { referenceCardFacts: facts }),
    author("two", { referenceCardFacts: facts }),
  ];
  const current = { referenceCardFacts: null };
  const evidence = buildReviewEvidence(current, originals, [
    "project",
    "referenceCardFacts",
  ]);
  for (const original of originals) {
    assert.deepEqual(
      evidence.targets.find((target) => target.taskId === original.taskId)!
        .sources.referenceCardFacts,
      { kind: "object", hash: hash(facts) },
    );
    assert.deepEqual(
      resolveReviewEvidence(current, evidence, original.taskId),
      original.input,
    );
  }
  assert.deepEqual(evidence.objects[hash(facts)], facts);
  assert.ok(!Object.hasOwn(evidence.objects, hash(facts[0])));
});

test("Eine geänderte Karte erhält 59 identische Übersichtszeilen als aktuelle Teilbaumreferenzen", () => {
  const overview = Array.from({ length: 60 }, (_, index) => ({
    id: `card:${index}`,
    body: `Vollständige Slot- und Revisionsbindung ${index}. `.repeat(30),
  }));
  const original = author("global-rules", { setOverview: overview });
  const current = {
    setOverview: overview.map((entry, index) =>
      index === 45 ? { ...entry, body: "Neue R16-Revision." } : entry,
    ),
  };
  freeze(original);
  freeze(current);
  const evidence = buildReviewEvidence(current, [original], ["setOverview"]);
  const refs = evidence.targets[0]!.sources.setOverview!;
  assert.equal(refs.kind, "array");
  if (refs.kind !== "array") throw new Error("Übersichtsreferenzen fehlen.");
  assert.equal(
    refs.items.filter((ref) => ref.kind === "current_path").length,
    59,
  );
  assert.deepStrictEqual(
    resolveReviewEvidence(current, evidence, original.taskId),
    original.input,
  );
  assert.ok(!Object.hasOwn(evidence.objects, hash(overview)));
  assert.ok(
    JSON.stringify(evidence).length < JSON.stringify(overview).length / 5,
  );
  const changed = structuredClone(current);
  changed.setOverview[0]!.body = "Veränderte bereits referenzierte Quelle.";
  assert.throws(
    () => resolveReviewEvidence(changed, evidence, original.taskId),
    {
      code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
    },
  );
});

test("Auch identische Originalarrays teilen vorhandene aktuelle Elemente nach einem Append", () => {
  const previous = [
    { id: "first", body: "Erster gebundener Inhalt. ".repeat(200) },
    { id: "second", body: "Zweiter gebundener Inhalt. ".repeat(200) },
  ];
  const originals = [
    author("one", { setOverview: previous }),
    author("two", { setOverview: previous }),
  ];
  const current = { setOverview: [...previous, { id: "new", body: "Neu." }] };
  const evidence = buildReviewEvidence(current, originals, ["setOverview"]);
  for (const original of originals) {
    const reference = evidence.targets.find(
      (target) => target.taskId === original.taskId,
    )!.sources.setOverview!;
    assert.equal(reference.kind, "array");
    if (reference.kind !== "array")
      throw new Error("Elementreferenzen fehlen.");
    assert.ok(reference.items.every((entry) => entry.kind === "current_path"));
    assert.deepStrictEqual(
      resolveReviewEvidence(current, evidence, original.taskId),
      original.input,
    );
  }
  assert.ok(!Object.hasOwn(evidence.objects, hash(previous)));
});

test("Angehängte Projektbefunde und Karten duplizieren die alten vollständigen Arrays nicht", () => {
  const artifacts = [{ id: "card:one", body: "Kartenfassung. ".repeat(200) }];
  const issues = [
    { id: "issue:one", body: "Offener Fachbefund. ".repeat(200) },
  ];
  const original = author("project-review", { project: { artifacts, issues } });
  const current = {
    project: {
      artifacts: [...artifacts, { id: "card:two", body: "Neue Karte." }],
      issues: [...issues, { id: "issue:two", body: "Neuer Befund." }],
    },
  };
  const evidence = buildReviewEvidence(current, [original], ["project"]);
  assert.deepStrictEqual(
    resolveReviewEvidence(current, evidence, original.taskId),
    original.input,
  );
  for (const oldArray of [artifacts, issues]) {
    assert.ok(!Object.hasOwn(evidence.objects, hash(oldArray)));
    for (const entry of oldArray)
      assert.ok(!Object.hasOwn(evidence.objects, hash(entry)));
  }
});

test("Granulare Pfade fehlen sichtbar und dürfen keine Prototypwerte lesen", () => {
  const original = author("granular", {
    project: { artifacts: [{ text: "Original" }], kind: "design" },
  });
  const current = {
    project: { artifacts: [{ text: "Original" }], kind: "acceptance" },
  };
  const evidence = buildReviewEvidence(current, [original], ["project"]);
  const project = evidence.targets[0]!.sources.project!;
  if (project.kind !== "record") throw new Error("Projektteilbäume fehlen.");
  for (const path of [
    ["project", "missing"],
    ["project", "toString"],
    ["__proto__"],
  ]) {
    project.fields.artifacts = { kind: "current_path", path };
    assert.throws(
      () => resolveReviewEvidence(current, evidence, original.taskId),
      { code: "REVIEW_EVIDENCE_SOURCE_MISSING" },
    );
  }
  project.fields.artifacts = { kind: "current_path", path: ["project", -1] };
  assert.throws(
    () => resolveReviewEvidence(current, evidence, original.taskId),
    { code: "REVIEW_EVIDENCE_INVALID_REFERENCE" },
  );
});

test("Geänderte Teilbäume, vertauschte Fakten und verlorene Einzelbelege entwerten das Original", () => {
  const fact = { id: "fact", text: "Unveränderter Volltext" };
  const original = author("granular", {
    project: { artifacts: [{ text: "Original" }], kind: "design" },
    referenceCardFacts: [fact, { id: "other" }],
  });
  const current = {
    project: { artifacts: [{ text: "Original" }], kind: "acceptance" },
  };
  const second = author("second", {
    referenceCardFacts: [fact, { id: "third" }],
  });
  const evidence = buildReviewEvidence(
    current,
    [original, second],
    ["project", "referenceCardFacts"],
  );
  for (const target of [original, second])
    assert.deepEqual(resolveReviewEvidence(current, evidence, target.taskId), target.input);
  const changed = structuredClone(current);
  changed.project.artifacts[0]!.text = "Geändert";
  assert.throws(
    () => resolveReviewEvidence(changed, evidence, original.taskId),
    { code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH" },
  );
  const reordered = structuredClone(evidence);
  const refs = reordered.targets[0]!.sources.referenceCardFacts!;
  if (refs.kind !== "array") throw new Error("Faktenliste fehlt.");
  refs.items.reverse();
  assert.throws(
    () => resolveReviewEvidence(current, reordered, original.taskId),
    { code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH" },
  );
  const incomplete = structuredClone(evidence);
  delete incomplete.objects[hash(fact)];
  for (const target of [original, second]) {
    assert.throws(
      () => resolveReviewEvidence(current, incomplete, target.taskId),
      { code: "REVIEW_EVIDENCE_SOURCE_MISSING" },
    );
    assert.deepEqual(resolveReviewEvidence(current, evidence, target.taskId), target.input);
  }
});
