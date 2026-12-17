import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  basicInjectionRun,
  celeritineAutoInject,
  celeritineAutoInjectFundingFixture,
} from "../../../../../tests/cards/celeritine-auto-inject/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function native(state: GameState, scope: string) {
  const side = state.activeSide;
  const deck =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: celeritineAutoInject, quantity: 1 },
          { id: 286, quantity: 1 },
          { id: 1178, quantity: 2 },
        ]
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 588, quantity: 1 },
          { id: 491, quantity: 1 },
        ];
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `inject-${scope}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `inject-${side}`,
      cards: [
        ...new Map(
          deck.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
  const output = chooseAiAction(input);
  expect(output).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    input,
    output,
    action: input.legalActions.find((a) => a.actionId === output.actionId)!,
  };
}
function play(
  state: GameState,
  action: LegalAction,
  scope: string,
  selectedChoices?: ReturnType<typeof native>["output"]["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    clientKnownStateVersion: state.stateVersion,
    actionId: action.actionId,
    idempotencyKey: `inject-${scope}-${state.stateVersion}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

function finish(state: GameState, scope: string) {
  for (let i = 0; state.run && !state.winner && i < 10; i++) {
    const next = native(state, scope);
    state = play(state, next.action, scope, next.output.selectedChoices);
  }
  return state;
}

function replay(start: GameState, result: GameState) {
  expect(
    replayEvents(start, result.eventLog.slice(start.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
}

it("chooses a real first-run win enabled by the installed source, not by net income", () => {
  const f = celeritineAutoInjectFundingFixture();
  const chosen = native(f.state, "funded");
  expect(chosen.input.playerView.own.runnerRunAdvanceQuote).toMatchObject({
    advance: 3,
    due: 3,
    meatDamage: 0,
  });
  const run = evaluateRunnerRunTargets({ input: chosen.input }).find(
    (e) => e.targetServerId === f.target,
  )!;
  expect(run.routeQuote?.knownCost).toBe(3);
  expect(run.routeQuote?.availableCredits).toBe(5);
  expect(run.creditsAfterRun).toBe(0);
  expect(chosen.action).toMatchObject({
    type: "start_run",
    payload: { serverId: f.target },
  });
  const paid = finish(
    play(f.state, chosen.action, "funded", chosen.output.selectedChoices),
    "funded",
  );
  expect(paid.winner).toBe("runner");
  expect(paid.runner.scoreArea).toContain(f.agenda);
  expect(paid.runner.credits).toBe(0);
  expect(paid.runner.grip.length).toBe(f.state.runner.grip.length);
  const other = chosen.output.decisionDebug?.actionAlternatives?.find(
    (a) => !a.selected && !a.excluded,
  );
  expect(other).toBeDefined();
  const offer = chosen.input.legalActions.find(
    (a) => a.actionId === other?.actionId,
  )!;
  const alternative = finish(play(f.state, offer, "competing"), "competing");
  expect(alternative.winner).toBeNull();
  replay(f.state, paid);
  replay(f.state, alternative);
});

it("prices the damage of the next actual run after an earlier run finishes", () => {
  const f = celeritineAutoInjectFundingFixture();
  f.state.runner.clicks = 2;
  for (const id of [...f.state.runner.grip]) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.unshift(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  const clean = basicInjectionRun(f.state, "archives");
  expect(clean.run).toBeUndefined();
  const choice = native(clean, "second-run-risk");
  expect(choice.input.playerView.own.runnerRunAdvanceQuote).toMatchObject({
    runNumber: 2,
    advance: 3,
    meatDamage: 1,
  });
  expect(choice.action.type).not.toBe("start_run");
  const routes = evaluateRunnerRunTargets({ input: choice.input });
  expect(
    routes.find((entry) => entry.targetServerId === f.target)?.pathPassability,
  ).toBe("blocked_by_visible_damage_hand_buffer");
  const safety = play(
    clean,
    choice.action,
    "second-run-risk",
    choice.output.selectedChoices,
  );
  expect(safety.winner).toBeNull();
  replay(f.state, safety);
});
