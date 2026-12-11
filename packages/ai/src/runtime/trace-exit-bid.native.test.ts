import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { toRunnerTurn } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction, releaseAiMatchRuntime } from "../index";
import {
  amount,
  apply,
  offer,
  replay,
} from "../../../../tests/maintenance-window/return-channel/fixture";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";

const OWL = 729;
const BREAKER = 712;
let matchId: string;
afterEach(() => releaseAiMatchRuntime(matchId));

it.each([false, true])(
  "prices tag cleanup when the remaining end-run subroutine was broken: %s",
  (broken) => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: `native-trace-exit-${broken}`,
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards,
            { id: BREAKER, quantity: 1 },
          ],
        },
        corpDeck: {
          ...DEMO_DECKS.demo_corp_001,
          cards: [...DEMO_DECKS.demo_corp_001.cards, { id: OWL, quantity: 1 }],
        },
        traceRulesProfile: "modern_open",
      }),
    );
    matchId = state.matchId;
    const fixture = RealEngineFixtureBuilder.forState(state)
      .withRezzedCorpIceOnServer("rd", OWL)
      .withRunnerCredits(broken ? 8 : 5);
    if (broken) {
      fixture.withRunnerProgramInstalled(BREAKER);
      state.runner.memoryUsed = 1;
    }
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      ),
    );
    if (
      state.run?.phase === "approach_ice" ||
      state.run?.phase === "movement"
    ) {
      const continuation = offer(
        state,
        state.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
      state = apply(state, continuation);
    }
    if (broken) {
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "pump_breaker"),
      );
      state = apply(
        state,
        offer(
          state,
          "runner",
          (a) =>
            a.type === "break_subroutine" && a.payload?.subroutineIndex === 1,
        ),
      );
    }
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    state = amount(state, 1);
    expect(state.trace?.status).toBe("runner_bid");
    expect(state.runner.credits).toBe(5);
    const initial = state;
    const input = nativeInput(state, "runner");
    expect(
      getPlayerView(state, "runner").trace?.runnerExitBidQuote,
    ).toBeUndefined();
    if (broken) {
      expect(input.playerView.trace?.runnerExitBidQuote).toBeUndefined();
    } else {
      expect(input.playerView.trace?.runnerExitBidQuote).toMatchObject({
        takeTagOptionId: "bid_0",
        avoidTagOptionId: "bid_5",
        cleanupClicks: 1,
        creditSavings: 3,
      });
    }
    const decision = chooseAiAction(input);
    const action = offer(
      state,
      "runner",
      (a) => a.actionId === decision.actionId,
    );
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      broken ? "bid_5" : "bid_0",
    ]);
    expect(
      decision.decisionDebug?.planFirstDecision?.executionOrigin,
    ).toMatchObject({
      side: "runner",
      stateVersion: state.stateVersion,
      windowKind: "mandatory_choice",
    });
    const before = hashState(state);
    state = apply(state, action, decision.selectedChoices);
    expect(hashState(initial)).toBe(before);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "continue_run"),
    );
    if (broken) {
      expect(state.runner.tags).toBe(0);
      expect(state.run).toBeDefined();
      expect(state.runner.credits).toBe(0);
    } else {
      expect(state.run).toBeUndefined();
      expect(state.runner.tags).toBe(1);
      expect(state.runner.credits).toBe(5);
      const cleanup = getLegalActions(state, "runner").find(
        (a) => a.type === "remove_tag",
      )!;
      expect(cleanup.costs).toEqual([{ clicks: 1, credits: 2 }]);
      state = apply(state, cleanup);
      expect(state.runner.tags).toBe(0);
      expect(state.runner.credits).toBe(3);
    }
    replay(initial, state);
  },
);
