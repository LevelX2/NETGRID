import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { replacesModules } from "../ai-test-imports.mjs";

const testCode = /(?:^|\/)(?:tests|test-fixtures)\/|\.test-support\.tsx?$/;

function read(file, cache) {
  if (!cache.has(file)) {
    const code = readFileSync(file, "utf8");
    const imports = ts
      .preProcessFile(code, true, true)
      .importedFiles.filter(({ fileName }) => fileName.startsWith("."))
      .map(({ fileName }) => path.resolve(path.dirname(file), fileName))
      .map((base) =>
        [
          base,
          base.replace(/\.js$/, ".ts"),
          base + ".ts",
          base + ".tsx",
          path.join(base, "index.ts"),
        ].find(
          (candidate) => /\.tsx?$/.test(candidate) && existsSync(candidate),
        ),
      )
      .filter(
        (candidate) =>
          candidate && testCode.test(candidate.replaceAll("\\", "/")),
      );
    cache.set(file, { replaces: replacesModules(code), imports });
  }
  return cache.get(file);
}

// Module mocks and spies change modules that a reused worker would share.
// Fixtures pass the isolation on to every test that imports them.
export function needsOwnWorker(test, cache = new Map()) {
  const files = new Set([test]);
  for (const file of files) {
    const { replaces, imports } = read(file, cache);
    if (replaces) return true;
    for (const imported of imports) files.add(imported);
  }
  return false;
}
