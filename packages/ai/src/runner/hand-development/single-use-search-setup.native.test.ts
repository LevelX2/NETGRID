import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  applyAction,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
afterEach(resetResidentPlanPortfolioMemory);
it.each([1, 4])(
  "does not spend a setup click on an unbound consumable program tutor at %i credits",
  (credits) => {
    const runnerDeck = {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 661, quantity: 1 }],
    };
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: `unbound-program-tutor:${credits}`,
        runnerDeck,
        corpDeck: ONR_V1_1_2K_CORP_DECK,
      }),
    );
    const source = moveRunnerCardCopyToGrip(state, 661);
    state.runner.credits = credits;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "unbound-program-tutor",
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const install = input.legalActions.find(
      (a) => a.source === source && a.type === "install_card",
    )!;
    expect(install).toBeDefined();
    const evaluation = evaluateRunnerHandDevelopment({ input }).find(
      (e) => e.cardInstanceId === source,
    )!;
    expect(evaluation.currentNeed).toBe("none");
    expect(evaluation.fundingNeed).toBeUndefined();
    expect(
      evaluation.persistentInstallEvaluation?.finalInstallFit,
    ).toBeLessThan(0);
    const d = chooseAiAction(input);
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    expect(d.actionId).not.toBe(install.actionId);
    expect(
      d.decisionDebug!.planFirstDecision!.turnPlanning!.heads.some(
        (h) => h.actionId === install.actionId,
      ),
    ).toBe(false);
    const r = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: d.actionId!,
      clientKnownStateVersion: state.stateVersion,
      ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
    });
    expect(r.ok).toBe(true);
    if (!r.ok) throw Error(r.error.message);
    expect(r.state.runner.grip).toContain(source);
    const replay = replayEvents(
      state,
      r.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(r.state));
  },
);
