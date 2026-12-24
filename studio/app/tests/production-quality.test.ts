import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  symlinkSync,
  realpathSync,
  copyFileSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ProductionTools } from "../src/production-tools.ts";
import {
  validProductionTestArguments,
  implementationChecks,
  validProductionCheckArguments,
  integrateProductionCode,
  integrateCurrentProductionCode,
  originalImageMappingCsv,
  captureProductionLayout,
  publishProductionLayout,
  rewordPrintedSource,
  prepareProduction,
  prepareProductionDependencies,
  verifyProduction,
} from "../src/production-runtime.ts";
import { workerTimeLimitMs } from "../src/controller.ts";
import type { AgentInput, WorkerOutput } from "../src/adapter.ts";
import type { CardProduction } from "../src/production-contract.ts";
import { readPrintedCardSpecBinding } from "../src/reference-cards.ts";
import {
  authoringCatalogPath,
  renderingSourcePaths,
  type AuthoringCatalog,
} from "../src/authoring-sources.ts";
import { layoutCommand } from "../src/production-runtime.ts";
import {
  rebaseProductionCode,
  withProductionSource,
  mergeAiSupportScenarios,
} from "../src/production-code-rebase.ts";
import {
  sourceIntegrationContext,
  sourceIntegrationPath,
  type SourceIntegrationProof,
} from "../src/production-source-integration.ts";

function fixtureAuthoringCatalog(repository: string) {
  const file = path.join(repository, authoringCatalogPath);
  mkdirSync(path.dirname(file), { recursive: true });
  copyFileSync(
    new URL(
      "../../../docs/architecture/card-rules/card-authoring-sources.json",
      import.meta.url,
    ),
    file,
  );
}

test("Originalbildzuordnung wird vom echten CSV-Parser mit vier Nullrändern unverändert gelesen", () => {
  const row = {
    printingId: "chrysalid_matrix_cm-c016",
    setId: "chrysalid-matrix",
    collectorNumber: "CM-C016",
    side: "corp",
    title: 'lady; "butterfield"\n.bm',
    sourcePath: "C:/Private scans/lady-original.png",
    sha256: "a".repeat(64),
  };
  const csv = originalImageMappingCsv(row);
  const parsed = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "--eval",
        'import {parseCardImageMappingCsv} from "./packages/card-images/src/csv.ts"; process.stdout.write(JSON.stringify(parseCardImageMappingCsv(process.argv[1], [JSON.parse(process.argv[2])])));',
        csv,
        JSON.stringify(row),
      ],
      {
        cwd: realpathSync(new URL("../../..", import.meta.url)),
        encoding: "utf8",
        windowsHide: true,
      },
    ),
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].printingId, row.printingId);
  assert.equal(parsed[0].title, row.title);
  assert.equal(parsed[0].source, row.sourcePath);
  assert.equal(parsed[0].expectedSha256, row.sha256);
  assert.deepEqual(parsed[0].cropPixels, {
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
  });
});

for (const commitOther of [true, false])
  test(`Parallele Karten werden aus ihren Autorenquellen zusammengeführt; andere Karte committed=${commitOther}`, async (t) => {
    const root = mkdtempSync(
      path.join(tmpdir(), "netgrid-production-registry-"),
    );
    const source = path.join(root, "source"),
      workspace = path.join(root, "job/checkout");
    mkdirSync(path.join(source, "scripts"), { recursive: true });
    fixtureAuthoringCatalog(source);
    copyFileSync(
      new URL(
        "../../../scripts/generate-card-spec-import-index.mjs",
        import.meta.url,
      ),
      path.join(source, "scripts/generate-card-spec-import-index.mjs"),
    );
    writeFileSync(path.join(source, "package.json"), '{"type":"module"}');
    // This fixture links dependencies as a symlink, not a directory.
    // Keep platform-specific dependency plumbing out of the committed source tree.
    writeFileSync(path.join(source, ".gitignore"), "node_modules\n");
    symlinkSync(
      new URL("../../../node_modules", import.meta.url),
      path.join(source, "node_modules"),
      "junction",
    );
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    const indexPath = "packages/cards/src/generated/card-spec-import-index.ts";
    const scenarioPath =
      "data/scenarios/card-support-ai-supported-current.json";
    const scenarios = (checkout: string, ids: number[], extra?: string) => {
      mkdirSync(path.join(checkout, "data/scenarios"), { recursive: true });
      writeFileSync(
        path.join(checkout, scenarioPath),
        JSON.stringify(
          {
            schemaVersion: "fixture-v1",
            scenarios: [
              { id: "active_card_support_ai_supported", coversCards: ids },
              ...(extra ? [{ id: extra, coversCards: [ids.at(-1)] }] : []),
            ],
          },
          null,
          2,
        ),
      );
    };
    const addCard = (checkout: string, name: string, id: number) => {
      const file = path.join(
        checkout,
        `packages/cards/src/specs/${name}.card-spec.ts`,
      );
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(
        file,
        `export const cardSpec = { identity: { cardDefinitionId: ${id} } };\n`,
      );
    };
    const generate = (checkout: string) =>
      execFileSync(
        process.execPath,
        ["scripts/generate-card-spec-import-index.mjs", "--write"],
        { cwd: checkout, windowsHide: true },
      );
    t.after(() => {
      if (existsSync(path.join(source, "node_modules")))
        unlinkSync(path.join(source, "node_modules"));
      assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
      rmSync(root, { recursive: true });
    });
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    addCard(source, "a", 1);
    scenarios(source, [1]);
    generate(source);
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Shared base");
    const base = git(source, "rev-parse", "HEAD");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    symlinkSync(
      path.join(source, "node_modules"),
      path.join(workspace, "node_modules"),
      "junction",
    );
    addCard(workspace, "c", 3);
    const sharedFile = "packages/cards/src/independent-shared.ts";
    const sharedSource = "export const shared = true;\n";
    writeFileSync(path.join(workspace, sharedFile), sharedSource);
    scenarios(workspace, [1, 3], "card-c");
    generate(workspace);
    addCard(source, "b", 2);
    writeFileSync(path.join(source, sharedFile), sharedSource);
    scenarios(source, [1, 2], "card-b");
    generate(source);
    if (commitOther) {
      git(source, "add", ".");
      git(source, "commit", "--quiet", "-m", "Other card integrated");
    }
    let current = git(source, "rev-parse", "HEAD");
    const approvalHash = "a".repeat(64);
    const production = {
      sourceRepository: source,
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(
        realpathSync(new URL("../../..", import.meta.url)),
        "data/local/set-design-studio",
      ),
      workspace,
      runtimeRepository: realpathSync(new URL("../../..", import.meta.url)),
      stage: "implementation",
      results: [],
      artifact: {
        hash: "b".repeat(64),
        content: { kind: "card" },
        projectId: "fixture",
        baseSetRevision: 0,
      },
    } as unknown as CardProduction;
    writeFileSync(
      path.join(root, "job/job.json"),
      JSON.stringify({
        base,
        workspace,
        approvalHash,
        artifactHash: production.artifact.hash,
      }),
    );
    const original = readFileSync(
      path.join(workspace, "packages/cards/src/specs/c.card-spec.ts"),
      "utf8",
    );
    await assert.rejects(
      () =>
        integrateProductionCode(
          production,
          "registry-fixture",
          () => {
            if (!commitOther) throw new Error("diagnosis_only_no_publication");
          },
          {
            verifiedHead: base,
            prepare: () => {},
            remove: () => {},
            validate: async () => {},
          },
        ),
      commitOther
        ? { code: "PRODUCTION_SOURCE_HEAD_CHANGED" }
        : { message: "diagnosis_only_no_publication" },
    );
    assert.equal(git(source, "rev-parse", "HEAD"), current);
    if (!commitOther) {
      const copy = path.join(workspace, sourceIntegrationPath);
      assert.equal(
        path.resolve(git(copy, "rev-parse", "--show-toplevel")),
        path.resolve(copy),
      );
      assert.equal(
        git(copy, "ls-files", "packages/cards/src/specs/c.card-spec.ts"),
        "packages/cards/src/specs/c.card-spec.ts",
      );
      writeFileSync(
        path.join(source, "unrelated.md"),
        "Neuer unabhängiger Arbeitsstand\n",
      );
      git(source, "add", "unrelated.md");
      git(
        source,
        "commit",
        "--quiet",
        "--only",
        "unrelated.md",
        "-m",
        "Other work progresses",
      );
      current = git(source, "rev-parse", "HEAD");
      const progress = JSON.parse(
        readFileSync(path.join(source, scenarioPath), "utf8"),
      );
      progress.scenarios.push({ id: "other-progress", coversCards: [2] });
      writeFileSync(path.join(source, scenarioPath), JSON.stringify(progress));
    }
    let heartbeats = 0;
    let materializationHeartbeats = 0;
    const heartbeat = setInterval(() => {
      heartbeats++;
      if (
        JSON.parse(readFileSync(path.join(root, "job/job.json"), "utf8")).rebase
      )
        materializationHeartbeats++;
    }, 10);
    try {
      await prepareProduction({
        basicDesign: {
          production: {
            ...production,
            ...(sourceIntegrationContext(production)
              ? { sourceIntegration: sourceIntegrationContext(production)! }
              : {}),
          },
          approval: { decisionHash: approvalHash },
        },
      } as AgentInput);
    } finally {
      clearInterval(heartbeat);
    }
    assert.ok(
      heartbeats > 0,
      "Die Registererzeugung blockiert den Controller-Heartbeat nicht.",
    );
    assert.ok(
      !commitOther || materializationHeartbeats > 0,
      "Auch während Git den geprüften Baum in den Produktionscheckout schreibt, läuft der Controller-Heartbeat weiter.",
    );
    assert.equal(git(workspace, "rev-parse", "HEAD"), current);
    assert.equal(
      JSON.parse(readFileSync(path.join(root, "job/job.json"), "utf8")).base,
      current,
    );
    assert.equal(
      readFileSync(
        path.join(workspace, "packages/cards/src/specs/c.card-spec.ts"),
        "utf8",
      ),
      original,
    );
    const registry = readFileSync(path.join(workspace, indexPath), "utf8");
    const scenario = JSON.parse(
      readFileSync(path.join(workspace, scenarioPath), "utf8"),
    );
    assert.deepEqual(
      scenario.scenarios[0].coversCards,
      commitOther ? [1, 2, 3] : [1, 3],
    );
    assert.deepEqual(
      scenario.scenarios.map((entry: { id: string }) => entry.id),
      commitOther
        ? ["active_card_support_ai_supported", "card-b", "card-c"]
        : ["active_card_support_ai_supported", "card-c"],
    );
    for (const id of commitOther ? [1, 2, 3] : [1, 3])
      assert.match(registry, new RegExp(`cardDefinitionId: ${id}`));
    assert.equal(
      existsSync(path.join(source, "packages/cards/src/specs/c.card-spec.ts")),
      false,
    );
    await integrateProductionCode(production, "registry-fixture", () => {});
    if (commitOther)
      assert.equal(
        readFileSync(path.join(source, indexPath), "utf8"),
        registry,
      );
    else {
      const combined = readFileSync(path.join(source, indexPath), "utf8");
      for (const id of [1, 2, 3])
        assert.match(combined, new RegExp(`cardDefinitionId: ${id}`));
      assert.doesNotMatch(
        git(source, "show", `HEAD:${indexPath}`),
        /cardDefinitionId: 2/,
      );
      assert.equal(
        git(source, "ls-files", "packages/cards/src/specs/b.card-spec.ts"),
        "",
      );
      assert.deepEqual(
        JSON.parse(readFileSync(path.join(source, scenarioPath), "utf8"))
          .scenarios[0].coversCards,
        [1, 2, 3],
      );
      assert.ok(
        JSON.parse(
          readFileSync(path.join(source, scenarioPath), "utf8"),
        ).scenarios.some(
          (entry: { id: string }) => entry.id === "other-progress",
        ),
      );
      assert.equal(
        readFileSync(path.join(source, "unrelated.md"), "utf8"),
        "Neuer unabhängiger Arbeitsstand\n",
      );
    }
    assert.equal(git(source, "diff", "--cached", "--name-only"), "");
  });

test("Echte Arbeitskopiekonflikte bleiben außerhalb von main, erhalten beide Absichten und werden erst nach bestandener Integrationsprüfung übernommen", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-source-resolution-"));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
    rmSync(root, { recursive: true });
  });
  const source = path.join(root, "source"),
    workspace = path.join(root, "job/checkout");
  mkdirSync(source);
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
    }).trim();
  git(source, "init", "--quiet");
  git(source, "config", "user.name", "NETGRID fixture");
  git(source, "config", "user.email", "fixture@netgrid.invalid");
  git(source, "config", "core.autocrlf", "false");
  writeFileSync(
    path.join(source, "cards.ts"),
    'export const cards = ["base"];\n',
  );
  const manifest = "data/card-assets/localized/de/cards.de.json";
  const newManifest = "data/card-assets/runner-preps/cards.images.json";
  mkdirSync(path.dirname(path.join(source, manifest)), { recursive: true });
  writeFileSync(path.join(source, manifest), '{"revision":1}\n');
  writeFileSync(path.join(source, "shared.ts"), "export const value = 1;\n");
  mkdirSync(path.join(source, "docs/activities/inbox"), { recursive: true });
  writeFileSync(
    path.join(source, "docs/activities/inbox/activity.md"),
    "Unabhängige aktuelle Activity\n",
  );
  git(source, "add", ".");
  git(source, "commit", "--quiet", "-m", "Base");
  const head = git(source, "rev-parse", "HEAD");
  git(source, "worktree", "add", "--quiet", "--detach", workspace);
  const authored = 'export const cards = ["base", "card"];\n';
  writeFileSync(path.join(workspace, "cards.ts"), authored);
  const foreign = 'export const cards = ["base", "other"];\n';
  writeFileSync(path.join(source, "cards.ts"), foreign);
  writeFileSync(path.join(source, manifest), '{"revision":2}\n');
  mkdirSync(path.dirname(path.join(source, newManifest)), { recursive: true });
  writeFileSync(path.join(source, newManifest), '{"revision":3}\n');
  writeFileSync(
    path.join(source, "data/card-assets/runner-preps/art.png"),
    "Art",
  );
  writeFileSync(path.join(source, "notes.txt"), "Fremde vorgemerkte Arbeit\n");
  git(source, "add", "notes.txt");
  const staged = git(source, "diff", "--cached", "--binary");
  const production = {
    jobDirectory: path.resolve(path.dirname(workspace)),
    dataDirectory: path.join(workspace, "data/local/set-design-studio"),
    workspace,
    sourceRepository: source,
  } as CardProduction;
  await assert.rejects(
    () => integrateProductionCode(production, "resolution-fixture", () => {}),
    { code: "PRODUCTION_SOURCE_CONFLICT" },
  );
  assert.equal(git(source, "rev-parse", "HEAD"), head);
  assert.equal(readFileSync(path.join(source, "cards.ts"), "utf8"), foreign);
  assert.equal(git(source, "diff", "--cached", "--binary"), staged);
  const context = sourceIntegrationContext(production)!;
  assert.deepEqual(context.conflictFiles, ["cards.ts"]);
  const candidate = path.join(workspace, sourceIntegrationPath);
  assert.match(
    readFileSync(path.join(candidate, "cards.ts"), "utf8"),
    /^<<<<<<< /m,
  );
  const combined = 'export const cards = ["base", "other", "card"];\n';
  writeFileSync(path.join(candidate, "cards.ts"), combined);
  writeFileSync(
    path.join(candidate, "unexpected.ts"),
    "export const unexpected = true;\n",
  );
  await assert.rejects(
    () => integrateProductionCode(production, "resolution-fixture", () => {}),
    { code: "PRODUCTION_SOURCE_INTEGRATION_SCOPE" },
  );
  unlinkSync(path.join(candidate, "unexpected.ts"));
  await assert.rejects(
    () =>
      integrateProductionCode(production, "resolution-fixture", () => {}, {
        prepare: () => {},
        remove: () => {},
        validate: async (copy, proof) => {
          assert.equal(copy.workspace, candidate);
          assert.equal(
            readFileSync(path.join(copy.workspace, "cards.ts"), "utf8"),
            combined,
          );
          assert.deepEqual(proof.resolvedFiles, ["cards.ts"]);
          throw new Error("native_working_check_failed");
        },
      }),
    /native_working_check_failed/,
  );
  assert.equal(git(source, "rev-parse", "HEAD"), head);
  assert.equal(readFileSync(path.join(source, "cards.ts"), "utf8"), foreign);
  writeFileSync(
    path.join(workspace, "cards.ts"),
    authored.replace("card", "changed-card"),
  );
  await assert.rejects(
    () => integrateProductionCode(production, "resolution-fixture", () => {}),
    { code: "PRODUCTION_SOURCE_INTEGRATION_CHANGED", message: /cards\.ts/ },
  );
  assert.equal(
    readFileSync(path.join(candidate, "cards.ts"), "utf8"),
    combined,
  );
  writeFileSync(path.join(workspace, "cards.ts"), authored);
  writeFileSync(path.join(source, "shared.ts"), "export const value = 2;\n");
  mkdirSync(path.join(source, "docs/activities/active"), { recursive: true });
  git(
    source,
    "mv",
    "docs/activities/inbox/activity.md",
    "docs/activities/active/activity.md",
  );
  git(
    source,
    "commit",
    "--quiet",
    "--only",
    "shared.ts",
    "docs",
    "-m",
    "Unrelated source progress",
  );
  const advancedHead = git(source, "rev-parse", "HEAD");
  writeFileSync(path.join(source, newManifest), '{"revision":4}\n');
  writeFileSync(path.join(source, "late.ts"), "export const late = true;\n");
  let checked = false;
  let concurrentHead = "";
  let verificationProof: SourceIntegrationProof | undefined;
  await integrateProductionCode(production, "resolution-fixture", () => {}, {
    prepare: () => {},
    remove: () => {},
    validate: async (copy, proof) => {
      assert.equal(
        readFileSync(path.join(copy.workspace, "cards.ts"), "utf8"),
        combined,
      );
      assert.equal(
        JSON.parse(readFileSync(path.join(copy.workspace, manifest), "utf8"))
          .revision,
        2,
      );
      assert.equal(
        JSON.parse(readFileSync(path.join(copy.workspace, newManifest), "utf8"))
          .revision,
        4,
      );
      assert.equal(
        readFileSync(path.join(copy.workspace, "shared.ts"), "utf8"),
        "export const value = 2;\n",
      );
      assert.equal(
        readFileSync(path.join(copy.workspace, "late.ts"), "utf8"),
        "export const late = true;\n",
      );
      assert.equal(proof.sourceHead, advancedHead);
      assert.equal(
        existsSync(
          path.join(copy.workspace, "docs/activities/inbox/activity.md"),
        ),
        false,
      );
      assert.equal(
        readFileSync(
          path.join(copy.workspace, "docs/activities/active/activity.md"),
          "utf8",
        ),
        "Unabhängige aktuelle Activity\n",
      );
      assert.equal(
        path.resolve(git(copy.workspace, "rev-parse", "--show-toplevel")),
        path.resolve(copy.workspace),
      );
      assert.equal(git(copy.workspace, "ls-files", "late.ts"), "late.ts");
      assert.equal(
        existsSync(
          path.join(copy.workspace, "data/card-assets/runner-preps/art.png"),
        ),
        false,
      );
      checked = true;
      verificationProof = proof;
      mkdirSync(path.join(source, "docs/activities/done"), { recursive: true });
      git(
        source,
        "mv",
        "docs/activities/active/activity.md",
        "docs/activities/done/activity.md",
      );
      git(
        source,
        "commit",
        "--quiet",
        "--only",
        "docs/activities",
        "-m",
        "Concurrent activity progress",
      );
      concurrentHead = git(source, "rev-parse", "HEAD");
    },
  });
  assert.equal(checked, true);
  assert.equal(
    git(source, "show", "-s", "--format=%P", "HEAD"),
    concurrentHead,
  );
  assert.deepEqual(verificationProof?.publication, {
    sourceHead: concurrentHead,
    commitTree: git(source, "rev-parse", "HEAD^{tree}"),
    carriedForwardPaths: [
      "docs/activities/active/activity.md",
      "docs/activities/done/activity.md",
    ],
  });
  assert.equal(
    existsSync(path.join(source, "docs/activities/active/activity.md")),
    false,
  );
  assert.equal(
    readFileSync(path.join(source, "docs/activities/done/activity.md"), "utf8"),
    "Unabhängige aktuelle Activity\n",
  );
  assert.equal(git(source, "show", "HEAD:cards.ts"), authored.trim());
  assert.equal(readFileSync(path.join(source, "cards.ts"), "utf8"), combined);
  assert.equal(git(source, "diff", "--cached", "--binary"), staged);
  assert.equal(existsSync(candidate), false);
  assert.equal(sourceIntegrationContext(production), undefined);
  assert.equal(git(source, "show", `HEAD:${manifest}`), '{"revision":1}');
  assert.equal(git(source, "ls-files", newManifest), "");
  assert.equal(git(source, "ls-files", "late.ts"), "");
  assert.equal(
    JSON.parse(readFileSync(path.join(source, manifest), "utf8")).revision,
    2,
  );
});

for (const concurrent of ["source", "staged"] as const)
  test(`Gleichzeitiger Activity-Fortschritt erlaubt keine ungetesteten Quellen oder zusätzliche Indexänderungen: ${concurrent}`, async (t) => {
    const root = mkdtempSync(
      path.join(tmpdir(), "netgrid-activity-publication-"),
    );
    t.after(() => {
      assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
      rmSync(root, { recursive: true });
    });
    const source = path.join(root, "source"),
      workspace = path.join(root, "job/checkout");
    mkdirSync(path.join(source, "docs/activities"), { recursive: true });
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    writeFileSync(path.join(source, "card.ts"), "export const card = 1;\n");
    writeFileSync(path.join(source, "shared.ts"), "export const shared = 1;\n");
    writeFileSync(path.join(source, "docs/activities/task.md"), "Offen\n");
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    writeFileSync(path.join(workspace, "card.ts"), "export const card = 2;\n");
    if (concurrent === "staged")
      writeFileSync(
        path.join(source, "shared.ts"),
        "export const shared = 2;\n",
      );
    let concurrentHead = "";
    await assert.rejects(
      () =>
        integrateProductionCode(
          {
            jobDirectory: path.resolve(path.dirname(workspace)),
            dataDirectory: path.join(workspace, "data/local/set-design-studio"),
            workspace,
            sourceRepository: source,
          } as CardProduction,
          "activity-boundary",
          () => {},
          {
            prepare: () => {},
            remove: () => {},
            validate: async () => {
              if (concurrent === "source")
                writeFileSync(
                  path.join(source, "shared.ts"),
                  "export const shared = 2;\n",
                );
              else git(source, "add", "shared.ts");
              writeFileSync(
                path.join(source, "docs/activities/task.md"),
                "In Arbeit\n",
              );
              git(
                source,
                "commit",
                "--quiet",
                "--only",
                "docs/activities/task.md",
                "-m",
                "Concurrent activity progress",
              );
              concurrentHead = git(source, "rev-parse", "HEAD");
            },
          },
        ),
      {
        code:
          concurrent === "source"
            ? "PRODUCTION_SOURCE_TREE_CHANGED"
            : "PRODUCTION_INTEGRATION_BUSY",
      },
    );
    assert.equal(git(source, "rev-parse", "HEAD"), concurrentHead);
    assert.equal(
      readFileSync(path.join(source, "card.ts"), "utf8"),
      "export const card = 1;\n",
    );
    assert.equal(
      readFileSync(path.join(source, "shared.ts"), "utf8"),
      "export const shared = 2;\n",
    );
    assert.equal(
      git(source, "diff", "--cached", "--name-only"),
      concurrent === "staged" ? "shared.ts" : "",
    );
  });

test("Eine reine Indexauffrischung verändert keine vorgemerkte Absicht und verhindert die Kartenübernahme nicht", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-source-refresh-"));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
    rmSync(root, { recursive: true });
  });
  const source = path.join(root, "source"),
    workspace = path.join(root, "checkout");
  mkdirSync(source);
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
    }).trim();
  git(source, "init", "--quiet");
  git(source, "config", "user.name", "NETGRID fixture");
  git(source, "config", "user.email", "fixture@netgrid.invalid");
  git(source, "config", "core.autocrlf", "false");
  writeFileSync(path.join(source, "card.ts"), "export const card = 1;\n");
  writeFileSync(
    path.join(source, "foreign.ts"),
    "export const foreign = true;\n",
  );
  git(source, "add", ".");
  git(source, "commit", "--quiet", "-m", "Base");
  git(source, "worktree", "add", "--quiet", "--detach", workspace);
  writeFileSync(path.join(workspace, "card.ts"), "export const card = 2;\n");
  await integrateProductionCode(
    {
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(workspace, "data/local/set-design-studio"),
      workspace,
      sourceRepository: source,
    } as CardProduction,
    "refresh-fixture",
    () => {
      writeFileSync(
        path.join(source, "foreign.ts"),
        "export const foreign = true;\n",
      );
      git(source, "add", "foreign.ts");
    },
  );
  assert.equal(git(source, "show", "HEAD:card.ts"), "export const card = 2;");
  assert.equal(git(source, "diff", "--cached", "--name-only"), "");
});

test("Wiederaufnahme übernimmt einen Quellfix auch ohne geänderte generierte Register und erhält unfertige Autorenarbeit", async (t) => {
  const root = mkdtempSync(
    path.join(tmpdir(), "netgrid-production-source-fix-"),
  );
  t.after(() => {
    assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
    rmSync(root, { recursive: true });
  });
  const source = path.join(root, "source"),
    workspace = path.join(root, "job/checkout");
  mkdirSync(source);
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
    }).trim();
  git(source, "init", "--quiet");
  git(source, "config", "user.name", "NETGRID fixture");
  git(source, "config", "user.email", "fixture@netgrid.invalid");
  git(source, "config", "core.autocrlf", "false");
  writeFileSync(
    path.join(source, "shared.ts"),
    "export const fixed = false;\n",
  );
  git(source, "add", ".");
  git(source, "commit", "--quiet", "-m", "Base");
  const base = git(source, "rev-parse", "HEAD");
  git(source, "worktree", "add", "--quiet", "--detach", workspace);
  const authored = "export const unfinishedCard = true;\n";
  writeFileSync(path.join(workspace, "card.ts"), authored);
  writeFileSync(
    path.join(root, "job/job.json"),
    JSON.stringify({ base, workspace }),
  );
  writeFileSync(path.join(source, "shared.ts"), "export const fixed = true;\n");
  git(source, "add", "shared.ts");
  git(source, "commit", "--quiet", "-m", "Canonical source fix");
  const current = git(source, "rev-parse", "HEAD");
  await rebaseProductionCode(
    {
      sourceRepository: source,
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(workspace, "data/local/set-design-studio"),
      workspace,
    } as CardProduction,
    ["card.ts"],
    { prepare: () => {}, remove: () => {} },
  );
  assert.equal(git(workspace, "rev-parse", "HEAD"), current);
  assert.equal(
    readFileSync(path.join(workspace, "shared.ts"), "utf8"),
    "export const fixed = true;\n",
  );
  assert.equal(readFileSync(path.join(workspace, "card.ts"), "utf8"), authored);
  assert.equal(existsSync(path.join(source, "card.ts")), false);
});

test("Die Szenariozusammenführung erhält unabhängige Kartenänderungen und weist widersprüchliche Prüfbehauptungen ab", () => {
  const base = {
    scenarios: [
      {
        id: "active_card_support_ai_supported",
        coversCards: [1, 2],
        status: "original",
      },
    ],
  };
  const current = {
    scenarios: [
      {
        id: "active_card_support_ai_supported",
        coversCards: [1, 2, 3],
        status: "current",
      },
    ],
  };
  const authored = {
    scenarios: [
      {
        id: "active_card_support_ai_supported",
        coversCards: [1, 4],
        status: "original",
      },
    ],
  };
  assert.deepEqual(mergeAiSupportScenarios(base, current, authored), {
    scenarios: [
      {
        id: "active_card_support_ai_supported",
        coversCards: [1, 3, 4],
        status: "current",
      },
    ],
  });
  assert.throws(
    () =>
      mergeAiSupportScenarios(base, current, {
        scenarios: [
          {
            id: "active_card_support_ai_supported",
            coversCards: [1, 4],
            status: "different",
          },
        ],
      }),
    { code: "PRODUCTION_SCENARIO_CONFLICT" },
  );
});

for (const mode of ["rename", "conflict"] as const)
  test(`Quellabgleich verwendet die echte gemeinsame Basis und sichert Autorenarbeit bei ${mode}`, async (t) => {
    const root = mkdtempSync(
      path.join(tmpdir(), "netgrid-production-tree-merge-"),
    );
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const source = path.join(root, "source"),
      workspace = path.join(root, "job/checkout");
    mkdirSync(path.join(source, "packages/cards/src"), { recursive: true });
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
        stdio: "pipe",
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "Production fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    const old = "packages/cards/src/old-choice.ts",
      next = "packages/cards/src/current-choice.ts";
    const original =
      "export const value = 1;\n" +
      Array.from(
        { length: 12 },
        (_, i) => `// unchanged source contract ${i}\n`,
      ).join("");
    writeFileSync(path.join(source, old), original);
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Base");
    const base = git(source, "rev-parse", "HEAD");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    writeFileSync(
      path.join(workspace, old),
      original.replace("value = 1", "value = 2"),
    );
    if (mode === "rename") git(source, "mv", old, next);
    else
      writeFileSync(
        path.join(source, old),
        original.replace("value = 1", "value = 3"),
      );
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Current shared source");
    const current = git(source, "rev-parse", "HEAD");
    const record = path.join(root, "job/job.json");
    writeFileSync(record, JSON.stringify({ base, workspace }));
    const production = {
      sourceRepository: source,
      runtimeRepository: source,
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(source, "data/local/set-design-studio"),
      workspace,
      results: [],
    } as unknown as CardProduction;
    const execute = () =>
      rebaseProductionCode(production, [old], {
        prepare: () => {},
        remove: () => {},
      });
    if (mode === "rename") {
      await execute();
      assert.equal(git(workspace, "rev-parse", "HEAD"), current);
      assert.equal(existsSync(path.join(workspace, old)), false);
      assert.match(
        readFileSync(path.join(workspace, next), "utf8"),
        /value = 2/,
      );
      assert.match(readFileSync(path.join(source, next), "utf8"), /value = 1/);
    } else {
      await assert.rejects(execute, { code: "PRODUCTION_REBASE_CONFLICT" });
      assert.equal(git(workspace, "rev-parse", "HEAD"), base);
      assert.match(
        readFileSync(path.join(workspace, old), "utf8"),
        /value = 2/,
      );
      const saved = JSON.parse(readFileSync(record, "utf8"));
      assert.deepEqual(saved.headMergeConflict.files, [old]);
      assert.match(
        git(source, "show", saved.headMergeConflict.conflictTree + ":" + old),
        /<<<<<<< /,
      );
    }
    assert.equal(git(source, "rev-parse", "HEAD"), current);
  });

for (const mode of [
  "clean",
  "working",
  "committed",
  "authored",
  "conflict",
  "prepared-working",
  "prepared-committed",
] as const)
  test(`Geprüft wird der tatsächliche Integrationsstand; Quellenfortschritt bleibt im selben Auftrag: ${mode}`, async (t) => {
    const root = mkdtempSync(
      path.join(tmpdir(), "netgrid-current-integration-"),
    );
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const source = path.join(root, "source"),
      workspace = path.join(root, "job/checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
        stdio: "pipe",
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "Integration fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    fixtureAuthoringCatalog(source);
    git(source, "config", "core.autocrlf", "false");
    mkdirSync(path.join(source, "node_modules"), { recursive: true });
    mkdirSync(path.join(source, "studio/app/node_modules"), {
      recursive: true,
    });
    writeFileSync(path.join(source, ".gitignore"), "node_modules\n");
    const contract = (shared: number, feature: number) =>
      `export const shared = ${shared};\n` +
      Array.from({ length: 10 }, (_, n) => `// stable contract ${n}\n`).join(
        "",
      ) +
      `export const feature = ${feature};\n`;
    writeFileSync(path.join(source, "contract.ts"), contract(1, 1));
    writeFileSync(
      path.join(source, "registry.ts"),
      'export const cards = ["base"];\n',
    );
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Base");
    const base = git(source, "rev-parse", "HEAD");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    writeFileSync(path.join(workspace, "contract.ts"), contract(1, 2));
    writeFileSync(
      path.join(workspace, "registry.ts"),
      'export const cards = ["base", "card"];\n',
    );
    const production = {
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(source, "data/local/set-design-studio"),
      workspace,
      sourceRepository: source,
      runtimeRepository: source,
      results: [],
    } as unknown as CardProduction;
    writeFileSync(
      path.join(root, "job/job.json"),
      JSON.stringify({ base, workspace }),
    );
    const combinedRegistry =
      'export const cards = ["base", "other", "card"];\n';
    if (mode !== "clean") {
      writeFileSync(
        path.join(source, "registry.ts"),
        'export const cards = ["base", "other"];\n',
      );
      await assert.rejects(
        () => integrateProductionCode(production, "current-fixture", () => {}),
        { code: "PRODUCTION_SOURCE_CONFLICT" },
      );
      writeFileSync(
        path.join(workspace, sourceIntegrationPath, "registry.ts"),
        combinedRegistry,
      );
    }
    const feature = mode === "authored" ? 4 : 2;
    if (mode === "authored") {
      writeFileSync(path.join(workspace, "contract.ts"), contract(1, feature));
      writeFileSync(
        path.join(workspace, sourceIntegrationPath, "contract.ts"),
        contract(1, feature),
      );
    }
    const seen: string[] = [];
    const progress: string[] = [];
    const changedDuringPreparation = mode.startsWith("prepared-");
    let preparedSourceChanged = false;
    const run = () =>
      integrateCurrentProductionCode(
        production,
        "current-fixture",
        () => {},
        {
          prepare: () => {
            if (!changedDuringPreparation || preparedSourceChanged) return;
            preparedSourceChanged = true;
            writeFileSync(path.join(source, "contract.ts"), contract(2, 1));
            if (mode === "prepared-committed")
              git(
                source,
                "commit",
                "--quiet",
                "--only",
                "contract.ts",
                "-m",
                "Source advanced while preparing the integration copy",
              );
          },
          remove: () => {},
          validate: async (copy, proof) => {
            assert.notEqual(
              copy.workspace,
              workspace,
              "Die native Prüfung muss den tatsächlichen Integrationsstand lesen.",
            );
            assert.equal(proof.sourceHead, git(source, "rev-parse", "HEAD"));
            const content = readFileSync(
              path.join(copy.workspace, "contract.ts"),
              "utf8",
            );
            seen.push(content);
            assert.equal(
              readFileSync(path.join(source, "contract.ts"), "utf8"),
              seen.length === 1 && !changedDuringPreparation
                ? contract(1, 1)
                : contract(2, 1),
            );
            if (seen.length === 1 && !changedDuringPreparation) {
              writeFileSync(
                path.join(source, "contract.ts"),
                mode === "conflict" ? contract(1, 3) : contract(2, 1),
              );
              if (mode === "committed") {
                git(
                  source,
                  "commit",
                  "--quiet",
                  "--only",
                  "contract.ts",
                  "-m",
                  "Parallel source progress",
                );
              }
            } else {
              assert.equal(content, contract(2, feature));
              assert.equal(
                readFileSync(path.join(copy.workspace, "registry.ts"), "utf8"),
                mode === "clean"
                  ? 'export const cards = ["base", "card"];\n'
                  : combinedRegistry,
              );
            }
          },
        },
        undefined,
        (message) => {
          progress.push(message);
          assert.ok(
            progress.length < 20,
            `Unerwartete Wiederholung: ${message}`,
          );
        },
      );
    if (mode === "conflict") {
      await assert.rejects(run, { code: "PRODUCTION_SOURCE_CONFLICT" });
      assert.equal(seen.length, 1);
      assert.equal(
        readFileSync(path.join(source, "contract.ts"), "utf8"),
        contract(1, 3),
      );
      assert.equal(
        readFileSync(path.join(workspace, "contract.ts"), "utf8"),
        contract(1, 2),
      );
      assert.match(
        readFileSync(
          path.join(workspace, sourceIntegrationPath, "contract.ts"),
          "utf8",
        ),
        /^<<<<<<< /m,
      );
      assert.ok(
        sourceIntegrationContext(production)!.conflictFiles.includes(
          "contract.ts",
        ),
      );
    } else {
      await run();
      assert.deepEqual(
        seen,
        changedDuringPreparation
          ? [contract(2, feature)]
          : [contract(1, feature), contract(2, feature)],
      );
      assert.equal(
        readFileSync(path.join(source, "contract.ts"), "utf8"),
        contract(2, feature),
      );
      assert.match(
        git(source, "log", "-1", "--format=%s"),
        /implement approved studio card/,
      );
      if (mode === "clean") {
        const publishedHead = git(source, "rev-parse", "HEAD");
        let repeatedChecks = 0;
        await integrateCurrentProductionCode(
          production,
          "current-fixture",
          () => {},
          {
            prepare: () => {},
            remove: () => {},
            validate: async (copy) => {
              repeatedChecks++;
              assert.equal(
                readFileSync(path.join(copy.workspace, "contract.ts"), "utf8"),
                contract(2, feature),
              );
            },
          },
        );
        assert.equal(
          repeatedChecks,
          1,
          "Auch bereits übernommener Code darf keine nicht ausgeführten Prüfungen behaupten.",
        );
        assert.equal(git(source, "rev-parse", "HEAD"), publishedHead);
      }
    }
    assert.ok(progress.some((message) => message.includes("fortgeschrieben")));
  });

test("Prüfung und Übernahme verschiedener Karten benutzen denselben seriellen Integrationsplatz", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const events: string[] = [];
  const first = withProductionSource("fixture", async () => {
    events.push("first-start");
    await gate;
    events.push("first-end");
  });
  const second = withProductionSource("fixture", async () => {
    events.push("second");
  });
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.deepEqual(events, ["first-start"]);
  release();
  await Promise.all([first, second]);
  assert.deepEqual(events, ["first-start", "first-end", "second"]);
});

test("Beim Anlegen eines echten Produktionscheckouts läuft der Controller-Heartbeat weiter", async (t) => {
  const root = mkdtempSync(
    path.join(tmpdir(), "netgrid-production-heartbeat-"),
  );
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = path.join(root, "source");
  const workspace = path.join(root, "job/checkout");
  mkdirSync(source);
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: source,
      encoding: "utf8",
      windowsHide: true,
      stdio: "pipe",
    });
  git("init", "--quiet");
  git("config", "user.name", "Production fixture");
  git("config", "user.email", "production-fixture@localhost");
  fixtureAuthoringCatalog(source);
  writeFileSync(path.join(source, "README.md"), "Bound fixture source.\n");
  git("add", "README.md");
  git("commit", "--quiet", "-m", "Production fixture");
  const setPath = "packages/cards/src/sets/chrysalid-matrix.set-spec.ts";
  const setSource =
    'export const setSpec = { setId: "chrysalid-matrix", code: "CM", cardPoolRole: "addon" };\n';
  mkdirSync(path.dirname(path.join(source, setPath)), { recursive: true });
  writeFileSync(path.join(source, setPath), setSource);
  assert.equal(git("ls-tree", "HEAD", "--", setPath).trim(), "");
  mkdirSync(path.join(source, "node_modules"));
  mkdirSync(path.join(source, "studio/app/node_modules"), {
    recursive: true,
  });
  const production = {
    setId: "chrysalid-matrix",
    artifact: {
      projectId: "fixture-project",
      baseSetRevision: 0,
      hash: "a".repeat(64),
      content: { kind: "card" },
    },
    sourceRepository: source,
    runtimeRepository: source,
    jobDirectory: path.resolve(path.dirname(workspace)),
    dataDirectory: path.join(source, "data/local/set-design-studio"),
    workspace,
    stage: "implementation",
    results: [],
  } as unknown as CardProduction;
  const input = {
    basicDesign: {
      sessionId: "heartbeat-fixture",
      approval: { decisionHash: "b".repeat(64) },
      production,
    },
  } as unknown as AgentInput;
  let heartbeats = 0;
  const timer = setInterval(() => heartbeats++, 1);
  t.after(() => clearInterval(timer));
  await prepareProduction(input);
  clearInterval(timer);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const held = withProductionSource(source, () => gate);
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prepareProduction(input),
      new Promise<never>((_, reject) => {
        deadline = setTimeout(
          () =>
            reject(
              new Error(
                "Private Vorbereitung wartet auf den gemeinsamen Übernahmeplatz",
              ),
            ),
          10000,
        );
      }),
    ]);
  } finally {
    if (deadline) clearTimeout(deadline);
    release();
    await held;
  }
  assert.ok(
    heartbeats > 0,
    "Checkout preparation must not block heartbeat timers",
  );
  assert.equal(existsSync(path.join(workspace, "README.md")), true);
  assert.equal(
    readFileSync(path.join(workspace, setPath), "utf8"),
    setSource,
    "The existing registered addon definition must reach the production checkout before the author starts.",
  );
  assert.equal(
    JSON.parse(readFileSync(path.join(root, "job/job.json"), "utf8"))
      .artifactHash,
    production.artifact.hash,
  );
  assert.equal(
    JSON.parse(readFileSync(path.join(root, "job/card.snapshot.json"), "utf8"))
      .setProject.artifacts[0].hash,
    production.artifact.hash,
  );
});

test("Produktionscheckout erhält paketlokale Werkzeuge und externe Abhängigkeiten, Workspace-Code bleibt lokal", (t) => {
  const root = mkdtempSync(
    path.join(tmpdir(), "netgrid-production-dependencies-"),
  );
  t.after(() => rmSync(root, { recursive: true }));
  const source = path.join(root, "source"),
    workspace = path.join(root, "checkout");
  const write = (base: string, relative: string, text: string) => {
    const file = path.join(base, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  for (const relative of ["node_modules", "studio/app/node_modules"])
    mkdirSync(path.join(source, relative), { recursive: true });
  fixtureAuthoringCatalog(source);
  write(
    workspace,
    "apps/web/package.json",
    JSON.stringify({
      name: "@netgrid/web",
      dependencies: { next: "1.0.0", "@netgrid/shared": "workspace:*" },
    }),
  );
  write(
    workspace,
    "packages/shared/package.json",
    JSON.stringify({ name: "@netgrid/shared" }),
  );
  write(workspace, "packages/shared/index.ts", "worker code");
  write(source, "packages/shared/index.ts", "main code");
  write(
    workspace,
    "packages/card-images/package.json",
    JSON.stringify({
      name: "@netgrid/card-images",
      dependencies: { fflate: "1.0.0" },
    }),
  );
  write(
    source,
    "apps/web/node_modules/next/package.json",
    JSON.stringify({ name: "next", version: "1.0.0" }),
  );
  write(source, "apps/web/node_modules/.bin/next", "bound next binary");
  write(
    source,
    "packages/card-images/node_modules/fflate/package.json",
    JSON.stringify({ name: "fflate", version: "1.0.0" }),
  );
  const production = {
    sourceRepository: source,
    runtimeRepository: source,
    jobDirectory: path.resolve(path.dirname(workspace)),
    dataDirectory: path.join(source, "data/local/set-design-studio"),
    workspace,
  } as CardProduction;
  prepareProductionDependencies(production);
  prepareProductionDependencies(production);
  for (const relative of [
    "apps/web/node_modules/next",
    "packages/card-images/node_modules/fflate",
  ])
    assert.equal(
      realpathSync(path.join(workspace, relative)),
      realpathSync(path.join(source, relative)),
    );
  assert.equal(
    readFileSync(
      path.join(workspace, "apps/web/node_modules/.bin/next"),
      "utf8",
    ),
    "bound next binary",
  );
  assert.equal(
    readFileSync(
      path.join(workspace, "apps/web/node_modules/@netgrid/shared/index.ts"),
      "utf8",
    ),
    "worker code",
  );
  rmSync(path.join(source, "apps/web/node_modules/next"), { recursive: true });
  assert.throws(
    () => prepareProductionDependencies(production),
    /apps\/web: installierte Abhängigkeit next fehlt/,
  );
});

test("Ein fehlendes lokales Workspace-Paket wird nicht durch Code aus dem Hauptcheckout ersetzt", (t) => {
  const root = mkdtempSync(
    path.join(tmpdir(), "netgrid-production-local-dependency-"),
  );
  t.after(() => rmSync(root, { recursive: true }));
  const source = path.join(root, "source"),
    workspace = path.join(root, "checkout");
  mkdirSync(path.join(workspace, "apps/web"), { recursive: true });
  fixtureAuthoringCatalog(source);
  writeFileSync(
    path.join(workspace, "apps/web/package.json"),
    JSON.stringify({
      name: "@netgrid/web",
      dependencies: { "@netgrid/absent": "workspace:*" },
    }),
  );
  assert.throws(
    () =>
      prepareProductionDependencies({
        sourceRepository: source,
        runtimeRepository: source,
        jobDirectory: path.resolve(path.dirname(workspace)),
        dataDirectory: path.join(source, "data/local/set-design-studio"),
        workspace,
      } as CardProduction),
    /lokales Workspace-Paket @netgrid\/absent fehlt/,
  );
});

test("Angenommene Textrevision bindet CardSpec, vorhandene Illustration und Layoutsnapshot neu", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-editorial-binding-"));
  t.after(() => rmSync(root, { recursive: true }));
  const source = path.join(root, "source"),
    workspace = path.join(root, "checkout");
  mkdirSync(source);
  const write = (relative: string, text: string) => {
    const file = path.join(source, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
    }).trim();
  const specPath =
    "packages/cards/src/specs/maintenance-window/mw_r33_troublemaker.card-spec.ts";
  const raw = readFileSync(
    new URL("../../../" + specPath, import.meta.url),
    "utf8",
  );
  const printed = readPrintedCardSpecBinding(
    raw,
    specPath,
    "maintenance-window",
  );
  const artifactId =
    "card:" + printed.printings[0]!.collectorNumber!.toLowerCase();
  const previous = {
    id: "previous",
    projectId: "project",
    artifactId,
    hash: "a".repeat(64),
    baseSetRevision: 0,
    content: {
      kind: "card",
      slotId: artifactId.slice(5),
      side: printed.side,
      cardType: printed.cardType,
      characteristics: printed.characteristics,
      texts: printed.texts,
      designNotes: "Explizite Zustandsfixture",
    },
  } as CardProduction["artifact"];
  const next = structuredClone(previous);
  next.hash = "b".repeat(64);
  if (next.content.kind !== "card") throw Error("fixture");
  next.content.texts.de.rulesText = "Kurzer Drucktext.";
  next.content.texts.en.rulesText = "Short printed text.";
  write(
    specPath,
    raw.replace(
      new RegExp(`studio:${artifactId}:[a-f0-9]{64}`, "g"),
      `studio:${artifactId}:${previous.hash}`,
    ),
  );
  write(
    "packages/cards/src/generated/card-spec-import-index.ts",
    `export const GENERATED_CARD_SPEC_SOURCE_REFS=[{cardDefinitionId:${printed.cardDefinitionId},sourcePath:${JSON.stringify(specPath)}}] as const;`,
  );
  const artPath =
    "docs/ui-designsets/maintenance-window-studio/art/manifest.json";
  write(
    artPath,
    JSON.stringify({
      assets: [
        {
          id: "existing-art",
          cardId: artifactId,
          artifactHash: previous.hash,
          file: "original.png",
        },
      ],
    }),
  );
  const catalog: AuthoringCatalog = JSON.parse(
    readFileSync(
      new URL("../../../" + authoringCatalogPath, import.meta.url),
      "utf8",
    ),
  );
  write(authoringCatalogPath, JSON.stringify(catalog));
  for (const file of [
    "studio/app/src/authoring-sources.ts",
    ...renderingSourcePaths(catalog),
    ...catalog.documents
      .filter((entry) => entry.group === "layout")
      .map((entry) => entry.path),
  ])
    write(file, "Vorhandene Layoutquelle\n");
  write(".gitignore", "node_modules/\ndata/local/\n");
  git(source, "init", "--quiet");
  git(source, "config", "user.name", "NETGRID fixture");
  git(source, "config", "user.email", "fixture@netgrid.invalid");
  git(source, "config", "core.autocrlf", "false");
  git(source, "add", ".");
  git(source, "commit", "--quiet", "-m", "Fixture");
  const base = git(source, "rev-parse", "HEAD");
  git(source, "worktree", "add", "--quiet", "--detach", workspace);
  write(
    "scripts/lib/node-card-frame.mjs",
    "AKTUELLER PLATINENRAHMEN AUS DEM QUELLCHECKOUT.",
  );
  mkdirSync(path.join(source, "node_modules"));
  mkdirSync(path.join(source, "studio/app/node_modules"), {
    recursive: true,
  });
  const production = {
    artifact: next,
    sourceRepository: source,
    runtimeRepository: source,
    jobDirectory: path.resolve(path.dirname(workspace)),
    dataDirectory: path.join(source, "data/local/set-design-studio"),
    workspace,
    stage: "layout",
    results: [
      {
        stage: "illustration",
        taskId: "fixture-image",
        summary:
          "Explizite Zustandsfixture einer bereits angenommenen Illustration.",
        files: [],
        checks: [],
      },
    ],
    editorialRevisions: [
      {
        previous,
        currentHash: next.hash,
        reason: "Fixture",
        reviewTaskId: "review-fixture",
      },
    ],
  } as CardProduction & { stage: "layout" };
  writeFileSync(
    path.join(root, "job.json"),
    JSON.stringify({
      base,
      workspace,
      approvalHash: "c".repeat(64),
      artifactHash: previous.hash,
      artInitialized: true,
      layoutInitialized: true,
    }),
  );
  const input = {
    basicDesign: { approval: { decisionHash: "c".repeat(64) }, production },
  } as unknown as AgentInput;
  mkdirSync(path.join(workspace, "studio/app"), {
    recursive: true,
  });
  await prepareProduction(input);
  assert.equal(
    readFileSync(
      path.join(workspace, "scripts/lib/node-card-frame.mjs"),
      "utf8",
    ),
    "AKTUELLER PLATINENRAHMEN AUS DEM QUELLCHECKOUT.",
  );
  for (const relative of renderingSourcePaths(catalog))
    assert.equal(
      readFileSync(path.join(workspace, relative), "utf8"),
      readFileSync(path.join(source, relative), "utf8"),
    );
  assert.equal(
    layoutCommand(production)[1],
    path.join(workspace, catalog.rendering.renderer),
  );
  assert.equal(
    readFileSync(path.join(source, specPath), "utf8"),
    readFileSync(path.join(workspace, specPath), "utf8"),
  );
  assert.match(
    readFileSync(path.join(workspace, specPath), "utf8"),
    /Kurzer Drucktext/,
  );
  assert.equal(
    JSON.parse(readFileSync(path.join(root, "job.json"), "utf8")).artifactHash,
    next.hash,
  );
  assert.equal(
    JSON.parse(readFileSync(path.join(root, "card.snapshot.json"), "utf8"))
      .setProject.artifacts[0].hash,
    next.hash,
  );
  assert.equal(
    JSON.parse(readFileSync(path.join(source, artPath), "utf8")).assets.at(-1)
      .artifactHash,
    next.hash,
  );
  await prepareProduction(input);
  assert.equal(
    JSON.parse(readFileSync(path.join(source, artPath), "utf8")).assets.length,
    2,
  );
});

test("Redaktionelle Quellenkorrektur ersetzt nur beide Textliterale und ihre Herkunft, keine Mechanik", () => {
  const previous = {
    artifactId: "card:mw-r33",
    hash: "a".repeat(64),
    content: {
      kind: "card",
      texts: {
        de: { rulesText: "Langer deutscher Text" },
        en: { rulesText: "Long English text" },
      },
    },
  } as CardProduction["artifact"];
  const next = structuredClone(previous);
  next.hash = "b".repeat(64);
  assert.equal(next.content.kind, "card");
  if (next.content.kind !== "card") throw Error("fixture");
  next.content.texts.de.rulesText = "Kurzer Text";
  next.content.texts.en.rulesText = "Short text";
  const source = `const cost = 2; const de = "Langer deutscher Text"; const en = "Long English text"; const reference = "studio:card:mw-r33:${previous.hash}";`;
  const updated = rewordPrintedSource(source, previous, next);
  assert.equal(
    updated,
    source
      .replace("Langer deutscher Text", "Kurzer Text")
      .replace("Long English text", "Short text")
      .replace(previous.hash, next.hash),
  );
  assert.throws(() => rewordPrintedSource(updated, previous, next), {
    code: "PRODUCTION_EDITORIAL_SOURCE_CHANGED",
  });
});

for (const conflict of [false, true])
  test(`Layoutänderungen bleiben erhalten und respektieren fremde Vorlagenarbeit; Konflikt=${conflict}`, async (t) => {
    const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-layout-"));
    t.after(() => rmSync(root, { recursive: true }));
    const source = path.join(root, "source"),
      workspace = path.join(root, "checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    const relative = "docs/ui-designsets/maintenance-window/frames.mjs";
    const base = "Upgrade: alt\n" + "Abstand\n".repeat(15) + "Programm: alt\n";
    mkdirSync(path.dirname(path.join(source, relative)), { recursive: true });
    writeFileSync(path.join(source, relative), base);
    mkdirSync(path.dirname(path.join(source, authoringCatalogPath)), {
      recursive: true,
    });
    writeFileSync(
      path.join(source, authoringCatalogPath),
      readFileSync(
        new URL("../../../" + authoringCatalogPath, import.meta.url),
      ),
    );
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Fixture base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    const copied = base.replace("Upgrade: alt", "Upgrade: fremder Stand");
    writeFileSync(path.join(workspace, relative), copied);
    writeFileSync(path.join(source, relative), copied);
    const production = {
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(workspace, "data/local/set-design-studio"),
      workspace,
      sourceRepository: source,
    } as CardProduction;
    let heartbeats = 0;
    const heartbeat = setInterval(() => heartbeats++, 1);
    t.after(() => clearInterval(heartbeat));
    const layoutBaseTree = await captureProductionLayout(production);
    assert.ok(
      heartbeats > 0,
      "Layout snapshots must keep heartbeat timers running",
    );
    writeFileSync(
      path.join(root, "job.json"),
      JSON.stringify({ layoutBaseTree }),
    );
    writeFileSync(
      path.join(workspace, relative),
      copied.replace("Programm: alt", "Programm: lesbar"),
    );
    const current = copied.replace(
      conflict ? "Programm: alt" : "Upgrade: fremder Stand",
      conflict ? "Programm: gleichzeitig geändert" : "Upgrade: noch neuer",
    );
    writeFileSync(path.join(source, relative), current);
    if (conflict) {
      await assert.rejects(() => publishProductionLayout(production, () => {}));
      assert.equal(readFileSync(path.join(source, relative), "utf8"), current);
    } else {
      await assert.rejects(
        () =>
          publishProductionLayout(production, () => {
            throw new Error("Approval revoked");
          }),
        /Approval revoked/,
      );
      assert.equal(readFileSync(path.join(source, relative), "utf8"), current);
      heartbeats = 0;
      assert.deepEqual(await publishProductionLayout(production, () => {}), [
        relative,
      ]);
      assert.ok(
        heartbeats > 0,
        "Layout publication must keep heartbeat timers running",
      );
      assert.equal(
        readFileSync(path.join(source, relative), "utf8"),
        current.replace("Programm: alt", "Programm: lesbar"),
      );
      assert.deepEqual(await publishProductionLayout(production, () => {}), [
        relative,
      ]);
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(git(source, "show", "HEAD:" + relative), base.trim());
    }
    writeFileSync(
      path.join(workspace, "unrelated.ts"),
      "Nicht zum Layoutauftrag gehörend",
    );
    await assert.rejects(() => publishProductionLayout(production, () => {}), {
      code: "PRODUCTION_LAYOUT_SCOPE",
    });
  });

test("Layout übernimmt den gebundenen Renderer und seine gemeinsamen Satzquellen aus dem Quellenkatalog", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-renderer-"));
  t.after(() => rmSync(root, { recursive: true }));
  const source = path.join(root, "source"),
    workspace = path.join(root, "checkout");
  mkdirSync(source);
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: source,
      encoding: "utf8",
      windowsHide: true,
    }).trim();
  const catalog: AuthoringCatalog = JSON.parse(
    readFileSync(
      new URL("../../../" + authoringCatalogPath, import.meta.url),
      "utf8",
    ),
  );
  const paths = [
    catalog.rendering.renderer,
    "scripts/lib/card-face-layout.mjs",
    "scripts/lib/card-face-layout.test.mjs",
    ...catalog.documents
      .filter((entry) => entry.group === "layout")
      .map((entry) => entry.path),
  ];
  for (const relative of [authoringCatalogPath, ...paths]) {
    mkdirSync(path.dirname(path.join(source, relative)), { recursive: true });
    writeFileSync(
      path.join(source, relative),
      relative === authoringCatalogPath
        ? JSON.stringify(catalog)
        : "Gebundene Quelle\n",
    );
  }
  git("init", "--quiet");
  git("config", "user.name", "NETGRID fixture");
  git("config", "user.email", "fixture@netgrid.invalid");
  git("config", "core.autocrlf", "false");
  git("add", ".");
  git("commit", "--quiet", "-m", "Layout fixture");
  git("worktree", "add", "--quiet", "--detach", workspace);
  const production = {
    jobDirectory: path.resolve(path.dirname(workspace)),
    dataDirectory: path.join(workspace, "data/local/set-design-studio"),
    workspace,
    sourceRepository: source,
  } as CardProduction;
  writeFileSync(
    path.join(root, "job.json"),
    JSON.stringify({
      layoutBaseTree: await captureProductionLayout(production),
    }),
  );
  for (const relative of paths)
    writeFileSync(path.join(workspace, relative), "Geprüfte Satzkorrektur\n");
  const foreignTest = "scripts/lib/foreign-rule.test.mjs";
  writeFileSync(path.join(workspace, foreignTest), "Keine Layoutquelle");
  const sourceBefore = git("rev-parse", "HEAD");
  await assert.rejects(() => publishProductionLayout(production, () => {
    assert.fail("Keine Freigabe mit zusätzlicher Datei");
  }), {
    code: "PRODUCTION_LAYOUT_SCOPE",
  });
  assert.equal(git("rev-parse", "HEAD"), sourceBefore);
  assert.equal(git("status", "--porcelain"), "");
  for (const relative of paths)
    assert.equal(
      readFileSync(path.join(source, relative), "utf8"),
      "Gebundene Quelle\n",
    );
  assert.equal(existsSync(path.join(source, foreignTest)), false);

  unlinkSync(path.join(workspace, foreignTest));
  assert.deepEqual(
    (await publishProductionLayout(production, () => {})).sort(),
    paths.sort(),
  );
  for (const relative of paths)
    assert.equal(
      readFileSync(path.join(source, relative), "utf8"),
      "Geprüfte Satzkorrektur\n",
    );
  writeFileSync(path.join(workspace, foreignTest), "Keine Layoutquelle");
  await assert.rejects(() => publishProductionLayout(production, () => {}), {
    code: "PRODUCTION_LAYOUT_SCOPE",
  });
  assert.equal(existsSync(path.join(source, foreignTest)), false);
});

for (const conflict of [false, true])
  test(`Codeübernahme erhält fremde uncommittete Abschnitte derselben Datei; Konflikt=${conflict}`, async (t) => {
    const root = mkdtempSync(
      path.join(tmpdir(), "netgrid-production-integration-"),
    );
    t.after(() => rmSync(root, { recursive: true }));
    const source = path.join(root, "source"),
      workspace = path.join(root, "checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    const base =
      "Karte A: alt\n" +
      "unveränderter Abstand\n".repeat(15) +
      "Karte B: alt\n";
    writeFileSync(path.join(source, "cards.md"), base);
    git(source, "add", "cards.md");
    git(source, "commit", "--quiet", "-m", "Fixture base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    writeFileSync(
      path.join(workspace, "cards.md"),
      base.replace("Karte A: alt", "Karte A: neu"),
    );
    writeFileSync(
      path.join(source, "cards.md"),
      base.replace(
        conflict ? "Karte A: alt" : "Karte B: alt",
        "Fremde Arbeit bleibt erhalten",
      ),
    );
    const production = {
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(workspace, "data/local/set-design-studio"),
      workspace,
      sourceRepository: source,
    } as CardProduction;
    const before = git(source, "rev-parse", "HEAD");
    if (conflict) {
      await assert.rejects(() =>
        integrateProductionCode(production, "fixture", () => {}),
      );
      assert.equal(git(source, "rev-parse", "HEAD"), before);
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(
        readFileSync(path.join(source, "cards.md"), "utf8"),
        base.replace("Karte A: alt", "Fremde Arbeit bleibt erhalten"),
      );
    } else {
      assert.deepEqual(
        await integrateProductionCode(production, "fixture", () => {}),
        ["cards.md"],
      );
      assert.notEqual(git(source, "rev-parse", "HEAD"), before);
      assert.equal(
        git(source, "show", "HEAD:cards.md"),
        base.replace("Karte A: alt", "Karte A: neu").trim(),
      );
      assert.equal(
        readFileSync(path.join(source, "cards.md"), "utf8"),
        base
          .replace("Karte A: alt", "Karte A: neu")
          .replace("Karte B: alt", "Fremde Arbeit bleibt erhalten"),
      );
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(git(source, "diff", "--name-only"), "cards.md");
    }
  });

for (const staged of ["unrelated", "same_file", "conflict"] as const)
  test(`Codeübernahme erhält fremde vorgemerkte Änderungen und committet nur das Kartendelta: ${staged}`, async (t) => {
    const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-staged-"));
    t.after(() => {
      assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
      rmSync(root, { recursive: true });
    });
    const source = path.join(root, "source"),
      workspace = path.join(root, "checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    const base = [
      "Karte A: alt",
      ...Array.from({ length: 10 }, (_, n) => `Trenner A ${n}`),
      "Karte B: alt",
      ...Array.from({ length: 10 }, (_, n) => `Trenner B ${n}`),
      "Karte C: alt",
      "",
    ].join("\n");
    writeFileSync(path.join(source, "cards.md"), base);
    writeFileSync(path.join(source, "remove.txt"), "Fremde Datei\n");
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    const authored = base.replace("Karte A: alt", "Karte A: implementiert");
    writeFileSync(path.join(workspace, "cards.md"), authored);
    if (staged === "unrelated") {
      writeFileSync(
        path.join(source, "added.txt"),
        "Fremde vorgemerkte Arbeit\n",
      );
      unlinkSync(path.join(source, "remove.txt"));
    } else {
      writeFileSync(
        path.join(source, "cards.md"),
        base.replace(
          staged === "conflict" ? "Karte A: alt" : "Karte B: alt",
          staged === "conflict" ? "Karte A: fremd" : "Karte B: vorgemerkt",
        ),
      );
    }
    git(source, "add", "-A");
    const stagedBefore = git(source, "diff", "--cached", "--binary");
    const working = readFileSync(path.join(source, "cards.md"), "utf8").replace(
      "Karte C: alt",
      "Karte C: uncommittet",
    );
    writeFileSync(path.join(source, "cards.md"), working);
    const head = git(source, "rev-parse", "HEAD");
    const production = {
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(workspace, "data/local/set-design-studio"),
      workspace,
      sourceRepository: source,
    } as CardProduction;
    if (staged === "conflict") {
      await assert.rejects(() =>
        integrateProductionCode(production, "staged-fixture", () => {}),
      );
      assert.equal(git(source, "rev-parse", "HEAD"), head);
      assert.equal(
        readFileSync(path.join(source, "cards.md"), "utf8"),
        working,
      );
    } else {
      await integrateProductionCode(production, "staged-fixture", () => {});
      assert.equal(git(source, "show", "HEAD:cards.md"), authored.trim());
      assert.equal(
        git(source, "diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"),
        "cards.md",
      );
      assert.equal(
        readFileSync(path.join(source, "cards.md"), "utf8"),
        working.replace("Karte A: alt", "Karte A: implementiert"),
      );
      const integrated = git(source, "rev-parse", "HEAD");
      await integrateProductionCode(production, "staged-fixture", () => {});
      assert.equal(git(source, "rev-parse", "HEAD"), integrated);
    }
    const stagedAfter = git(source, "diff", "--cached", "--binary");
    if (staged === "same_file") {
      assert.equal(
        git(source, "show", ":cards.md"),
        authored.replace("Karte B: alt", "Karte B: vorgemerkt").trim(),
      );
      // The committed card hunk necessarily changes both blob IDs; the
      // foreign staged diff itself must retain every original hunk.
      const hunks = (patch: string) => patch.replace(/^index .*\n/gm, "");
      assert.equal(hunks(stagedAfter), hunks(stagedBefore));
    } else assert.equal(stagedAfter, stagedBefore);
    assert.equal(existsSync(path.join(source, ".git/index.lock")), false);
  });

for (const concurrent of ["index_changed", "index_locked"] as const)
  test(`Codeübernahme veröffentlicht bei gleichzeitiger Indexänderung nichts und erhält fremde Locks: ${concurrent}`, async (t) => {
    const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-index-"));
    t.after(() => {
      assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
      rmSync(root, { recursive: true });
    });
    const source = path.join(root, "source"),
      workspace = path.join(root, "checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    writeFileSync(path.join(source, "card.ts"), "export const value = 1;\n");
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    writeFileSync(path.join(workspace, "card.ts"), "export const value = 2;\n");
    const head = git(source, "rev-parse", "HEAD");
    const lock = path.join(source, ".git/index.lock");
    await assert.rejects(
      () =>
        integrateProductionCode(
          {
            jobDirectory: path.resolve(path.dirname(workspace)),
            dataDirectory: path.join(workspace, "data/local/set-design-studio"),
            workspace,
            sourceRepository: source,
          } as CardProduction,
          "concurrent-fixture",
          () => {
            if (concurrent === "index_locked")
              writeFileSync(lock, "foreign lock");
            else {
              writeFileSync(
                path.join(source, "foreign.ts"),
                "export const foreign = true;\n",
              );
              git(source, "add", "foreign.ts");
            }
          },
        ),
      { code: "PRODUCTION_INTEGRATION_BUSY" },
    );
    assert.equal(git(source, "rev-parse", "HEAD"), head);
    assert.equal(
      readFileSync(path.join(source, "card.ts"), "utf8"),
      "export const value = 1;\n",
    );
    if (concurrent === "index_locked")
      assert.equal(readFileSync(lock, "utf8"), "foreign lock");
    else {
      assert.equal(
        git(source, "diff", "--cached", "--name-only"),
        "foreign.ts",
      );
      assert.equal(existsSync(lock), false);
    }
  });

test("Codeübernahme verbindet geänderten Patchkontext mit eigener Änderung und erhält fremde Arbeitskopie auch bei Wiederholung", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-context-"));
  t.after(() => rmSync(root, { recursive: true }));
  const source = path.join(root, "source"),
    workspace = path.join(root, "checkout");
  mkdirSync(source);
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
    }).trim();
  git(source, "init", "--quiet");
  git(source, "config", "user.name", "NETGRID fixture");
  git(source, "config", "user.email", "fixture@netgrid.invalid");
  git(source, "config", "core.autocrlf", "false");
  const base = "Karte A: alt\nTrennzeile\nKontext: alt\nKarte B: alt\n";
  writeFileSync(path.join(source, "cards.md"), base);
  git(source, "add", "cards.md");
  git(source, "commit", "--quiet", "-m", "Base");
  git(source, "worktree", "add", "--quiet", "--detach", workspace);
  writeFileSync(
    path.join(workspace, "cards.md"),
    base
      .replace("Karte A: alt", "Karte A: neu")
      .replace("Kontext: alt", "Kontext: aktuell"),
  );
  const current = base.replace("Kontext: alt", "Kontext: aktuell");
  writeFileSync(path.join(source, "cards.md"), current);
  git(source, "add", "cards.md");
  git(source, "commit", "--quiet", "-m", "Current context");
  const working = current.replace("Karte B: alt", "Karte B: fremde Arbeit");
  writeFileSync(path.join(source, "cards.md"), working);
  writeFileSync(path.join(workspace, "added.ts"), "export const value = 1;\n");
  const production = {
    jobDirectory: path.resolve(path.dirname(workspace)),
    dataDirectory: path.join(workspace, "data/local/set-design-studio"),
    workspace,
    sourceRepository: source,
  } as CardProduction;
  assert.deepEqual(
    (await integrateProductionCode(production, "fixture", () => {})).sort(),
    ["added.ts", "cards.md"],
  );
  const integrated = git(source, "rev-parse", "HEAD");
  assert.equal(
    git(source, "show", "HEAD:cards.md"),
    current.replace("Karte A: alt", "Karte A: neu").trim(),
  );
  assert.equal(
    readFileSync(path.join(source, "cards.md"), "utf8"),
    working.replace("Karte A: alt", "Karte A: neu"),
  );
  assert.deepEqual(
    (await integrateProductionCode(production, "fixture", () => {})).sort(),
    ["added.ts", "cards.md"],
  );
  assert.equal(git(source, "rev-parse", "HEAD"), integrated);
  assert.equal(git(source, "diff", "--cached", "--name-only"), "");
});

for (const revoke of [false, true])
  test(`Codezusammenführung lässt den Heartbeat laufen und revalidiert vor der Veröffentlichung; Widerruf=${revoke}`, async (t) => {
    const root = mkdtempSync(path.join(tmpdir(), "netgrid-code-heartbeat-"));
    t.after(() => {
      assert.equal(path.dirname(path.resolve(root)), path.resolve(tmpdir()));
      rmSync(root, { recursive: true });
    });
    const source = path.join(root, "source"),
      workspace = path.join(root, "checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    writeFileSync(path.join(source, "card.ts"), "export const value = 1;\n");
    git(source, "add", "card.ts");
    git(source, "commit", "--quiet", "-m", "Base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    writeFileSync(path.join(workspace, "card.ts"), "export const value = 2;\n");
    const before = git(source, "rev-parse", "HEAD");
    const production = {
      jobDirectory: path.resolve(path.dirname(workspace)),
      dataDirectory: path.join(workspace, "data/local/set-design-studio"),
      workspace,
      sourceRepository: source,
    } as CardProduction;
    let heartbeats = 0;
    let revoked = false;
    let validations = 0;
    const timer = setInterval(() => {
      heartbeats++;
      if (revoke) revoked = true;
    }, 1);
    const integrate = () =>
      integrateProductionCode(production, "heartbeat-fixture", () => {
        validations++;
        assert.ok(
          heartbeats > 0,
          "Git preparation blocked the controller heartbeat",
        );
        if (revoked) throw new Error("approval_revoked_during_code_merge");
      });
    try {
      if (revoke) {
        await assert.rejects(integrate, /approval_revoked_during_code_merge/);
        assert.equal(git(source, "rev-parse", "HEAD"), before);
        assert.equal(git(source, "status", "--porcelain"), "");
      } else {
        assert.deepEqual(await integrate(), ["card.ts"]);
        assert.equal(
          git(source, "show", "HEAD:card.ts"),
          "export const value = 2;",
        );
      }
      assert.equal(validations, 1);
    } finally {
      clearInterval(timer);
    }
  });

test("Produktionswerkzeuge lesen paginiert, bearbeiten eindeutige Dateien und führen Node mit wörtlichen Argumenten im eigenen Checkout aus", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-tools-"));
  t.after(() => rmSync(root, { recursive: true }));
  const tools = new ProductionTools(root);
  await tools.call("write_file", {
    path: "card.txt",
    text: "erste\nzweite\ndritte",
  });
  assert.deepEqual(
    await tools.call("read_file", {
      path: "card.txt",
      startLine: 2,
      lineCount: 1,
    }),
    { text: "zweite", startLine: 2, totalLines: 3, nextLine: 3 },
  );
  await tools.call("edit_file", {
    path: "card.txt",
    oldText: "zweite",
    text: "neu",
  });
  assert.equal(
    readFileSync(path.join(root, "card.txt"), "utf8"),
    "erste\nneu\ndritte",
  );
  await assert.rejects(
    tools.call("edit_file", {
      path: "card.txt",
      oldText: "fehlt",
      text: "neu",
    }),
    { code: "PRODUCTION_EDIT_AMBIGUOUS" },
  );
  const literal = "Text mit '$ und Leerzeichen";
  const result = (await tools.call("run_command", {
    program: "node",
    args: [
      "-e",
      "console.log(process.cwd());console.log(process.argv[1])",
      literal,
    ],
  })) as { exitCode: number; output: string };
  assert.equal(result.exitCode, 0);
  assert.ok(result.output.includes(root));
  assert.ok(result.output.includes(literal));
});
test("Produktionsdateien können weder durch relative Pfade noch über eine Dateiverknüpfung außerhalb des Checkouts überschrieben werden", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-bounds-"));
  t.after(() => rmSync(root, { recursive: true }));
  const checkout = path.join(root, "checkout");
  mkdirSync(checkout);
  writeFileSync(path.join(root, "outside.txt"), "bewahren");
  const tools = new ProductionTools(checkout);
  await assert.rejects(
    tools.call("write_file", { path: "../outside.txt", text: "falsch" }),
    { code: "PRODUCTION_PATH_INVALID" },
  );
  symlinkSync(
    root,
    path.join(checkout, "linked"),
    process.platform === "win32" ? "junction" : "dir",
  );
  await assert.rejects(
    tools.call("write_file", { path: "linked/outside.txt", text: "falsch" }),
    { code: "PRODUCTION_PATH_INVALID" },
  );
  assert.equal(
    readFileSync(path.join(root, "outside.txt"), "utf8"),
    "bewahren",
  );
});
test("Gebundene Fehlerprüfung läuft auch bei verkürzter Prüfliste genau einmal", () => {
  const tests = { args: ["exec", "vitest", "run", "src/card.test.ts"] };
  const required = ["--filter", "@netgrid/cards", "typecheck"];
  const submitted = [tests];
  const checked = implementationChecks(submitted, required);
  assert.deepEqual(checked, [tests, { args: required }]);
  assert.deepEqual(implementationChecks(checked, required), checked);
  assert.deepEqual(submitted, [tests]);
  assert.throws(() => implementationChecks(submitted, ["dev"]), {
    code: "PRODUCTION_CHECKS_INVALID",
  });
  assert.throws(() => implementationChecks([], required), {
    code: "PRODUCTION_CHECKS_MISSING",
  });
});

test("Ausführungsprüfung akzeptiert pnpm Testscripte sowie Vitest und den Node-Testläufer, lehnt leere oder ungeeignete Angaben ab", () => {
  for (const args of [
    ["--filter", "@netgrid/engine", "test", "src/card.test.ts"],
    [
      "exec",
      "vitest",
      "run",
      "packages/engine/src/card.test.ts",
      "--maxWorkers=1",
    ],
    ["test:cards"],
    [
      "exec",
      "node",
      "--test",
      "--test-name-pattern=card",
      "scripts/card.test.mjs",
    ],
  ])
    assert.equal(validProductionTestArguments(args), true);
  for (const args of [
    [],
    ["dev"],
    ["exec", "vitest"],
    ["exec", "vitest", "watch"],
    ["exec", "node", "scripts/card.test.mjs"],
    ["exec", "node", "scripts/card.mjs", "--test"],
    [3],
    null,
  ])
    assert.equal(validProductionTestArguments(args), false);
  assert.equal(
    validProductionCheckArguments(["--filter", "@netgrid/engine", "typecheck"]),
    true,
  );
  assert.equal(validProductionCheckArguments(["check:cards:structure"]), true);
  assert.equal(
    validProductionCheckArguments(["exec", "tsc", "--noEmit"]),
    true,
  );
});
test("Ein Theoriebericht oder fehlende Prüfungen kann die tatsächliche Kartenproduktion nicht abschließen", async () => {
  const input = {
    basicDesign: {
      approvedDraft: { hash: "draft" },
      approval: { decisionHash: "decision" },
      production: {
        stage: "implementation",
        artifact: { hash: "artifact" },
        workspace: "unused",
      },
    },
  } as unknown as AgentInput;
  const output = {
    result: {
      proposal: {
        body: JSON.stringify({
          kind: "basic_design_production",
          approvedDraftHash: "draft",
          approvalHash: "decision",
          stage: "implementation",
          outcome: "complete",
          reason: "Explizite negative Fixture.",
          checks: [],
        }),
      },
    },
  } as WorkerOutput;
  await assert.rejects(
    verifyProduction(input, output, new AbortController().signal, () =>
      assert.fail("Keine Übernahme ohne Test"),
    ),
    { code: "PRODUCTION_CHECKS_MISSING" },
  );
});
test("Ausführende Codearbeit erhält 90 Minuten, Bild und Layout 20 Minuten; die normalen Reviewfristen bleiben eigenständig", () => {
  assert.equal(
    workerTimeLimitMs({
      roleId: "implementation",
      basicDesign: { kind: "production", productionStage: "implementation" },
    }),
    90 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "art-director",
      basicDesign: { kind: "production", productionStage: "illustration" },
    }),
    20 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "art-director",
      basicDesign: { kind: "production", productionStage: "layout" },
    }),
    20 * 60000,
  );
});
