import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  buildReviewEvidence,
  resolveReviewEvidence,
} from "../src/review-evidence.ts";

const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
function facts() {
  return Array.from({ length: 80 }, (_, index) => ({
    refId: `reference-${index}`,
    title: `Öffentlicher Prüftext ${index} ß 🛰`,
    source: { path: `cards/${index}.ts`, hash: hash(index) },
    english: {
      rulesText: {
        kind: "literal",
        value: `Literal ${index}\r\n  Preserve indentation.\n`,
      },
      subtitle: null,
    },
    characteristics: {
      kind: "source_excerpt",
      section: "engine.characteristics",
      source: `  { cost: ${index},\n    literal: true,\n  }`,
      literal: true,
      line: index + 10,
    },
    printings: {
      kind: "source_excerpt",
      section: "printings",
      source: `[printing_${index}]`,
      literal: true,
      line: index + 60,
    },
    unique: index % 2 === 0 ? null : true,
    unresolvedFields: index % 3 ? [] : [`field-${index}`],
    mixed: index % 2 ? { nested: [index, false] } : null,
    nestedOrder:
      index % 2
        ? { first: index, second: null }
        : { second: null, first: index },
    literalKeys: JSON.parse(
      '{"__proto__":{"safe":"literal"},"constructor":null}',
    ),
  }));
}
function original(id: string, value: unknown = facts()) {
  const input = {
    task: {
      id,
      inputHash: "",
      attempt: 1,
      objective: "Prüfe die vollständige Quelle.",
      reviewOf: [],
    },
    referenceCardFacts: value,
  };
  input.task.inputHash = hash(input);
  return input;
}
function fixture(input = original("source")) {
  const evidence = buildReviewEvidence({}, [
    { taskId: input.task.id, inputHash: input.task.inputHash, input },
  ]);
  const reference = evidence.targets[0]!.sources.referenceCardFacts!;
  assert.equal(reference.kind, "table");
  if (reference.kind !== "table") throw Error("Tabelle fehlt");
  return {
    input,
    evidence,
    reference,
    table: evidence.objects[reference.hash] as any,
  };
}
function rehash(f: ReturnType<typeof fixture>) {
  delete f.evidence.objects[f.reference.hash];
  const nextHash = hash(f.table);
  f.evidence.objects[nextHash] = f.table;
  f.reference.hash = nextHash;
}
function columns(shape: any): any[] {
  return shape.kind === "column"
    ? [shape]
    : shape.kind === "record"
      ? shape.fields.flatMap((entry: any) => columns(entry[1]))
      : [];
}
test("Vollständige Fakten mit Nullwerten, Unicode, Quellenauszügen, Feldreihenfolge und gemischten Typen werden exakt rekonstruiert", () => {
  const input = original("source");
  const expected = structuredClone(input);
  const f = fixture(input);
  assert.deepEqual(input, expected);
  const transmitted = JSON.parse(
    JSON.stringify(f.evidence),
  ) as typeof f.evidence;
  const restored = resolveReviewEvidence({}, transmitted, "source");
  // Check runtime types separately from the ordered JSON representation.
  assert.deepEqual(restored, expected);
  assert.equal(JSON.stringify(restored), JSON.stringify(expected));
  assert.equal(f.table.arrayHash, hash(expected.referenceCardFacts));
  assert.ok(
    Buffer.byteLength(JSON.stringify(f.table)) <
      Buffer.byteLength(JSON.stringify(f.input.referenceCardFacts)),
  );
  const output = restored.referenceCardFacts as ReturnType<typeof facts>;
  assert.ok(Object.hasOwn(output[0]!.literalKeys, "__proto__"));
  output[0]!.source.path = "changed-after-resolution";
  assert.equal(
    JSON.stringify(resolveReviewEvidence({}, transmitted, "source")),
    JSON.stringify(expected),
  );
});
test("Identische ursprüngliche Tabellen werden einmal gespeichert und beide Originalinputs bleiben hashgebunden", () => {
  const first = original("first"),
    second = original("second");
  const evidence = buildReviewEvidence(
    {},
    [first, second].map((input) => ({
      taskId: input.task.id,
      inputHash: input.task.inputHash,
      input,
    })),
  );
  const refs = evidence.targets.map(
    (target) => target.sources.referenceCardFacts!,
  );
  assert.deepEqual(refs[0], refs[1]);
  assert.equal(
    Object.values(evidence.objects).filter(
      (value: any) => value?.rows && value?.arrayHash,
    ).length,
    1,
  );
  for (const input of [first, second])
    assert.equal(
      JSON.stringify(resolveReviewEvidence({}, evidence, input.task.id)),
      JSON.stringify(input),
    );
});
test("Vollständig konstante Objektzeilen benötigen keine Spalten und erzeugen keine veränderbaren Aliasse", () => {
  const value = Array.from({ length: 20 }, () => ({
    source: "Vollständige identische Quelle. ".repeat(80),
    optional: null,
  }));
  const input = original("constant", value);
  const evidence = buildReviewEvidence({}, [
    { taskId: input.task.id, inputHash: input.task.inputHash, input },
  ]);
  const reference = evidence.targets[0]!.sources.referenceCardFacts!;
  assert.equal(reference.kind, "table");
  if (reference.kind !== "table") throw Error("Konstante Tabelle fehlt");
  const table = evidence.objects[reference.hash] as { rows: unknown[][] };
  assert.ok(table.rows.every((row) => row.length === 0));
  const restored = resolveReviewEvidence({}, evidence, input.task.id);
  assert.equal(JSON.stringify(restored), JSON.stringify(input));
  const rows = restored.referenceCardFacts as typeof value;
  assert.notEqual(rows[0], rows[1]);
  rows[0]!.source = "changed";
  assert.equal(rows[1]!.source, value[1]!.source);
});
test("Bereits aktuelle vollständige Fakten bleiben direkte Quellen und kleine oder heterogene Listen werden nicht vergrößert", () => {
  const input = original("source");
  const expected = structuredClone(input);
  const current = { referenceCardFacts: input.referenceCardFacts };
  const evidence = buildReviewEvidence(current, [
    { taskId: "source", inputHash: input.task.inputHash, input },
  ]);
  assert.deepEqual(evidence.targets[0]!.sources.referenceCardFacts, {
    kind: "current_input",
    field: "referenceCardFacts",
  });
  assert.deepEqual(
    resolveReviewEvidence(current, evidence, "source"),
    expected,
  );
  for (const value of [[{ a: 1 }], [{ a: 1 }, null], [{ a: 1 }, { b: 2 }]]) {
    const source = original("small", value);
    const small = buildReviewEvidence({}, [
      { taskId: "small", inputHash: source.task.inputHash, input: source },
    ]);
    assert.equal(small.targets[0]!.sources.referenceCardFacts!.kind, "object");
    assert.equal(
      JSON.stringify(resolveReviewEvidence({}, small, "small")),
      JSON.stringify(source),
    );
  }
});
test("Unterschiedliche ursprüngliche Feldreihenfolgen bleiben erhalten", () => {
  const source = original(
    "order",
    Array.from({ length: 40 }, (_, i) =>
      i % 2 ? { first: i, second: null } : { second: null, first: i },
    ),
  );
  const evidence = buildReviewEvidence({}, [
    { taskId: "order", inputHash: source.task.inputHash, input: source },
  ]);
  assert.equal(
    JSON.stringify(resolveReviewEvidence({}, evidence, "order")),
    JSON.stringify(source),
  );
});
for (const kind of [
  "missing",
  "extra",
  "fractional",
  "negative",
  "gap",
  "duplicate-column",
  "duplicate-field",
  "unknown-shape",
] as const)
  test(`Beschädigte Tabellenbindung ${kind} scheitert trotz neu gehashtem Transportobjekt`, () => {
    const f = fixture();
    if (kind === "missing") f.table.rows[0].pop();
    if (kind === "extra") f.table.rows[0].push("extra");
    if (kind === "fractional") columns(f.table.shape)[0].index = 0.5;
    if (kind === "negative") columns(f.table.shape)[0].index = -1;
    if (kind === "gap") columns(f.table.shape)[0].index = 1000;
    if (kind === "duplicate-column")
      columns(f.table.shape)[1].index = columns(f.table.shape)[0].index;
    if (kind === "duplicate-field")
      f.table.shape.fields[1][0] = f.table.shape.fields[0][0];
    if (kind === "unknown-shape") f.table.shape.kind = "guess";
    rehash(f);
    assert.throws(() => resolveReviewEvidence({}, f.evidence, "source"), {
      code: "REVIEW_EVIDENCE_INVALID_TABLE",
    });
  });
for (const kind of ["cell", "row-order", "field-order", "constant"] as const)
  test(`Veränderte ursprüngliche Daten ${kind} scheitern an ihrer Arraybindung`, () => {
    const f = fixture();
    if (kind === "cell") f.table.rows[0][0] = "different source";
    if (kind === "row-order") f.table.rows.reverse();
    if (kind === "field-order") f.table.shape.fields.reverse();
    if (kind === "constant")
      f.table.shape.fields.find(
        (entry: any) => entry[0] === "literalKeys",
      )[1].value = {};
    rehash(f);
    assert.throws(() => resolveReviewEvidence({}, f.evidence, "source"), {
      code: "REVIEW_EVIDENCE_TABLE_HASH_MISMATCH",
    });
  });
test("Auch eine passend neu gehashte veränderte Tabelle ersetzt keinen gebundenen Originalinput", () => {
  const f = fixture();
  const changed = structuredClone(f.input.referenceCardFacts) as ReturnType<
    typeof facts
  >;
  changed[0]!.refId = "different source";
  f.table.rows[0][0] = "different source";
  f.table.arrayHash = hash(changed);
  rehash(f);
  assert.throws(() => resolveReviewEvidence({}, f.evidence, "source"), {
    code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
  });
});
test("Fehlende oder ungehasht veränderte Tabellenobjekte bleiben sichtbare Quellenfehler", () => {
  const f = fixture();
  f.table.rows[0][0] = "tampered";
  assert.throws(() => resolveReviewEvidence({}, f.evidence, "source"), {
    code: "REVIEW_EVIDENCE_OBJECT_HASH_MISMATCH",
  });
  delete f.evidence.objects[f.reference.hash];
  assert.throws(() => resolveReviewEvidence({}, f.evidence, "source"), {
    code: "REVIEW_EVIDENCE_SOURCE_MISSING",
  });
});
