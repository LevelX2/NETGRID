import assert from "node:assert/strict";
import { prepare, type Start } from "./corp-paired-decks.mts";
import { runStart } from "./corp-paired-native.mts";

// Separate diagnostic use of the already existing bound free-comparison hook.
// No extra Engine actions, no model, no "force" or synthetic label.
const j = JSON.parse(process.argv[2]!) as Pick<
  Start,
  "id" | "corp" | "runner" | "seed" | "simulationRngSeed"
> & { referenceFinalStateHash: string };
const start = {
  id: j.id,
  corp: j.corp,
  runner: j.runner,
  seed: j.seed,
  simulationRngSeed: j.simulationRngSeed,
  phase: "training",
  block: 1,
  corpGroup: prepare(j.corp).contentHash,
} satisfies Start;
const begin = performance.now();
const result = runStart(start);
if ("reference" in result && result.reference)
  assert.equal(
    result.reference.finalStateHash,
    j.referenceFinalStateHash,
    "differs from sealed B observation",
  );
// Strip model feature vectors from the diagnostic result. No training takes place.
const out =
  result.status === "pair"
    ? {
        ...result,
        pair: { target: result.pair.target, group: result.pair.group },
      }
    : result;
console.log(
  JSON.stringify({
    start: j.id,
    result: out,
    wallSeconds: (performance.now() - begin) / 1000,
    usage: process.resourceUsage(),
  }),
);
