import {
  lstatSync,
  realpathSync,
  linkSync,
  mkdtempSync,
  mkdirSync,
  renameSync,
  rmSync,
  rmdirSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { basename, dirname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { workDirectories } from "../netgrid-work.mjs";

const name = "deck-lab-rolling.sqlite";
const stat = (p) => lstatSync(p, { throwIfNoEntry: false, bigint: true });

function targetState(path) {
  const file = stat(path);
  if (
    (file && (!file.isFile() || file.nlink !== 1n)) ||
    ["-wal", "-shm", "-journal"].some((suffix) => stat(path + suffix))
  ) {
    throw Error("lab_backup_unsafe_target");
  }
  return file && [file.dev, file.ino, file.size, file.mtimeNs].join(":");
}

function snapshotCounts(db) {
  if (
    !db
      .prepare("SELECT value FROM registry_meta WHERE key='schema_version'")
      .get()?.value
  )
    throw Error("lab_backup_schema");
  const totals = ["pairings", "games", "reports"];
  // The first synchronization creates the two measurement tables.
  for (const name of ["deck_performance_games", "deck_performance_lab"]) {
    if (
      db
        .prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?")
        .get(name)
    )
      totals.push(name);
  }
  return new Map(
    totals.map((table) => [
      table,
      db.prepare("SELECT count(*) AS n FROM " + table).get().n,
    ]),
  );
}

async function validate(path, previous, verify) {
  const copy = new DatabaseSync(path);
  try {
    // One closed file must be sufficient for recovery and atomic replacement.
    if (
      copy.prepare("PRAGMA journal_mode=DELETE").get().journal_mode !== "delete"
    )
      throw Error("lab_backup_journal");
    const checks = copy.prepare("PRAGMA quick_check").all();
    if (
      checks.length !== 1 ||
      checks[0].quick_check !== "ok" ||
      copy.prepare("PRAGMA foreign_key_check").get()
    )
      throw Error("lab_backup_invalid");
    copy.exec("PRAGMA query_only=ON");
    await verify?.(copy, path);
    const counts = snapshotCounts(copy);
    if (
      previous &&
      [...previous].some(
        ([table, n]) => !counts.has(table) || n > counts.get(table),
      )
    )
      throw Error("lab_backup_regression");
  } finally {
    copy.close();
  }
}

// The repository's shared database is identified by its actual storage,
// independently of --db, test overrides and the calling worktree.
export function primaryEvidencePath(cwd = import.meta.dirname) {
  const common = execFileSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir"],
    { cwd, encoding: "utf8", windowsHide: true },
  ).trim();
  return resolve(common, "..", "data/local/ai-selfplay-evidence.sqlite");
}

function rollingTarget(source) {
  const location = source.location();
  if (!location) throw Error("NETGRID_EVIDENCE_FILE_REQUIRED");
  const file = realpathSync.native(location);
  const info = stat(file);
  if (
    !info?.isFile() ||
    info.nlink !== 1n ||
    basename(file).toLowerCase() === name ||
    file.toLowerCase().endsWith(".isolated-backup.sqlite")
  )
    throw Error("NETGRID_EVIDENCE_BACKUP_SOURCE_INVALID");
  const primary = primaryEvidencePath();
  const actual = stat(primary);
  if (actual && (!actual.isFile() || actual.nlink !== 1n))
    throw Error("NETGRID_EVIDENCE_BACKUP_SOURCE_INVALID");
  if (actual && actual.dev === info.dev && actual.ino === info.ino) {
    return join(workDirectories().backups.aiEvidence, name);
  }
  // An isolated test database must never publish over the shared copy.
  return file + ".isolated-backup.sqlite";
}

export async function backupEvidenceRegistry(source, outputPath, options = {}) {
  const additional = options.additional === true;
  if (
    additional !== (outputPath !== undefined) ||
    (additional && (typeof outputPath !== "string" || !outputPath.trim()))
  )
    throw Error("NETGRID_EVIDENCE_ADDITIONAL_REQUEST_REQUIRED");
  const rolling = rollingTarget(source);
  const target = additional ? resolve(outputPath) : rolling;
  const directory = dirname(target);
  if (additional) {
    if (
      basename(target).toLowerCase() === name ||
      target.toLowerCase().endsWith(".isolated-backup.sqlite") ||
      /(?:-wal|-shm|-journal|\.lock)$/i.test(target) ||
      basename(target).toLowerCase() === "ai-selfplay-evidence.sqlite" ||
      target === rolling
    )
      throw Error("NETGRID_EVIDENCE_RESERVED_TARGET");
    if (targetState(target)) throw Error("NETGRID_EVIDENCE_TARGET_EXISTS");
    mkdirSync(directory, { recursive: true });
  }
  const lock = rolling + ".lock";
  mkdirSync(lock);
  try {
    const initial = targetState(target);
    if (additional && initial) throw Error("NETGRID_EVIDENCE_TARGET_EXISTS");
    let previous;
    if (initial) {
      const prior = new DatabaseSync(target, { readOnly: true });
      try {
        previous = snapshotCounts(prior);
      } finally {
        prior.close();
      }
    }
    const stage = mkdtempSync(join(directory, ".deck-lab-backup-"));
    try {
      const file = join(stage, name);
      await backup(source, file, { rate: 1024 });
      await validate(file, previous, options.verify);
      if (!targetState(file) || initial !== targetState(target))
        throw Error("lab_backup_changed");
      // Creating a new link is exclusive even if another writer races publication.
      if (additional) linkSync(file, target);
      else renameSync(file, target);
      return target;
    } finally {
      rmSync(stage, { recursive: true });
    }
  } finally {
    rmdirSync(lock);
  }
}
