import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  activateCritical,
  assertReplay,
  setupCritical,
} from "../critical-path-maintenance/fixture";

it("publishes the actual paid maintenance HQ discard when the Cam threshold is active, without revealing the search", () => {
  const f = setupCritical(2, "active-cam");
  f.state.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  const before = f.state.corp.archives.slice();
  const after = activateCritical(f.state, "click");
  const added = after.corp.archives.filter((id) => !before.includes(id));
  expect(added).toHaveLength(1);
  const id = added[0]!;
  expect(after.cardInstances[id]?.faceup).toBe(true);
  const runner = getPlayerView(after, "runner");
  expect(runner.pendingChoice).toBeUndefined();
  expect(
    runner.publicEvents.at(-1)?.publicPayload.faceupCorpHqDiscards,
  ).toEqual([
    {
      sourceDefinitionId: 1048,
      discardedDefinitionId: after.cardInstances[id]!.definitionId,
    },
  ]);
  expect(after.corp.credits).toBe(0);
  assertReplay(f.state, after);
});
