import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  maliciousAccess,
  runnerDeck,
} from "../../../../../tests/cards/malicious-ai/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("lets the native Runner select the offered full prevention price instead of flatlining", () => {
  const f = maliciousAccess({ credits: 4, defense: "paid", emptyGrip: true });
  const decide = (state: GameState) => {
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "runner",
        deckSnapshotId: "malicious-ai-runner",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    return { input, action, decision };
  };
  const play = (
    state: GameState,
    a: ReturnType<typeof decide>,
    optionId?: string,
  ) => {
    const choice = state.pendingChoice;
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: a.action.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: `${a.action.actionId}-${optionId ?? "selected"}`,
      ...(optionId && choice
        ? {
            selectedChoices: {
              choiceId: choice.choiceId,
              selectedOptionIds: [optionId],
            },
          }
        : a.decision.selectedChoices
          ? { selectedChoices: a.decision.selectedChoices }
          : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    expect(
      replayEvents(state, r.state.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(r.state));
    return r.state;
  };
  const opening = decide(f.before);
  expect(opening.action.type).toBe("access_card");
  const access = play(f.before, opening);
  const prevention = decide(access);
  const selected = prevention.decision.selectedChoices?.selectedOptionIds;
  if (
    !Array.isArray(selected) ||
    selected.length !== 1 ||
    typeof selected[0] !== "string"
  )
    throw Error("missing the single native damage prevention option");
  const chosen = selected[0];
  expect(
    prevention.input.playerView.pendingChoice?.options.find(
      (o) => o.id === chosen,
    )?.metadata,
  ).toMatchObject({ creditCost: 4, damagePreventionSurcharge: 3, amount: 1 });
  const safe = play(access, prevention);
  const pass = play(access, prevention, "pass");
  expect(safe.runner.credits).toBe(0);
  expect(safe.runner.coreDamage).toBe(0);
  expect(pass.winner).toBe("corp");
  expect(pass.gameEndReason).toBe("flatline");
  expect(pass.runner.credits).toBe(4);
  const final = play(safe, decide(safe));
  expect(final.runner.scoreArea).toContain(f.id);
  expect(final.run).toBeUndefined();
});
