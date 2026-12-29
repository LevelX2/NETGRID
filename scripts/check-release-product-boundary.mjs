import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptsRoot = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptsRoot, "..");
const policyPath = resolve(scriptsRoot, "release-product-boundary.json");

export function normalizePath(value) {
  return String(value).replaceAll("\\", "/").replace(/^\.\//, "");
}

export function wildcardPattern(pattern) {
  const normalized = normalizePath(pattern);
  let expression = "";
  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index];
    const next = normalized[index + 1];
    if (character === "*" && next === "*") {
      expression += ".*";
      index += 1;
    } else if (character === "*") {
      expression += "[^/]*";
    } else if (character === "?") {
      expression += "[^/]";
    } else {
      expression += character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${expression}$`);
}

export function matchesPattern(file, pattern) {
  return wildcardPattern(pattern).test(normalizePath(file));
}

export function classifyPath(file, policy) {
  const normalized = normalizePath(file);
  for (const classification of policy.classifications) {
    if ((classification.paths ?? []).includes(normalized)) {
      return classification.id;
    }
  }
  for (const classification of policy.classifications) {
    if (
      (classification.patterns ?? []).some((pattern) =>
        matchesPattern(normalized, pattern),
      )
    ) {
      return classification.id;
    }
  }
  return undefined;
}

export function auditTrackedFiles(files, policy) {
  const findings = [];
  const counts = new Map();

  for (const file of files.map(normalizePath)) {
    const trackedException = (policy.allowedTrackedExceptions ?? []).includes(
      file,
    );
    const forbidden = trackedException
      ? undefined
      : policy.forbiddenTrackedPatterns.find((pattern) =>
          matchesPattern(file, pattern),
        );
    if (forbidden) {
      findings.push(`${file}: versionierte Datei verletzt ${forbidden}`);
    }

    if (file.startsWith("data/")) {
      const classification = classifyPath(file, policy);
      if (!classification) {
        findings.push(`${file}: keine Releaseklassifikation`);
      } else {
        counts.set(classification, (counts.get(classification) ?? 0) + 1);
      }
    }
  }

  return {
    findings,
    counts: Object.fromEntries([...counts.entries()].sort()),
  };
}

export function auditRuntimeDataImports(files, policy, readSource) {
  const findings = [];
  const importPattern =
    /(?:from\s+|import\s*\()["']([^"']*data\/(?:ai|card-assets|decks|scenarios)\/[^"']+\.json)["']/g;

  for (const file of files.map(normalizePath)) {
    const isRuntimeConsumer = policy.runtimeDataConsumerRoots.some((root) =>
      file.startsWith(root),
    );
    const isDevelopmentSource = policy.developmentSourceRoots.some((root) =>
      file.startsWith(root),
    );
    const isTestSource =
      /\.test\.[cm]?[jt]sx?$/.test(file) ||
      file.includes("/test-fixtures/") ||
      file.includes(".test-support.");
    if (
      !isRuntimeConsumer ||
      isDevelopmentSource ||
      isTestSource ||
      file.startsWith(policy.runtimeDataAuthorityRoot)
    ) {
      continue;
    }

    const source = readSource(file);
    for (const match of source.matchAll(importPattern)) {
      findings.push(
        `${file}: direkter Produktdatenimport ${match[1]} umgeht @netgrid/runtime-data`,
      );
    }
  }

  return findings;
}

function loadPolicy() {
  const policy = JSON.parse(readFileSync(policyPath, "utf8"));
  if (policy.schemaVersion !== "netgrid-release-product-boundary-v1") {
    throw new Error("Unbekannte Releasegrenzen-Schemaversion.");
  }
  return policy;
}

function trackedFiles() {
  const output = execFileSync("git", ["ls-files", "-z"], {
    cwd: repositoryRoot,
    encoding: "utf8",
    // The full index includes all localized card assets and exceeds 1 MiB.
    maxBuffer: 64 * 1024 * 1024,
  });
  return output.split("\0").filter(Boolean);
}

function runSelfTest() {
  const policy = loadPolicy();
  const expected = new Map([
    ["data/card-assets/browser-display-assets.json", "product_optional"],
    [
      "data/card-assets/french-card-shells/maintenance-window/art/maintenance_window_mw-c69.png",
      "development_gate",
    ],
    ["data/ai/card-set-ai-readiness-v1.json", "product_runtime"],
    ["data/decks/deck-format-profiles-0.8.json", "product_runtime"],
    ["data/decks/deck-snapshots-0.8.json", "development_gate"],
    ["data/scenarios/ai-vs-ai-smoke-replay.json", "development_gate"],
    [
      "data/card-assets/maintenance-window/cards.images.json",
      "product_optional",
    ],
    [
      "data/local-assets/card-images/generated-maintenance-window/card-de-0123456789abcdef.webp",
      "product_optional",
    ],
    [
      "data/local-assets/card-images/generated-maintenance-window/review.json",
      "development_gate",
    ],
    [
      "data/local-assets/card-images/generated-agendas/simple_agenda.webp",
      "development_gate",
    ],
    ["data/local/example.json", "local_runtime"],
    ["data/local-assets/private/source.png", "private_asset"],
  ]);

  for (const [file, classification] of expected) {
    const actual = classifyPath(file, policy);
    if (actual !== classification) {
      throw new Error(
        `Selftest: ${file} wurde als ${actual ?? "unbekannt"} statt ${classification} klassifiziert.`,
      );
    }
  }

  const negative = auditTrackedFiles(
    ["data/runtime/multiplayer/netgrid.sqlite", "data/unknown/file.json"],
    policy,
  );
  if (
    JSON.stringify([...negative.findings].sort()) !==
    JSON.stringify(
      [
        "data/runtime/multiplayer/netgrid.sqlite: versionierte Datei verletzt **/*.sqlite",
        "data/unknown/file.json: keine Releaseklassifikation",
      ].sort(),
    )
  ) {
    throw new Error(
      `Selftest: unerwartete Trackingsbefunde ${JSON.stringify(negative.findings)}.`,
    );
  }

  const runtimeConsumer = "apps/server/src/example.ts";
  const developmentConsumer = "packages/ai/src/simulation/example.ts";
  const importFindings = auditRuntimeDataImports(
    [runtimeConsumer, developmentConsumer],
    policy,
    (file) =>
      file === runtimeConsumer
        ? 'import data from "../../../data/ai/example.json";'
        : 'import data from "../../../../data/ai/example.json";',
  );
  if (
    importFindings.length !== 1 ||
    importFindings[0] !==
      `${runtimeConsumer}: direkter Produktdatenimport ../../../data/ai/example.json umgeht @netgrid/runtime-data`
  ) {
    throw new Error(
      `Selftest: unerwartete Runtime-Datenimportbefunde ${JSON.stringify(importFindings)}.`,
    );
  }

  process.stdout.write("RELEASE_PRODUCT_BOUNDARY_SELFTEST_OK\n");
}

function runAudit() {
  const policy = loadPolicy();
  const files = trackedFiles();
  const result = auditTrackedFiles(files, policy);
  result.findings.push(
    ...auditRuntimeDataImports(files, policy, (file) =>
      readFileSync(resolve(repositoryRoot, file), "utf8"),
    ),
  );
  if (result.findings.length > 0) {
    process.stderr.write(`${result.findings.join("\n")}\n`);
    process.exitCode = 1;
    return;
  }
  process.stdout.write(
    `RELEASE_PRODUCT_BOUNDARY_OK ${JSON.stringify(result.counts)}\n`,
  );
}

const isMain =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes("--self-test")) runSelfTest();
  else runAudit();
}
