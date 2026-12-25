import { execFileSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  mkdirSync,
  copyFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { studioAssetWorkspace } from "./asset-workspace.ts";
import { ensure } from "./validation.ts";
import { assertSharedProductionRepository } from "./shared-production.ts";
import type { CardProduction } from "./production-contract.ts";
import type { WorkerOutput } from "./adapter.ts";
import {
  readAuthoringCatalog,
  authoringCatalogPath,
} from "./authoring-sources.ts";

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
  }).trim();
const record = (p: CardProduction) =>
  path.join(p.jobDirectory, "worker-output.json");
function write(file: string, data: unknown) {
  const temp = file + "." + randomUUID() + ".tmp";
  writeFileSync(temp, JSON.stringify(data) + "\n");
  renameSync(temp, file);
}
export function readConflictFiles(p: CardProduction): string[] | undefined {
  const file = path.join(p.jobDirectory, "job.json");
  if (!existsSync(file)) return;
  const job = JSON.parse(readFileSync(file, "utf8"));
  return (job.headMergeConflict ?? job.resolution)?.files;
}
// Execution slots and Git checkouts have different lifetimes. A failed
// implementation retains its exact checkout, including the index, ignored
// files, conflict markers and job.json. Only the execution slot is reusable.
export function checkoutName(
  p: Pick<CardProduction, "workerSlot" | "workerCheckout">,
) {
  const name = p.workerCheckout ?? "studio-worker-" + p.workerSlot;
  ensure(
    /^studio-worker-(?:[123]|reserve-[1-9]\d*)$/.test(name),
    "PRODUCTION_WORKER_INVALID",
    "Ungültige Arbeitskopie für die Codeproduktion.",
    409,
  );
  return name;
}

export function assignCheckout(
  p: CardProduction,
  slot: number,
  orders: { status: string; production?: CardProduction }[],
) {
  const held = new Set(
    orders.flatMap(({ production: other, status }) =>
      other &&
      other !== p &&
      status !== "implemented" &&
      (other.workerCheckout || other.workerSlot) &&
      !other.results.some((r) => r.stage === "implementation")
        ? [checkoutName(other)]
        : [],
    ),
  );
  if (p.workerCheckout) {
    ensure(
      !held.has(checkoutName(p)),
      "PRODUCTION_WORKER_INVALID",
      "Die gebundene Arbeitskopie ist bereits einem anderen Auftrag zugeordnet.",
      409,
    );
  } else {
    let name = [slot, 1, 2, 3]
      .map((n) => "studio-worker-" + n)
      .find((n) => !held.has(n));
    if (!name) {
      let i = 1;
      while (held.has("studio-worker-reserve-" + i)) i++;
      name = "studio-worker-reserve-" + i;
    }
    p.workerCheckout = name;
  }
  p.workerSlot = slot;
}

// A reserve checkout is created only for new work. A lost existing job must
// never be silently rebound to a fresh copy. Git refuses existing branches.
export async function provisionReserve(
  p: CardProduction,
  add: (args: string[]) => Promise<unknown>,
) {
  const name = checkoutName(p);
  if (!name.startsWith("studio-worker-reserve-") || existsSync(p.workspace))
    return;
  ensure(
    path.basename(path.dirname(p.workspace)) === name &&
      path.basename(p.workspace) === "NETGRID" &&
      !existsSync(path.join(p.jobDirectory, "job.json")),
    "PRODUCTION_WORKSPACE_CHANGED",
    "Die gebundene Arbeitskopie für den Auftrag fehlt.",
    409,
  );
  await add([
    "worktree",
    "add",
    "-q",
    "-b",
    "codex/" + name,
    p.workspace,
    "HEAD",
  ]);
}

export function checkWorker(p: CardProduction) {
  const dir = p.workspace;
  assertSharedProductionRepository(dir);
  const common = (repo: string) =>
    realpathSync(
      path.resolve(repo, git(repo, "rev-parse", "--git-common-dir")),
    );
  ensure(
    [1, 2, 3].includes(p.workerSlot!) &&
      git(dir, "branch", "--show-current") === "codex/" + checkoutName(p) &&
      common(dir) === common(p.sourceRepository) &&
      realpathSync(dir) !== realpathSync(p.sourceRepository),
    "PRODUCTION_WORKER_INVALID",
    "Arbeitskopie, Repository und reservierter Worker stimmen nicht überein.",
    409,
  );
}

export function startWorker(p: CardProduction, head: string) {
  checkWorker(p);
  ensure(
    !git(p.workspace, "status", "--porcelain"),
    "PRODUCTION_WORKER_DIRTY",
    "Der Worker enthält ungesicherte Vorarbeit.",
    409,
  );
  git(p.workspace, "merge", "--ff-only", head);
  ensure(
    git(p.workspace, "rev-parse", "HEAD") === head,
    "PRODUCTION_WORKER_DIVERGED",
    "Worker und Produktionsbranch sind auseinander gelaufen.",
    409,
  );
}

// Only move a worker's index after proving that every byte in the checkout
// is already present in the published commit. Never discard worktree files.
export function recoverWorker(
  p: CardProduction,
  approvalHash: string,
): WorkerOutput | null {
  if (!existsSync(record(p))) return null;
  const { commit, base, output, workspace } = JSON.parse(
    readFileSync(record(p), "utf8"),
  );
  const head = git(p.workspace, "rev-parse", "HEAD");
  ensure(
    workspace === p.workspace &&
      (head === base || head === commit) &&
      output.productionEvidence?.stage ===
        (p.privateLayout ? "layout" : "implementation") &&
      output.productionEvidence.approvalHash === approvalHash &&
      output.productionEvidence.artifactHash === p.artifact.hash,
    "PRODUCTION_WORKER_BINDING",
    "Gesicherte Codeprüfung gehört zu einer anderen Arbeitskopie oder Freigabe.",
    409,
  );
  ensure(
    !git(p.workspace, "diff", "--name-only", commit) &&
      !git(p.workspace, "ls-files", "--others", "--exclude-standard"),
    "PRODUCTION_WORKER_DRIFT",
    "Arbeitskopie weicht vor der Übernahme vom geprüften Stand ab.",
    409,
  );
  if (git(p.sourceRepository, "rev-parse", "HEAD") === base) {
    ensure(
      !git(p.sourceRepository, "status", "--porcelain") &&
        git(p.workspace, "rev-parse", commit + "^") === base,
      "PRODUCTION_WORKER_UNPUBLISHED",
      "Gemeinsame Quelle vor der Übernahme verändert.",
      409,
    );
    git(p.sourceRepository, "merge", "--ff-only", commit);
  }
  git(p.sourceRepository, "merge-base", "--is-ancestor", commit, "HEAD");
  ensure(
    !git(p.workspace, "diff", "--name-only", commit) &&
      !git(p.workspace, "ls-files", "--others", "--exclude-standard"),
    "PRODUCTION_WORKER_DRIFT",
    "Der Worker enthält Änderungen außerhalb der geprüften Übernahme.",
    409,
  );
  if (head !== commit) git(p.workspace, "reset", "--mixed", "--quiet", commit);
  return output;
}
export function workerTree(p: CardProduction) {
  git(p.workspace, "add", "-A");
  git(p.workspace, "diff", "--cached", "--check");
  return git(p.workspace, "write-tree");
}

export function publishWorker(
  p: CardProduction,
  output: WorkerOutput,
  tree: string,
) {
  const job = JSON.parse(
    readFileSync(path.join(p.jobDirectory, "job.json"), "utf8"),
  );
  ensure(
    job.workspace === p.workspace &&
      job.base === git(p.workspace, "rev-parse", "HEAD") &&
      job.base === git(p.sourceRepository, "rev-parse", "HEAD") &&
      job.approvalHash === output.productionEvidence?.approvalHash &&
      job.artifactHash === p.artifact.hash &&
      workerTree(p) === tree,
    "PRODUCTION_WORKER_DRIFT",
    "Quellen oder Arbeitskopie wurden seit der Prüfung verändert.",
    409,
  );
  const commit = git(
    p.workspace,
    "commit-tree",
    tree,
    "-p",
    job.base,
    "-m",
    `NETGRID Studio ${path.basename(p.privateLayout ? path.dirname(p.jobDirectory) : p.jobDirectory)} ${p.privateLayout ? "layout" : "implementation"} ${job.artifactHash}`,
  );
  write(record(p), { commit, base: job.base, workspace: p.workspace, output });
  recoverWorker(p, job.approvalHash);
}

export function prepareIllustration(p: CardProduction, approvalHash: string) {
  const root = p.workspace;
  const binding = path.join(p.jobDirectory, "illustration.json");
  ensure(
    root === path.join(p.jobDirectory, "illustration"),
    "PRODUCTION_ART_WORKSPACE",
    "Ungültiger Illustrationsordner.",
    409,
  );
  const check = () => {
    const source = pathToFileURL(
      path.join(p.runtimeRepository, "studio/app/src/art-assets.ts"),
    ).href;
    writeFileSync(
      path.join(root, "check-art.mjs"),
      [
        `import {artworkCatalog} from ${JSON.stringify(source)};`,
        'const catalog=artworkCatalog("docs/ui-designsets/maintenance-window-studio/art");',
        `const entry=catalog.assets.find(a=>a.cardId===${JSON.stringify(p.artifact.artifactId)} && a.artifactHash===${JSON.stringify(p.artifact.hash)});`,
        'if(!entry) throw Error("Illustration für die aktuelle Kartenrevision fehlt.");',
        "console.log(entry.id,entry.sha256);",
      ].join("\n") + "\n",
    );
  };
  if (existsSync(binding)) {
    const prior = JSON.parse(readFileSync(binding, "utf8"));
    ensure(
      prior.approvalHash === approvalHash &&
        prior.hash === p.artifact.hash &&
        existsSync(root),
      "PRODUCTION_ART_BINDING",
      "Gespeicherte Illustration gehört zu einer anderen Freigabe.",
      409,
    );
    check();
    return;
  }
  const source = p.sourceRepository;
  const assetWorkspace = studioAssetWorkspace(source);
  const catalog = readAuthoringCatalog(source);
  const copy = (file: string) => {
    const dest = path.join(root, file);
    mkdirSync(path.dirname(dest), { recursive: true });
    copyFileSync(path.join(source, file), dest);
  };
  for (const file of [
    "AGENTS.md",
    authoringCatalogPath,
    ...catalog.documents.map((d) => d.path),
  ])
    copy(file);
  // Only this card's original artwork belongs in the isolated authoring folder.
  for (const suffix of ["", "type-variants"]) {
    const dir = path.join(catalog.rendering.artworkDirectory, suffix);
    const file = path.join(dir, "manifest.json");
    const localManifest =
      assetWorkspace.mode === "draft"
        ? assetWorkspace.draftOutputPath(file.split(path.sep).join("/"))
        : null;
    const manifest = JSON.parse(
      readFileSync(
        localManifest && existsSync(localManifest)
          ? localManifest
          : path.join(source, file),
        "utf8",
      ),
    );
    manifest.assets = manifest.assets.filter(
      (a: { cardId: string }) => a.cardId === p.artifact.artifactId,
    );
    mkdirSync(path.join(root, dir), { recursive: true });
    for (const entry of manifest.assets)
      for (const name of [entry.file, entry.promptFile]) {
        ensure(
          path.basename(name) === name,
          "PRODUCTION_ART_PATH",
          "Ungültige Bilddatei.",
          422,
        );
        if (name === entry.file && assetWorkspace.mode !== "git") {
          const image = assetWorkspace.resolveProductionImage({
            sourcePath: path.posix.join(dir.split(path.sep).join("/"), name),
            sha256: entry.sha256,
            role: "art",
          });
          writeFileSync(path.join(root, dir, name), image.bytes);
        } else if (
          assetWorkspace.mode === "draft" &&
          localManifest &&
          existsSync(localManifest) &&
          !assetWorkspace.hasProductionBinding({
            sourcePath: path.posix.join(
              dir.split(path.sep).join("/"),
              entry.file,
            ),
            sha256: entry.sha256,
            role: "art",
          })
        ) {
          copyFileSync(
            path.join(path.dirname(localManifest), name),
            path.join(root, dir, name),
          );
        } else copy(path.join(dir, name));
      }
    write(path.join(root, file), manifest);
  }
  check();
  write(binding, { hash: p.artifact.hash, approvalHash });
}
