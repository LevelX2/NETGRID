import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { resolveDefaultEvidenceDatabasePath } from "./lib/ai-selfplay-evidence-registry.mjs";

import { deckProfiles } from "../packages/ai/src/deck-performance-profiles.ts";
export { deckProfiles };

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
