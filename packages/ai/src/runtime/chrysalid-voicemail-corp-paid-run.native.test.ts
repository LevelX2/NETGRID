import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  enter,
  offer,
  proceed,
  voicemail,
} from "../../../../tests/chrysalid-matrix/voicemail/fixture";

function decide(
  state: ReturnType<typeof voicemail>["s"],
  deck: ReturnType<typeof voicemail>["corpDeck"],
  label: string,
) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: label,
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const ai = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(ai.timeoutUsed).toBe(false);
  expect(action?.type).toBe("resolve_choice");
  return {
    ai,
    result: apply(
      state,
      offer(state, "corp", (a) => a.actionId === ai.actionId),
      ai.selectedChoices,
    ),
  };
}

it.each([false, true])(
  "native Corp Defense pays only if free stop was broken: %s",
  (breakFreeStop) => {
    const f = voicemail({ withBreaker: breakFreeStop });
    let e = enter(f.s, f.ice);
    if (breakFreeStop) {
      for (let i = 0; i < 5; i++) {
        const breakOffer = (() => {
          try {
            return offer(
              e,
              "runner",
              (a) =>
                a.type === "break_subroutine" &&
                a.payload?.subroutineIndex === 2,
            );
          } catch {
            return undefined;
          }
        })();
        if (breakOffer) {
          e = apply(e, breakOffer);
          break;
        }
        e = apply(
          e,
          offer(e, "runner", (a) => a.type === "pump_breaker"),
        );
      }
      expect(e.run?.brokenSubroutineIndexes).toContain(2);
    }
    const first = decide(
      proceed(e),
      f.corpDeck,
      `cm-c024-redirect-${breakFreeStop}`,
    );
    const second = decide(
      first.result,
      f.corpDeck,
      `cm-c024-stop-${breakFreeStop}`,
    );
    expect(first.ai.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
    expect(second.ai.selectedChoices?.selectedOptionIds).toEqual([
      breakFreeStop ? "pay" : "decline",
    ]);
    expect(second.result.run).toBeUndefined();
    expect(second.result.corp.credits).toBe(breakFreeStop ? 0 : 1);
    assertReplay(f.s, second.result);
  },
);
