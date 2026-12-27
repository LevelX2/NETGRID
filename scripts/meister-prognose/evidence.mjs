import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const hash = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const folder = (series) => {
  assert.match(series, /^[a-z0-9-]+$/);
  return join(process.cwd(), "docs/Berichte/Projekt-Meister/Prognose", series);
};
export const read = (file) => JSON.parse(readFileSync(file, "utf8"));

export function verifyStart(manifest, binding, start, record) {
  assert.equal(record.binding, binding, "manifest mismatch");
  assert.equal(record.start, hash(start), "start mismatch");
  const { result } = record;
  assert.equal(record.checksum, hash(result), "modified result");
  const { source, trace, controls, rows } = result;
  assert.equal(source.seed, start.seed);
  assert.equal(source.simulationRngSeed, start.simulationRngSeed);
  assert.equal(source.corpDeckHash, manifest.deckInfo[start.corp].hash);
  assert.equal(source.runnerDeckHash, manifest.deckInfo[start.runner].hash);
  assert.equal(source.formatId, manifest.settings.rulesFormatId);
  for (const key of [
    "maxActions",
    "agendaPointsToWin",
    "corpDifficulty",
    "runnerDifficulty",
  ])
    assert.equal(source[key], manifest.settings[key]);
  assert.equal(trace.replay, true);
  assert(["game_result", "action_limit"].includes(trace.termination));
  if (trace.termination === "action_limit") {
    assert.equal(trace.winner, "action_limit_reached");
    assert.equal(result.corpWin, null);
  } else {
    assert(["corp", "runner", "draw"].includes(trace.winner));
    assert.equal(
      result.corpWin,
      trace.winner === "draw" ? null : Number(trace.winner === "corp"),
    );
  }
  if (start.split === "check") {
    assert.deepEqual(
      controls.map((c) => c.mode),
      ["plain", "positions"],
    );
    assert.equal(controls[0].applied, controls[1].applied);
  }
  let turn = -1,
    index = -1;
  for (const row of rows) {
    assert.equal(row.x.length, manifest.predictors.length);
    assert(row.index > index && row.index < trace.actions);
    assert.equal(row.first, row.x[0] > turn, "first main window changed");
    assert.equal(row.open, row.reason === "open");
    assert(row.first || (row.open && row.x[0] === turn), "unbound follow-up");
    turn = row.x[0];
    index = row.index;
  }
}

export function evidence(out, step, priorStage = false) {
  const manifest = read(join(out, "manifest.json"));
  const binding = hash(manifest);
  assert.equal(
    manifest.bundle,
    hash(readFileSync(join(out, "capture.cjs"), "utf8")),
  );
  const results = join(out, "results");
  const selected = [...manifest.checks];
  if (step !== "check") {
    assert.match(step, /^(final-)?(200|500|1000)$/);
    const limit = Number(step.split("-").pop());
    const sizes = {
      train: limit * 0.5,
      validation: limit * 0.2,
      known: step.startsWith("final-") ? limit * 0.1 : 0,
      final: step.startsWith("final-") ? limit * 0.2 : 0,
    };
    for (const split of Object.keys(sizes)) {
      const members = manifest.starts
        .filter((s) => s.split === split)
        .slice(0, sizes[split]);
      assert.equal(members.length, sizes[split]);
      selected.push(...members);
    }
    const ids = new Set(selected.map((s) => s.id + ".json"));
    assert.equal(ids.size, selected.length);
    for (const name of readdirSync(results).filter((f) => f.endsWith(".json")))
      assert(
        ids.has(name) ||
          (priorStage && manifest.starts.some((s) => s.id + ".json" === name)),
        "out-of-stage record: " + name,
      );
  }
  return {
    binding,
    predictors: manifest.predictors,
    games: selected.map((start) => {
      const row = read(join(results, start.id + ".json"));
      verifyStart(manifest, binding, start, row);
      const { corpWin, rows, trace, seconds, rssKiB, turnsWithoutMain } =
        row.result;
      return {
        start: start.id,
        split: start.split,
        corp: start.corp,
        runner: start.runner,
        checksum: row.checksum,
        corpWin,
        rows,
        trace,
        seconds,
        rssKiB,
        turnsWithoutMain,
      };
    }),
  };
}
