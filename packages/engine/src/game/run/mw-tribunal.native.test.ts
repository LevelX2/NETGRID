import { expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState } from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
  breakCurrentSubroutine,
  encounterIce,
} from "../../test-fixtures/mechanic-smoke-fixtures";

import {
  TRIBUNAL,
  tribunalFixture as fixture,
} from "../../test-fixtures/mw-tribunal-fixture";

it("lets only the Runner select its own program and hardware, then resolves actual damage and end-the-run", () => {
  const f = fixture([240, 266, 357, 351]);
  let state = encounterIce(f.state, "rd", TRIBUNAL);
  const cont = () => apply(state, "runner", (a) => a.type === "continue_run");
  const grip = state.runner.grip.length;
  state = cont();
  expect(state.pendingChoice?.source).toMatch(/:0:program$/);
  expect(state.run?.encounteredIceId).toBe(f.iceId);
  expect(state.run?.attackedServerId).toBe("rd");
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.iceId);
  expect(state.pendingChoice!.options.map(({ value }) => String(value)).sort()).toEqual(
    [f.ids.get(240)!, f.ids.get(266)!].sort(),
  );
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  const choice = getLegalActions(state, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const beforeWrongSelection = hashState(state);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: choice.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [`card_${f.ids.get(351)}`],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(beforeWrongSelection);
  state = applyChoice(state, "runner", `card_${f.ids.get(266)}`);
  expect(state.runner.heap).toContain(f.ids.get(266));
  expect(state.runner.rig.programs).toContain(f.ids.get(240));
  state = cont();
  expect(state.pendingChoice?.source).toMatch(/:1:hardware$/);
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.iceId);
  expect(state.pendingChoice!.options.map(({ value }) => String(value)).sort()).toEqual(
    [f.ids.get(351)!, f.ids.get(357)!].sort(),
  );
  state = applyChoice(state, "runner", `card_${f.ids.get(357)}`);
  expect(state.runner.heap).toContain(f.ids.get(357));
  expect(state.runner.rig.hardware).toContain(f.ids.get(351));
  state = cont();
  expect(state.pendingChoice?.presentationKey).toBe("damage_prevention");
  state = applyChoice(state, "runner", "pass");
  if (state.run?.phase === "encounter_ice") state = cont();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.run).toBeUndefined();
  expect(state.runner.grip).toHaveLength(grip - 2);
  expect(state.cardInstances[f.iceId]?.counters?.strain ?? 0).toBe(0);
  assertCorpDiscardReplay(f.state, state);
});

it.each([false, true])(
  "adds exactly two Tribunal wear on full break, mixed breaker=%s",
  (mixed) => {
    const f = fixture(mixed ? [1322, 218] : [1322]);
    let state = encounterIce(f.state, "rd", TRIBUNAL);
    for (let index = 0; index < 4; ++index)
      state = breakCurrentSubroutine(
        state,
        mixed && index === 0 ? 218 : 1322,
        index,
      );
    expect(state.cardInstances[f.iceId]?.counters?.strain ?? 0).toBe(0);
    state = apply(state, "runner", (a) => a.type === "continue_run");
    // Prometheus adds one independent counter only if it broke every routine itself.
    expect(state.cardInstances[f.iceId]?.counters?.strain).toBe(mixed ? 2 : 3);
    expect(state.cardInstances[f.ids.get(1322)!]?.counters?.strain ?? 0).toBe(
      mixed ? 0 : 1,
    );
    assertCorpDiscardReplay(f.state, state);
  },
);
