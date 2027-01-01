import {
  lstatSync,
  mkdtempSync,
  mkdirSync,
  renameSync,
  rmSync,
  rmdirSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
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

function validate(path, previous) {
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

export async function rollBackup(source, directory) {
  const target = join(directory, name);
  const lock = target + ".lock";
  mkdirSync(lock);
  try {
    const initial = targetState(target);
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
      validate(file, previous);
      if (!targetState(file) || initial !== targetState(target))
        throw Error("lab_backup_changed");
      renameSync(file, target);
      return target;
    } finally {
      rmSync(stage, { recursive: true });
    }
  } finally {
    rmdirSync(lock);
  }
}

if (import.meta.main) {
  const primary = resolve(
    execFileSync(
      "git",
      ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      { cwd: import.meta.dirname, encoding: "utf8", windowsHide: true },
    ).trim(),
    "..",
  );
  const path = join(primary, "data/local/ai-selfplay-evidence.sqlite");
  const source = new DatabaseSync(path, { readOnly: true });
  try {
    console.log(await rollBackup(source, workDirectories().backups.aiEvidence));
    if (
      resolve(import.meta.dirname, "../..") === primary &&
      !process.env.NETGRID_LAB_TEST_DIR
    ) {
      const { tsImport } = await import("tsx/esm/api");
      const { archiveAfterBackup } = await tsImport(
        "./archive.mjs",
        import.meta.url,
      );
      const result = archiveAfterBackup();
      if (result?.errors.length)
        throw Error("lab_archive_failed: " + JSON.stringify(result.errors));
    }
  } finally {
    source.close();
  }
}
