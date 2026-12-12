import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { promisify } from "node:util";
import { mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { format } from "prettier";
import type { CardProduction } from "./production-contract.ts";
import { ensure } from "./validation.ts";
import { productionJobDirectory } from "./paths.ts";

const execFileAsync = promisify(execFile);
const scenarioPath = "data/scenarios/card-support-ai-supported-current.json";
export function mergeAiSupportScenarios(
  base: unknown,
  current: unknown,
  authored: unknown,
  location = "scenarioPack",
): unknown {
  if (isDeepStrictEqual(current, authored) || isDeepStrictEqual(base, authored))
    return current;
  if (isDeepStrictEqual(base, current)) return authored;
  const conflict = () =>
    ensure(
      false,
      "PRODUCTION_SCENARIO_CONFLICT",
      `Widersprüchliche Szenarioänderung: ${location}.`,
      409,
    );
  if (
    Array.isArray(base) &&
    Array.isArray(current) &&
    Array.isArray(authored)
  ) {
    if (location.endsWith(".coversCards")) {
      for (const list of [base, current, authored])
        ensure(
          list.every((id) => Number.isSafeInteger(id) && id > 0) &&
            new Set(list).size === list.length,
          "PRODUCTION_SCENARIO_CONFLICT",
          `Ungültige Kartenmenge: ${location}.`,
          409,
        );
      return [...new Set([...base, ...current, ...authored])]
        .filter((id) =>
          authored.includes(id) === base.includes(id)
            ? current.includes(id)
            : authored.includes(id),
        )
        .sort((a, b) => a - b);
    }
    if (location === "scenarioPack.scenarios") {
      const maps = [base, current, authored].map((list) => {
        ensure(
          list.every((item) => item && typeof item.id === "string") &&
            new Set(list.map((item) => item.id)).size === list.length,
          "PRODUCTION_SCENARIO_CONFLICT",
          "Szenario-IDs sind nicht eindeutig.",
          409,
        );
        return new Map<string, unknown>(list.map((item) => [item.id, item]));
      });
      return [
        ...new Set([
          ...maps[1]!.keys(),
          ...maps[2]!.keys(),
          ...maps[0]!.keys(),
        ]),
      ]
        .map((id) =>
          mergeAiSupportScenarios(
            maps[0]!.get(id),
            maps[1]!.get(id),
            maps[2]!.get(id),
            location + "." + id,
          ),
        )
        .filter((item) => item !== undefined);
    }
    return conflict();
  }
  if (
    [base, current, authored].every(
      (item) =>
        item !== null && typeof item === "object" && !Array.isArray(item),
    )
  ) {
    const records = [base, current, authored] as Record<string, unknown>[];
    return Object.fromEntries(
      [...new Set(records.flatMap(Object.keys))]
        .map((key) => [
          key,
          mergeAiSupportScenarios(
            records[0]![key],
            records[1]![key],
            records[2]![key],
            location + "." + key,
          ),
        ])
        .filter(([, value]) => value !== undefined),
    );
  }
  return conflict();
}
const pendingIntegrations = new Map<string, Promise<void>>();
export type ProductionSourceWait = (waiting: boolean) => void;
export async function withProductionSource<T>(
  repository: string,
  work: () => Promise<T>,
  sourceWait?: ProductionSourceWait,
): Promise<T> {
  const key = path.resolve(repository);
  const pending = pendingIntegrations.get(key);
  const previous = pending ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.then(() => next);
  pendingIntegrations.set(key, queued);
  try {
    if (pending && sourceWait) {
      sourceWait(true);
      try {
        await previous;
      } finally {
        sourceWait(false);
      }
    } else await previous;
    return await work();
  } finally {
    release();
    await queued;
    if (pendingIntegrations.get(key) === queued)
      pendingIntegrations.delete(key);
  }
}
const ruleIndex = "docs/architecture/card-rules/README.md";
// Only commute two self-contained new list entries at the same boundary.
// Never rewrite an existing entry, resolve rule prose or choose a side.
export function mergeRuleIndex(
  base: string,
  current: string,
  authored: string,
) {
  const before = base.split("\n");
  const section = before.indexOf("Aktuelle gemeinsame Mechaniken:");
  const end = before.indexOf("## Enthaltene Artefakte", section + 1);
  if (section < 0 || end < 0) return null;
  const insertion = (text: string) => {
    const after = text.split("\n");
    const count = after.length - before.length;
    const at = before.findIndex((line, i) => line !== after[i]);
    if (
      count <= 0 ||
      at <= section ||
      at > end ||
      !/^(?:$|- \[|## )/.test(before[at]!) ||
      after.slice(at + count).join("\n") !== before.slice(at).join("\n")
    )
      return null;
    const added = after.slice(at, at + count);
    const match = /^- \[([^\[\]]+)\]\(([a-z0-9-]+\.md)\):(?: .*)?$/.exec(
      added[0]!,
    );
    if (
      !match ||
      added.slice(1).some((line) => line !== "" && !/^  \S/.test(line)) ||
      added.join("\n").includes("<<<<<<<") ||
      base.includes("](" + match[2] + ")") ||
      base.includes("[" + match[1] + "]")
    )
      return null;
    return { at, added, title: match[1]!, target: match[2]! };
  };
  const a = insertion(current),
    b = insertion(authored);
  if (!a || !b || a.at !== b.at || a.title === b.title || a.target === b.target)
    return null;
  before.splice(a.at, 0, ...a.added, ...b.added);
  return { body: before.join("\n"), targets: [a.target, b.target] };
}

export const generators = [
  {
    outputs: [
      "packages/cards/src/generated/card-spec-import-index.ts",
      "packages/shared/src/generated/card-set-metadata.ts",
    ],
    args: ["scripts/generate-card-spec-import-index.mjs", "--write"],
  },
  {
    outputs: ["packages/cards/src/generated/card-capability-ids.ts"],
    args: [
      "--import",
      "tsx",
      "scripts/generate-card-capability-ids.mjs",
      "--write",
    ],
  },
  {
    outputs: ["data/ai/card-spec-ai-hints-generated.json"],
    args: [
      "--import",
      "tsx",
      "scripts/generate-card-spec-ai-hints.mts",
      "--write",
    ],
  },
];

/** Merge authoring sources first; derive registries from the merged sources.
 * Capability slots start from current HEAD so independent cards cannot reuse
 * the same append-only slot. The merged checkout is tested before integration.
 */
export async function rebaseProductionCode(
  production: CardProduction,
  files: string[],
  dependencies: {
    prepare: (production: CardProduction) => void;
    remove: (production: CardProduction) => void;
  },
): Promise<void> {
  const root = productionJobDirectory(production);
  const recordFile = path.join(root, "job.json");
  const job = JSON.parse(readFileSync(recordFile, "utf8"));
  const git = (
    args: string[],
    index?: string,
    workTree?: string,
    input?: string,
    repository = production.workspace,
  ): Promise<string> =>
    new Promise((resolve, reject) => {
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
          maxBuffer: 32_000_000,
          windowsHide: true,
        },
        (error, stdout, stderr) => {
          if (error) reject(Object.assign(error, { stdout, stderr }));
          else resolve(stdout);
        },
      );
      child.stdin!.on("error", reject);
      child.stdin!.end(input);
    });
  const sourceHead = (
    await git(
      ["rev-parse", "HEAD"],
      undefined,
      undefined,
      undefined,
      production.sourceRepository,
    )
  ).trim();
  ensure(
    !job.rebase,
    "PRODUCTION_REBASE_INTERRUPTED",
    "Eine unterbrochene Quellenzusammenführung benötigt die Prüfung ihrer gespeicherten Bäume.",
    409,
  );
  const saved =
    production.workerSlot && production.conflictFiles && job.headMergeConflict;
  const head = saved ? saved.to : sourceHead;
  if (saved) {
    ensure(
      saved.from === job.base &&
        isDeepStrictEqual(saved.files, production.conflictFiles),
      "PRODUCTION_CONFLICT_CHANGED",
      "Die gesicherten Konflikte gehören zu einer anderen Basis.",
      409,
    );
    await git(["merge-base", "--is-ancestor", head, sourceHead]);
  }
  if (head === job.base) return;
  const selected = generators.filter((generator) =>
    generator.outputs.some((file) => files.includes(file)),
  );
  const scratch = mkdtempSync(path.join(root, "code-rebase-"));
  const index = path.join(scratch, "index");
  const checkout = path.join(scratch, "checkout");
  const mergedProduction = { ...production, workspace: checkout };
  const derived = new Set(generators.flatMap((generator) => generator.outputs));
  const scenarioChanged = files.includes(scenarioPath);
  try {
    await git(["read-tree", job.base], index);
    await git(["add", "-A", "--", ...files], index);
    const originalTree = (await git(["write-tree"], index)).trim();
    const scenarioInputs = scenarioChanged
      ? await Promise.all(
          [job.base, head, originalTree].map((tree) =>
            git(["show", `${tree}:${scenarioPath}`]),
          ),
        )
      : [];
    const mergedScenarios = scenarioChanged
      ? await format(
          JSON.stringify(
            mergeAiSupportScenarios(
              ...(scenarioInputs.map((value) => JSON.parse(value)) as [
                unknown,
                unknown,
                unknown,
              ]),
            ),
          ),
          { parser: "json" },
        )
      : null;
    // Merge actual author trees, including renames. Applying individual
    // patches to an index can report a missing/changed index entry even when
    // Git can merge the two complete source histories without a conflict.
    // Derived outputs and scenarios are rebuilt below from their own owners.
    await git(["read-tree", originalTree], index);
    await git(
      [
        "reset",
        "--no-refresh",
        "--quiet",
        job.base,
        "--",
        ...derived,
        scenarioPath,
      ],
      index,
    );
    const canonicalTree = (await git(["write-tree"], index)).trim();
    const authoredCommit = (
      await git([
        "-c",
        "user.name=NETGRID production",
        "-c",
        "user.email=production@netgrid.invalid",
        "commit-tree",
        canonicalTree,
        "-p",
        job.base,
        "-m",
        "Private production merge input",
      ])
    ).trim();
    let sourceMerge: string;
    try {
      sourceMerge = await git([
        "merge-tree",
        "--write-tree",
        "--name-only",
        "--no-messages",
        `--merge-base=${job.base}`,
        head,
        authoredCommit,
      ]);
    } catch (error) {
      const details = error as Error & { stdout?: string; stderr?: string };
      const lines = (details.stdout ?? "").split(/\r?\n/).filter(Boolean);
      const conflictTree = lines[0];
      if (conflictTree && /^[a-f0-9]{40,64}$/.test(conflictTree)) {
        const conflict = {
          from: job.base,
          to: head,
          originalTree,
          canonicalTree,
          conflictTree,
          files: lines.slice(1),
        };
        let combined: string | undefined;
        if (!saved && lines.length === 2 && lines[1] === ruleIndex) {
          const versions = [job.base, head, canonicalTree];
          const regular = await Promise.all(
            versions.map((tree) => git(["ls-tree", tree, "--", ruleIndex])),
          );
          if (regular.every((row) => row.startsWith("100644 blob "))) {
            const [baseText, upstream, local] = await Promise.all(
              versions.map((tree) => git(["show", tree + ":" + ruleIndex])),
            );
            const merged = mergeRuleIndex(baseText!, upstream!, local!);
            if (merged) {
              const paths = merged.targets.map((name) =>
                path.posix.join(path.posix.dirname(ruleIndex), name),
              );
              const links = (
                await git(["ls-tree", conflictTree, "--", ...paths])
              )
                .trim()
                .split("\n");
              if (
                links.length === 2 &&
                links.every((row) => row.startsWith("100644 blob "))
              ) {
                const blob = (
                  await git(
                    ["hash-object", "-w", "--stdin"],
                    undefined,
                    undefined,
                    merged.body,
                  )
                ).trim();
                await git(["read-tree", conflictTree], index);
                await git(
                  ["update-index", "--cacheinfo", "100644", blob, ruleIndex],
                  index,
                );
                combined = await git(["write-tree"], index);
              }
            }
          }
        }
        if (combined) sourceMerge = combined;
        else if (saved) {
          ensure(
            saved.originalTree === originalTree &&
              saved.canonicalTree === canonicalTree &&
              isDeepStrictEqual(saved.files, conflict.files),
            "PRODUCTION_CONFLICT_CHANGED",
            "Arbeitskopie oder Konfliktliste seit der Sicherung geändert.",
            409,
          );
          // Recomputed from both original inputs. Only the private checkout
          // receives markers. No automatic choice between either side.
          sourceMerge = conflictTree;
        } else {
          const temporary = recordFile + ".conflict.tmp";
          writeFileSync(
            temporary,
            JSON.stringify({ ...job, headMergeConflict: conflict }, null, 2) +
              "\n",
          );
          renameSync(temporary, recordFile);
          ensure(
            false,
            "PRODUCTION_REBASE_CONFLICT",
            `Die aktuellen Quellen benötigen eine echte Konfliktauflösung: ${conflict.files.join(", ")}. Beide Eingänge und der Konfliktbaum sind im Produktionsauftrag gesichert; Autorenarbeit wurde nicht verändert.`,
            409,
          );
        }
      } else throw error;
    }
    const sourceTree = sourceMerge.split(/\r?\n/)[0]!.trim();
    ensure(
      /^[a-f0-9]{40,64}$/.test(sourceTree),
      "PRODUCTION_REBASE_INVALID",
      "Die Quellenzusammenführung hat keinen gültigen Ergebnisbaum geliefert.",
      409,
    );
    await git(["read-tree", sourceTree], index);
    // A conflict needs the merged sources, not a second full checkout.
    // Leave derived files at the current source revision until resolution.
    if (saved) {
      if (mergedScenarios !== null) {
        const blob = (
          await git(
            ["hash-object", "-w", "--stdin"],
            index,
            undefined,
            mergedScenarios,
          )
        ).trim();
        await git(
          [
            "update-index",
            "--add",
            "--cacheinfo",
            "100644",
            blob,
            scenarioPath,
          ],
          index,
        );
      }
    } else {
      await execFileAsync(
        "git",
        [
          "checkout-index",
          "--all",
          `--prefix=${checkout.replaceAll("\\", "/")}/`,
        ],
        {
          cwd: production.workspace,
          env: { ...process.env, GIT_INDEX_FILE: index },
          windowsHide: true,
          maxBuffer: 32_000_000,
        },
      );
      dependencies.prepare(mergedProduction);
      if (mergedScenarios !== null) {
        writeFileSync(path.join(checkout, scenarioPath), mergedScenarios);
        await git(["add", "--", scenarioPath], index, checkout);
      }
      for (const generator of selected)
        await execFileAsync(process.execPath, generator.args, {
          cwd: checkout,
          windowsHide: true,
          maxBuffer: 32_000_000,
        });
      await git(
        [
          "add",
          "-A",
          "--",
          ...selected.flatMap((generator) => generator.outputs),
        ],
        index,
        checkout,
      );
    }
    const mergedTree = (await git(["write-tree"], index)).trim();
    await git(["read-tree", job.base], index);
    await git(["add", "-A", "--", ...files], index);
    ensure(
      (await git(["rev-parse", "HEAD"])).trim() === job.base &&
        (await git(["write-tree"], index)).trim() === originalTree,
      "PRODUCTION_WORKSPACE_CHANGED",
      "Produktionsquellen wurden während der Zusammenführung verändert.",
      409,
    );
    const currentHead = (
      await git(
        ["rev-parse", "HEAD"],
        undefined,
        undefined,
        undefined,
        production.sourceRepository,
      )
    ).trim();
    ensure(
      currentHead === sourceHead,
      "PRODUCTION_SOURCE_HEAD_CHANGED",
      "Quellstand wurde während der Zusammenführung verändert.",
      409,
    );
    // Keep both trees before changing HEAD or files, so an interrupted update
    // remains diagnosable and the author's work can be recovered exactly.
    const save = (record: unknown) => {
      const temporary = recordFile + ".rebase.tmp";
      writeFileSync(temporary, JSON.stringify(record, null, 2) + "\n");
      renameSync(temporary, recordFile);
    };
    save({
      ...job,
      rebase: { from: job.base, to: head, originalTree, mergedTree },
    });
    if (production.workerSlot) {
      // Keep stat data for unchanged files and refuse a late edit instead
      // of recreating the entire worker checkout.
      if (files.length) await git(["add", "-A", "--", ...files]);
      ensure(
        (await git(["write-tree"])).trim() === originalTree,
        "PRODUCTION_WORKSPACE_CHANGED",
        "Der Workerindex wurde vor der Aktualisierung verändert.",
        409,
      );
      await git(["read-tree", "-m", "-u", originalTree, mergedTree]);
    } else {
      await git(["read-tree", originalTree]);
      await git(["read-tree", "--reset", "-u", mergedTree]);
    }
    await git(["reset", "--soft", head]);
    await git(["reset", "--mixed", "--no-refresh", "--quiet", head]);
    save({
      ...job,
      base: head,
      headMergeConflict: undefined,
      ...(saved
        ? {
            ...(job.resolution
              ? {
                  previousResolutions: [
                    ...(job.previousResolutions ?? []),
                    job.resolution,
                  ],
                }
              : {}),
            resolution: { ...saved, openedTree: mergedTree },
          }
        : {}),
    });
  } finally {
    if (!saved) dependencies.remove(mergedProduction);
    ensure(
      path.dirname(path.resolve(scratch)) === path.resolve(root),
      "PRODUCTION_CLEANUP_PATH",
      "Temporäre Quellenkopie liegt außerhalb ihres Produktionsauftrags.",
      409,
    );
    await rm(scratch, { recursive: true });
  }
}
