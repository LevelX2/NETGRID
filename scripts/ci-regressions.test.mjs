import assert from "node:assert/strict";
import test from "node:test";
import {
  compareRuns,
  difference,
  failures,
  summary,
} from "./ci-regressions.mjs";

const job = "Web tests";
const log = (tests) =>
  tests
    .map((test) => "2026-12-19T10:01:30.0000000Z \x1b[31m FAIL \x1b[0m " + test)
    .join("\n") +
  "\nTests  " +
  tests.length +
  " failed | 3 passed (" +
  (tests.length + 3) +
  ")\n";
const old = "app/a.test.tsx > language > failing (de)";
const next = "app/a.test.tsx > language > failing (fr)";
const same = "app/b.test.tsx > language > failing (de)";
test("distinguishes renamed cases and different files even when counts are identical", () => {
  const before = failures(job, log([old, same]));
  const after = failures(job, log([next, same]));
  assert.deepEqual(difference(before, after), {
    added: [job + " / " + next],
    removed: [job + " / " + old],
    unchanged: [job + " / " + same],
  });
});
test("preserves package identity and ignores changes in AI shard number", () => {
  const output = ["cards", "engine"]
    .map(
      (pkg) =>
        "packages/" +
        pkg +
        " test: FAIL  src/a.test.ts > same\npackages/" +
        pkg +
        " test:  Tests  1 failed (1)",
    )
    .join("\n");
  assert.deepEqual(
    failures("Remaining workspace tests", output),
    new Set([
      "packages/cards / src/a.test.ts > same",
      "packages/engine / src/a.test.ts > same",
    ]),
  );
  // Even a balanced aggregate total cannot compensate for a missing
  // error in one package and an extra one in the other.
  const unbalanced = output
    .replace(
      "packages/cards test:  Tests  1 failed (1)",
      "packages/cards test:  Tests  2 failed (2)",
    )
    .replace(
      "packages/engine test:  Tests  1 failed (1)",
      "packages/engine test:  Tests  0 failed (1)",
    );
  assert.equal(failures("Remaining workspace tests", unbalanced), null);
  assert.deepEqual(
    failures("AI tests (shard 2/5)", log([old])),
    failures("AI tests (shard 5/5)", log([old])),
  );
});
test("groups actual language combinations only in the display and within one category", () => {
  const variant = (a, b) =>
    job + " / de/card.test.tsx > UI " + a + ", card " + b;
  const report = summary(
    new Set([variant("de", "fr")]),
    new Set([variant("de", "fr"), variant("en", "fr"), variant("fr", "de")]),
    run(1),
  );
  assert.match(report, /Web tests \| 2 \| 1 \| 0 \|/);
  assert.ok(
    report.includes("de/card.test.tsx &gt; UI {1}, card {2} (en/fr, fr/de)"),
  );
  assert.ok(report.includes("UI de, card fr"));
});
test("does not interpret a truncated log or a setup error as a green suite", () => {
  for (const text of [
    "build error",
    "FAIL  " + old,
    log([old, old]),
    log([old]) + "FAIL  app/b.test.tsx [ app/b.test.tsx ]",
    log([old]).replace("1 failed", "2 failed"),
  ])
    assert.equal(failures(job, text), null);
});
const run = (id) => ({
  id,
  run_number: id,
  status: "completed",
  conclusion: "failure",
  event: "push",
  head_branch: "main",
  head_sha: "1234567890",
  html_url: "https://github.com/example/run/" + id,
});
const failed = (id) => ({
  id,
  name: job,
  status: "completed",
  conclusion: "failure",
});
test("uses the last complete main push, even if red, and skips cancellations, partial groups, PRs and newer runs", () => {
  const report = compareRuns(
    run(8),
    [
      run(1),
      run(2),
      run(3),
      run(4),
      { ...run(5), event: "pull_request" },
      { ...run(6), conclusion: "cancelled" },
      { ...run(7), head_branch: "topic" },
      run(8),
      run(9),
    ],
    (id) =>
      id === 4
        ? []
        : id === 3
          ? [{ ...failed(id), conclusion: "cancelled" }]
          : [failed(id)],
    (id) => {
      assert.ok([2, 8].includes(id));
      return log([id === 2 ? old : next, same]);
    },
  );
  assert.match(report, /Lauf #2/);
  assert.match(report, /Web tests \| 1 \| 1 \| 1 \|/);
  const expectedRows = [
    ["Neu", next],
    ["Nicht mehr gemeldet", old],
    ["Weiterhin gemeldet", same],
  ];
  for (const [label, failure] of expectedRows) {
    const section = report
      .split(`<details><summary>${label} (1)</summary>`)[1]
      ?.split("</details>")[0];
    assert.ok(section?.includes(failure.replaceAll(">", "&gt;")));
    for (const [, other] of expectedRows.filter(
      ([, item]) => item !== failure,
    )) {
      assert.ok(!section.includes(other.replaceAll(">", "&gt;")));
    }
  }
});
test("compares a manual run with the most recent complete manual main run", () => {
  const prior = { ...run(2), event: "workflow_dispatch" };
  const skipped = { ...run(3), event: "schedule" };
  const noLogs = () => assert.fail("successful groups have no failure logs");
  const jobs = (id) => [{ ...failed(id), conclusion: "success" }];
  assert.match(
    compareRuns(
      { ...run(4), event: "workflow_dispatch" },
      [run(1), prior, skipped],
      jobs,
      noLogs,
    ),
    /Vergleich mit \[Lauf #2\]/,
  );
});

test("compares Vitest groups independently of concurrent or completed update jobs", () => {
  const packages = "Verified update packages for protected main";
  const jobs = (id) => [
    { ...failed(id), conclusion: "success" },
    ...(id === 1
      ? [
          {
            name: packages + " / signed-manifest",
            status: "completed",
            conclusion: "failure",
          },
        ]
      : [
          { name: packages + " / linux", status: "in_progress" },
          { name: packages + " / windows", status: "queued" },
          { name: packages, status: "completed", conclusion: "skipped" },
        ]),
  ];
  const noLogs = () => assert.fail("a package job is not a Vitest group");
  assert.match(compareRuns(run(2), [run(1)], jobs, noLogs), /Lauf #1/);
  assert.throws(
    () =>
      compareRuns(
        run(2),
        [run(1)],
        (id) => [...jobs(id), { name: "Server tests", status: "in_progress" }],
        noLogs,
      ),
    /unvollständig/,
  );
});
test("excludes an incomplete baseline explicitly and rejects an incomplete current run", () => {
  const jobs = (id) => [failed(id)];
  const logs = (id) => (id === 2 ? "build failed" : log([old]));
  const report = compareRuns(run(3), [run(1), run(2)], jobs, logs);
  assert.match(report, /Vergleich mit \[Lauf #1\]/);
  assert.match(report, /Lauf #2 ohne vollständige Fehlerliste für Web tests/);
  assert.throws(
    () => compareRuns(run(2), [run(1)], jobs, logs),
    /vollständiger Vitest-Fehlerbestand für Web tests/,
  );
});
test("keeps unavailable baselines explicit and escapes test names in GitHub markup", () => {
  assert.throws(
    () =>
      compareRuns(
        run(1),
        [],
        () => [failed(1)],
        () => log([old]),
      ),
    /Kein vollständiger/,
  );
  const report = summary(new Set(), new Set(["<script>&"]), run(2));
  assert.ok(report.includes("&lt;script&gt;&amp;"));
});

test("a test keeps its name when it moves to another Vitest project", () => {
  const log = (project) =>
    `FAIL ${project}src/a.test.ts > case\nTests  1 failed | 2 passed (3)`;
  const plain = failures("AI tests (shard 1/5)", log(" "));
  assert.equal(plain.size, 1);
  for (const project of [" |bundled| ", " |shared| ", "  shared  "])
    assert.deepEqual(failures("AI tests (shard 1/5)", log(project)), plain);
});
