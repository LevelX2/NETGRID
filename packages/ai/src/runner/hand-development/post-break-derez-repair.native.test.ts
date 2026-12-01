import { afterEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type {
  AiDecisionInput,
  DeckDefinition,
  GameState,
} from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import decks from "./fixtures/wartungsfenster-test-decks.json";
import { currentPostBreakDerezRepairFacts } from "../../actions/post-break-derez-repair-facts";
import { assessPostBreakDerezInvestment } from "./post-break-derez-development";
const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/polymorph-repair-free-games.json", import.meta.url),
    "utf8",
  ),
) as {
  cases: Array<{
    game: number;
    expectedStateHash: string;
    state: GameState;
    input: AiDecisionInput;
    runtime: AiRuntimeCheckpointV1;
    sourceCardInstanceId: string;
  }>;
};

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

it.each(fixture.cases)(
  "continues the real free-game repair checkpoint $game through the unchanged live commitment",
  (saved) => {
    const state = structuredClone(saved.state) as unknown as GameState;
    matches.add(state.matchId);
    expect(validateGameState(state).ok).toBe(true);
    expect(hashState(state)).toBe(saved.expectedStateHash);
    const input = structuredClone(saved.input) as unknown as AiDecisionInput;
    Object.assign(input, buildAiDecisionInputDto(input));
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    restoreAiRuntimeCheckpoint(
      input,
      decks.snapshots.runner.deckSnapshotId,
      saved.runtime as unknown as AiRuntimeCheckpointV1,
      { preserveLiveCommitment: true },
    );
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = getLegalActions(state, "runner").find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      route: { actionId: action.actionId, stateVersion: state.stateVersion },
    });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.code);
    const replay = replayEvents(
      state,
      result.state.eventLog.filter(
        (e) => e.stateVersionAfter > state.stateVersion,
      ),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
    if (saved.game === 16 || saved.game === 99)
      expect(action).not.toMatchObject({
        type: "repair_card",
        source: saved.sourceCardInstanceId,
      });
  },
);

function repairState(credits = 20) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-derez-normal-repair",
      matchId: "native-derez-normal-repair",
      runnerDeck: decks.decks.runner as DeckDefinition,
      corpDeck: decks.decks.corp as DeckDefinition,
    }),
  );
  matches.add(state.matchId);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(credits)
    .withCorpCredits(10)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerProgramInstalled(629)
    .withRunnerProgramInstalled(630)
    .withRunnerProgramInstalled(631)
    .withRunnerProgramInstalled(686)
    .withRunnerCardInGrip(643)
    .withRunnerCardInGrip(644)
    .withRunnerCardInGrip(650)
    .withRezzedCorpIceOnServer("rd", 635);
  const source = state.runner.rig.programs
    .map((id) => state.cardInstances[id]!)
    .find((c) => c.definitionId === 686)!;
  source.maintenance = true;
  state.runner.memoryUsed = 4;
  const operation = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 627,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(operation), 1);
  state.corp.rd.unshift(operation);
  expect(validateGameState(state).ok).toBe(true);
  return { state, source };
}
function currentInput(state: GameState) {
  const value = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: decks.snapshots.runner as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(value, buildAiDecisionInputDto(value));
  return value;
}

it("selects and pays the ordinary repair after a known access without another install or MU charge", () => {
  let { state, source } = repairState();
  const before = structuredClone(state);
  let repaired = false;
  for (let n = 0; n < 30 && getLegalActions(state, "runner").length; n++) {
    const input = currentInput(state),
      decision = chooseAiAction(input);
    const action = getLegalActions(state, "runner").find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const isRepair =
      action.type === "repair_card" && action.source === source.instanceId;
    if (isRepair) {
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "runner.develop_board_and_hand" },
        route: { actionId: action.actionId, stateVersion: state.stateVersion },
      });
      expect(currentPostBreakDerezRepairFacts(input, action)?.cost).toEqual({
        clicks: 1,
        credits: 1,
      });
    }
    const credits = state.runner.credits,
      clicks = state.runner.clicks;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.code);
    state = result.state;
    if (isRepair) {
      expect(state.runner.credits).toBe(credits - 1);
      expect(state.runner.clicks).toBe(clicks - 1);
      expect(state.runner.memoryUsed).toBe(4);
      expect(state.cardInstances[source.instanceId]!.maintenance).toBeUndefined();
      repaired = true;
      break;
    }
  }
  expect(repaired).toBe(true);
  const replay = replayEvents(
    before,
    state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});

it("reserves exact repair, full break, activation and the credit floor at full MU", () => {
  for (const [credits, admitted] of [
    [10, true],
    [9, false],
  ] as const) {
    const { state, source } = repairState(credits),
      input = currentInput(state);
    const action = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === source.instanceId,
    )!;
    const facts = currentPostBreakDerezRepairFacts(input, action)!;
    expect(facts.cost).toEqual({ clicks: 1, credits: 1 });
    expect(
      assessPostBreakDerezInvestment(
        input,
        facts.sourceDefinitionId,
        facts.cost.credits,
        [],
        { minimumCreditFloor: 3 },
      )?.admitted,
    ).toBe(admitted);
    const malformed = structuredClone(action);
    malformed.costs[0]!.clicks = 0;
    expect(() => currentPostBreakDerezRepairFacts(input, malformed)).toThrow(
      "engine_quote_contract_failed",
    );
  }
});
