import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { design, hash, prepare } from "../corp-paired-decks.mts";
import { paired, play, type Mode } from "./fenster.mts";

const folder = "docs/Berichte/Projekt-Meister/B2.1/Fenster";
const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", windowsHide: true }).trim();
const version = git("rev-parse", "HEAD");
function clean() {
  assert.equal(git("status", "--porcelain"), "");
  assert.equal(git("rev-parse", "HEAD"), version);
}
function freeze(salt: string) {
  const starts = design().starts.filter((x) => x.phase === "training");
  const seen = new Set<string>();
  const deals = starts
    .filter((s) => {
      const k = s.corp + "/" + s.runner;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map(({ corp, runner }, i) => {
      const id = "meister-fenster-" + String(i + 1).padStart(2, "0");
      const phases: Mode[] = ["standard", "maestro", "trial"];
      return {
        id,
        corp,
        runner,
        corpHash: prepare(corp).snapshot.deckHash,
        runnerHash: prepare(runner).snapshot.deckHash,
        seed: hash([salt, id, "game"]),
        simulationRngSeed: hash([salt, id, "decision"]),
        order: phases.slice(i % 3).concat(phases.slice(0, i % 3)),
      };
    });
  assert.equal(deals.length, 32);
  assert.equal(new Set(deals.map((d) => d.seed)).size, 32);
  assert.equal(new Set(deals.map((d) => d.simulationRngSeed)).size, 32);
  assert.equal(new Set(deals.map((d) => d.corp)).size, 8);
  assert.equal(new Set(deals.map((d) => d.runner)).size, 4);
  return { version, salt, deals };
}
const save = (name: string, x: unknown) =>
  writeFileSync(join(folder, name + ".json"), JSON.stringify(x), {
    flag: "wx",
  });
const read = (name: string) =>
  JSON.parse(readFileSync(join(folder, name + ".json"), "utf8"));
const key = process.argv[2]!;
clean();
if (key === "plan") {
  const spec = freeze(randomUUID());
  const digest = hash(spec);
  mkdirSync(folder, { recursive: true });
  save("Starts", { ...spec, digest });
  console.log(digest, version, spec.deals.length);
} else {
  const { digest, ...spec } = read("Starts");
  assert.equal(hash(spec), digest);
  const plan = freeze(spec.salt);
  assert.deepEqual(plan, spec);
  const run = (d: (typeof plan.deals)[number], load: boolean) => {
    const { order, ...start } = d;
    const byMode = new Map<Mode, ReturnType<typeof play>>();
    for (const mode of order) {
      const key = d.id + "-" + mode;
      if (!load) {
        const game = play(start, mode);
        clean();
        save(key, { digest, game, proof: hash(game) });
      }
      const r = read(key);
      assert.equal(r.proof, hash(r.game));
      assert.equal(r.digest, digest);
      assert.deepEqual(r.game.start, start);
      assert.equal(r.game.mode, mode);
      assert(
        r.game.result.replay &&
          r.game.result.actions === r.game.audit.steps.length,
      );
      assert(
        r.game.result.kind === "game_result" || r.game.result.actions === 600,
      );
      byMode.set(mode, r.game);
    }
    const old = byMode.get("standard")!,
      h = byMode.get("maestro")!,
      trial = byMode.get("trial")!;
    const at = paired(h, trial);
    return {
      id: d.id,
      corp: d.corp,
      runner: d.runner,
      old: old.result,
      h: h.result,
      trial: trial.result,
      at,
      changes: trial.hits.length,
      sameOld: hash(old.audit.steps) === hash(h.audit.steps),
    };
  };
  if (key === "report") {
    const rows = plan.deals.map((d) => run(d, true));
    const complete = rows.filter((r) =>
      [r.old, r.h, r.trial].every((g) => g.kind === "game_result"),
    );
    const totals = (["old", "h", "trial"] as const).map((mode) => ({
      mode,
      games: complete.length,
      wins: complete.filter((r) => r[mode].winner === "corp").length,
      points: complete.reduce((n, r) => n + r[mode].points.corp, 0),
      runner: complete.reduce((n, r) => n + r[mode].points.runner, 0),
      seconds: rows.reduce((n, r) => n + r[mode].elapsed / 1000, 0),
    }));
    const summary = {
      digest,
      version,
      totals,
      hits: rows
        .filter((r) => r.at !== null)
        .map((r) => [r.id, r.at, r.changes]),
      identicalOld: rows.filter((r) => r.sameOld).length,
      incomplete: rows.filter((r) => !complete.includes(r)).map((r) => r.id),
    };
    save("Vergleich", { summary, rows });
    console.log(summary);
  } else {
    const deal = plan.deals.find((d) => d.id === "meister-fenster-" + key);
    assert(deal);
    const r = run(deal, false);
    console.log(key, r.at, r.old.winner, r.h.winner, r.trial.winner);
  }
}
