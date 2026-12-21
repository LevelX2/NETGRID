import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const suites = [
  "apps/web",
  "packages/engine",
  "packages/cards",
  "packages/runtime-data",
  "tests",
];
const testFile = /\.(test|spec)\.[cm]?[jt]sx?$/;
const spec = /^packages\/cards\/src\/specs\/.*\.card-spec\.ts$/;
const sharedPresentation =
  /^(?:packages\/cards\/src\/sets\/|apps\/web\/(?:messages\/|i18n\/card-rule-translations[./]|(?:app|features\/cards)\/card-image-manifest)|packages\/runtime-data\/src\/(?:browser-)?display-assets|scripts\/card-image-manifests\.json|data\/.*(?:card-images|manifest))/;

function git(...args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}
function paths(...args) {
  return git(...args)
    .split("\0")
    .filter(Boolean);
}

// References through a numeric definition, a printed title, a capability or a
// fixture path are invisible to a pure reverse import graph of the registry.
function references(cards) {
  const keys = new Set();
  const effects = new Set();
  for (const [file, text] of cards) {
    const slug = path.posix
      .basename(file, ".card-spec.ts")
      .replace(/^(?:[a-z0-9]+_)*[a-z]*\d+_/i, "");
    if (slug.length >= 5) keys.add(slug);
    for (const match of text.matchAll(
      /\bcardDefinitionId\s*:\s*(?:cardDefinitionId\(\s*)?(\d+)|\b(?:title\s*:|capabilityKey\s*\()\s*(?:"([^"\n]{4,})"|'([^'\n]{4,})')/g,
    ))
      keys.add(match[1] ?? match[2] ?? match[3]);
    // Effects can be shared by otherwise unrelated cards. Match their tags
    // separately so a generic effect test never proves card-specific coverage.
    const visit = (node) => {
      if (
        ts.isPropertyAssignment(node) &&
        node.name.text === "kind" &&
        ts.isStringLiteral(node.initializer) &&
        ts.isArrayLiteralExpression(node.parent.parent)
      ) {
        const owner = node.parent.parent.parent;
        if (
          ts.isPropertyAssignment(owner) &&
          /^(effects|on_|start_of_)/.test(owner.name.text)
        )
          effects.add(node.initializer.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
  }
  const pattern = (values) =>
    values.size
      ? new RegExp(
          "(?<![a-z0-9])(?:" +
            [...values].map((key) => RegExp.escape(key)).join("|") +
            ")(?![a-z0-9])",
          "i",
        )
      : null;
  return { refs: pattern(keys), effects: pattern(effects) };
}

export function selectTests({ files, changed, cards, read, fullWeb = false }) {
  const selected = new Set(changed);
  const roots = new Set(changed.filter((file) => spec.test(file)));
  const reasons = [];
  if (fullWeb) reasons.push("expliziter Web-Volltest");
  if (roots.size > 1) reasons.push("mehrere Kartendefinitionen");
  if (
    changed.some(
      (file) => !testFile.test(file) && sharedPresentation.test(file),
    )
  )
    reasons.push("gemeinsame Set-, Sprach- oder Bilddaten");
  const { refs, effects } = references(cards);
  const cardMatches = new Set(roots);
  const dynamicCatalogTests = new Set();
  const parents = new Map();
  const available = new Set([...files, ...changed]);
  const tests = files.filter((file) => testFile.test(file));
  for (const file of files) {
    if (!/\.[cm]?[jt]sx?$/.test(file) || spec.test(file)) continue;
    const source = read(file);
    // Inventory checks can refer to every published ability without ever
    // mentioning the definition, key or title of an individual card.
    if (
      roots.size &&
      testFile.test(file) &&
      file.startsWith("apps/web/") &&
      /listPublicCardViews\s*\(/.test(source) &&
      /capabilityText|canonicalCapabilityId/.test(source)
    )
      dynamicCatalogTests.add(file);
    if (
      testFile.test(file) ||
      /(?:fixture|test-utils|test-support|^tests\/)/.test(file)
    ) {
      if (refs?.test(file) || refs?.test(source)) cardMatches.add(file);
      if (effects?.test(source)) selected.add(file);
    }
    for (const { fileName } of ts.preProcessFile(source, true, true)
      .importedFiles) {
      if (!fileName.startsWith(".")) continue;
      const base = path.posix
        .join(path.posix.dirname(file), fileName)
        .replace(/\.js$/, "");
      const target = [
        base,
        base + ".ts",
        base + ".tsx",
        base + ".js",
        base + "/index.ts",
        base + "/index.tsx",
      ].find((candidate) => available.has(candidate));
      if (!target) continue;
      if (!parents.has(target)) parents.set(target, []);
      parents.get(target).push(file);
    }
  }
  // Iterating the growing Set visits indirect consumers once, including cycles.
  for (const file of cardMatches)
    for (const parent of parents.get(file) ?? []) cardMatches.add(parent);
  for (const file of cardMatches) selected.add(file);
  for (const file of selected)
    for (const parent of parents.get(file) ?? []) selected.add(parent);
  if (
    roots.size &&
    !tests.some((file) => cardMatches.has(file) && file.startsWith("apps/web/"))
  )
    reasons.push("keine Webzuordnung zur Karte");
  const affected = tests.filter(
    (file) => selected.has(file) || dynamicCatalogTests.has(file),
  );
  const plan = [];
  for (const suite of suites) {
    const prefix = suite + "/";
    const matches = affected.filter((file) => file.startsWith(prefix));
    const all =
      (suite === "apps/web" && reasons.length > 0) ||
      (suite === "packages/engine" &&
        roots.size &&
        !matches.some((file) => cardMatches.has(file))) ||
      matches.join(" ").length > 24000;
    if (all || matches.length)
      plan.push({
        suite,
        all: Boolean(all),
        files: all ? tests.filter((file) => file.startsWith(prefix)) : matches,
      });
  }
  return { reasons, plan };
}

export function worktreePlan(base, fullWeb) {
  const start = git("merge-base", "HEAD", base).trim();
  const changed = [
    ...paths("diff", "--no-renames", "--name-only", "-z", start, "--"),
    ...paths("ls-files", "-o", "--exclude-standard", "-z"),
  ];
  const read = (file) => readFileSync(path.join(root, file), "utf8");
  const files = paths(
    "ls-files",
    "-co",
    "--exclude-standard",
    "-z",
    "--",
    ...suites,
  ).filter(
    (file) => !file.includes("/e2e/") && existsSync(path.join(root, file)),
  );
  const previous = new Set(
    paths(
      "ls-tree",
      "-r",
      "-z",
      "--name-only",
      start,
      "--",
      "packages/cards/src/specs",
    ),
  );
  const cards = changed
    .filter((file) => spec.test(file))
    .map((file) => [
      file,
      (previous.has(file) ? git("show", start + ":" + file) : "") +
        "\n" +
        (existsSync(path.join(root, file)) ? read(file) : ""),
    ]);
  return { start, ...selectTests({ files, changed, cards, read, fullWeb }) };
}

function main(args) {
  if (args.some((arg) => !/^(?:--base=[^-].*|--list|--full-web)$/.test(arg)))
    throw Error("test:impact [--base=main] [--list] [--full-web]");
  const base =
    args.find((arg) => arg.startsWith("--base="))?.slice(7) ?? "main";
  const { start, reasons, plan } = worktreePlan(
    base,
    args.includes("--full-web"),
  );
  console.log("Vergleich ab " + start);
  for (const reason of reasons) console.log("Web-Volltest (" + reason + ")");
  if (!plan.length) {
    console.error("Keine zugeordneten Tests. Basis und Prüfumfang prüfen.");
    process.exitCode = 1;
  }
  for (const { suite, all, files } of plan) {
    console.log(
      suite +
        (all ? " vollständig" : " gezielt") +
        " (" +
        files.length +
        " Dateien)",
    );
    if (args.includes("--list")) {
      console.log(files.join("\n"));
      continue;
    }
    const rootSuite = suite === "tests";
    const targets = all
      ? []
      : files.map((file) => (rootSuite ? file : file.slice(suite.length + 1)));
    const result = spawnSync(
      process.execPath,
      [
        path.join(root, "node_modules/vitest/vitest.mjs"),
        "run",
        ...(rootSuite
          ? ["--dir", "tests", "--maxWorkers=1"]
          : ["--maxWorkers=6"]),
        ...targets,
      ],
      { cwd: rootSuite ? root : path.join(root, suite), stdio: "inherit" },
    );
    if (result.error) throw result.error;
    if (result.signal) throw Error(suite + " unterbrochen: " + result.signal);
    if (result.status !== 0) process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main(process.argv.slice(2));
