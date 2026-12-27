import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { replacesModules } from "../ai-test-imports.mjs";

const testCode =
  /(?:^|\/)(?:tests|test-fixtures|test-utils)\/|\.test-support\.tsx?$/;

function read(file, cache) {
  if (!cache.has(file)) {
    const code = readFileSync(file, "utf8");
    const dependencies = ts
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
      .filter(Boolean);
    const imports = dependencies.filter((candidate) =>
      testCode.test(candidate.replaceAll("\\", "/")),
    );
    // Web's React portal mocks affect app modules loaded by Vitest. The
    // package bundle contains neither the app nor React DOM. Keep the mock
    // in the original code for worker isolation and inspect all other calls.
    const sourceCode = file.replaceAll("\\", "/").includes("/apps/web/")
      ? code.replace(/\bvi\.mock\(\s*["']react-dom["']\s*,/g, "")
      : code;
    cache.set(file, {
      replaces: replacesModules(code),
      // Vitest must intercept module bindings before an optimizer can inline
      // them. App-local instance spies and fake clocks still need isolation.
      source:
        /\b(?:vi|vitest)\s*\.\s*(?:mock|doMock|unmock|doUnmock|resetModules)\b/.test(
          sourceCode,
        ) ||
        (/\bspyOn\b/.test(code) &&
          (file.replaceAll("\\", "/").includes("/packages/") ||
            /\bimport\s+\*\s+as\s+\w+\s+from\s+["'](?:@netgrid\/|[^"']*packages\/)|\bimport\s*\(/.test(
              code,
            ))),
      dependencies,
      // Configuring an Engine host replaces module-level delegates. A
      // composition can install several delegates even if a test restores one.
      processState:
        /\b(?:configure[A-Z]\w*(?:Host(?:Composition)?|RuntimeBootstrap)|initializeRuntimeComposition|initializeStateRuntimeBootstrap|installRuntimePortBindings|resetDamageCoreHostForTests)\b/.test(
          code,
        ) ||
        /\b(?:globalThis|process\.(?:env|on|chdir)|setSystemTime|useFakeTimers|mock\.module)\b/.test(
          code,
        ),
      imports,
    });
  }
  return cache.get(file);
}

// Module mocks and spies change modules that a reused worker would share.
// Fixtures pass the isolation on to every test that imports them.
export function inspectTest(test, cache) {
  const files = new Set([test]);
  let replaces = false,
    processState = false,
    source = false;
  for (const file of files) {
    const info = read(file, cache);
    replaces ||= info.replaces;
    processState ||= info.processState;
    source ||= info.source;
    for (const imported of info.imports) files.add(imported);
  }
  return { replaces, processState, source };
}

export function needsOwnWorker(
  test,
  cache = new Map(),
  { isolateProcessState = false } = {},
) {
  const info = inspectTest(test, cache);
  return info.replaces || (isolateProcessState && info.processState);
}
