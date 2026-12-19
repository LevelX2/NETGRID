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
import {
  testEnvironment,
  isolatedStorage,
  configureSelfplay,
} from "./lib/job-environment.mjs";
import {
  createJobDirectory,
  workDirectories,
  jobParent,
} from "./netgrid-work.mjs";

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

test("local test jobs use separate temporary roots and leave the parent environment intact", () => {
  const { cwd, root, set } = fixture();
  const parentTemp = () => [
    process.env.TEMP,
    process.env.TMP,
    process.env.TMPDIR,
  ];
  const original = parentTemp();
  assert.deepEqual(testEnvironment(cwd), {});
  assert.equal(jobParent("Selfplay", cwd), undefined);
  set(root);
  assert.throws(() => testEnvironment(cwd), /DIRECTORY_INVALID/);
  const dirs = workDirectories({ cwd, initialize: true });
  assert.equal(jobParent("Selfplay", cwd), dirs.jobs.Selfplay);
  const a = testEnvironment(cwd);
  const b = testEnvironment(cwd);
  assert.notEqual(a.TEMP, b.TEMP);
  for (const env of [a, b]) {
    assert.equal(path.dirname(env.TEMP), dirs.jobs.Tests);
    assert.equal(env.TMP, env.TEMP);
    assert.equal(env.TMPDIR, env.TEMP);
    assert.deepEqual(readdirSync(env.TEMP), []);
  }
  assert.deepEqual(parentTemp(), original);
});

test("test and selfplay storage keep every writable server path inside their own job", () => {
  const { cwd, root, set } = fixture();
  set(root);
  workDirectories({ cwd, initialize: true });
  for (const [area, name] of [
    ["Selfplay", "matches.sqlite"],
    ["Tests", "netgrid.sqlite"],
  ]) {
    const dir = createJobDirectory(area, { cwd });
    const env = isolatedStorage(dir, name);
    assert.equal(env.NETGRID_STORAGE_KIND, "sqlite");
    assert.equal(env.NETGRID_ACCOUNT_SQLITE_PATH, path.join(dir, name));
    assert.equal(
      env.NETGRID_SQLITE_STORAGE_PATH,
      env.NETGRID_ACCOUNT_SQLITE_PATH,
    );
    for (const key of [
      "NETGRID_STORAGE_BACKUP_DIR",
      "NETGRID_CONNECTION_AUDIT_LOG_PATH",
      "NETGRID_MAINTENANCE_AUTH_PATH",
      "NETGRID_DECK_LIBRARY_PATH",
    ])
      assert.equal(path.dirname(env[key]), dir);
  }
  set(path.join(root, "missing"));
  assert.throws(() => jobParent("Tests", cwd), /DIRECTORY_INVALID/);
  assert.throws(() => jobParent("Selfplay", cwd), /DIRECTORY_INVALID/);
});

test("selfplay preserves AI profiles and isolates ports, accounts and external services", () => {
  const env = {
    NETGRID_AI_PLAY_STRENGTH_PILOT: "test-profile",
    NETGRID_GITHUB_APP_ID: "123",
    NETGRID_SMTP_HOST: "test.invalid",
    NETGRID_ACCOUNT_SQLITE_PATH: "old.sqlite",
    NETGRID_SERVER_PORT: "8787",
    NETGRID_ALLOWED_ORIGINS: "http://localhost:3100",
  };
  const root = path.resolve("selfplay-probe");
  configureSelfplay(env, root, 52137);
  assert.equal(env.NETGRID_AI_PLAY_STRENGTH_PILOT, "test-profile");
  assert.equal(env.NETGRID_SERVER_PORT, "52137");
  assert.equal(env.NETGRID_SERVER_HOST, "127.0.0.1");
  assert.equal(env.NETGRID_ALLOWED_ORIGINS, "http://127.0.0.1:52137");
  assert.equal(
    env.NETGRID_ACCOUNT_SQLITE_PATH,
    path.join(root, "matches.sqlite"),
  );
  assert.equal(env.NETGRID_DATA_ROOT, root);
  assert.equal(env.NETGRID_GITHUB_APP_ID, undefined);
  assert.equal(env.NETGRID_SMTP_HOST, undefined);
});
