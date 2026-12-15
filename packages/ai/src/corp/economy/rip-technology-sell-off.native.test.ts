import { getLegalActions, replayEvents, hashState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  sellOffDeck,
  sellOffFixture,
} from "../../../../../tests/cards/technology-sell-off/fixture";

it.each([
  [15, 5, 4],
  [5, 2, 3],
] as const)(
  "chooses safe immediate liquidity from %s cards and executes the adjacent alternative",
  (size, best, alternative) => {
    const f = sellOffFixture(size);
    const input = buildAiDecisionInput(f.state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "sell-off-native",
        side: "corp",
        cards: sellOffDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const chosen = getLegalActions(f.state, "corp").find(
      (a) => a.actionId === decision.actionId,
    );
    expect(chosen).toMatchObject({
      source: f.sellOff,
      payload: { operationRdTrashAmount: best },
    });
    for (const n of [best, alternative]) {
      const s = apply(
        f.state,
        "corp",
        (a) =>
          a.source === f.sellOff && a.payload?.operationRdTrashAmount === n,
      );
      expect(s.corp.credits).toBe(2 * n);
      expect(s.corp.rd).toEqual(f.before.slice(n));
      expect(
        replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(s));
    }
  },
);
