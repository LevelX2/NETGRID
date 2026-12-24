import assert from "node:assert/strict";
import { test } from "node:test";
import { hash } from "../src/sources.ts";
import {
  buildReviewEvidence,
  resolveReviewEvidence,
} from "../src/review-evidence.ts";
import { StudioError } from "../src/validation.ts";

function original(id: string, selection: unknown) {
  const input = {
    task: { id, inputHash: "" },
    referenceCardSelection: selection,
  };
  input.task.inputHash = hash(JSON.stringify(input));
  return { taskId: id, inputHash: input.task.inputHash, input };
}
test("Skalare Originalwerte binden exakte aktuelle Own-Property-Pfade und bleiben hashgeprüft", () => {
  const values = { n: null, b: false, x: 7, s: "Beleg".repeat(500) };
  const current = {
    ...values,
    longSource: { deeplyNested: values },
    referenceCardSelection: null,
  };
  const target = original("scalar", {
    s: values.s,
    x: values.x,
    b: values.b,
    n: values.n,
  });
  const evidence = buildReviewEvidence(
    current,
    [target],
    ["referenceCardSelection"],
  );
  const selected = evidence.targets[0]!.sources.referenceCardSelection!;
  assert.equal(selected.kind, "record");
  if (selected.kind !== "record") throw Error("Expected original field order");
  for (const key of ["s", "x", "b", "n"])
    assert.deepEqual(selected.fields[key], {
      kind: "current_path",
      path: [key],
    });
  assert.equal(
    JSON.stringify(resolveReviewEvidence(current, evidence, target.taskId)),
    JSON.stringify(target.input),
  );
  current.x = 9;
  assert.throws(
    () => resolveReviewEvidence(current, evidence, target.taskId),
    (error) =>
      error instanceof StudioError &&
      error.code === "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
  );
});
test("Gemeinsame kurze Quellenlabels bleiben ein kleineres Ganzarray ohne verwaiste Hashobjekte", () => {
  const labels = Array.from(
    { length: 606 },
    (_, index) => `card:${index}:text`,
  );
  const targets = [
    original("a", { role: "rules", criteria: { textSources: labels } }),
    original("b", { role: "balance", criteria: { textSources: labels } }),
  ];
  const current = { referenceCardSelection: null };
  const evidence = buildReviewEvidence(current, targets, [
    "referenceCardSelection",
  ]);
  for (const target of evidence.targets) {
    const selection = target.sources.referenceCardSelection!;
    assert.equal(selection.kind, "record");
    if (selection.kind !== "record") throw Error("Expected metadata record");
    const criteria = selection.fields.criteria!;
    assert.equal(criteria.kind, "record");
    if (criteria.kind !== "record") throw Error("Expected criteria record");
    assert.equal(criteria.fields.textSources!.kind, "object");
    assert.deepEqual(criteria.fields.textSources, {
      kind: "object",
      hash: hash(JSON.stringify(labels)),
    });
  }
  assert.equal(
    Object.hasOwn(evidence.objects, hash(JSON.stringify(labels[0]))),
    false,
  );
  assert.deepEqual(evidence.objects[hash(JSON.stringify(labels))], labels);
  for (const target of targets)
    assert.equal(
      JSON.stringify(resolveReviewEvidence(current, evidence, target.taskId)),
      JSON.stringify(target.input),
    );
  const storedBytes = Buffer.byteLength(JSON.stringify(evidence));
  const fullBytes = Buffer.byteLength(JSON.stringify(targets.map((target) => target.input)));
  assert.ok(storedBytes < fullBytes, `evidence ${storedBytes} should beat unshared inputs ${fullBytes}`);
  const incomplete = structuredClone(evidence);
  delete incomplete.objects[hash(JSON.stringify(labels))];
  for (const target of targets) {
    assert.throws(() => resolveReviewEvidence(current, incomplete, target.taskId), {
      code: "REVIEW_EVIDENCE_SOURCE_MISSING",
    });
    assert.equal(JSON.stringify(resolveReviewEvidence(current, evidence, target.taskId)),
      JSON.stringify(target.input));
  }
});
test("Große gemeinsame Originalobjekte behalten atomare Elementteilung und bleiben aliasfrei", () => {
  const common = {
    id: "common",
    text: "Vollständige gedruckte Quelle. ".repeat(500),
  };
  const targets = [
    original("a", {
      facts: [
        common,
        { id: "one", text: "Eigenständiger erster Beleg. ".repeat(500) },
      ],
    }),
    original("b", {
      facts: [
        common,
        { id: "two", text: "Eigenständiger zweiter Beleg. ".repeat(500) },
      ],
    }),
  ];
  const current = { referenceCardSelection: null };
  const evidence = buildReviewEvidence(current, targets, [
    "referenceCardSelection",
  ]);
  const commonHash = hash(JSON.stringify(common));
  for (const target of evidence.targets) {
    const selection = target.sources.referenceCardSelection!;
    assert.equal(selection.kind, "record");
    if (selection.kind !== "record") throw Error("Expected record");
    const facts = selection.fields.facts!;
    assert.equal(facts.kind, "array");
    if (facts.kind !== "array") throw Error("Expected atomic entries");
    assert.deepEqual(facts.items[0], { kind: "object", hash: commonHash });
  }
  for (const target of targets)
    assert.equal(
      JSON.stringify(resolveReviewEvidence(current, evidence, target.taskId)),
      JSON.stringify(target.input),
    );
  const restored = resolveReviewEvidence(
    current,
    evidence,
    "a",
  ) as (typeof targets)[0]["input"];
  (
    restored.referenceCardSelection as { facts: (typeof common)[] }
  ).facts[0]!.text = "Lokale Inspektion";
  assert.deepEqual(evidence.objects[commonHash], common);
  assert.equal(
    JSON.stringify(resolveReviewEvidence(current, evidence, "b")),
    JSON.stringify(targets[1]!.input),
  );
});
