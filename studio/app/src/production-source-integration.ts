import { execFile } from "node:child_process";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  copyFileSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { format } from "prettier";
import {
  generators,
  mergeAiSupportScenarios,
} from "./production-code-rebase.ts";
import type { CardProduction } from "./production-contract.ts";
import { ensure, StudioError } from "./validation.ts";
import { productionJobDirectory } from "./paths.ts";

export const sourceIntegrationPath =
  "data/local/set-design-studio/source-integration";
const scenarioPath = "data/scenarios/card-support-ai-supported-current.json";
const sourceRoots = [
  "apps",
  "packages",
  "scripts",
  "tests",
  "config",
  "data/ai",
  "data/scenarios",
];

export type SourceIntegrationContext = {
  relativeWorkspace: string;
  sourceHead: string;
  sourceTree: string;
  authoredTree: string;
  files: string[];
  conflictFiles: string[];
};
type IntegrationRecord = SourceIntegrationContext & {
  workspace: string;
  sourceRepository: string;
};
export type SourceIntegrationProof = {
  sourceHead: string;
  sourceTree: string;
  verifiedTree: string;
  resolvedFiles: string[];
  publication?: {
    sourceHead: string;
    commitTree: string;
    carriedForwardPaths: string[];
  };
};
type Dependencies = {
  prepare(production: CardProduction): void;
  remove(production: CardProduction): void;
};
const recordPath = (production: CardProduction) =>
  path.join(productionJobDirectory(production), "source-integration.json");
const candidatePath = (production: CardProduction) =>
  path.join(production.workspace, sourceIntegrationPath);

async function gitResult(
  repository: string,
  args: string[],
  index?: string,
  workTree?: string,
  input?: string,
) {
  return new Promise<{ code: number; stdout: string; stderr: string }>(
    (resolve, reject) => {
      const child = execFile(
        "git",
        args,
        {
          cwd: repository,
          env: {
            ...process.env,
            ...(index ? { GIT_INDEX_FILE: index } : {}),
            ...(workTree ? { GIT_WORK_TREE: workTree } : {}),
          },
          encoding: "utf8",
          windowsHide: true,
          maxBuffer: 32_000_000,
        },
        (error, stdout, stderr) => {
          const code = error ? error.code : 0;
          if (typeof code !== "number") reject(error);
          else resolve({ code, stdout, stderr });
        },
      );
      child.stdin!.on("error", reject);
      child.stdin!.end(input);
    },
  );
}
async function git(
  repository: string,
  args: string[],
  index?: string,
  workTree?: string,
  input?: string,
) {
  const result = await gitResult(repository, args, index, workTree, input);
  if (result.code !== 0)
    throw new StudioError(
      "PRODUCTION_INTEGRATION_GIT_FAILED",
      `${args.slice(0, 3).join(" ")}: ${result.stderr}`,
      409,
    );
  return result.stdout;
}

async function mergeSourceTrees(
  repository: string,
  baseTree: string,
  currentTree: string,
  authoredTree: string,
): Promise<{ tree: string; conflicts: string[] }> {
  const commit = (tree: string, parent?: string) =>
    git(repository, [
      "-c",
      "user.name=NETGRID integration",
      "-c",
      "user.email=integration@netgrid.invalid",
      "commit-tree",
      tree,
      ...(parent ? ["-p", parent] : []),
      "-m",
      "Private source integration",
    ]).then((value) => value.trim());
  const base = await commit(baseTree);
  const current = await commit(currentTree, base);
  const authored = await commit(authoredTree, base);
  const result = await gitResult(repository, [
    "merge-tree",
    "--write-tree",
    "--name-only",
    "--no-messages",
    `--merge-base=${base}`,
    current,
    authored,
  ]);
  const [tree, ...conflicts] = result.stdout
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  ensure(
    (result.code === 0 || result.code === 1) &&
      /^[a-f0-9]{40,64}$/.test(tree ?? ""),
    "PRODUCTION_SOURCE_MERGE_FAILED",
    result.stderr,
    409,
  );
  return { tree: tree!, conflicts };
}

async function updateIntegrationTree(
  repository: string,
  workspace: string,
  before: string,
  after: string,
  index: string,
): Promise<void> {
  const changed = (
    await git(repository, [
      "diff",
      "--no-renames",
      "--name-only",
      "-z",
      before,
      after,
    ])
  )
    .split("\0")
    .filter(Boolean);
  const present = new Set(
    (changed.length
      ? await git(repository, [
          "ls-tree",
          "-r",
          "--name-only",
          "-z",
          after,
          "--",
          ...changed,
        ])
      : ""
    )
      .split("\0")
      .filter(Boolean),
  );
  for (const file of changed) {
    const target = path.resolve(workspace, file);
    ensure(
      target.startsWith(path.resolve(workspace) + path.sep),
      "PRODUCTION_CLEANUP_PATH",
      "Integrationspfad außerhalb der Arbeitskopie.",
      409,
    );
    if (!present.has(file) && existsSync(target)) unlinkSync(target);
  }
  await git(repository, ["read-tree", after], index);
  if (present.size)
    await git(
      repository,
      [
        "checkout-index",
        "--force",
        "--stdin",
        "-z",
        `--prefix=${workspace.replaceAll("\\", "/")}/`,
      ],
      index,
      undefined,
      [...present].join("\0") + "\0",
    );
}

/** Includes the actual executable working sources, without staging them in the
 * user's index. Card-owned documentation is captured with the same snapshot. */
export async function captureWorkingSource(
  production: CardProduction,
  head: string,
  index: string,
  files: string[],
): Promise<string> {
  return captureSourceTree(
    production,
    head,
    index,
    files,
    production.sourceRepository,
  );
}
async function captureSourceTree(
  production: CardProduction,
  head: string,
  index: string,
  files: string[],
  directory: string,
): Promise<string> {
  const repository = production.sourceRepository;
  await git(repository, ["read-tree", head], index);
  const known = (
    await git(
      repository,
      ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
      index,
      directory,
    )
  )
    .split("\0")
    .filter(Boolean);
  const tracked = new Set(known);
  const roots = [
    ...new Set([
      ...sourceRoots.filter((file) => existsSync(path.join(directory, file))),
      ...known.filter((file) => !file.includes("/")),
      ...known.filter(
        (file) =>
          file.startsWith("data/card-assets/") && file.endsWith(".json"),
      ),
      ...files.filter(
        (file) => tracked.has(file) || existsSync(path.join(directory, file)),
      ),
    ]),
  ];
  if (roots.length)
    await git(repository, ["add", "-A", "--", ...roots], index, directory);
  return (await git(repository, ["write-tree"], index)).trim();
}

export function sourceIntegrationContext(
  production: CardProduction,
): SourceIntegrationContext | undefined {
  if (!existsSync(recordPath(production))) return undefined;
  const record = JSON.parse(
    readFileSync(recordPath(production), "utf8"),
  ) as IntegrationRecord;
  ensure(
    record.workspace === path.resolve(production.workspace) &&
      record.sourceRepository === path.resolve(production.sourceRepository) &&
      record.relativeWorkspace === sourceIntegrationPath &&
      [record.sourceHead, record.sourceTree, record.authoredTree].every(
        (value) => typeof value === "string" && /^[a-f0-9]{40,64}$/.test(value),
      ) &&
      Array.isArray(record.files) &&
      Array.isArray(record.conflictFiles),
    "PRODUCTION_SOURCE_INTEGRATION_INVALID",
    "Die gespeicherte Zusammenführung gehört nicht zur gebundenen Arbeitskopie.",
    409,
  );
  return {
    relativeWorkspace: record.relativeWorkspace,
    sourceHead: record.sourceHead,
    sourceTree: record.sourceTree,
    authoredTree: record.authoredTree,
    files: record.files,
    conflictFiles: record.conflictFiles,
  };
}

function save(production: CardProduction, context: SourceIntegrationContext) {
  const file = recordPath(production);
  writeFileSync(
    file + ".tmp",
    JSON.stringify(
      {
        ...context,
        workspace: path.resolve(production.workspace),
        sourceRepository: path.resolve(production.sourceRepository),
      },
      null,
      2,
    ) + "\n",
  );
  renameSync(file + ".tmp", file);
}

/** Git-based gates must enumerate this copy, including new card sources.
 * Its private index and refs never change the user's repository. Tests that
 * create their own repositories inherit no overriding Git environment. */
export async function prepareIntegrationRepository(
  production: CardProduction,
  context: SourceIntegrationContext,
  verifiedTree?: string,
): Promise<void> {
  const workspace = candidatePath(production);
  const destination = path.join(workspace, ".git");
  const creating = !existsSync(destination);
  const staging = creating
    ? mkdtempSync(
        path.join(productionJobDirectory(production), "verification-git-"),
      )
    : destination;
  const repository = production.sourceRepository;
  ensure(
    path.dirname(path.resolve(staging)) ===
      path.resolve(creating ? productionJobDirectory(production) : workspace),
    "PRODUCTION_CLEANUP_PATH",
    "Private Git-Metadaten liegen außerhalb des Produktionsauftrags.",
    409,
  );
  try {
    if (creating) await git(repository, ["init", "--bare", "--quiet", staging]);
    else
      ensure(
        path.resolve(
          (await git(workspace, ["rev-parse", "--show-toplevel"])).trim(),
        ) === path.resolve(workspace),
        "PRODUCTION_SOURCE_INTEGRATION_GIT_INVALID",
        "Die Git-Metadaten der Prüfkopie verweisen auf eine andere Arbeitskopie.",
        409,
      );
    const common = path.resolve(
      repository,
      (await git(repository, ["rev-parse", "--git-common-dir"])).trim(),
    );
    mkdirSync(path.join(staging, "objects/info"), { recursive: true });
    writeFileSync(
      path.join(staging, "objects/info/alternates"),
      path.join(common, "objects").replaceAll("\\", "/") + "\n",
    );
    const argumentsForCopy = ["--git-dir", staging, "--work-tree", workspace];
    await git(repository, [
      ...argumentsForCopy,
      "config",
      "core.bare",
      "false",
    ]);
    await git(repository, [
      ...argumentsForCopy,
      "config",
      "core.worktree",
      workspace,
    ]);
    await git(repository, [
      ...argumentsForCopy,
      "config",
      "core.longpaths",
      "true",
    ]);
    const base = (
      await git(repository, [
        "-c",
        "user.name=NETGRID integration",
        "-c",
        "user.email=integration@netgrid.invalid",
        ...argumentsForCopy,
        "commit-tree",
        context.sourceTree,
        "-p",
        context.sourceHead,
        "-m",
        "Private integration verification basis",
      ])
    ).trim();
    await git(repository, [...argumentsForCopy, "update-ref", "HEAD", base]);
    await git(repository, [
      ...argumentsForCopy,
      "read-tree",
      verifiedTree ?? context.sourceTree,
    ]);
    if (!verifiedTree)
      await git(repository, [...argumentsForCopy, "add", "--all"]);
    if (creating) renameSync(staging, destination);
  } finally {
    if (creating && existsSync(staging)) await rm(staging, { recursive: true });
  }
}

/** Activity bookkeeping is independent of the tested card. Carry its exact
 * new HEAD/index baseline forward; all other staged entries remain identical. */
export async function carryConcurrentTaskProgress(
  production: CardProduction,
  files: string[],
  basis: { head: string; tree: string; indexSignature: string },
  headPatch: string,
  indexes: { head: string; staged: string; source: string },
  proof?: SourceIntegrationProof,
): Promise<typeof basis> {
  const repository = production.sourceRepository;
  const head = (await git(repository, ["rev-parse", "HEAD"])).trim();
  if (head === basis.head) return basis;
  const changed = (
    await git(repository, [
      "diff",
      "--no-renames",
      "--name-only",
      "-z",
      basis.head,
      head,
    ])
  )
    .split("\0")
    .filter(Boolean);
  ensure(
    changed.every(
      (file) => file.startsWith("docs/activities/") && !files.includes(file),
    ),
    "PRODUCTION_SOURCE_HEAD_CHANGED",
    `Quellcommit während der Prüfung außerhalb unabhängiger Activities geändert: ${changed.join(", ")}.`,
    409,
  );
  const signature = await git(repository, ["ls-files", "--stage", "-v", "-z"]);
  const changedPaths = new Set(changed);
  const entries = (value: string) => value.split("\0").filter(Boolean);
  const unchanged = (value: string) =>
    entries(value)
      .filter(
        (entry) => !changedPaths.has(entry.slice(entry.indexOf("\t") + 1)),
      )
      .join("\0");
  const indexEntries = (value: string) =>
    new Map(
      entries(value).map((entry) => [
        entry.slice(entry.indexOf("\t") + 1),
        entry,
      ]),
    );
  const treeEntries = async (tree: string) =>
    new Map(
      (changed.length
        ? await git(repository, ["ls-tree", "-r", "-z", tree, "--", ...changed])
        : ""
      )
        .split("\0")
        .filter(Boolean)
        .map((entry) => {
          const tab = entry.indexOf("\t"),
            file = entry.slice(tab + 1);
          const [mode, , blob] = entry.slice(0, tab).split(" ");
          return [file, `H ${mode} ${blob} 0\t${file}`];
        }),
    );
  const [beforeTree, afterTree] = await Promise.all([
    treeEntries(basis.head),
    treeEntries(head),
  ]);
  const beforeIndex = indexEntries(basis.indexSignature),
    afterIndex = indexEntries(signature);
  ensure(
    unchanged(basis.indexSignature) === unchanged(signature) &&
      changed.every(
        (file) =>
          beforeIndex.get(file) === beforeTree.get(file) &&
          afterIndex.get(file) === afterTree.get(file),
      ),
    "PRODUCTION_INTEGRATION_BUSY",
    "Vorgemerkte Inhalte oder Indexflags wurden zusätzlich zum unabhängigen Activity-Commit verändert.",
    409,
  );
  copyFileSync(indexes.source, indexes.staged);
  await git(repository, ["read-tree", head], indexes.head);
  if (headPatch) {
    await git(
      repository,
      ["apply", "--cached", "--3way", "-"],
      indexes.head,
      undefined,
      headPatch,
    );
    await git(
      repository,
      ["apply", "--cached", "--3way", "-"],
      indexes.staged,
      undefined,
      headPatch,
    );
  }
  const tree = (await git(repository, ["write-tree"], indexes.head)).trim();
  if (proof)
    proof.publication = {
      sourceHead: head,
      commitTree: tree,
      carriedForwardPaths: changed,
    };
  return { head, tree, indexSignature: signature };
}

/** Merge only authored sources; generated registries are derived from the
 * combined sources. A real conflict remains in a private candidate, never in
 * the main checkout. A new bound attempt receives that candidate explicitly. */
export async function prepareWorkingIntegration(
  production: CardProduction,
  files: string[],
  head: string,
  authoredTree: string,
  sourceTree: string,
  index: string,
  dependencies: Dependencies,
  validate?: (
    candidate: CardProduction,
    proof: SourceIntegrationProof,
  ) => Promise<void>,
): Promise<{
  tree: string;
  production: CardProduction;
  proof: SourceIntegrationProof;
}> {
  const repository = production.sourceRepository;
  const workspace = candidatePath(production);
  const candidate = { ...production, workspace };
  const derived = new Set(generators.flatMap((g) => g.outputs));
  const canonical = files.filter(
    (file) => !derived.has(file) && file !== scenarioPath,
  );
  const selected = generators.filter((g) =>
    g.outputs.some((file) => files.includes(file)),
  );
  const treeEntries = async (tree: string, paths = canonical) =>
    new Map(
      (paths.length
        ? await git(repository, ["ls-tree", "-r", "-z", tree, "--", ...paths])
        : ""
      )
        .split("\0")
        .filter(Boolean)
        .map((entry) => {
          const tab = entry.indexOf("\t");
          return [entry.slice(tab + 1), entry.slice(0, tab)] as const;
        }),
    );
  const previous = sourceIntegrationContext(production);
  let context: SourceIntegrationContext;
  if (previous) {
    ensure(
      existsSync(workspace),
      "PRODUCTION_SOURCE_INTEGRATION_MISSING",
      "Die gebundene Integrationsarbeitskopie fehlt.",
      409,
    );
    context = previous;
    if (
      previous.sourceHead !== head ||
      previous.sourceTree !== sourceTree ||
      previous.authoredTree !== authoredTree
    ) {
      const outputs = selected.flatMap((g) => g.outputs);
      const owned = [...new Set([...previous.files, ...files, ...outputs])];
      await git(repository, ["read-tree", previous.sourceTree], index);
      const previousEntries = await treeEntries(previous.sourceTree, owned);
      const present = owned.filter(
        (file) =>
          previousEntries.has(file) || existsSync(path.join(workspace, file)),
      );
      if (present.length)
        await git(
          repository,
          ["add", "-A", "--", ...present],
          index,
          workspace,
        );
      ensure(
        !(
          await git(repository, ["diff", "--name-only"], index, workspace)
        ).trim() &&
          !(
            await git(
              repository,
              ["ls-files", "--others", "--exclude-standard"],
              index,
              workspace,
            )
          ).trim(),
        "PRODUCTION_SOURCE_INTEGRATION_SCOPE",
        "Die gespeicherte Integrationsarbeitskopie enthält weitere geänderte Quellen und wird nicht überschrieben.",
        409,
      );
      const resolvedTree = (
        await git(repository, ["write-tree"], index)
      ).trim();
      const normalize = async (tree: string) => {
        await git(repository, ["read-tree", tree], index);
        // These are pure index trees, not a worktree reset. Refreshing stat
        // data here would scan the unrelated main checkout on every merge.
        await git(
          repository,
          [
            "reset",
            "--no-refresh",
            "--quiet",
            previous.sourceTree,
            "--",
            ...derived,
            scenarioPath,
          ],
          index,
        );
        return (await git(repository, ["write-tree"], index)).trim();
      };
      const resolved = await normalize(resolvedTree);
      const oldAuthor = await normalize(previous.authoredTree);
      const newAuthor = await normalize(authoredTree);
      const oldHead = await normalize(previous.sourceHead);
      const newHead = await normalize(head);
      const rebased = await mergeSourceTrees(
        repository,
        oldHead,
        newHead,
        oldAuthor,
      );
      ensure(
        rebased.conflicts.length === 0,
        "PRODUCTION_SOURCE_INTEGRATION_CHANGED",
        `Autorenänderungen benötigen eine neue gebundene Zusammenführung: ${rebased.conflicts.join(", ")}.`,
        409,
      );
      const [expectedAuthor, actualAuthor] = await Promise.all([
        treeEntries(rebased.tree),
        treeEntries(newAuthor),
      ]);
      const changedAuthor = canonical.filter(
        (file) => expectedAuthor.get(file) !== actualAuthor.get(file),
      );
      if (changedAuthor.length) {
        const patch = await git(repository, [
          "diff",
          "--binary",
          rebased.tree,
          newAuthor,
          "--",
          ...changedAuthor,
        ]);
        await git(repository, ["read-tree", resolved], index);
        const represented = await gitResult(
          repository,
          ["apply", "--cached", "--reverse", "--check", "-"],
          index,
          undefined,
          patch,
        );
        ensure(
          represented.code === 0,
          "PRODUCTION_SOURCE_INTEGRATION_CHANGED",
          `Neue Autorenänderungen fehlen in der gebundenen Auflösung: ${changedAuthor.join(", ")}.`,
          409,
        );
      }
      const scenarios = files.includes(scenarioPath)
        ? await (async () => {
            const inputs = await Promise.all(
              [
                previous.authoredTree,
                authoredTree,
                resolvedTree,
                previous.sourceTree,
                sourceTree,
              ].map(async (tree) =>
                JSON.parse(
                  await git(repository, ["show", `${tree}:${scenarioPath}`]),
                ),
              ),
            );
            return mergeAiSupportScenarios(
              inputs[3],
              inputs[4],
              mergeAiSupportScenarios(inputs[0], inputs[1], inputs[2]),
            );
          })()
        : undefined;
      const merged = await mergeSourceTrees(
        repository,
        await normalize(previous.sourceTree),
        await normalize(sourceTree),
        resolved,
      );
      await git(repository, ["read-tree", merged.tree], index);
      await git(
        repository,
        [
          "reset",
          "--no-refresh",
          "--quiet",
          sourceTree,
          "--",
          ...derived,
          scenarioPath,
        ],
        index,
      );
      merged.tree = (await git(repository, ["write-tree"], index)).trim();
      const delta = (
        await git(repository, ["diff", "--name-only", sourceTree, merged.tree])
      )
        .trim()
        .split(/\r?\n/)
        .filter(Boolean);
      ensure(
        delta.every(
          (file) =>
            files.includes(file) || derived.has(file) || file === scenarioPath,
        ),
        "PRODUCTION_SOURCE_INTEGRATION_SCOPE",
        "Die erneute Zusammenführung würde Quellen außerhalb des Kartenauftrags verändern.",
        409,
      );
      await updateIntegrationTree(
        repository,
        workspace,
        resolvedTree,
        merged.tree,
        index,
      );
      if (scenarios)
        writeFileSync(
          path.join(workspace, scenarioPath),
          await format(JSON.stringify(scenarios), { parser: "json" }),
        );
      context = {
        ...previous,
        sourceHead: head,
        sourceTree,
        authoredTree,
        files,
        conflictFiles: [
          ...new Set([...previous.conflictFiles, ...merged.conflicts]),
        ].filter((file) => files.includes(file)),
      };
      save(production, context);
    }
    ensure(
      JSON.stringify(context.files) === JSON.stringify(files),
      "PRODUCTION_SOURCE_INTEGRATION_CHANGED",
      "Die Dateimenge der Kartenumsetzung hat sich geändert.",
      409,
    );
    await git(repository, ["read-tree", sourceTree], index);
    if (files.length)
      await git(repository, ["add", "-A", "--", ...files], index, workspace);
  } else {
    ensure(
      !existsSync(workspace),
      "PRODUCTION_SOURCE_INTEGRATION_UNBOUND",
      "Eine Integrationsarbeitskopie ohne Quellenbindung ist vorhanden.",
      409,
    );
    context = {
      relativeWorkspace: sourceIntegrationPath,
      sourceHead: head,
      sourceTree,
      authoredTree,
      files,
      conflictFiles: [],
    };
    await git(repository, ["read-tree", sourceTree], index);
    const [existing, authored] = await Promise.all([
      treeEntries(sourceTree),
      treeEntries(authoredTree),
    ]);
    const pending = canonical.filter(
      (file) => existing.get(file) !== authored.get(file),
    );
    const patch = pending.length
      ? await git(repository, [
          "diff",
          "--binary",
          head,
          authoredTree,
          "--",
          ...pending,
        ])
      : "";
    if (patch.trim()) {
      const merged = await gitResult(
        repository,
        ["apply", "--cached", "--3way", "-"],
        index,
        undefined,
        patch,
      );
      const conflicts = (
        await git(repository, ["ls-files", "--unmerged", "-z"], index)
      )
        .split("\0")
        .filter(Boolean);
      context.conflictFiles = [
        ...new Set(
          conflicts.map((entry) => entry.slice(entry.indexOf("\t") + 1)),
        ),
      ];
      ensure(
        merged.code === 0 ||
          (merged.code === 1 && context.conflictFiles.length > 0),
        "PRODUCTION_SOURCE_MERGE_FAILED",
        merged.stderr,
        409,
      );
    }
    mkdirSync(workspace, { recursive: true });
    const entries = (
      await git(repository, ["ls-files", "--stage", "-z"], index)
    )
      .split("\0")
      .filter(Boolean);
    const clean = entries
      .filter((entry) => entry.slice(0, entry.indexOf("\t")).endsWith(" 0"))
      .map((entry) => entry.slice(entry.indexOf("\t") + 1));
    if (clean.length)
      await git(
        repository,
        [
          "checkout-index",
          "--stdin",
          "-z",
          `--prefix=${workspace.replaceAll("\\", "/")}/`,
        ],
        index,
        undefined,
        clean.join("\0") + "\0",
      );
    if (context.conflictFiles.length)
      await git(
        repository,
        ["checkout", "--conflict=diff3", "--", ...context.conflictFiles],
        index,
        workspace,
      );
    if (files.includes(scenarioPath)) {
      const inputs = await Promise.all(
        [head, sourceTree, authoredTree].map((tree) =>
          git(repository, ["show", `${tree}:${scenarioPath}`]),
        ),
      );
      const merged = mergeAiSupportScenarios(
        ...(inputs.map((value) => JSON.parse(value)) as [
          unknown,
          unknown,
          unknown,
        ]),
      );
      writeFileSync(
        path.join(workspace, scenarioPath),
        await format(JSON.stringify(merged), { parser: "json" }),
      );
    }
    save(production, context);
  }
  const unresolved = context.conflictFiles.filter(
    (file) =>
      existsSync(path.join(workspace, file)) &&
      /^(?:<<<<<<< |\|\|\|\|\|\|\| |=======\s*$|>>>>>>> )/m.test(
        readFileSync(path.join(workspace, file), "utf8"),
      ),
  );
  await prepareIntegrationRepository(production, context);
  dependencies.prepare(candidate);
  ensure(
    unresolved.length === 0,
    "PRODUCTION_SOURCE_CONFLICT",
    `Die Karte ist noch nicht übernommen. Löse die markierten Konflikte in der gebundenen separaten Arbeitskopie ${sourceIntegrationPath}: ${unresolved.join(", ")}. Beide Änderungsabsichten erhalten und die ursprüngliche Kartenumsetzung unverändert lassen. Notwendige Zusammenführungsfixes sind auch in den weiteren bereits gebundenen sourceIntegration.files beauftragt. Die nächste ausdrücklich gebundene Wiederaufnahme erhält diese Arbeitsgrundlage in basicDesign.production.sourceIntegration.`,
    409,
  );
  if (files.length)
    await git(repository, ["add", "-A", "--", ...files], index, workspace);
  for (const generator of selected) {
    await new Promise<void>((resolve, reject) =>
      execFile(
        process.execPath,
        generator.args,
        { cwd: workspace, windowsHide: true, maxBuffer: 32_000_000 },
        (error, _stdout, stderr) => {
          if (error)
            reject(
              new StudioError(
                "PRODUCTION_WORKING_DERIVATION_FAILED",
                `Registererzeugung in ${sourceIntegrationPath}: ${generator.args.join(" ")}\n${stderr}`,
                422,
              ),
            );
          else resolve();
        },
      ),
    );
  }
  const outputs = selected.flatMap((g) => g.outputs);
  if (outputs.length)
    await git(repository, ["add", "-A", "--", ...outputs], index, workspace);
  const tree = await captureSourceTree(
    production,
    sourceTree,
    index,
    files,
    workspace,
  );
  const outside = (
    await git(repository, ["diff", "--name-only"], index, workspace)
  ).trim();
  const untracked = (
    await git(
      repository,
      ["ls-files", "--others", "--exclude-standard"],
      index,
      workspace,
    )
  ).trim();
  ensure(
    !outside && !untracked,
    "PRODUCTION_SOURCE_INTEGRATION_SCOPE",
    `Die Integrationsarbeitskopie enthält weitere geänderte Quellen: ${outside}\n${untracked}`,
    409,
  );
  const changed = (
    await git(repository, ["diff", "--name-only", sourceTree, tree])
  )
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);
  ensure(
    changed.every((file) => files.includes(file) || outputs.includes(file)),
    "PRODUCTION_SOURCE_INTEGRATION_SCOPE",
    "Die Integrationsauflösung hat andere Quellen geändert.",
    409,
  );
  const proof = {
    sourceHead: head,
    sourceTree,
    verifiedTree: tree,
    resolvedFiles: context.conflictFiles,
  };
  await prepareIntegrationRepository(production, context, tree);
  if (validate) {
    await validate(candidate, proof);
    ensure(
      (await captureSourceTree(
        production,
        sourceTree,
        index,
        files,
        workspace,
      )) === tree &&
        !(
          await git(repository, ["diff", "--name-only"], index, workspace)
        ).trim() &&
        !(
          await git(
            repository,
            ["ls-files", "--others", "--exclude-standard"],
            index,
            workspace,
          )
        ).trim(),
      "PRODUCTION_WORKING_SOURCE_CHANGED",
      "Die Quellen der Integrationsarbeitskopie wurden während ihrer Prüfung geändert.",
      409,
    );
  }
  return { tree, production: candidate, proof };
}

export async function cleanupWorkingIntegration(
  production: CardProduction,
  dependencies: Dependencies,
): Promise<void> {
  const workspace = candidatePath(production);
  ensure(
    path.relative(production.workspace, workspace).replaceAll("\\", "/") ===
      sourceIntegrationPath,
    "PRODUCTION_CLEANUP_PATH",
    "Integrationsarbeitskopie liegt außerhalb des gebundenen Checkouts.",
    409,
  );
  if (existsSync(workspace)) {
    dependencies.remove({ ...production, workspace });
    await rm(workspace, { recursive: true });
  }
  if (existsSync(recordPath(production))) unlinkSync(recordPath(production));
}
