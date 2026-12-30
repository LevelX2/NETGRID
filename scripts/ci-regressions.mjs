import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

function suiteName(name) {
  const group = name.replace(/ \(shard \d+\/\d+\)$/, "");
  if (group === "Engine tests") return "packages/engine";
  if (group === "Architecture and contracts")
    return "Static checks and contracts";
  return group;
}

// Only use Vitest's final FAIL records, never the progress display, stack
// traces, assertions or application output. Reconcile with each package total.
// A failed job without a complete inventory cannot be used as a baseline.
export function failures(job, log) {
  const counts = new Map();
  const names = new Set();
  for (const raw of log.split(/\r?\n/)) {
    const line = stripVTControlCharacters(raw)
      .replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z\s+/, "")
      .trim();
    const prefix = line.match(/^(packages\/[\w-]+) test:\s*/);
    const suite = prefix?.[1] ?? suiteName(job);
    const text = line.slice(prefix?.[0].length ?? 0);
    // The Vitest project only names the worker, not the test.
    const failure = text.match(
      /^FAIL\s+(?:\|?\s*(?:source|bundled|shared|isolated|root)\s*\|?\s+)?(.+\.(?:test|spec)\.[cm]?[jt]sx?) > (.+)$/,
    );
    if (failure) {
      names.add(suite + " / " + failure[1] + " > " + failure[2]);
    } else if (/^FAIL\s+/.test(text)) return null;
    const total = text.match(/^Tests\s+(\d+) failed\b/);
    if (total) counts.set(suite, (counts.get(suite) ?? 0) + Number(total[1]));
  }
  if (
    !counts.size ||
    [...counts.values()].reduce((a, b) => a + b, 0) !== names.size ||
    [...counts].some(
      ([suite, count]) =>
        [...names].filter((key) => key.startsWith(suite + " / ")).length !==
        count,
    )
  )
    return null;
  return names;
}

// Linux runs beside the tests. The optional Windows and signing jobs use
// the same prefix. None of these jobs has a Vitest failure inventory.
const packageJob = "Verified update packages for protected main";
function members(jobs) {
  const split = jobs.some(({ name }) => name === "Architecture and contracts");
  return jobs.filter(
    ({ name }) =>
      !(split && name === "Static checks and contracts") &&
      name !== "AI timing plan" &&
      name !== "Test suite" &&
      name !== "CI regression comparison" &&
      name !== packageJob &&
      !name.startsWith(packageJob + " / "),
  );
}

export function complete(jobs, expected) {
  const groups = members(jobs);
  return (
    groups.length === expected.length &&
    expected.every((name) =>
      groups.some(
        (job) =>
          job.name === name &&
          job.status === "completed" &&
          ["success", "failure"].includes(job.conclusion),
      ),
    )
  );
}

export function difference(previous, current) {
  return {
    added: [...current].filter((test) => !previous.has(test)).sort(),
    removed: [...previous].filter((test) => !current.has(test)).sort(),
    unchanged: [...current].filter((test) => previous.has(test)).sort(),
  };
}

function display(name) {
  return name
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// Compact the display only after comparing every distinct test. Keep language
// combinations together, so a missing combination cannot appear in the report.
function languageVariants(items) {
  const groups = new Map();
  for (const name of items) {
    const [file, ...parts] = name.split(" > ");
    const title = parts.join(" > ");
    const words = title.split(/\b(de|en|fr)\b/g);
    const key = JSON.stringify([file, words.filter((_, i) => i % 2 === 0)]);
    if (!groups.has(key)) groups.set(key, { name, file, words, variants: [] });
    groups
      .get(key)
      .variants.push(words.filter((_, i) => i % 2 === 1).join("/"));
  }
  return [...groups.values()].map(({ name, file, words, variants }) => {
    if (variants.length === 1) return name;
    const title = words
      .map((word, i) => (i % 2 ? "{" + (i + 1) / 2 + "}" : word))
      .join("");
    return file + " > " + title + " (" + variants.join(", ") + ")";
  });
}

export function summary(previous, current, previousRun) {
  const { added, removed, unchanged } = difference(previous, current);
  const groups = new Map([["Web tests", [0, 0, 0]]]);
  for (const [index, tests] of [added, unchanged, removed].entries()) {
    for (const test of tests) {
      const group = test.split(" / ", 1)[0];
      if (!groups.has(group)) groups.set(group, [0, 0, 0]);
      groups.get(group)[index]++;
    }
  }
  const output = [
    "## Vitest-Vergleich mit main",
    "Vergleich mit [Lauf #" +
      previousRun.run_number +
      "](" +
      previousRun.html_url +
      ") auf " +
      previousRun.head_sha.slice(0, 10) +
      ". Zuordnung über Testgruppe, Datei und vollständigen Testnamen.",
    "",
    "| Prüfgruppe | Neu fehlgeschlagen | Weiterhin fehlgeschlagen | Nicht mehr als Fehler gemeldet |",
    "|---|---:|---:|---:|",
    ...[...groups].map(
      ([group, counts]) =>
        "| " +
        display(group).replaceAll("|", "&#124;") +
        " | " +
        counts.join(" | ") +
        " |",
    ),
    "| **Gesamt** | " +
      added.length +
      " | " +
      unchanged.length +
      " | " +
      removed.length +
      " |",
    "",
    "Umbenannte oder entfernte Tests können aus der Fehlerliste verschwinden. Die ursprünglichen Prüfergebnisse bleiben maßgeblich.",
  ];
  for (const [label, items] of [
    ["Neu", added],
    ["Nicht mehr gemeldet", removed],
    ["Weiterhin gemeldet", unchanged],
  ]) {
    if (!items.length) continue;
    output.push(
      "",
      "<details><summary>" + label + " (" + items.length + ")</summary>",
      "",
      "<pre>",
    );
    const lines = languageVariants(items);
    for (const name of lines.slice(0, 400))
      output.push(display(name.length > 450 ? name.slice(0, 449) + "…" : name));
    if (lines.length > 400) output.push("Weitere Fälle siehe Testjobs.");
    output.push("</pre>", "", "</details>");
  }
  return output.join("\n") + "\n";
}

// A failed, explicitly named game-image preparation step is infrastructure,
// not a missing Vitest assertion. GitHub step conclusions establish that
// distinction; a marker printed in an unrelated/successful step cannot do so.
const imagePreparationStep = new Map([
  [
    "Static checks and contracts",
    "Prepare bound game images for activation check",
  ],
  ["Asset checks", "Prepare bound game images for activation check"],
  ["Game image checks", "Prepare bound game images for activation check"],
  ["Web tests", "Prepare bound game images for Web tests"],
]);
function cleanLine(raw) {
  return stripVTControlCharacters(raw)
    .replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z\s+/, "")
    .trim();
}
function safeMetadataDenial(line) {
  const match = line.match(
    /^card_asset_public_fetch_invalid:((?:anonymous|actions)_http:(?:repository|release|tag_ref|assets_page_[1-9]\d{0,2}):[1-5]\d{2})(?: (.*))?$/,
  );
  if (!match) return null;
  const known = new Map();
  // Only bounded diagnostics produced by the public fetcher; never return an
  // original log line, response body, arbitrary token or URL.
  for (const token of (match[2] ?? "").split(" ")) {
    const field = token.match(
      /^(metadata_requests|x-ratelimit-limit|x-ratelimit-remaining|x-ratelimit-reset|x-ratelimit-used|retry-after)=([0-9]{1,14})$/,
    );
    if (field && !known.has(field[1])) known.set(field[1], field[2]);
    if (token === "x-ratelimit-resource=core")
      known.set("x-ratelimit-resource", "core");
  }
  return [
    match[1],
    ...[...known].map(([key, value]) => key + "=" + value),
  ].join(" ");
}
function imageMetadataDenial(log) {
  let action;
  const proofs = [];
  for (const raw of log.split(/\r?\n/)) {
    const line = cleanLine(raw);
    const begin = line.match(
      /^##\[start-action display=Verify and prepare the selected game images;id=([\w.-]+)\]$/,
    );
    if (begin) {
      action = { id: begin[1], reasons: [] };
      continue;
    }
    if (!action) continue;
    const end = line.match(
      /^##\[end-action id=([\w.-]+);outcome=(\w+);conclusion=(\w+);duration_ms=\d+\]$/,
    );
    if (end?.[1] === action.id) {
      if (
        end[2] === "failure" &&
        end[3] === "failure" &&
        action.reasons.length === 1
      )
        proofs.push(action.reasons[0]);
      action = undefined;
      continue;
    }
    const reason = safeMetadataDenial(line);
    if (reason) action.reasons.push(reason);
  }
  return proofs.length === 1 ? proofs[0] : null;
}
function imageInfrastructureFailure(job, log) {
  const step = imagePreparationStep.get(suiteName(job.name));
  if (!step || !Array.isArray(job.steps)) return null;
  const matched = job.steps.filter(({ name }) => name === step);
  if (
    matched.length !== 1 ||
    matched[0].status !== "completed" ||
    matched[0].conclusion !== "failure"
  )
    return null;
  return {
    step,
    reason: imageMetadataDenial(log) ?? "kein eindeutiger HTTP-Metadatenbeleg",
    otherFailed: job.steps.some(
      (s) => s.name !== step && s.conclusion === "failure",
    ),
  };
}
class ComparisonUnavailable extends Error {
  constructor(lines) {
    super(lines.join("\n"));
    // Do not emit a zero-failure table or claim partial test inventories are
    // comparable. The CLI writes this separate report and exits unsuccessfully.
    this.report = [
      "## Vitest-Vergleich mit main",
      "",
      "**Vergleich nicht möglich.** Der CI-Lauf bleibt fehlgeschlagen; vorhandene Teilbestände werden nicht als vollständiger Fehlerbestand gewertet.",
      "",
      "<pre>",
      display(this.message),
      "</pre>",
      "",
    ].join("\n");
  }
}

// The last unsplit main run is still comparable: engine failures used the
// pnpm package prefix, and the old static job contained all three checks.
const typechecks = ["Typecheck (AI)", "Typecheck (workspace and E2E)"];
const aiGroups = (count) =>
  Array.from(
    { length: count },
    (_, i) => "AI tests (shard " + (i + 1) + "/" + count + ")",
  );
const imageChecks = ["Game image checks", "Production image checks"];
const splitGroups = [
  "Architecture and contracts",
  ...typechecks,
  ...imageChecks,
  "Engine tests (shard 1/3)",
  "Engine tests (shard 2/3)",
  "Engine tests (shard 3/3)",
  "Server tests (shard 1/2)",
  "Server tests (shard 2/2)",
  "Web tests (shard 1/2)",
  "Web tests (shard 2/2)",
];

export function compareRuns(current, runs, jobsFor, logFor) {
  const jobs = members(jobsFor(current.id));
  const names = jobs.map((job) => job.name);
  const split = names.some((name) => splitGroups.includes(name));
  if (
    (split
      ? ![...splitGroups, ...aiGroups(6)].every((name) => names.includes(name))
      : !names.includes("Web tests")) ||
    new Set(names).size !== names.length ||
    !complete(jobs, names)
  )
    throw Error("Der aktuelle Lauf ist unvollständig.");
  const collect = (jobs) => {
    const result = new Set(),
      incomplete = [],
      infrastructure = [];
    for (const job of members(jobs)) {
      if (job.conclusion === "success") continue;
      const log = logFor(job.id);
      const infra = imageInfrastructureFailure(job, log);
      if (infra) infrastructure.push({ job: job.name, ...infra });
      const tests = failures(job.name, log);
      // A known failed preparation with no other failed step explains why
      // the job is red, but does not constitute a complete test inventory.
      if (!tests && (!infra || infra.otherFailed)) incomplete.push(job.name);
      for (const name of tests ?? []) result.add(name);
    }
    return { result, incomplete, infrastructure };
  };
  const infrastructureText = ({ job, step, reason }) =>
    "Infrastrukturfehler für " + job + " – " + step + ": " + reason;
  const failed = collect(jobs);
  if (failed.infrastructure.length || failed.incomplete.length)
    throw new ComparisonUnavailable([
      ...failed.infrastructure.map(infrastructureText),
      ...failed.incomplete.map(
        (job) => "Kein vollständiger Vitest-Fehlerbestand für " + job,
      ),
    ]);
  const exclusions = [];
  for (const run of runs
    .filter(
      (run) =>
        run.run_number < current.run_number &&
        ["workflow_dispatch", "push"].includes(run.event) &&
        run.head_branch === "main" &&
        run.status === "completed" &&
        ["failure", "success"].includes(run.conclusion),
    )
    .sort((a, b) => b.run_number - a.run_number)) {
    const baseline = jobsFor(run.id);
    let expected = names;
    if (split && !baseline.some((job) => splitGroups.includes(job.name))) {
      expected = [
        ...names.filter((name) => !splitGroups.includes(name)),
        "Web tests",
        "Server tests",
        "Static checks and contracts",
      ];
    } else if (split && baseline.some((job) => job.name === "Typecheck")) {
      // Only a previous run can have the combined Typecheck job.
      expected = [
        ...names.filter((name) => !typechecks.includes(name)),
        "Typecheck",
      ];
    }
    // Only the old combined job can substitute for both previous image jobs.
    if (
      expected.includes(imageChecks[0]) &&
      baseline.some((job) => job.name === "Asset checks")
    ) {
      expected = [
        ...expected.filter((name) => !imageChecks.includes(name)),
        "Asset checks",
      ];
    }
    // The last five-way run is comparable only with its entire AI matrix.
    if (
      expected.includes("AI tests (shard 6/6)") &&
      baseline.some(({ name }) => name === "AI tests (shard 1/5)")
    ) {
      expected = [
        ...expected.filter((name) => !aiGroups(6).includes(name)),
        ...aiGroups(5),
      ];
    }
    if (!complete(baseline, expected)) continue;
    const previous = collect(baseline);
    if (previous.infrastructure.length || previous.incomplete.length) {
      for (const entry of previous.infrastructure)
        exclusions.push(
          "Lauf #" +
            run.run_number +
            " wegen " +
            display(infrastructureText(entry)) +
            ".",
        );
      for (const job of previous.incomplete)
        exclusions.push(
          "Lauf #" +
            run.run_number +
            " ohne vollständige Fehlerliste für " +
            display(job) +
            ".",
        );
      continue;
    }
    return [summary(previous.result, failed.result, run), ...exclusions].join(
      "\n",
    );
  }
  throw Error(
    [
      "Kein vollständiger früherer main-Lauf mit denselben Testgruppen verfügbar.",
      ...exclusions,
    ].join("\n"),
  );
}

function api(resource) {
  // Vitest emits ANSI in Actions logs. Keep the stream in memory only and
  // remove control sequences before matching. Never relay raw logs to CI.
  const args = [
    "api",
    "repos/" + process.env.GITHUB_REPOSITORY + "/actions/" + resource,
  ];
  if (resource.endsWith("/logs")) args.push("--allow-escape-sequences");
  const result = spawnSync("gh", args, {
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw Error(
      "GitHub-Abruf fehlgeschlagen: " +
        resource +
        " (Exit " +
        result.status +
        ")",
    );
  return result.stdout;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const current = {
    id: process.env.GITHUB_RUN_ID,
    run_number: Number(process.env.GITHUB_RUN_NUMBER),
  };
  const runs = JSON.parse(
    api("workflows/ci.yml/runs?branch=main&status=completed&per_page=100"),
  );
  try {
    const text = compareRuns(
      current,
      runs.workflow_runs,
      (id) => JSON.parse(api("runs/" + id + "/jobs?per_page=100")).jobs,
      (id) => api("jobs/" + id + "/logs"),
    );
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  } catch (error) {
    if (!(error instanceof ComparisonUnavailable)) throw error;
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, error.report);
    console.error(error.message);
    process.exitCode = 1;
  }
}
