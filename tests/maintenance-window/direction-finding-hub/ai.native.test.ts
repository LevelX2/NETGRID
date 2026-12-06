import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  corpDeck,
  runnerDeck,
  main,
  startAgenda,
  replayMatches,
} from "./fixture";
afterEach(() => resetResidentPlanPortfolioMemory());

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "applies native Defense choices and the subsequent paid trace in %s",
  (profile) => {
    const f = main(2, profile);
    f.state.runner.credits = profile === "classic_blind" ? 2 : 3;
    const started = startAgenda(f);
    let state = started.state;
    for (const expected of profile === "classic_blind_corp_ties"
      ? ["pass", "pass"]
      : ["boost", "pass"]) {
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        decisionId: "trace-boost-" + profile + expected,
        ownDeckSnapshot: {
          deckSnapshotId: corpDeck.id,
          side: "corp",
          cards: corpDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      expect(buildAiDecisionInputDto(input).playerView.trace).toEqual(
        input.playerView.trace,
      );
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed).toBe(false);
      expect(decision.timeoutUsed).toBe(false);
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
      expect(plan.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: plan.selectedStep!.planInstanceId,
        stepId: plan.selectedStep!.stepId,
      });
      expect(decision.selectedChoices?.selectedOptionIds).toEqual([expected]);
      if (!decision.actionId) throw Error("missing native trace action");
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error(JSON.stringify(result.error));
      state = result.state;
    }
    expect(state.cardInstances[f.sources[0]!]!.maintenance === true).toBe(
      profile !== "classic_blind_corp_ties",
    );
    expect(state.cardInstances[f.sources[1]!]!.maintenance).not.toBe(true);
    expect(state.trace?.baseStrengthBonus ?? 0).toBe(
      profile === "classic_blind_corp_ties" ? 0 : 3,
    );
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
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
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    if (!decision.actionId) throw Error("missing native bid");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    for (let n = 0; n < 8 && state.trace; n++) {
      const side = state.pendingChoice?.side ?? state.activeSide;
      const deck = side === "runner" ? runnerDeck : corpDeck;
      const nextInput = buildAiDecisionInput(state, side, {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: deck.id,
          side,
          cards: deck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const next = chooseAiAction(nextInput);
      expect(next.fallbackUsed).toBe(false);
      expect(next.timeoutUsed).toBe(false);
      if (!next.actionId) throw Error("missing native trace continuation");
      const applied = applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: next.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: next.selectedChoices!,
      });
      if (!applied.ok) throw Error(JSON.stringify(applied.error));
      state = applied.state;
    }
    expect(state.trace).toBeUndefined();
    expect(state.runner.tags).toBe(1);
    replayMatches(started.initial, state);
  },
);
