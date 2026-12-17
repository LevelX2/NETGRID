import assert from "node:assert/strict";
import { test } from "node:test";
import { assertGroups, design } from "./corp-paired-decks.mts";
import { featureNames, predict, train } from "./corp-paired-model.mts";
import { firstDifference, assertPrefix } from "./corp-paired-native.mts";

test("preregistered starts have independent seeds and held-out content", () => {
  const a = design(),
    b = design();
  assert.deepEqual(a, b);
  assert.equal(new Set(a.starts.map((s) => s.seed)).size, 248);
  assert.equal(new Set(a.starts.map((s) => s.simulationRngSeed)).size, 248);
  assert.equal(
    new Set(
      a.starts.filter((s) => s.phase === "training").map((s) => s.corpGroup),
    ).size,
    8,
  );
  assert.equal(
    new Set(
      a.starts.filter((s) => s.phase === "heldout").map((s) => s.corpGroup),
    ).size,
    2,
  );
  assert.equal(a.starts.filter((s) => s.phase === "heldout").length, 20);
  assert.equal(a.starts.filter((s) => s.phase === "known").length, 20);
  assert.throws(
    () => assertGroups(["same-content"], ["same-content"]),
    /leakage/,
  );
  assert.throws(
    () => assertGroups(["same-content", "same-content"], []),
    /duplicate/,
  );
});

test("pair checker binds the exact state and command, not a plan label", () => {
  const action = (index: number, command: string) => ({
    index,
    actionId: command,
    direct: true,
    side: "corp",
    type: "test",
    stateBefore: "same",
    after: "after",
    input: "input",
    command,
    randomness: "rng",
    history: "history",
    beforePoints: 0,
  });
  const a = [action(0, "initial"), action(1, "A")],
    b = [action(0, "initial"), action(1, "B")];
  assert.equal(firstDifference(a, b), 1);
  assertPrefix(a, b, 1);
  assert.throws(
    () => assertPrefix(a, [b[0]!, { ...b[1]!, stateBefore: "wrong" }], 1),
    /target_stateBefore/,
  );
  assert.throws(
    () => assertPrefix(a, [{ ...b[0]!, randomness: "wrong" }, b[1]!], 1),
    /prefix/,
  );
  assert.throws(
    () => assertPrefix(a, [{ ...b[0]!, history: "wrong" }, b[1]!], 1),
    /prefix/,
  );
  assert.throws(
    () => assertPrefix(a, [{ ...b[0]!, command: "wrong" }, b[1]!], 1),
    /prefix/,
  );
  assert.equal(firstDifference(a, a), null);
});

test("both scalar models learn signed, transitive paired scores and include zero labels", () => {
  const v = (x: number) => featureNames.map((_, i) => (i === 0 ? x : 0));
  const a = v(-1),
    b = v(1),
    c = v(0);
  for (const method of ["linear", "neural"] as const) {
    const rows = [
      { a, b, target: 1 as const, group: "g1" },
      { a: c, b: c, target: 0 as const, group: "g2" },
    ];
    const m = train(rows, method);
    assert.deepEqual(m, train(rows, method));
    const diff = (a: number[], b: number[]) => predict(m, b) - predict(m, a);
    assert(diff(a, b) > 0);
    assert.equal(diff(a, b), -diff(b, a));
    assert(Math.abs(diff(a, b) - diff(a, c) - diff(c, b)) < 1e-12);
    assert.throws(() => train(rows.slice(1), method), /no_differing_outcomes/);
  }
});

test("frozen checkpoint is reused and a changed checksum is rejected", async () => {
  const { mkdtempSync, readFileSync, writeFileSync, rmSync } =
    await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { fileURLToPath } = await import("node:url");
  const { spawnSync } = await import("node:child_process");
  const dir = mkdtempSync(join(tmpdir(), "corp-paired-test-"));
  const file = join(dir, "manifest.json");
  const command = () =>
    spawnSync(
      process.execPath,
      [
        "--max-old-space-size=440",
        "--import",
        "tsx",
        fileURLToPath(new URL("./corp-paired-training.mts", import.meta.url)),
        "freeze",
        dir,
      ],
      {
        cwd: fileURLToPath(new URL("..", import.meta.url)),
        encoding: "utf8",
        timeout: 60000,
      },
    );
  try {
    const first = command();
    assert.equal(first.status, 0, first.stderr);
    const original = readFileSync(file, "utf8"),
      observed = command();
    assert.equal(observed.status, 0, observed.stderr);
    assert.equal(readFileSync(file, "utf8"), original);
    const corrupt = JSON.parse(original);
    corrupt.data.maxActions++;
    writeFileSync(file, JSON.stringify(corrupt));
    const rejected = command();
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, /checkpoint:corrupt/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
