import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  corpDeck,
  mediaWipeFixture,
  offer,
} from "../../../../tests/chrysalid-matrix/selective-virus-removal/fixture";

function decide(
  state: ReturnType<typeof mediaWipeFixture>["state"],
  label: string,
) {
  const input = buildAiDecisionInput(state, "corp", {
    decisionId: `${state.matchId}:${label}`,
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp",
      deckSnapshotId: corpDeck.id,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(input);
  expect(ai.fallbackUsed).toBe(false);
  const a = offer(state, "corp", (a) => a.actionId === ai.actionId);
  return { a, ai, next: apply(state, a, ai.selectedChoices) };
}
it("pays the six-credit start premium only to avoid decking, then actually removes the correct viruses", () => {
  const endangered = mediaWipeFixture({ credits: 6, drawPile: 2 });
  const first = decide(endangered.state, "optional-before-draw");
  expect(first.a.payload?.selectiveVirusRemovalMode).toBe("turn_start");
  const picked = decide(first.next, "remove");
  expect(picked.next.purgeableRunnerVirusCounters?.corp).toEqual({
    thought: 1,
  });
  const drawn = decide(picked.next, "mandatory-after-removal");
  expect(drawn.a.type).toBe("mandatory_draw");
  expect(drawn.next.winner).toBeFalsy();
  expect(drawn.next.corp.rd).toHaveLength(1);
  assertReplay(endangered.state, drawn.next);
  const safe = mediaWipeFixture({ credits: 6, drawPile: 5 });
  const ignored = decide(safe.state, "safe-draw");
  expect(ignored.a.type).toBe("mandatory_draw");
  expect(ignored.next.corp.credits).toBe(6);
  expect(ignored.next.corp.hq).toContain(safe.source);
});
