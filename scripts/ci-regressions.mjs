import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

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
    const suite = prefix?.[1] ?? job.replace(/ \(shard \d+\/\d+\)$/, "");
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

// The reusable packaging workflow runs beside this report, outside the
// Vitest matrix. GitHub prefixes its child jobs with the caller's name.
const packageJob = "Verified update packages for protected main";
function members(jobs) {
  return jobs.filter(
    ({ name }) =>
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

export function compareRuns(current, runs, jobsFor, logFor) {
  const jobs = members(jobsFor(current.id));
  const names = jobs.map((job) => job.name);
  if (!names.includes("Web tests") || !complete(jobs, names))
    throw Error("Der aktuelle Lauf ist unvollständig.");
  const collect = (jobs) => {
    const result = new Set();
    for (const job of members(jobs)) {
      if (job.conclusion === "success") continue;
      const tests = failures(job.name, logFor(job.id));
      if (!tests) return { incomplete: job.name };
      for (const name of tests) result.add(name);
    }
    return { result };
  };
  const failed = collect(jobs);
  if (failed.incomplete)
    throw Error(
      "Kein vollständiger Vitest-Fehlerbestand für " + failed.incomplete,
    );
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
    if (!complete(baseline, names)) continue;
    const previous = collect(baseline);
    if (previous.incomplete) {
      exclusions.push(
        "Lauf #" +
          run.run_number +
          " ohne vollständige Fehlerliste für " +
          display(previous.incomplete) +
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
  const text = compareRuns(
    current,
    runs.workflow_runs,
    (id) => JSON.parse(api("runs/" + id + "/jobs?per_page=100")).jobs,
    (id) => api("jobs/" + id + "/logs"),
  );
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}
