import { afterEach, expect, it } from "vitest";
import type {
  DeckDefinition,
  GameState,
} from "../../../packages/shared/src/index";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  toRunnerTurnFromCorpMain,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { RealEngineFixtureBuilder } from "../../../packages/ai/src/evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import type { AiDeckStrategyDeckSnapshot } from "../../../packages/ai/src/deck-strategy-snapshot";
import decks from "../../../packages/ai/src/runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { apply, offer } from "./fixture";

const matches: string[] = [];
afterEach(() => {
  for (const id of matches.splice(0)) releaseAiMatchRuntime(id);
});
function native(current: GameState) {
  return buildAiDecisionInput(current, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: decks.snapshots.corp as AiDeckStrategyDeckSnapshot,
  });
}
function selected(current: GameState) {
  const input = native(current),
    decision = chooseCorpAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  return { input, decision, action };
}

it.each([658, 659] as const)(
  "the actual Defense owner installs %s from HQ, then chooses its rez",
  (id) => {
    const matchId = `modal-native-install-${id}`;
    matches.push(matchId);
    let state = createGameAfterSetup({
      matchId,
      seed: matchId,
      runnerDeck: decks.decks.runner as DeckDefinition,
      corpDeck: decks.decks.corp as DeckDefinition,
    });
    state = apply(state, offer(state, "corp", "mandatory_draw"));
    RealEngineFixtureBuilder.forState(state)
      .withCorpCredits(10)
      .withRunnerCredits(5)
      .withCorpHqSize(0)
      .withCorpCardInHq(id);
    expect(validateGameState(state).ok).toBe(true);
    const initial = structuredClone(state),
      original = hashState(state);
    const first = selected(state);
    expect(hashState(state)).toBe(original);
    expect(
      first.action.type,
      JSON.stringify({
        action: first.action,
        dispositions:
          first.decision.decisionDebug?.planFirstDecision?.dispositions?.filter(
            (d) => {
              const action = first.input.legalActions.find(
                (candidate) => candidate.actionId === d.actionId,
              );
              return first.input.playerView.own.gripOrHq.some(
                (card) => card.instanceId === action?.source && card.definitionId === id,
              );
            },
          ),
      }),
    ).toBe("install_card");
    expect(state.cardInstances[first.action.source]!.definitionId).toBe(id);
    expect(
      first.decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    state = apply(state, first.action, first.decision.selectedChoices);
    const zone = state.cardInstances[first.action.source]!.zone;
    if (zone.zone !== "serverIce") throw Error("modal_native_install_zone");
    const serverId = zone.serverId;
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      offer(
        state,
        "runner",
        "start_run",
        (a) => a.payload?.serverId === serverId,
      ),
    );
    const rez = selected(state);
    expect(rez.action.type).toBe("rez_ice");
    expect(rez.action.source).toBe(first.action.source);
    expect(
      rez.decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const credits = state.corp.credits;
    state = apply(state, rez.action, rez.decision.selectedChoices);
    expect(state.cardInstances[first.action.source]!.rezzed).toBe(true);
    expect(state.corp.credits).toBe(credits - (id === 658 ? 1 : 2));
  },
);
