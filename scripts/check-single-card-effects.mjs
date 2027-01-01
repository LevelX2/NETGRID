import { readFileSync, writeFileSync } from "node:fs";
import { cardSpecImplementations } from "../packages/cards/src/engine/index.ts";
import {
  singleCardEffectFindings,
  singleCardEffects,
} from "./lib/card-abstraction-contract.mjs";

const file = new URL("./single-card-effects-baseline.json", import.meta.url);
const baseline = JSON.parse(readFileSync(file, "utf8"));
const actual = singleCardEffects(cardSpecImplementations());
const { unexplained, resolved } = singleCardEffectFindings(actual, baseline);

if (process.argv.includes("--prune")) {
  const open = (key) => !resolved.includes(key);
  const pruned = {
    existing: baseline.existing.filter(open),
    justified: Object.fromEntries(
      Object.entries(baseline.justified).filter(([key]) => open(key)),
    ),
  };
  writeFileSync(file, `${JSON.stringify(pruned, null, 2)}\n`);
  console.log(`Removed ${resolved.length} resolved entries.`);
} else if (resolved.length > 0)
  console.log(
    `No longer used by a single card, run with --prune: ${resolved.join(", ")}`,
  );

if (unexplained.length > 0) {
  for (const key of unexplained)
    console.error(`${key} is used only by card ${actual.get(key)}.`);
  console.error(
    'Extend a shared effect, or add the key with a reason to "justified" in scripts/single-card-effects-baseline.json.',
  );
  process.exitCode = 1;
} else console.log(`Single-card effects: no new entries (${actual.size}).`);
