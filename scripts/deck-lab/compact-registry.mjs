import { createHash } from "node:crypto";
import { packEvidence, unpackEvidence } from "../lib/evidence-compression.mjs";
import {
  packTurnText,
  unpackTurnText,
} from "../../packages/ai/src/deck-performance-storage.ts";

const columns = {
  pairings: "reproduction_json",
  reports: "html_body",
  deck_performance_games: "turns",
};

function unpack(column, value) {
  if (column !== "turns") return unpackEvidence(value);
  // A prior summary contains no turn array. Never manufacture one.
  return JSON.parse(value)?.storage === "lab-summary-1"
    ? value
    : unpackTurnText(value);
}

function pack(column, text) {
  if (column !== "turns") return packEvidence(text);
  return JSON.stringify(packTurnText(text));
}

// The full scan belongs to an explicit maintenance window, not the hot path.
// Hash the logical bytes and row identities, including the transfer cursors.
export function inspectRegistry(db, changes) {
  const hash = createHash("sha256");
  const counts = {};
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all();
  for (const { name } of tables) {
    if (!/^[a-zA-Z0-9_]+$/.test(name)) throw Error("registry_table_name");
    const column = Object.hasOwn(columns, name) ? columns[name] : null;
    const size = column ? ",octet_length(" + column + ") AS _bytes" : "";
    const rows = db.prepare(
      "SELECT rowid AS _id,*" + size + ' FROM "' + name + '" ORDER BY rowid',
    );
    hash.update(JSON.stringify(name));
    let count = 0;
    for (const row of rows.iterate()) {
      if (column) {
        const original = row[column];
        if (Buffer.byteLength(original) !== row._bytes)
          throw Error("registry_text_length");
        const plain = unpack(column, original);
        if (
          changes &&
          plain === original &&
          (column !== "turns" || Array.isArray(JSON.parse(plain)))
        ) {
          const encoded = pack(column, plain);
          if (unpack(column, encoded) !== plain)
            throw Error("registry_roundtrip");
          changes.push({ name, id: row._id, encoded });
        }
        // Avoid stringifying large evidence documents a second time.
        row[column] = createHash("sha256").update(plain).digest("hex");
        delete row._bytes;
      }
      hash.update(JSON.stringify(row));
      count++;
    }
    counts[name] = count;
  }
  for (const name of Object.keys(columns))
    if (!Object.hasOwn(counts, name)) throw Error("registry_table_missing");
  return { counts, hash: hash.digest("hex") };
}

export function verifyContents(db, expected) {
  if (
    db.prepare("PRAGMA quick_check").get().quick_check !== "ok" ||
    db.prepare("PRAGMA foreign_key_check").get() ||
    inspectRegistry(db).hash !== expected
  )
    throw Error("registry_contents_changed");
}

export function compactRegistry(db) {
  const changes = [];
  const version = () => db.prepare("PRAGMA data_version").get().data_version;
  const initial = version();
  const before = inspectRegistry(db, changes);
  const updated = {};
  if (changes.length) {
    // All compression and round-trip checks precede the writer lock.
    db.exec("BEGIN IMMEDIATE");
    try {
      if (initial !== version()) throw Error("registry_concurrent_writer");
      const statements = new Map(
        Object.entries(columns).map(([name, col]) => [
          name,
          db.prepare("UPDATE " + name + " SET " + col + "=? WHERE rowid=?"),
        ]),
      );
      for (const { name, id, encoded } of changes) {
        if (statements.get(name).run(encoded, id).changes !== 1)
          throw Error("registry_row_missing");
        updated[name] = (updated[name] ?? 0) + 1;
      }
      changes.length = 0;
      verifyContents(db, before.hash);
      db.exec("COMMIT");
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    }
  }
  if (db.prepare("PRAGMA freelist_count").get().freelist_count)
    db.exec("VACUUM");
  verifyContents(db, before.hash);
  return { ...before, updated };
}

if (import.meta.main) {
  const { realpathSync, lstatSync } = await import("node:fs");
  const { join, resolve } = await import("node:path");
  const { execFileSync } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { workDirectories } = await import("../netgrid-work.mjs");
  const { backupEvidenceRegistry } = await import("../lib/evidence-backup.mjs");
  const primary = resolve(
    execFileSync(
      "git",
      ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      { encoding: "utf8", windowsHide: true },
    ).trim(),
    "..",
  );
  if (
    process.argv.length !== 3 ||
    process.argv[2] !== "--apply" ||
    process.cwd() !== primary ||
    resolve(import.meta.dirname, "../..") !== primary
  )
    throw Error("registry_primary_apply_required");
  const path = join(primary, "data/local/ai-selfplay-evidence.sqlite");
  const file = lstatSync(path);
  if (!file.isFile() || file.nlink !== 1 || realpathSync.native(path) !== path)
    throw Error("registry_path_invalid");
  workDirectories(); // Check the configured backup location before compaction.
  const db = new DatabaseSync(path, { timeout: 15000 });
  try {
    db.exec("PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL");
    const result = compactRegistry(db);
    const copy = await backupEvidenceRegistry(db, undefined, {
      verify: (candidate) => verifyContents(candidate, result.hash),
    });
    const checkpoint = db.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get();
    console.log(
      JSON.stringify({
        ...result,
        checkpoint,
        before: file.size,
        after: lstatSync(path).size,
        backup: lstatSync(copy).size,
      }),
    );
  } finally {
    db.close();
  }
}
