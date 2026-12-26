import { readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import catalog from "../data/decks/standard-deck-catalog-1.0.0.json";
import {
  FIRST_BLOOD_REVISION,
  deriveFirstBloodPaths,
} from "../packages/ai/src/first-blood";
import {
  bindEditorFacts,
  type EditorFacts,
} from "../apps/web/app/api/decks/strategy-profile/first-blood-editor";

const file = new URL("../data/decks/first-blood-v1.json", import.meta.url);
const profiles: Record<string, EditorFacts> = {};
let active = 0;
for (const source of catalog.decks) {
  if (source.status !== "active") continue;
  active++;
  if (source.side !== "runner" && source.side !== "corp")
    throw Error("first_blood_side:" + source.standardDeckId);
  const input = bindEditorFacts({
    ...source,
    side: source.side,
    deckId: source.standardDeckId,
    deckVersion: source.version,
    createdAt: catalog.curatedAt,
    updatedAt: catalog.curatedAt,
  });
  if (input.status !== "ready")
    throw Error(
      "first_blood_invalid:" +
        source.standardDeckId +
        ":" +
        JSON.stringify(input.issues),
    );
  profiles[input.key] ??= input.calculate();
}
const expected = { revision: FIRST_BLOOD_REVISION, profiles };
if (process.argv.includes("--write")) {
  // One line per normalized list keeps catalogue changes reviewable.
  const entries = Object.entries(profiles).map(
    ([key, value]) =>
      "    " + JSON.stringify(key) + ": " + JSON.stringify(value),
  );
  writeFileSync(
    file,
    '{\n  "revision": ' +
      JSON.stringify(expected.revision) +
      ',\n  "profiles": {\n' +
      entries.join(",\n") +
      "\n  }\n}\n",
  );
}
if (!isDeepStrictEqual(JSON.parse(readFileSync(file, "utf8")), expected)) {
  throw Error("first_blood_catalog_stale: corepack pnpm generate:first-blood");
}
console.log("First Blood OK", {
  active,
  profiles: Object.keys(profiles).length,
});

// Count normalized editor profiles, never private lists or match decisions.
if (process.argv.includes("--summary")) {
  for (const side of ["runner", "corp"] as const) {
    const readings = Object.values(profiles)
      .filter((p) => p.side === side)
      .map(deriveFirstBloodPaths);
    const goals: Record<string, number> = {};
    const patterns: Record<string, number> = {};
    let entries = 0;
    let unresolved = 0;
    let directives = 0;
    for (const r of readings) {
      const key = r.strategy.mainGoal ?? r.strategy.identification;
      goals[key] = (goals[key] ?? 0) + 1;
      for (const path of r.strategy.paths)
        patterns[path.id] = (patterns[path.id] ?? 0) + 1;
      entries += r.strategy.cards.length;
      unresolved += r.strategy.cards.filter(
        (c) => c.assignment === "open",
      ).length;
      directives += r.directives.length;
    }
    console.log(side, {
      revision: readings[0]?.revision,
      profiles: readings.length,
      goals,
      patterns,
      entries,
      unresolved,
      directives,
      withDirectives: readings.filter((r) => r.directives.length > 0).length,
    });
  }
}
