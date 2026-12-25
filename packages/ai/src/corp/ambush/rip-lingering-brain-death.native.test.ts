import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  lingeringAccess,
  brainDeathRunnerDeck,
  brainDeathCorpDeck,
} from "../../../../../tests/cards/lingering-brain-death/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([
  {
    hand: 1,
    shield: false,
    choice: "pay_2",
    alternative: "pay_1",
    cost: 8,
    winner: "corp",
  },
  {
    hand: 3,
    shield: false,
    choice: "decline",
    alternative: "pay_3",
    cost: 0,
    winner: null,
  },
  {
    hand: 0,
    shield: true,
    choice: "pay_3",
    alternative: "pay_2",
    cost: 12,
    winner: "corp",
  },
] as const)(
  "chooses $choice at 12 credits and runs $alternative from the same offer",
  ({ hand, shield, choice, alternative, cost, winner }) => {
    const f = lingeringAccess({ credits: 12, hand, shield, zone: "installed" });
    const decide = (s: GameState, side: Side, branch: string) => {
      const deck = side === "corp" ? brainDeathCorpDeck : brainDeathRunnerDeck;
      const input = buildAiDecisionInput(s, side, {
        difficulty: "hard",
        profileId: `linger-${hand}-${side}-${branch}`,
        ownDeckSnapshot: {
          deckSnapshotId: `linger-${side}`,
          side,
          cards: deck.cards.map(({ id, quantity }) => ({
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
      if (!decision.actionId) throw Error("no native access package action");
      return { ...decision, actionId: decision.actionId };
    };
    const perform = (
      s: GameState,
      side: Side,
      actionId: string,
      selectedChoices?: ReturnType<typeof decide>["selectedChoices"],
    ) => {
      const r = applyAction(s, {
        matchId: s.matchId,
        side,
        actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: `linger:${s.stateVersion}:${actionId}`,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    };
    const first = decide(f.access, "corp", "selected");
    expect(first.selectedChoices).toMatchObject({
      choiceId: f.access.pendingChoice!.choiceId,
      selectedOptionIds: [choice],
    });
    const explored = (option: string, selectedChoices = {
      choiceId: f.access.pendingChoice!.choiceId,
      selectedOptionIds: [option],
    } as ReturnType<typeof decide>["selectedChoices"]) => {
      let s = perform(f.access, "corp", first.actionId, selectedChoices);
      for (let i = 0; i < 12 && s.run && !s.winner; i++) {
        const next = decide(s, s.activeSide, option);
        s = perform(s, s.activeSide, next.actionId, next.selectedChoices);
      }
      expect(Boolean(s.winner) || !s.run).toBe(true);
      expect(
        replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(s));
      return s;
    };
    const used = explored(choice, first.selectedChoices!);
    const comparison = explored(alternative);
    expect(used.winner).toBe(winner);
    expect(used.corp.credits).toBe(12 - cost);
    expect(comparison.winner).toBeNull();
    if (choice === "pay_2") {
      const expensiveLethal = explored("pay_3");
      expect(expensiveLethal.winner).toBe("corp");
      expect(expensiveLethal.corp.credits).toBe(0);
      expect(used.corp.credits).toBe(4);
    }
  },
);
