// Read-only inventory. All removals belong to the PowerShell entry point.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { workDirectories, workUsage } from "../netgrid-work.mjs";
import { inventoryDependencyLinks } from "./netgrid-cleanup-links.mjs";

const request = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const normalize = (value) => path.resolve(value).toLowerCase();
const same = (left, right) => normalize(left) === normalize(right);
const within = (value, root) =>
  normalize(value).startsWith(normalize(root) + path.sep);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const slash = (value) => value.replaceAll("\\", "/");
const repository = path.resolve(request.repositoryRoot);
const selected = request.onlyPaths?.map(normalize);
const cutoff = Date.now() - request.minimumAgeDays * 86400000;
const entries = [];

function git(directory, args, allowedCodes = [0], input) {
  const result = spawnSync(
    "git",
    [
      "--no-optional-locks",
      "-c",
      "core.quotepath=false",
      "-C",
      directory,
      ...args,
    ],
    { encoding: "utf8", input, windowsHide: true, maxBuffer: 32 * 1024 * 1024 },
  );
  if (result.error || !allowedCodes.includes(result.status)) {
    throw new Error(
      `NETGRID_CLEANUP_GIT_FAILED: ${args[0]} (${result.status}): ${result.error?.message ?? result.stderr}`,
    );
  }
  return result.stdout;
}

function assertPlainParents(target) {
  let cursor = path.resolve(target);
  while (true) {
    try {
      if (fs.lstatSync(cursor).isSymbolicLink())
        throw new Error(`Verknüpfter Pfad: ${cursor}`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
}

assertPlainParents(repository);
if (
  !same(git(repository, ["rev-parse", "--show-toplevel"]).trim(), repository)
) {
  throw new Error("NETGRID_CLEANUP_NOT_REPOSITORY_ROOT");
}
const commonGitDirectory = path.resolve(
  git(repository, [
    "rev-parse",
    "--path-format=absolute",
    "--git-common-dir",
  ]).trim(),
);
const records = git(repository, ["worktree", "list", "--porcelain", "-z"])
  .split("\0\0")
  .filter(Boolean);
const worktrees = records.map((record) =>
  Object.fromEntries(
    record
      .split("\0")
      .filter(Boolean)
      .map((line) => {
        const separator = line.indexOf(" ");
        return separator < 0
          ? [line, true]
          : [line.slice(0, separator), line.slice(separator + 1)];
      }),
  ),
);
if (
  !worktrees.length ||
  !same(worktrees[0].worktree, repository) ||
  git(repository, ["branch", "--show-current"]).trim() !== "main"
) {
  throw new Error("NETGRID_CLEANUP_USE_PRIMARY_MAIN_CHECKOUT");
}
git(repository, ["rev-parse", "--verify", "refs/heads/main"]);

function processUsers(target) {
  const variants = [target, slash(target), target.replaceAll("\\", "\\\\")].map(
    (value) => value.toLowerCase(),
  );
  return request.processes
    .filter((process) =>
      variants.some((value) =>
        (process.commandLine ?? "").toLowerCase().includes(value),
      ),
    )
    .map((process) => process.id);
}

function sensitiveReason(relative) {
  const parts = slash(relative).toLowerCase().split("/");
  if (
    parts.some((part) =>
      /^(?:\.git|\.env(?:\..*)?|runtime|private(?:scans)?|secrets?|berichte|node_modules)$/.test(
        part,
      ),
    )
  )
    return "Git-, Runtime-, Abhängigkeits-, Berichts- oder private Daten";
  if (
    parts.some((part) =>
      /(?:registry|evidence|backup|baseline|sicherung|recovery|selfplay-jobs)/.test(
        part,
      ),
    )
  )
    return "Registry, benötigter Nachweis, Sicherung oder laufende Analyse";
  if (
    parts.some((part) =>
      /\.(?:sqlite(?:-.*)?|db(?:-.*)?|pem|key|pfx|patch|diff|bundle)$/i.test(
        part,
      ),
    )
  )
    return "Datenbank, Schlüssel oder Sicherung uncommitteter Arbeit";
  return null;
}

function snapshot(target) {
  assertPlainParents(target);
  const pending = [target];
  const records = [];
  let bytes = 0,
    files = 0,
    newest = 0;
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  while (pending.length) {
    const current = pending.pop();
    const stat = fs.lstatSync(current);
    const relative =
      current === target ? "." : slash(path.relative(target, current));
    if (stat.isSymbolicLink())
      throw new Error(`Verknüpfung wird nicht durchlaufen: ${relative}`);
    const sensitive = sensitiveReason(
      relative === "." ? path.basename(target) : relative,
    );
    if (sensitive) throw new Error(`${sensitive}: ${relative}`);
    newest = Math.max(newest, stat.mtimeMs, stat.ctimeMs);
    if (stat.isDirectory()) {
      records.push(`D\t${relative}\t${stat.mtimeMs}\t${stat.ctimeMs}`);
      for (const name of fs.readdirSync(current))
        pending.push(path.join(current, name));
    } else if (stat.isFile()) {
      const digest = createHash("sha256");
      const descriptor = fs.openSync(current, "r");
      try {
        let length;
        while (
          (length = fs.readSync(descriptor, buffer, 0, buffer.length, null)) > 0
        )
          digest.update(buffer.subarray(0, length));
      } finally {
        fs.closeSync(descriptor);
      }
      const after = fs.lstatSync(current);
      if (
        stat.size !== after.size ||
        stat.mtimeMs !== after.mtimeMs ||
        stat.ctimeMs !== after.ctimeMs
      )
        throw new Error(`Während der Prüfung verändert: ${relative}`);
      records.push(
        `F\t${relative}\t${stat.size}\t${stat.mtimeMs}\t${stat.ctimeMs}\t${digest.digest("hex")}`,
      );
      files += 1;
      bytes += stat.size;
    } else throw new Error(`Unbekannter Dateityp: ${relative}`);
  }
  return {
    fingerprint: hash(records.sort().join("\n")),
    bytes,
    files,
    modifiedAt: new Date(newest).toISOString(),
    newest,
  };
}

const generated = (relative) =>
  /^(?:(?:apps|packages|tools|tests)\/[^/]+\/)?(?:dist|coverage|playwright-report|test-results)$/.test(
    relative,
  ) ||
  /^apps\/web\/\.next(?:-[^/]+)?$/.test(relative) ||
  /^(?:apps|tools|tests)\/windows\/(?:[^/]+\/)*(?:bin|obj)$/.test(relative) ||
  /^(?:(?:apps|packages|tools|tests)\/[^/]+\/)?[^/]+\.tsbuildinfo$/.test(
    relative,
  ) ||
  relative === "apps/web/next-env.d.ts";
const modules = (relative) =>
  /^(?:(?:apps|packages|tools)\/[^/]+\/)?node_modules$/.test(relative);
const exists = (target) => {
  try {
    fs.lstatSync(target);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
};

const protectionFile = path.join(
  repository,
  "data/local/workspace-cleanup/protected-paths.json",
);
assertPlainParents(protectionFile);
const protectedScopes = [];
const localWork = workDirectories({ cwd: repository, optional: true });
if (localWork) {
  for (const directory of [
    path.join(localWork.root, "Backups"),
    localWork.jobs.Selfplay,
    localWork.jobs.Diagnostics,
    localWork.jobs.Builds,
    localWork.jobs.Temp,
  ]) {
    protectedScopes.push({
      path: directory,
      reason:
        "Sicherungen, Selbstspiele, Protokolle und wiederverwendbare Arbeitsverzeichnisse erhalten",
      source: "netgrid.workRoot",
    });
  }
}
// An absent file means no manually registered scopes. Malformed or unreadable
// configuration is an error, never an empty replacement list.
if (exists(protectionFile)) {
  let configuration;
  try {
    configuration = JSON.parse(fs.readFileSync(protectionFile, "utf8"));
  } catch (error) {
    throw new Error(
      `NETGRID_CLEANUP_PROTECTION_INVALID: ${protectionFile}: ${error.message}`,
    );
  }
  if (configuration.schemaVersion !== 1 || !Array.isArray(configuration.paths))
    throw new Error(`NETGRID_CLEANUP_PROTECTION_INVALID: ${protectionFile}`);
  for (const scope of configuration.paths) {
    if (
      typeof scope.path !== "string" ||
      !path.isAbsolute(scope.path) ||
      typeof scope.reason !== "string" ||
      !scope.reason.trim()
    )
      throw new Error(
        `NETGRID_CLEANUP_PROTECTION_INVALID_ENTRY: ${protectionFile}`,
      );
    protectedScopes.push({
      path: path.resolve(scope.path),
      reason: scope.reason,
      source: protectionFile,
    });
  }
}
for (const tree of worktrees.filter((tree) => Object.hasOwn(tree, "locked"))) {
  protectedScopes.push({
    path: path.resolve(tree.worktree),
    reason:
      typeof tree.locked === "string" ? tree.locked : "Git-Worktree gesperrt",
    source: "git worktree lock",
  });
}

function protectionReason(target) {
  const scope = protectedScopes.find(
    (scope) =>
      same(target, scope.path) ||
      within(target, scope.path) ||
      within(scope.path, target),
  );
  return scope
    ? `Expliziter Arbeitsschutz: ${scope.reason} [${scope.path}]`
    : null;
}

function add(target, kind, owner, initialReason, forcedBlock = null) {
  target = path.resolve(target);
  if (selected && !selected.includes(normalize(target))) return null;
  const entry = {
    id: `${kind[0].toUpperCase()}-${hash(normalize(target)).slice(0, 10)}`,
    kind,
    target,
    owner,
    ownerThreadId: null,
    status: kind === "temporary" ? "review" : "ready",
    reason: initialReason,
    bytes: null,
    files: null,
    modifiedAt: null,
    fingerprint: null,
    head: null,
    branch: null,
  };
  entries.push(entry);
  const protectedReason = protectionReason(target);
  if (protectedReason) {
    entry.status = "blocked";
    entry.reason = protectedReason;
    return entry;
  }
  if (forcedBlock) {
    entry.status = "blocked";
    entry.reason = forcedBlock;
    return entry;
  }
  try {
    assertPlainParents(target);
    const users = processUsers(kind === "build" ? owner : target);
    if (users.length)
      throw new Error(
        `Laufender Prozess mit Pfadbezug: PID ${users.join(", ")}`,
      );
    const tree = snapshot(target);
    Object.assign(entry, tree);
    delete entry.newest;
    if (tree.newest > cutoff)
      throw new Error(
        `Innerhalb der letzten ${request.minimumAgeDays} Tage verändert; erneute Prüfung später erforderlich`,
      );
    if (owner) {
      const relative = slash(path.relative(owner, target));
      if (git(owner, ["--literal-pathspecs", "ls-files", "-z", "--", relative]))
        throw new Error(
          "Enthält versionierte Dateien; keine automatische Arbeitsdateibereinigung",
        );
    }
  } catch (error) {
    entry.status = "blocked";
    entry.reason = error.message;
  }
  return entry;
}

function addChildren(directory, owner, filter = () => true) {
  if (!exists(directory)) return;
  try {
    assertPlainParents(directory);
    for (const name of fs.readdirSync(directory).sort()) {
      if (filter(name))
        add(
          path.join(directory, name),
          "temporary",
          owner,
          "Inhalt, Verwendung und gegebenenfalls Übernahme von Analyseergebnissen vor dem Löschen prüfen",
        );
    }
  } catch (error) {
    add(directory, "temporary", owner, "", error.message);
  }
}

// Look for the repository child even after Git has removed the last checkout.
const codexRoots = new Set(
  worktrees.flatMap((tree) => {
    const marker = `${path.sep}.codex${path.sep}worktrees${path.sep}`;
    const value = path.resolve(tree.worktree);
    const index = value.toLowerCase().indexOf(marker);
    return index < 0 ? [] : [value.slice(0, index + marker.length - 1)];
  }),
);
codexRoots.add(path.resolve(request.codexWorktreeRoot));
if (!selected)
  for (const root of codexRoots) {
    if (!exists(root)) continue;
    assertPlainParents(root);
    for (const container of fs.readdirSync(root, { withFileTypes: true })) {
      if (!container.isDirectory() || container.isSymbolicLink()) continue;
      const candidate = path.join(
        root,
        container.name,
        path.basename(repository),
      );
      if (
        exists(candidate) &&
        !worktrees.some((tree) => same(tree.worktree, candidate))
      )
        add(
          candidate,
          "orphan",
          null,
          "",
          "Nicht registrierter NETGRID-Arbeitsbereich: Eigentümer, Integration und Inhalt gesondert prüfen",
        );
    }
  }

// Older checkouts may remain in the sibling directory.
// Git no longer lists remnants of an already removed checkout.
const previousWorktreeRoot = path.join(
  path.dirname(repository),
  path.basename(repository) + "-worktrees",
);
if (!selected && exists(previousWorktreeRoot)) {
  assertPlainParents(previousWorktreeRoot);
  for (const directory of fs.readdirSync(previousWorktreeRoot, {
    withFileTypes: true,
  })) {
    if (!directory.isDirectory() || directory.isSymbolicLink()) continue;
    const candidate = path.join(previousWorktreeRoot, directory.name);
    if (!worktrees.some((tree) => same(tree.worktree, candidate))) {
      add(
        candidate,
        "orphan",
        null,
        "",
        "Nicht registrierter NETGRID-Arbeitsbereich: Eigentümer, Integration und Inhalt gesondert prüfen",
      );
    }
  }
}

function worktreeThread(owner) {
  const marker = path.resolve(
    git(owner, [
      "rev-parse",
      "--path-format=absolute",
      "--git-path",
      "netgrid-owner-thread",
    ]).trim(),
  );
  if (
    path.dirname(path.dirname(marker)) !==
    path.join(commonGitDirectory, "worktrees")
  )
    throw new Error("NETGRID_WORKTREE_OWNER_PATH_INVALID");
  if (!exists(marker)) return null;
  assertPlainParents(marker);
  const thread = fs.readFileSync(marker, "utf8").trim();
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(thread))
    throw new Error("NETGRID_WORKTREE_OWNER_INVALID");
  return thread;
}

const ownerThreads = new Map();
const worktreeEntries = [];
for (const tree of worktrees) {
  const owner = path.resolve(tree.worktree);
  if (
    selected &&
    !selected.some((target) => same(target, owner) || within(target, owner))
  )
    continue;
  const isPrimary = same(owner, repository);
  let worktreeEntry = null;
  if (!isPrimary) {
    worktreeEntry = add(owner, "worktree", owner, "", "Worktree wird geprüft");
    if (worktreeEntry) {
      worktreeEntry.head = tree.HEAD;
      worktreeEntry.branch = tree.branch ?? null;
      worktreeEntries.push(worktreeEntry);
    }
  }
  try {
    assertPlainParents(owner);
    if (!exists(owner))
      throw new Error(
        "Registrierter Pfad fehlt; keine pauschale Git-Prune-Aktion",
      );
    if (
      !same(
        git(owner, [
          "rev-parse",
          "--path-format=absolute",
          "--git-common-dir",
        ]).trim(),
        commonGitDirectory,
      )
    )
      throw new Error(
        "Arbeitsbereich gehört nicht zum erwarteten Git-Repository",
      );
    if (!isPrimary) ownerThreads.set(owner, worktreeThread(owner));
    const ignored = git(owner, [
      "ls-files",
      "--others",
      "--ignored",
      "--exclude-standard",
      "--directory",
      "-z",
    ])
      .split("\0")
      .filter(Boolean)
      .map((value) => value.replace(/\/$/, ""));
    for (const relative of ignored) {
      const target = path.resolve(owner, relative);
      if (!within(target, owner))
        throw new Error(`Pfad außerhalb des Arbeitsbereichs: ${relative}`);
      if (generated(relative))
        add(
          target,
          "build",
          owner,
          "Ignorierte, neu erzeugbare Build- oder Testausgabe",
        );
      else if (/^(?:tmp[^/]*|output|\.playwright-cli)$/.test(relative)) {
        if (fs.lstatSync(target).isDirectory()) addChildren(target, owner);
        else
          add(
            target,
            "temporary",
            owner,
            "Temporäre Arbeitsdatei; Inhalt und Verwendung vor dem Löschen prüfen",
          );
      } else if (/\.log$/i.test(relative))
        add(
          target,
          "temporary",
          owner,
          "Protokoll; Diagnosebedarf vor dem Löschen prüfen",
        );
      else if (!modules(relative))
        add(
          target,
          "protected",
          owner,
          "",
          "Lokale Konfiguration, Daten, Quellen oder unbekannter Bestand bleiben erhalten",
        );
    }
    if (!worktreeEntry) continue;
    const protectedReason = protectionReason(owner);
    if (protectedReason) throw new Error(protectedReason);
    if (Object.hasOwn(tree, "prunable"))
      throw new Error("Verwaister Git-Worktree");
    if (worktrees.some((other) => within(other.worktree, owner)))
      throw new Error(
        "Enthält verschachtelte Worktrees; diese zuerst einzeln prüfen",
      );
    const users = processUsers(owner);
    if (users.length)
      throw new Error(
        `Laufender Prozess mit Pfadbezug: PID ${users.join(", ")}`,
      );
    const ancestor = spawnSync(
      "git",
      [
        "-C",
        repository,
        "merge-base",
        "--is-ancestor",
        tree.HEAD,
        "refs/heads/main",
      ],
      { windowsHide: true },
    );
    if (ancestor.error || ancestor.status !== 0)
      throw new Error(
        "Commit ist nicht vollständig in main integriert oder Integration nicht prüfbar",
      );
    if (git(owner, ["status", "--porcelain=v1", "--untracked-files=all"]))
      throw new Error("Enthält uncommittete oder neue nicht ignorierte Arbeit");
    const unknown = ignored.filter(
      (relative) => !generated(relative) && !modules(relative),
    );
    if (unknown.length)
      throw new Error(
        `Lokale Zusatzdateien gesondert prüfen: ${unknown.slice(0, 5).join(", ")}`,
      );
    const lastUse = git(owner, [
      "reflog",
      "show",
      "-1",
      "--format=%gD",
      "--date=unix",
      "HEAD",
    ])
      .trim()
      .match(/@\{(\d+)\}/);
    if (!lastUse || Number(lastUse[1]) * 1000 > cutoff)
      throw new Error("Letzte Git-Nutzung zu neu oder nicht bestimmbar");
    // Bind ignored generated data, but do not hash or follow node_modules.
    const bindings = ignored
      .filter(generated)
      .sort()
      .map((relative) => [relative, snapshot(path.join(owner, relative))]);
    if (bindings.some(([, value]) => value.newest > cutoff))
      throw new Error(
        "Build-/Testdaten dieses Worktrees wurden kürzlich verändert",
      );
    worktreeEntry.status = "ready";
    worktreeEntry.reason =
      "Sauber, in main integriert, keine unbekannten Zusatzdateien. Auswahl der ID bestätigt: Arbeitsbereich wird nicht mehr gebraucht";
    worktreeEntry.fingerprint = hash(
      JSON.stringify([
        tree.HEAD,
        tree.branch ?? null,
        ownerThreads.get(owner),
        bindings.map(([relative, value]) => [relative, value.fingerprint]),
        ignored.filter(modules).sort(),
      ]),
    );
    worktreeEntry.bytes = null; // Sources/dependencies overlap other rows and may be shared.
  } catch (error) {
    if (worktreeEntry) {
      worktreeEntry.status = "blocked";
      worktreeEntry.reason = error.message;
    } else
      add(
        owner,
        "protected",
        owner,
        "",
        `Arbeitsbereich nicht vollständig prüfbar: ${error.message}`,
      );
  }
}

if (worktreeEntries.some((entry) => entry.status === "ready")) {
  const links = inventoryDependencyLinks(worktrees);
  for (const entry of worktreeEntries.filter(
    (candidate) => candidate.status === "ready",
  )) {
    const incoming = links.filter(
      (link) =>
        !same(link.owner, entry.target) &&
        (same(link.target, entry.target) || within(link.target, entry.target)),
    );
    if (incoming.length) {
      entry.status = "blocked";
      entry.reason = `Geteilte Abhängigkeit eines anderen Arbeitsbereichs: ${incoming[0].owner}`;
    }
  }
}

addChildren(request.tempRoot, null, (name) => /^netgrid(?:-|$)/i.test(name));
for (const name of ["tmp", "workspace-cleanup", "retired-worktrees"]) {
  addChildren(
    path.join(request.localAppRoot, "NETGRID", name),
    null,
    (child) => name !== "workspace-cleanup" || child !== "inventory",
  );
}

// Only per-run directories produced by these launchers are reviewable.
// Never offer the work root, backup area, stable caches or entire job areas.
if (localWork) {
  for (const [area, pattern] of [
    ["Playwright", /^e2e-[a-zA-Z0-9]{6}$/],
    ["Tests", /^(?:vitest|e2e-runtime)-[a-zA-Z0-9]{6}$/],
    ["ImageProcessing", /^netgrid-chrysalid-[a-zA-Z0-9]{6}$/],
    [
      "Releases",
      /^(?:netgrid-(?:launcher-smoke|release-smoke|updater-smoke|release-audit)|ng-first-run)-[a-zA-Z0-9]{6}$/,
    ],
  ]) {
    addChildren(localWork.jobs[area], null, (name) => pattern.test(name));
  }
}

// Catch current tracked and untracked consumers in main, including new work.
const referenced = entries.filter(
  (entry) =>
    ["worktree", "temporary"].includes(entry.kind) &&
    entry.status !== "blocked",
);
const exceptions = [
  "scripts/cleanup-netgrid-obsolete.plan.json",
  "scripts/test-cleanup-netgrid-obsolete.ps1",
  "scripts/test-cleanup-netgrid-workspace.ps1",
  "docs/runbooks/netgrid-cleanup.md",
];
function checkReferences(directory, batch) {
  if (!batch.length) return;
  const patterns = batch.flatMap((entry) => {
    const values = [
      entry.target,
      slash(entry.target),
      entry.target.replaceAll("\\", "\\\\"),
    ];
    if (entry.kind === "temporary" && entry.owner)
      values.push(slash(path.relative(entry.owner, entry.target)));
    entry.referencePatterns = [...new Set(values)];
    return entry.referencePatterns;
  });
  // Node's UTF-8 stdin avoids console encoding and Windows command-line limits.
  const files = git(
    directory,
    [
      "grep",
      "--untracked",
      "--exclude-standard",
      "-l",
      "-z",
      "-I",
      "-i",
      "-F",
      "-f",
      "-",
      "--",
      ".",
      ...exceptions.map((file) => `:(exclude)${file}`),
    ],
    [0, 1],
    [...new Set(patterns)].join("\n") + "\n",
  )
    .split("\0")
    .filter(Boolean);
  for (const file of files) {
    const content = fs
      .readFileSync(path.join(directory, file), "utf8")
      .toLowerCase();
    for (const entry of batch)
      if (
        entry.referencePatterns.some((pattern) =>
          content.includes(pattern.toLowerCase()),
        )
      ) {
        entry.status = "blocked";
        entry.reason = `Aktueller Verweis in ${same(directory, repository) ? "main" : directory}: ${file}`;
      }
  }
}
checkReferences(repository, referenced);
for (const owner of new Set(
  referenced
    .filter(
      (entry) =>
        entry.kind === "temporary" &&
        entry.owner &&
        !same(entry.owner, repository),
    )
    .map((entry) => entry.owner),
)) {
  checkReferences(
    owner,
    referenced.filter(
      (entry) => entry.kind === "temporary" && entry.owner === owner,
    ),
  );
}

for (const entry of entries) {
  entry.ownerThreadId = ownerThreads.get(entry.owner) ?? null;
}

const result = {
  schemaVersion: 1,
  repositoryRoot: repository,
  commonGitDirectory,
  createdAt: new Date().toISOString(),
  minimumAgeDays: request.minimumAgeDays,
  worktreeCount: worktrees.length,
  workStorage: localWork && !selected ? workUsage(localWork) : null,
  protectionFile,
  protectedScopes,
  entries: entries.sort((left, right) =>
    left.target.localeCompare(right.target, "de"),
  ),
};
// Keep native transport independent of PowerShell's console encoding.
process.stdout.write(
  JSON.stringify(result).replace(
    /[^\x00-\x7f]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  ),
);
