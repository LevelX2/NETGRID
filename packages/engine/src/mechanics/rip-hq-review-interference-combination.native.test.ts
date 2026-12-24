import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "../index";
import { apply, applyChoices } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  addRunnerHandCard,
  electronicInterference,
  interferenceCorpChoice,
} from "../../../../tests/cards/electronic-interference/fixture";
import {
  raldoFixture,
  reachRaldoOutcome,
} from "../../../../tests/cards/hq-operation-review/fixture";

it("the successful private HQ replacement unlocks R023, whose hidden response uses the reduced post-Raldo HQ", () => {
  const f = raldoFixture({
    credits: 7,
    seed: "raldo-interference-combination",
  });
  f.before.runner.clicks = 2;
  const eventId = "combined-electronic-interference";
  addRunnerHandCard(f.before, eventId, electronicInterference);
  addRunnerHandCard(f.before, "interference-surplus-a", 306);
  addRunnerHandCard(f.before, "interference-surplus-b", 306);
  const review = reachRaldoOutcome(f);
  const raldo = applyChoices(review, "runner", ["hq_review_1", "hq_review_3"]);
  expect(raldo.corp.hq).toHaveLength(2);
  expect(raldo.runner.credits).toBe(5);
  const played = apply(
    raldo,
    "runner",
    (a) => a.type === "play_event" && a.source === eventId,
  );
  expect(played.runner.credits).toBe(0);
  const pick = played.pendingChoice!.options.slice(0, 3);
  const runner = applyChoices(
    played,
    "runner",
    pick.map((o) => o.id),
  );
  expect(runner.pendingChoice?.source).toBe(interferenceCorpChoice);
  expect(runner.pendingChoice?.minSelections).toBe(2);
  expect(runner.pendingChoice!.options.map((o) => o.value).sort()).toEqual(raldo.corp.hq.slice().sort());
  expect(getPlayerView(runner, "runner").pendingChoice).toBeUndefined();
  const result = applyChoices(
    runner,
    "corp",
    runner.pendingChoice!.options.map((o) => o.id),
  );
  expect(result.corp.hq).toHaveLength(0);
  expect(played.runner.grip.length - result.runner.grip.length).toBe(3);
  expect(result.cardInstances[f.targetIds[0]!]?.faceup).toBe(true);
  expect(result.cardInstances[f.targetIds[1]!]?.faceup).toBe(false);
  expect(
    replayEvents(f.before, result.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
});
