import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  assertReplay,
  choose,
  offer,
  proceed,
  nativeRunnerRedirectSetup,
} from "../../../../tests/chrysalid-matrix/voicemail/fixture";
afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "native Runner compares random alternatives without seeing the draw: %s",
  (stoppingAlternatives) => {
    const f = nativeRunnerRedirectSetup(stoppingAlternatives);
    function runnerNative(state: typeof f.s, decisionId: string) {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        decisionId,
        ownDeckSnapshot: {
          deckSnapshotId: f.runnerDeck.id,
          side: "runner",
          cards: f.runnerDeck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      });
      const ai = chooseAiAction(input);
      expect(ai.fallbackUsed).toBe(false);
      expect(ai.timeoutUsed).toBe(false);
      return {
        ai,
        action: offer(state, "runner", (a) => a.actionId === ai.actionId),
      };
    }
    const start = runnerNative(
      f.s,
      `cm-c024-native-start-${stoppingAlternatives}`,
    );
    expect(
      start.action.type === "start_run" ||
        start.action.payload?.runnerEventRun === true,
    ).toBe(true);
    expect(start.action.payload?.serverId).toBe(f.serverId);
    let s = apply(f.s, start.action, start.ai.selectedChoices);
    s = apply(
      s,
      offer(s, "corp", (a) => a.type === "rez_ice" && a.source === f.ice),
    );
    // Controlled Corp firing, not a claim that the Corp AI would prefer paying
    // with its later free stop still live. The Runner created the original run.
    s = choose(proceed(s), "pay");
    expect(s.pendingChoice?.source).toBe(
      "printed_subroutine.random_fort_or_jack_out",
    );
    const response = runnerNative(
      s,
      `cm-c024-native-response-${stoppingAlternatives}`,
    );
    expect(response.action.type).toBe("resolve_choice");
    expect(response.ai.selectedChoices?.selectedOptionIds).toEqual([
      stoppingAlternatives ? "jack_out" : "redirect",
    ]);
    const after = apply(s, response.action, response.ai.selectedChoices);
    expect(Boolean(after.run)).toBe(!stoppingAlternatives);
    if (!stoppingAlternatives)
      expect(after.run?.attackedServerId).not.toBe(f.serverId);
    assertReplay(f.s, after);
  },
);
