// Check the curated references and, on Linux, the digest-bound synthetic
// supplement from the source archive. No access to local databases here.
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { performanceBuild } from "../packages/ai/src/deck-performance-local.ts";
import { installDeckReferences } from "../packages/ai/src/deck-performance-transfer.ts";

const args = process.argv.slice(2);
const build =
  args.length === 0
    ? performanceBuild(process.cwd())
    : { revision: args[0]!, buildNumber: args[1]! };
if (
  args.length &&
  ((args.length !== 2 && args.length !== 3) ||
    !/^[0-9a-f]{40}$/.test(build.revision))
)
  throw Error("performance_release_arguments");

if (!build.buildNumber)
  throw Error("performance_release_full_history_required");
const references: unknown[] = JSON.parse(
  readFileSync(
    new URL("../data/decks/deck-references-1.json", import.meta.url),
    "utf8",
  ),
);
const labHash = args[2];
let lab: string | undefined;
let combined = references;
if (labHash !== undefined && labHash !== "-") {
  if (!/^[a-f0-9]{64}$/.test(labHash)) throw Error("performance_lab_digest");
  const bytes = readFileSync(labHash + ".json.gz");
  if (createHash("sha256").update(bytes).digest("hex") !== labHash)
    throw Error("performance_lab_digest");
  const extra: unknown = JSON.parse(gunzipSync(bytes).toString("utf8"));
  if (!Array.isArray(extra) || !extra.length)
    throw Error("performance_lab_empty");
  combined = [...references, ...extra];
  lab = bytes.toString("base64");
}
const db = new DatabaseSync(":memory:");
try {
  installDeckReferences(db, combined, {
    revision: build.revision,
    buildNumber: build.buildNumber,
  });
  const { n } = db
    .prepare("SELECT COUNT(*) AS n FROM deck_performance_members")
    .get()!;
  const { games } = db
    .prepare("SELECT COUNT(*) AS games FROM deck_performance_games")
    .get()!;
  const expected = (combined as { count: number }[]).reduce(
    (total, packet) => total + packet.count,
    0,
  );
  if (Number(n) !== Number(games) * 2 || Number(games) !== expected)
    throw Error("performance_reference_overlap");
} finally {
  db.close();
}
process.stdout.write(JSON.stringify({ ...build, references, lab }));
