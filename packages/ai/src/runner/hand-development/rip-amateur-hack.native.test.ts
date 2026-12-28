import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import { expectControlledRemoteRun } from "./controlled-remote-run.test-support";
import { hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  amateurHackFixture,
  amateurHackRunnerDeck,
} from "../../../../../tests/cards/amateur-hack/fixture";
import { finishSurveillanceRun } from "../../../../../tests/cards/surveillance/fixture";
import {
  apply,
  applyChoice,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

type State = ReturnType<typeof amateurHackFixture>["state"];
function decide(state: State) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "amateur-hack-native",
      side: "runner",
      cards: amateurHackRunnerDeck,
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { input, result };
}
it("boosts the only copy that can open the known winning remote", () => {
  const f = amateurHackFixture({ contest: true });
  const { input, result } = decide(f.state);
  const chosen = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(chosen.type).toBe("play_event");
  expect(chosen.payload).toMatchObject({
    targetCardId: f.first,
    runnerHackStrengthCounterPlacement: 3,
  });
  const alternative = input.legalActions.find(
    (a) => a.source === chosen.source && a.payload?.targetCardId === f.second,
  )!;
  for (const [action, wins] of [
    [chosen, true],
    [alternative, false],
  ] as const) {
    const next = applyNativeAuditAction(f.state, action);
    expect(next.runner.credits).toBe(1);
    expect(cardCounterAmount(next, wins ? f.first : f.second, "hack")).toBe(3);
    expect(cardCounterAmount(next, wins ? f.second : f.first, "hack")).toBe(0);
    expectControlledRemoteRun(next, f.agenda!, wins);
  }
});

it("selects which bound copy loses one counter at run end", () => {
  const f = amateurHackFixture({ credits: 8 });
  setCardCounterForTest(f.state, f.first, "breaker_strength_bonus", 1);
  let next = apply(
    f.state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.sourceIds[0] &&
      a.payload?.targetCardId === f.first,
  );
  next = apply(
    next,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === f.sourceIds[1] &&
      a.payload?.targetCardId === f.second,
  );
  next = finishSurveillanceRun(next, true);
  const { input, result } = decide(next);
  const resolution = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(resolution.type).toBe("resolve_choice");
  expect(result.selectedChoices?.selectedOptionIds).toEqual([
    `card_${f.second}`,
  ]);
  const chosen = applyNativeAuditAction(
    next,
    resolution,
    result.selectedChoices,
  );
  const other = applyChoice(next, "runner", `card_${f.first}`);
  expect(
    [f.first, f.second].map((id) => cardCounterAmount(chosen, id, "hack")),
  ).toEqual([3, 2]);
  expect(
    [f.first, f.second].map((id) => cardCounterAmount(other, id, "hack")),
  ).toEqual([2, 3]);
  expect(
    replayEvents(f.state, chosen.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(chosen));
});
