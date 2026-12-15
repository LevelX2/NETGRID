// Offline only. Run against a sealed private study, never against a public replay.
// See docs/architecture/ai/learned-evaluation.md#3-trainingsdaten.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { inspectCorpWindows } from "./lib/corp-strategy-inspection.mjs";
import {
  candidates,
  checkHistory,
  compareCorpBranches,
  verifyControl,
  familyFolds,
} from "./lib/corp-strategy-pairs.mjs";

const sha = (s) => createHash("sha256").update(s).digest("hex");
const tag = (n, k) => "G" + String(n).padStart(3, "0") + k;
const lines = (items) =>
  items.map((row) => JSON.stringify(row) + "\n").join("");
const stableSets = [
  "originalset-v1",
  "classic",
  "proteus",
  "chrysalid-matrix",
  "repeat-intrusion-patterns",
];

export function validationSource(root) {
  const bytes = (f) => readFileSync(join(root, f));
  const dir = join(root, "pruefung");
  const v = JSON.parse(readFileSync(join(dir, "Pruefstand.json")));
  assert.match(v.head, /^[a-f0-9]{40}$/);
  assert.equal(v.manifest, sha(bytes("Serie.json")));
  assert.equal(v.model, sha(bytes("Modell.json")));
  assert.equal(v.freeze, sha(bytes("Festlegung.json")));
  for (const file of ["pruefen.cjs", "wiederholen.cjs"])
    assert.equal(v.sources[file], sha(readFileSync(join(dir, file))));
  return { dir, head: v.head };
}

function openSeries(root, validation) {
  const bytes = (f) => readFileSync(join(root, f));
  const json = (f) => JSON.parse(bytes(f));
  const series = json("Serie.json"),
    manifest = sha(bytes("Serie.json"));
  const { starts, sources, ids } = series;
  const { head, dir } = validation
    ? validationSource(root)
    : { head: series.head, dir: root };
  const replay = (f) => readFileSync(join(dir, f));
  const sampling = series.sampling;
  assert(
    sampling === undefined ||
      sampling === "role-first-v1" ||
      sampling === "tasks-v1",
    "corp_training:series_sampling",
  );
  const tasks = sampling === "tasks-v1";
  const count = tasks ? 320 : sampling === "role-first-v1" ? 80 : 200;
  assert.equal(starts.length, count);
  assert.equal(ids.length, tasks ? 12 : 8);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(starts.map((g) => g.matchId)).size, count);
  assert.equal(new Set(starts.map((g) => g.seed)).size, count);
  assert(/^[a-f0-9]{40}$/.test(head));
  for (const [name, hash] of Object.entries(sources))
    assert.equal(sha(bytes(name)), hash, "corp_training:source:" + name);
  function requiredSource(suffix) {
    const files = Object.keys(sources).filter((f) => f.endsWith(suffix));
    assert.equal(files.length, 1, "corp_training:source:" + suffix);
    return files[0];
  }
  const pilot = json(requiredSource("/pilot.json"));
  const comparison = json(requiredSource("/Vergleich.json"));
  for (const f of [
    "spiel.cjs",
    "Versuchsplan.md",
    "start.cjs",
    "auswahl.cjs",
    "/familien.csv",
  ])
    requiredSource(f);
  const blocked = [...pilot.games, ...pilot.reserve, ...comparison.starts];
  assert.equal(blocked.length, 240);
  if (sampling === "role-first-v1") {
    const previous = json(requiredSource("/Serie.json"));
    requiredSource("/Corporation-Lernpaare.zip");
    assert.equal(previous.starts.length, 200);
    blocked.push(...previous.starts);
  }
  const pairs = pilot.games.slice(0, 8);
  if (tasks) {
    for (const [suffix, expected] of [
      ["corp-trainingspaare-20261215/Serie.json", 200],
      ["corp-lernvergleich-20261215/Serie.json", 80],
    ]) {
      const previous = json(requiredSource(suffix));
      assert.equal(previous.starts.length, expected);
      blocked.push(...previous.starts);
    }
    pairs.push(
      ...pilot.reserve.filter((g) => g.corp.startsWith("V")).slice(0, 4),
    );
    assert.equal(new Set(pairs.map((g) => g.corp + "/" + g.runner)).size, 12);
  }
  const snapshots = new Set(),
    families = new Map();
  for (const [index, g] of starts.entries()) {
    assert.equal(g.n, index + 1);
    assert(
      !blocked.some((a) => a.seed === g.seed || a.matchId === g.matchId),
      "corp_training:reserved_start",
    );
    assert.equal(g.simulationRngSeed, g.seed + ":sim-rng");
    const pair = ids.indexOf(g.id);
    const validation = tasks && index >= 240;
    if (tasks) {
      assert.equal(g.stage, validation ? "validation" : "train");
      assert.equal(pair >= 8, validation);
      assert.equal(
        g.round,
        1 +
          Math.floor((validation ? index - 240 : index) / (validation ? 4 : 8)),
      );
      assert.equal(
        pair,
        (validation ? 8 : 0) + ((index + g.round - 1) % (validation ? 4 : 8)),
      );
    }
    assert(
      pair >= 0 &&
        g.corp === pairs[pair].corp &&
        g.runner === pairs[pair].runner,
      "corp_training:pairing",
    );
    for (const side of ["corp", "runner"]) {
      const key = g[side],
        deck = pilot.snapshots[key],
        info = pilot.summary[key];
      const pattern = validation
        ? side === "corp"
          ? /^V[12]$/
          : /^W[12]$/
        : side === "corp"
          ? /^C[1-4]$/
          : /^R[1-4]$/;
      assert(pattern.test(key));
      assert.equal(deck.side, side);
      assert.equal(deck.deckHash, info.hash);
      assert.equal(deck.sourceDeckId, info.id);
      assert.equal(
        Object.values(info.setCounts).reduce((a, b) => a + b, 0),
        info.cards,
      );
      assert(
        Object.keys(info.setCounts).every((s) => stableSets.includes(s)),
        "corp_training:card_set",
      );
      snapshots.add(deck.deckHash);
      families.set(deck.sourceDeckId, key);
    }
  }
  assert.equal(snapshots.size, ids.length);
  assert.equal(families.size, ids.length);
  for (const [j, id] of ids.entries())
    assert.equal(
      starts.filter((g) => g.id === id).length,
      tasks ? (j < 8 ? 30 : 20) : count / 8,
    );
  const names = json("Kennungen.json");
  assert.deepEqual(names.ids, ids);
  assert.equal(names.job, series.job);
  function load(g, k, technical, expectedTarget) {
    const name = tag(g.n, k),
      buffer = replay(name + ".json.gz");
    const {
      sha: signature,
      checked,
      target,
      ...meta
    } = JSON.parse(replay(name + ".json"));
    assert.equal(sha(buffer), signature, "corp_training:file:" + name);
    const v = JSON.parse(gunzipSync(buffer));
    assert.deepEqual(v.proof, meta);
    assert.equal(meta.manifest, manifest);
    assert.equal(meta.head, head);
    assert.equal(meta.mode, k);
    for (const [field, value] of Object.entries(g))
      assert.equal(meta[field], value, "corp_training:origin:" + field);
    const { seed, simulationRngSeed, matchId } = g;
    assert.deepEqual(v.config, {
      ...pilot.defaults,
      seed,
      simulationRngSeed,
      matchId,
      deckSnapshots: {
        corp: pilot.snapshots[g.corp],
        runner: pilot.snapshots[g.runner],
      },
    });
    if (k !== "R") {
      assert(checked === true && expectedTarget);
      assert.deepEqual(target, expectedTarget, "corp_training:wrong_target");
    }
    checkHistory(v);
    if (technical) {
      const receipt = JSON.parse(replay("Engine-" + name + ".json"));
      assert.equal(receipt.head, head);
      assert.equal(receipt.signature, signature);
      assert.equal(receipt.hash, meta.hash);
      assert.deepEqual(
        receipt.before,
        v.main.filter((w) => w.block === null).map((w) => w.i),
      );
      assert.equal(
        Object.values(receipt.types).reduce((a, b) => a + b, 0),
        meta.actions,
      );
    }
    return v;
  }
  return { starts, manifest, load, head, sampling, dir };
}

function eventSummary(v, start) {
  const events = v.proof.events.filter((e) => e.i >= start),
    scores = events.filter((e) => e.type === "score_agenda");
  const steals = events.filter((e) => e.type === "steal_agenda");
  const central = steals.filter(
    (e) =>
      ["hq", "rd", "archives"].includes(e.zone.zone) ||
      ["hq", "rd", "archives"].includes(e.server),
  );
  return {
    scores: scores.length,
    firstScore: scores[0]?.turn ?? null,
    stolen: steals.length,
    central: central.length,
  };
}

function route(v, t) {
  const w = v.main.find((q) => q.i === t.i),
    c = w.choice,
    j = c.selected;
  const b = c.bindings[j],
    o = c.options[j],
    e = v.entries[t.i];
  const link = v.proof.links.find((q) => q.from === t.i);
  const next = v.main.find((q) => q.i > t.i),
    within = next && next.turn <= w.turn + 2;
  const following =
    within && next.resolution.kind === "plan" ? v.entries[next.i].plan : null;
  const third =
    following !== null &&
    ![c.bindings[t.r].root, c.bindings[t.j].root].includes(
      following.rootPlanInstanceId,
    );
  return {
    ...eventSummary(v, t.i),
    turn: w.turn,
    role: o.role,
    provider: o.provider,
    site: o.site,
    use: o.investment,
    immediate: o.immediate,
    remainingCredits: e.cash,
    remainingClicks: e.clicks,
    observedCreditChange: e.cash - w.x.context.position.corpCredits,
    sourcePlan: b.root,
    executor: b.plan,
    candidate: b.candidate,
    action: e.action,
    need: b.need,
    step: w.resolution.stepId,
    transition: link?.event ?? null,
    next: next
      ? {
          index: next.i,
          turn: next.turn,
          role: next.role ?? null,
          action: v.entries[next.i].type,
          third,
        }
      : null,
    horizon: !next
      ? "game_end"
      : !within
        ? "horizon"
        : next.resolution.kind !== "plan"
          ? "engine"
          : following.rootPlanInstanceId === b.root
            ? "same"
            : "new",
  };
}
function outcome(v) {
  const p = v.proof;
  return {
    winner: p.winner,
    points: p.points,
    terminal: p.terminal,
    hash: p.hash,
    actions: p.actions,
    turns: p.turns,
    main: p.windows,
    free: p.free,
    seconds: p.seconds,
    events: p.eventCount,
    links: p.links.length,
    ...eventSummary(v, 0),
  };
}
function category(w, t) {
  const pair = [w.choice.options[t.r], w.choice.options[t.j]];
  const center = (o) => o.role === "defense" && ["hq", "rd"].includes(o.site);
  const fort = (o) =>
    ["score", "remote"].includes(o.role) && ["new", "remote"].includes(o.site);
  // A site match alone is descriptive, not a proven threat.
  if (pair.some(center) && pair.some(fort)) {
    const d = pair.find(center);
    return d.defense?.pressure && d.defense.pressure !== "none"
      ? "central_pressure_vs_fort"
      : "central_site_vs_fort";
  }
  return "other";
}
export function exportStudy(root, technicalOnly = false, validation = false) {
  const { starts, manifest, load, head, sampling, dir } = openSeries(
    root,
    validation,
  );
  const groups = [],
    examples = [],
    features = [],
    labels = [],
    audit = [],
    decisions = [],
    mapping = [],
    controls = [];
  let freeCount = 0;
  const tasks = sampling === "tasks-v1";
  assert(!validation || (tasks && !technicalOnly));
  if (validation) {
    const seal = JSON.parse(readFileSync(join(root, "Festlegung.json")));
    assert.equal(seal.manifest, manifest);
    assert.equal(seal.model, sha(readFileSync(join(root, "Modell.json"))));
  }
  for (const g of starts) {
    if (tasks && g.stage !== (validation ? "validation" : "train")) continue;
    const { n, corp, runner, id: pairing } = g,
      origin = g.matchId;
    const r = load(g, "R", !technicalOnly);
    const draw = candidates(g, r.main, sampling);
    assert.deepEqual(draw, r.proof.pick, "corp_training:changed_draw");
    const t = draw.chosen;
    const row = { n, origin, corp, runner, pairing, draw, R: outcome(r) };
    if (tasks) row.inspection = inspectCorpWindows([r], sampling);
    audit.push(row);
    groups.push({ origin, corp, runner, pairing });
    for (const w of r.main.filter((w) => w.block === null)) {
      mapping.push({
        origin,
        decision: freeCount,
        index: w.i,
        turn: w.turn,
        version: w.choice.version,
      });
      decisions.push(w.x);
      freeCount++;
    }
    if (!t) {
      assert(
        !existsSync(join(dir, tag(n, "A") + ".json")),
        "corp_training:unassigned",
      );
      row.status = "no_pair";
      continue;
    }
    const technical = !validation && controls.length < 10;
    if (technical) {
      const ref = technicalOnly ? load(g, "R", true) : r;
      const control = load(g, "K", true, t);
      verifyControl(ref, control);
      row.K = outcome(control);
      controls.push(n);
    }
    const a = load(g, "A", true, t);
    const result = compareCorpBranches(r, a, sampling);
    const w = r.main.find((w) => w.i === t.i);
    const ref = route(r, t),
      other = route(a, t);
    Object.assign(row, {
      status: result.status,
      firstDifferentCommand: result.firstDifferentCommand,
      category: category(w, t),
      A: outcome(a),
      reference: ref,
      alternative: other,
      checkpoint: r.entries[t.i].before,
    });
    if (result.label !== null) {
      row.example = labels.length;
      examples.push(origin);
      features.push(w.x);
      labels.push(result.label);
    }
    if (technicalOnly && controls.length === 10) break;
  }
  assert.equal(controls.length, validation ? 0 : 10);
  assert.equal(features.length, labels.length);
  function summarize(origins) {
    const prefix = audit.slice(0, origins);
    const targets = prefix
      .filter((row) => row.example != null)
      .map((row) => labels[row.example]);
    return {
      schema: "corp-training-pairs-v1",
      ...(sampling ? { sampling } : {}),
      ...(tasks ? { stage: validation ? "validation" : "train" } : {}),
      head,
      manifest,
      controls,
      starts: prefix.length,
      free: prefix.reduce((n, row) => n + row.R.free, 0),
      branches: prefix.filter((r) => r.A).length,
      examples: targets.length,
      positive: targets.filter((x) => x.value === 1).length,
      negative: targets.filter((x) => x.value === -1).length,
      tied: targets.filter((x) => x.value === 0).length,
    };
  }
  const summary = summarize(audit.length);
  assert.equal(summary.free, freeCount);
  assert.equal(summary.examples, labels.length);
  const output = {};
  if (technicalOnly) output["Abnahme.json"] = JSON.stringify(summary, null, 2);
  else {
    const verified = JSON.parse(readFileSync(join(root, "Abnahme.json")));
    assert.equal(verified.manifest, manifest);
    if (!validation)
      assert.deepEqual(
        verified,
        summarize(controls.at(-1)),
        "corp_training:changed_acceptance",
      );
    const folds = validation ? [] : familyFolds(groups, examples);
    assert.equal(folds.length, validation ? 0 : 8);
    assert.equal(
      folds.reduce((n, f) => n + f.validation.length, 0),
      validation ? 0 : labels.length,
    );
    Object.assign(output, {
      "inputs.jsonl": lines(features),
      "targets.jsonl": lines(labels),
      "folds.json": JSON.stringify(folds, null, 2),
      "observations.jsonl": lines(decisions),
      "mapping.jsonl": lines(mapping),
      "audit.jsonl": lines(audit),
      "summary.json": JSON.stringify(summary, null, 2),
    });
  }
  // Verify everything before opening an output. A repeat is a byte comparison.
  const dest = technicalOnly
    ? root
    : join(root, validation ? "validation" : "dataset");
  mkdirSync(dest, { recursive: true });
  for (const [f, s] of Object.entries(output)) {
    const path = join(dest, f);
    if (existsSync(path))
      assert.equal(
        sha(readFileSync(path)),
        sha(s),
        "corp_training:changed_output:" + f,
      );
    else writeFileSync(path, s, { flag: "wx" });
  }
  return summary;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [dir, mode, ...extra] = process.argv.slice(2);
  assert(
    dir &&
      ["verify-ten", "export", "export-validation"].includes(mode) &&
      !extra.length,
    "usage: node scripts/export-corp-strategy-training.mjs <study> verify-ten|export|export-validation",
  );
  console.log(
    JSON.stringify(
      exportStudy(
        resolve(dir),
        mode === "verify-ten",
        mode === "export-validation",
      ),
    ),
  );
}
