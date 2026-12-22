import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { aiTestImports } from "./ai-test-imports.mjs";

test("Vitest entdeckt die angeforderten Projekttests ohne lokale Produktionskopien", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-test-discovery-"));
  const modules = fileURLToPath(new URL("../node_modules", import.meta.url));
  const link = path.join(root, "node_modules");
  symlinkSync(modules, link, process.platform === "win32" ? "junction" : "dir");
  t.after(() => {
    unlinkSync(link);
    assert.equal(path.dirname(root), path.resolve(tmpdir()));
    rmSync(root, { recursive: true });
  });
  copyFileSync(
    new URL("../vitest.config.ts", import.meta.url),
    path.join(root, "vitest.config.ts"),
  );
  writeFileSync(path.join(root, "package.json"), '{"type":"module"}');
  for (const prefix of [
    "",
    "data/local/set-design-studio/source-integration/",
    "studio/data/jobs/preserved-integration/",
  ]) {
    const file = path.join(
      root,
      prefix,
      "tests/maintenance-window/card.test.ts",
    );
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
      file,
      'import { test } from "vitest"; test("card", () => {});\n',
    );
  }
  const output = execFileSync(
    process.execPath,
    [
      path.join(modules, "vitest/vitest.mjs"),
      "list",
      "tests/maintenance-window",
      "--filesOnly",
      "--json",
    ],
    { cwd: root, encoding: "utf8", windowsHide: true, timeout: 180_000 },
  );
  const files = JSON.parse(output).map((entry) =>
    path.relative(root, entry.file).replaceAll("\\", "/"),
  );
  assert.deepEqual(files, ["tests/maintenance-window/card.test.ts"]);
});

test("Die Dateierkennung erfasst Importtests und deren native Suite läuft regulär", (t) => {
  const root = mkdtempSync(
    path.join(tmpdir(), "netgrid-import-test-discovery-"),
  );
  const modules = fileURLToPath(new URL("../node_modules", import.meta.url));
  const link = path.join(root, "node_modules");
  symlinkSync(modules, link, process.platform === "win32" ? "junction" : "dir");
  t.after(() => {
    unlinkSync(link);
    assert.equal(path.dirname(root), path.resolve(tmpdir()));
    rmSync(root, { recursive: true });
  });
  copyFileSync(
    new URL("../vitest.config.ts", import.meta.url),
    path.join(root, "vitest.config.ts"),
  );
  writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({
      type: "module",
      scripts: { "test:root": "vitest run --dir tests" },
    }),
  );
  const packageDirectory = path.join(root, "packages/discovery-fixture");
  mkdirSync(packageDirectory, { recursive: true });
  mkdirSync(path.join(root, "fixtures"));
  mkdirSync(path.join(root, "scripts"));
  mkdirSync(path.join(root, "tests/specs"), { recursive: true });
  mkdirSync(path.join(root, "tests/e2e"));
  writeFileSync(
    path.join(root, "tests/specs/root.test.ts"),
    'import { test } from "vitest"; test("root", () => {});',
  );
  writeFileSync(
    path.join(root, "tests/e2e/browser.spec.ts"),
    'throw new Error("Playwright only");',
  );
  writeFileSync(
    path.join(packageDirectory, "package.json"),
    JSON.stringify({
      name: "@netgrid/discovery-fixture",
      type: "module",
      scripts: { test: "vitest run" },
    }),
  );
  writeFileSync(
    path.join(root, "fixtures/shared-cases.ts"),
    'import { test, expect } from "vitest"; test("imported native case", () => { expect(2 + 3).toBe(5); });\n',
  );
  writeFileSync(
    path.join(packageDirectory, "imported.test.ts"),
    'import "../../fixtures/shared-cases.ts";\n',
  );
  const gate = path.join(root, "scripts/check-vitest-discovery.mjs");
  copyFileSync(new URL("./check-vitest-discovery.mjs", import.meta.url), gate);
  const discovered = execFileSync(process.execPath, [gate], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    timeout: 180_000,
  });
  assert.match(discovered, /covers the package and root test suites/);
  const executed = execFileSync(
    process.execPath,
    [
      path.join(modules, "vitest/vitest.mjs"),
      "run",
      "imported.test.ts",
      "--maxWorkers=1",
      "--reporter=json",
    ],
    {
      cwd: packageDirectory,
      encoding: "utf8",
      windowsHide: true,
      timeout: 180_000,
    },
  );
  const report = JSON.parse(executed);
  assert.equal(report.success, true);
  assert.deepEqual(
    report.testResults.flatMap((suite) =>
      suite.assertionResults.map(({ title, status }) => ({ title, status })),
    ),
    [{ title: "imported native case", status: "passed" }],
  );
  writeFileSync(
    path.join(packageDirectory, "duplicate.test.ts"),
    'import "../../tests/specs/root.test";',
  );
  assert.throws(
    () =>
      execFileSync(process.execPath, [gate], {
        cwd: root,
        encoding: "utf8",
        stdio: "pipe",
      }),
    (error) =>
      error.status === 1 && error.stderr.includes("imports a separate suite"),
  );
  writeFileSync(
    path.join(packageDirectory, "package.json"),
    JSON.stringify({
      name: "@netgrid/discovery-fixture",
      scripts: { test: 'vitest run "imported.test.ts"' },
    }),
  );
  assert.throws(
    () =>
      execFileSync(process.execPath, [gate], {
        cwd: root,
        encoding: "utf8",
        stdio: "pipe",
      }),
    (error) =>
      error.status === 1 &&
      error.stderr.includes("missing suite") &&
      error.stderr.includes("duplicate.test.ts"),
  );
  writeFileSync(
    path.join(packageDirectory, "package.json"),
    '{"name":"@netgrid/discovery-fixture"}',
  );
  assert.throws(
    () =>
      execFileSync(process.execPath, [gate], {
        cwd: root,
        encoding: "utf8",
        stdio: "pipe",
      }),
    (error) =>
      error.status === 1 && error.stderr.includes("missing test command"),
  );
});

test("AI shards keep mocks and unresolved imports on source through indirect imports", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-ai-imports-"));
  t.after(() => rmSync(root, { recursive: true }));
  const files = {
    "public.test.ts":
      'import "@netgrid/cards/planning"; import "../example.json";',
    "spy.test.ts": 'import { vi } from "vitest"; vi.spyOn(registry, "lookup");',
    "fixture.test.ts": 'import "./helper";',
    "helper.ts": 'import "./cycle";',
    "cycle.ts":
      'import "./helper"; import { vi } from "vitest"; vi.mock("example");',
    "internal.test.ts": 'import "./support";',
    "support/index.ts":
      'export * from "../../../engine/src/test-fixtures/index";',
  };
  mkdirSync(path.join(root, "src", "support"), { recursive: true });
  for (const [file, content] of Object.entries(files))
    writeFileSync(path.join(root, "src", file), content);
  assert.deepEqual(aiTestImports(root), {
    bundled: ["src/public.test.ts"],
    imports: ["@netgrid/cards/planning"],
  });
});

test("AI tests share implementation entry points and preserve local support modules", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-ai-entries-"));
  t.after(() => rmSync(root, { recursive: true }));
  const ai = path.join(root, "ai");
  const engine = path.join(root, "engine", "src");
  mkdirSync(engine, { recursive: true });
  mkdirSync(path.join(ai, "src"), { recursive: true });
  writeFileSync(path.join(engine, "state.ts"), "export const state = {}");
  writeFileSync(
    path.join(ai, "src", "choice.ts"),
    'export { state } from "../../engine/src/state";',
  );
  writeFileSync(
    path.join(ai, "src", "position.test-support.ts"),
    'import "./choice.js"; export const url = import.meta.url;',
  );
  writeFileSync(
    path.join(ai, "src", "choice.test.ts"),
    'import "./position.test-support"; import "../../engine/src/state";',
  );
  const fixtures = path.join(engine, "test-fixtures");
  mkdirSync(fixtures);
  writeFileSync(
    path.join(fixtures, "setup.ts"),
    'import "../state"; import { expect } from "vitest";',
  );
  writeFileSync(
    path.join(fixtures, "spy.ts"),
    'import { vi } from "vitest"; vi.spyOn(registry,"lookup");',
  );
  writeFileSync(
    path.join(ai, "src", "setup.test.ts"),
    'import "../../engine/src/test-fixtures/setup";',
  );
  writeFileSync(
    path.join(ai, "src", "mock.test.ts"),
    'import "../../engine/src/test-fixtures/spy";',
  );
  const actual = aiTestImports(ai);
  assert.deepEqual(actual.bundled.sort(), [
    "src/choice.test.ts",
    "src/setup.test.ts",
  ]);
  assert.deepEqual(
    actual.imports,
    [path.join(ai, "src", "choice.ts"), path.join(engine, "state.ts")]
      .map((f) => f.replaceAll("\\", "/"))
      .sort(),
  );
});
