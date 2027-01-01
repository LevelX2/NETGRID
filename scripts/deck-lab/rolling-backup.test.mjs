import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  linkSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { rollBackup } from "./rolling-backup.mjs";

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "netgrid-lab-rolling-"));
  const db = new DatabaseSync(join(dir, "source.sqlite"));
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true });
  });
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE registry_meta(key TEXT PRIMARY KEY, value TEXT);
    INSERT INTO registry_meta VALUES ('schema_version','1');
    CREATE TABLE pairings(id INTEGER PRIMARY KEY);
    CREATE TABLE games(pairing INTEGER REFERENCES pairings(id));
    CREATE TABLE reports(id INTEGER);
    CREATE TABLE deck_performance_games(id INTEGER);
    CREATE TABLE deck_performance_lab(sample TEXT);
    INSERT INTO pairings VALUES (1);`);
  return { dir, db };
}

test("publishes a standalone snapshot including WAL and replaces it at the same path", async (t) => {
  const { db, dir } = setup(t);
  const target = await rollBackup(db, dir);
  db.exec("insert into pairings values (2)");
  assert.equal(await rollBackup(db, dir), target);
  const copy = new DatabaseSync(target, { readOnly: true });
  try {
    assert.equal(copy.prepare("select count(*) as n from pairings").get().n, 2);
    assert.equal(
      copy.prepare("pragma journal_mode").get().journal_mode,
      "delete",
    );
  } finally {
    copy.close();
  }
  assert.deepEqual(
    readdirSync(dir).filter((x) => x.includes("deck-lab")),
    ["deck-lab-rolling.sqlite"],
  );
});
test("failed validation leaves last checked backup untouched and releases the lock", async (t) => {
  const { db, dir } = setup(t);
  const target = await rollBackup(db, dir);
  const prev = readFileSync(target);
  await assert.rejects(
    rollBackup(db, dir, () => {
      throw Error("contents_changed");
    }),
    /contents_changed/,
  );
  assert.deepEqual(readFileSync(target), prev);
  db.exec("pragma foreign_keys=off; insert into games values (9)");
  await assert.rejects(rollBackup(db, dir), /lab_backup_invalid/);
  assert.deepEqual(readFileSync(target), prev);
  db.exec("delete from games");
  assert.equal(await rollBackup(db, dir), target);
});
test("concurrent writers, companion files and external hard links block replacement", async (t) => {
  const { db, dir } = setup(t);
  const first = rollBackup(db, dir);
  await assert.rejects(rollBackup(db, dir), { code: "EEXIST" });
  const target = await first;
  writeFileSync(target + "-wal", "busy");
  await assert.rejects(rollBackup(db, dir), /lab_backup_unsafe_target/);
  rmSync(target + "-wal");
  linkSync(target, join(dir, "held.sqlite"));
  await assert.rejects(rollBackup(db, dir), /lab_backup_unsafe_target/);
});
test("an empty or truncated registry cannot replace the last full copy", async (t) => {
  const { db, dir } = setup(t);
  const target = await rollBackup(db, dir);
  const prev = readFileSync(target);
  db.exec("delete from pairings");
  await assert.rejects(rollBackup(db, dir), /lab_backup_regression/);
  assert.deepEqual(readFileSync(target), prev);
});
test("initial backup works before the first measurement import", async (t) => {
  const { db, dir } = setup(t);
  db.exec("DROP TABLE deck_performance_lab; DROP TABLE deck_performance_games");
  const target = await rollBackup(db, dir);
  db.exec(
    "CREATE TABLE deck_performance_games(id INTEGER); CREATE TABLE deck_performance_lab(sample TEXT)",
  );
  assert.equal(await rollBackup(db, dir), target);
  db.exec("DROP TABLE deck_performance_lab");
  await assert.rejects(rollBackup(db, dir), /lab_backup_regression/);
});
