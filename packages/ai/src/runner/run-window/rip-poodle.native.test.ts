import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { cardCounterAmount } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  poodleEncounter,
  poodleRunnerDeck,
} from "../../../../../tests/cards/poodle/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([false, true])(
  "declines the pointless paid break without Stealth or inner ICE (Dreff %s)",
  (temporary) => {
    const { before, encounter, breaker } = poodleEncounter({
      temporary,
      credits: 3,
      stealth: [0, 0, 0],
    });
    const ai = buildAiDecisionInput(encounter, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "poodle-last-ice",
        side: "runner",
        cards: poodleRunnerDeck,
      },
    });
    const decision = chooseAiAction(ai);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const pass = ai.legalActions.find((a) => a.type === "continue_run")!;
    const breakLoss = ai.legalActions.find(
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
    )!;
    expect(pass).toBeDefined();
    expect(breakLoss).toBeDefined();
    expect(decision.actionId).toBe(pass.actionId);
    const execute = (state: typeof encounter, id: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: id,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "poodle-native-" + id,
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    const actual = execute(encounter, pass.actionId);
    const broken = execute(encounter, breakLoss.actionId);
    const alternatePass = buildAiDecisionInput(broken, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "poodle-last-ice",
        side: "runner",
        cards: poodleRunnerDeck,
      },
    }).legalActions.find((a) => a.type === "continue_run")!;
    const alternative = execute(broken, alternatePass.actionId);
    expect(actual.runner.credits).toBe(3);
    expect(alternative.runner.credits).toBe(1);
    expect(cardCounterAmount(actual, breaker, "rip")).toBe(0);
    expect(cardCounterAmount(alternative, breaker, "rip")).toBe(1);
    for (const result of [actual, alternative])
      expect(
        replayEvents(before, result.eventLog.slice(before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(result));
  },
);
