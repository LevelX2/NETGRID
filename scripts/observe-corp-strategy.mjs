// Offline simulator only. The learned scores never go back to the planner.
// Run with node --import tsx scripts/observe-corp-strategy.mjs <study> <origin> ...
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { corpEvaluator, METHODS } from "./lib/corp-strategy-model.mjs";
import { checkHistory } from "./lib/corp-strategy-pairs.mjs";

const require = createRequire(import.meta.url);
const { simulateAiGame } = require("../packages/ai/src/simulation.ts");
const {
  evaluateDeterministicCorpStrategy: rule,
  CORP_STRATEGY_RULE,
} = require("../packages/ai/src/plans/corp-strategy-evaluation.ts");
const [path, ...ids] = process.argv.slice(2);
assert(
  path && ids.length && new Set(ids).size === ids.length,
  "corp_observation:usage",
);
const root = resolve(path);
const bytes = (name) => readFileSync(join(root, name));
const data = (name) => JSON.parse(bytes(name));
const hash = (b) => createHash("sha256").update(b).digest("hex");
const digest = (x) => hash(JSON.stringify(x));
const series = data("Serie.json");
const manifest = hash(bytes("Serie.json"));
const model = bytes("model/estimators.json");
const modelHash = hash(model);
const bundle = JSON.parse(model);
assert.equal(data("model/validation.json").modelHash, modelHash);
assert.equal(bundle.rule, CORP_STRATEGY_RULE);
assert.equal(series.sampling, "role-first-v1");
assert(Object.values(series.sources).includes(bundle.manifest));
const head = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
assert.equal(head, series.head, "corp_observation:runtime");
for (const id of ids) {
  const origin = series.starts[Number(id) - 1];
  assert(
    origin?.round === 1 && String(origin.n) === id,
    "corp_observation:origin",
  );
  const tag = "G" + id.padStart(3, "0");
  const bytesR = bytes(tag + "R.json.gz");
  const { sha, ...meta } = data(tag + "R.json");
  assert.equal(sha, hash(bytesR));
  const original = JSON.parse(gunzipSync(bytesR));
  assert.deepEqual(original.proof, meta);
  assert(
    meta.manifest === manifest &&
      meta.matchId === origin.matchId &&
      meta.mode === "R",
  );
  checkHistory(original);
  const score = corpEvaluator(
    bundle.models[origin.corp + "/" + origin.runner].estimator,
    rule,
  );
  const windows = original.main.filter((w) => w.block === null);
  const records = [];
  let actions = 0,
    capture;
  const start = performance.now();
  const sim = simulateAiGame({
    ...original.config,
    corpStrategyExperiment: {
      mode: "evaluate",
      evaluate(x) {
        const w = windows[records.length];
        assert(
          w && w.i === actions && Object.isFrozen(x),
          "corp_observation:window",
        );
        assert.equal(digest(x), digest(w.x));
        const since = performance.now();
        const scores = score(x);
        const ms = performance.now() - since;
        const reference = w.choice.reference;
        const recommended = Object.fromEntries(
          METHODS.map((m) => {
            const best = Math.max(...scores[m]);
            return [
              m,
              scores[m][reference] === best
                ? reference
                : scores[m].indexOf(best),
            ];
          }),
        );
        records.push({ index: w.i, reference, recommended, scores, ms });
        // A tie is the simulator's explicit no-op, even for inconsistent
        // recommendations. Missing or invalid model data throws above.
        return x.alternatives.map(() => 0);
      },
    },
    corpStrategyCapture(b) {
      assert(!capture);
      capture = b;
    },
    diagnosticAppliedActionCapture(c) {
      assert.equal(c.actionIndex, actions);
      assert(!c.decision.fallbackUsed && !c.decision.timeoutUsed);
      assert.equal(digest(c.application), digest(original.commands[actions]));
      const entry = original.entries[actions];
      assert.equal(
        digest(c.decision.decisionDebug?.planFirstDecision ?? null),
        digest(entry.plan),
      );
      if (entry.before) {
        assert.equal(digest(c.stateBefore), entry.before.position);
        assert.equal(digest(c.input), entry.before.input);
      }
      actions++;
    },
  });
  const seconds = (performance.now() - start) / 1000;
  assert.equal(actions, meta.actions);
  assert.equal(records.length, meta.free);
  assert.equal(capture.windows.length, original.probes.length);
  for (const [i, w] of capture.windows.entries()) {
    const prev = original.probes[i];
    assert.equal(w.index, prev.i);
    assert.equal(
      digest(w.domain ?? null),
      digest(prev.domain ?? null),
      "corp_observation:plan",
    );
  }
  assert.equal(sim.finalStateHash, meta.hash);
  assert.equal(sim.winner, meta.winner);
  assert(sim.replayOk !== false && !sim.errors.length && !sim.replayErrors.length);
  assert.deepEqual(
    sim.actionSequence.map((e) => e.stateHashAfter),
    original.hashes,
  );
  const receipt = {
    manifest,
    head,
    modelHash,
    n: origin.n,
    hash: meta.hash,
    actions,
    seconds,
    records,
  };
  writeFileSync(join(root, tag + "S.json"), JSON.stringify(receipt) + "\n", {
    flag: "wx",
  });
  console.log(tag, "matched", actions, records.length);
}
