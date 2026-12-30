import { updateAiTimings } from "./update-ai-timings.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BaseSequencer, createVitest } from "vitest/node";
import { aiTestImports, replacesModules } from "./ai-test-imports.mjs";
import { orderAiTests, splitSharedAiTests } from "./lib/ai-shared-tests.mjs";
import {
  aiTestPath,
  partitionAiTests,
  validateAiTimings,
} from "./lib/ai-shard-partition.mjs";

test("CI runs each of the six AI selections exactly once", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8",
  );
  const jobs = [
    ...workflow.matchAll(
      /name: AI tests \(shard (\d+\/\d+)\)\s+command: pnpm test:ai:shards --shard=(\d+\/\d+)/g,
    ),
  ];
  const groups = Array.from({ length: 6 }, (_, index) => index + 1 + "/6");
  assert.deepEqual(
    jobs.map(([, label, selection]) => [label, selection]),
    groups.map((group) => [group, group]),
  );
});

const baseline = JSON.parse(
  readFileSync(new URL("./ai-test-timings.json", import.meta.url), "utf8"),
);
const fixture = (
  files = {
    "src/heavy.test.ts": 100,
    "src/medium.test.ts": 60,
    "src/light.test.ts": 40,
  },
) => ({
  schemaVersion: 1,
  source: { repository: "LevelX2/NETGRID", commit: "a".repeat(40), runId: 1 },
  newFileDurationMs: 10,
  files,
});
const entries = (names) => names.map((key) => ({ key, value: { key } }));

test("balances measured work and preserves the actual test objects", () => {
  const data = fixture(),
    input = entries(Object.keys(data.files));
  const plan = partitionAiTests(input, 2, data);
  assert.deepEqual(
    plan.shards.map((s) => s.durationMs),
    [100, 100],
  );
  assert.deepEqual(
    plan.shards[0].entries.map((e) => e.key),
    ["src/heavy.test.ts"],
  );
  for (const entry of plan.shards.flatMap((s) => s.entries)) {
    assert.equal(
      entry.value,
      input.find((candidate) => candidate.key === entry.key).value,
    );
  }
  assert.deepEqual(
    plan.shards[1].entries.map((e) => e.key),
    ["src/medium.test.ts", "src/light.test.ts"],
  );
});

test("is independent of discovery order and resolves equal loads deterministically", () => {
  const data = fixture({
    "src/c.test.ts": 5,
    "src/b.test.ts": 5,
    "src/a.test.ts": 5,
    "src/d.test.ts": 5,
  });
  const input = entries(Object.keys(data.files));
  assert.deepEqual(
    partitionAiTests(input, 2, data),
    partitionAiTests([...input].reverse(), 2, data),
  );
  assert.deepEqual(
    partitionAiTests(input, 2, data).shards.map((s) =>
      s.entries.map((e) => e.key),
    ),
    [
      ["src/a.test.ts", "src/c.test.ts"],
      ["src/b.test.ts", "src/d.test.ts"],
    ],
  );
});

test("retains new files with the explicit measured-median estimate and ignores retired timings", () => {
  const data = fixture();
  const input = entries(["src/new.test.ts", "src/heavy.test.ts"]);
  const plan = partitionAiTests(input, 2, data);
  assert.deepEqual(plan.estimatedFiles, ["src/new.test.ts"]);
  assert.equal(plan.shards[1].durationMs, data.newFileDurationMs);
  assert.deepEqual(
    plan.shards
      .flatMap((s) => s.entries)
      .map((entry) => entry.key)
      .sort(),
    input.map((entry) => entry.key).sort(),
  );
});

test("rejects malformed or duplicate specs and invalid shard requests", () => {
  const input = entries(Object.keys(fixture().files));
  for (const count of [0, -1, 1.5, 4])
    assert.throws(
      () => partitionAiTests(input, count, fixture()),
      /count_invalid/,
    );
  assert.throws(
    () => partitionAiTests([input[0], input[0]], 2, fixture()),
    /duplicate_or_invalid/,
  );
  for (const key of [
    "../escape.test.ts",
    "src/../escape.test.ts",
    "src/a.ts",
    "src\\a.test.ts",
  ])
    assert.throws(
      () => partitionAiTests(entries([key]), 1, fixture()),
      /duplicate_or_invalid/,
    );
  assert.throws(
    () =>
      aiTestPath(
        process.cwd(),
        path.resolve(process.cwd(), "../escape.test.ts"),
      ),
    /path_invalid/,
  );
});

test("rejects missing, non-finite, zero, negative and unbound timing data", () => {
  for (const value of [
    undefined,
    {},
    { ...fixture(), schemaVersion: 2 },
    { ...fixture(), files: {} },
    { ...fixture(), newFileDurationMs: 0 },
    { ...fixture(), source: {} },
  ])
    assert.throws(() => validateAiTimings(value), /timings_invalid/);
  for (const duration of [0, -1, NaN, Infinity, "100"])
    assert.throws(
      () => validateAiTimings(fixture({ "src/a.test.ts": duration })),
      /timing_invalid/,
    );
});

test("rejects accumulated timing overflow instead of scheduling with rounded weights", () => {
  const data = fixture({
    "src/a.test.ts": Number.MAX_SAFE_INTEGER,
    "src/b.test.ts": 1,
  });
  assert.throws(
    () => partitionAiTests(entries(Object.keys(data.files)), 1, data),
    /duration_overflow/,
  );
});

test("preserves every measured file and total work in three-, five- and six-way plans", () => {
  const input = entries(Object.keys(baseline.files));
  for (const count of [3, 5, 6]) {
    const plan = partitionAiTests(input, count, baseline);
    assert.deepEqual(
      plan.shards
        .flatMap((s) => s.entries)
        .map((e) => e.key)
        .sort(),
      input.map((e) => e.key).sort(),
    );
    assert.equal(
      plan.shards.reduce((n, s) => n + s.durationMs, 0),
      Object.values(baseline.files).reduce((a, b) => a + b, 0),
    );
    assert.deepEqual(plan.estimatedFiles, []);
  }
});

test("keeps original sources for module mocks and spies, not for plain test doubles", () => {
  const head = 'import { it, vi } from "vitest";\n';
  for (const code of [
    "vi.fn();",
    "afterEach(() => { vi.restoreAllMocks(); });",
  ])
    assert.equal(replacesModules(head + code), false);
  for (const code of [
    'vi.mock("./a");',
    'vi.spyOn(a, "b");',
    "vi.fn(); vi.hoisted(() => 1);",
    "const { mock } = vi;",
    "vi.useFakeTimers();",
  ])
    assert.equal(replacesModules(head + code), true);
});

test("shares workers only for short files and only when requested", () => {
  const data = fixture({
    "src/long.test.ts": 10_000,
    "src/short.test.ts": 9_999,
  });
  const files = ["src/long.test.ts", "src/short.test.ts", "src/new.test.ts"];
  assert.deepEqual(splitSharedAiTests(files, false, data), {
    isolated: files,
    shared: [],
  });
  assert.deepEqual(splitSharedAiTests(files, true, data), {
    isolated: ["src/long.test.ts"],
    shared: ["src/short.test.ts", "src/new.test.ts"],
  });
});

test("runs isolated files before shared ones, each longest first", () => {
  const data = fixture({
    "src/a.test.ts": 5,
    "src/b.test.ts": 50,
    "src/c.test.ts": 7,
    "src/d.test.ts": 70,
  });
  const order = orderAiTests(
    [
      { key: "src/a.test.ts", shared: false },
      { key: "src/b.test.ts", shared: true },
      { key: "src/c.test.ts", shared: false },
      { key: "src/d.test.ts", shared: true },
    ],
    data,
  );
  assert.deepEqual(
    order.map((entry) => entry.key),
    ["src/c.test.ts", "src/a.test.ts", "src/d.test.ts", "src/b.test.ts"],
  );
});

test("real Vitest discovery has the same complete suite in six disjoint runtime shards", async (t) => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const aiRoot = path.join(root, "packages/ai");
  const directory = mkdtempSync(
    path.join(tmpdir(), "netgrid-ai-shard-discovery-"),
  );
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const manifest = path.join(directory, "manifest.json");
  const { bundled } = aiTestImports(aiRoot);
  writeFileSync(manifest, JSON.stringify({ bundled, aliases: {} }));
  const prior = process.env.NETGRID_AI_TEST_MANIFEST;
  process.env.NETGRID_AI_TEST_MANIFEST = manifest;
  t.after(() => {
    if (prior === undefined) delete process.env.NETGRID_AI_TEST_MANIFEST;
    else process.env.NETGRID_AI_TEST_MANIFEST = prior;
  });
  const contexts = [];
  t.after(async () => {
    for (const ctx of contexts) await ctx.close();
  });
  const makeContext = async (config) => {
    const ctx = await createVitest(
      "test",
      { root: aiRoot, config, watch: false },
      { logLevel: "silent" },
    );
    contexts.push(ctx);
    return ctx;
  };
  const normal = await makeContext(path.join(aiRoot, "vitest.config.mjs"));
  const regular = await normal.globTestSpecifications([]);
  const ctx = await makeContext(path.join(aiRoot, "vitest.shards.mjs"));
  const specs = await ctx.globTestSpecifications([]);
  const keys = (items) =>
    items.map((s) => aiTestPath(aiRoot, s.moduleId)).sort();
  assert.deepEqual(keys(specs), keys(regular));
  assert.ok(specs.length > 0);
  assert.equal(new Set(keys(specs)).size, specs.length);
  const measured = specs.filter((s) =>
    Object.hasOwn(baseline.files, aiTestPath(aiRoot, s.moduleId)),
  );
  assert.ok(measured.length > 0);
  writeFileSync(
    manifest,
    JSON.stringify({ bundled, aliases: {}, reuseWorkers: true }),
  );
  const pilot = await makeContext(path.join(aiRoot, "vitest.shards.mjs"));
  const pilotSpecs = await pilot.globTestSpecifications([]);
  assert.deepEqual(keys(pilotSpecs), keys(regular));
  const pilotOrder = await new pilot.config.sequence.sequencer(pilot).sort(
    pilotSpecs,
  );
  assert.deepEqual(keys(pilotOrder), keys(regular));
  const longCases = [
    "src/simulation/rd-express-manhunt-regressions.test.ts",
    "src/simulation/rd-express-vacuum-link-rez-passes.test.ts",
  ];
  for (const key of longCases) {
    const matches = pilotSpecs.filter(
      (s) => aiTestPath(aiRoot, s.moduleId) === key,
    );
    assert.deepEqual(
      matches.map((s) => s.project.name),
      ["bundled"],
      key,
    );
  }
  const firstShared = pilotOrder.findIndex((s) => s.project.name === "shared");
  assert.ok(firstShared > 0);
  assert.ok(
    pilotOrder.slice(firstShared).every((s) => s.project.name === "shared"),
  );
  const sequencer = new ctx.config.sequence.sequencer(ctx);
  const selected = [];
  const loads = [];
  for (let index = 1; index <= 6; index++) {
    ctx.config.shard = { index, count: 6 };
    const part = await sequencer.shard(specs);
    const reversed = await sequencer.shard([...specs].reverse());
    assert.deepEqual(keys(part), keys(reversed));
    const partKeys = new Set(keys(part));
    assert.ok(
      longCases.filter((key) => partKeys.has(key)).length <= 1,
      "Schedule Vacuum Link and the remaining Manhunt cases separately",
    );
    assert.ok(
      [...partKeys].some(
        (key) =>
          key.startsWith("src/simulation/meister-") &&
          key !== "src/simulation/meister-rd-history.native.test.ts",
      ),
      "Distribute the Meister cases across all six CI shards",
    );
    selected.push(...part);
    loads.push(
      part.reduce(
        (sum, s) =>
          sum +
          (baseline.files[aiTestPath(aiRoot, s.moduleId)] ??
            baseline.newFileDurationMs),
        0,
      ),
    );
  }
  const largestFile = Math.max(
    ...specs.map(
      (s) =>
        baseline.files[aiTestPath(aiRoot, s.moduleId)] ??
        baseline.newFileDurationMs,
    ),
  );
  // The actual configured sequencer must balance work, not only file counts.
  assert.ok(Math.max(...loads) - Math.min(...loads) <= largestFile);
  assert.deepEqual(keys(selected), keys(regular));
  assert.equal(new Set(keys(selected)).size, selected.length);
  for (let index = 1; index <= 3; index++) {
    ctx.config.shard = { index, count: 3 };
    assert.deepEqual(
      keys(await sequencer.shard(specs)),
      keys(await new BaseSequencer(ctx).shard(specs)),
    );
  }
  t.diagnostic(
    `Discovery: ${specs.length} files; 6 estimated shard times: ${loads.map((n) => (n / 60000).toFixed(2)).join(", ")} minutes. No test bodies executed.`,
  );
});

test("refreshes only complete, disjoint reports from the pinned six-way plan", () => {
  const keys = Array.from(
    { length: 180 },
    (_, i) => "src/test-" + i + ".test.ts",
  );
  const previous = fixture(Object.fromEntries(keys.map((key) => [key, 1000])));
  previous.source.workerStartupMs = 6000;
  previous.files["src/removed.test.ts"] = 123;
  previous.files[keys[0]] = 18000;
  delete previous.files[keys[1]];
  const run = { runId: 2, commit: "b".repeat(40) };
  const reports = partitionAiTests(entries(keys), 6, previous).shards.map(
    (part, i) => ({
      ...run,
      shard: { index: i + 1, count: 6 },
      measurements: part.entries.map(({ key }) => ({
        key,
        project:
          key === keys[0] ? "bundled" : key === keys[2] ? "source" : "shared",
        ms: key === keys[0] ? 24000 : key === keys[1] ? 40000 : 2000,
      })),
    }),
  );
  const next = updateAiTimings(previous, keys, reports, run);
  assert.deepEqual(Object.keys(next.files).sort(), [...keys].sort());
  assert.equal(next.source.runId, 2);
  assert.equal(next.files[keys[0]], 18000);
  assert.equal(next.files[keys[1]], 26000);
  assert.equal(next.files[keys[2]], 7000);
  assert.equal(next.newFileDurationMs, 1000);
  for (const damage of [
    (parts) => parts.pop(),
    (parts) => parts[1].runId++,
    (parts) => (parts[0].commit = "c".repeat(40)),
    (parts) => parts[1].shard.index++,
    (parts) => parts[2].measurements.pop(),
    (parts) => parts[3].measurements.push(parts[4].measurements[0]),
    (parts) => parts[4].measurements.push(parts[4].measurements[0]),
    (parts) => (parts[5].measurements[0].ms = 0),
  ]) {
    const copy = structuredClone(reports);
    damage(copy);
    assert.throws(
      () => updateAiTimings(previous, keys, copy, run),
      /ai_timing_/,
    );
  }
});
