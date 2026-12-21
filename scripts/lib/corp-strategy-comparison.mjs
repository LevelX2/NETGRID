import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { METHODS } from "./corp-strategy-model.mjs";
export function pairedResult(scores, i, j, regular, other) {
  assert(
    Number.isSafeInteger(i) &&
      Number.isSafeInteger(j) &&
      i !== j &&
      Number.isFinite(scores[i]) &&
      Number.isFinite(scores[j]),
    "corp_model:pair_scores",
  );
  assert([regular, other].every((v) => v === 0 || v === 1));
  const delta = scores[j] - scores[i],
    change = delta > 0;
  return {
    delta,
    change,
    win: change ? other : regular,
    error2: (delta - (other - regular)) ** 2,
  };
}
export function verifySplit(series) {
  assert.equal(series.sampling, "tasks-v1");
  const starts = series.starts;
  assert.equal(starts.length, 320);
  for (const name of ["matchId", "seed", "simulationRngSeed"])
    assert.equal(
      new Set(starts.map((g) => g[name])).size,
      starts.length,
      "corp_tasks:origin",
    );
  starts.forEach((g, i) => {
    const train = i < 240;
    assert.equal(g.n, i + 1);
    assert.equal(g.stage, train ? "train" : "validation");
    assert(
      (train ? /^C[1-4]$/ : /^V[12]$/).test(g.corp) &&
        (train ? /^R[1-4]$/ : /^W[12]$/).test(g.runner),
      "corp_tasks:family",
    );
  });
}

export function compareTasks(validation, predictions) {
  const selected = predictions.filter((x) => x.pair !== null);
  assert.equal(selected.length, validation.used.length);
  const results = validation.used.map((g, i) => {
    const item = selected[i],
      t = g.draw.chosen;
    const input = validation.samples[i].input;
    assert(
      item.n === g.n &&
        item.index === t.i &&
        item.ref === t.r &&
        item.pair === t.j &&
        item.input ===
          createHash("sha256").update(JSON.stringify(input)).digest("hex"),
      "corp_tasks:changed_target",
    );
    const ref = Number(g.R.winner === "corp"),
      alt = Number(g.A.winner === "corp");
    const roles = [t.r, t.j].map((k) => input.alternatives[k].role);
    assert.notEqual(roles[0], roles[1]);
    return {
      n: g.n,
      corp: g.corp,
      runner: g.runner,
      kind: t.key,
      roles,
      ref,
      alt,
      results: Object.fromEntries(
        METHODS.map((m) => [
          m,
          pairedResult(item.scores[m], t.r, t.j, ref, alt),
        ]),
      ),
    };
  });
  const group = (name, value) =>
    summarize(results.filter((g) => g[name] === value));
  const runners = Object.fromEntries(
    ["W1", "W2"].map((r) => [r, group("runner", r)]),
  );
  const all = summarize(results);
  const recommended = METHODS.filter(
    (m) =>
      all.byMethod[m].signP < 0.05 / METHODS.length &&
      Object.values(runners).every(
        (g) => g.byMethod[m].gains > g.byMethod[m].losses,
      ),
  );
  return {
    all,
    runners,
    recommended,
    corporations: Object.fromEntries(
      ["V1", "V2"].map((c) => [c, group("corp", c)]),
    ),
    deadlines: group("kind", "deadline"),
    observations: predictions.length,
    outside: Object.fromEntries(
      METHODS.map((m) => [
        m,
        selected.filter((s) => ![s.ref, s.pair].includes(s.best[m])).length,
      ]),
    ),
    results,
  };
}

// Exact two-sided sign test conditional on the number of changed outcomes.
// Games, not individual decision windows, are the units.
export function signTest(gains, losses) {
  const n = gains + losses;
  let term = 2 ** -n,
    p = term;
  for (let k = 1; k <= Math.min(gains, losses); k++) {
    term *= (n - k + 1) / k;
    p += term;
  }
  return Math.min(1, p * 2);
}
export function summarize(rows) {
  const n = rows.length;
  const wins = rows.filter((r) => r.ref).length;
  const signals = rows.filter((r) => r.ref !== r.alt).length;
  const byMethod = {};
  for (const m of METHODS) {
    const gains = rows.filter((r) => r.results[m].win > r.ref).length;
    const losses = rows.filter((r) => r.results[m].win < r.ref).length;
    const correct = rows.filter(
      (r) => r.ref !== r.alt && r.results[m].win,
    ).length;
    const chosen = wins + gains - losses;
    const mse = n
      ? rows.reduce((s, r) => s + r.results[m].error2, 0) / n
      : null;
    byMethod[m] = {
      changes: rows.filter((r) => r.results[m].change).length,
      gains,
      losses,
      correct,
      wins: chosen,
      effect: n ? (gains - losses) / n : null,
      mse,
      signP: signTest(gains, losses),
    };
  }
  return { n, wins, signals, zeroMse: n ? signals / n : null, byMethod };
}
