/** Analyze only the native, replay-bound G2 pilot artifacts in a checked public checkpoint. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { compareG2, type G2Game, type Target } from "./corp-g2-native.mts";
import type { Origin } from "./corp-g2-design.mts";
const sha = (x: Uint8Array) => createHash("sha256").update(x).digest("hex");
const [dir] = process.argv.slice(2);
assert(dir, "usage: outcomes VERIFIED-DATA-DIRECTORY");
const dataDir = dir;
const planBytes = readFileSync(join(dir, "pilot-plan.json"));
assert.equal(
  sha(planBytes),
  "f8052b2eadd6470f2fb9de7b17849399b5722b76a131d1563cee66e25adcddfc",
);
const { pilot } = JSON.parse(planBytes.toString("utf8")) as { pilot: Origin[] };
const authorized = new Map(pilot.map((p) => [p.id, p]));
const manifestBytes = readFileSync(join(dir, "pilot-manifest.json"));
const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8")) as {
  id: string;
  manifestSha256: string;
  completedOrigins: number;
};
assert.equal(index.id, "g2-3c8970b2f5-fortwahl-v1");
assert.equal(index.manifestSha256, sha(manifestBytes));
const dirPath = join(dir, "checkpoints", "payloads");
type Saved = {
  identity: { origin: string; variant: string };
  attempt: number;
  workerSeconds: number;
  status: string;
  data: null | {
    ok: boolean;
    artifact?: { file: string; sha256: string };
    selection?: { selected: Target[] };
  };
};
const payloads = readdirSync(dirPath)
  .filter((n) => /^\d{8}\.json$/.test(n))
  .sort()
  .map(
    (n) =>
      (JSON.parse(readFileSync(join(dirPath, n), "utf8")) as { data: Saved })
        .data,
  );
const groups = new Map<
  string,
  {
    n: number;
    valid: number;
    informative: number;
    gain: number;
    loss: number;
    unchanged: number;
    seconds: number;
    technical: number;
    secondValid: number;
  }
>();
type Summary = {
  referenceWindows: number;
  generatedStrategicCandidates: number;
  generatedPlanRows: number;
  collapsedSameCommand: number;
  collapsedEquivalentFacts: number;
  distinctOfferedFirstCommands: number;
  boundCommandsWithDifferentTargets: number;
  additionalDefenseOffers: number;
  freeEvaluatorCalls: number;
  eligible: number;
  eligibleDecisions: number;
};
const summaries = new Map<string, Summary>();
const counters: unknown[] = [];
const excluded = new Map<string, number>();
function count(k: string) {
  excluded.set(k, (excluded.get(k) ?? 0) + 1);
}
function custom(accepted: string) {
  return /^[a-z0-9_:-]{1,120}$/u.test(accepted) ? accepted : "unclassified";
}
function game(p: Saved) {
  if (!p.data?.ok || !p.data.artifact) return null;
  const a = p.data.artifact;
  assert.equal(
    a.file,
    `${p.identity.origin}-${p.identity.variant.toLowerCase()}-${p.attempt}.json.gz`,
  );
  const bytes = readFileSync(join(dataDir, "played", a.file));
  assert.equal(sha(bytes), a.sha256);
  const g = JSON.parse(gunzipSync(bytes).toString()) as G2Game;
  assert.deepEqual(g.start, authorized.get(p.identity.origin));
  assert.equal(g.lane, p.identity.variant === "B" ? "B" : "T");
  assert(g.result.replayOk);
  return g;
}
for (const o of pilot.slice(0, index.completedOrigins)) {
  const booked = payloads.filter((p) => p.identity.origin === o.id);
  assert(booked.length > 0);
  const last = (v: string) =>
    [...booked]
      .reverse()
      .find((p) => p.identity.variant === v && p.status !== "interrupted");
  const baseline = last("B");
  assert(baseline);
  const b = game(baseline);
  const selected = baseline.data?.selection?.selected ?? [];
  assert(selected.length <= o.alternatives);
  const slices = [
    "gesamt",
    `gruppe-${o.alternatives}`,
    `corp-${o.corpFamily}`,
    `runner-${o.runnerFamily}`,
    `präferenz-${o.preference ?? "seeded"}`,
  ];
  const rollup = {
    referenceWindows: b?.measurements.length ?? 0,
    generatedStrategicCandidates: 0,
    generatedPlanRows: 0,
    collapsedSameCommand: 0,
    collapsedEquivalentFacts: 0,
    distinctOfferedFirstCommands: 0,
    boundCommandsWithDifferentTargets: 0,
    additionalDefenseOffers: 0,
    freeEvaluatorCalls: Object.keys(b?.calls ?? {}).length,
    eligible: b?.historical.eligible ?? 0,
    eligibleDecisions: b?.historical.eligibleDecisions ?? 0,
  };
  if (b) {
    for (const m of b.measurements) {
      for (const k of [
        "generatedStrategicCandidates",
        "generatedPlanRows",
        "collapsedSameCommand",
        "collapsedEquivalentFacts",
        "distinctOfferedFirstCommands",
        "boundCommandsWithDifferentTargets",
        "additionalDefenseOffers",
      ] as const) {
        const value = m.offers[k];
        if (typeof value === "number") rollup[k] += value;
      }
    }
    for (const [k, v] of Object.entries(b.historical.excluded)) {
      if (Number.isInteger(v) && v > 0) {
        const key = "eligibility:" + custom(k);
        excluded.set(key, (excluded.get(key) ?? 0) + v);
      }
    }
  }
  const results = [] as Array<{
    variant: string;
    label: -1 | 0 | 1;
    role: string;
  }>;
  for (const [i, t] of selected.entries()) {
    const variant = "T" + (i + 1),
      p = last(variant);
    assert(p);
    assert(b);
    const c = game(p);
    if (!c) {
      count("attempt:" + p.status);
      continue;
    }
    const r = compareG2(b, c, t);
    if (!r.valid) {
      count("counter:" + r.reason);
      continue;
    }
    results.push({ variant, label: r.label, role: t.role });
    const before = b.actions[t.index],
      after = c.actions[t.index];
    assert(before && after);
    counters.push({
      origin: o.id,
      block: o.block,
      group: o.alternatives,
      corpFamily: o.corpFamily,
      runnerFamily: o.runnerFamily,
      preference: o.preference ?? null,
      variant,
      actionIndex: t.index,
      baselineAction: before.type,
      counterAction: after.type,
      role: t.role,
      site: t.site,
      baselineWinner: b.result.winner,
      counterWinner: c.result.winner,
      baselinePoints: b.result.points,
      counterPoints: c.result.points,
      label: r.label,
      baselineHash: b.result.finalStateHash,
      counterHash: c.result.finalStateHash,
    });
  }
  const zero = {
    n: 0,
    valid: 0,
    informative: 0,
    gain: 0,
    loss: 0,
    unchanged: 0,
    seconds: 0,
    technical: 0,
    secondValid: 0,
  };
  for (const k of slices) {
    const q = groups.get(k) ?? { ...zero };
    groups.set(k, q);
    q.n++;
    q.valid += Number(results.length > 0);
    q.informative += Number(results.some((x) => x.label !== 0));
    q.gain += Number(results.some((x) => x.label === 1));
    q.loss += Number(results.some((x) => x.label === -1));
    q.unchanged += Number(
      results.length > 0 && !results.some((x) => x.label !== 0),
    );
    q.seconds += booked.reduce((n, x) => n + x.workerSeconds, 0);
    q.technical += Number(
      booked.some(
        (x) => x.status === "timeout" || x.status === "technical-error",
      ),
    );
    q.secondValid += Number(results.some((x) => x.variant === "T2"));
    const v =
      summaries.get(k) ??
      (Object.fromEntries(
        Object.keys(rollup).map((key) => [key, 0]),
      ) as Summary);
    summaries.set(k, v);
    for (const f of Object.keys(rollup) as (keyof Summary)[]) v[f] += rollup[f];
  }
}
console.log(
  JSON.stringify(
    {
      id: index.id,
      origins: index.completedOrigins,
      groups: Object.fromEntries([...groups.entries()].sort()),
      referenceOffers: Object.fromEntries([...summaries.entries()].sort()),
      excluded: Object.fromEntries([...excluded.entries()].sort()),
      counterexamples: counters,
    },
    null,
    2,
  ),
);
