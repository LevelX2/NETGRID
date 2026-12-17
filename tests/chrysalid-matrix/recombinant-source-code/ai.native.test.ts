import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import type { GameState } from "../../../packages/shared/src/index";
import { apply, assertReplay, play, ready, runnerDeck } from "./fixture";

function decision(s: GameState, name: string) {
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: name,
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(input);
  expect(ai.fallbackUsed).toBe(false);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId)!;
  expect(action.type).toBe("resolve_choice");
  return { action, ai };
}

it("resolves both exact installed IDs and a real affordable private Stack option without fallback", () => {
  const f = ready({ credits: 0 });
  const played = play(f.s, f.source);
  const first = decision(played, "uninstall");
  expect(first.ai.selectedChoices?.selectedOptionIds.slice().sort()).toEqual(
    f.programs.map((id) => `card_${id}`).sort(),
  );
  const searched = apply(played, first.action, first.ai.selectedChoices);
  const next = decision(searched, "install");
  const selected = next.ai.selectedChoices!.selectedOptionIds[0]!;
  expect(
    searched.pendingChoice?.options.find((o) => o.id === selected)?.metadata
      ?.optionKind,
  ).toBe("installable_with_reserve");
  const after = apply(searched, next.action, next.ai.selectedChoices);
  expect(after.runner.rig.programs).toHaveLength(1);
  expect(after.runner.credits).toBe(0);
  assertReplay(f.s, after);
});
