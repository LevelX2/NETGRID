import assert from "node:assert/strict";
import { join } from "node:path";
import { evidence, folder } from "./evidence.mjs";
import {
  python,
  receipts,
  saveOnce,
  validationRecord,
  verifyDecision,
} from "./decision.mjs";

const [series, step] = process.argv.slice(2);
assert.match(step, /^(final-)?(200|500|1000)$/);
const out = folder(series);
const limit = Number(step.split("-").pop());
const decision = verifyDecision(out, step);

if (step.startsWith("final-")) {
  const { selection, models } = decision;
  const data = evidence(out, step);
  const assessment = python("study.py", {
    ...data,
    limit,
    locked: { selection, models },
  });
  saveOnce(join(out, "final.json"), {
    decision,
    starts: receipts(data),
    assessment,
  });
  console.log({
    selection,
    confirmation: assessment.final.gain[selection.selected],
    confirmed: assessment.confirmed,
  });
} else {
  const { lock, assessment } = validationRecord(out, limit);
  saveOnce(join(out, "validation-" + limit + ".json"), { lock, assessment });
  if (lock.selection.extendTo === null)
    saveOnce(join(out, "decision.json"), lock);
  console.log({
    selection: lock.selection,
    validation: assessment.validation.gain,
  });
}
