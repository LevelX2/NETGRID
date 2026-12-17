import { observedDoorwayFixture } from "../observed-doorway/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function beagleTrace(first: number, second: number, bid: number) {
  const f = observedDoorwayFixture(false, 1115, 1180, {
    first,
    second: { definitionId: 248, counters: second },
  });
  const opened = apply(f.encounter, "runner", (a) => a.type === "continue_run");
  const runnerBid = applyChoice(opened, "corp", `bid_${bid}`);
  const result = applyChoice(runnerBid, "runner", "bid_0");
  return { ...f, opened, runnerBid, result };
}
