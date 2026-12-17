import { play } from "./corp-paired-evaluation-v2-native.mts";
import type { Start } from "./corp-paired-decks.mts";
import type { Model } from "./corp-paired-model.mts";
const { start, model } = JSON.parse(process.argv[2]!) as {
  start: Start;
  model?: Model;
};
const time = performance.now();
try {
  const evidence = play(start, model);
  console.log(
    JSON.stringify({
      status: "complete",
      evidence,
      usage: process.resourceUsage(),
      elapsedMs: performance.now() - time,
    }),
  );
} catch (error) {
  console.log(
    JSON.stringify({
      status: "rejected",
      reason: error instanceof Error ? error.message : String(error),
      usage: process.resourceUsage(),
      elapsedMs: performance.now() - time,
    }),
  );
}
