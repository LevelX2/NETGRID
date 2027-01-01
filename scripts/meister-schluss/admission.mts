// The server acceptance sample is independent of every game in the final series.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { hash } from "../corp-paired-decks.mts";
import { schedule, type Schedule } from "./design.mts";

// Commitments only. Lists, seeds, inputs and observations stay in the private archive.
const draftHash =
  "e0e27a040fba045b9c5c81da711c6bc6270a2c3325a43188a6fac85d850f2cce";
const sampleHash =
  "c19cf5b2163d5159e69ae9c88ea97490f8cb86cb88a4380356b4e99cbed1b85c";
export const limits = {
  p95BelowMs: 3000,
  p99BelowMs: 5000,
  investigateAboveMs: 10000,
};

export type Measurement = {
  input: number;
  total: number;
  parallel: 1 | 2;
  base: string;
  plan: string;
  match: string;
  actionIndex: number;
  turn: number;
  kind: string;
  clicks: number;
  legal: number;
};

export function timeSummary(rows: readonly Measurement[]) {
  assert.equal(rows.length, 256, "meister:sample_size");
  for (const { total, input } of rows)
    assert(
      Number.isFinite(input) &&
        Number.isFinite(total) &&
        input >= 0 &&
        total >= input &&
        total > 0,
      "meister:invalid_time",
    );
  const load = (parallel: 1 | 2) => {
    const group = rows
      .filter((r) => r.parallel === parallel)
      .sort((a, b) => a.total - b.total);
    assert.equal(group.length, 128, "meister:sample_load");
    const rank = (p: number) => group[Math.ceil(group.length * p) - 1]!.total;
    const p95 = rank(0.95),
      p99 = rank(0.99);
    return {
      parallel,
      n: group.length,
      p50: rank(0.5),
      p95,
      p99,
      max: rank(1),
      accepted: p95 < limits.p95BelowMs && p99 < limits.p99BelowMs,
      investigate: group
        .filter((r) => r.total > limits.investigateAboveMs)
        .map(({ match, actionIndex, total }) => ({
          match,
          actionIndex,
          total,
        })),
    };
  };
  return [load(1), load(2)];
}

export function acceptSample(rows: readonly Measurement[]) {
  const loads = timeSummary(rows);
  // Same positions, inputs, assignment to both loads and order as in the
  // development archive. base is the checkpoint source, not the measured code.
  assert.equal(
    hash(rows.map(({ total, input, ...position }) => position)),
    sampleHash,
    "meister:wrong_positions",
  );
  assert(
    loads.every((l) => l.accepted),
    "meister:response_time",
  );
  return { limits, loads, sampleHash, measured: hash(rows) };
}

export type Draft = Schedule & { base: string; digest: string };

export function checkDraft({ digest, base, ...draft }: Draft) {
  assert(
    digest === draftHash && hash({ base, ...draft }) === digest,
    "meister:unexpected_draft",
  );
  assert.equal(
    hash(schedule(draft.roster, draft.salt)),
    hash(draft),
    "meister:changed_schedule",
  );
}

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", windowsHide: true }).trimEnd();

// Bind the executable trees, including the complete planner, engine, deck data,
// measurement worker and analysis. Documentation-only commits remain possible.
const common = [
  "packages",
  "apps/server",
  "data/decks",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
];
const tooling = [
  "scripts/meister-schluss",
  "scripts/meister-zwischen",
  "scripts/meister-c3",
  "scripts/meister-spielvergleich.mts",
  "scripts/corp-paired-decks.mts",
  "scripts/corp-g2-design.mts",
  "scripts/lib/corp-decision-control.mts",
];

function tree(commit: string, paths: string[]) {
  assert(/^[0-9a-f]{40}$/.test(commit), "meister:commit");
  return hash(git("ls-tree", "-z", commit, "--", ...paths));
}
export function sources() {
  const revision = git("rev-parse", "HEAD");
  assert.equal(
    git(
      "status",
      "--porcelain",
      "--untracked-files=all",
      "--",
      ...common,
      ...tooling,
    ),
    "",
    "meister:dirty_sources",
  );
  return {
    revision,
    runtime: tree(revision, common),
    tools: tree(revision, tooling),
    node: process.version,
  };
}
export type Sources = ReturnType<typeof sources>;

export function confirmSources(expected: Sources) {
  const { revision: _current, ...actual } = sources();
  const { revision: _bound, ...target } = expected;
  assert.deepEqual(actual, target, "meister:source_changed");
}

export function admission(file: string, measuredAt: string) {
  const code = sources();
  assert.equal(
    tree(measuredAt, common),
    code.runtime,
    "meister:measurement_source",
  );
  const rows = readFileSync(file, "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line) as Measurement);
  return { code, measuredAt, rows, timing: acceptSample(rows) };
}
export type Admission = ReturnType<typeof admission>;
