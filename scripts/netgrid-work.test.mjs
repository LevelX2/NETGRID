import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { createJobDirectory, workDirectories } from "./netgrid-work.mjs";

function fixture() {
  const parent = path.resolve("test-results");
  mkdirSync(parent, { recursive: true });
  const dir = mkdtempSync(path.join(parent, "work-root-"));
  const cwd = path.join(dir, "repo");
  const root = path.join(dir, "work area");
  mkdirSync(root);
  mkdirSync(cwd);
  const git = (...args) =>
    execFileSync("git", args, { cwd, windowsHide: true });
  git("init", "--quiet");
  const set = (value) => git("config", "--local", "netgrid.workRoot", value);
  return { cwd, root, set, git };
}

test("initialization is explicit, preserves data and separates jobs from backups", () => {
  const { cwd, root, set } = fixture();
  set(root);
  assert.throws(() => workDirectories({ cwd }), /DIRECTORY_INVALID/);
  assert.deepEqual(readdirSync(root), []);
  const dirs = workDirectories({ cwd, initialize: true });
  assert.equal(
    dirs.backups.aiEvidence,
    path.join(root, "Backups", "AI-Evidence"),
  );
  assert.equal(dirs.backups.runtime, path.join(root, "Backups", "Runtime"));
  const file = path.join(dirs.jobs.Temp, "existing.txt");
  writeFileSync(file, "unchanged");
  assert.deepEqual(workDirectories({ cwd, initialize: true }), dirs);
  assert.equal(readFileSync(file, "utf8"), "unchanged");
  for (const area of [
    "Temp",
    "Selfplay",
    "Tests",
    "Builds",
    "Releases",
    "Playwright",
    "Diagnostics",
    "ImageProcessing",
  ]) {
    const a = createJobDirectory(area, { cwd });
    const b = createJobDirectory(area, { cwd });
    assert.notEqual(a, b);
    assert.equal(path.dirname(a), path.join(root, area));
    assert.deepEqual(readdirSync(b), []);
  }
  for (const area of ["Backups", "../Backups", "Temp/../Tests", "constructor"])
    assert.throws(() => createJobDirectory(area, { cwd }), /AREA_INVALID/);
  assert.deepEqual(readdirSync(dirs.backups.aiEvidence), []);
});

test("missing, ambiguous and overlapping roots never redirect jobs", () => {
  const { cwd, root, set, git } = fixture();
  const init = () => workDirectories({ cwd, initialize: true });
  assert.throws(init, /ROOT_MISSING/);
  for (const bad of [".", "relative", path.parse(cwd).root]) {
    set(bad);
    assert.throws(init, /ROOT_INVALID/);
  }
  for (const bad of [cwd, path.join(cwd, "tmp"), path.dirname(cwd)]) {
    set(bad);
    assert.throws(init, /ROOT_OVERLAP/);
  }
  set(path.join(root, "offline"));
  assert.throws(init, /DIRECTORY_INVALID/);
  assert.deepEqual(readdirSync(root), []);
  set(root);
  git("config", "--local", "--add", "netgrid.workRoot", root);
  assert.throws(init, /ROOT_INVALID/);
});

test("a linked backup directory blocks initialization before any writes", () => {
  const { cwd, root, set } = fixture();
  set(root);
  symlinkSync(cwd, path.join(root, "Backups"), "junction");
  assert.throws(
    () => workDirectories({ cwd, initialize: true }),
    /DIRECTORY_INVALID/,
  );
  assert.deepEqual(readdirSync(root), ["Backups"]);
  assert.equal(existsSync(path.join(cwd, "AI-Evidence")), false);
});
