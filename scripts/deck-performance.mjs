import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { resolveDefaultEvidenceDatabasePath } from "./lib/ai-selfplay-evidence-registry.mjs";

const round = (value) => Number(value.toFixed(3));
function mean(rows, key) {
  const values = rows.map((r) => r[key]).filter(Number.isFinite);
  return values.length
    ? round(values.reduce((a, b) => a + b, 0) / values.length)
    : null;
}

// As in the original comparison: runs which never start rank last.
function medianStart(rows) {
  const t = rows.map((r) => r.tempo ?? Infinity).sort((a, b) => a - b);
  const mid =
    (t[Math.floor((t.length - 1) / 2)] + t[Math.floor(t.length / 2)]) / 2;
  return Number.isFinite(mid) ? mid : null;
}

export function deckProfiles(db, { opponents = false } = {}) {
  const groups = new Map();
  const columns = [
    "version",
    "revision",
    "format",
    "rules",
    "trace_rules",
    "target",
    "side",
    "list_hash",
    "deck_version",
    "controller",
    "difficulty",
    "profile",
    "opponent_controller",
    "opponent_difficulty",
    "opponent_profile",
    ...(opponents ? ["opponent_list_hash", "opponent_version"] : []),
  ];
  for (const row of db
    .prepare(
      "SELECT * FROM deck_performance_samples ORDER BY recorded_at,id,side",
    )
    .iterate()) {
    const key = JSON.stringify(columns.map((c) => row[c]));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.values()].map((rows) => {
    const first = rows[0];
    const total = (key) => rows.reduce((n, r) => n + r[key], 0);
    return {
      ...Object.fromEntries(columns.map((k) => [k, first[k]])),
      deck: first.deck,
      ...(opponents ? { opponent: first.opponent } : {}),
      games: rows.length,
      opponents: new Set(rows.map((r) => r.opponent_list_hash)).size,
      economy: mean(rows, "economy"),
      throughput: mean(rows, "throughput"),
      tempo: medianStart(rows),
      flow: mean(rows, "flow"),
      effectiveness: round((10 * total("points")) / total("turns")),
      missingEconomy: rows.filter((r) => r.economy === null).length,
      missingFlow: rows.filter((r) => r.flow === null).length,
      neverStarted: rows.filter((r) => r.tempo === null).length,
      wins: rows.filter((r) => r.winner === r.side).length,
    };
  });
}
function main() {
  const { values } = parseArgs({
    options: { db: { type: "string" }, opponents: { type: "boolean" } },
  });
  const path = values.db
    ? resolve(values.db)
    : resolveDefaultEvidenceDatabasePath();
  if (!existsSync(path)) throw Error("Keine lokale Evidenzdatenbank gefunden.");
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_schema WHERE type='view' AND name='deck_performance_samples'",
        )
        .get()
    )
      throw Error("Diese Datenbank enthält noch keine Deckmessungen.");
    const counts = db
      .prepare(
        `SELECT source,purpose,result->>'$.status' AS status,COUNT(*) AS games
       FROM deck_performance_games GROUP BY source,purpose,status ORDER BY source,purpose,status`,
      )
      .all();
    console.log(
      JSON.stringify({ counts, profiles: deckProfiles(db, values) }, null, 2),
    );
  } finally {
    db.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
