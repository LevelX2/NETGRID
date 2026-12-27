import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { read, evidence } from "./evidence.mjs";

const digest = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
export const receipts = (data) =>
  digest(data.games.map((g) => [g.start, g.checksum]));
export const source = (file) => join(import.meta.dirname, file);

export function python(file, data) {
  return JSON.parse(
    execFileSync("python", ["-B", source(file)], {
      encoding: "utf8",
      input: JSON.stringify(data),
      maxBuffer: 8 << 20,
      windowsHide: true,
      env: {
        ...process.env,
        OPENBLAS_NUM_THREADS: "1",
        OMP_NUM_THREADS: "1",
        MKL_NUM_THREADS: "1",
      },
    }),
  );
}

export function saveOnce(path, data) {
  if (existsSync(path))
    assert.deepStrictEqual(read(path), data, "different result already exists");
  else
    writeFileSync(path, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
}

// Refit on exactly the original training and validation rows before opening
// either sealed group. This also handles resumed, partly played final sets.
export function validationRecord(out, limit, prior = false) {
  const data = evidence(out, String(limit), prior);
  const assessment = python("study.py", { ...data, limit });
  const lock = {
    limit,
    binding: data.binding,
    trainingAndValidation: receipts(data),
    analysis: digest(
      ["models.py", "metrics.py", "study.py"].map((f) =>
        readFileSync(source(f), "utf8"),
      ),
    ),
    assessment: digest(assessment),
    models: assessment.models,
    selection: assessment.selection,
  };
  return { lock, assessment };
}

export function verifyDecision(out, step) {
  const end = step.startsWith("final-");
  const limit = Number(step.split("-").pop());
  const previous = limit === 500 ? 200 : 500;
  if (!end && limit === 200) return;
  const { lock, assessment } = validationRecord(
    out,
    end ? limit : previous,
    true,
  );
  const saved = read(join(out, "validation-" + lock.limit + ".json"));
  assert.deepStrictEqual({ lock, assessment }, saved, "validation changed");
  if (end) {
    assert.equal(lock.selection.extendTo, null);
    assert.deepStrictEqual(
      read(join(out, "decision.json")),
      lock,
      "decision changed",
    );
  } else {
    assert(
      !existsSync(join(out, "decision.json")),
      "model choice already final",
    );
    assert.equal(lock.selection.extendTo, limit, "stage not indicated");
  }
  return lock;
}
