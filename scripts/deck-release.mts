// Run before bundling. Only this explicitly curated product file may travel.
// Never inspect a developer's registry, server runtime, or a job directory.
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
  (args.length !== 2 || !/^[0-9a-f]{40}$/.test(build.revision))
)
  throw Error("performance_release_arguments");

if (!build.buildNumber)
  throw Error("performance_release_full_history_required");
const references: unknown = JSON.parse(
  readFileSync(
    new URL("../data/decks/deck-references-1.json", import.meta.url),
    "utf8",
  ),
);
const db = new DatabaseSync(":memory:");
try {
  installDeckReferences(db, references, {
    revision: build.revision,
    buildNumber: build.buildNumber,
  });
  const { n } = db
    .prepare("SELECT COUNT(*) AS n FROM deck_performance_members")
    .get()!;
  const { games } = db
    .prepare("SELECT COUNT(*) AS games FROM deck_performance_games")
    .get()!;
  const expected = (references as { count: number }[]).reduce(
    (total, packet) => total + packet.count,
    0,
  );
  if (Number(n) !== Number(games) * 2 || Number(games) !== expected)
    throw Error("performance_reference_overlap");
} finally {
  db.close();
}
process.stdout.write(JSON.stringify({ ...build, references }));
