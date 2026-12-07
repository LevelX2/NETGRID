import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedOptionalTrace } from "../../../packages/ai/src/corp/punish/optional-trace";
import { ready, play, corpDeck, assertReplay, choose } from "./fixture";
import { removeEverywhere } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);
it.each(["none", "aborted"] as const)(
  "natively plays the income operation with %s recent runs",
  (outcome) => {
    const initial = ready(outcome).state;
    for (const id of [...initial.corp.hq]) {
      if (initial.cardInstances[id]!.definitionId === 728) continue;
      removeEverywhere(initial, id);
      initial.corp.rd.push(id);
      initial.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const input = buildAiDecisionInput(initial, "corp", {
      difficulty: "hard",
      decisionId: "incident-log-play-" + outcome,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision.fallbackUsed).toBe(false);
    expect(action.type).toBe("play_operation");
    expect(initial.cardInstances[action.source]?.definitionId).toBe(728);
    const result = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: initial.stateVersion,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.corp.credits).toBe(3);
    expect(result.state.pendingChoice?.source).toBe(
      outcome === "none" ? undefined : "card_effect.optional_trace",
    );
    assertReplay(initial, result.state);
  },
);

it.each([0, 20])(
  "natively resolves the optional trace against %i Runner credits through Punish",
  (credits) => {
    const initial = ready().state;
    initial.runner.credits = credits;
    let state = play(initial);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: "incident-log-choice-" + credits,
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const unchanged = structuredClone(input);
    const decision = chooseAiAction(input);
    expect(input).toEqual(unchanged);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [credits === 0 ? "trace" : "decline"],
    });
    const debug = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (p) => p.instanceId === debug.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("corp.punish_campaign");
    expect(portfolio.turnPlanExecutionLease?.currentBinding.actionId).toBe(
      decision.actionId,
    );
    expect(
      selectedOptionalTrace(input, input.legalActions[0]!, portfolio),
    ).toEqual([credits === 0 ? "trace" : "decline"]);
    expect(debug.selectedStep.planInstanceId).toBe(
      debug.leafExecutorInstanceId,
    );
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("resolve_choice");
    expect(() => selectedOptionalTrace(input, action)).toThrow();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    if (credits === 0) {
      const ownDeckSnapshot = input.ownDeckSnapshot;
      if (!ownDeckSnapshot)
        throw Error("Current optional trace fixture has no deck snapshot.");
      const bidInput = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        decisionId: "incident-log-bid",
        ownDeckSnapshot,
      });
      const bid = chooseAiAction(bidInput);
      expect(bid.fallbackUsed).toBe(false);
      const paid = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: bid.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: bid.selectedChoices!,
      });
      if (!paid.ok) throw Error(JSON.stringify(paid.error));
      state = choose(paid.state, "bid_0");
      expect(state.runner.tags).toBe(1);
    } else {
      expect(state.trace).toBeUndefined();
      expect(state.runner.tags).toBe(0);
    }
    expect(state.corp.credits).toBe(3);
    assertReplay(initial, state);
  },
);
