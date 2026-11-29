import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import type { AgentInput } from "../src/adapter.ts";
import { agentInputTransport } from "../src/agent-input-transport.ts";
import {
  buildReviewEvidence,
  resolveReviewEvidence,
} from "../src/review-evidence.ts";

const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
function bound(fields: Record<string, unknown>): AgentInput {
  const input = { task: { id: "current-claim", inputHash: "" }, ...fields };
  input.task.inputHash = digest(input);
  return input as unknown as AgentInput;
}

test("vollständiger aktueller Input samt zwei Rohkorrekturen und inneren Originalbelegen bleibt JSON-stringexakt", () => {
  const original = bound({
    role: "coordinator",
    framework: "Originalrahmen",
    referenceCardFacts: [
      { title: "Quelle", text: "Vollständiger Text mit äß😀 und \\n." },
    ],
  });
  const current = bound({
    role: "review-acceptance",
    project: {
      artifacts: Array.from({ length: 60 }, (_, index) => ({
        id: `card-${index}`,
        binding: { source: "identische unveränderte Quellbindung".repeat(15) },
        text: `Originalkarte ${index}`,
        characteristics: { rezCost: index % 5, unique: false },
      })),
    },
    dependencies: [
      {
        result: "Unveränderter gültiger Entwurf",
        submissionRejections: [
          { response: '{"proposal":{"body":"Abbruchä\\n' },
          { response: '{"proposal":{"body":"anderes unverändertes Originalß' },
        ],
      },
    ],
    reviewEvidence: buildReviewEvidence({}, [
      {
        taskId: original.task.id,
        inputHash: original.task.inputHash,
        input: original,
      },
    ]),
  });
  const serialized = JSON.stringify(current);
  const transport = agentInputTransport(current);
  const restored = resolveReviewEvidence({}, transport, current.task.id);
  assert.equal(JSON.stringify(restored), serialized);
  assert.equal(JSON.stringify(current), serialized);
  assert.equal(
    JSON.stringify(
      resolveReviewEvidence(
        restored,
        restored.reviewEvidence as typeof current.reviewEvidence & {},
        original.task.id,
      ),
    ),
    JSON.stringify(original),
  );
  assert.ok(JSON.stringify(transport).length < serialized.length - 10_000);
});

test("geänderte gebundene Claims scheitern vor Versand statt neu gehasht oder gekürzt zu werden", () => {
  const input = bound({ role: "coordinator", framework: "Original" });
  input.framework = "nach Claim verändert";
  assert.throws(() => agentInputTransport(input), {
    code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
  });
});

test("veränderte Tabellenzelle wird über den bestehenden Arrayhash verworfen", () => {
  const input = bound({
    project: {
      artifacts: [
        { id: "a", source: "lange konstante Quelle".repeat(100) },
        { id: "b", source: "lange konstante Quelle".repeat(100) },
      ],
    },
  });
  const transport = agentInputTransport(input);
  const table = Object.values(transport.objects).find(
    (value) => value && typeof value === "object" && "arrayHash" in value,
  ) as { arrayHash: string; rows: unknown[][] };
  assert.ok(table);
  table.rows[0]![0] = "fremde Karte";
  assert.throws(() => resolveReviewEvidence({}, transport, input.task.id), {
    code: "REVIEW_EVIDENCE_OBJECT_HASH_MISMATCH",
  });
});
