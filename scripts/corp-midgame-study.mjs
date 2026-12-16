// node scripts/corp-midgame-study.mjs <study> train|compare
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { checkGroups } from "./lib/corp-opening-model.mjs";
import * as midgame from "./lib/corp-midgame-model.mjs";
import * as abilities from "./lib/corp-ability-model.mjs";
import { writeFileSync } from "node:fs";
function save(dir, key, payload) {
  const path = join(dir, key),
    body = JSON.stringify(payload) + "\n";
  if (existsSync(path)) assert.equal(sha(readFileSync(path)), sha(body));
  else writeFileSync(path, body, { flag: "wx" });
}
const sha = (x) => createHash("sha256").update(x).digest("hex");
const digest = (x) => sha(JSON.stringify(x));
export function contrast(g, pairs) {
  const index = pairs
    .filter((k) => k.startsWith(g.corp[0]))
    .indexOf(g.corp + g.runner);
  assert(index >= 0 && Number.isSafeInteger(g.round) && g.round > 0);
  return (g.round + index) % 2 ? "between" : "within";
}
export function sample(seed, windows, preferred) {
  const rows = [];
  for (const w of windows) {
    if (w.block !== null) continue;
    const { reference: r, options, bindings } = w.choice;
    assert.equal(r, w.choice.selected);
    const features = w.x.portfolio
      ? abilities.vectors(w.x).map((v) => JSON.stringify(v))
      : undefined;
    if (features) assert(["between", "within"].includes(preferred));
    for (let j = 0; j < options.length; j++) {
      if (j === r || (features && features[j] === features[r])) continue;
      assert.notEqual(bindings[r].action, bindings[j].action);
      const duel = [options[r].role, options[j].role].sort().join("/");
      const p = w.x.context.position;
      const priority = [
        ...(w.x.portfolio
          ? [
              Number(
                (options[r].role === options[j].role) ===
                  (preferred === "within"),
              ),
              Number(
                [options[r], options[j]].some(
                  (o) => o.outlook?.unlocked?.length > 0,
                ),
              ),
              Number(
                [options[r], options[j]].some(
                  (o) => o.outlook?.steps.length >= 3,
                ),
              ),
              Number(!!options[r].liquidation || !!options[j].liquidation),
              Number(!!bindings[j].alternativeSite),
              Number(!!bindings[j].additionalDefense),
              Number(
                !!options[j].creditUse?.closes ||
                  !!options[r].creditUse?.closes,
              ),
            ]
          : []),
        ...(options[r].abilities
          ? [
              Number(
                JSON.stringify(options[r].abilities) !==
                  JSON.stringify(options[j].abilities),
              ),
            ]
          : []),
        Number(new Set(options.map((o) => o.role)).size >= 3),
        Number(duel === "defense/score"),
        Number(p.visibleBreakers > 0),
        Number(p.clicks === 1),
      ].join("");
      rows.push({
        i: w.i,
        j,
        r,
        duel,
        priority,
        draw: sha(seed + "|" + w.i + "|" + j),
      });
    }
  }
  rows.sort(
    (a, b) =>
      b.priority.localeCompare(a.priority) || a.draw.localeCompare(b.draw),
  );
  return { chosen: rows[0] ?? null, count: rows.length };
}
export function midgameStudy(dir, mode) {
  const bytes = (f) => readFileSync(join(dir, f)),
    data = (f) => JSON.parse(bytes(f)),
    has = (f) => existsSync(join(dir, f));
  const { head, starts, sources, featureSet } = data("Serie.json"),
    manifest = sha(bytes("Serie.json"));
  const outlook = featureSet === "corp-strategy-portfolio-v3";
  const portfolio = outlook || featureSet === "corp-strategy-portfolio-v2";
  assert(
    featureSet === undefined ||
      featureSet === "corp-midgame-abilities-v1" ||
      portfolio,
    "midgame:unknown_features",
  );
  const { train, evaluate, vectors } = featureSet ? abilities : midgame;
  const decks = data("Decks.json");
  for (const [f, v] of Object.entries(sources)) assert.equal(sha(bytes(f)), v);
  checkGroups(starts);
  const ids = new Set(starts.map((g) => g.n));
  assert.equal(ids.size, starts.length);
  const seen = new Set();
  for (const [key, d] of Object.entries(decks.snapshots)) {
    assert.equal(d.deckHash, decks.summary[key].hash);
    assert(!seen.has(d.deckHash));
    seen.add(d.deckHash);
  }
  const rows = [],
    samples = [],
    groups = [],
    excluded = [];
  function game(g, k, model) {
    const base = "G" + String(g.n).padStart(3, "0") + k;
    if (has(base + "-abbruch.json")) {
      const e = data(base + "-abbruch.json");
      assert(
        !has(base + ".json") &&
          !has(base + ".json.gz") &&
          e.head === head &&
          e.manifest === manifest &&
          e.n === g.n &&
          e.k === k &&
          e.termination === "runtime_failure" &&
          e.replay &&
          e.failures.length,
      );
      excluded.push(e);
      return null;
    }
    const compressed = bytes(base + ".json.gz"),
      meta = data(base + ".json"),
      check = data("Engine-" + base + ".json");
    const v = JSON.parse(gunzipSync(compressed));
    const { sha: signature, checked, target, ...proof } = meta;
    assert.equal(sha(compressed), signature);
    assert.deepEqual(v.proof, proof);
    assert.equal(check.signature, signature);
    assert.equal(check.head, head);
    assert.equal(check.hash, proof.hash);
    assert.equal(proof.manifest, manifest);
    assert.equal(proof.head, head);
    assert.equal(proof.mode, k);
    for (const key in g) assert.equal(proof[key], g[key]);
    for (const side of ["corp", "runner"])
      assert.deepEqual(v.config.deckSnapshots[side], decks.snapshots[g[side]]);
    assert.equal(v.config.seed, g.seed);
    assert.equal(v.config.simulationRngSeed, g.simulationRngSeed);
    for (const name of ["commands", "hashes", "initial", "journal", "random"])
      assert.equal(digest(v[name]), proof[name]);
    assert.equal(proof.termination, "game_result");
    assert(proof.replay && ["corp", "runner"].includes(proof.winner));
    assert.equal(proof.actions, v.commands.length);
    assert.equal(v.hashes.at(-1), proof.hash);
    const free = v.main.filter((w) => w.block === null);
    assert.deepEqual(
      free.map((w) => w.i),
      check.before,
    );
    assert.equal(free.length, proof.free);
    for (const w of free) {
      const c = w.choice,
        b = c.bindings[c.selected],
        a = v.entries[w.i];
      assert.equal(c.index, w.i);
      assert.equal(c.version, a.before.version);
      assert.equal(w.kind, "plan");
      assert.equal(a.side, "corp");
      assert.equal(a.action, b.action);
      assert.equal(w.resolution.candidateId, b.candidate);
      assert.equal(w.resolution.planId, b.plan);
      assert.equal(w.change, c.selected !== c.reference);
      if (!w.x) {
        assert(k === "A" && !w.change && !c.values);
        continue;
      }
      assert.equal(w.x.context.position.turnSerial, w.turn);
      assert.deepEqual(w.x.alternatives, c.options);
      assert.equal(w.x.portfolio === true, portfolio);
      assert(w.x.alternatives.every((o) => !!o.outlook === outlook));
      vectors(w.x);
      const values =
        k === "M"
          ? evaluate(model, w.x)
          : c.options.map((_, j) => Number(k === "A" && j === target.j));
      assert.deepEqual(c.values, values);
      const best = Math.max(...values);
      assert.equal(
        c.selected,
        values[c.reference] === best ? c.reference : values.indexOf(best),
      );
    }
    if (k === "R")
      assert.deepEqual(
        sample(
          g.seed,
          v.main,
          portfolio ? contrast(g, decks.pairs) : undefined,
        ),
        proof.pick,
      );
    if (k === "A") assert(checked && free.filter((w) => w.change).length === 1);
    return v;
  }
  function checkStage(stage, model) {
    for (const g of starts.filter((s) => s.stage === stage)) {
      const R = game(g, "R");
      if (!R) continue;
      const t = R.proof.pick.chosen;
      const k = stage === "train" ? "A" : "M";
      const alt = k === "M" || t ? game(g, k, model) : null;
      const changes = alt?.main.filter((w) => w.change) ?? [];
      const at = changes[0]?.i ?? null;
      const row = {
        n: g.n,
        id: g.id,
        stage,
        base: R.proof.winner,
        other: alt?.proof.winner ?? null,
        free: R.proof.free,
        actions: R.proof.actions + (alt?.proof.actions ?? 0),
        changes: changes.length,
        first: at,
        duel: k === "A" ? t?.duel : null,
      };
      rows.push(row);
      if (!alt) continue;
      const end = at ?? R.proof.actions;
      assert.deepEqual(R.config, alt.config);
      assert.equal(R.proof.initial, alt.proof.initial);
      assert.equal(
        digest(R.commands.slice(0, end)),
        digest(alt.commands.slice(0, end)),
      );
      assert.deepEqual(R.hashes.slice(0, end), alt.hashes.slice(0, end));
      if (at === null) {
        assert.equal(R.proof.hash, alt.proof.hash);
        continue;
      }
      const before = R.main.find((w) => w.i === at),
        after = changes[0];
      assert.deepEqual(before.x, after.x);
      assert.deepEqual(before.choice.bindings, after.choice.bindings);
      assert.deepEqual(R.entries[at].before, alt.entries[at].before);
      assert.equal(before.choice.reference, after.choice.reference);
      assert.notEqual(R.entries[at].action, alt.entries[at].action);
      assert.notEqual(R.hashes[at], alt.hashes[at]);
      if (k === "A") {
        assert(t && t.i === at && after.choice.selected === t.j);
        const delta =
          Number(row.other === "corp") - Number(row.base === "corp");
        samples.push({ input: before.x, left: t.j, right: t.r, delta });
        groups.push({ n: g.n, corp: g.corp, runner: g.runner, i: t.i });
      }
    }
  }
  const valid = starts.filter((s) => s.stage === "validation");
  if (!has("Festlegung.json")) {
    assert.equal(mode, "train");
    for (const g of valid)
      for (const k of ["R", "M"])
        for (const ext of [".job", ".json", ".json.gz", "-abbruch.json"])
          assert(
            !has("G" + String(g.n).padStart(3, "0") + k + ext),
            "midgame:late_freeze",
          );
  }
  checkStage("train");
  const model = train(samples);
  const seal = {
    head,
    manifest,
    model: sha(JSON.stringify(model) + "\n"),
    sampleDigest: digest(samples),
    groupDigest: digest(groups),
    exclusions: digest(excluded),
    ...(featureSet
      ? {
          featureSet,
          features: sha(
            readFileSync(
              new URL("./lib/corp-ability-model.mjs", import.meta.url),
            ),
          ),
        }
      : {}),
    evaluator: sha(
      readFileSync(new URL("./lib/corp-midgame-model.mjs", import.meta.url)),
    ),
  };
  if (mode === "train") {
    save(
      dir,
      "Training-Eingaben.json",
      samples.map(({ delta, ...x }) => x),
    );
    save(
      dir,
      "Training-Ziele.json",
      samples.map((x) => x.delta),
    );
    save(dir, "Gruppen.json", groups);
    save(dir, "Modell.json", model);
    save(dir, "Festlegung.json", seal);
    return { training: samples.length, excluded: excluded.length };
  }
  assert.equal(mode, "compare");
  assert.deepEqual(data("Festlegung.json"), seal);
  assert.equal(sha(bytes("Modell.json")), seal.model);
  assert.deepEqual(
    data("Training-Eingaben.json"),
    samples.map(({ delta, ...x }) => x),
  );
  assert.deepEqual(
    data("Training-Ziele.json"),
    samples.map((x) => x.delta),
  );
  assert.deepEqual(data("Gruppen.json"), groups);
  checkStage("validation", model);
  const paired = rows.filter((r) => r.stage === "validation" && r.other);
  const result = {
    n: paired.length,
    base: paired.filter((r) => r.base === "corp").length,
    model: paired.filter((r) => r.other === "corp").length,
    gains: paired.filter((r) => r.base !== r.other && r.other === "corp")
      .length,
    losses: paired.filter((r) => r.base !== r.other && r.base === "corp")
      .length,
  };
  save(dir, "Vergleich.json", { seal, rows, excluded, result });
  return result;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  assert.equal(process.argv.length, 4);
  console.log(midgameStudy(process.argv[2], process.argv[3]));
}
