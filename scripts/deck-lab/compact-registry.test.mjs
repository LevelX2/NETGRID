import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { compactRegistry, inspectRegistry } from "./compact-registry.mjs";
import { unpackEvidence } from "../lib/evidence-compression.mjs";
import { unpackTurnText } from "../../packages/ai/src/deck-performance-storage.ts";

function sample(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`CREATE TABLE pairings(reproduction_json TEXT NOT NULL);
    CREATE TABLE reports(html_body TEXT NOT NULL);
    CREATE TABLE deck_performance_games(turns TEXT NOT NULL);
    INSERT INTO pairings VALUES ('{"tag":"Ä😀"}');
    INSERT INTO deck_performance_games VALUES ('[ { "serial": 2 } ]'), ('{"storage":"lab-summary-1"}');`);
  db.prepare("INSERT INTO reports VALUES (?)").run(
    "<p>Ä😀\r\n</p>".repeat(100),
  );
  return db;
}

test("compression restores exact bytes and keeps previous summaries and row identities", (t) => {
  const db = sample(t);
  const first = inspectRegistry(db);
  const result = compactRegistry(db);
  assert.equal(result.hash, first.hash);
  assert.deepEqual(result.updated, {
    pairings: 1,
    reports: 1,
    deck_performance_games: 1,
  });
  assert.deepEqual(compactRegistry(db).updated, {});
  const text = db.prepare("SELECT html_body FROM reports").get().html_body;
  assert.equal(unpackEvidence(text), "<p>Ä😀\r\n</p>".repeat(100));
  assert.throws(() => unpackEvidence(text.slice(0, -5)));
  assert.throws(
    () =>
      unpackEvidence(
        text.replace(/:[a-f0-9]{64}:/, ":" + "0".repeat(64) + ":"),
      ),
    /checksum/,
  );
  const stored = db
    .prepare("SELECT turns FROM deck_performance_games WHERE rowid=1")
    .get().turns;
  assert.equal(unpackTurnText(stored), '[ { "serial": 2 } ]');
  assert.throws(() =>
    unpackTurnText(
      JSON.stringify({ ...JSON.parse(stored), payload: "invalid" }),
    ),
  );
});
test("a changed row rolls the entire conversion back", (t) => {
  const db = sample(t);
  const before = inspectRegistry(db);
  db.exec(
    "CREATE TRIGGER damage AFTER UPDATE ON reports BEGIN UPDATE pairings SET reproduction_json='{}'; END",
  );
  assert.throws(() => compactRegistry(db), /contents_changed/);
  assert.deepEqual(inspectRegistry(db), before);
  assert.equal(
    db.prepare("SELECT reproduction_json FROM pairings").get()
      .reproduction_json,
    '{"tag":"Ä😀"}',
  );
});
