// Usage: node --import tsx scripts/corp-strategy-learning.mjs <first study> <new study> train|compare
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import {
  fitCorpModel,
  corpEvaluator,
  METHODS,
} from "./lib/corp-strategy-model.mjs";
import { pairedResult, summarize } from "./lib/corp-strategy-comparison.mjs";
import { gunzipSync } from "node:zlib";
import { inspectCorpWindows } from "./lib/corp-strategy-inspection.mjs";
import { familyFolds } from "./lib/corp-strategy-pairs.mjs";

const { evaluateDeterministicCorpStrategy: rule, CORP_STRATEGY_RULE } =
  createRequire(import.meta.url)(
    "../packages/ai/src/plans/corp-strategy-evaluation.ts",
  );
const hash = (b) => createHash("sha256").update(b).digest("hex");
const bytes = (dir, name) => readFileSync(join(dir, name));
const json = (dir, name) => JSON.parse(bytes(dir, name));
const files = [
  "inputs.jsonl",
  "targets.jsonl",
  "audit.jsonl",
  "folds.json",
  "summary.json",
];
const schema = "corp-development-comparison-v1";
export function save(dir, name, value) {
  const text = JSON.stringify(value) + "\n";
  const path = join(dir, name);
  if (existsSync(path))
    assert.equal(
      hash(readFileSync(path)),
      hash(text),
      "corp_model:changed_output:" + name,
    );
  else writeFileSync(path, text, { flag: "wx" });
}
const key = (g) => g.corp + "/" + g.runner;
export function dataset(root, stage) {
  const d = join(root, stage === "validation" ? "validation" : "dataset");
  const sums = Object.fromEntries(
    files.map((name) => [name, hash(bytes(d, name))]),
  );
  const rows = (name) =>
    bytes(d, name + ".jsonl")
      .toString("utf8")
      .trimEnd()
      .split("\n")
      .map((line) => JSON.parse(line));
  const xs = rows("inputs"),
    ys = rows("targets"),
    audit = rows("audit"),
    summary = json(d, "summary.json");
  const manifest = hash(bytes(root, "Serie.json"));
  const series = json(root, "Serie.json");
  if (stage) {
    assert(
      series.sampling === "tasks-v1" &&
        summary.sampling === series.sampling &&
        summary.stage === stage,
    );
    assert(stage === "train" || stage === "validation");
  }
  const origins = stage
    ? series.starts.filter((g) => g.stage === stage)
    : series.starts;
  assert.equal(manifest, summary.manifest);
  assert.equal(audit.length, origins.length);
  assert.equal(xs.length, ys.length);
  assert.equal(xs.length, summary.examples);
  const used = audit.filter((r) => r.example !== undefined);
  assert.equal(used.length, xs.length);
  audit.forEach((g, i) => {
    const o = origins[i];
    assert(
      g.origin === o.matchId &&
        g.corp === o.corp &&
        g.runner === o.runner &&
        g.pairing === o.id &&
        g.n === o.n,
      "corp_model:origin",
    );
  });
  const folds =
    stage === "validation"
      ? []
      : familyFolds(
          audit,
          used.map((g) => g.origin),
        );
  assert.deepEqual(folds, json(d, "folds.json"), "corp_model:folds");
  const samples = used.map((g, i) => {
    assert(g.example === i && g.A && g.R, "corp_model:pair");
    const t = ys[i],
      draw = g.draw.chosen;
    assert.deepEqual(t.pair, g.draw.flip ? [draw.j, draw.r] : [draw.r, draw.j]);
    assert(
      [g.R.winner, g.A.winner].every((s) => ["corp", "runner"].includes(s)),
    );
    const win = Number(g.R.winner === "corp") - Number(g.A.winner === "corp");
    assert(t.value === (g.draw.flip ? -win : win) && t.weight === 1);
    return { input: xs[i], target: t };
  });
  return { sums, manifest, origins, folds, audit, used, samples };
}
function fit(data) {
  const models = {};
  for (const fold of data.folds) {
    const hold = data.audit.find((r) => r.pairing === fold.pairing);
    const family = key(hold);
    assert(!Object.hasOwn(models, family));
    const training = fold.train.map((i) => {
      const g = data.used[i];
      assert(
        g.corp !== hold.corp && g.runner !== hold.runner,
        "corp_model:leak",
      );
      return data.samples[i];
    });
    const signatures = new Set(
      training.map((z) => hash(JSON.stringify(z.input))),
    );
    assert(
      fold.validation.every(
        (i) => !signatures.has(hash(JSON.stringify(data.samples[i].input))),
      ),
    );
    models[family] = {
      n: training.length,
      signals: training.filter((x) => x.target.value !== 0).length,
      estimator: fitCorpModel(training, rule),
    };
  }
  return {
    schema,
    rule: CORP_STRATEGY_RULE,
    manifest: data.manifest,
    dataset: data.sums,
    models,
  };
}

function evaluate(d, bundle) {
  return d.used.map((g, k) => {
    const x = d.samples[k].input,
      t = g.draw.chosen;
    const scores = corpEvaluator(bundle.models[key(g)].estimator, rule)(x);
    const ref = Number(g.R.winner === "corp"),
      alt = Number(g.A.winner === "corp");
    const results = Object.fromEntries(
      METHODS.map((m) => [m, pairedResult(scores[m], t.r, t.j, ref, alt)]),
    );
    const roles = [t.r, t.j].map((i) => x.alternatives[i].role);
    return {
      n: g.n,
      group: key(g),
      roles,
      cross: roles[0] !== roles[1],
      ref,
      alt,
      reference: t.r,
      alternative: t.j,
      scores,
      results,
    };
  });
}
function assess(d, bundle) {
  const predictions = evaluate(d, bundle);
  const groups = Object.fromEntries(
    Object.keys(bundle.models).map((g) => [
      g,
      summarize(predictions.filter((r) => r.group === g)),
    ]),
  );
  return {
    schema,
    dataset: d.sums,
    manifest: d.manifest,
    modelHash: hash(JSON.stringify(bundle) + "\n"),
    all: summarize(predictions),
    cross: summarize(predictions.filter((r) => r.cross)),
    same: summarize(predictions.filter((r) => !r.cross)),
    groups,
    predictions,
  };
}
export function learnedComparison(first, second, mode) {
  const prior = dataset(first);
  const series = json(second, "Serie.json");
  assert(
    series.sampling === "role-first-v1" &&
      prior.origins.length === 200 &&
      series.starts.length === 80,
    "corp_model:series",
  );
  const prefix = "../" + first.split(/[\\/]/).at(-1) + "/";
  assert.equal(series.sources[prefix + "Serie.json"], prior.manifest);
  assert.equal(
    series.sources[prefix + "Corporation-Lernpaare.zip"],
    hash(bytes(first, "Corporation-Lernpaare.zip")),
  );
  const seal = bytes(first, "SHA256SUMS.txt").toString("utf8").split(/\r?\n/);
  for (const [name, sum] of Object.entries(prior.sums)) {
    assert(
      seal.includes(sum + "  dataset/" + name),
      "corp_model:training_source:" + name,
    );
  }
  const dest = join(second, "model");
  const fitted = fit(prior);
  if (mode === "train") {
    mkdirSync(dest, { recursive: true });
    save(dest, "estimators.json", fitted);
    const validation = assess(prior, fitted);
    save(dest, "validation.json", validation);
    return validation;
  }
  assert.equal(mode, "compare");
  const frozen = json(dest, "estimators.json");
  assert.deepEqual(frozen, fitted, "corp_model:changed_fit");
  const fresh = dataset(second);
  for (const x of fresh.origins) {
    assert(
      !prior.origins.some((g) => g.matchId === x.matchId || g.seed === x.seed),
    );
    assert(Object.hasOwn(frozen.models, key(x)), "corp_model:unseen_pairing");
  }
  for (const [i, g] of fresh.used.entries()) {
    const x = fresh.samples[i].input;
    assert(
      !prior.used.some(
        (r, j) =>
          r.corp !== g.corp &&
          r.runner !== g.runner &&
          JSON.stringify(x) === JSON.stringify(prior.samples[j].input),
      ),
      "corp_model:repeated_training_input",
    );
  }
  const observations = [];
  const observed = (g, game) => {
    const score = corpEvaluator(frozen.models[key(g)].estimator, rule);
    const shadow =
      g.round === 1
        ? json(second, "G" + String(g.n).padStart(3, "0") + "S.json")
        : null;
    if (shadow) {
      assert(
        shadow.n === g.n &&
          shadow.manifest === fresh.manifest &&
          shadow.hash === game.proof.hash &&
          shadow.modelHash === hash(bytes(dest, "estimators.json")) &&
          shadow.actions === game.proof.actions &&
          shadow.records.length === game.proof.free,
        "corp_model:observation",
      );
    }
    const windows = game.main.filter((w) => w.block === null);
    assert.equal(windows.length, game.proof.free);
    for (const [j, w] of windows.entries()) {
      const scores = score(w.x);
      const reference = w.choice.reference;
      const recommended = Object.fromEntries(
        METHODS.map((m) => {
          const top = Math.max(...scores[m]);
          return [
            m,
            scores[m][reference] === top ? reference : scores[m].indexOf(top),
          ];
        }),
      );
      if (shadow) {
        const { ms, ...receipt } = shadow.records[j];
        assert(Number.isFinite(ms) && ms >= 0);
        assert.deepEqual(
          receipt,
          { index: w.i, reference, recommended, scores },
          "corp_model:changed_shadow",
        );
      }
      observations.push({
        n: g.n,
        index: w.i,
        reference,
        roles: w.x.alternatives.map((q) => q.role),
        recommended,
        scores,
      });
    }
  };
  function* references() {
    for (const g of fresh.origins) {
      const tag = "G" + String(g.n).padStart(3, "0") + "R";
      const source = bytes(second, tag + ".json.gz");
      const { sha, ...proof } = json(second, tag + ".json");
      assert.equal(hash(source), sha);
      const game = JSON.parse(gunzipSync(source));
      assert.deepEqual(game.proof, proof);
      assert.equal(proof.manifest, fresh.manifest);
      observed(g, game);
      yield game;
    }
  }
  const inspection = inspectCorpWindows(references());
  assert.equal(
    inspection.counts.free,
    json(join(second, "dataset"), "summary.json").free,
  );
  assert.equal(observations.length, inspection.counts.free);
  save(dest, "observations.json", observations);
  save(dest, "offers.json", inspection);
  const held = assess(fresh, frozen);
  save(dest, "comparison.json", held);
  return held;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [a, b, mode, ...extra] = process.argv.slice(2);
  assert(
    a && b && ["train", "compare"].includes(mode) && extra.length === 0,
    "usage: node --import tsx scripts/corp-strategy-learning.mjs <first study> <new study> train|compare",
  );
  const result = learnedComparison(resolve(a), resolve(b), mode);
  console.log(
    JSON.stringify({
      model: result.modelHash,
      cross: result.cross,
      all: result.all,
    }),
  );
}
