import { expect, it } from "vitest";
import { cardSpec as coverYourTracks } from "../../../packages/cards/src/specs/maintenance-window/mw_r27_cover-your-tracks.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
  CARD_DEFINITIONS_BY_ID,
} from "../../../packages/engine/src/index";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import type { GameState } from "../../../packages/shared/src/index";
import { apply, offer, runnerStart, sibylEncounter } from "./fixture";
import { moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(after));
  expect(after.randomCounter).toBe(before.randomCounter);
}
it.each([
  [642, "Sibyl"],
  [643, "Spurenverwischung"],
] as const)(
  "projects both languages from the active CardSpec for %s",
  (id, title) => {
    const view = getPublicCardView(id)!;
    const { text } = authoredCardSpecByDefinitionId(id)!;
    expect(view.localizations!.de.title).toBe(title);
    expect(view.localizations!.de.rulesText).toBe(
      text.localizations!.de.rulesText,
    );
    expect(view.localizations!.en.rulesText).toBe(text.rulesText);
  },
);
it("loads one genuine pay-two-or-end subroutine, strength3 and rez1", () => {
  const definition = CARD_DEFINITIONS_BY_ID[642]!;
  expect(definition.strength).toBe(3);
  expect(definition.rezCost).toBe(1);
  expect(definition.subtypes).toEqual(["code_gate"]);
  expect(definition.subroutines).toHaveLength(1);
  expect(definition.subroutines![0]).toMatchObject({
    type: "end_the_run_unless_runner_pays",
    amount: 2,
  });
  const state = sibylEncounter();
  const visible = getPlayerView(state, "runner").servers.find(
    (s) => s.id === "rd",
  )!.ice[0]!;
  expect(visible).toMatchObject({
    known: true,
    definitionId: 642,
    strength: 3,
  });
});
it("pays exactly two current normal credits to keep the run alive, without paying the Corp", () => {
  const before = sibylEncounter(2);
  const action = getLegalActions(before, "runner").find(
    (a) =>
      a.type === "continue_run" &&
      a.payload?.payOrEndRunSubroutinePayment === 2,
  )!;
  expect(action.costs).toEqual([{ credits: 2 }]);
  const after = apply(before, action);
  expect(after.run).toBeDefined();
  expect(after.runner.credits).toBe(0);
  expect(after.corp.credits).toBe(before.corp.credits);
  replay(before, after);
});
it.each([0, 1, 2])(
  "can decline payment and end the run at %s credits",
  (credits) => {
    const before = sibylEncounter(credits);
    const action = getLegalActions(before, "runner").find(
      (a) =>
        a.type === "continue_run" && a.payload?.encounterWillEndRun === true,
    )!;
    const after = apply(before, action);
    expect(after.run).toBeUndefined();
    expect(after.runner.credits).toBe(credits);
    replay(before, after);
  },
);
it("does not offer a funded pay branch below two and revalidates the old funded offer", () => {
  const state = sibylEncounter(2);
  const action = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "continue_run" &&
      a.payload?.payOrEndRunSubroutinePayment === 2,
  )!;
  state.runner.credits = 1;
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.actionId === action.actionId,
    ),
  ).toBe(false);
  const before = hashState(state);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(before);
});
it("pays only one normal click for the tag-removal event", () => {
  const before = runnerStart(2, 0);
  const action = offer(before, "runner", "play_event", 643);
  expect(action.costs).toEqual([{ clicks: 1, credits: 0 }]);
  const after = apply(before, action);
  expect(after.runner.credits).toBe(0);
  expect(after.runner.clicks).toBe(before.runner.clicks - 1);
  expect(after.runner.heap).toContain(action.source);
  replay(before, after);
});
it("requires current payment, correct side and current StateVersion for tag removal", () => {
  const state = runnerStart(2, 1);
  const action = offer(state, "runner", "play_event", 643);
  const before = hashState(state);
  for (const [side, version] of [
    ["corp", state.stateVersion],
    ["runner", state.stateVersion - 1],
  ] as const) {
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: action.actionId,
        clientKnownStateVersion: version,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(before);
  }
  state.runner.clicks = 0;
  const noClicks = hashState(state);
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.actionId === action.actionId,
    ),
  ).toBe(false);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(noClicks);
});
it("offers the Runner the actual choice to remove zero, one or two existing tags", () => {
  const before = runnerStart(3, 1);
  const source = offer(before, "runner", "play_event", 643).source;
  const choices = getLegalActions(before, "runner").filter(
    (a) => a.type === "play_event" && a.source === source,
  );
  expect(choices.map((a) => a.payload?.removeTagAmount).sort()).toEqual([
    0, 1, 2,
  ]);
  expect(new Set(choices.map((a) => a.actionId)).size).toBe(3);
  for (const choice of choices) {
    const after = apply(before, choice);
    expect(after.runner.tags).toBe(
      before.runner.tags - Number(choice.payload?.removeTagAmount),
    );
    expect(after.runner.credits).toBe(
      before.runner.credits -
        coverYourTracks.engine.characteristics.playCost.credits,
    );
    replay(before, after);
  }
});

it.each([0, 1])(
  "offers no removal above the %s actually existing tags",
  (tags) => {
    const state = runnerStart(tags, 1);
    const source = offer(state, "runner", "play_event", 643).source;
    const choices = getLegalActions(state, "runner").filter(
      (a) => a.type === "play_event" && a.source === source,
    );
    expect(choices.map((a) => a.payload?.removeTagAmount).sort()).toEqual(
      tags === 0 ? [0] : [0, 1],
    );
    for (const choice of choices) {
      const after = apply(state, choice);
      expect(after.runner.tags).toBe(
        tags - Number(choice.payload?.removeTagAmount),
      );
      replay(state, after);
    }
  },
);

it("revalidates a selected amount if the current tag count changed", () => {
  const state = runnerStart(2, 1);
  const selected = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "play_event" &&
      state.cardInstances[a.source]?.definitionId === 643 &&
      a.payload?.removeTagAmount === 2,
  )!;
  state.runner.tags = 1;
  const before = hashState(state);
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.actionId === selected.actionId,
    ),
  ).toBe(false);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(before);
});

it.each([0, 1, 2])(
  "preserves Classic Meat Upgrade draw and Double cost with chosen removal %s",
  (amount) => {
    const before = runnerStart(3, 2);
    moveRunnerCardToGrip(before, 44);
    const selected = getLegalActions(before, "runner").find(
      (a) =>
        a.type === "play_event" &&
        before.cardInstances[a.source]?.definitionId === 44 &&
        a.payload?.removeTagAmount === amount,
    )!;
    expect(selected.costs).toEqual([{ clicks: 2, credits: 2 }]);
    const after = apply(before, selected);
    expect(after.runner.tags).toBe(before.runner.tags - amount);
    expect(after.runner.credits).toBe(0);
    expect(after.runner.clicks).toBe(before.runner.clicks - 2);
    expect(after.runner.grip.length).toBe(before.runner.grip.length - 1 + 3);
    replay(before, after);
  },
);
