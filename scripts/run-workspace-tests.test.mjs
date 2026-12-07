import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

test("the normal pnpm entry runs both packages and the root suite even when a group fails", (t) => {
  const directory = mkdtempSync(
    path.join(tmpdir(), "netgrid-workspace-tests-"),
  );
  t.after(() => {
    assert.equal(path.dirname(directory), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  const project = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  mkdirSync(path.join(directory, "scripts"));
  copyFileSync(
    new URL("run-workspace-tests.mjs", import.meta.url),
    path.join(directory, "scripts/run-workspace-tests.mjs"),
  );
  writeFileSync(
    path.join(directory, "pnpm-workspace.yaml"),
    "packages:\n  - 'packages/*'\n",
  );
  writeFileSync(
    path.join(directory, "package.json"),
    JSON.stringify({
      name: project.name,
      private: true,
      packageManager: project.packageManager,
      scripts: {
        test: project.scripts.test,
        "check:test-discovery": "node record.cjs discovery",
        "test:root": "node record.cjs root",
      },
    }),
  );
  writeFileSync(
    path.join(directory, "record.cjs"),
    [
      'require("node:fs").appendFileSync(require("node:path").join(__dirname, "ran"), process.argv[2] + "\\n");',
      "if (process.argv[2] === process.env.NETGRID_TEST_FAIL_GROUP) process.exitCode = 1;",
    ].join("\n"),
  );
  for (const name of ["one", "two"]) {
    const pkg = path.join(directory, "packages", name);
    mkdirSync(pkg, { recursive: true });
    writeFileSync(
      path.join(pkg, "package.json"),
      JSON.stringify({
        name,
        version: "1.0.0",
        scripts: { test: `node ../../record.cjs ${name}` },
      }),
    );
  }
  const win = process.platform === "win32";
  const pnpm = process.env.npm_execpath;
  const command = pnpm || win ? process.execPath : "corepack";
  const prefix = pnpm
    ? [pnpm]
    : win
      ? [
          path.join(
            path.dirname(process.execPath),
            "node_modules/corepack/dist/corepack.js",
          ),
          "pnpm",
        ]
      : ["pnpm"];
  for (const failedGroup of ["one", "root", "discovery", ""]) {
    writeFileSync(path.join(directory, "ran"), "");
    const result = spawnSync(command, [...prefix, "test"], {
      cwd: directory,
      encoding: "utf8",
      windowsHide: true,
      timeout: 60_000,
      env: { ...process.env, NETGRID_TEST_FAIL_GROUP: failedGroup },
    });
    assert.ifError(result.error);
    assert.equal(
      result.status,
      failedGroup ? 1 : 0,
      result.stderr + result.stdout,
    );
    const ran = readFileSync(path.join(directory, "ran"), "utf8")
      .trim()
      .split("\n");
    assert.deepEqual(ran.sort(), ["discovery", "one", "root", "two"]);
  }
});
