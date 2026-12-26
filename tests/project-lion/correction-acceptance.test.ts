import { expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../packages/engine/src/index";
import {
  apply,
  applyChoices,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { detectiveBatch } from "./batch-fixture";
import { departure } from "./departure-fixture";
import { compareMove } from "./players";
import { scriptedPlayer } from "./scripted-player";
import { paidReturnFixture } from "./paid-return-fixture";

it.each(["corp", "runner"] as const)(
  "LION-28 binds both target orders for the %s across all players",
  (side) => {
    const { selection, ids } = (() => {
      if (side === "corp") return detectiveBatch();
      const { s, event, ids } = departure(2, 3);
      return {
        selection: apply(
          s,
          "runner",
          (a) => a.type === "play_event" && a.source === event,
        ),
        ids,
      };
    })();
    const other = side === "corp" ? "runner" : "corp";
    const view = getPlayerView(selection, side);
    expect(view.pendingChoice?.selectionOrdering).toBe("ordered");
    expect(getPlayerView(selection, other).pendingChoice).toBeUndefined();
    for (const pair of [ids, ids.slice().reverse()]) {
      const indices = pair.map((id) =>
        selection.pendingChoice!.options.findIndex((o) => o.value === id),
      );
      const move = { type: "resolve_choice", optionIndices: indices } as const;
      const before = structuredClone(selection);
      const command = scriptedPlayer(selection.matchId, view, move);
      const choices = command.selectedChoices!;
      const first = view.pendingChoice!.options[indices[0]!]!.id;
      const bad = [
        { ...command, side: other } as typeof command,
        { ...command, clientKnownStateVersion: selection.stateVersion - 1 },
        {
          ...command,
          selectedChoices: { ...choices, selectedOptionIds: ["unknown"] },
        },
        {
          ...command,
          selectedChoices: {
            ...choices,
            selectedOptionIds: [first, first],
          },
        },
      ];
      for (const action of bad)
        expect(applyAction(selection, action).ok).toBe(false);
      expect(selection).toEqual(before);
      const pause = compareMove(selection, side, move);
      const raw = applyChoices(
        selection,
        side,
        indices.map((i) => selection.pendingChoice!.options[i]!.id),
      );
      expect(hashState(pause)).toBe(hashState(raw));
      expect(pause.runner.heap.filter((id) => ids.includes(id))).toEqual(pair);
      expect(applyAction(pause, command).ok).toBe(false);
      for (const seat of ["corp", "runner"] as const)
        expect(JSON.stringify(getPlayerView(pause, seat))).not.toMatch(
          /departureProgress|pendingRunnerSale|pendingRunnerOwnDepartureDamage/,
        );
      const end = compareMove(pause, "runner", {
        type: "resolve_choice",
        optionIndex: pause.pendingChoice!.options.findIndex(
          (o) => o.id === "draw",
        ),
      });
      expect(end.winner).toBeNull();
      expect(end.runner.grip).toHaveLength(0);
    }
  },
);

it("LION-28 keeps both distributions and the resumed draw equal for all players", () => {
  let { state } = paidReturnFixture();
  for (const id of ["redirect_1", "redirect_0", "draw"]) {
    const choice = state.pendingChoice!;
    const index = choice.options.findIndex((o) => o.id === id);
    expect(index).toBeGreaterThanOrEqual(0);
    state = compareMove(state, choice.side, {
      type: "resolve_choice",
      optionIndex: index,
    });
  }
  expect(state.pendingChoice).toBeUndefined();
});
