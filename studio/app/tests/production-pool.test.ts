import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  prepareProduction,
  checkLayout,
  cleanupLayout,
  facesDirectory,
} from "../src/production-runtime.ts";
import path from "node:path";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  windowsProductionCheck,
  studioCheckArguments,
  productionOverlaps,
} from "../src/production-tools.ts";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
  prepareIllustration,
  provisionReserve,
  startWorker,
  workerTree,
  publishWorker,
  recoverWorker,
} from "../src/production-pool.ts";
import type { CardProduction } from "../src/production-contract.ts";
import type { WorkerOutput } from "../src/adapter.ts";
import {
  mergeRuleIndex,
  rebaseProductionCode,
} from "../src/production-code-rebase.ts";

test(
  "Windows serialisiert Typprüfungen über Prozessgrenzen und erhält Exitcodes",
  { skip: process.platform !== "win32" },
  async (t) => {
    const root = mkdtempSync(path.join(tmpdir(), "netgrid-typecheck-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const shell = promisify(execFile);
    const run = (args: string[], body: string) =>
      shell(
        "powershell.exe",
        ["-NoProfile", "-Command", windowsProductionCheck(args, body)],
        { cwd: root, windowsHide: true },
      );
    assert.equal(
      windowsProductionCheck(["exec", "vitest", "run"], "test"),
      "test",
    );
    const marker =
      "Add-Content -LiteralPath 'order.txt' -Value 'start'; Start-Sleep -Milliseconds 400; Add-Content -LiteralPath 'order.txt' -Value 'end'; exit 0";
    await Promise.all([
      run(["--filter", "@netgrid/ai", "typecheck"], marker),
      run(["exec", "tsc", "--noEmit"], marker),
    ]);
    assert.deepEqual(
      readFileSync(path.join(root, "order.txt"), "utf8").trim().split(/\r?\n/),
      ["start", "end", "start", "end"],
    );
    await assert.rejects(run(["typecheck"], "exit 7"), { code: 7 });
    await run(["typecheck"], "exit 0");
  },
);

test("Isolierte Illustration prüft ein echtes Manifest, lehnt fehlende Metadaten ab und bewahrt die Bilddatei beim erneuten Start", (t) => {
  const repository = path.resolve(import.meta.dirname, "../../..");
  const jobDirectory = mkdtempSync(path.join(tmpdir(), "netgrid-art-worker-"));
  t.after(() => rmSync(jobDirectory, { recursive: true, force: true }));
  const workspace = path.join(jobDirectory, "illustration");
  const relative =
    "docs/ui-designsets/maintenance-window-studio/art/manifest.json";
  const sourceManifest = readFileSync(path.join(repository, relative), "utf8");
  const sourceAssets = JSON.parse(sourceManifest).assets;
  const original = sourceAssets[0];
  const p = {
    workspace,
    sourceRepository: repository,
    runtimeRepository: repository,
    jobDirectory,
    artifact: { artifactId: original.cardId, hash: original.artifactHash },
  } as CardProduction;
  prepareIllustration(p, "approved");
  const run = () =>
    execFileSync(process.execPath, ["check-art.mjs"], {
      cwd: workspace,
      encoding: "utf8",
      stdio: "pipe",
    });
  assert.equal(run().trim(), `${original.id} ${original.sha256}`);
  const manifest = path.join(workspace, relative);
  const value = JSON.parse(readFileSync(manifest, "utf8"));
  assert.deepEqual(
    value.assets,
    sourceAssets.filter(
      (a: { cardId: string }) => a.cardId === original.cardId,
    ),
  );
  assert.deepEqual(
    JSON.parse(
      readFileSync(path.join(jobDirectory, "illustration.json"), "utf8"),
    ),
    { hash: original.artifactHash, approvalHash: "approved" },
  );
  const file = path.join(path.dirname(manifest), original.file);
  const bytes = readFileSync(file);
  delete value.assets[0].status;
  writeFileSync(manifest, JSON.stringify(value));
  assert.throws(run, /Bildmanifest/);
  prepareIllustration(p, "approved");
  assert.deepEqual(readFileSync(file), bytes);
  assert.throws(run, /Bildmanifest/);
  assert.throws(() => prepareIllustration(p, "other"), {
    code: "PRODUCTION_ART_BINDING",
  });
  assert.throws(
    () =>
      prepareIllustration(
        {
          ...p,
          artifact: { ...p.artifact, hash: sourceAssets[1].artifactHash },
        },
        "approved",
      ),
    { code: "PRODUCTION_ART_BINDING" },
  );
  assert.equal(
    readFileSync(path.join(repository, relative), "utf8"),
    sourceManifest,
  );
  assert.deepEqual(readFileSync(file), bytes);
});

function gitFixture(t: TestContext) {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-pool-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const main = path.join(root, "main"),
    source = path.join(root, "production");
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  mkdirSync(main);
  git(main, "init", "-b", "main");
  git(main, "config", "core.autocrlf", "false");
  git(main, "config", "user.name", "studio");
  git(main, "config", "user.email", "studio@localhost");
  writeFileSync(path.join(main, "base.txt"), "base\n");
  git(main, "add", ".");
  git(main, "commit", "-m", "base");
  const base = git(main, "rev-parse", "HEAD");
  git(main, "worktree", "add", "-b", "codex/studio-production", source, "main");
  return { root, main, source, git, base };
}

test("Inkrementelle Typprüfung verwendet einen paketlokalen Cache nur für bekannte Skripte", () => {
  for (const args of [
    ["--filter", "@netgrid/ai", "typecheck"],
    [
      "--filter",
      "@netgrid/shared",
      "--filter",
      "@netgrid/cards",
      "--filter",
      "@netgrid/engine",
      "typecheck",
    ],
  ]) {
    assert.deepEqual(studioCheckArguments(args), [
      ...args,
      "--incremental",
      "--tsBuildInfoFile",
      ".netgrid-studio.tsbuildinfo",
    ]);
  }
  for (const args of [
    ["--filter", "@netgrid/web", "typecheck"],
    ["exec", "vitest", "run"],
    ["--filter", "@netgrid/ai", "typecheck", "--incremental", "false"],
  ])
    assert.deepEqual(studioCheckArguments(args), args);
});
test("Frühe Überschneidungswarnung liest nur den Produktionscommit und verändert keine Workerdatei", (t) => {
  const { main, source, git } = gitFixture(t);
  writeFileSync(path.join(main, "base.txt"), "worker\n");
  assert.deepEqual(productionOverlaps(main, source), []);
  writeFileSync(path.join(source, "base.txt"), "production\n");
  assert.deepEqual(productionOverlaps(main, source), []);
  git(source, "commit", "-am", "parallel");
  assert.deepEqual(productionOverlaps(main, source), ["base.txt"]);
  assert.equal(readFileSync(path.join(main, "base.txt"), "utf8"), "worker\n");
});

test("Layoutcheckout bewahrt abgelehnte Arbeit, übernimmt nur geprüfte Dateien und wird erst nach Übernahme freigegeben", async (t) => {
  const { root, main, source, git } = gitFixture(t);
  const neighbor = "unrelated.txt";
  writeFileSync(path.join(source, neighbor), "existing unrelated work\n");
  git(source, "add", neighbor);
  git(source, "commit", "-m", "Unrelated work already accepted");
  const base = git(source, "rev-parse", "HEAD");
  const workspace = path.join(root, "studio-layout-case", "NETGRID");
  const jobDirectory = path.join(root, "case", "layout");
  mkdirSync(jobDirectory, { recursive: true });
  git(
    main,
    "worktree",
    "add",
    "-b",
    "codex/studio-layout-case",
    workspace,
    base,
  );
  const p = {
    workspace,
    sourceRepository: source,
    jobDirectory,
    privateLayout: true,
    parallel: true,
    artifact: { hash: "card" },
  } as CardProduction;
  checkLayout(p);
  assert.throws(() => checkLayout({ ...p, workspace: source }), {
    code: "PRODUCTION_LAYOUT_BINDING",
  });
  writeFileSync(
    path.join(jobDirectory, "job.json"),
    JSON.stringify({
      workspace,
      base,
      approvalHash: "user",
      artifactHash: "card",
    }),
  );
  writeFileSync(path.join(workspace, "base.txt"), "layout\n");
  const dir = facesDirectory(p);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, "manifest.json"),
    JSON.stringify({ records: [] }),
  );
  writeFileSync(path.join(main, ".git", "info", "exclude"), "data/local/\n");
  const out = {
    productionEvidence: {
      approvalHash: "user",
      artifactHash: "card",
      stage: "layout",
      files: ["base.txt"],
    },
  } as WorkerOutput;
  const checkedTree = workerTree(p);
  assert.deepEqual(
    git(workspace, "diff", "--cached", "--name-only").split("\n"),
    ["base.txt"],
  );
  const assertSourceUnchanged = () => {
    assert.equal(git(source, "rev-parse", "HEAD"), base);
    assert.equal(git(source, "status", "--porcelain"), "");
    assert.equal(readFileSync(path.join(source, "base.txt"), "utf8"), "base\n");
    assert.equal(
      readFileSync(path.join(source, neighbor), "utf8"),
      "existing unrelated work\n",
    );
    assert.equal(existsSync(path.join(source, "unverified.txt")), false);
  };

  const unverified = path.join(workspace, "unverified.txt");
  writeFileSync(unverified, "work added after verification\n");
  assert.notEqual(workerTree(p), checkedTree);
  assert.throws(() => publishWorker(p, out, checkedTree), {
    code: "PRODUCTION_WORKER_DRIFT",
  });
  assertSourceUnchanged();
  assert.equal(recoverWorker(p, "user"), null);
  await assert.rejects(() => cleanupLayout(p));
  assert.equal(
    readFileSync(path.join(workspace, "base.txt"), "utf8"),
    "layout\n",
  );
  assert.equal(
    readFileSync(unverified, "utf8"),
    "work added after verification\n",
  );

  // Only the test's extra file is withdrawn. The checked layout remains.
  rmSync(unverified);
  publishWorker(p, out, checkedTree);
  const accepted = git(source, "rev-parse", "HEAD");
  assert.equal(git(source, "rev-parse", "HEAD^"), base);
  assert.equal(git(source, "rev-parse", "HEAD^{tree}"), checkedTree);
  assert.equal(git(source, "diff", "--name-only", base, accepted), "base.txt");
  assert.equal(readFileSync(path.join(source, "base.txt"), "utf8"), "layout\n");
  assert.equal(
    readFileSync(path.join(source, neighbor), "utf8"),
    "existing unrelated work\n",
  );
  assert.equal(existsSync(path.join(source, "unverified.txt")), false);
  assert.throws(() => recoverWorker(p, "wrong-approval"), {
    code: "PRODUCTION_WORKER_BINDING",
  });
  assert.deepEqual(recoverWorker(p, "user"), out);
  assert.equal(git(source, "rev-parse", "HEAD"), accepted);

  const localExtra = path.join(
    workspace,
    "data",
    "local",
    "unbound-layout-note.txt",
  );
  mkdirSync(path.dirname(localExtra), { recursive: true });
  writeFileSync(localExtra, "preserve this unbound local note\n");
  await assert.rejects(() => cleanupLayout(p), {
    code: "PRODUCTION_LAYOUT_EXTRA",
  });
  assert.equal(
    readFileSync(localExtra, "utf8"),
    "preserve this unbound local note\n",
  );
  rmSync(localExtra);

  await cleanupLayout(p);
  assert.equal(existsSync(path.dirname(workspace)), false);
  assert.ok(!git(main, "worktree", "list").includes("studio-layout-case"));
  assert.equal(git(source, "rev-parse", "HEAD"), accepted);
  assert.equal(git(source, "status", "--porcelain"), "");
});
test("Regelverzeichnis verbindet nur getrennte neue Verweise mit echten Dokumenten", async (t) => {
  const { root, main, source, git } = gitFixture(t);
  const dir = "docs/architecture/card-rules";
  const file = dir + "/README.md";
  const entry = (id: string) =>
    "- [" + id + "](" + id + ".md):\n  Eigener Vertrag.\n\n";
  const contents = (add: string) =>
    "Aktuelle gemeinsame Mechaniken:\n\n" +
    add +
    entry("old") +
    "## Enthaltene Artefakte\n";
  const original = contents("");
  const first = contents(entry("first")),
    second = contents(entry("second"));
  assert.equal(
    mergeRuleIndex(
      original,
      first,
      contents(entry("first").replace("Eigener", "Geänderter")),
    ),
    null,
  );
  assert.equal(
    mergeRuleIndex(original, first, second.replace("old.md", "changed.md")),
    null,
  );
  assert.equal(
    mergeRuleIndex(original, first, contents("Andere Regel.\n")),
    null,
  );
  mkdirSync(path.join(source, dir), { recursive: true });
  writeFileSync(path.join(source, file), original);
  git(source, "add", ".");
  git(source, "commit", "-m", "rule index");
  const base = git(source, "rev-parse", "HEAD");
  const workspace = path.join(root, "rules");
  git(main, "worktree", "add", "-b", "codex/studio-worker-1", workspace, base);
  const jobDirectory = path.join(root, "job");
  mkdirSync(jobDirectory);
  writeFileSync(
    path.join(jobDirectory, "job.json"),
    JSON.stringify({ base, workspace }),
  );
  writeFileSync(path.join(source, file), first);
  writeFileSync(path.join(source, dir, "first.md"), "First\n");
  git(source, "add", ".");
  git(source, "commit", "-m", "first");
  writeFileSync(path.join(workspace, file), second);
  const p = {
    workerSlot: 1,
    sourceRepository: source,
    workspace,
    jobDirectory,
  } as CardProduction;
  const sourceHead = git(source, "rev-parse", "HEAD");
  const dependencies = { prepare: () => {}, remove: () => {} };
  await assert.rejects(rebaseProductionCode(p, [file], dependencies), {
    code: "PRODUCTION_REBASE_CONFLICT",
  });
  assert.equal(git(source, "rev-parse", "HEAD"), sourceHead);
  assert.equal(readFileSync(path.join(workspace, file), "utf8"), second);
  assert.equal(existsSync(path.join(source, dir, "second.md")), false);
  writeFileSync(path.join(workspace, dir, "second.md"), "Second\n");
  await rebaseProductionCode(p, [file, dir + "/second.md"], dependencies);
  assert.equal(
    readFileSync(path.join(workspace, file), "utf8"),
    contents(entry("first") + entry("second")),
  );
  assert.equal(readFileSync(path.join(source, file), "utf8"), first);
  assert.equal(
    readFileSync(path.join(workspace, dir, "first.md"), "utf8"),
    "First\n",
  );
  assert.equal(
    readFileSync(path.join(workspace, dir, "second.md"), "utf8"),
    "Second\n",
  );
  assert.equal(existsSync(path.join(source, dir, "second.md")), false);
  assert.equal(git(source, "rev-parse", "HEAD"), sourceHead);
});

test("Konfliktauftrag öffnet ausschließlich den gebundenen Autorenbaum im eigenen Checkout", async (t) => {
  const { root, main, source, git, base } = gitFixture(t);

  const workspace = path.join(root, "worker");
  git(main, "worktree", "add", "-b", "codex/studio-worker-1", workspace, base);
  const jobDirectory = path.join(root, "job");
  mkdirSync(jobDirectory);
  const file = path.join(jobDirectory, "job.json");
  writeFileSync(file, JSON.stringify({ base, workspace }));
  const p = {
    workerSlot: 1,
    sourceRepository: source,
    workspace,
    jobDirectory,
  } as CardProduction;
  writeFileSync(path.join(source, "base.txt"), "integriert\n");
  git(source, "commit", "-am", "other card");
  writeFileSync(path.join(workspace, "base.txt"), "eigene Karte\n");
  const merge = () =>
    rebaseProductionCode(p, ["base.txt"], {
      prepare: () => {},
      remove: () => {},
    });
  await assert.rejects(merge(), { code: "PRODUCTION_REBASE_CONFLICT" });
  assert.equal(
    readFileSync(path.join(workspace, "base.txt"), "utf8"),
    "eigene Karte\n",
  );
  p.conflictFiles = ["base.txt"];
  writeFileSync(path.join(workspace, "base.txt"), "abweichend\n");
  await assert.rejects(merge(), { code: "PRODUCTION_CONFLICT_CHANGED" });
  writeFileSync(path.join(workspace, "base.txt"), "eigene Karte\n");
  await merge();
  const text = readFileSync(path.join(workspace, "base.txt"), "utf8");
  assert.match(
    text,
    /<<<<<<<[\s\S]+integriert[\s\S]+eigene Karte[\s\S]+>>>>>>>/,
  );
  assert.equal(
    readFileSync(path.join(source, "base.txt"), "utf8"),
    "integriert\n",
  );
  const job = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(job.base, git(source, "rev-parse", "HEAD"));
  assert.equal(
    git(workspace, "show", job.resolution.originalTree + ":base.txt"),
    "eigene Karte",
  );
  assert.equal(
    git(workspace, "show", job.resolution.to + ":base.txt"),
    "integriert",
  );
  writeFileSync(
    path.join(workspace, "base.txt"),
    "integriert und eigene Karte\n",
  );
  writeFileSync(path.join(source, "base.txt"), "weitere Karte\n");
  git(source, "commit", "-am", "third card");
  await assert.rejects(merge(), { code: "PRODUCTION_REBASE_CONFLICT" });
  const pending = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(
    file,
    JSON.stringify({ ...pending, approvalHash: "user", artifactHash: "hash" }),
  );
  await prepareProduction({
    basicDesign: {
      approval: { decisionHash: "user" },
      production: {
        ...p,
        artifact: { hash: "hash", content: { kind: "card" } },
        stage: "implementation",
      },
    },
  } as unknown as Parameters<typeof prepareProduction>[0]);
  assert.match(
    readFileSync(path.join(workspace, "base.txt"), "utf8"),
    /<<<<<<<[\s\S]+weitere Karte[\s\S]+integriert und eigene Karte[\s\S]+>>>>>>>/,
  );
  const reopened = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(
    reopened.previousResolutions[0].originalTree,
    job.resolution.originalTree,
  );
  assert.equal(
    reopened.resolution.originalTree,
    pending.headMergeConflict.originalTree,
  );
  assert.equal(
    git(
      workspace,
      "show",
      reopened.previousResolutions[0].originalTree + ":base.txt",
    ),
    "eigene Karte",
  );
  assert.equal(
    git(workspace, "show", reopened.resolution.originalTree + ":base.txt"),
    "integriert und eigene Karte",
  );
  assert.equal(reopened.base, git(source, "rev-parse", "HEAD"));
  assert.equal(git(source, "status", "--porcelain"), "");
});
test("Reservearbeitskopie bleibt von vorgemerkten und unversionierten Dateien der gestoppten Karte getrennt", async (t) => {
  const { root, source, git, base } = gitFixture(t);
  const workerCheckout = "studio-worker-reserve-1";
  const parked = path.join(root, "studio-worker-1", "NETGRID");
  git(source, "worktree", "add", "-b", "codex/studio-worker-1", parked, base);
  writeFileSync(path.join(parked, "base.txt"), "autorenstand");
  git(parked, "add", "base.txt");
  writeFileSync(path.join(parked, "vorarbeit.txt"), "nicht eingecheckt");
  const staged = git(parked, "write-tree");
  const p = {
    workerSlot: 1,
    workerCheckout,
    workspace: path.join(root, workerCheckout, "NETGRID"),
    jobDirectory: path.join(root, "job"),
    sourceRepository: source,
  } as CardProduction;
  const add = async (args: string[]) => git(source, ...args);
  await provisionReserve(p, add);
  startWorker(p, base);
  assert.equal(
    git(p.workspace, "branch", "--show-current"),
    "codex/" + workerCheckout,
  );
  assert.equal(
    readFileSync(path.join(p.workspace, "base.txt"), "utf8"),
    "base\n",
  );
  assert.equal(existsSync(path.join(p.workspace, "vorarbeit.txt")), false);
  await provisionReserve(p, async () =>
    assert.fail("Keine Neuanlage bei Wiederholung"),
  );
  writeFileSync(path.join(p.workspace, "fremd.txt"), "offen");
  assert.throws(() => startWorker(p, base), {
    code: "PRODUCTION_WORKER_DIRTY",
  });
  assert.equal(git(parked, "write-tree"), staged);
  assert.equal(
    readFileSync(path.join(parked, "vorarbeit.txt"), "utf8"),
    "nicht eingecheckt",
  );
  assert.equal(
    readFileSync(path.join(parked, "base.txt"), "utf8"),
    "autorenstand",
  );
  mkdirSync(p.jobDirectory);
  writeFileSync(path.join(p.jobDirectory, "job.json"), "{}");
  await assert.rejects(
    provisionReserve(
      {
        ...p,
        workerCheckout: "studio-worker-reserve-2",
        workspace: path.join(root, "studio-worker-reserve-2", "NETGRID"),
      },
      add,
    ),
    { code: "PRODUCTION_WORKSPACE_CHANGED" },
  );
  await assert.rejects(
    provisionReserve({ ...p, workerCheckout: "../fremd" }, add),
    { code: "PRODUCTION_WORKER_INVALID" },
  );
});

test("Drei Git-Worker erhalten die Arbeiten der anderen, prüfen den neuen Stand und geben nur integrierte Dateien frei", async (t) => {
  const { root, main, source, git, base } = gitFixture(t);
  const cards = [1, 2, 3].map((workerSlot) => {
    const workspace = path.join(root, "worker-" + workerSlot);
    git(
      main,
      "worktree",
      "add",
      "-b",
      "codex/studio-worker-" + workerSlot,
      workspace,
      base,
    );
    const jobDirectory = path.join(root, "job-" + workerSlot);
    mkdirSync(jobDirectory);
    const p = {
      workerSlot,
      sourceRepository: source,
      workspace,
      jobDirectory,
      artifact: { hash: "card" + workerSlot },
    } as CardProduction;
    startWorker(p, base);
    writeFileSync(
      path.join(jobDirectory, "job.json"),
      JSON.stringify({
        base,
        workspace,
        approvalHash: "user",
        artifactHash: p.artifact.hash,
      }),
    );
    writeFileSync(
      path.join(workspace, workerSlot + ".txt"),
      p.artifact.hash + "\n",
    );
    assert.throws(() => startWorker(p, base), {
      code: "PRODUCTION_WORKER_DIRTY",
    });
    return p;
  });
  assert.throws(() => startWorker({ ...cards[0]!, workerSlot: 2 }, base), {
    code: "PRODUCTION_WORKER_INVALID",
  });
  for (const p of cards) {
    const file = p.workerSlot + ".txt";
    await rebaseProductionCode(p, [file], {
      prepare: () => {},
      remove: () => {},
    });
    const tree = workerTree(p);
    const output = {
      productionEvidence: {
        approvalHash: "user",
        artifactHash: p.artifact.hash,
        stage: "implementation",
        files: [file],
      },
    } as WorkerOutput;
    const before = git(source, "rev-parse", "HEAD");
    const wrongTree = git(source, "rev-parse", "HEAD^{tree}");
    assert.notEqual(wrongTree, tree);
    assert.throws(() => publishWorker(p, output, wrongTree), {
      code: "PRODUCTION_WORKER_DRIFT",
    });
    assert.throws(
      () =>
        publishWorker(
          p,
          {
            ...output,
            productionEvidence: {
              ...output.productionEvidence!,
              approvalHash: "foreign",
            },
          },
          tree,
        ),
      { code: "PRODUCTION_WORKER_DRIFT" },
    );
    assert.equal(git(source, "rev-parse", "HEAD"), before);
    assert.equal(
      existsSync(path.join(p.jobDirectory, "worker-output.json")),
      false,
    );
    publishWorker(p, output, tree);
    const published = git(source, "rev-parse", "HEAD");
    assert.equal(git(source, "rev-parse", "HEAD^{tree}"), tree);
    assert.equal(git(source, "rev-parse", "HEAD^"), before);
    assert.equal(
      git(
        source,
        "diff-tree",
        "--no-commit-id",
        "--name-only",
        "-r",
        published,
      ),
      file,
    );
    assert.equal(git(p.workspace, "status", "--porcelain"), "");
    assert.equal(git(p.workspace, "rev-parse", "HEAD"), published);
    assert.deepEqual(recoverWorker(p, "user"), output);
    assert.equal(git(source, "rev-parse", "HEAD"), published);
    assert.throws(() => recoverWorker(p, "foreign"), {
      code: "PRODUCTION_WORKER_BINDING",
    });
    assert.equal(git(source, "rev-parse", "HEAD"), published);
  }
  assert.equal(git(main, "rev-parse", "HEAD"), base);
  for (const p of cards) {
    assert.equal(
      readFileSync(path.join(source, p.workerSlot + ".txt"), "utf8"),
      p.artifact.hash + "\n",
    );
    startWorker(p, git(source, "rev-parse", "HEAD"));
  }
});
