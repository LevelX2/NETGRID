import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_PROPOSAL_BODY_CHARACTERS,
  type WorkerResult,
} from "../src/contracts.ts";
import {
  artifactEnvelope,
  contentEnvelope,
  workPlanEnvelope,
} from "../src/workflow.ts";
import { validateResult } from "../src/validation.ts";

function result(value: unknown, length: number): WorkerResult {
  const body = JSON.stringify(value);
  assert.ok(body.length <= length);
  return {
    summary: "Gebundene strukturierte Autorenleistung.",
    verdict: "pass",
    findings: [],
    proposal: {
      title: "Begrenztes Projektpaket",
      // Whitespace isolates the envelope bound from individual field limits.
      body: body.padEnd(length, " "),
      rationale: "Unabhängig zu prüfen.",
    },
    nextStep: "Unabhängig prüfen.",
    reviewDecisions: [],
    localizations: null,
  };
}

const artifacts = {
  kind: "set_artifact_batch",
  artifacts: [
    {
      predecessorRevisionId: null,
      content: {
        kind: "set_skeleton",
        slots: [
          {
            id: "c03",
            state: "active",
            side: "corp",
            cardType: "agenda",
            rarity: "uncommon",
            function: "Begrenzte Wertungsfunktion.",
            complexityTarget: "Einfach.",
            deckIdeas: [],
          },
        ],
      },
    },
  ],
};

test("SDK-Schema und alle Projekt-Envelopeparser nehmen 12001 bis einschließlich 24000 Zeichen an", () => {
  assert.equal(MAX_PROPOSAL_BODY_CHARACTERS, 24_000);
  for (const length of [12_001, 18_000, 23_999, 24_000]) {
    const value = result(artifacts, length);
    assert.equal(validateResult(value), value);
    const parsed = artifactEnvelope(value);
    assert.deepEqual(parsed, artifacts);
    assert.equal(
      workPlanEnvelope(result({ kind: "work_plan", plan: {} }, length)).kind,
      "work_plan",
    );
    assert.equal(
      contentEnvelope(
        result(
          {
            kind: "design_revision_commits",
            revisionDecisions: [],
            planDecisions: [],
          },
          length,
        ),
      ).kind,
      "design_revision_commits",
    );
  }
});

test("Mehr als 24000 Zeichen scheitern sowohl im SDK-Schema als auch im Projektparser", () => {
  for (const length of [24_001, 25_000]) {
    const value = result(artifacts, length);
    assert.throws(() => validateResult(value), {
      code: "INVALID_WORKER_RESULT",
    });
    assert.throws(() => artifactEnvelope(value), {
      code: "PROJECT_ENVELOPE_MISSING",
      message: `Gebundenes Workflow-JSON hat ${length} Zeichen und überschreitet die Grenze von 24000 Zeichen.`,
    });
  }
});

test("Eine fehlende Autorenhülle bleibt fehlend und wird nicht als Längenüberschreitung diagnostiziert", () => {
  const value = result(artifacts, 1_000);
  value.verdict = "not_evaluated";
  value.proposal = null;
  assert.equal(validateResult(value), value);
  assert.throws(() => artifactEnvelope(value), {
    code: "PROJECT_ENVELOPE_MISSING",
    message: "Gebundenes Workflow-JSON in proposal.body fehlt.",
  });
  const empty = result({ kind: "set_artifact_batch", artifacts: [] }, 1_000);
  assert.throws(() => artifactEnvelope(empty), { code: "PROJECT_BATCH_SIZE" });
});
