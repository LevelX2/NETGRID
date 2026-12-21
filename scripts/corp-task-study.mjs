// Private two-stage experiment. The frozen model is bound before any
// validation game, its predictions before any validation counterfactual.
import assert from "node:assert/strict";
import { validationSource } from "./export-corp-strategy-training.mjs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { dataset, save } from "./corp-strategy-learning.mjs";
import { taskRule } from "./lib/corp-task-timing.mjs";
import { candidates } from "./lib/corp-strategy-pairs.mjs";
import {
  fitTaskModel,
  corpEvaluator,
  METHODS,
} from "./lib/corp-strategy-model.mjs";
import { verifySplit, compareTasks } from "./lib/corp-strategy-comparison.mjs";

const { explainCorpStrategy } = createRequire(import.meta.url)(
  "../packages/ai/src/plans/corp-strategy-evaluation.ts",
);
const rule = taskRule(explainCorpStrategy);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const digest = (x) => sha(JSON.stringify(x));
const key = (n) => "G" + String(n).padStart(3, "0");

function predict({ dir: root, head }, series, training, model) {
  const evaluate = corpEvaluator(model, rule);
  const known = new Set(training.samples.map((s) => digest(s.input)));
  const predictions = [];
  for (const g of series.starts.filter((g) => g.stage === "validation")) {
    const r = key(g.n) + "R.json";
    const { sha: signature, ...proof } = JSON.parse(
      readFileSync(join(root, r)),
    );
    const compressed = readFileSync(join(root, r + ".gz"));
    assert.equal(sha(compressed), signature);
    const game = JSON.parse(gunzipSync(compressed));
    assert.deepEqual(proof, game.proof);
    assert.equal(proof.manifest, training.manifest);
    assert.equal(proof.head, head);
    for (const [k, v] of Object.entries(g)) assert.equal(proof[k], v);
    const pick = candidates(g, game.main, series.sampling);
    assert.deepEqual(pick, proof.pick);
    for (const w of game.main.filter((w) => w.block === null)) {
      const input = digest(w.x);
      assert(!known.has(input), "corp_tasks:duplicate_training_input");
      const scores = evaluate(w.x);
      const ref = w.choice.reference;
      const best = Object.fromEntries(
        METHODS.map((m) => {
          const values = scores[m],
            max = Math.max(...values);
          return [m, values[ref] === max ? ref : values.indexOf(max)];
        }),
      );
      predictions.push({
        n: g.n,
        index: w.i,
        input,
        ref,
        scores,
        best,
        pair: w.i === pick.chosen?.i ? pick.chosen.j : null,
      });
    }
  }
  return predictions;
}

export function taskStudy(root, mode) {
  const bytes = (name) => readFileSync(join(root, name));
  const json = (name) => JSON.parse(bytes(name));
  const series = json("Serie.json");
  verifySplit(series);
  const training = dataset(root, "train");
  const model = fitTaskModel(training.samples, rule);
  const signature = {
    manifest: training.manifest,
    model: sha(JSON.stringify(model) + "\n"),
    rule: "corp-task-rule-v1",
    dataset: training.sums,
    examples: training.samples.length,
  };
  const valid = series.starts.filter((g) => g.stage === "validation");
  const absent = (kind, dir = root) =>
    valid.every(
      (g) =>
        !existsSync(join(dir, key(g.n) + kind + ".json")) &&
        !existsSync(join(dir, key(g.n) + kind + ".lease")),
    );
  if (mode === "train") {
    if (!existsSync(join(root, "Festlegung.json")))
      assert(absent("R"), "corp_tasks:late_freeze");
    save(root, "Modell.json", model);
    save(root, "Festlegung.json", signature);
    return signature;
  }
  assert.deepEqual(
    json("Festlegung.json"),
    signature,
    "corp_tasks:changed_fit",
  );
  assert.equal(sha(bytes("Modell.json")), signature.model);
  const source = validationSource(root);
  const predictions = predict(source, series, training, json("Modell.json"));
  if (mode === "predict") {
    if (!existsSync(join(root, "Prognosen.json")))
      assert(absent("A", source.dir), "corp_tasks:late_predictions");
    save(root, "Prognosen.json", predictions);
    return {
      observations: predictions.length,
      pairs: predictions.filter((p) => p.pair !== null).length,
    };
  }
  assert.equal(mode, "compare");
  assert.deepEqual(
    json("Prognosen.json"),
    predictions,
    "corp_tasks:changed_predictions",
  );
  const validation = dataset(root, "validation");
  const result = compareTasks(validation, predictions);
  save(root, "Vergleich.json", {
    validationHead: source.head,
    ...signature,
    validation: validation.sums,
    prognosis: sha(bytes("Prognosen.json")),
    ...result,
  });
  return result.all;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [dir, mode, ...rest] = process.argv.slice(2);
  assert(
    dir && ["train", "predict", "compare"].includes(mode) && !rest.length,
    "usage: node --import tsx scripts/corp-task-study.mjs <study> train|predict|compare",
  );
  console.log(JSON.stringify(taskStudy(resolve(dir), mode)));
}
