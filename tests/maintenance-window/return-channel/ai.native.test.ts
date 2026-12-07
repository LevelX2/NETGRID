import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  amount,
  apply,
  beginTrace,
  fixture,
  runnerBid,
  runnerDeck,
  replay,
  select,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  { copies: 1, postBid: false },
  { copies: 2, postBid: false },
  { copies: 1, postBid: true },
])(
  "natively resolves $copies Return Channel source(s), post-bid=$postBid, through its plan owner",
  ({ copies, postBid }) => {
    const f = fixture(copies, "modern_open", false, postBid);
    let state = beginTrace(f.state);
    if (postBid) {
      state = amount(state, 0);
      state = select(state, "pass");
      state = amount(state, 0);
      state = select(
        state,
        state.pendingChoice!.options.find((o) => o.value === f.link)!.id,
      );
    } else {
      state = runnerBid(state, 2);
    }
    let choices = 0;
    while (
      state.pendingChoice?.source.startsWith("trace_runner_bid_payment:")
    ) {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: runnerDeck.id,
          side: "runner",
          cards: runnerDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const decision = chooseAiAction(input, {
        persistTacticalPlanMemory: false,
      });
      expect(decision.selectionKind).toBe("direct");
      if (decision.selectionKind !== "direct")
        throw Error("Expected native action: " + JSON.stringify(decision));
      const action = getLegalActions(state, "runner").find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.type).toBe("resolve_choice");
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(decision.selectedChoices?.choiceId).toBe(
        state.pendingChoice.choiceId,
      );
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        stateVersion: state.stateVersion,
        leafExecutorInstanceId: "rules.window_resolution",
        selectedStep: { planInstanceId: "rules.window_resolution" },
        engineWindowAction: {
          actionId: action.actionId,
          actionType: "resolve_choice",
        },
      });
      state = apply(state, action, decision.selectedChoices);
      choices++;
    }
    expect(choices).toBe(copies);
    expect(
      f.sources.reduce(
        (n, id) => n + (state.cardInstances[id]!.counters?.bit ?? 0),
        0,
      ),
    ).toBe(copies * 2 - (postBid ? 1 : 2));
    if (postBid) expect(state.trace?.postBidLinkBonus).toBe(1);
    replay(f.initial, state);
  },
);
