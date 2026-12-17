import { runStart } from "./corp-paired-native.mts";
import type { Start } from "./corp-paired-decks.mts";
import type { Model } from "./corp-paired-model.mts";
import { hash } from "./corp-paired-decks.mts";

type Models = { linear: Model; neural: Model };
const { start, models } = JSON.parse(process.argv[2]!) as {
  start: Start;
  models?: Models;
};
const begin = performance.now();
const result = runStart(start, models);
const deterministic =
  result.status === "evaluation"
    ? {
        ...result,
        seconds: 0,
        comparisons: result.comparisons.map((c) => ({ ...c, seconds: 0 })),
      }
    : { ...result, seconds: 0, counterfactualSeconds: 0 };
console.log(
  JSON.stringify({
    result,
    maxRssKiB: process.resourceUsage().maxRSS,
    elapsedSeconds: (performance.now() - begin) / 1000,
    outcomeHash: hash(deterministic),
  }),
);
