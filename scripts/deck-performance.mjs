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
    const builds = db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE name='deck_performance_builds'",
      )
      .get()
      ? db
          .prepare(
            `SELECT revision,b.build_number AS buildNumber,coalesce(b.excluded,0) AS excluded,count(*) AS games
        FROM deck_performance_games g LEFT JOIN deck_performance_builds b USING(revision)
        GROUP BY revision ORDER BY CAST(b.build_number AS INTEGER),revision`,
          )
          .all()
      : db
          .prepare(
            "SELECT revision, null AS buildNumber,0 AS excluded,count(*) AS games FROM deck_performance_games GROUP BY revision",
          )
          .all();
    console.log(
      JSON.stringify(
        { counts, builds, profiles: deckProfiles(db, values) },
        null,
        2,
      ),
    );
  } finally {
    db.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
