// node --import tsx scripts/corp-opening-study.mjs <study> train|compare
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { save } from "./corp-strategy-learning.mjs";
import {
  checkGroups,
  fitOpening,
  predictOpening,
  summarizeOpening,
} from "./lib/corp-opening-model.mjs";

const require = createRequire(import.meta.url);
const {
  observeAllocationValues,
} = require("../packages/ai/src/simulation/corp-allocation-shadow.ts");
const {
  validateCorpAllocationInput,
} = require("../packages/ai/src/plans/corp-allocation-evaluation.ts");
const {
  discretionaryOpening,
} = require("../packages/ai/src/plans/corp-opening-choice.ts");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const digest = (x) => sha(JSON.stringify(x));
const key = (g, k) => "G" + String(g.n).padStart(3, "0") + k;
export function openingStudy(dir, mode) {
  const bytes = (f) => readFileSync(join(dir, f)),
    json = (f) => JSON.parse(bytes(f));
  const series = json("Serie.json"),
    manifest = sha(bytes("Serie.json"));
  const { starts, head } = series;
  checkGroups(starts);
  const families = ["C2R2", "C2R3", "C4R1", "C4R4", "V1W1", "V1W2"];
  assert.equal(new Set(series.ids).size, families.length);
  assert.deepEqual(
    series.ids.map((id) => {
      const g = starts.find((s) => s.id === id);
      return g.corp + g.runner;
    }),
    families,
  );
  for (const [name, sum] of Object.entries(series.sources))
    assert.equal(sha(bytes(name)), sum, "opening:source:" + name);
  // Rebind the input and both commands to the recorded selection. A replay
  // from a different branch or just an offered action cannot supply a label.
  const seen = new Set();
  const selected = series.ids.flatMap((id) => {
    const g = starts.find((s) => s.id === id);
    const screen = json("Sichtung-" + g.corp + g.runner + ".json");
    assert.equal(screen.plan, series.sources["Versuchsplan.md"]);
    assert.equal(screen.screen, series.sources["sichtung.cjs"]);
    assert(screen.log.length <= 250);
    for (const [i, s] of screen.log.entries()) {
      assert.equal(s.j, i + 1);
      assert.equal(s.corp, g.corp);
      assert.equal(s.runner, g.runner);
      assert.equal(s.simulationRngSeed, s.seed + ":sim-rng");
      assert.equal(s.matchId, series.job + "-" + g.corp + g.runner + "-" + s.j);
      assert.equal(s.seed, sha("öffnung|" + s.matchId).slice(0, 32));
      assert(!seen.has(s.seed));
      seen.add(s.seed);
    }
    const matches = screen.log.filter((s) => s.status === "qualified");
    assert(
      matches.length === 6 || (matches.length < 6 && screen.log.length === 250),
    );
    return matches.map((s, i) => {
      assert.equal(s.round, i + 1);
      return {
        ...s,
        stage: s.corp.startsWith("C") ? "train" : "validation",
        id,
      };
    });
  });
  assert.equal(seen.size, series.screened);
  assert.deepEqual(
    starts,
    selected.map((s, i) => ({ ...s, n: i + 1 })),
  );
  function checked(g, k) {
    const name = key(g, k),
      file = bytes(name + ".json.gz");
    const { sha: signature, ...proof } = json(name + ".json");
    assert.equal(sha(file), signature);
    const rec = json("Engine-" + name + ".json");
    assert.equal(rec.signature, signature);
    assert.equal(rec.head, head);
    assert.equal(rec.hash, proof.hash);
    assert.deepEqual(rec.before, [3]);
    const v = JSON.parse(gunzipSync(file));
    assert.deepEqual(v.proof, proof);
    const { binding: b, input } = g.request,
      a = v.entries[3],
      d = v.decision;
    assert.equal(proof.manifest, manifest);
    assert.equal(proof.head, head);
    assert.equal(proof.n, g.n);
    assert.equal(proof.mode, k);
    assert.equal(proof.matchId, g.matchId);
    assert.equal(proof.seed, g.seed);
    assert.equal(v.config.simulationRngSeed, g.simulationRngSeed);
    assert.equal(v.config.seed, g.seed);
    const pilot = json("../phase-1-corp-abnahme-20261213/pilot.json");
    for (const side of ["corp", "runner"]) {
      assert.deepEqual(v.config.deckSnapshots[side], pilot.snapshots[g[side]]);
      for (const set of Object.keys(pilot.summary[g[side]].setCounts))
        assert(pilot.allowedSets.includes(set));
    }
    assert.equal(proof.input, digest(input));
    assert.equal(proof.termination, "game_result");
    assert(proof.replay && ["corp", "runner"].includes(proof.winner));
    assert.equal(v.hashes.at(-1), proof.hash);
    assert.equal(v.commands.length, proof.actions);
    for (const name of ["commands", "hashes", "journal", "random", "initial"])
      assert.equal(digest(v[name]), proof[name]);
    assert.equal(b.index, 3);
    assert.equal(b.version, proof.step.stateVersion);
    assert.equal(proof.step.kind, "plan");
    assert.equal(proof.step.actionId, a.action);
    assert.equal(a.type, "install_card");
    assert.equal(proof.step.planId, v.choice.bindings[v.choice.selected].plan);
    assert.equal(
      proof.step.candidateId,
      v.choice.bindings[v.choice.selected].candidate,
    );
    assert.equal(d.tasks.score.action, b.scoreAction);
    assert.equal(d.tasks.score.placement.fort, b.fort);
    assert.equal(d.project, b.project);
    assert.equal(d.need, b.need);
    assert.equal(d.tasks.score.placement.ice, b.ice);
    assert(
      d.tasks.defense.placements.some(
        (p) =>
          p.ice === b.ice &&
          p.action === b.centralAction &&
          p.fort === input.central.fort,
      ),
    );
    assert.equal(a.action, k === "R" ? b.scoreAction : b.centralAction);
    assert.equal(a.target, k === "R" ? b.fort : input.central.fort);
    assert.equal(d.reason, k === "R" ? "funded_opening" : "opening_choice");
    assert.equal(v.choice.options[v.choice.selected].provider, "defense");
    assert.equal(v.choice.bindings[v.choice.selected].action, a.action);
    if (k === "R") assert.equal(v.hashes[3], g.hash);
    return v;
  }
  function row(g) {
    const r = checked(g, "R"),
      a = checked(g, "A");
    assert.equal(r.proof.initial, a.proof.initial);
    assert.deepEqual(r.hashes.slice(0, 3), a.hashes.slice(0, 3));
    assert.deepEqual(r.commands.slice(0, 3), a.commands.slice(0, 3));
    assert.deepEqual(r.entries[3].before, a.entries[3].before);
    assert.deepEqual(r.decision.tasks, a.decision.tasks);
    assert.notEqual(r.hashes[3], a.hashes[3]);
    const reference = Number(r.proof.winner === "corp"),
      central = Number(a.proof.winner === "corp");
    return {
      input: g.request.input,
      reference,
      central,
      delta: central - reference,
    };
  }
  const train = starts.filter((s) => s.stage === "train"),
    valid = starts.filter((s) => s.stage === "validation");
  for (const g of starts)
    assert(discretionaryOpening(g.request.input), "opening:ineligible");
  for (const g of starts) validateCorpAllocationInput(g.request.input);
  const training = train.map(row);
  const model = fitOpening(training);
  const forecasts = valid.map((g) => {
    const input = g.request.input;
    const rule = observeAllocationValues(input).proposed;
    assert(rule, "opening:unknown_rule");
    return {
      n: g.n,
      input: digest(input),
      predictions: {
        rule: rule.central - rule.score,
        linear: predictOpening(model, input),
      },
    };
  });
  const split = (name, rows) => {
    save(
      dir,
      name + "-Eingaben.json",
      rows.map((r) => r.input),
    );
    save(
      dir,
      name + "-Ziele.json",
      rows.map((r) => r.delta),
    );
  };
  const seal = {
    manifest,
    head,
    model: sha(JSON.stringify(model) + "\n"),
    predictions: sha(JSON.stringify(forecasts) + "\n"),
    data: digest(training),
  };
  if (!existsSync(join(dir, "Festlegung.json"))) {
    assert.equal(mode, "train");
    for (const g of valid)
      for (const k of ["R", "A"])
        for (const suffix of [".json", ".json.gz"])
          assert(
            !existsSync(join(dir, key(g, k) + suffix)),
            "opening:late_freeze",
          );
  }
  if (mode === "compare") {
    assert.deepEqual(json("Festlegung.json"), seal);
    assert.equal(sha(bytes("Prognosen.json")), seal.predictions);
    assert.equal(sha(bytes("Modell.json")), seal.model);
  } else {
    assert.equal(mode, "train");
    split("Training", training);
    save(dir, "Modell.json", model);
    save(dir, "Prognosen.json", forecasts);
    save(dir, "Festlegung.json", seal);
    return seal;
  }
  const validation = valid.map(row);
  split("Pruefung", validation);
  const checkedRows = validation.map(({ input, ...r }, i) => ({
    ...forecasts[i],
    ...r,
    runner: valid[i].runner,
  }));
  function summary(rows) {
    return {
      n: rows.length,
      reference: rows.reduce((s, r) => s + r.reference, 0),
      central: rows.reduce((s, r) => s + r.central, 0),
      changed: rows.filter((r) => r.delta !== 0).length,
      rule: summarizeOpening(rows, "rule"),
      linear: summarizeOpening(rows, "linear"),
    };
  }
  const result = {
    ...seal,
    training: training.map((r) => r.delta),
    all: summary(checkedRows),
    runners: Object.fromEntries(
      [...new Set(valid.map((g) => g.runner))].map((k) => [
        k,
        summary(checkedRows.filter((r) => r.runner === k)),
      ]),
    ),
    rows: checkedRows,
  };
  save(dir, "Vergleich.json", result);
  return result.all;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [root, mode, ...extra] = process.argv.slice(2);
  assert(root && ["train", "compare"].includes(mode) && !extra.length);
  console.log(JSON.stringify(openingStudy(resolve(root), mode)));
}
