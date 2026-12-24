import assert from "node:assert/strict";
import { test } from "node:test";
import { validateResult } from "../src/validation.ts";

function review(localizations: unknown) {
  return {
    summary:
      "Formaler Lokalisierungsvorschlag, ohne Ausführungs- oder Gleichheitsnachweis.",
    verdict: "pass",
    findings: [],
    proposal: null,
    nextStep:
      "Beide Sprachfassungen unabhängig auf Bedeutungsübereinstimmung prüfen.",
    reviewDecisions: [],
    localizations,
  };
}

test("Ein vorhandener Lokalisierungsvorschlag benötigt beide vollständigen Sprachfassungen", () => {
  assert.throws(
    () =>
      validateResult(
        review({
          de: { title: "Boreas", subtitle: null, rulesText: "Beende den Run." },
        }),
      ),
    { code: "INVALID_WORKER_RESULT" },
  );
  assert.throws(
    () =>
      validateResult(
        review({
          de: { title: "Boreas", subtitle: null, rulesText: "Beende den Run." },
          en: { title: "Boreas", subtitle: null },
        }),
      ),
    { code: "INVALID_WORKER_RESULT" },
  );
});

test("Explizit fehlende Lokalisierung wird nicht durch eine andere Sprache ersetzt", () => {
  assert.equal(validateResult(review(null)).localizations, null);
});

test("Die formale Validierung erhält beide Texte und behauptet keine semantische Abnahme", () => {
  const texts = {
    de: {
      title: "Boreas",
      subtitle: "Äußerer Schutz",
      rulesText:
        "Solange Boreas das äußerste ICE ist, hat es +2 Stärke.\nBeende den Run.",
    },
    en: {
      title: "Boreas",
      subtitle: "Outer defense",
      rulesText:
        "While Boreas is the outermost ICE, it has +2 strength.\nEnd the run.",
    },
  };
  const result = validateResult(review(structuredClone(texts)));
  assert.deepEqual(result.localizations, texts);
  assert.deepEqual(result.reviewDecisions, []);
  assert.equal(result.proposal, null);
});
