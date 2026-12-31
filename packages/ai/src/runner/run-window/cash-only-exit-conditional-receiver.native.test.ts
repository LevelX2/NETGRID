import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  playerRuleQueries,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { completeEncounterBreakerPayment } from "./run-window-encounter-payment";
import { currentRunRemainingIce } from "../../runtime/current-encounter";

afterEach(resetResidentPlanPortfolioMemory);

// Synthetic fixture, with native installations, encounter and projected receipts.
function fixture(reusable: boolean) {
  const runnerIds = [358, 1220, 713, ...(reusable ? [1322] : [])];
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards,
      ...runnerIds.map((id) => ({ id, quantity: 1 })),
    ],
  };
  let state = createGameAfterSetup({
    seed: `synthetic-cash-only-conditional-receiver-${reusable}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 691, quantity: 1 },
        { id: 704, quantity: 1 },
      ],
    },
    runnerDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const inner = putCorpIceOnServer(state, "hq", 691);
  const outer = putCorpIceOnServer(state, "hq", 704);
  for (const id of [inner, outer]) {
    state.cardInstances[id]!.rezzed = true;
    state.cardInstances[id]!.faceup = true;
  }
  state.cardInstances[inner]!.counters = { strain: 1 };
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 60;
  const sources = new Map<number, string>();
  for (const def of runnerIds) {
    const id = moveRunnerCardToGrip(state, def);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    sources.set(def, id);
  }
  state = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(state));
  if (reusable)
    state.cardInstances[sources.get(1322)!]!.counters = { strain: 5 };
  state.runner.credits = 25;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  for (let i = 0; i < 6 && state.run?.encounteredIceId !== outer; i++) {
    state = apply(state, state.activeSide, (a) => a.type === "continue_run");
  }
  expect(state.run?.encounteredIceId).toBe(outer);
  expect(validateGameState(state).ok).toBe(true);
  return { state, sources, runnerDeck };
}

it.each([true, false])(
  "prices the remaining encounter after a conditional receiver is consumed (%s)",
  (reusable) => {
    const f = fixture(reusable);
    const input = buildAiDecisionInput(f.state, "runner", {
      difficulty: "normal",
      ownDeckSnapshot: {
        deckSnapshotId: "cash-only-conditional-receiver",
        side: "runner",
        cards: f.runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const finite = input.legalActions.find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === f.sources.get(1220) &&
        a.payload?.subroutineIndex === 1,
    )!;
    const before = currentRunRemainingIce(input)[0]!;
    expect(
      before.effectiveRunQuote?.conditionalIcebreakerStrength?.contributions,
    ).toContainEqual({
      sourceCardInstanceId: f.sources.get(713),
      targetCardInstanceId: f.sources.get(1220),
      amount: 2,
    });
    expect(finite).toBeDefined();
    const payment = completeEncounterBreakerPayment(input, finite)!;
    expect(payment.immediateConsumedSourceIds).toContain(f.sources.get(1220));
    const continuation = payment.continuationInput!;
    expect(continuation).toBeDefined();
    const after = currentRunRemainingIce(continuation)[0]!;
    expect(
      after.effectiveRunQuote?.conditionalIcebreakerStrength?.contributions,
    ).not.toContainEqual(
      expect.objectContaining({ targetCardInstanceId: f.sources.get(1220) }),
    );
    expect(
      payment.rig.some((card) => card.instanceId === f.sources.get(1220)),
    ).toBe(false);
    const hash = hashState(f.state);
    const decision = chooseAiAction(
      input,
      playerRuleQueries(f.state, "runner"),
    );
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(chosen).toBeDefined();
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(hashState(f.state)).toBe(hash);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    if (reusable) {
      expect(["break_subroutine", "pump_breaker"]).toContain(chosen.type);
      expect([f.sources.get(1220), f.sources.get(1322)]).toContain(
        chosen.source,
      );
    } else {
      expect(chosen.type).toBe("continue_run");
    }
    expect(decision.selectedChoices).toBeUndefined();
    const next = apply(f.state, "runner", (a) => a.actionId === chosen.actionId);
    if (!reusable) {
      expect(next.run).toBeUndefined();
      expect(next.runner.credits).toBe(24);
      expect(next.runner.rig.programs).toContain(f.sources.get(1220));
    }
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
  },
);
