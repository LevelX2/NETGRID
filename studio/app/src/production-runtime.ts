import {
  checkWorker,
  provisionReserve,
  startWorker,
  prepareIllustration,
  publishWorker,
  recoverWorker,
  workerTree,
} from "./production-pool.ts";
import { execFile, execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  symlinkSync,
  copyFileSync,
  renameSync,
  lstatSync,
  unlinkSync,
  readdirSync,
  rmdirSync,
  realpathSync,
  constants,
} from "node:fs";
import { Worker } from "node:worker_threads";
import {
  studioCheckArguments,
  windowsProductionCheck,
} from "./production-tools.ts";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { publishDraftIllustration } from "./draft-illustration.ts";
import { artworkCatalog, validateArtworkPng } from "./art-assets.ts";
import { removeTemporaryProductionDependencies } from "./production-dependency-cleanup.ts";
import {
  productionJobDirectory,
  sourceStudioPackageDirectory,
  studioApplicationPath,
} from "./paths.ts";
import { cardPreviewBytes, cardPreviewCatalog } from "./card-preview-assets.ts";
import {
  studioAssetWorkspace,
  studioOutputDirectory,
  studioPreviewPath,
  studioDraftGameFace,
  studioLocalTextPath,
  studioGeneratedFile,
  studioSelectedCrop,
  studioPreservedUpper,
} from "./asset-workspace.ts";
import {
  normalCardImplementations,
  registeredMaintenanceWindowPrintings,
  registeredSetPrintings,
} from "./normal-card-implementations.ts";
import { validatePersonalSourceImage } from "./source-set-production.ts";
import { ensure, textValue, StudioError } from "./validation.ts";
import { ProductionCheckFailure } from "./production-checks.ts";
import {
  generators,
  rebaseProductionCode,
  withProductionSource,
  type ProductionSourceWait,
} from "./production-code-rebase.ts";
import {
  sourceIntegrationPath,
  sourceIntegrationContext,
  carryConcurrentTaskProgress,
  captureWorkingSource,
  prepareWorkingIntegration,
  cleanupWorkingIntegration,
  type SourceIntegrationProof,
} from "./production-source-integration.ts";
import type { AgentInput, WorkerOutput } from "./adapter.ts";
import type {
  CardProduction,
  ProductionEvidence,
} from "./production-contract.ts";
import {
  prepareSharedStage,
  commitSharedStage,
  sharedStageFiles,
  sharedStageHead,
} from "./shared-production.ts";
import {
  authoringCatalogPath,
  readAuthoringCatalog,
  renderingSourcePaths,
} from "./authoring-sources.ts";

const sha = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
const git = (cwd: string, args: string[], input?: string | Buffer) =>
  execFileSync("git", args, {
    cwd,
    input,
    encoding: "utf8",
    maxBuffer: 32_000_000,
    windowsHide: true,
  });
async function gitAsync(
  cwd: string,
  args: string[],
  index?: string,
  input?: string | Buffer,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "git",
      args,
      {
        cwd,
        env: { ...process.env, ...(index ? { GIT_INDEX_FILE: index } : {}) },
        encoding: "utf8",
        maxBuffer: 32_000_000,
        windowsHide: true,
      },
      (error, stdout) => {
        if (error) reject(error);
        else resolve(stdout);
      },
    );
    child.stdin!.on("error", reject);
    child.stdin!.end(input);
  });
}
function atomicJson(file: string, data: unknown) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  renameSync(tmp, file);
}
const rootOf = (production: CardProduction) =>
  productionJobDirectory(production);
const snapshotFile = (production: CardProduction) =>
  path.join(rootOf(production), "card.snapshot.json");
const artDirectory = (production: CardProduction) => {
  const relative = "docs/ui-designsets/maintenance-window-studio/art";
  const assets = studioAssetWorkspace(production.sourceRepository);
  if (
    assets.mode === "draft" &&
    path.resolve(production.workspace) !==
      path.resolve(production.jobDirectory, "illustration")
  ) {
    const draft = assets.draftOutputPath(relative);
    return existsSync(path.join(draft, "manifest.json"))
      ? draft
      : path.join(production.sourceRepository, relative);
  }
  return path.join(production.workspace, relative);
};

function productionDependencyLinks(
  production: CardProduction,
): [string, string][] {
  const links: [string, string][] = [
    ["node_modules", path.join(production.sourceRepository, "node_modules")],
    [
      `${sourceStudioPackageDirectory(production.sourceRepository)}/node_modules`,
      path.join(
        production.runtimeRepository,
        studioApplicationPath,
        "node_modules",
      ),
    ],
  ];
  const packages = ["apps", "packages"].flatMap((area) => {
    const directory = path.join(production.workspace, area);
    if (!existsSync(directory)) return [];
    return readdirSync(directory, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => {
        const relative = `${area}/${entry.name}`;
        const manifest = path.join(
          production.workspace,
          relative,
          "package.json",
        );
        return existsSync(manifest)
          ? [{ relative, manifest: JSON.parse(readFileSync(manifest, "utf8")) }]
          : [];
      });
  });
  const localPackages = new Map(
    packages.map((entry) => [entry.manifest.name, entry.relative]),
  );
  for (const entry of packages) {
    const dependencies = {
      ...entry.manifest.dependencies,
      ...entry.manifest.devDependencies,
    };
    for (const [name, version] of Object.entries(dependencies)) {
      const workspaceDependency =
        typeof version === "string" && version.startsWith("workspace:");
      const local = workspaceDependency ? localPackages.get(name) : undefined;
      ensure(
        !workspaceDependency || local,
        "PRODUCTION_DEPENDENCIES_MISSING",
        `${entry.relative}: lokales Workspace-Paket ${name} fehlt.`,
        503,
      );
      const source = local
        ? path.join(production.workspace, local)
        : path.join(
            production.sourceRepository,
            entry.relative,
            "node_modules",
            name,
          );
      ensure(
        existsSync(source),
        "PRODUCTION_DEPENDENCIES_MISSING",
        `${entry.relative}: installierte Abhängigkeit ${name} fehlt (${source}).`,
        503,
      );
      links.push([
        `${entry.relative}/node_modules/${name}`,
        realpathSync(source),
      ]);
    }
    const binaries = path.join(
      production.sourceRepository,
      entry.relative,
      "node_modules/.bin",
    );
    if (existsSync(binaries))
      links.push([
        `${entry.relative}/node_modules/.bin`,
        realpathSync(binaries),
      ]);
  }
  return links;
}

export function prepareProductionDependencies(
  production: CardProduction,
): void {
  for (const [relative, source] of productionDependencyLinks(production)) {
    const target = path.join(production.workspace, relative);
    if (existsSync(target)) continue;
    ensure(
      existsSync(source),
      "PRODUCTION_DEPENDENCIES_MISSING",
      `Installierte Projektabhängigkeiten fehlen: ${source}.`,
      503,
    );
    mkdirSync(path.dirname(target), { recursive: true });
    symlinkSync(
      source,
      target,
      process.platform === "win32" ? "junction" : "dir",
    );
  }
}
function productionAssetWorkspace(production: CardProduction) {
  const source = studioAssetWorkspace(production.sourceRepository);
  if (source.mode !== "git") {
    ensure(
      source.mode === "draft" &&
        path.resolve(production.workspace) ===
          path.resolve(production.sourceRepository),
      "PRODUCTION_ASSET_WORKSPACE_UNBOUND",
      "Kartenbildproduktion benötigt den ausdrücklich ausgewählten eigenen Entwurfs-Worktree.",
      409,
    );
  }
  return source;
}
export const facesDirectory = (production: CardProduction) =>
  studioOutputDirectory(
    productionAssetWorkspace(production),
    `studio/app/produced-faces/${path.basename(production.jobDirectory)}`,
    path.join(
      production.workspace,
      "data/local/set-design-studio/produced-faces",
      ...(production.sharedWorkspace
        ? [path.basename(production.jobDirectory)]
        : []),
    ),
  );
export function layoutCommand(production: CardProduction): string[] {
  return [
    process.execPath,
    path.join(
      production.workspace,
      readAuthoringCatalog(production.sourceRepository).rendering.renderer,
    ),
    "--snapshot",
    snapshotFile(production),
    "--art-directory",
    artDirectory(production),
    "--output",
    facesDirectory(production),
    "--normal-card-images",
    "--frames-source",
    path.join(
      production.workspace,
      "docs/ui-designsets/maintenance-window/frames.mjs",
    ),
  ];
}

export function rewordPrintedSource(
  source: string,
  previous: CardProduction["artifact"],
  next: CardProduction["artifact"],
): string {
  ensure(
    previous.content.kind === "card" && next.content.kind === "card",
    "PRODUCTION_EDITORIAL_SCOPE",
    "Textkorrektur benötigt zwei Kartenfassungen.",
    422,
  );
  const previousContent = previous.content;
  const nextContent = next.content;
  const changes = (["de", "en"] as const).map(
    (locale) =>
      [
        JSON.stringify(previousContent.texts[locale].rulesText),
        JSON.stringify(nextContent.texts[locale].rulesText),
      ] as const,
  );
  changes.push([
    `studio:${previous.artifactId}:${previous.hash}`,
    `studio:${next.artifactId}:${next.hash}`,
  ]);
  for (const [from, to] of changes) {
    if (from === to) continue;
    ensure(
      source.split(from).length === 2,
      "PRODUCTION_EDITORIAL_SOURCE_CHANGED",
      "Der ursprüngliche Regeltext oder seine Quellenbindung ist nicht mehr eindeutig vorhanden.",
      409,
    );
    source = source.replace(from, () => to);
  }
  return source;
}

function rebindProductionEditorial(
  production: CardProduction,
  job: Record<string, unknown>,
) {
  const editorial = production.editorialRevisions?.find(
    (entry) =>
      entry.previous.hash === job.artifactHash &&
      entry.currentHash === production.artifact.hash,
  );
  ensure(
    editorial,
    "PRODUCTION_WORKSPACE_CHANGED",
    "Eine abweichende Textrevision benötigt ihre konkrete unabhängige Annahme.",
    409,
  );
  const previous = editorial.previous;
  const next = production.artifact;
  const normalized = (artifact: CardProduction["artifact"]) => {
    const content = structuredClone(artifact.content);
    ensure(
      content.kind === "card",
      "PRODUCTION_EDITORIAL_SCOPE",
      "Kartentext erforderlich.",
      422,
    );
    content.texts.de.rulesText = "";
    content.texts.en.rulesText = "";
    return content;
  };
  ensure(
    JSON.stringify(normalized(previous)) === JSON.stringify(normalized(next)),
    "PRODUCTION_EDITORIAL_SCOPE",
    "Redaktion darf ausschließlich die Regeltexte ändern.",
    422,
  );
  const registration = normalCardImplementations(production.sourceRepository, [
    previous,
  ]).records[0];
  ensure(
    registration?.matchesPrintedDraft && registration.matchesStudioReference,
    "PRODUCTION_EDITORIAL_SOURCE_CHANGED",
    "Ursprüngliche Kartenquelle wurde vor der Textkorrektur verändert.",
    409,
  );
  const updates = new Map<string, string>();
  for (const repo of new Set([
    production.sourceRepository,
    production.workspace,
  ])) {
    const file = path.join(repo, registration.specPath);
    updates.set(
      file,
      rewordPrintedSource(readFileSync(file, "utf8"), previous, next),
    );
  }
  if (production.results.some((result) => result.stage === "illustration"))
    for (const repo of new Set([
      production.sourceRepository,
      production.workspace,
    ])) {
      for (const suffix of ["", "type-variants"]) {
        const file = path.join(
          repo,
          "docs/ui-designsets/maintenance-window-studio/art",
          suffix,
          "manifest.json",
        );
        if (suffix && !existsSync(file)) continue;
        const manifest = JSON.parse(readFileSync(file, "utf8"));
        const entries = manifest.assets.filter(
          (asset: { cardId: string; artifactHash: string }) =>
            asset.cardId === previous.artifactId &&
            asset.artifactHash === previous.hash,
        );
        ensure(
          suffix || entries.length,
          "PRODUCTION_ART_MISSING",
          "Vorhandene Illustration der bisherigen Textfassung fehlt.",
          422,
        );
        manifest.assets.push(
          ...entries.map((asset: { id: string }) => ({
            ...asset,
            id: `${asset.id}-text-${next.hash.slice(0, 8)}`,
            artifactHash: next.hash,
          })),
        );
        updates.set(file, JSON.stringify(manifest, null, 2) + "\n");
      }
    }
  for (const [file, content] of updates) {
    const temporary = `${file}.${randomUUID()}.tmp`;
    writeFileSync(temporary, content);
    renameSync(temporary, file);
  }
  job.artifactHash = next.hash;
  job.layoutInitialized = false;
  delete job.layoutBaseTree;
  delete job.layoutPublishedTree;
  atomicJson(path.join(rootOf(production), "job.json"), job);
}

export async function captureProductionLayout(
  production: CardProduction,
): Promise<string> {
  const index = path.join(rootOf(production), "layout-snapshot.index");
  const run = (args: string[]) => gitAsync(production.workspace, args, index);
  try {
    await run(["read-tree", "HEAD"]);
    await run(["add", "--all"]);
    return (await run(["write-tree"])).trim();
  } finally {
    if (existsSync(index)) unlinkSync(index);
  }
}

export async function publishProductionLayout(
  production: CardProduction,
  assertCurrent: () => void,
): Promise<string[]> {
  if (productionAssetWorkspace(production).mode === "draft") {
    assertCurrent();
    return [];
  }
  const recordFile = path.join(rootOf(production), "job.json");
  const job = production.sharedWorkspace
    ? null
    : JSON.parse(readFileSync(recordFile, "utf8"));
  const layoutBaseTree = production.sharedWorkspace
    ? sharedStageHead({ ...production, stage: "layout" })
    : job.layoutBaseTree;
  ensure(
    typeof layoutBaseTree === "string" && /^[a-f0-9]{40}$/.test(layoutBaseTree),
    "PRODUCTION_LAYOUT_BASE_MISSING",
    "Der ursprüngliche Vorlagenstand des Layoutauftrags fehlt.",
    409,
  );
  const tree = await captureProductionLayout(production);
  const files = (
    await gitAsync(production.workspace, [
      "diff",
      "--name-only",
      layoutBaseTree,
      tree,
    ])
  )
    .split(/\r?\n/)
    .filter(Boolean);
  const catalog = readAuthoringCatalog(production.sourceRepository);
  const layoutSources = new Set([
    ...renderingSourcePaths(catalog).flatMap((file) => [
      file,
      file.replace(/\.mjs$/, ".test.mjs"),
    ]),
    ...catalog.documents
      .filter((entry) => entry.group === "layout")
      .map((entry) => entry.path),
  ]);
  const outsideLayout = files.filter(
    (file) =>
      !layoutSources.has(file) &&
      !(
        file.startsWith("docs/ui-designsets/maintenance-window/") &&
        /\.(?:mjs|svg|md|png)$/.test(file)
      ),
  );
  ensure(
    !outsideLayout.length,
    "PRODUCTION_LAYOUT_SCOPE",
    `Der Layoutauftrag hat Dateien außerhalb der gebundenen Renderquellen und ihrer Dokumentation verändert: ${outsideLayout.join(", ")}.`,
    422,
  );
  if (!files.length || production.sharedWorkspace || production.privateLayout)
    return files;
  const patch = await gitAsync(production.workspace, [
    "diff",
    "--binary",
    layoutBaseTree,
    tree,
  ]);
  assertCurrent();
  if (job.layoutPublishedTree) {
    ensure(
      job.layoutPublishedTree === tree,
      "PRODUCTION_LAYOUT_CHANGED",
      "Bereits übernommene Layoutquellen wurden verändert.",
      409,
    );
    git(
      production.sourceRepository,
      ["apply", "--reverse", "--check", "-"],
      patch,
    );
    return files;
  }
  git(production.sourceRepository, ["apply", "--check", "-"], patch);
  git(production.sourceRepository, ["apply", "-"], patch);
  atomicJson(recordFile, { ...job, layoutPublishedTree: tree });
  return files;
}

async function refreshProductionCode(
  production: CardProduction,
  signal?: AbortSignal,
): Promise<void> {
  for (;;) {
    signal?.throwIfAborted();
    try {
      await rebaseProductionCode(production, await codeFiles(production), {
        prepare: prepareProductionDependencies,
        remove: removeTemporaryProductionDependencies,
      });
      return;
    } catch (error) {
      if (
        !(error instanceof StudioError) ||
        error.code !== "PRODUCTION_SOURCE_HEAD_CHANGED"
      )
        throw error;
    }
  }
}

export async function prepareProduction(
  input: AgentInput,
  signal?: AbortSignal,
  sourceWait?: ProductionSourceWait,
): Promise<void> {
  signal?.throwIfAborted();
  const basic = input.basicDesign!;
  const production = basic.production!;
  if (
    production.stage === "layout" &&
    productionAssetWorkspace(production).mode === "draft"
  ) {
    mkdirSync(rootOf(production), { recursive: true });
    atomicJson(snapshotFile(production), {
      sourceRepository: production.sourceRepository,
      setProject: {
        project: {
          id: production.artifact.projectId,
          setRevision: production.artifact.baseSetRevision + 1,
        },
        artifacts: [production.artifact],
      },
    });
    return;
  }
  if (production.stage === "illustration") {
    const assets = studioAssetWorkspace(production.sourceRepository);
    if (assets.mode !== "git") {
      ensure(
        assets.mode === "draft",
        "STUDIO_ASSET_DRAFT_REQUIRED",
        "Illustrationsproduktion benötigt eine gewählte lokale Arbeitsfassung.",
        409,
      );
      production.workspace = path.join(production.jobDirectory, "illustration");
      prepareIllustration(production, basic.approval!.decisionHash!);
      return;
    }
  }
  if (production.personalImage)
    validatePersonalSourceImage(
      production.sourceRepository,
      production.personalImage,
    );
  const root = rootOf(production);
  const recordFile = path.join(root, "job.json");
  const approvalHash = basic.approval!.decisionHash;
  ensure(
    approvalHash && production.artifact.content.kind === "card",
    "PRODUCTION_BINDING_MISSING",
    "Produktion benötigt eine konkrete menschliche Kartenfreigabe.",
    409,
  );
  if (
    (production.parallel || production.workerSlot) &&
    production.stage === "illustration"
  ) {
    prepareIllustration(production, approvalHash);
    return;
  }
  if (production.workerSlot && production.stage === "implementation") {
    await provisionReserve(production, (args) =>
      gitAsync(production.sourceRepository, args),
    );
    checkWorker(production);
  }
  if (production.sharedWorkspace) {
    prepareSharedStage(production, approvalHash);
    atomicJson(snapshotFile(production), {
      sourceRepository: production.workspace,
      setProject: {
        project: {
          id: production.artifact.projectId,
          setRevision: production.artifact.baseSetRevision + 1,
        },
        artifacts: [production.artifact],
      },
    });
    return;
  }
  mkdirSync(root, { recursive: true });
  if (!existsSync(recordFile)) {
    const setSource = production.setId
      ? `packages/cards/src/sets/${production.setId}.set-spec.ts`
      : null;
    if (setSource)
      ensure(
        /^[a-z0-9][a-z0-9-]*$/.test(production.setId!) &&
          existsSync(path.join(production.sourceRepository, setSource)),
        "PRODUCTION_SET_SOURCE_MISSING",
        "Die gebundene kanonische SetSpec fehlt im Quellcheckout.",
        409,
      );
    ensure(
      production.workerSlot || !existsSync(production.workspace),
      "PRODUCTION_WORKSPACE_EXISTS",
      "Produktionscheckout existiert ohne gebundenen Auftrag.",
      409,
    );
    const base = (
      await gitAsync(production.sourceRepository, ["rev-parse", "HEAD"])
    ).trim();
    if (production.workerSlot) startWorker(production, base);
    else
      await gitAsync(production.sourceRepository, [
        "worktree",
        "add",
        "-b",
        production.privateLayout
          ? `codex/studio-layout-${basic.sessionId}`
          : `codex/studio-production-${basic.sessionId}`,
        production.workspace,
        base,
      ]);
    // A registered addon may still be an uncommitted source in this private
    // application. Give the author that exact existing definition, so the
    // worker never has to invent a conflicting replacement for the same set.
    if (setSource && !existsSync(path.join(production.workspace, setSource))) {
      const target = path.join(production.workspace, setSource);
      mkdirSync(path.dirname(target), { recursive: true });
      copyFileSync(path.join(production.sourceRepository, setSource), target);
    }
    atomicJson(recordFile, {
      approvalHash,
      artifactHash: production.artifact.hash,
      base,
      workspace: production.workspace,
      ...(production.privateLayout
        ? { layoutInitialized: true, layoutBaseTree: base }
        : {}),
    });
  }
  let job = JSON.parse(readFileSync(recordFile, "utf8"));
  ensure(
    !job.rebase,
    "PRODUCTION_REBASE_INTERRUPTED",
    "Unterbrochene Quellenzusammenführung vor der Weiterarbeit anhand ihrer gespeicherten Bäume prüfen.",
    409,
  );
  ensure(
    job.approvalHash === approvalHash &&
      job.workspace === production.workspace &&
      (await gitAsync(production.workspace, ["rev-parse", "HEAD"])).trim() ===
        job.base,
    "PRODUCTION_WORKSPACE_CHANGED",
    "Produktionscheckout oder Freigabebindung wurde verändert.",
    409,
  );
  if (
    job.artifactHash !== production.artifact.hash &&
    production.editorialRevisions?.length
  ) {
    rebindProductionEditorial(production, job);
    job = JSON.parse(readFileSync(recordFile, "utf8"));
  }
  ensure(
    job.approvalHash === approvalHash &&
      job.artifactHash === production.artifact.hash &&
      job.workspace === production.workspace &&
      (await gitAsync(production.workspace, ["rev-parse", "HEAD"])).trim() ===
        job.base,
    "PRODUCTION_WORKSPACE_CHANGED",
    "Produktionscheckout oder Freigabebindung wurde verändert.",
    409,
  );
  if (production.stage === "illustration" && !job.artInitialized) {
    const sourceArt = path.join(
      production.sourceRepository,
      "docs/ui-designsets/maintenance-window-studio/art",
    );
    artworkCatalog(sourceArt);
    for (const suffix of ["", "type-variants"]) {
      const sourceDir = path.join(sourceArt, suffix),
        targetDir = path.join(artDirectory(production), suffix);
      const manifestFile = path.join(sourceDir, "manifest.json");
      ensure(
        existsSync(manifestFile),
        "PRODUCTION_ART_SOURCE_MISSING",
        `Gebundenes Illustrationsmanifest fehlt: ${manifestFile}.`,
        422,
      );
      const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
      mkdirSync(targetDir, { recursive: true });
      for (const asset of manifest.assets)
        for (const name of [asset.file, asset.promptFile])
          copyFileSync(path.join(sourceDir, name), path.join(targetDir, name));
      atomicJson(path.join(targetDir, "manifest.json"), manifest);
    }
    job.artInitialized = true;
    atomicJson(recordFile, job);
  }
  if (production.privateLayout) checkLayout(production);
  if (production.stage === "layout" && !job.layoutInitialized) {
    const catalog = readAuthoringCatalog(production.sourceRepository);
    for (const relative of [
      authoringCatalogPath,
      `${sourceStudioPackageDirectory(production.sourceRepository)}/src/authoring-sources.ts`,
      ...renderingSourcePaths(catalog),
      ...catalog.documents
        .filter((entry) => entry.group === "layout")
        .map((entry) => entry.path),
    ]) {
      mkdirSync(path.dirname(path.join(production.workspace, relative)), {
        recursive: true,
      });
      copyFileSync(
        path.join(production.sourceRepository, relative),
        path.join(production.workspace, relative),
      );
    }
    job.layoutBaseTree = await captureProductionLayout(production);
    job.layoutInitialized = true;
    atomicJson(recordFile, job);
  }
  if (
    !production.workerSlot ||
    production.workerCheckout?.startsWith("studio-worker-reserve-")
  )
    prepareProductionDependencies(production);
  if (
    production.stage === "implementation" &&
    (!job.resolution || job.headMergeConflict)
  )
    await refreshProductionCode(production, signal);
  signal?.throwIfAborted();
  if (production.stage === "implementation") {
    const integration = sourceIntegrationContext(production);
    ensure(
      JSON.stringify(production.sourceIntegration ?? null) ===
        JSON.stringify(integration ?? null),
      "PRODUCTION_SOURCE_INTEGRATION_CHANGED",
      "Die Integrationsgrundlage des Workerinputs stimmt nicht mehr mit der gebundenen Arbeitskopie überein.",
      409,
    );
  }
  atomicJson(snapshotFile(production), {
    sourceRepository: production.workspace,
    setProject: {
      project: {
        id: production.artifact.projectId,
        setRevision: production.artifact.baseSetRevision + 1,
      },
      artifacts: [production.artifact],
    },
  });
}

export async function runProductionCommand(
  command: string,
  args: string[],
  cwd: string,
  logFile: string,
  signal: AbortSignal,
  checkArgs?: string[],
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const temporary = path.join(path.dirname(logFile), "test-temp");
    mkdirSync(temporary, { recursive: true });
    const child = spawn(command, args, {
      cwd,
      signal,
      windowsHide: true,
      env: {
        ...process.env,
        TEMP: temporary,
        TMP: temporary,
        TMPDIR: temporary,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (value) => {
      output += value;
    });
    child.stderr.on("data", (value) => {
      output += value;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      writeFileSync(logFile, output);
      if (code === 0) resolve();
      else reject(new ProductionCheckFailure(code, logFile, output, checkArgs));
    });
  });
}
function quoted(value: string) {
  return "'" + value.replaceAll("'", "''") + "'";
}
export function validProductionTestArguments(args: unknown): args is string[] {
  return (
    Array.isArray(args) &&
    args.length > 0 &&
    args.every((arg) => typeof arg === "string" && arg.length > 0) &&
    (args.some((arg) => /^test(?::|$)/.test(arg)) ||
      args.some(
        (arg, index) =>
          arg === "exec" &&
          ((args[index + 1] === "vitest" && args[index + 2] === "run") ||
            (args[index + 1] === "node" && args[index + 2] === "--test")),
      ))
  );
}
export function validProductionCheckArguments(args: unknown): args is string[] {
  return (
    validProductionTestArguments(args) ||
    (Array.isArray(args) &&
      args.length > 0 &&
      args.every((arg) => typeof arg === "string" && arg.length > 0) &&
      args.some(
        (arg) =>
          arg === "typecheck" ||
          /^check:/.test(arg) ||
          (arg === "tsc" && args.includes("--noEmit")),
      ))
  );
}
export function implementationChecks(
  checks: unknown,
  required?: string[],
): { args: string[] }[] {
  ensure(
    Array.isArray(checks) &&
      checks.length > 0 &&
      checks.some((check) => validProductionTestArguments(check?.args)),
    "PRODUCTION_CHECKS_MISSING",
    "Regelumsetzung benötigt tatsächlich ausführbare fokussierte Prüfungen.",
    422,
  );
  for (const check of checks) {
    ensure(
      validProductionCheckArguments(check?.args),
      "PRODUCTION_CHECKS_INVALID",
      "Prüfauftrag benötigt konkrete pnpm-Testargumente.",
      422,
    );
  }
  const submitted = checks as { args: string[] }[];
  if (!required) return submitted;
  ensure(
    validProductionCheckArguments(required),
    "PRODUCTION_CHECKS_INVALID",
    "Gebundene Wiederholungsprüfung ist ungültig.",
    422,
  );
  return submitted.some(
    (check) => JSON.stringify(check.args) === JSON.stringify(required),
  )
    ? submitted
    : [...submitted, { args: required }];
}
async function checkImplementation(
  input: AgentInput,
  checks: { args: string[] }[],
  signal: AbortSignal,
  progress: (message: string) => void,
) {
  const production = input.basicDesign!.production!;
  for (const [index, check] of checks.entries()) {
    const args = studioCheckArguments(check.args);
    progress(`Führe Produktionsprüfung ${index + 1} von ${checks.length} aus.`);
    const starter = path.join(
      process.env.LOCALAPPDATA ?? "",
      "NETGRID/tools/run-tests.ps1",
    );
    if (process.platform === "win32") {
      await runProductionCommand(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          windowsProductionCheck(
            args,
            existsSync(starter)
              ? `& ${quoted(starter)} -Repository ${quoted(production.workspace)} -PnpmArguments @(${args.map(quoted).join(",")}); exit $LASTEXITCODE`
              : `& corepack pnpm ${args.map(quoted).join(" ")}; exit $LASTEXITCODE`,
          ),
        ],
        production.workspace,
        path.join(rootOf(production), `test-${index}.log`),
        signal,
        check.args,
      );
    } else
      await runProductionCommand(
        "corepack",
        ["pnpm", ...args],
        production.workspace,
        path.join(rootOf(production), `test-${index}.log`),
        signal,
        check.args,
      );
  }
  const registration = normalCardImplementations(
    production.workspace,
    [production.artifact],
    production.setId ? { kind: "set", setId: production.setId } : undefined,
  ).records[0];
  ensure(
    registration?.matchesPrintedDraft && registration.matchesStudioReference,
    "PRODUCTION_SPEC_MISMATCH",
    "Registrierte CardSpec entspricht nicht der freigegebenen Karte und ihrer Revision.",
    422,
  );
  ensure(
    registration.cardDefinitionId === production.definitionId,
    "PRODUCTION_DEFINITION_CONFLICT",
    "Die CardSpec verwendet nicht die für diesen Kartenauftrag reservierte Definition-ID.",
    422,
  );
  const printing = registeredSetPrintings(
    production.workspace,
    registration.setId,
  ).find((entry) => entry.definitionId === registration.cardDefinitionId);
  ensure(
    printing &&
      printing.printingId === production.printing?.printingId &&
      printing.collectorNumber === production.printing.collectorNumber,
    "PRODUCTION_PRINTING_CONFLICT",
    "Die CardSpec verwendet nicht die für diese Karte reservierte Druckfassung.",
    422,
  );
  return registration;
}
async function codeFiles(production: CardProduction): Promise<string[]> {
  const [changed, untracked] = await Promise.all([
    gitAsync(production.workspace, ["diff", "--name-only", "HEAD"]),
    gitAsync(production.workspace, [
      "ls-files",
      "--others",
      "--exclude-standard",
    ]),
  ]);
  const files = [
    ...new Set(
      (changed + "\n" + untracked)
        .split(/\r?\n/)
        .filter(
          (file) => file && !file.startsWith(sourceIntegrationPath + "/"),
        ),
    ),
  ].sort();
  ensure(
    files.every(
      (file) =>
        !file.startsWith("studio/") &&
        !file.startsWith("tools/") &&
        !file.startsWith(".codex/") &&
        !file.startsWith(".agents/") &&
        !file.startsWith("data/local") &&
        !file.startsWith("docs/ui-designsets/") &&
        !/AGENTS(?:\.local)?\.md$/.test(file),
    ),
    "PRODUCTION_FILE_SCOPE",
    "Regelumsetzung hat Dateien außerhalb des beauftragten Code- und Prüfpfads verändert.",
    422,
  );
  return files;
}
export async function integrateProductionCode(
  production: CardProduction,
  sessionId: string,
  assertCurrent: () => void,
  workingChecks?: {
    verifiedHead?: string;
    prepare(production: CardProduction): void;
    remove(production: CardProduction): void;
    validate(
      production: CardProduction,
      proof: SourceIntegrationProof,
    ): Promise<void>;
  },
): Promise<string[]> {
  const files = await codeFiles(production);
  if (!files.length && !workingChecks) {
    assertCurrent();
    return [];
  }
  const untracked = (
    await gitAsync(production.workspace, [
      "ls-files",
      "--others",
      "--exclude-standard",
    ])
  )
    .split(/\r?\n/)
    .filter((file) => file && files.includes(file));
  if (untracked.length)
    await gitAsync(production.workspace, [
      "add",
      "--intent-to-add",
      "--",
      ...untracked,
    ]);
  const head = (
    await gitAsync(production.sourceRepository, ["rev-parse", "HEAD"])
  ).trim();
  const headBlobs = new Map(
    (
      await gitAsync(production.sourceRepository, [
        "ls-tree",
        "-r",
        "-z",
        head,
        "--",
        ...files,
      ])
    )
      .split("\0")
      .filter(Boolean)
      .map((entry) => {
        const separator = entry.indexOf("\t");
        return [
          entry.slice(separator + 1),
          entry.slice(0, separator).split(" ")[2],
        ] as const;
      }),
  );
  // Already committed files, including newly added ones, need no second patch.
  const pending: string[] = [];
  for (const file of files) {
    const authored = existsSync(path.join(production.workspace, file))
      ? (
          await gitAsync(production.workspace, ["hash-object", "--", file])
        ).trim()
      : undefined;
    if (headBlobs.get(file) !== authored) pending.push(file);
  }
  if (!pending.length && !workingChecks) {
    assertCurrent();
    return files;
  }
  ensure(
    workingChecks?.verifiedHead === undefined ||
      workingChecks.verifiedHead === head,
    "PRODUCTION_SOURCE_HEAD_CHANGED",
    "Der Quellbranch wurde seit den Produktionsprüfungen fortgeschrieben. Kartenquellen mit dem aktuellen Stand zusammenführen und vor der Übernahme erneut prüfen.",
    409,
  );
  const patch = pending.length
    ? await gitAsync(production.workspace, [
        "diff",
        "--binary",
        "HEAD",
        "--",
        ...pending,
      ])
    : "";
  // Merge against the checked base separately for committed and working
  // content. A changed context line is not itself a conflicting edit.
  const indexes = ["head", "working", "staged", "current"].map((kind) =>
    path.join(rootOf(production), `integration-${randomUUID()}-${kind}.index`),
  );
  const sourceIndex = path.resolve(
    production.sourceRepository,
    (
      await gitAsync(production.sourceRepository, [
        "rev-parse",
        "--git-path",
        "index",
      ])
    ).trim(),
  );
  const indexBefore = readFileSync(sourceIndex);
  const indexLock = `${sourceIndex}.lock`;
  let ownsIndexLock = false;
  const indexedGit = (index: string, args: string[], input?: string | Buffer) =>
    gitAsync(production.sourceRepository, args, index, input);
  try {
    for (const index of indexes.slice(0, 2))
      await indexedGit(index!, ["read-tree", head]);
    writeFileSync(indexes[2]!, indexBefore);
    const indexSignature = await indexedGit(indexes[2]!, [
      "ls-files",
      "--stage",
      "-v",
      "-z",
    ]);
    const workingBefore = await captureWorkingSource(
      production,
      head,
      indexes[1]!,
      files,
    );
    if (patch)
      await indexedGit(
        indexes[0]!,
        ["apply", "--cached", "--3way", "-"],
        patch,
      );
    const headAfter = (await indexedGit(indexes[0]!, ["write-tree"])).trim();
    const headPatch = await gitAsync(production.sourceRepository, [
      "diff",
      "--binary",
      head,
      headAfter,
      "--",
      ...files,
    ]);
    // Merge the exact committed delta into the existing staged tree as well.
    // Independent staged hunks, including those in a shared file, stay staged
    // and never become part of this card's commit.
    if (headPatch)
      await indexedGit(
        indexes[2]!,
        ["apply", "--cached", "--3way", "-"],
        headPatch,
      );
    // Only the new committed delta belongs in the working copy. Reapplying
    // the whole old patch would also remerge context already on current HEAD.
    const combined =
      workingChecks ||
      workingBefore !== head ||
      sourceIntegrationContext(production)
        ? await prepareWorkingIntegration(
            production,
            files,
            head,
            headAfter,
            workingBefore,
            indexes[1]!,
            workingChecks ?? { prepare: () => {}, remove: () => {} },
            workingChecks?.validate
              ? async (copy, proof) => {
                  assertCurrent();
                  ensure(
                    (
                      await gitAsync(production.sourceRepository, [
                        "rev-parse",
                        "HEAD",
                      ])
                    ).trim() === head,
                    "PRODUCTION_SOURCE_HEAD_CHANGED",
                    "Der Quellbranch wurde bereits vor Testbeginn fortgeschrieben. Zuerst die aktuelle Integrationsgrundlage vorbereiten.",
                    409,
                  );
                  const currentSource = await captureWorkingSource(
                    production,
                    head,
                    indexes[3]!,
                    files,
                  );
                  ensure(
                    (
                      await gitAsync(production.sourceRepository, [
                        "rev-parse",
                        "HEAD",
                      ])
                    ).trim() === head,
                    "PRODUCTION_SOURCE_HEAD_CHANGED",
                    "Der Quellbranch wurde während der Quellenprüfung vor Testbeginn fortgeschrieben.",
                    409,
                  );
                  ensure(
                    currentSource === workingBefore,
                    "PRODUCTION_SOURCE_TREE_CHANGED",
                    "Die Hauptarbeitskopie wurde bereits vor Testbeginn geändert. Zuerst die aktuelle Integrationsgrundlage vorbereiten.",
                    409,
                  );
                  await workingChecks.validate!(copy, proof);
                }
              : undefined,
          )
        : null;
    if (!combined && headPatch)
      await indexedGit(
        indexes[1]!,
        ["apply", "--cached", "--3way", "-"],
        headPatch,
      );
    const workingAfter =
      combined?.tree ?? (await indexedGit(indexes[1]!, ["write-tree"])).trim();
    const workingPatch = await gitAsync(production.sourceRepository, [
      "diff",
      "--binary",
      workingBefore,
      workingAfter,
    ]);
    ensure(
      (await captureWorkingSource(production, head, indexes[1]!, files)) ===
        workingBefore,
      "PRODUCTION_SOURCE_TREE_CHANGED",
      "Die Hauptarbeitskopie wurde während der Integrationsprüfung geändert.",
      409,
    );
    const publication = await carryConcurrentTaskProgress(
      production,
      files,
      { head, tree: headAfter, indexSignature },
      headPatch,
      { head: indexes[0]!, staged: indexes[2]!, source: sourceIndex },
      combined?.proof,
    );
    const commit = headPatch
      ? (
          await gitAsync(production.sourceRepository, [
            "commit-tree",
            publication.tree,
            "-p",
            publication.head,
            "-m",
            `feat(cards): implement approved studio card ${sessionId}`,
          ])
        ).trim()
      : null;
    // Keep the expensive read/merge phase off the controller event loop. The
    // final guarded publication remains synchronous so revocation cannot run
    // between its source writes and commit.
    assertCurrent();
    try {
      copyFileSync(indexes[2]!, indexLock, constants.COPYFILE_EXCL);
      ownsIndexLock = true;
    } catch (error) {
      ensure(
        (error as NodeJS.ErrnoException).code !== "EEXIST",
        "PRODUCTION_INTEGRATION_BUSY",
        "Der Quellindex wird gerade von einem anderen Git-Vorgang verwendet.",
        409,
      );
      throw error;
    }
    ensure(
      git(production.sourceRepository, ["rev-parse", "HEAD"]).trim() ===
        publication.head &&
        git(production.sourceRepository, [
          "ls-files",
          "--stage",
          "-v",
          "-z",
        ]) === publication.indexSignature,
      "PRODUCTION_INTEGRATION_BUSY",
      "Git-Stand wurde während der Zusammenführung verändert.",
      409,
    );
    if (workingPatch)
      git(production.sourceRepository, ["apply", "--check", "-"], workingPatch);
    if (workingPatch)
      git(production.sourceRepository, ["apply", "-"], workingPatch);
    try {
      if (commit)
        git(production.sourceRepository, [
          "update-ref",
          "-m",
          `commit: implement approved studio card ${sessionId}`,
          "HEAD",
          commit,
          publication.head,
        ]);
    } catch (error) {
      if (workingPatch)
        git(
          production.sourceRepository,
          ["apply", "--reverse", "-"],
          workingPatch,
        );
      throw error;
    }
    renameSync(indexLock, sourceIndex);
    ownsIndexLock = false;
    if (combined)
      await cleanupWorkingIntegration(
        production,
        workingChecks ?? { prepare: () => {}, remove: () => {} },
      );
  } finally {
    if (ownsIndexLock) unlinkSync(indexLock);
    for (const index of indexes) if (existsSync(index)) unlinkSync(index);
  }
  return files;
}
function selectedArt(production: CardProduction) {
  const catalog = artworkCatalog(artDirectory(production));
  const primaryIds = new Set(
    JSON.parse(
      readFileSync(
        path.join(artDirectory(production), "manifest.json"),
        "utf8",
      ),
    ).assets.map((asset: { id: string }) => asset.id),
  );
  const content = production.artifact.content;
  ensure(
    content.kind === "card",
    "PRODUCTION_CARD_MISSING",
    "Gebundene Karte fehlt.",
    422,
  );
  const asset = catalog.assets.findLast(
    (asset) =>
      primaryIds.has(asset.id) &&
      asset.cardId === production.artifact.artifactId &&
      asset.artifactHash === production.artifact.hash &&
      asset.title.de === content.texts.de.title &&
      asset.title.en === content.texts.en.title,
  );
  ensure(
    asset,
    "PRODUCTION_ART_MISSING",
    "Eine tatsächlich vorhandene eigene Illustration für die aktuelle Kartenrevision fehlt.",
    422,
  );
  return asset;
}
function publishArt(production: CardProduction): string[] {
  const assetWorkspace = studioAssetWorkspace(production.sourceRepository);
  if (assetWorkspace.mode !== "git") {
    const asset = selectedArt(production);
    return publishDraftIllustration(production, asset.id);
  }
  const asset = selectedArt(production);
  if (production.sharedWorkspace) {
    const files = sharedStageFiles({ ...production, stage: "illustration" });
    ensure(
      files.every((file) =>
        file.startsWith("docs/ui-designsets/maintenance-window-studio/art/"),
      ),
      "PRODUCTION_ART_SCOPE",
      "Illustration hat Quellen außerhalb des gemeinsamen Bildverzeichnisses geändert.",
      422,
    );
    return files;
  }
  const sourceManifest = path.join(artDirectory(production), "manifest.json");
  const source = JSON.parse(readFileSync(sourceManifest, "utf8"));
  const entry = source.assets.find(
    (item: { id: string }) => item.id === asset.id,
  );
  ensure(
    entry,
    "PRODUCTION_ART_INVALID",
    "Gebundenes Bild muss in der primären Originalsammlung liegen.",
    422,
  );
  const published: string[] = [];
  for (const suffix of ["", "type-variants"]) {
    const sourceDir = path.join(artDirectory(production), suffix),
      sourceFile = path.join(sourceDir, "manifest.json");
    if (!existsSync(sourceFile)) continue;
    const collection = JSON.parse(readFileSync(sourceFile, "utf8"));
    const entries = suffix
      ? collection.assets.filter(
          (item: { cardId: string; artifactHash: string }) =>
            item.cardId === asset.cardId &&
            item.artifactHash === asset.artifactHash,
        )
      : [entry];
    if (!entries.length) continue;
    for (const repository of [production.sourceRepository]) {
      const targetDir = path.join(
        repository,
        "docs/ui-designsets/maintenance-window-studio/art",
        suffix,
      );
      mkdirSync(targetDir, { recursive: true });
      for (const item of entries)
        for (const name of [item.file, item.promptFile]) {
          const from = path.join(sourceDir, name),
            to = path.join(targetDir, name);
          ensure(
            !existsSync(to) ||
              sha(readFileSync(from)) === sha(readFileSync(to)),
            "PRODUCTION_ART_COLLISION",
            "Vorhandene Bilddatei darf nicht mit anderem Inhalt überschrieben werden.",
            409,
          );
          copyFileSync(from, to);
          published.push(path.join(suffix, name));
        }
      const manifestFile = path.join(targetDir, "manifest.json"),
        target = existsSync(manifestFile)
          ? JSON.parse(readFileSync(manifestFile, "utf8"))
          : {
              schemaVersion: collection.schemaVersion,
              setId: collection.setId,
              assets: [],
            };
      ensure(
        !target.assets.some(
          (item: { id: string; cardId: string }) =>
            item.cardId !== asset.cardId &&
            entries.some((entry: { id: string }) => entry.id === item.id),
        ),
        "PRODUCTION_ART_COLLISION",
        "Die Bildkennung gehört bereits zu einer anderen Karte.",
        409,
      );
      target.assets = [
        ...target.assets.filter(
          (item: { id: string }) =>
            !entries.some((entry: { id: string }) => entry.id === item.id),
        ),
        ...entries,
      ];
      atomicJson(manifestFile, target);
    }
  }
  return [...new Set(published)];
}
let imageWorker: { key: string; worker: Worker } | undefined;

async function activateImages(root: string, validator = root) {
  const assetMode = studioAssetWorkspace(root).mode;
  ensure(
    assetMode !== "packages",
    "STUDIO_ASSET_DRAFT_REQUIRED",
    "Ein geprüfter Paketstand ist nicht beschreibbar.",
    409,
  );
  const key = JSON.stringify([
    validator,
    ...[
      "scripts/activate-card-image-manifests.mjs",
      "scripts/check-release-product-boundary.mjs",
      "packages/card-images/src/full-card-encoding.ts",
      "scripts/lib/card-asset-workspace.mjs",
      "scripts/lib/card-asset-render-paths.mjs",
    ].map((file) => {
      const digest = sha(readFileSync(path.join(root, file)));
      ensure(
        validator === root ||
          digest === sha(readFileSync(path.join(validator, file))),
        "PRODUCTION_VALIDATOR_DRIFT",
        "Bildprüfung weicht vom Produktionsstand ab.",
        409,
      );
      return digest;
    }),
  ]);
  if (imageWorker && imageWorker.key !== key) {
    const previous = imageWorker;
    imageWorker = undefined;
    await previous.worker.terminate();
  }
  if (!imageWorker) {
    const worker = new Worker(
      new URL("./activate-images.mjs", import.meta.url),
      { execArgv: [] },
    );
    imageWorker = { key, worker };
    worker.once("exit", () => {
      if (imageWorker?.worker === worker) imageWorker = undefined;
    });
  }
  const { worker } = imageWorker;
  return new Promise<void>((resolve, reject) => {
    const clear = () => {
      worker.off("error", failed);
      worker.off("exit", exited);
      worker.off("message", completed);
      worker.unref();
    };
    const failed = (error: Error) => {
      clear();
      reject(error);
    };
    const exited = (code: number) =>
      failed(
        new StudioError(
          "PRODUCTION_IMAGE_WORKER_EXIT",
          `Bildprüfung vorzeitig beendet (${code}).`,
          500,
        ),
      );
    const completed = (result: {
      error?: { message: string };
      duration: number;
      validation?: { files: number; decoded: number };
    }) => {
      clear();
      if (result.error)
        reject(Object.assign(new Error(result.error.message), result.error));
      else {
        console.info(
          JSON.stringify({ code: "STUDIO_IMAGES_VERIFIED", ...result }),
        );
        resolve();
      }
    };
    worker.once("message", completed);
    worker.once("error", failed);
    worker.once("exit", exited);
    worker.ref();
    worker.postMessage({ root, validator, assetMode });
  });
}

export async function publishProductionImageManifest(
  sourceRepository: string,
  manifest: { cards: unknown[] },
  assertCurrent: () => void,
  validator = sourceRepository,
) {
  const assets = studioAssetWorkspace(sourceRepository);
  ensure(
    assets.mode !== "packages",
    "STUDIO_ASSET_DRAFT_REQUIRED",
    "Ein geprüfter Paketstand ist nicht beschreibbar.",
    409,
  );
  const manifestRelative =
    "data/card-assets/maintenance-window/cards.images.json";
  const configRelative = "scripts/card-image-manifests.json";
  const imageManifest =
    assets.mode === "git"
      ? path.join(sourceRepository, manifestRelative)
      : studioLocalTextPath(sourceRepository, manifestRelative);
  const configurationFile =
    assets.mode === "git"
      ? path.join(sourceRepository, configRelative)
      : studioLocalTextPath(sourceRepository, configRelative);
  const previousBytes = readFileSync(imageManifest),
    configurationBytes = readFileSync(configurationFile);
  const previous = JSON.parse(previousBytes.toString("utf8"));
  const configuration = JSON.parse(configurationBytes.toString("utf8"));
  ensure(
    Array.isArray(configuration.families) && Array.isArray(manifest.cards),
    "PRODUCTION_IMAGE_FAMILY_INVALID",
    "Bildfamilien und vollständige Kartenbilder müssen deklariert sein.",
    422,
  );
  const families = configuration.families.filter(
    (family: { id: string }) => family.id === "maintenance-window",
  );
  ensure(
    families.length === 1 &&
      Array.isArray(previous.cards) &&
      families[0].cardCount === previous.cards.length &&
      manifest.cards.length >= previous.cards.length &&
      manifest.cards.length <= previous.cards.length + 1,
    "PRODUCTION_IMAGE_FAMILY_CHANGED",
    "Der deklarierte Kartenumfang in scripts/card-image-manifests.json stimmt nicht mit dem bestehenden Wartungsfenster-Bildmanifest überein. Vor der Veröffentlichung den konkreten Bestand prüfen.",
    409,
  );
  assertCurrent();
  families[0].cardCount = manifest.cards.length;
  // A failed selected-draft activation must not leave the formerly usable local
  // manifest replaced. Restore only our own exact writes, never concurrent edits.
  const expected = [
    [imageManifest, previousBytes, JSON.stringify(manifest, null, 2) + "\n"],
    [
      configurationFile,
      configurationBytes,
      JSON.stringify(configuration, null, 2) + "\n",
    ],
  ] as const;
  try {
    atomicJson(imageManifest, manifest);
    atomicJson(configurationFile, configuration);
    await activateImages(sourceRepository, validator);
  } catch (error) {
    if (assets.mode === "draft")
      for (const [file, before, written] of expected) {
        if (readFileSync(file).equals(Buffer.from(written))) {
          const temporary = `${file}.${randomUUID()}.tmp`;
          writeFileSync(temporary, before, { flag: "wx" });
          renameSync(temporary, file);
        }
      }
    throw error;
  }
  assertCurrent();
}

async function publishFaces(
  production: CardProduction,
  assertCurrent: () => void,
  validator = production.sourceRepository,
) {
  const { encodeFullCardImage, writeCardImageAtomically } = await import(
    pathToFileURL(
      path.join(
        production.sourceRepository,
        "packages/card-images/src/full-card-encoding.ts",
      ),
    ).href
  );
  const dir = facesDirectory(production);
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "manifest.json"), "utf8"),
  );
  const previews = cardPreviewCatalog(dir);
  ensure(
    previews.records.length === 2 &&
      previews.records.every(
        (item) =>
          item.artifactHash === production.artifact.hash &&
          item.cardId === production.artifact.artifactId &&
          !item.layout.belowProfileMinimum,
      ),
    "PRODUCTION_LAYOUT_INVALID",
    "Zwei vollständige lesbare Kartenbilder derselben Revision sind erforderlich.",
    422,
  );
  const layoutFiles = await publishProductionLayout(production, assertCurrent);
  assertCurrent();
  const registration = normalCardImplementations(production.sourceRepository, [
    production.artifact,
  ]).records[0];
  ensure(
    registration?.matchesPrintedDraft && registration.matchesStudioReference,
    "PRODUCTION_SOURCE_DRIFT",
    "Regelumsetzung wurde vor der Bildveröffentlichung verändert.",
    409,
  );
  // The catalog supplies the actual stable printing identity; do not derive it from a title.
  const spec = readFileSync(
    path.join(production.sourceRepository, registration.specPath),
    "utf8",
  );
  const printing = /\bprintingId\s*:\s*["']([a-z0-9_-]+)["']/.exec(spec)?.[1];
  ensure(
    printing,
    "PRODUCTION_PRINTING_ID_MISSING",
    "Die reguläre Printing-ID fehlt im implementierten Kartentext.",
    422,
  );
  const assets = productionAssetWorkspace(production);
  const imageManifest =
    assets.mode === "git"
      ? path.join(
          production.sourceRepository,
          "data/card-assets/maintenance-window/cards.images.json",
        )
      : studioLocalTextPath(
          production.sourceRepository,
          "data/card-assets/maintenance-window/cards.images.json",
        );
  const current = JSON.parse(readFileSync(imageManifest, "utf8"));
  const content = production.artifact.content;
  ensure(
    content.kind === "card",
    "PRODUCTION_CARD_MISSING",
    "Karteninhalt fehlt.",
  );
  const entry: Record<string, unknown> = {
    cardId: registration.cardDefinitionId,
    printingId: printing,
    title: { de: content.texts.de.title, en: content.texts.en.title },
    artifactHash: production.artifact.hash,
  };
  const files: string[] = [...layoutFiles];
  if (assets.mode === "draft") {
    const previous = current.cards.find(
      (card: { printingId: string }) => card.printingId === printing,
    );
    // This Studio job supplies DE/EN only. Do not lose or silently reuse a
    // French face when the bound card revision or production motif changed.
    const config = JSON.parse(
      readFileSync(
        studioLocalTextPath(
          production.sourceRepository,
          "scripts/card-image-manifests.json",
        ),
        "utf8",
      ),
    );
    const family = config.families.find(
      (f: { id: string }) => f.id === "maintenance-window",
    );
    if (family?.languages.includes("fr")) {
      ensure(
        previous?.artifactHash === production.artifact.hash &&
          previous.fr &&
          previous.title?.fr &&
          manifest.records.every(
            (record: { artwork?: { file: string; sha256: string } }) =>
              record.artwork &&
              assets.hasProductionBinding({
                sourcePath: record.artwork.file,
                sha256: record.artwork.sha256,
                printingId: printing,
                role: "art",
              }),
          ),
        "PRODUCTION_FRENCH_SOURCE_CHANGED",
        "Französische Fassung zuerst aus derselben gebundenen Karten- und Motivfassung setzen.",
        409,
      );
      entry.fr = previous.fr;
      entry.title = {
        de: content.texts.de.title,
        en: content.texts.en.title,
        fr: previous.title.fr,
      };
    }
  }
  for (const locale of ["de", "en"] as const) {
    const record = previews.records.find((record) => record.locale === locale)!;
    const raw = manifest.records.find(
      (item: { id: string }) => item.id === record.id,
    );
    const bytes = cardPreviewBytes(dir, record.id, record.sha256);
    if (assets.mode === "draft") {
      ensure(
        raw.artwork && typeof raw.artwork.file === "string",
        "PRODUCTION_ART_SOURCE_MISSING",
        "Gebundene Produktionsquelle fehlt.",
        409,
      );
      assets.resolveProductionImage({
        sourcePath: raw.artwork.file,
        sha256: raw.artwork.sha256,
        printingId: printing,
        role: "art",
      });
      if (raw.artwork.cropProvenance)
        studioSelectedCrop(assets, printing, production.artifact.hash);
      const upper = studioPreservedUpper(
        assets,
        printing,
        locale,
        raw.artwork.file,
      );
      ensure(
        raw.artwork.preservedUpperSHA256 === upper?.sha256 &&
          raw.artwork.preservedUpperRows === (upper ? 610 : undefined),
        "PRODUCTION_RENDER_SOURCE_UNBOUND",
        "Gebundene Quellkarte für oberen Bereich fehlt.",
        409,
      );
    }
    validateArtworkPng(bytes);
    ensure(
      sha(bytes) === record.sha256,
      "PRODUCTION_LAYOUT_CHANGED",
      "Gerendertes Kartenbild wurde verändert.",
      409,
    );
    const encoded = await encodeFullCardImage(bytes);
    const sha256 = sha(encoded);
    const file = `generated-maintenance-window/${printing}-${locale}-${sha256.slice(0, 16)}.webp`;
    const destination = studioDraftGameFace(
      assets,
      production.sourceRepository,
      file,
    );
    mkdirSync(path.dirname(destination), { recursive: true });
    if (assets.mode === "draft") {
      if (existsSync(destination))
        ensure(
          sha(readFileSync(destination)) === sha256,
          "PRODUCTION_IMAGE_HASH_MISMATCH",
          "Vorhandene Entwurfsdatei stimmt nicht mit ihrem Hash überein.",
          409,
        );
      else writeFileSync(destination, encoded, { flag: "wx" });
    } else await writeCardImageAtomically(destination, encoded);
    entry[locale] = {
      file,
      sha256,
      ...(assets.mode === "draft" ? { byteSize: encoded.length } : {}),
    };
    files.push(file);
  }
  // Merge one printing into the latest manifest, preserving other ongoing card work.
  current.cards = [
    ...current.cards.filter(
      (card: { printingId: string }) => card.printingId !== printing,
    ),
    entry,
  ].sort((a: { cardId: number }, b: { cardId: number }) => a.cardId - b.cardId);
  current.frameSHA256 = manifest.frames.sha256;
  await publishProductionImageManifest(
    production.sourceRepository,
    current,
    assertCurrent,
    validator,
  );
  files.push(
    "data/card-assets/maintenance-window/cards.images.json",
    "scripts/card-image-manifests.json",
  );
  if (!production.privateLayout) publishPreviews(production);
  return {
    files,
    faces: previews.records.map(({ locale, imageUrl, sha256 }) => ({
      locale,
      imageUrl,
      sha256,
    })),
  };
}

function publishPreviews(production: CardProduction) {
  const dir = facesDirectory(production);
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "manifest.json"), "utf8"),
  );
  const assets = productionAssetWorkspace(production);
  const previewDir = studioOutputDirectory(
    assets,
    studioPreviewPath,
    path.join(production.dataDirectory, "card-previews"),
  );
  mkdirSync(previewDir, { recursive: true });
  const previewManifest = studioGeneratedFile(
    assets,
    previewDir,
    "manifest.json",
  );
  const previous = existsSync(previewManifest)
    ? JSON.parse(readFileSync(previewManifest, "utf8"))
    : { ...manifest, records: [] };
  for (const record of manifest.records) {
    const target = studioGeneratedFile(assets, previewDir, record.file);
    if (assets.mode === "git")
      copyFileSync(path.join(dir, record.file), target);
    else {
      const bytes = cardPreviewBytes(dir, record.id, record.sha256);
      const temporary = studioGeneratedFile(
        assets,
        previewDir,
        `${record.file}.${randomUUID()}.next`,
      );
      try {
        writeFileSync(temporary, bytes, { flag: "wx" });
        renameSync(temporary, target);
      } finally {
        if (existsSync(temporary)) unlinkSync(temporary);
      }
    }
  }
  previous.records = [
    ...previous.records.filter(
      (record: { cardId: string }) =>
        record.cardId !== production.artifact.artifactId,
    ),
    ...manifest.records,
  ];
  previous.setRevision = manifest.setRevision;
  atomicJson(previewManifest, previous);
}

function layoutBranch(p: CardProduction) {
  return "codex/studio-layout-" + path.basename(path.dirname(p.jobDirectory));
}
export function checkLayout(p: CardProduction) {
  const repo = (root: string) =>
    realpathSync(
      path.resolve(root, git(root, ["rev-parse", "--git-common-dir"]).trim()),
    );
  ensure(
    p.privateLayout &&
      path.basename(p.jobDirectory) === "layout" &&
      path.basename(path.dirname(p.workspace)) === layoutBranch(p).slice(6) &&
      repo(p.workspace) === repo(p.sourceRepository) &&
      git(p.workspace, ["branch", "--show-current"]).trim() === layoutBranch(p),
    "PRODUCTION_LAYOUT_BINDING",
    "Layout gehört nicht zur gebundenen Arbeitskopie.",
    409,
  );
}
export function recoverLayout(p: CardProduction, approvalHash: string) {
  checkLayout(p);
  const saved = recoverWorker(p, approvalHash);
  if (saved) publishPreviews(p);
  return saved;
}
export async function cleanupLayout(p: CardProduction) {
  checkLayout(p);
  const commit = git(p.workspace, ["rev-parse", "HEAD"]).trim();
  const saved = JSON.parse(
    readFileSync(path.join(p.jobDirectory, "worker-output.json"), "utf8"),
  );
  ensure(
    saved.commit === commit &&
      !git(p.workspace, ["status", "--porcelain"]).trim(),
    "PRODUCTION_LAYOUT_DIRTY",
    "Layout enthält weitere Änderungen.",
    409,
  );
  git(p.sourceRepository, ["merge-base", "--is-ancestor", commit, "HEAD"]);
  removeTemporaryProductionDependencies(p);
  const leftovers = git(p.workspace, [
    "ls-files",
    "--others",
    "--ignored",
    "--exclude-standard",
  ])
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  const expected = new Set(
    [
      "manifest.json",
      ...JSON.parse(
        readFileSync(path.join(facesDirectory(p), "manifest.json"), "utf8"),
      ).records.map((r: { file: string }) => r.file),
    ].map((f) => path.resolve(facesDirectory(p), f)),
  );
  ensure(
    leftovers.every((f) => expected.has(path.resolve(p.workspace, f))),
    "PRODUCTION_LAYOUT_EXTRA",
    "Weitere lokale Dateien im Layoutcheckout. Manuell prüfen.",
    409,
  );
  await gitAsync(p.sourceRepository, ["worktree", "remove", p.workspace]);
  ensure(
    !existsSync(p.workspace) &&
      !git(p.sourceRepository, ["worktree", "list", "--porcelain"]).includes(
        p.workspace.replaceAll("\\", "/"),
      ),
    "PRODUCTION_LAYOUT_CLEANUP",
    "Layoutcheckout nicht vollständig entfernt.",
    409,
  );
  git(p.sourceRepository, ["branch", "-d", layoutBranch(p)]);
  const directory = path.dirname(p.workspace);
  if (existsSync(directory) && !readdirSync(directory).length)
    rmdirSync(directory);
}

export async function integrateCurrentProductionCode(
  production: CardProduction,
  sessionId: string,
  assertCurrent: () => void,
  checks: Omit<
    NonNullable<Parameters<typeof integrateProductionCode>[3]>,
    "verifiedHead"
  >,
  signal?: AbortSignal,
  progress: (message: string) => void = () => {},
  sourceWait?: ProductionSourceWait,
): Promise<string[]> {
  return withProductionSource(
    production.sourceRepository,
    async () => {
      for (;;) {
        signal?.throwIfAborted();
        assertCurrent();
        progress(
          "Führe Kartenquellen mit dem aktuellen Stand zusammen und aktualisiere betroffene Register.",
        );
        await refreshProductionCode(production, signal);
        const verifiedHead = (
          await gitAsync(production.workspace, ["rev-parse", "HEAD"])
        ).trim();
        try {
          return await integrateProductionCode(
            production,
            sessionId,
            assertCurrent,
            {
              ...checks,
              verifiedHead,
            },
          );
        } catch (error) {
          if (
            !(error instanceof StudioError) ||
            ![
              "PRODUCTION_SOURCE_HEAD_CHANGED",
              "PRODUCTION_SOURCE_TREE_CHANGED",
            ].includes(error.code)
          )
            throw error;
          progress(
            "Der Quellstand wurde während der Prüfung fortgeschrieben; führe erneut zusammen und prüfe den aktuellen Integrationsstand.",
          );
        }
      }
    },
    sourceWait,
  );
}

export function originalImageMappingCsv(row: {
  printingId: string;
  setId: string;
  collectorNumber: string;
  side: string;
  title: string;
  sourcePath: string;
  sha256: string;
}): string {
  const csv = (value: string) => `"${value.replaceAll('"', '""')}"`;
  return (
    "aktiv;printingId;setId;sammlernummer;seite;titel;quelle;sha256;randzuschnittPx\n" +
    [
      "ja",
      row.printingId,
      row.setId,
      row.collectorNumber,
      row.side,
      row.title,
      row.sourcePath,
      row.sha256,
      "0,0,0,0",
    ]
      .map(csv)
      .join(";") +
    "\n"
  );
}

export async function verifyProduction(
  input: AgentInput,
  output: WorkerOutput,
  signal: AbortSignal,
  assertCurrent: () => void,
  progress: (message: string) => void = () => {},
  sourceWait?: ProductionSourceWait,
): Promise<ProductionEvidence> {
  const basic = input.basicDesign!;
  const production = basic.production!;
  const body = JSON.parse(output.result.proposal!.body);
  ensure(
    body.kind === "basic_design_production" &&
      body.stage === production.stage &&
      body.approvalHash === basic.approval!.decisionHash &&
      body.approvedDraftHash === basic.approvedDraft!.hash &&
      body.outcome === "complete",
    "PRODUCTION_NOT_COMPLETE",
    textValue(body.reason, "Produktionsbefund", 12000),
    422,
  );
  let files: string[];
  let faces: CardProduction["faces"];
  let sourceIntegration: SourceIntegrationProof | undefined;
  if (production.stage === "implementation") {
    const checks = implementationChecks(body.checks, production.requiredCheck);
    progress("Code vorgelegt; warte auf den Prüf- und Übernahmeplatz.");
    if (production.workerSlot) {
      files = await withProductionSource(
        production.sourceRepository,
        async () => {
          signal.throwIfAborted();
          assertCurrent();
          ensure(
            !git(production.sourceRepository, ["status", "--porcelain"]).trim(),
            "PRODUCTION_WORKSPACE_DIRTY",
            "Der gemeinsame Stand enthält ungesicherte Änderungen.",
            409,
          );
          progress(
            "Aktualisiere den Worker auf den gemeinsamen Produktionsstand.",
          );
          if (production.conflictFiles) {
            for (const file of production.conflictFiles) {
              ensure(
                !/^(?:<<<<<<< |=======|>>>>>>> |\|{7} )/m.test(
                  readFileSync(path.join(production.workspace, file), "utf8"),
                ),
                "PRODUCTION_CONFLICT_UNRESOLVED",
                "Offene Konfliktmarkierung in " + file,
                409,
              );
            }
            for (const generator of generators) {
              signal.throwIfAborted();
              await new Promise<void>((resolve, reject) =>
                execFile(
                  process.execPath,
                  generator.args,
                  {
                    cwd: production.workspace,
                    windowsHide: true,
                    signal,
                    maxBuffer: 32000000,
                  },
                  (error) => (error ? reject(error) : resolve()),
                ),
              );
            }
          }
          await refreshProductionCode(production, signal);
          const changed = await codeFiles(production);
          const tree = workerTree(production);
          await checkImplementation(input, checks, signal, progress);
          signal.throwIfAborted();
          assertCurrent();
          output.productionEvidence = {
            stage: "implementation",
            artifactHash: production.artifact.hash,
            approvalHash: basic.approval!.decisionHash!,
            files: changed,
          };
          publishWorker(production, output, tree);
          return changed;
        },
        sourceWait,
      );
    } else if (production.sharedWorkspace) {
      files = await codeFiles(production);
      assertCurrent();
      await checkImplementation(input, checks, signal, progress);
      assertCurrent();
    } else
      files = await integrateCurrentProductionCode(
        production,
        basic.sessionId,
        assertCurrent,
        {
          prepare: prepareProductionDependencies,
          remove: removeTemporaryProductionDependencies,
          validate: async (copy, proof) => {
            assertCurrent();
            progress(
              "Prüfe die Karte in der zusammengeführten aktuellen Hauptarbeitskopie.",
            );
            const workingInput = {
              ...input,
              basicDesign: {
                ...input.basicDesign!,
                production: {
                  ...input.basicDesign!.production!,
                  workspace: copy.workspace,
                },
              },
            };
            try {
              await checkImplementation(workingInput, checks, signal, progress);
            } catch (error) {
              throw new StudioError(
                "PRODUCTION_WORKING_CHECK_FAILED",
                `Prüfung der gebundenen Integrationsarbeitskopie ${sourceIntegrationPath} fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`,
                422,
              );
            }
            assertCurrent();
            sourceIntegration = proof;
          },
        },
        signal,
        progress,
        sourceWait,
      );
    const published = normalCardImplementations(
      production.sourceRepository,
      [production.artifact],
      production.setId ? { kind: "set", setId: production.setId } : undefined,
    ).records[0];
    ensure(
      published?.matchesPrintedDraft && published.matchesStudioReference,
      "PRODUCTION_SOURCE_DRIFT",
      "Die übernommene CardSpec entspricht nicht mehr der freigegebenen Karte.",
      409,
    );
    if (production.personalImage) {
      assertCurrent();
      const sourceImage = validatePersonalSourceImage(
        production.sourceRepository,
        production.personalImage,
      );
      const mapping = path.join(rootOf(production), "personal-image.csv");
      writeFileSync(
        mapping,
        originalImageMappingCsv({
          printingId: published.printingId,
          setId: published.setId,
          collectorNumber: published.collectorNumber,
          side:
            production.artifact.content.kind === "card"
              ? production.artifact.content.side
              : "",
          title:
            production.artifact.content.kind === "card"
              ? production.artifact.content.texts.en.title
              : "",
          sourcePath: sourceImage,
          sha256: production.personalImage.sha256,
        }),
        "utf8",
      );
      progress(
        "Hinterlege das gebundene Originalbild in der persönlichen Collection.",
      );
      const args = [
        "exec",
        "tsx",
        path.join(
          production.runtimeRepository,
          "studio/app/scripts/import-personal-image.ts",
        ),
        production.sourceRepository,
        mapping,
        published.printingId,
      ];
      await runProductionCommand(
        process.platform === "win32" ? "powershell.exe" : "corepack",
        process.platform === "win32"
          ? [
              "-NoProfile",
              "-Command",
              `& corepack pnpm ${args.map(quoted).join(" ")}; exit $LASTEXITCODE`,
            ]
          : ["pnpm", ...args],
        production.sourceRepository,
        path.join(rootOf(production), "personal-image.log"),
        signal,
      );
      unlinkSync(mapping);
      assertCurrent();
    }
    if (!production.sharedWorkspace && !production.workerSlot) {
      const record = path.join(rootOf(production), "job.json");
      atomicJson(record, {
        ...JSON.parse(readFileSync(record, "utf8")),
        integratedCommit: git(production.sourceRepository, [
          "rev-parse",
          "HEAD",
        ]).trim(),
      });
    }
  } else if (production.stage === "illustration") {
    assertCurrent();
    if (studioAssetWorkspace(production.sourceRepository).mode === "draft") {
      files = await withProductionSource(
        production.sourceRepository,
        async () => {
          signal.throwIfAborted();
          assertCurrent();
          return publishArt(production);
        },
        sourceWait,
      );
    } else if (production.parallel || production.workerSlot) {
      selectedArt(production);
      files = await withProductionSource(
        production.sourceRepository,
        async () => {
          signal.throwIfAborted();
          assertCurrent();
          const target = {
            ...production,
            workspace: production.sourceRepository,
            sharedWorkspace: true as const,
          };
          prepareSharedStage(target, basic.approval!.decisionHash!);
          publishArt(production);
          const changed = publishArt(target);
          output.productionEvidence = {
            stage: "illustration",
            artifactHash: production.artifact.hash,
            approvalHash: basic.approval!.decisionHash!,
            files: changed,
          };
          commitSharedStage(target, output);
          return changed;
        },
        sourceWait,
      );
    } else files = publishArt(production);
  } else if (production.privateLayout) {
    ({ files, faces } = await withProductionSource(
      production.sourceRepository,
      async () => {
        signal.throwIfAborted();
        assertCurrent();
        checkLayout(production);
        const target = production.workspace;
        const jobFile = path.join(production.jobDirectory, "job.json");
        const job = JSON.parse(readFileSync(jobFile, "utf8"));
        const head = git(production.sourceRepository, [
          "rev-parse",
          "HEAD",
        ]).trim();
        ensure(
          !git(production.sourceRepository, ["status", "--porcelain"]).trim() &&
            job.base === git(target, ["rev-parse", "HEAD"]).trim(),
          "PRODUCTION_LAYOUT_CHANGED",
          "Ungeklärte Änderungen vor Layoutübernahme.",
          409,
        );
        if (job.base !== head) {
          const catalog = readAuthoringCatalog(production.sourceRepository);
          ensure(
            !git(target, [
              "diff",
              "--name-only",
              job.base,
              head,
              "--",
              authoringCatalogPath,
              ...renderingSourcePaths(catalog),
            ]).trim(),
            "PRODUCTION_LAYOUT_CHANGED",
            "Renderquellen seit der Layoutprüfung geändert.",
            409,
          );
          await gitAsync(target, ["merge", "--ff-only", head]);
          job.base = head;
          job.layoutBaseTree = head;
          atomicJson(jobFile, job);
        }
        const result = await publishFaces(
          { ...production, sourceRepository: target },
          assertCurrent,
          production.sourceRepository,
        );
        signal.throwIfAborted();
        assertCurrent();
        output.productionEvidence = {
          stage: "layout",
          artifactHash: production.artifact.hash,
          approvalHash: basic.approval!.decisionHash!,
          ...result,
        };
        publishWorker(production, output, workerTree(production));
        publishPreviews(production);
        return result;
      },
      sourceWait,
    ));
  } else {
    assertCurrent();
    ({ files, faces } = production.sharedWorkspace
      ? await publishFaces(production, assertCurrent)
      : await withProductionSource(
          production.sourceRepository,
          () => publishFaces(production, assertCurrent),
          sourceWait,
        ));
  }
  return {
    stage: production.stage,
    artifactHash: production.artifact.hash,
    approvalHash: basic.approval!.decisionHash!,
    files,
    ...(faces ? { faces } : {}),
    ...(sourceIntegration ? { sourceIntegration } : {}),
  };
}

export function cleanupProduction(
  production: CardProduction,
  sessionId: string,
): void {
  ensure(
    path.basename(production.workspace) === `studio-production-${sessionId}` &&
      production.workspace !== production.sourceRepository &&
      production.workspace !== production.runtimeRepository,
    "PRODUCTION_CLEANUP_PATH",
    "Produktionscheckout ist nicht eindeutig gebunden.",
    409,
  );
  const record = JSON.parse(
    readFileSync(path.join(rootOf(production), "job.json"), "utf8"),
  );
  ensure(
    record.integratedCommit,
    "PRODUCTION_CLEANUP_BINDING",
    "Integrierter Codestand für die Bereinigung fehlt.",
    409,
  );
  git(production.sourceRepository, [
    "merge-base",
    "--is-ancestor",
    record.integratedCommit,
    "HEAD",
  ]);
  if (!existsSync(production.workspace)) return;
  ensure(
    git(production.workspace, ["branch", "--show-current"]).trim() ===
      `codex/studio-production-${sessionId}`,
    "PRODUCTION_CLEANUP_OWNER",
    "Checkout gehört nicht zu diesem Produktionsauftrag.",
    409,
  );
  for (const [relative, target] of productionDependencyLinks(
    production,
  ).reverse()) {
    const file = path.join(production.workspace, relative!);
    if (existsSync(file) && lstatSync(file).isSymbolicLink()) {
      ensure(
        realpathSync(file) === realpathSync(target!),
        "PRODUCTION_CLEANUP_LINK",
        "Abhängigkeiten-Verknüpfung wurde verändert.",
        409,
      );
      unlinkSync(file);
    }
  }
  git(production.sourceRepository, [
    "worktree",
    "remove",
    "--force",
    production.workspace,
  ]);
  git(production.sourceRepository, [
    "branch",
    "-D",
    `codex/studio-production-${sessionId}`,
  ]);
}
