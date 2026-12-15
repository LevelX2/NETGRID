import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  debitDeck,
  debitFixture,
} from "../../../../../tests/cards/falsified-debit/fixture";
it("advances the rezzed debit before the last click and compares a real basic-credit alternative", () => {
  const f = debitFixture({
    rezzed: true,
    counters: 1,
    runnerCredits: 2,
    corpCredits: 9,
  });
  for (const server of ["hq", "rd", "archives", "r1"] as const)
    addRezzedCorpIceForTest(
      f.state,
      1140,
      server,
      `debit-protection-${server}`,
    );
  f.state.corp.clicks = 1;
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "debit-native",
      side: "corp",
      cards: debitDeck,
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    getLegalActions(f.state, "corp").find(
      (a) => a.actionId === decision.actionId,
    ),
  ).toMatchObject({ source: f.debit, type: "advance_card" });
  const finish = (s: typeof f.state) =>
    apply(s, "corp", (a) => a.type === "end_turn");
  const advanced = finish(
    apply(f.state, "corp", (a) => a.actionId === decision.actionId),
  );
  const bank = finish(apply(f.state, "corp", (a) => a.type === "gain_credit"));
  expect(advanced.runner.credits).toBe(0);
  expect(bank.runner.credits).toBe(1);
  expect(bank.corp.credits - advanced.corp.credits).toBe(2);
  for (const s of [advanced, bank])
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
});
