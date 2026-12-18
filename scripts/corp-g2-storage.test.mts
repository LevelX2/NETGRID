import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { assessPilot, openG2Store, type PilotRow } from "./corp-g2-storage.mts";

const manifest = { branch: "G2", masterSeed: "binding", model: null };
function fixtures(t: { after: (callback: () => void) => void }) {
  const repo = mkdtempSync(join(tmpdir(), "g2-repo-"));
  const out = mkdtempSync(join(tmpdir(), "g2-data-"));
  t.after(() => {
    rmSync(repo, { force: true, recursive: true });
    rmSync(out, { force: true, recursive: true });
  });
  return { repo, out };
}
test("reserve, finish once, idempotent restart and verified portable restore", (t) => {
  const { repo, out } = fixtures(t);
  const a = openG2Store(out, repo, manifest);
  const x = { origin: "pilot-001", variant: "B" };
  const r = a.reserve(x, 420);
  assert.equal(a.workerSeconds(), 420);
  assert.throws(() => a.reserve(x, 420), /already_reserved_or_done/);
  const data = { winner: "runner", hash: "valid" };
  a.finish(r, { status: "completed", workerSeconds: 36, data });
  assert.equal(a.workerSeconds(), 36);
  assert.deepEqual(a.load(x)?.data, data);
  assert.throws(() => a.reserve(x, 420), /already_reserved_or_done/);
  assert.throws(
    () =>
      a.finish(r, {
        status: "completed",
        workerSeconds: 36,
        data: { winner: "corp" },
      }),
    /immutable_conflict/,
  );
  assert.throws(
    () => openG2Store(join(repo, "impossible"), repo, manifest),
    /inside_checkout/,
  );
  const second = fixtures(t);
  cpSync(join(out, "journal"), join(second.out, "journal"), {
    recursive: true,
  });
  cpSync(join(out, "payloads"), join(second.out, "payloads"), {
    recursive: true,
  });
  cpSync(join(out, "experiment.json"), join(second.out, "experiment.json"));
  const b = openG2Store(second.out, repo, manifest);
  assert.deepEqual(b.restore(), a.restore());
});
test("budget reserves unfinished and consumes full abandoned amount but allows deliberate resume", (t) => {
  const { repo, out } = fixtures(t);
  const a = openG2Store(out, repo, manifest, { workerBudgetSeconds: 1000 });
  const f = { origin: "pilot-001", variant: "counter-2" };
  const b = { origin: "pilot-002", variant: "B" };
  const r = a.reserve(f, 420);
  assert.throws(
    () =>
      openG2Store(
        out,
        repo,
        { ...manifest, model: "changed" },
        { workerBudgetSeconds: 1000 },
      ),
    /binding/,
  );
  assert.throws(
    () => a.reserve({ origin: "../private", variant: "bad" }, 1),
    /identity/,
  );
  const second = a.reserve(b, 420);
  assert.equal(a.workerSeconds(), 840);
  assert.throws(
    () => a.reserve({ origin: "pilot-003", variant: "A" }, 420),
    /budget/,
  );
  a.finish(second, { status: "timeout", workerSeconds: 420, data: null });
  a.interrupt(r);
  assert.equal(a.workerSeconds(), 840);
  assert.equal(a.load(f), null);
  const retried = a.reserve(f, 160);
  assert.equal(retried.attempt, 2);
  assert.equal(a.workerSeconds(), 1000);
  assert.throws(
    () => a.reserve({ origin: "pilot-003", variant: "B" }, 1),
    /budget/,
  );
});
test("crash after payload but before final header can complete without recomputation", (t) => {
  const { repo, out } = fixtures(t);
  const a = openG2Store(out, repo, manifest);
  const id = { origin: "pilot-001", variant: "B" };
  const r = a.reserve(id, 420);
  a.finish(r, {
    status: "completed",
    workerSeconds: 31,
    data: { winner: "corp" },
  });
  unlinkSync(join(out, "journal", "00000001-end.json"));
  assert.equal(a.load(id), null);
  assert.equal(a.workerSeconds(), 420);
  a.interrupt(r);
  assert.deepEqual(a.load(id)?.data, { winner: "corp" });
  assert.equal(a.workerSeconds(), 31);
});
test("restore rejects changed data, symlink targets and out-of-scope finish", (t) => {
  const { repo, out } = fixtures(t);
  const a = openG2Store(out, repo, manifest);
  symlinkSync(repo, join(out, "intoRepo"), "dir");
  assert.throws(
    () => openG2Store(join(out, "intoRepo", "stash"), repo, manifest),
    /symlink_into_checkout/,
  );
  const r = a.reserve({ origin: "pilot-001", variant: "B" }, 420);
  assert.throws(
    () =>
      a.finish(
        { ...r, identity: { origin: "other", variant: "B" } },
        { status: "completed", workerSeconds: 1, data: null },
      ),
    /wrong_reservation/,
  );
  a.finish(r, {
    status: "completed",
    workerSeconds: 25,
    data: { winner: "runner" },
  });
  const file = join(out, "payloads", "00000001.json");
  writeFileSync(file, readFileSync(file, "utf8").replace("runner", "corp"));
  assert.throws(() => a.restore(), /payload_hash/);
});
function pilot(): PilotRow[] {
  return Array.from({ length: 80 }, (_, i) => ({
    origin: `pilot-${i}`,
    group: i < 40 ? 1 : 2,
    hasPair: i % 40 < 28,
    informative: i % 40 < (i < 40 ? 3 : 6),
    technicalBlocked: i % 40 >= 38,
    integrityFailure: false,
    secondExecuted: i >= 40 && i < 56,
    workerSeconds: 110,
    noFreeAlternative: i % 40 >= 28 && i % 40 < 38,
  }));
}
test("pilot exact thresholds and one/two-way gate", () => {
  const rows = pilot();
  let r = assessPilot(rows);
  assert.equal(r.n, 80);
  assert.equal(r.valid, 56);
  assert.equal(r.technical, 4);
  assert.equal(r.noFreeAlternative, 20);
  assert.equal(r.ready, true);
  assert.equal(r.paths, 2);
  rows[55] = { ...rows[55]!, secondExecuted: false };
  r = assessPilot(rows);
  assert.equal(r.ready, true);
  assert.equal(r.paths, 1);
});
test("pilot only complete balanced batches; can stop for throughput or integrity", () => {
  const rows = pilot();
  assert.equal(assessPilot(rows.slice(0, 79)).ready, false);
  assert(
    assessPilot(rows, 20_000).reasons.includes(
      "fewer_than_two_informative_per_hour",
    ),
  );
  rows[0] = { ...rows[0]!, integrityFailure: true };
  assert(assessPilot(rows).reasons.includes("integrity_failure"));
  rows[1] = {
    ...rows[1]!,
    technicalBlocked: true,
    hasPair: false,
    informative: false,
  };
  const r = assessPilot(rows);
  assert(r.reasons.includes("technical_exclusions_above_five_percent"));
  assert(r.reasons.includes("valid_pairs_below_70_percent"));
  assert.throws(
    () => assessPilot([...rows, rows[0]!]),
    /duplicate_or_invalid_origin/,
  );
});
