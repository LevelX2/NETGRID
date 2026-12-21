import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  brazenAccess,
  runnerDeck,
} from "../../../../../tests/cards/brazen-ai/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const play = (state: GameState, action: LegalAction) => {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: action.actionId,
  });
  if (!r.ok) throw Error(r.error.message);
  expect(
    replayEvents(state, r.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(r.state));
  return r.state;
};

it.each([false, true])(
  "native Access owner resolves from the first offer, with an unaffordable steal tax=%s",
  (tax) => {
    const start = brazenAccess({
      tax,
      runnerCredits: tax ? 4 : 0,
      matchPoint: true,
    });
    const decide = (state: GameState) => {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          side: "runner",
          deckSnapshotId: "brazen-ai-runner",
          cards: runnerDeck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      });
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const selected = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
        actionId: selected.actionId,
        stateVersion: state.stateVersion,
      });
      return { selected, offers: input.legalActions };
    };
    const first = decide(start.beforeAccess);
    expect(first.selected.type).toBe("access_card");
    const revealed = play(start.beforeAccess, first.selected);
    const { selected, offers } = decide(revealed);
    if (tax) {
      expect(offers.some((a) => a.type === "steal_agenda")).toBe(false);
      expect(selected.type).toBe("decline_trash");
      let remains = play(revealed, selected);
      expect(remains.runner.credits).toBe(9);
      // After the agenda disposition, independently finish the same breach
      // via the native owner, including the remaining upgrade access.
      for (let i = 0; remains.run && i < 5; i++)
        remains = play(remains, decide(remains).selected);
      expect(remains.run).toBeUndefined();
      expect(remains.runner.scoreArea).not.toContain(start.id);
      return;
    }
    expect(selected.type).toBe("steal_agenda");
    const steal = play(revealed, selected);
    expect(steal.winner).toBe("runner");
    expect(steal.runner.credits).toBe(0);
    const other = offers.find((a) => a.type === "decline_trash")!;
    expect(other.payload?.accessAgendaDeclineGainCredits).toBe(5);
    const decline = play(revealed, other);
    expect(decline.winner).toBeNull();
    expect(decline.run).toBeUndefined();
    expect(decline.runner.credits).toBe(5);
    expect(decline.runner.scoreArea).not.toContain(start.id);
  },
);
