import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

// A real Git partial clone of a small local fixture; no network or private assets.
test("partial clone bootstraps the same profiles before checkout without losing history", () => {
  const home = fs.mkdtempSync(
    path.join(os.tmpdir(), "netgrid-partial-profile-"),
  );
  const origin = path.join(home, "origin");
  const clone = path.join(home, "clone");
  fs.mkdirSync(origin);
  const run = (cwd, exe, args, input, env = process.env) =>
    execFileSync(exe, args, {
      cwd,
      env,
      input,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trimEnd();
  const git = (...args) => run(origin, "git", args);
  const local = (...args) => run(clone, "git", args);
  function write(file, value) {
    const target = path.join(origin, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, value);
  }
  function commit(message) {
    git("add", ".");
    git(
      "-c",
      "user.name=NETGRID",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "-m",
      message,
    );
  }
  git("init", "-b", "main");
  git("config", "core.autocrlf", "false");
  git("config", "uploadpack.allowFilter", "true");
  git("config", "uploadpack.allowAnySHA1InWant", "true");
  const paths = {
    manifest: "data/card-assets/set/cards.images.json",
    checkpoint: "data/scenarios/ai-decision-checkpoints/capture.json",
    picture: "data/local-assets/card-images/generated-set/card.webp",
    localized: "data/card-assets/localized/de/rendered/full/card.webp",
    art: "data/card-assets/set/art/card.png",
    design: "docs/ui-designsets/card.jpg",
    cover: "data/card-assets/set-covers/art/cover.png",
    shell: "docs/ui-designsets/french-card-shells/set/card.webp",
  };
  write(
    "scripts/netgrid-worktree.mjs",
    fs.readFileSync(new URL("netgrid-worktree.mjs", import.meta.url)),
  );
  write("history.txt", "only historical content, not in current checkout\n");
  commit("first fixture");
  const oldBlob = git("rev-parse", "HEAD:history.txt");
  for (const [label, file] of Object.entries(paths))
    write(file, label + " fixture\n");
  write("history.txt", "current content\n");
  commit("second fixture");
  const head = git("rev-parse", "HEAD");
  const count = git("rev-list", "--count", "HEAD");
  run(home, "git", [
    "clone",
    "--filter=blob:none",
    "--no-checkout",
    "--single-branch",
    "--branch",
    "main",
    "--no-tags",
    pathToFileURL(origin).href,
    clone,
  ]);
  local("config", "core.autocrlf", "false");
  const offline = (object) =>
    run(clone, "git", ["cat-file", "-e", object], undefined, {
      ...process.env,
      GIT_NO_LAZY_FETCH: "1",
    });
  const pictureBlob = git("rev-parse", `HEAD:${paths.picture}`);
  const initialArt = git("rev-parse", `HEAD:${paths.art}`);
  assert.throws(() => offline(pictureBlob));
  assert.throws(() => offline(initialArt));
  const packBytes = () =>
    fs
      .readdirSync(path.join(clone, ".git/objects/pack"))
      .filter((file) => file.endsWith(".pack"))
      .reduce(
        (total, file) =>
          total + fs.statSync(path.join(clone, ".git/objects/pack", file)).size,
        0,
      );
  const initial = packBytes();
  assert.equal(local("ls-files"), "");
  const source = local("show", `${head}:scripts/netgrid-worktree.mjs`);
  const before = packBytes();
  const env = { ...process.env };
  delete env.CODEX_THREAD_ID;
  const configBefore = local("config", "--local", "--list");
  const rules = (profile, assetSource) =>
    run(
      clone,
      process.execPath,
      [
        "--input-type=module",
        "-",
        "rules",
        profile,
        ...(assetSource ? [assetSource] : []),
      ],
      source,
      env,
    );
  const standard = rules("standard");
  assert.throws(() => rules("unknown"), /PROFILE_INVALID/);
  assert.equal(rules("full"), rules("full", "packages"));
  assert.equal(rules("web"), rules("web", "packages"));
  assert.throws(() => rules("full", "git"), /SPARSE_RULES_INVALID/);
  assert.equal(local("config", "--local", "--list"), configBefore);
  assert.throws(
    () =>
      run(
        clone,
        process.execPath,
        ["--input-type=module", "-", "new", "standard", "foreign", head],
        source,
        env,
      ),
    /THREAD_ID_INVALID/,
  );
  assert.throws(
    () =>
      run(
        clone,
        process.execPath,
        ["--input-type=module", "-", "rules", "standard"],
        source,
        { ...env, GIT_INDEX_FILE: "foreign-index" },
      ),
    /GIT_OVERRIDE/,
  );
  function setProfile(ruleText) {
    run(
      clone,
      "git",
      ["sparse-checkout", "set", "--no-cone", "--no-sparse-index", "--stdin"],
      ruleText + "\n",
    );
  }
  function check(expected) {
    assert.equal(local("rev-parse", "HEAD"), head);
    assert.equal(local("rev-parse", "--is-shallow-repository"), "false");
    assert.equal(local("rev-list", "--count", "HEAD"), count);
    assert.equal(local("status", "--porcelain"), "");
    for (const [kind, file] of Object.entries(paths)) {
      assert.equal(
        fs.existsSync(path.join(clone, file)),
        expected.includes(kind),
        kind,
      );
      if (expected.includes(kind))
        assert.equal(
          fs.readFileSync(path.join(clone, file), "utf8"),
          kind + " fixture\n",
        );
    }
  }
  setProfile(standard);
  assert.equal(local("ls-files"), "");
  assert.equal(packBytes(), before);
  local("read-tree", "-mu", "HEAD");
  check(["manifest"]);
  assert.throws(() => offline(pictureBlob));
  assert.throws(() => offline(initialArt));
  const standardBytes = packBytes();
  assert.ok(standardBytes > initial);
  setProfile(rules("web", "packages"));
  check(["manifest", "cover"]);
  assert.throws(() => offline(pictureBlob));
  assert.throws(() => offline(initialArt));
  setProfile(rules("full", "packages"));
  check(["manifest", "checkpoint", "cover", "design"]);
  assert.throws(() => offline(pictureBlob));
  assert.throws(() => offline(initialArt));
  setProfile(rules("web", "git"));
  check(["manifest", "picture", "localized"]);
  assert.doesNotThrow(() => offline(pictureBlob));
  assert.throws(() => offline(initialArt));
  const webBytes = packBytes();
  assert.ok(webBytes > standardBytes);
  local("sparse-checkout", "disable");
  check(Object.keys(paths));
  assert.ok(packBytes() > webBytes);
  assert.doesNotThrow(() => offline(initialArt));
  // Even Full promises historical blobs not needed for HEAD. No lazy fetch here.
  assert.throws(() =>
    run(clone, "git", ["cat-file", "-e", oldBlob], undefined, {
      ...process.env,
      GIT_NO_LAZY_FETCH: "1",
    }),
  );
  console.log("NETGRID_TEST_ARTIFACTS_RETAINED", home);
});
