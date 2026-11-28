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
