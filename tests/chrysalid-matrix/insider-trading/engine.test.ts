import { expect, it } from "vitest";
import { apply, assertReplay, offers, paid, ready } from "./fixture";
import { lastCorpTurnScoring } from "../../../packages/engine/src/game/corp/recent-corp-agenda-score";

it("does not count a non-Asset or accept C034 point payment as a scoring event", () => {
  const f = ready({ asset: false, pay: true });
  expect(lastCorpTurnScoring(f.runner)).toEqual({
    scoredAsset: false,
    points: 2,
  });
  expect(offers(f.runner, f.cards)).toEqual([]);
  assertReplay(f.before, f.runner);
});

it("counts all actual scores of that turn despite C034 payment and limits the three copies jointly", () => {
  const f = paid();
  expect(lastCorpTurnScoring(f.runner)).toEqual({
    scoredAsset: true,
    points: 4,
  });
  expect(f.after.runner.credits).toBe(12);
  expect(offers(f.after, f.cards)).toHaveLength(2);
  const again = apply(f.after, offers(f.after, f.cards)[0]!);
  expect(again.runner.credits).toBe(24);
  expect(offers(again, f.cards)).toEqual([]);
  expect(again.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerLastCorpScorePayout: true,
    runnerLastCorpScoredPoints: 4,
    runnerLastCorpScorePayoutCredits: 12,
  });
  expect(
    f.runner.eventLog
      .filter((e) => e.type === "score_agenda")
      .slice(-2)
      .map((e) => e.publicPayload.corpAgendaPointsAtScore),
  ).toEqual([2, 2]);
  assertReplay(f.before, again);
});
