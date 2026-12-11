import { execFileSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { WorkerOutput } from "./adapter.ts";
import type { CardProduction, ProductionStage } from "./production-contract.ts";
import { ensure, StudioError } from "./validation.ts";

export type SavedProductionWork = { base: string; tree: string };
type StageRecord = {
  head: string;
  artifactHash: string;
  approvalHash: string;
  conflicts: string[];
  importStarted?: boolean;
  importCompleted?: boolean;
  files?: string[];
  verifiedTree?: string;
  output?: WorkerOutput | undefined;
};

export type SharedStage = CardProduction & { stage: ProductionStage };
const git = (cwd: string, args: string[], env = process.env) =>
  execFileSync("git", args, {
    cwd,
    env,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

export function assertSharedProductionRepository(repository: string): void {
  const marker = path.join(repository, ".git");
  ensure(
    existsSync(marker) &&
      lstatSync(marker).isFile() &&
      git(repository, ["branch", "--show-current"]).startsWith("codex/") &&
      realpathSync(git(repository, ["rev-parse", "--show-toplevel"])) ===
        realpathSync(repository),
    "PRODUCTION_WORKTREE_REQUIRED",
    "Kartenproduktion benötigt einen eigenen Git-Worktree auf einem codex/-Branch.",
    409,
  );
}

function recordFile(production: SharedStage): string {
  return path.join(production.jobDirectory, `shared-${production.stage}.json`);
}
function read(production: SharedStage): StageRecord | null {
  const file = recordFile(production);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}
function save(production: SharedStage, record: StageRecord): void {
  mkdirSync(production.jobDirectory, { recursive: true });
  const file = recordFile(production);
  const temporary = `${file}.${randomUUID()}.tmp`;
  writeFileSync(temporary, JSON.stringify(record) + "\n");
  renameSync(temporary, file);
}
function marker(production: SharedStage): string {
  return `NETGRID Studio ${path.basename(production.jobDirectory)} ${production.stage} ${production.artifact.hash}`;
}
function published(production: SharedStage, record: StageRecord): boolean {
  const workspace = production.workspace;
  if (record.files?.length === 0)
    return git(workspace, ["rev-parse", "HEAD"]) === record.head;
  return (
    Boolean(record.files) &&
    git(workspace, ["log", "-1", "--format=%s"]) === marker(production) &&
    git(workspace, ["rev-parse", "HEAD^"]) === record.head &&
    git(workspace, ["rev-parse", "HEAD^{tree}"]) === record.verifiedTree
  );
}

function applySavedWork(
  production: SharedStage,
  work: SavedProductionWork,
): string[] {
  const workspace = production.workspace;
  ensure(
    /^[a-f0-9]{40}$/.test(work.base) && /^[a-f0-9]{40}$/.test(work.tree),
    "PRODUCTION_SAVED_WORK_INVALID",
    "Gesicherte Vorarbeit benötigt ihren Git-Basiscommit und Autorenbaum.",
    409,
  );
  git(workspace, ["merge-base", "--is-ancestor", work.base, "HEAD"]);
  // Saved authors' trees contain generated indexes. Regenerate those in the
  // combined checkout after resolving the actual source changes.
  const generated = [
    "packages/cards/src/generated/card-spec-import-index.ts",
    "packages/cards/src/generated/card-capability-ids.ts",
    "data/ai/card-spec-ai-hints-generated.json",
    "data/scenarios/card-support-ai-supported-current.json",
  ];
  const temporaryIndex = path.join(
    production.jobDirectory,
    `recovery-${randomUUID()}.index`,
  );
  const env = { ...process.env, GIT_INDEX_FILE: temporaryIndex };
  let commit: string;
  try {
    git(workspace, ["read-tree", work.tree], env);
    git(workspace, ["reset", work.base, "--", ...generated], env);
    const tree = git(workspace, ["write-tree"], env);
    commit = git(workspace, [
      "commit-tree",
      tree,
      "-p",
      work.base,
      "-m",
      "Recover saved Studio card work",
    ]);
  } finally {
    if (existsSync(temporaryIndex)) {
      // Git creates this private index only to materialize the saved tree.
      unlinkSync(temporaryIndex);
    }
  }
  try {
    git(workspace, ["cherry-pick", "--no-commit", commit]);
  } catch (error) {
    const conflicted = git(workspace, [
      "diff",
      "--name-only",
      "--diff-filter=U",
    ]);
    if (!conflicted) throw error;
    git(workspace, ["cherry-pick", "--quit"]);
    git(workspace, ["reset", "--mixed", "HEAD"]);
    return conflicted.split(/\r?\n/);
  }
  git(workspace, ["reset", "--mixed", "HEAD"]);
  return [];
}

export function prepareSharedStage(
  production: SharedStage,
  approvalHash: string,
): void {
  const workspace = production.workspace;
  assertSharedProductionRepository(workspace);
  ensure(
    realpathSync(workspace) === realpathSync(production.sourceRepository),
    "PRODUCTION_WORKSPACE_MISMATCH",
    "Produktions- und Zielcheckout müssen dieselbe Arbeitskopie sein.",
    409,
  );
  const head = git(workspace, ["rev-parse", "HEAD"]);
  const previous = read(production);
  if (previous && previous.artifactHash === production.artifact.hash) {
    ensure(
      previous.approvalHash === approvalHash &&
        (head === previous.head || published(production, previous)),
      "PRODUCTION_WORKSPACE_CHANGED",
      "Der gemeinsame Checkout wurde seit Beginn dieser Produktionsstufe verändert.",
      409,
    );
    ensure(
      !previous.importStarted || previous.importCompleted,
      "PRODUCTION_SAVED_WORK_INTERRUPTED",
      "Die Übernahme der Vorarbeit wurde unterbrochen. Den gemeinsamen Checkout anhand des gesicherten Autorenbaums prüfen.",
      409,
    );
    return;
  }
  ensure(
    !git(workspace, ["status", "--porcelain"]),
    "PRODUCTION_WORKSPACE_DIRTY",
    "Der gemeinsame Produktionscheckout enthält Änderungen ohne passende Stufenbindung.",
    409,
  );
  const stage: StageRecord = {
    head,
    artifactHash: production.artifact.hash,
    approvalHash,
    conflicts: [],
  };
  if (production.stage === "implementation" && production.savedWork)
    stage.importStarted = true;
  save(production, stage);
  // Only previously interrupted authors' work takes this one-time merge path.
  if (stage.importStarted) {
    stage.conflicts = applySavedWork(production, production.savedWork!);
    stage.importCompleted = true;
    save(production, stage);
  }
}

export function sharedStageConflictFiles(production: SharedStage): string[] {
  return read(production)?.conflicts ?? [];
}

export function sharedStageFiles(production: SharedStage): string[] {
  const record = read(production);
  ensure(
    record,
    "PRODUCTION_STAGE_MISSING",
    "Die gemeinsame Produktionsstufe ist ungebunden.",
    409,
  );
  if (published(production, record)) return record.files!;
  ensure(
    git(production.workspace, ["rev-parse", "HEAD"]) === record.head,
    "PRODUCTION_WORKSPACE_CHANGED",
    "Der gemeinsame Produktionscheckout wurde während der Stufe fortgeschrieben.",
    409,
  );
  return [
    ...new Set(
      [
        git(production.workspace, ["diff", "--name-only", "HEAD"]),
        git(production.workspace, [
          "ls-files",
          "--others",
          "--exclude-standard",
        ]),
      ]
        .flatMap((list) => list.split(/\r?\n/))
        .filter(Boolean),
    ),
  ].sort();
}

export function sharedStageHead(production: SharedStage): string {
  const record = read(production);
  ensure(
    record,
    "PRODUCTION_STAGE_MISSING",
    "Die gemeinsame Produktionsstufe ist ungebunden.",
    409,
  );
  return record.head;
}

export function readSharedStageOutput(
  production: SharedStage,
): WorkerOutput | null {
  const record = read(production);
  if (!record?.output) return null;
  if (!published(production, record))
    commitSharedStage(production, record.output);
  return read(production)!.output ?? null;
}

export function commitSharedStage(
  production: SharedStage,
  output?: WorkerOutput,
): string[] {
  const files = sharedStageFiles(production);
  const record = read(production)!;
  if (published(production, record)) return files;
  if (output?.productionEvidence) output.productionEvidence.files = files;
  if (!files.length) {
    save(production, { ...record, files, output });
    return files;
  }
  git(production.workspace, ["add", "-A"]);
  try {
    git(production.workspace, ["diff", "--cached", "--check"]);
  } catch (error) {
    git(production.workspace, ["reset", "--mixed", "HEAD"]);
    const diagnostic = error as { stdout?: string; stderr?: string };
    throw new StudioError(
      "PRODUCTION_STAGE_DIFF_INVALID",
      (diagnostic.stdout || diagnostic.stderr || String(error)).trim(),
      422,
    );
  }
  const verifiedTree = git(production.workspace, ["write-tree"]);
  ensure(
    !record.verifiedTree || record.verifiedTree === verifiedTree,
    "PRODUCTION_WORKSPACE_CHANGED",
    "Geprüfte Quellen haben sich vor der Speicherung verändert.",
    409,
  );
  save(production, { ...record, files, verifiedTree, output });
  git(production.workspace, [
    "commit",
    "--no-gpg-sign",
    "-m",
    marker(production),
  ]);
  return files;
}
