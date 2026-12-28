import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const root = "docs/Berichte/Projekt-Meister/B2.1";
const hash = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const { digest, ...plan } = read(join(root, "Manifest.json"));
assert.equal(hash(plan), digest);
const git = (...args) => execFileSync("git", args, { encoding: "utf8", windowsHide: true }).trim();
function check() {
  assert.equal(git("rev-parse", "HEAD"), plan.version);
  assert.equal(git("status", "--porcelain"), "");
}
check();
const keys = process.argv.slice(2);
assert(keys.length && new Set(keys).size === keys.length);
for (const key of keys) {
  const deal = plan.deals.find((d) => d.start.id === "meister-b21-" + key);
  assert(deal, key);
  const dir = join(root, key);
  mkdirSync(dir, { recursive: true });
  const input = join(dir, "Start.json");
  if (existsSync(input)) assert.deepEqual(read(input), deal);
  else writeFileSync(input, JSON.stringify(deal), { flag: "wx" });
  const order = ["standard", "maestro"];
  if (deal.first === "maestro") order.reverse();
  for (const mode of order) {
    const receipt = join(dir, mode + ".json");
    if (existsSync(receipt)) {
      const previous = read(receipt);
      assert.equal(previous.manifest, digest);
      assert.equal(previous.digest, read(join(previous.path, "Entscheidungen.json")).digest);
      continue;
    }
    check();
    const began = Date.now();
    const run = spawnSync(process.execPath, ["--import", "tsx", "scripts/corp-decision-report.mts",
      input, String(plan.maxActions), "--" + mode], {
      encoding: "utf8", windowsHide: true, timeout: plan.timeoutMs, maxBuffer: 8 * 1024 * 1024,
    });
    if (run.error || run.status !== 0) {
      const file = join(dir, mode + "-" + began + ".log");
      writeFileSync(file, [run.error, run.stdout, run.stderr].join("\n"), { flag: "wx" });
      throw new Error("Report failed " + file);
    }
    const path = relative(process.cwd(), run.stdout.trim().split(/\r?\n/).at(-1));
    assert(resolve(path).startsWith(resolve("docs/Berichte") + sep));
    const { digest: proof, ...data } = read(join(path, "Entscheidungen.json"));
    assert.equal(hash(data), proof);
    assert.equal(data.version, plan.version);
    assert.equal(data.start, deal.start.id);
    assert.equal(data.matchId, deal.start.id);
    assert.equal(data.startBinding, deal.binding);
    assert.deepEqual(data.decks, deal.deckHashes);
    assert.equal(data.standard, mode === "standard");
    assert(data.replay.baseline && data.replay.details && data.audit.steps.length === data.actions);
    assert.equal(data.limit, plan.maxActions);
    assert(data.termination === "game_result" || data.actions === plan.maxActions);
    check();
    const result = { manifest: digest, mode, path, digest: proof, actions: data.actions,
      outcome: data.termination, winner: data.result.winner, elapsedMs: Date.now() - began };
    writeFileSync(receipt, JSON.stringify(result), { flag: "wx" });
    console.log(key, mode, result.outcome, result.winner, result.actions, result.elapsedMs);
  }
}
