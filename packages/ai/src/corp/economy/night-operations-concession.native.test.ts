import { afterEach, expect, it } from "vitest";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import {
  CONCESSION,
  apply,
  offer,
  assertReplay,
} from "../../../../engine/src/test-fixtures/night-operations-concession";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";

const matchId = "native-concession-funding";
afterEach(() => releaseAiMatchRuntime(matchId));

function initial(credits: number) {
  let state = createGameAfterSetup({
    matchId,
    seed: "native-concession-funding",
    corpDeck: {
      ...(fixture.decks.corp as DeckDefinition),
      cards: [...fixture.decks.corp.cards, { id: CONCESSION, quantity: 1 }],
    },
    runnerDeck: fixture.decks.runner as DeckDefinition,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
    "r1",
    CONCESSION,
    3,
  );
  const source = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === source,
    ),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(credits)
    .withRunnerCredits(0)
    .withCorpHqSize(0)
    .withRezzedCorpIceOnServer("hq", 636)
    .withRezzedCorpIceOnServer("rd", 654)
    .withCorpRemoteRoot("r2", 638, 3)
    .withRezzedCorpIceOnServer("r2", 622)
    .withRezzedCorpIceOnServer("r2", 642);
  for (const id of [628, 663, 669, 684, 637]) builder.withCorpCardInHq(id);
  expect(validateGameState(state).ok).toBe(true);
  return {
    state,
    source,
    target: state.corp.servers.find((s) => s.id === "r2")!.root[0]!,
  };
}

function choose(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: fixture.snapshots.corp as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return { input, decision, action };
}

it("uses the scored income as the native Economy head and completes the funded scoring line", () => {
  const f = initial(0);
  const selected = choose(f.state);
  expect(
    selected.input.legalActions.some((a) => a.type === "gain_credit"),
  ).toBe(true);
  expect(selected.action).toMatchObject({
    type: "activated_card_ability",
    source: f.source,
  });
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.economy");
  let state = apply(
    f.state,
    selected.action,
    selected.decision.selectedChoices,
  );
  expect(state.corp.credits).toBe(2);
  expect(state.corp.clicks).toBe(f.state.corp.clicks - 1);
  for (let i = 0; !state.corp.scoreArea.includes(f.target) && i < 4; i++) {
    const next = choose(state);
    state = apply(state, next.action, next.decision.selectedChoices);
  }
  expect(state.corp.scoreArea).toContain(f.target);
  assertReplay(f.state, state);
});

it("advances the funded agenda instead of taking still-legal unnecessary income", () => {
  const f = initial(1);
  const selected = choose(f.state);
  expect(
    selected.input.legalActions.some(
      (a) => a.type === "activated_card_ability" && a.source === f.source,
    ),
  ).toBe(true);
  expect(selected.action).toMatchObject({
    type: "advance_card",
    source: f.target,
  });
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.score_agenda");
  let state = apply(
    f.state,
    selected.action,
    selected.decision.selectedChoices,
  );
  expect(state.corp.credits).toBe(0);
  const next = choose(state);
  expect(next.action).toMatchObject({ type: "score_agenda", source: f.target });
  state = apply(state, next.action, next.decision.selectedChoices);
  expect(state.corp.scoreArea).toContain(f.target);
  // The target agenda itself grants three credits on scoring.
  expect(state.corp.credits).toBe(3);
  assertReplay(f.state, state);
});
