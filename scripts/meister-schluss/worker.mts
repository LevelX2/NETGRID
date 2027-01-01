import assert from "node:assert/strict";
import { settings } from "../meister-c3/development.mts";
import { play } from "../meister-zwischen/capture.mts";
import { confirmSources } from "./admission.mts";
import { pack } from "./evidence.mts";
import type { Job } from "./runner.mts";
import { deliver } from "./delivery.mts";

// No command-line path to a single game or to a different search method.
assert(process.send && process.connected, "meister:missing_parent");
process.once("message", async ({ code, revision, deal, remaining }: Job) => {
  confirmSources(code);
  const config = settings(deal.start);
  assert(
    config.replayPolicy === "always" &&
      config.agendaPointsToWin === 7 &&
      config.rulesFormatId === "unlimited" &&
      config.maxActions === 600 &&
      config.corpDifficulty === "hard" &&
      config.runnerDifficulty === "hard",
  );
  assert.deepEqual(
    remaining,
    deal.order.slice(deal.order.length - remaining.length),
  );
  process.send!({ ready: deal.start.id });
  for (const arm of remaining) {
    assert(arm === "reference" || arm === "pre_stage_2");
    const result = play(deal.start, arm, false, config.maxActions);
    confirmSources(code);
    await deliver(arm, pack(revision, result));
  }
  process.disconnect();
});
