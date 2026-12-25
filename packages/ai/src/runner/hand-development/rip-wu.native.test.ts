import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { wu, wuFixture } from "../../../../../tests/cards/wu/fixture";

function input(state: GameState, side: Side) {
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    decisionId: `${state.matchId}:wu:${state.stateVersion}:${side}`,
    ownDeckSnapshot: {
      deckSnapshotId: `wu-native-${side}`,
      side,
      cards: (side === "runner" ? [wu, 1262, 1265] : [599, 514, 435]).map(
        (cardId) => ({ cardId, quantity: 1 }),
      ),
    },
  });
}
function choose(state: GameState, side: Side) {
  const i = input(state, side);
  const decision = chooseAiAction(i);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action).toBeDefined();
  return { action, choice: decision.selectedChoices };
}
function play(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `wu:${state.stateVersion}:${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function replay(state: GameState, after: GameState) {
  expect(
    replayEvents(state, after.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}
it("natively acknowledges the private view and pays one credit to erase a real two-card R&D prediction, opposed by the actual decline", () => {
  const f = wuFixture({ corpCredits: 3 });
  f.state.corp.clicks = 0;
  const opening = choose(f.state, "corp");
  expect(opening.action.type).toBe("end_turn");
  const view = play(f.state, opening.action, opening.choice);
  const runnerInput = input(view, "runner");
  for (const id of f.rdTop.slice(0, 2))
    expect(JSON.stringify(runnerInput)).not.toContain(id);
  expect(
    runnerInput.playerView.pendingChoice?.options
      .filter((o) => o.selectable === false)
      .map((o) => o.card?.instanceId),
  ).toEqual(["inspection-1", "inspection-2"]);
  expect(input(view, "corp").playerView.pendingChoice).toBeUndefined();
  const ack = choose(view, "runner");
  expect(ack.choice).toMatchObject({ selectedOptionIds: ["done"] });
  const reaction = play(view, ack.action, ack.choice);
  const corpInput = input(reaction, "corp");
  expect(corpInput.playerView.own.runnerRdPreview).toBeUndefined();
  for (const id of f.rdTop) expect(JSON.stringify(corpInput)).not.toContain(id);
  const decision = choose(reaction, "corp");
  expect(decision.choice).toMatchObject({ selectedOptionIds: ["shuffle"] });
  const paid = play(reaction, decision.action, decision.choice);
  const alternative = play(reaction, decision.action, {
    choiceId: reaction.pendingChoice!.choiceId,
    selectedOptionIds: ["decline"],
  });
  expect(paid.corp.credits).toBe(2);
  expect(alternative.corp.credits).toBe(3);
  expect(paid.corp.rd).not.toEqual(alternative.corp.rd);
  expect(input(paid, "runner").playerView.own.runnerRdPreview).toBeUndefined();
  expect(
    input(alternative, "runner").playerView.own.runnerRdPreview?.map(
      (c) => c.instanceId,
    ),
  ).toEqual(["inspection-1", "inspection-2"]);
  expect(
    input(alternative, "corp").playerView.own.runnerRdPreview,
  ).toBeUndefined();
  replay(f.state, paid);
  replay(f.state, alternative);
});

it("natively declines a useless single-card shuffle and the paid alternative cannot change the inspected order", () => {
  const f = wuFixture({ corpCredits: 1, rdLimit: 1 });
  f.state.corp.clicks = 0;
  const opening = choose(f.state, "corp");
  const view = play(f.state, opening.action, opening.choice);
  const look = choose(view, "runner");
  const reaction = play(view, look.action, look.choice);
  const decision = choose(reaction, "corp");
  expect(decision.choice).toMatchObject({ selectedOptionIds: ["decline"] });
  const declined = play(reaction, decision.action, decision.choice);
  expect(declined.corp.credits).toBe(1);
  const paid = play(reaction, decision.action, {
    choiceId: reaction.pendingChoice!.choiceId,
    selectedOptionIds: ["shuffle"],
  });
  expect(paid.corp.credits).toBe(0);
  expect(paid.corp.rd).toEqual(declined.corp.rd);
  expect(paid.randomCounter).toBe(declined.randomCounter);
  expect(
    input(paid, "runner").playerView.own.runnerRdPreview?.[0]?.instanceId,
  ).toBe("inspection-1");
  replay(f.state, declined);
  replay(f.state, paid);
});
