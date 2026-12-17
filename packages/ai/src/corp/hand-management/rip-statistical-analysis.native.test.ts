import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  statisticalCorpDeck,
  statisticalFixture,
} from "../../../../../tests/cards/statistical-analysis/fixture";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
it("orders two private nonagendas, comparing the strongest reversed result through the real next draw", () => {
  const f = statisticalFixture();
  const s = apply(
    f.state,
    "corp",
    (a) => a.source === f.analysis && a.type === "play_operation",
  );
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "statistical-native",
      side: "corp",
      cards: statisticalCorpDeck,
    },
  });
  const ai = chooseAiAction(input);
  expect(ai).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const ids = ai.selectedChoices?.selectedOptionIds;
  if (
    !Array.isArray(ids) ||
    ids.length !== 2 ||
    !ids.every((id): id is string => typeof id === "string")
  )
    throw Error("missing ordered choice");
  const targets = ids.map(
    (id) => s.pendingChoice!.options.find((o) => o.id === id)!.value,
  );
  expect(targets).not.toContain(f.agenda);
  function play(
    state: typeof s,
    actionId: string,
    selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
  ) {
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: `statistical-native-${state.stateVersion}`,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    return r.state;
  }
  for (const [choice, expected] of [
    [ids, targets],
    [ids.slice().reverse(), targets.slice().reverse()],
  ] as const) {
    const prepared = play(s, ai.actionId!, {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: choice,
    });
    expect(prepared.corp.rd.slice(0, 2)).toEqual(expected);
    const draw = getLegalActions(prepared, "corp").find(
      (a) => a.type === "draw_card",
    )!;
    const drawn = play(prepared, draw.actionId);
    expect(drawn.corp.hq.at(-1)).toBe(expected[0]);
    expect(drawn.corp.rd[0]).toBe(expected[1]);
    expect(
      replayEvents(f.state, drawn.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(drawn));
  }
});
