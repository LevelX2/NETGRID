import { expect, it } from "vitest";
import { hashState, replayEvents } from "@netgrid/engine";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  activate,
  apply,
  fixture,
  localIce,
  nativeInput,
} from "../../../../../tests/chrysalid-matrix/berlin-city-grid/fixture";

it("resolves prepaid advancement without inheriting the ordinary agenda's funding milestone", () => {
  const { state, source, target } = fixture();
  const sacrifice = localIce(state, true);
  localIce(state);
  state.corp.credits = 6;
  const choiceState = activate(state, source, sacrifice);
  expect(choiceState.pendingChoice?.sourceCardDefinitionId).toBe(1018);
  const input = nativeInput(choiceState, "corp");
  expect(input.legalActions.map((action) => action.type)).toEqual([
    "resolve_choice",
  ]);

  try {
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (candidate) => candidate.actionId === decision.actionId,
    )!;
    const after = apply(choiceState, action, decision.selectedChoices);
    expect(after.cardInstances[target]!.advancementCounters).toBe(1);
    expect(after.corp.credits).toBe(choiceState.corp.credits);

    const events = after.eventLog.slice(choiceState.eventLog.length);
    const replay = replayEvents(choiceState, events);
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});
