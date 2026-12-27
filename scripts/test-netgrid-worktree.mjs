import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

test("isolated NETGRID checkout profiles and owner-bound expansion", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "netgrid profiles "));
  const main = path.join(home, "test repository");
  const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    CODEX_THREAD_ID: "00000000-0000-0000-0000-000000000001",
  };
  const run = (cwd, exe, args, vars = env) =>
    execFileSync(exe, args, {
      cwd,
      env: vars,
      encoding: "utf8",
      stdio: "pipe",
    }).trim();
  const git = (...args) => run(main, "git", args);
  const cli = path.join(main, "scripts", "new-netgrid-worktree.ps1");
  const invoke = (cwd, ...args) =>
    run(cwd, "pwsh", ["-NoProfile", "-File", cli, ...args]);
  const dir = (name) => path.join(home, ".codex", "worktrees", name, "NETGRID");
  const checkpoint = "data/scenarios/ai-decision-checkpoints/capture.json";
  const testFaces = [
    "data/local-assets/card-images/generated-agendas/simple_agenda.webp",
    "data/local-assets/card-images/generated-ice/v08_gate_ice.webp",
    "data/local-assets/card-images/generated-icebreakers/efficient_fracter.webp",
  ];
  const picture = "data/local-assets/card-images/generated-set/card.webp";
  const localized = "data/card-assets/localized/de/rendered/full/card.webp";
  const art = "data/card-assets/set/art/card.png";
  const design = "docs/ui-designsets/card.jpg";
  const manifest = "data/card-assets/set/cards.images.json";
  const present = (cwd, file) => fs.existsSync(path.join(cwd, file));
  function check(cwd, ai, web, full) {
    const managed = cwd !== main && cwd !== dir("old");
    if (managed) {
      const config = JSON.parse(
        fs.readFileSync(
          path.join(cwd, "output/card-asset-workspace.json"),
          "utf8",
        ),
      );
      assert.equal(config.mode, "packages");
      assert.equal(
        config.profile,
        full ? "full" : web ? "web" : ai ? "ai" : "standard",
      );
    }
    for (const [file, expected] of [
      [manifest, true],
      ...testFaces.map((file) => [file, web]),
      [picture, web && !managed],
      [localized, web && !managed],
      [art, full && !managed],
      [design, full],
      [checkpoint, ai],
    ])
      assert.equal(present(cwd, file), expected, cwd + " " + file);
    assert.equal(run(cwd, "git", ["status", "--porcelain"]), "");
  }

  fs.mkdirSync(path.join(main, "scripts", "lib"), { recursive: true });
  fs.writeFileSync(path.join(main, ".gitignore"), "output/\n");
  assert.equal(
    run(main, process.execPath, ["-p", "require('os').homedir()"]),
    home,
  );
  for (const file of [
    "new-netgrid-worktree.ps1",
    "netgrid-worktree.mjs",
    "register-netgrid-worktree.mjs",
    "lib/card-asset-workspace.mjs",
    "lib/card-asset-publication-contract.mjs",
  ])
    fs.copyFileSync(
      fileURLToPath(new URL(file, import.meta.url)),
      path.join(main, "scripts", file),
    );
  git("init", "-b", "main");
  git("config", "extensions.worktreeConfig", "true");
  for (const file of [
    manifest,
    checkpoint,
    ...testFaces,
    picture,
    localized,
    art,
    design,
  ]) {
    fs.mkdirSync(path.dirname(path.join(main, file)), { recursive: true });
    fs.writeFileSync(path.join(main, file), "fixture");
  }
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
    "fixture",
  );
  git("worktree", "add", "-b", "existing", dir("old"));
  const before = git("config", "--local", "--list");
  invoke(main, "-Name", "small");
  check(dir("small"), false, false, false);
  assert.equal(
    run(dir("small"), "git", ["branch", "--show-current"]),
    "codex/small",
  );
  assert.throws(() => invoke(main, "-Name", "small"));
  assert.throws(() => invoke(main, "-Name", "../escape"));
  assert.throws(() => invoke(main, "-Expand", "-Profile", "Full"));
  assert.throws(() => invoke(dir("old"), "-Expand", "-Profile", "AI"));
  for (const profile of ["AI", "Web", "Full"]) {
    invoke(main, "-Name", profile, "-Profile", profile, "-Base", "codex/small");
    check(
      dir(profile),
      profile !== "Web",
      profile !== "AI",
      profile === "Full",
    );
  }
  // An existing managed Web checkout may still omit all generated images.
  const web = dir("Web");
  const previous = run(web, "git", ["sparse-checkout", "list"])
    .split(/\r?\n/)
    .filter(
      (rule) => rule && !rule.startsWith("/data/local-assets/card-images/"),
    );
  run(web, "git", ["sparse-checkout", "set", "--no-cone", ...previous]);
  assert.equal(present(web, testFaces[0]), false);
  invoke(web, "-Expand", "-Profile", "Web");
  check(web, false, true, false);
  const small = dir("small");
  run(small, "pwsh", [
    "-NoProfile",
    "-File",
    path.join(small, "scripts", "new-netgrid-worktree.ps1"),
    "-Name",
    "nested-full",
    "-Profile",
    "Full",
  ]);
  check(dir("nested-full"), true, true, true);
  check(small, false, false, false);
  run(dir("Web"), "git", ["sparse-checkout", "add", "/docs/ui-designsets/**"]);
  assert.throws(
    () => invoke(dir("Web"), "-Expand", "-Profile", "Full"),
    /CUSTOM_RULES/,
  );
  const expand = (...args) => invoke(small, "-Expand", "-Profile", ...args);
  const foreign = {
    ...env,
    CODEX_THREAD_ID: "00000000-0000-0000-0000-000000000002",
  };
  assert.throws(
    () =>
      run(
        small,
        process.execPath,
        [path.join(main, "scripts", "netgrid-worktree.mjs"), "expand", "AI"],
        foreign,
      ),
    /OWNER_CONFLICT/,
  );
  fs.writeFileSync(path.join(small, manifest), "edited");
  assert.throws(() => expand("AI"), /WORKTREE_DIRTY/);
  assert.equal(fs.readFileSync(path.join(small, manifest), "utf8"), "edited");
  fs.writeFileSync(path.join(small, manifest), "fixture");
  expand("Web");
  check(small, false, true, false);
  expand("AI");
  check(small, true, true, true);
  check(main, true, true, true);
  check(dir("old"), true, true, true);
  check(dir("AI"), true, false, false);
  assert.equal(git("config", "--local", "--list"), before);
  console.log("NETGRID_TEST_ARTIFACTS_RETAINED", home);
});
