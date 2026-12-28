import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { design, hash, prepare } from "../corp-paired-decks.mts";

const folder = "docs/Berichte/Projekt-Meister/B2.1";
const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", windowsHide: true }).trim();
assert.equal(git("status", "--porcelain"), "", "freeze a clean tree");
const version = git("rev-parse", "HEAD");
const salt = randomUUID();
const pool = design().starts.filter((s) => s.phase === "training");
const deals = pool.slice(0, 81).map(({ corp, runner }, i) => {
  const id = "meister-b21-" + (i === 80 ? "pilot" : String(i + 1).padStart(3, "0"));
  const start = {
    id, corp, runner,
    seed: hash([salt, "game", id]),
    simulationRngSeed: hash([salt, "decision", id]),
  };
  const snapshots = { corp: prepare(corp).snapshot, runner: prepare(runner).snapshot };
  const deckHashes = { corp: snapshots.corp.deckHash, runner: snapshots.runner.deckHash };
  const binding = hash([start.seed, start.simulationRngSeed, deckHashes.corp, deckHashes.runner]);
  return {
    start, deckHashes, binding,
    first: (Math.floor(i / 4) + Math.floor(i / 8)) % 2 ? "maestro" : "standard",
    pilot: i === 80,
  };
});
const measured = deals.filter((d) => !d.pilot);
assert.equal(measured.length, 80);
assert.equal(new Set(deals.map((d) => d.binding)).size, 81);
for (const side of ["corp", "runner"] as const) {
  const ids = new Set(measured.map((d) => d.start[side]));
  assert.equal(ids.size, side === "corp" ? 8 : 4);
  for (const id of ids) {
    const group = measured.filter((d) => d.start[side] === id);
    assert.equal(group.length, 80 / ids.size);
    assert.equal(group.filter((d) => d.first === "standard").length, group.length / 2);
  }
}
const counts = new Map<string, number>();
for (const { binding, start, deckHashes } of deals) {
  assert(binding && deckHashes.corp && deckHashes.runner);
  if (start.id.endsWith("pilot")) continue;
  const key = start.corp + "/" + start.runner;
  counts.set(key, (counts.get(key) ?? 0) + 1);
}
assert.equal(counts.size, 32);
assert([...counts.values()].every((n) => n === 2 || n === 3));
const decks = Object.fromEntries([...new Set(measured.flatMap((d) => [d.start.corp, d.start.runner]))]
  .map((id) => [id, prepare(id).snapshot]));
const manifest = {
  version, salt, maxActions: 600, timeoutMs: 1800000,
  rules: "unlimited", agendaPointsToWin: 7, difficulty: "hard",
  decks, deals,
};
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, "Manifest.json"), JSON.stringify({ ...manifest, digest: hash(manifest) }, null, 2), { flag: "wx" });
console.log(version, hash(manifest), measured.length, counts.size);
