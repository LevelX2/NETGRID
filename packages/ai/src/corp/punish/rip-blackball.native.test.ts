import { getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  blackballCorpDeck,
  blackballFixture,
} from "../../../../../tests/cards/blackball/fixture";

it("pays to turn off the visible three-credit income and compares banking a credit instead", () => {
  const f = blackballFixture({ credits: 12, roots: 3 });
  f.state.corp.clicks = 1;
  for (const server of ["hq", "rd", "archives"] as const)
    addRezzedCorpIceForTest(
      f.state,
      1140,
      server,
      `blackball-protection-${server}`,
    );
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "blackball-native",
      side: "corp",
      cards: blackballCorpDeck,
    },
  });
  const choice = chooseAiAction(input);
  expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    getLegalActions(f.state, "corp").find(
      (a) => a.actionId === choice.actionId,
    ),
  ).toMatchObject({
    source: f.blackballId,
    payload: { abilityKind: "corp_return_installed_runner_resource" },
  });
  const finish = (s: typeof f.state) =>
    apply(s, "corp", (a) => a.type === "end_turn");
  const bounced = finish(
    apply(f.state, "corp", (a) => a.actionId === choice.actionId),
  );
  const banked = finish(
    apply(f.state, "corp", (a) => a.type === "gain_credit"),
  );
  expect(bounced.runner.grip).toContain(f.blackballId);
  expect(bounced.runner.credits).toBe(2);
  expect(banked.runner.credits).toBe(5);
  for (const s of [bounced, banked])
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
});
