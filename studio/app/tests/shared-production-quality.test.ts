import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import {
  assertSharedProductionRepository,
  commitSharedStage,
  prepareSharedStage,
  sharedStageConflictFiles,
  type SharedStage,
} from "../src/shared-production.ts";

function fixture(t: TestContext) {
  const repository = mkdtempSync(path.join(tmpdir(), "studio-stage-"));
  const workspace = path.join(repository, "shared");
  t.after(() => rmSync(repository, { recursive: true, force: true }));
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const baseFile = path.join(repository, "rule.txt");
  git(repository, "init", "-b", "main");
  git(repository, "config", "user.name", "Studio Test");
  git(repository, "config", "user.email", "studio@localhost");
  writeFileSync(baseFile, "Start\n");
  git(repository, "add", "rule.txt");
  git(repository, "commit", "-m", "Start");
  const base = git(repository, "rev-parse", "HEAD");
  const worktree = () =>
    git(
      repository,
      "worktree",
      "add",
      "-b",
      "codex/staging",
      workspace,
      "main",
    );
  const stage = (
    job: string,
    stageName: SharedStage["stage"] = "implementation",
  ) =>
    ({
      artifact: { hash: job },
      workspace,
      sourceRepository: workspace,
      jobDirectory: path.join(repository, ".git", "studio-fixture", job),
      sharedWorkspace: true,
      stage: stageName,
    }) as SharedStage;
  return { repository, workspace, git, worktree, stage, baseFile, base };
}

test("Karten arbeiten direkt im gemeinsamen Checkout und lassen main unverändert", (t) => {
  const { repository, workspace, git, worktree, stage, base } = fixture(t);
  worktree();
  assert.throws(() => assertSharedProductionRepository(repository), {
    code: "PRODUCTION_WORKTREE_REQUIRED",
  });
  const first = stage("first");
  const second = stage("second");
  prepareSharedStage(first, "approval");
  writeFileSync(path.join(workspace, "first.txt"), "Erste Karte\n");
  const stageFile = path.join(first.jobDirectory, "shared-implementation.json");
  const initialBinding = readFileSync(stageFile, "utf8");
  assert.deepEqual(JSON.parse(initialBinding), {
    head: base,
    artifactHash: first.artifact.hash,
    approvalHash: "approval",
    conflicts: [],
  });
  assert.throws(() => prepareSharedStage(first, "foreign"), {
    code: "PRODUCTION_WORKSPACE_CHANGED",
  });
  assert.throws(() => prepareSharedStage(second, "approval"), {
    code: "PRODUCTION_WORKSPACE_DIRTY",
  });
  assert.equal(readFileSync(stageFile, "utf8"), initialBinding);
  assert.equal(
    existsSync(path.join(second.jobDirectory, "shared-implementation.json")),
    false,
  );
  assert.equal(git(workspace, "rev-parse", "HEAD"), base);
  assert.equal(
    readFileSync(path.join(workspace, "first.txt"), "utf8"),
    "Erste Karte\n",
  );
  assert.deepEqual(commitSharedStage(first), ["first.txt"]);
  const firstCommit = git(workspace, "rev-parse", "HEAD");
  const accepted = JSON.parse(readFileSync(stageFile, "utf8"));
  assert.equal(
    accepted.verifiedTree,
    git(workspace, "rev-parse", "HEAD^{tree}"),
  );
  assert.equal(git(workspace, "rev-parse", "HEAD^"), base);
  assert.deepEqual(accepted.files, ["first.txt"]);
  assert.deepEqual(commitSharedStage(first), ["first.txt"]);
  assert.equal(git(workspace, "rev-parse", "HEAD"), firstCommit);
  prepareSharedStage(second, "approval");
  assert.equal(
    readFileSync(path.join(workspace, "first.txt"), "utf8"),
    "Erste Karte\n",
  );
  writeFileSync(path.join(workspace, "second.txt"), "Zweite Karte\n");
  assert.deepEqual(commitSharedStage(second), ["second.txt"]);
  assert.equal(git(workspace, "rev-parse", "HEAD^"), firstCommit);
  assert.equal(git(workspace, "show", "HEAD:first.txt"), "Erste Karte");
  assert.equal(git(workspace, "show", "HEAD:second.txt"), "Zweite Karte");
  assert.equal(git(repository, "rev-parse", "main"), base);
  assert.equal(
    git(workspace, "worktree", "list", "--porcelain").split("worktree ")
      .length - 1,
    2,
  );
});

test("Alte Autorenarbeit zeigt Konflikte im gemeinsamen Worktree und behält beide Absichten", (t) => {
  const { repository, workspace, git, worktree, stage, baseFile, base } =
    fixture(t);
  git(repository, "switch", "-c", "prior");
  writeFileSync(baseFile, "Autor\n");
  git(repository, "add", "rule.txt");
  const tree = git(repository, "write-tree");
  git(repository, "commit", "-m", "Vorarbeit");
  git(repository, "switch", "main");
  writeFileSync(baseFile, "Aktuell\n");
  git(repository, "commit", "-am", "Aktuelle Regel");
  const main = git(repository, "rev-parse", "main");
  worktree();
  const order = { ...stage("first"), savedWork: { base, tree } };
  prepareSharedStage(order, "approval");
  assert.deepEqual(sharedStageConflictFiles(order), ["rule.txt"]);
  assert.match(
    readFileSync(path.join(workspace, "rule.txt"), "utf8"),
    /<<<<<<<[\s\S]*Aktuell[\s\S]*Autor[\s\S]*>>>>>>>/,
  );
  const conflictBytes = readFileSync(path.join(workspace, "rule.txt"), "utf8");
  assert.throws(() => commitSharedStage(order), {
    code: "PRODUCTION_STAGE_DIFF_INVALID",
  });
  assert.equal(git(workspace, "rev-parse", "HEAD"), main);
  assert.equal(
    readFileSync(path.join(workspace, "rule.txt"), "utf8"),
    conflictBytes,
  );
  assert.equal(git(workspace, "show", tree + ":rule.txt"), "Autor");
  prepareSharedStage(order, "approval");
  writeFileSync(path.join(workspace, "rule.txt"), "Aktuell\nAutor\n");
  assert.deepEqual(commitSharedStage(order), ["rule.txt"]);
  assert.equal(git(workspace, "rev-parse", "HEAD^"), main);
  assert.equal(git(workspace, "show", "HEAD:rule.txt"), "Aktuell\nAutor");
  assert.equal(git(repository, "rev-parse", "main"), main);
  assert.equal(readFileSync(baseFile, "utf8"), "Aktuell\n");
});
