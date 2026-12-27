import assert from "node:assert/strict";
import { join } from "node:path";
import { evidence, folder, read } from "./evidence.mjs";
import { python, receipts, saveOnce, verifyDecision } from "./decision.mjs";
import { catalog, design } from "./design.mts";
import { protection } from "./first-blood.mts";

const out = folder(process.argv[2]);
const reference = read(join(out, "final.json"));
const step = "final-" + reference.decision.limit;
const decision = verifyDecision(out, step);
assert.deepEqual(reference.decision, decision);
const data = evidence(out, step);
assert.equal(receipts(data), reference.starts, "E6 cases changed");
const manifest = read(join(out, "manifest.json"));
const definition = design();
assert.deepEqual(manifest.deckInfo, definition.deckInfo);
assert.deepEqual(manifest.settings, definition.settings);

const facts = {};
const shares = {};
for (const [family, deck] of catalog()) {
  if (deck.side !== "corp") continue;
  const fact = protection(deck.snapshot);
  facts[family] = fact;
  shares[family] = fact.share;
}
const assessment = python("knowledge.py", {
  ...data,
  shares,
  linear: decision.models.linear,
});
if (assessment.status === "measured") {
  for (const split of ["validation", "known", "final"]) {
    const group = assessment[split];
    const prior = reference.assessment[split];
    assert.deepEqual(group.coverage, prior.coverage);
    for (const mask of ["first", "freeFirst", "freeLater"])
      assert.deepEqual(group[mask].scores?.linear, prior[mask].scores?.linear);
    console.log(split, group.gain.plus);
  }
  console.log("confirmed", assessment.confirmed);
} else console.log(assessment);
saveOnce(join(out, "knowledge.json"), {
  decision,
  starts: reference.starts,
  facts,
  assessment,
});
