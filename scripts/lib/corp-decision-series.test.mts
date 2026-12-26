import assert from "node:assert/strict";
import { test } from "node:test";
import { reserveGap } from "./corp-economy-report.mts";
import { pairedGames } from "./corp-decision-series.mts";

test("series pairs the same start across variants only once regardless of order", () => {
  const a = {
    start: "a",
    matchId: "ai-sim_1",
    startBinding: "aa",
    version: "one",
    decks: { corp: "one", runner: "two" },
    variant: "Oldboy" as const,
  };
  const b = { ...a, variant: "Maestro H" as const };
  assert.equal(pairedGames([b, a]), 1);
  assert.throws(
    () => pairedGames([a, { ...b, matchId: "other" }]),
    /series:match/,
  );
  assert.throws(() => pairedGames([a]), /missing_partner/);
  assert.throws(() => pairedGames([a, a]), /duplicate/);
  assert.throws(
    () => pairedGames([a, b, { ...a, start: "again" }]),
    /repeated_deal/,
  );
  assert.throws(() => pairedGames([a, { ...b, startBinding: "bb" }]), /seeds/);
  assert.throws(
    () => pairedGames([a, { ...b, decks: { ...a.decks, runner: "three" } }]),
    /decks/,
  );
  assert.throws(() => pairedGames([a, { ...b, version: "two" }]), /version/);
});

test("score funding and central rez shortfalls use their respective claims", () => {
  const setup = {
    credits: 2,
    clicks: 1,
    remainingGeneral: 6,
    centralReserve: 4,
  };
  const base = { credits: 8, setup };
  assert.equal(
    reserveGap({
      ...base,
      result: "campaign_score_reserve",
      score: {
        protectedCredits: 7,
        spend: 2,
        preservesMilestone: false,
        projectId: "score",
      },
    }),
    1,
  );
  assert.equal(
    reserveGap({
      ...base,
      result: "campaign_loses_central_protection",
      shortfall: {
        window: "reachable",
        server: "hq",
        claimCredits: 5,
        gap: 3,
      },
    }),
    3,
  );
  assert.throws(
    () => reserveGap({ ...base, result: "campaign_score_reserve" }),
    /missing_score_reserve/,
  );
});
