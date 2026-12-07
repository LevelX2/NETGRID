import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const packageRoots = ["apps", "packages"];

function normalizedAbsolute(filePath) {
  const normalized = path.resolve(filePath).replaceAll("\\", "/");
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function collectTestFiles(directory, excludedDirectory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (
      entry.name === "node_modules" ||
      entry.name === ".next" ||
      entry.name === "dist" ||
      entry.name === "coverage"
    )
      continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (absolutePath !== excludedDirectory)
        files.push(...collectTestFiles(absolutePath, excludedDirectory));
      continue;
    }
    if (/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(entry.name))
      files.push(normalizedAbsolute(absolutePath));
  }
  return files;
}

function packageDirectories() {
  return packageRoots.flatMap((relativeRoot) => {
    const absoluteRoot = path.join(rootDir, relativeRoot);
    if (!existsSync(absoluteRoot)) return [];
    return readdirSync(absoluteRoot, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() &&
          existsSync(path.join(absoluteRoot, entry.name, "package.json")),
      )
      .map((entry) => path.join(absoluteRoot, entry.name));
  });
}

function listedTestFiles(directory, args = []) {
  const vitestEntrypoint = path.join(
    rootDir,
    "node_modules",
    "vitest",
    "vitest.mjs",
  );
  const output = execFileSync(
    process.execPath,
    [vitestEntrypoint, "list", ...args, "--filesOnly", "--json"],
    {
      cwd: directory,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  const registrations = JSON.parse(output);
  return registrations.map((registration) =>
    normalizedAbsolute(registration.file),
  );
}

const failures = [];
function checkTestCommand(label, directory, files, script) {
  if (files.length === 0 && !script?.startsWith("vitest ")) return;
  // Use the selectors from the command that actually runs this suite.
  const words = script?.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
  if (
    words[0] !== "vitest" ||
    words[1] !== "run" ||
    words.some((word) => /^(?:&&|\|\||[;|])$/.test(word))
  ) {
    failures.push(
      label +
        ": cannot verify test discovery for " +
        (script ?? "missing test command"),
    );
    return;
  }
  const args = words
    .slice(2)
    .map((word) =>
      word.replace(
        /"([^"]*)"|'([^']*)'/g,
        (_, double, single) => double ?? single,
      ),
    );
  checkSelection(label, files, listedTestFiles(directory, args));
}

function checkSelection(label, physicalFiles, listed) {
  const expected = new Set(physicalFiles);
  const seen = new Set();
  for (const file of listed) {
    if (!expected.has(file) || seen.has(file))
      failures.push(
        `${label}: unexpected or repeated suite ${path.relative(rootDir, file)}`,
      );
    seen.add(file);
  }
  for (const file of expected) {
    if (!seen.has(file)) {
      failures.push(`${label}: missing suite ${path.relative(rootDir, file)}`);
      continue;
    }
    // A collected test module registers its own cases when Vitest loads it.
    // Shared fixtures and case modules can still be imported normally.
    const { importedFiles } = ts.preProcessFile(
      readFileSync(file, "utf8"),
      true,
      true,
    );
    for (const { fileName } of importedFiles)
      if (/\.(?:test|spec)(?:\.[cm]?[jt]sx?)?$/.test(fileName))
        failures.push(
          `${label}: ${path.relative(rootDir, file)} imports a separate suite ${fileName}`,
        );
  }
}
for (const packageDirectory of packageDirectories()) {
  const packageJson = JSON.parse(
    readFileSync(path.join(packageDirectory, "package.json"), "utf8"),
  );
  checkTestCommand(
    packageJson.name,
    packageDirectory,
    collectTestFiles(packageDirectory),
    packageJson.scripts?.test,
  );
}

const tests = path.join(rootDir, "tests");
const rootPackage = JSON.parse(
  readFileSync(path.join(rootDir, "package.json"), "utf8"),
);
checkTestCommand(
  "tests",
  rootDir,
  collectTestFiles(tests, path.join(tests, "e2e")),
  rootPackage.scripts?.["test:root"],
);

if (failures.length > 0) {
  console.error("Vitest discovery failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Vitest discovery covers the package and root test suites.");
}
