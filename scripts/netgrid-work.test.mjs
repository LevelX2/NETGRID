import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  testEnvironment,
  playwrightOutput,
  isolatedStorage,
  configureSelfplay,
} from "./lib/job-environment.mjs";
import {
  createJobDirectory,
  developmentPaths,
  workDirectories,
  workUsage,
  jobParent,
} from "./netgrid-work.mjs";

function fixture() {
  const parent = jobParent("Tests") ?? path.resolve("test-results");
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

test("development paths are stable per checkout and reject linked caches", () => {
  const { cwd, root, set, git } = fixture();
  assert.equal(developmentPaths(cwd), undefined);
  set(root);
  const { jobs } = workDirectories({ cwd, initialize: true });
  const a = developmentPaths(cwd);
  assert.deepEqual(developmentPaths(cwd), a);
  assert.equal(
    path.dirname(a.runtimeBackup),
    path.join(root, "Backups", "Runtime"),
  );
  assert.equal(path.dirname(a.diagnostics), jobs.Diagnostics);
  assert.equal(path.dirname(a.temp), jobs.Temp);
  assert.equal(path.dirname(a.compile), jobs.Builds);
  assert.equal(path.dirname(a.webpack), jobs.Builds);
  assert.notEqual(a.compile, a.webpack);
  const other = path.join(path.dirname(cwd), "second checkout");
  git("worktree", "add", "--quiet", "--orphan", "-b", "second", other);
  const b = developmentPaths(other);
  for (const key of Object.keys(a)) assert.notEqual(a[key], b[key]);

  const alternate = path.join(path.dirname(cwd), "other root");
  mkdirSync(alternate);
  set(alternate);
  const dirs = workDirectories({ cwd, initialize: true });
  symlinkSync(
    cwd,
    path.join(dirs.jobs.Builds, path.basename(a.compile)),
    "junction",
  );
  assert.throws(() => developmentPaths(cwd), /DIRECTORY_INVALID/);
});

test("registry backups share one rolling target across worktrees and require explicit extras", (t) => {
  const { cwd, root, set, git } = fixture();
  set(root);
  t.after(() => rmSync(path.dirname(cwd), { recursive: true, force: true }));
  const { backups } = workDirectories({ cwd, initialize: true });
  const other = path.join(path.dirname(cwd), "other");
  git("worktree", "add", "--quiet", "--orphan", "-b", "other", other);
  for (const checkout of [cwd, other]) {
    for (const file of [
      "netgrid-work.mjs",
      "ai-selfplay-evidence-registry.mjs",
      "deck-lab/rolling-backup.mjs",
      "lib/ai-selfplay-evidence-registry.mjs",
      "lib/evidence-compression.mjs",
      "lib/evidence-backup.mjs",
      "lib/write-json-document.mjs",
      "../packages/ai/src/deck-performance-storage.ts",
    ]) {
      const target = path.join(checkout, "scripts", file);
      mkdirSync(path.dirname(target), { recursive: true });
      copyFileSync(new URL(file, import.meta.url), target);
    }
  }
  const source = path.join(cwd, "data/local/ai-selfplay-evidence.sqlite");
  const run = (checkout, args, db = "") =>
    execFileSync(process.execPath, args, {
      cwd: checkout,
      windowsHide: true,
      encoding: "utf8",
      env: { ...process.env, NETGRID_SELFPLAY_EVIDENCE_DB: db },
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const script = "scripts/ai-selfplay-evidence-registry.mjs";
  const cli = (...args) => JSON.parse(run(cwd, [script, ...args]));
  assert.throws(() => cli("backup"));
  assert.equal(existsSync(source), false);
  cli("init");
  const original = readFileSync(source);
  const target = path.join(backups.aiEvidence, "deck-lab-rolling.sqlite");
  git("config", "--local", "--unset", "netgrid.workRoot");
  assert.throws(() => cli("backup"), /NETGRID_WORK_ROOT_MISSING/);
  assert.deepEqual(readdirSync(backups.aiEvidence), []);
  set(root);
  assert.equal(cli("backup").outputPath, target);
  assert.equal(cli("backup", "--db", source).outputPath, target);
  assert.equal(
    JSON.parse(run(other, [script, "backup"], source)).outputPath,
    target,
  );
  assert.equal(run(other, ["scripts/deck-lab/rolling-backup.mjs"]), target);
  assert.equal(cli("check", "--json", "--db", target).ok, true);
  const previous = readFileSync(target);
  assert.throws(
    () => cli("backup", "--db", target),
    /NETGRID_EVIDENCE_BACKUP_SOURCE_INVALID/,
  );
  const isolated = path.join(cwd, "test.sqlite");
  cli("init", "--db", isolated);
  assert.equal(
    cli("backup", "--db", isolated).outputPath,
    isolated + ".isolated-backup.sqlite",
  );
  const extra = path.join(cwd, "custom.sqlite");
  assert.throws(
    () => cli("backup", "--output", extra),
    /ADDITIONAL_REQUEST_REQUIRED/,
  );
  assert.throws(
    () => cli("backup", "--additional"),
    /ADDITIONAL_REQUEST_REQUIRED/,
  );
  assert.equal(existsSync(extra), false);
  const request = (file) => cli("backup", "--additional", "--output", file);
  assert.equal(request(extra).outputPath, extra);
  assert.throws(() => request(extra), /TARGET_EXISTS/);
  assert.throws(() => request(target), /RESERVED_TARGET/);
  assert.throws(() => request(target + "-wal"), /RESERVED_TARGET/);
  assert.throws(() => request(source));
  assert.deepEqual(readFileSync(target), previous);
  assert.deepEqual(readFileSync(source), original);
  assert.deepEqual(readdirSync(backups.aiEvidence), [path.basename(target)]);
});

test("storage preload respects overrides, release profiles and other checkouts", () => {
  const { cwd, root, set } = fixture();
  // The helper locates the checkout one level above scripts.
  mkdirSync(path.join(cwd, "scripts"));
  for (const file of ["netgrid-work.mjs", "local-storage.mjs"]) {
    copyFileSync(
      new URL(file, import.meta.url),
      path.join(cwd, "scripts", file),
    );
  }
  const read = (profile = "development", value = "") =>
    execFileSync(
      process.execPath,
      [
        "--import",
        "./scripts/local-storage.mjs",
        "-e",
        "process.stdout.write(process.env.NETGRID_STORAGE_BACKUP_DIR ?? '')",
      ],
      {
        cwd,
        windowsHide: true,
        encoding: "utf8",
        env: {
          ...process.env,
          NETGRID_STORAGE_BACKUP_DIR: value,
          NETGRID_RUNTIME_PROFILE: profile,
        },
      },
    );
  assert.equal(read(), "");
  set(root);
  workDirectories({ cwd, initialize: true });
  assert.equal(read(), developmentPaths(cwd).runtimeBackup);
  assert.equal(read("release"), "");
  assert.equal(read("development", "custom"), "custom");
});

test("usage reports separate backup sizes and never follows links", () => {
  const { cwd, root, set } = fixture();
  set(root);
  const dirs = workDirectories({ cwd, initialize: true });
  writeFileSync(path.join(dirs.backups.runtime, "a.sqlite"), "runtime");
  writeFileSync(path.join(dirs.jobs.Playwright, "index.html"), "page");
  symlinkSync(
    dirs.backups.runtime,
    path.join(dirs.jobs.Playwright, "outside"),
    "junction",
  );
  const usage = workUsage(dirs);
  assert.ok(usage.freeBytes > 0);
  assert.equal(
    usage.backups.find((x) => x.directory === dirs.backups.runtime).bytes,
    7,
  );
  const reports = usage.jobs.find((x) => x.directory === dirs.jobs.Playwright);
  assert.equal(reports.linksSkipped, 1);
  assert.equal(reports.bytes, 4);
  assert.equal(reports.files, 1);
});

test("browser runs separate HTML and result trees and keep explicit destinations", () => {
  const { cwd, root, set } = fixture();
  assert.equal(playwrightOutput([], {}, cwd), undefined);
  set(root);
  const { jobs } = workDirectories({ cwd, initialize: true });
  const a = playwrightOutput([], {}, cwd);
  const b = playwrightOutput([], {}, cwd);
  assert.notEqual(a.dir, b.dir);
  assert.equal(path.dirname(a.dir), jobs.Playwright);
  assert.deepEqual(a.output, ["--output", path.join(a.dir, "results")]);
  assert.equal(a.html.PLAYWRIGHT_HTML_OUTPUT_DIR, path.join(a.dir, "report"));
  for (const args of [["--output", "custom"], ["--output=custom"]]) {
    const htmlOnly = playwrightOutput(args, {}, cwd);
    assert.deepEqual(htmlOnly.output, []);
    assert.ok(htmlOnly.html.PLAYWRIGHT_HTML_OUTPUT_DIR);
    const chosen = { PLAYWRIGHT_HTML_OUTPUT_DIR: "chosen" };
    assert.deepEqual(playwrightOutput([], chosen, cwd).html, {});
    assert.equal(playwrightOutput(args, chosen, cwd), undefined);
  }
});

test("workspace builds forward pnpm arguments and errors with process-local cache paths", () => {
  const { cwd, root, set } = fixture();
  mkdirSync(path.join(cwd, "scripts", "lib"), { recursive: true });
  for (const file of [
    "run-workspace-build.mjs",
    "netgrid-work.mjs",
    "lib/job-environment.mjs",
  ]) {
    copyFileSync(
      new URL(file, import.meta.url),
      path.join(cwd, "scripts", file),
    );
  }
  const probe = path.join(cwd, "probe.mjs");
  writeFileSync(
    probe,
    [
      "const { TEMP, TMP, TMPDIR, NODE_COMPILE_CACHE } = process.env;",
      "console.log(JSON.stringify([process.argv.slice(2), TEMP, TMP, TMPDIR, NODE_COMPILE_CACHE]));",
      "process.exitCode = 17;",
    ].join("\n"),
  );
  const run = () => {
    const child = spawnSync(
      process.execPath,
      ["scripts/run-workspace-build.mjs", "argument with spaces"],
      {
        cwd,
        encoding: "utf8",
        windowsHide: true,
        env: { ...process.env, npm_execpath: probe, NODE_COMPILE_CACHE: cwd },
      },
    );
    assert.equal(child.status, 17, child.stderr);
    const [args, ...env] = JSON.parse(child.stdout);
    assert.deepEqual(args, [
      "-r",
      "--if-present",
      "build",
      "argument with spaces",
    ]);
    return env;
  };
  assert.deepEqual(
    run(),
    [process.env.TEMP, process.env.TMP, process.env.TMPDIR, cwd].map(
      (x) => x ?? null,
    ),
  );
  set(root);
  workDirectories({ cwd, initialize: true });
  const paths = developmentPaths(cwd);
  assert.deepEqual(run(), [paths.temp, paths.temp, paths.temp, paths.compile]);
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
