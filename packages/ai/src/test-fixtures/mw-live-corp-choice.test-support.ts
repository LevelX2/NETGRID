import { expect } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { GameState } from "@netgrid/shared";

export function selectedByLiveCorp(state: GameState) {
  const count = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "corp" && card.instanceId !== state.corp.identity)
      count.set(card.definitionId, (count.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: "maintenance-window-live-native",
      cards: [...count].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  try {
    const ai = chooseAiAction(input);
    expect(ai).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(ai.actionId).toBe(
      input.legalActions.find((a) => a.type === "resolve_choice")!.actionId,
    );
    return ai.selectedChoices?.selectedOptionIds;
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
}
