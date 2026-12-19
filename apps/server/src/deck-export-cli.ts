import { DatabaseSync } from "node:sqlite";
import { isAbsolute } from "node:path";
import { exportPerformance } from "@netgrid/ai/deck-performance-transfer";

// Read-only Linux companion. It needs no game-service configuration or keys.
const [file, after, ...extra] = process.argv.slice(2);
if (
  !file ||
  !isAbsolute(file) ||
  extra.length ||
  (after !== undefined && !/^[a-f0-9]{64}$/.test(after))
)
  throw Error("performance_export_arguments");
const db = new DatabaseSync(file, { readOnly: true });
try {
  db.exec("PRAGMA query_only=ON; PRAGMA busy_timeout=15000; BEGIN");
  console.log(JSON.stringify(exportPerformance(db, "vps", after ?? null)));
} finally {
  db.close();
}
