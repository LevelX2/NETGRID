import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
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
          {
            name: "AI timing plan",
            status: "completed",
            conclusion: "success",
          },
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

const assetStep = "Prepare bound game images for activation check";
const webAssetStep = "Prepare bound game images for Web tests";
const infraJob = (
  id,
  name = "Static checks and contracts",
  step = assetStep,
  otherFailed = false,
) => ({
  ...failed(id),
  name,
  steps: [
    { name: step, status: "completed", conclusion: "failure" },
    {
      name: "Run tests",
      status: "completed",
      conclusion: otherFailed ? "failure" : "skipped",
    },
  ],
});
// Original runner action boundaries, not arbitrary terminal/progress text.
const deniedLog = (evidence = "", ended = true) =>
  [
    "2026-12-25T15:37:05.5739230Z ##[start-action display=Verify and prepare the selected game images;id=game-assets.__run]",
    "2026-12-25T15:37:08.2983750Z card_asset_public_fetch_invalid:anonymous_http:repository:403" +
      evidence,
    ...(ended
      ? [
          "2026-12-25T15:37:08.4025923Z ##[end-action id=game-assets.__run;outcome=failure;conclusion=failure;duration_ms=2828]",
        ]
      : []),
  ].join("\n");
test("reports the original failed image infrastructure step separately from absent Vitest inventory and stays red", () => {
  const logs = [];
  assert.throws(
    () =>
      compareRuns(
        run(2),
        [run(1)],
        (id) => {
          assert.equal(
            id,
            2,
            "infrastructure-failed current run cannot select a comparison baseline",
          );
          return [infraJob(20), failed(21)];
        },
        (id) => {
          logs.push(id);
          return id === 20 ? deniedLog() : log([next]);
        },
      ),
    (error) => {
      assert.match(
        error.message,
        /Infrastrukturfehler.*Static checks and contracts/s,
      );
      assert.match(error.message, /anonymous_http:repository:403/);
      assert.doesNotMatch(
        error.message,
        /vollständiger Vitest-Fehlerbestand für Static checks and contracts/,
      );
      assert.ok(error.report.includes("Vergleich nicht möglich"));
      assert.doesNotMatch(
        error.report,
        /\*\*Gesamt\*\* \| 0|Neu fehlgeschlagen/,
      );
      return true;
    },
  );
  assert.deepEqual(logs, [20, 21]);
});
test("Actions metadata failures retain quota evidence without disclosing unrelated headers", () => {
  assert.throws(
    () =>
      compareRuns(
        run(2),
        [],
        () => [infraJob(20, job, webAssetStep)],
        () =>
          deniedLog(
            " metadata_requests=1 x-ratelimit-limit=1000 x-ratelimit-remaining=0 x-private=synthetic-secret",
          ).replace("anonymous_http:", "actions_http:"),
      ),
    (error) => {
      assert.match(
        error.message,
        /actions_http:repository:403 metadata_requests=1 x-ratelimit-limit=1000 x-ratelimit-remaining=0/,
      );
      assert.doesNotMatch(error.report, /synthetic-secret/);
      return true;
    },
  );
});

test("reports multiple infrastructure and incomplete-test failures separately, retaining only safe HTTP evidence", () => {
  const extra =
    " metadata_requests=1 x-ratelimit-remaining=0 x-ratelimit-reset=1798218013 retry-after=120 x-unrelated-secret=private-token";
  const jobs = [
    infraJob(20, "Static checks and contracts", assetStep, true),
    infraJob(21, job, webAssetStep),
    { ...failed(22), name: "Root tests and discovery" },
  ];
  assert.throws(
    () =>
      compareRuns(
        run(3),
        [],
        () => jobs,
        (id) =>
          id === 20
            ? deniedLog(extra)
            : id === 21
              ? deniedLog("", false)
              : "truncated test output",
      ),
    (error) => {
      assert.match(
        error.message,
        /Infrastrukturfehler.*Static checks and contracts/s,
      );
      assert.match(error.message, /Infrastrukturfehler.*Web tests/s);
      assert.match(error.message, /anonymous_http:repository:403/);
      assert.match(error.message, /metadata_requests=1/);
      assert.match(error.message, /x-ratelimit-remaining=0/);
      assert.match(error.message, /x-ratelimit-reset=1798218013/);
      assert.match(error.message, /retry-after=120/);
      assert.match(
        error.message,
        /Kein vollständiger Vitest-Fehlerbestand für Static checks and contracts/,
      );
      assert.match(
        error.message,
        /Kein vollständiger Vitest-Fehlerbestand für Root tests and discovery/,
      );
      assert.doesNotMatch(
        error.message,
        /private-token|rate.limit exceeded|Kein vollständiger Vitest-Fehlerbestand für Web tests/,
      );
      assert.doesNotMatch(error.report, /private-token|\*\*Gesamt\*\*/);
      return true;
    },
  );
});
test("does not infer an infrastructure failure from a log line alone or a successful image step", () => {
  for (const staticJob of [
    { ...failed(20), name: "Static checks and contracts" },
    {
      ...infraJob(20),
      steps: [{ name: assetStep, status: "completed", conclusion: "success" }],
    },
  ]) {
    assert.throws(
      () =>
        compareRuns(
          run(2),
          [],
          () => [staticJob, failed(21)],
          (id) => (id === 20 ? deniedLog() : log([next])),
        ),
      (error) => {
        assert.match(
          error.message,
          /Kein vollständiger Vitest-Fehlerbestand für Static checks and contracts/,
        );
        assert.doesNotMatch(
          error.message,
          /Infrastrukturfehler|anonymous_http:repository:403/,
        );
        return true;
      },
    );
  }
});
test("excludes a prior infrastructure-failed baseline even with a complete Vitest list, then compares a genuine complete main run", () => {
  const jobs = (id) =>
    id === 2
      ? [infraJob(20), failed(21)]
      : [
          {
            ...failed(id * 10),
            name: "Static checks and contracts",
            conclusion: "success",
          },
          failed(id * 10 + 1),
        ];
  const report = compareRuns(run(3), [run(1), run(2)], jobs, (id) =>
    id === 20 ? deniedLog() + "\n" + log([old]) : log([id === 11 ? old : next]),
  );
  assert.match(report, /Vergleich mit \[Lauf #1\]/);
  assert.match(
    report,
    /Lauf #2.*Infrastrukturfehler.*Static checks and contracts/,
  );
  assert.match(report, /Web tests \| 1 \| 0 \| 1 \|/);
});

test("matches every new shard against a complete unsplit main run and rejects a missing shard", () => {
  const ai = (count) =>
    Array.from(
      { length: count },
      (_, i) => "AI tests (shard " + (i + 1) + "/" + count + ")",
    );
  const oldNames = [
    ...ai(5),
    "Web tests",
    "Server tests",
    "Static checks and contracts",
    "Remaining workspace tests",
  ];
  const workflow = readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8",
  );
  const checks = Array.from(
    workflow.matchAll(/^ +- name: (Typecheck \(.+\))\s*$/gm),
    (m) => m[1],
  );
  assert.equal(checks.length, 2);
  const images = ["Game image checks", "Production image checks"];
  for (const name of images)
    assert.ok(workflow.split(/\r?\n/).includes("    name: " + name));
  const newNames = [
    ...ai(6),
    ...checks,
    ...images,
    "Architecture and contracts",
    "Static checks and contracts",
    "Remaining workspace tests",
    ...["Engine", "Server", "Web"].flatMap((group) => {
      const count = group === "Engine" ? 3 : 2;
      return Array.from(
        { length: count },
        (_, i) => group + " tests (shard " + (i + 1) + "/" + count + ")",
      );
    }),
  ];
  const jobs = (id) =>
    (id === 1 ? oldNames : newNames).map((name) => ({
      ...failed(id),
      name,
      conclusion:
        name ===
        (id === 1 ? "Remaining workspace tests" : "Engine tests (shard 2/3)")
          ? "failure"
          : "success",
    }));
  const logs = (id) =>
    id === 1
      ? "packages/engine test: FAIL src/a.test.ts > case\npackages/engine test: Tests 1 failed"
      : "FAIL |shared| src/a.test.ts > case\nTests 1 failed";
  assert.match(
    compareRuns(run(2), [run(1)], jobs, logs),
    /packages\/engine \| 0 \| 1 \| 0/,
  );
  // Compare the matrix against the preceding workflow and its own layout.
  const current = jobs(3);
  const singleCheck = [
    { ...failed(2), name: "Typecheck", conclusion: "success" },
    ...current.filter(({ name }) => !checks.includes(name)),
  ];
  const compare = (...groups) =>
    compareRuns(
      run(groups.length),
      groups.slice(1).map((_, index) => run(index + 1)),
      (id) => groups[id - 1],
      logs,
    );
  const combined = [
    ...current.filter(({ name }) => !images.includes(name)),
    { ...failed(1), name: "Asset checks", conclusion: "success" },
  ];
  assert.match(compare(combined, current), /Vergleich mit \[Lauf #1/);
  assert.throws(() => compare(combined, combined), /unvollständig/);
  for (const missing of images) {
    const partial = current.filter(({ name }) => name !== missing);
    assert.throws(() => compare(combined, partial), /unvollständig/);
    assert.match(
      compare(combined, partial, current),
      /Vergleich mit \[Lauf #1/,
    );
  }
  const previous = [
    ...combined.filter(({ name }) => !name.startsWith("AI tests")),
    ...ai(5).map((name) => ({ ...failed(1), name, conclusion: "success" })),
  ];
  assert.match(compare(previous, current), /Vergleich mit \[Lauf #1/);
  assert.match(
    compare(previous, previous.slice(0, -1), current),
    /Vergleich mit \[Lauf #1/,
  );
  for (const missing of ai(6))
    assert.throws(
      () =>
        compare(
          previous,
          current.filter(({ name }) => name !== missing),
        ),
      /unvollständig/,
    );
  assert.match(compare(singleCheck, current), /Vergleich mit \[Lauf #1/);
  assert.match(
    compare(singleCheck, current, current),
    /Vergleich mit \[Lauf #2/,
  );
  assert.throws(() => compare(current, singleCheck), /unvollständig/);
  for (const missing of checks) {
    const partial = current.filter(({ name }) => name !== missing);
    assert.throws(() => compare(singleCheck, partial), /unvollständig/);
    assert.match(
      compare(singleCheck, partial, current),
      /Vergleich mit \[Lauf #1/,
    );
  }
  newNames.pop();
  assert.throws(
    () => compareRuns(run(2), [run(1)], jobs, logs),
    /unvollständig/,
  );
});
