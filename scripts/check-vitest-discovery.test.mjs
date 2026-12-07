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
  const files = [
    ...new Set(
      JSON.parse(output).map((entry) =>
        path.relative(root, entry.file).replaceAll("\\", "/"),
      ),
    ),
  ];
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
  writeFileSync(path.join(root, "package.json"), '{"type":"module"}');
  const packageDirectory = path.join(root, "packages/discovery-fixture");
  mkdirSync(packageDirectory, { recursive: true });
  mkdirSync(path.join(root, "fixtures"));
  mkdirSync(path.join(root, "scripts"));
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
  assert.match(discovered, /covers every physical package test file/);
  const executed = execFileSync(
    process.execPath,
    [
      path.join(modules, "vitest/vitest.mjs"),
      "run",
      "imported.test.ts",
      "--maxWorkers=1",
    ],
    {
      cwd: packageDirectory,
      encoding: "utf8",
      windowsHide: true,
      timeout: 180_000,
    },
  );
  assert.match(executed, /1 passed/);
});
