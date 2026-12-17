import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { chosenProgram, forcedRecallFixture } from "../forced-recall/fixture";
import {
  apply,
  assertReplay,
  hostOperations,
  offer,
  score,
  VAULT,
} from "./fixture";

it("plays a fully funded, targeted Forced Recall from the scored Vault, not from HQ", () => {
  const { state, source, installed } = forcedRecallFixture();
  const vault = addRezzedCorpRootForTest(state, VAULT, "r1", "vault");
  Object.assign(state.cardInstances[vault]!, {
    advancementCounters: 5,
    faceup: false,
    rezzed: false,
  });
  const scored = score(state, vault);
  const hosted = hostOperations(scored, [source]);
  expect(hosted.corp.hq).not.toContain(source);
  expect(hosted.corp.archives).not.toContain(source);
  expect(getPlayerView(hosted, "runner").pendingChoice).toBeUndefined();
  const play = offer(
    hosted,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === source &&
      a.payload?.runnerTitleRecallTargetDefinitionId === chosenProgram,
  );
  expect(play.payload?.corpOperationHostId).toBe(vault);
  expect(play.costs).toEqual([{ clicks: 1, credits: 7 }]);
  const after = apply(hosted, play);
  expect(after.corp.credits).toBe(0);
  expect(after.runner.grip).toEqual(expect.arrayContaining(installed));
  expect(after.corp.archives).toContain(source);
  expect(
    getLegalActions(after, "corp").some(
      (a) => a.type === "play_operation" && a.source === source,
    ),
  ).toBe(false);
  assertReplay(state, after);
});
