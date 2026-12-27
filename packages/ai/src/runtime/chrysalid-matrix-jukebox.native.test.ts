import { expect, it } from "vitest";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  jukeboxFixture,
  jukeboxRunnerDeck,
  nextRunnerTurn,
  offer,
  pile,
} from "../../../../tests/chrysalid-matrix/tenebrum-jukebox/fixture";

const snapshot = {
  deckSnapshotId: jukeboxRunnerDeck.id,
  side: "runner" as const,
  cards: jukeboxRunnerDeck.cards.map(({ id, quantity }) => ({
    cardId: id,
    quantity,
  })),
};

it.each([true, false])(
  "keeps the protection program only when actual visible threats justify payment (damage source = %s)",
  (threat) => {
    const f = jukeboxFixture(true, threat);
    const due = nextRunnerTurn(pile(f.state, f.host, f.filter, f.shield));
    const input = buildAiDecisionInput(due, "runner", {
      ownDeckSnapshot: snapshot,
      difficulty: "hard",
      decisionId: "jukebox-upkeep-native",
    });
    expect(input.playerView.pendingChoice?.options.map((o) => o.id).sort()).toEqual([
      "keep",
      "rotate",
    ]);
    const selected = chooseAiAction(input);
    expect(selected.fallbackUsed).toBe(false);
    const action = offer(
      due,
      "runner",
      (a) => a.actionId === selected.actionId,
    );
    expect(action.type).toBe("resolve_choice");
    const result = apply(due, action, selected.selectedChoices);
    const expectedActive = threat ? f.shield : f.filter;
    expect(result.runner.rig.programs).toEqual([expectedActive]);
    expect(result.runner.credits).toBe(due.runner.credits - (threat ? 1 : 0));
    expect(result.pendingChoice).toBeUndefined();
    assertReplay(f.state, result);
  },
);
