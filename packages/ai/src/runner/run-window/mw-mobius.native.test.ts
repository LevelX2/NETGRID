import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  MOBIUS,
  mobiusFixture,
} from "../../../../engine/src/test-fixtures/mw-mobius-fixture";
import { runnerOutermostRewindSelection } from "./run-window-outermost-rewind";
import {
  nativeInput,
  apply as applyNative,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { simulationEngineRuntimeOptions } from "../../simulation/engine-selection";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";

import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerSelectedEventStartsMultiFortSequence } from "../../runtime/runner-canonical-card-facts";

it.each([
  [true, "restart_outermost"],
  [false, "jack_out"],
] as const)(
  "selects the exact visible Möbius continuation (breakable=%s)",
  (withBreaker, expected) => {
    const f = mobiusFixture(1, withBreaker);
    let state = encounterIce(f.state, "rd", MOBIUS);
    state = apply(state, "runner", (a) => a.type === "continue_run");
    const playerView = getPlayerView(state, "runner");
    const legalActions = getLegalActions(state, "runner");
    const selected = runnerOutermostRewindSelection(
      {
        matchId: state.matchId,
        eventTail: [],
        difficulty: "hard",
        variationKey: state.seed,
        actionNumber: state.stateVersion,
        profileId: "maintenance-window-native",
        decisionId: `mobius:${state.stateVersion}`,
        side: "runner",
        playerView,
        legalActions,
      },
      legalActions.find((a) => a.type === "resolve_choice")!,
    );
    expect(selected).toEqual([expected]);
    state = applyChoice(state, "runner", expected);
    expect(state.run?.phase).toBe(withBreaker ? "movement" : undefined);
  },
);

// Synthetic setup with actual native actions and the actual live plan producer.
// Restrict only the initial offered route to exercise the selected event; this
// is not evidence that the BOT would freely prefer Pirate Broadcast.

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [true, "restart_outermost"],
  [false, "jack_out"],
] as const)(
  "keeps the selected native multi-fort event origin through Möbius (%s)",
  (withBreaker, expected) => {
    let state = createGameAfterSetup({
      seed: `synthetic-sequence-mobius-${withBreaker}`,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: MOBIUS, quantity: 1 }],
      },
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: 174, quantity: 2 },
          { id: 226, quantity: 1 },
        ],
      },
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state.corp.credits = 60;
    const ice = putCorpIceOnServer(state, "hq", MOBIUS);
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = 50;
    if (withBreaker) {
      const breaker = moveRunnerCardToGrip(state, 226);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === breaker,
      );
    }
    const source = moveRunnerCardToGrip(state, 174);
    const initial = structuredClone(state);
    const input = nativeInput(state, "runner");
    const play = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === source,
    )!;
    expect(play).toBeDefined();
    if (withBreaker) {
      const [candidate] = buildActionSemanticCandidates({
        legalActions: [play],
        observerSide: "runner",
        stateVersion: state.stateVersion,
        visibleSourceDefinitionsByInstanceId:
          visibleSourceDefinitionsByInstanceId(input.playerView),
      });
      expect(
        runnerSelectedEventStartsMultiFortSequence(input, play, candidate),
      ).toBe(true);
      const other = Object.values(state.cardInstances).find(
        (card) => card.definitionId === 174 && card.instanceId !== source,
      )!;
      expect(
        runnerSelectedEventStartsMultiFortSequence(
          input,
          {
            ...play,
            abilityRef: {
              ...play.abilityRef!,
              sourceCardInstanceId: other.instanceId,
            },
          },
          candidate,
        ),
      ).toBe(false);
      expect(
        runnerSelectedEventStartsMultiFortSequence(
          input,
          {
            ...play,
            payload: {
              ...play.payload,
              cardImplementationAbilityKey: "wrong_capability",
            },
          },
          candidate,
        ),
      ).toBe(false);
      expect(
        runnerSelectedEventStartsMultiFortSequence(
          input,
          { ...play, expiresAtStateVersion: state.stateVersion - 1 },
          candidate,
        ),
      ).toBe(false);
    }
    const originDecision = chooseAiAction(
      { ...input, legalActions: [play] },
      simulationEngineRuntimeOptions(state, "runner"),
    );
    expect(originDecision).toMatchObject({
      actionId: play.actionId,
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(portfolio.rootForegroundInstanceId).toBeTruthy();
    expect(portfolio.executorInstanceId).toBeTruthy();
    state = applyNative(state, play, originDecision.selectedChoices);
    const runId = state.run!.runId;
    expect(state.run?.activeSequence).toMatchObject({
      kind: "multi_server_success_sequence",
      sourceCardId: source,
    });
    expect(state.run?.attackedServerId).toBe("hq");
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === ice,
    );
    if (state.timingPoint === "run.jack_out_window")
      state = apply(state, "runner", (a) => a.type === "continue_run");
    state = apply(state, "runner", (a) => a.type === "continue_run");
    const choiceInput = nativeInput(state, "runner");
    expect(choiceInput.playerView.pendingChoice?.source).toBe(
      "subroutine.first_outermost_rewind",
    );
    const decision = chooseAiAction(
      choiceInput,
      simulationEngineRuntimeOptions(state, "runner"),
    );
    expect(decision).toMatchObject({
      actionId: choiceInput.legalActions[0]!.actionId,
      fallbackUsed: false,
      selectedChoices: { selectedOptionIds: [expected] },
    });
    expect(portfolio.selectedActionOrigin).toMatchObject({
      rootPlanInstanceId: portfolio.rootForegroundInstanceId,
      executorInstanceId: portfolio.executorInstanceId,
      selectedActionId: play.actionId,
      selectedAtStateVersion: initial.stateVersion,
      immediateChoicePolicy: "resolve_runner_run_start_order",
    });
    const bound = residentPlanPortfolioSnapshot(choiceInput)!;
    expect(bound.rootForegroundInstanceId).toBe(
      portfolio.rootForegroundInstanceId,
    );
    expect(bound.executorInstanceId).toBe(portfolio.executorInstanceId);
    const resumed = applyNative(
      state,
      choiceInput.legalActions[0]!,
      decision.selectedChoices,
    );
    expect(resumed.pendingChoice).toBeUndefined();
    if (withBreaker) {
      expect(resumed.run?.runId).toBe(runId);
      expect(resumed.run?.phase).toBe("movement");
    } else {
      expect(resumed.run?.runId).not.toBe(runId);
    }
    expect(
      replayEvents(initial, resumed.eventLog.slice(initial.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(resumed) });
    // Removing the actual producer binding must still fail closed.
    resetResidentPlanPortfolioMemory();
    const unbound = structuredClone(portfolio);
    delete unbound.selectedActionOrigin;
    restoreResidentPlanPortfolioMemorySnapshot(choiceInput, unbound);
    expect(() =>
      chooseAiAction(
        choiceInput,
        simulationEngineRuntimeOptions(state, "runner"),
      ),
    ).toThrow(/window_origin_missing/);
  },
);
