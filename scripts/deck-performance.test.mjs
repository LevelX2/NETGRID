import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deckProfiles } from "./deck-performance.mjs";

test("profiles use the pooled points rate and count missed starts after every reached turn", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE deck_performance_samples (
        recorded_at TEXT DEFAULT CURRENT_TIMESTAMP, id INTEGER PRIMARY KEY,
        side TEXT DEFAULT 'runner', controller TEXT, deck TEXT DEFAULT 'Example',
        list_hash TEXT DEFAULT 'r', opponent_list_hash TEXT,
        turns INTEGER,points INTEGER,economy REAL,throughput REAL,tempo INTEGER,flow REAL
      );
      INSERT INTO deck_performance_samples(controller,opponent_list_hash,turns,points,economy,throughput,tempo,flow)
       VALUES ('ai','a',5,0,1.0,1.0,2,100), ('ai','b',15,7,NULL,0.6,NULL,60),
         ('human','a',10,3,2.0,0.5,4,NULL);
    `);
    const profiles = deckProfiles(db);
    assert.equal(profiles.length, 2);
    const ai = profiles.find((r) => r.controller === "ai");
    assert.equal(ai.games, 2);
    assert.equal(ai.opponents, 2);
    assert.equal(ai.throughput, 0.8);
    assert.equal(ai.economy, 1);
    assert.equal(ai.missingEconomy, 1);
    assert.equal(ai.flow, 80);
    assert.equal(ai.tempo, null);
    assert.equal(ai.neverStarted, 1);
    assert.equal(ai.effectiveness, 3.5);
    assert.equal(profiles.find((r) => r.controller === "human").flow, null);
    assert.deepEqual(
      deckProfiles(db, { opponents: true })
        .map((row) => [row.controller, row.opponent_list_hash])
        .sort(),
      [
        ["ai", "a"],
        ["ai", "b"],
        ["human", "a"],
      ],
    );
  } finally {
    db.close();
  }
});
