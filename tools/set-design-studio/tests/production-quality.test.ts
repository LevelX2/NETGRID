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
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ProductionTools } from "../src/production-tools.ts";
import {
  validProductionTestArguments,
  validProductionCheckArguments,
  integrateProductionCode,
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
  writeFileSync(path.join(source, "README.md"), "Bound fixture source.\n");
  git("add", "README.md");
  git("commit", "--quiet", "-m", "Production fixture");
  mkdirSync(path.join(source, "node_modules"));
  mkdirSync(path.join(source, "tools/set-design-studio/node_modules"), {
    recursive: true,
  });
  const production = {
    artifact: {
      projectId: "fixture-project",
      baseSetRevision: 0,
      hash: "a".repeat(64),
      content: { kind: "card" },
    },
    sourceRepository: source,
    runtimeRepository: source,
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
  assert.ok(
    heartbeats > 0,
    "Checkout preparation must not block heartbeat timers",
  );
  assert.equal(existsSync(path.join(workspace, "README.md")), true);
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
  for (const relative of [
    "node_modules",
    "tools/set-design-studio/node_modules",
  ])
    mkdirSync(path.join(source, relative), { recursive: true });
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
    "tools/set-design-studio/src/authoring-sources.ts",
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
  mkdirSync(path.join(source, "tools/set-design-studio/node_modules"), {
    recursive: true,
  });
  const production = {
    artifact: next,
    sourceRepository: source,
    runtimeRepository: source,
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
  mkdirSync(path.join(workspace, "tools/set-design-studio"), {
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
  test(`Layoutänderungen bleiben erhalten und respektieren fremde Vorlagenarbeit; Konflikt=${conflict}`, (t) => {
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
      workspace,
      sourceRepository: source,
    } as CardProduction;
    const layoutBaseTree = captureProductionLayout(production);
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
      assert.throws(() => publishProductionLayout(production));
      assert.equal(readFileSync(path.join(source, relative), "utf8"), current);
    } else {
      assert.deepEqual(publishProductionLayout(production), [relative]);
      assert.equal(
        readFileSync(path.join(source, relative), "utf8"),
        current.replace("Programm: alt", "Programm: lesbar"),
      );
      assert.deepEqual(publishProductionLayout(production), [relative]);
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(git(source, "show", "HEAD:" + relative), base.trim());
    }
    writeFileSync(
      path.join(workspace, "unrelated.ts"),
      "Nicht zum Layoutauftrag gehörend",
    );
    assert.throws(() => publishProductionLayout(production), {
      code: "PRODUCTION_LAYOUT_SCOPE",
    });
  });

test("Layout übernimmt den gebundenen Renderer und seine gemeinsamen Satzquellen aus dem Quellenkatalog", (t) => {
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
  const production = { workspace, sourceRepository: source } as CardProduction;
  writeFileSync(
    path.join(root, "job.json"),
    JSON.stringify({ layoutBaseTree: captureProductionLayout(production) }),
  );
  for (const relative of paths)
    writeFileSync(path.join(workspace, relative), "Geprüfte Satzkorrektur\n");
  assert.deepEqual(publishProductionLayout(production).sort(), paths.sort());
  for (const relative of paths)
    assert.equal(
      readFileSync(path.join(source, relative), "utf8"),
      "Geprüfte Satzkorrektur\n",
    );
  writeFileSync(path.join(workspace, "foreign-rule.ts"), "Keine Layoutquelle");
  assert.throws(() => publishProductionLayout(production), {
    code: "PRODUCTION_LAYOUT_SCOPE",
  });
  assert.equal(existsSync(path.join(source, "foreign-rule.ts")), false);
});

for (const conflict of [false, true])
  test(`Codeübernahme erhält fremde uncommittete Abschnitte derselben Datei; Konflikt=${conflict}`, (t) => {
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
      workspace,
      sourceRepository: source,
    } as CardProduction;
    const before = git(source, "rev-parse", "HEAD");
    if (conflict) {
      assert.throws(() => integrateProductionCode(production, "fixture"));
      assert.equal(git(source, "rev-parse", "HEAD"), before);
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(
        readFileSync(path.join(source, "cards.md"), "utf8"),
        base.replace("Karte A: alt", "Fremde Arbeit bleibt erhalten"),
      );
    } else {
      assert.deepEqual(integrateProductionCode(production, "fixture"), [
        "cards.md",
      ]);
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

test("Codeübernahme verbindet geänderten Patchkontext mit eigener Änderung und erhält fremde Arbeitskopie auch bei Wiederholung", (t) => {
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
  const production = { workspace, sourceRepository: source } as CardProduction;
  assert.deepEqual(integrateProductionCode(production, "fixture").sort(), [
    "added.ts",
    "cards.md",
  ]);
  const integrated = git(source, "rev-parse", "HEAD");
  assert.equal(
    git(source, "show", "HEAD:cards.md"),
    current.replace("Karte A: alt", "Karte A: neu").trim(),
  );
  assert.equal(
    readFileSync(path.join(source, "cards.md"), "utf8"),
    working.replace("Karte A: alt", "Karte A: neu"),
  );
  assert.deepEqual(integrateProductionCode(production, "fixture").sort(), [
    "added.ts",
    "cards.md",
  ]);
  assert.equal(git(source, "rev-parse", "HEAD"), integrated);
  assert.equal(git(source, "diff", "--cached", "--name-only"), "");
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
test("Ausführende Codearbeit erhält 45 Minuten, Bild und Layout 20 Minuten; die normalen Reviewfristen bleiben eigenständig", () => {
  assert.equal(
    workerTimeLimitMs({
      roleId: "implementation",
      basicDesign: { kind: "production", productionStage: "implementation" },
    }),
    45 * 60000,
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
