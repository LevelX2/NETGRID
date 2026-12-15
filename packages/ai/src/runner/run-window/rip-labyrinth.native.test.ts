import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  labyrinthDeck,
  labyrinthEncounter,
} from "../../../../../tests/cards/labyrinth/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each(
  [false, true].flatMap((temporary) =>
    [
      { amount: 0, credits: 12 },
      { amount: 3, credits: 12 },
      { amount: 3, credits: 11 },
    ].map((scenario) => ({ ...scenario, temporary })),
  ),
)(
  "chooses against both charged clauses ($amount markers, $credits credits, Dreff $temporary)",
  ({ amount, credits, temporary }) => {
    const { before, encounter, breaker, secondCopy, agenda } =
      labyrinthEncounter({ contest: true, amount, credits, temporary });
    let state = encounter;
    for (let i = 0; i < (amount === 0 ? 0 : 4); i++)
      state = apply(
        state,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === breaker,
      );
    const inputFor = (s: typeof state) =>
      buildAiDecisionInput(s, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: "labyrinth-terminal-access",
          side: "runner",
          cards: labyrinthDeck,
        },
      });
    const input = inputFor(state);
    expect(JSON.stringify(input)).not.toContain(secondCopy);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const pass = input.legalActions.find((a) => a.type === "continue_run")!;
    const cuts = input.legalActions.filter(
      (a) => a.type === "break_subroutine",
    );
    const play = (from: typeof state, id: string) => {
      const result = applyAction(from, {
        matchId: from.matchId,
        side: "runner",
        actionId: id,
        clientKnownStateVersion: from.stateVersion,
        idempotencyKey: "labyrinth-native-" + id,
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    let chosen: typeof state, other: typeof state;
    if (amount > 0 && credits === 12) {
      expect(cuts.some((a) => a.actionId === decision.actionId)).toBe(true);
      const once = play(state, decision.actionId!);
      expect(once.runner.credits).toBe(4);
      const next = chooseAiAction(inputFor(once));
      expect(next).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      expect(
        getLegalActions(once, "runner").find(
          (a) => a.actionId === next.actionId,
        )?.type,
      ).toBe("break_subroutine");
      const twice = play(once, next.actionId!);
      expect(twice.runner.credits).toBe(0);
      chosen = apply(twice, "runner", (a) => a.type === "continue_run");
      expect(cardCounterAmount(chosen, breaker, "rip")).toBe(3);
      other = play(state, pass.actionId);
      expect(other.run).toBeUndefined();
      expect(other.winner).toBeNull();
    } else {
      expect(decision.actionId).toBe(pass.actionId);
      chosen = play(state, pass.actionId);
      expect(chosen.runner.credits).toBe(amount === 0 ? credits : credits - 4);
      const alternative =
        amount === 0
          ? getLegalActions(state, "runner").find(
              (a) => a.type === "pump_breaker" && a.source === breaker,
            )
          : cuts[0];
      if (!alternative) throw Error("missing alternative");
      const once = play(state, alternative.actionId);
      other = apply(once, "runner", (a) => a.type === "continue_run");
      expect(other.runner.credits).toBe(
        amount === 0 ? credits - 1 : credits - 5 - amount,
      );
      expect(Boolean(other.run)).toBe(amount === 0);
      if (amount > 0)
        expect(
          getLegalActions(once, "runner").some(
            (a) => a.type === "break_subroutine",
          ),
        ).toBe(false);
      if (amount === 0) {
        expect(cardCounterAmount(chosen, breaker, "rip")).toBe(0);
        expect(cardCounterAmount(other, breaker, "rip")).toBe(1);
      }
    }
    for (let i = 0; i < 10 && !chosen.winner && chosen.run; i++) {
      const legal = getLegalActions(chosen, "runner");
      const offer = [
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ]
        .map((type) => legal.find((a) => a.type === type))
        .find((a) => a !== undefined);
      if (!offer) throw Error("missing access continuation");
      chosen = play(chosen, offer.actionId);
    }
    const wins = amount === 0 || credits === 12;
    expect(chosen.winner).toBe(wins ? "runner" : null);
    expect(chosen.runner.scoreArea.includes(agenda!)).toBe(wins);
    for (const result of [chosen, other]) {
      const replay = replayEvents(
        before,
        result.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result));
    }
  },
);
