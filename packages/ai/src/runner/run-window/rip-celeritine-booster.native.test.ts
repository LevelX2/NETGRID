import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  celeritineBooster,
  celeritineBoosterFundingFixture,
} from "../../../../../tests/cards/celeritine-booster/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function native(state: GameState, branch: string) {
  const side = state.activeSide;
  const cards =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: celeritineBooster, quantity: 1 },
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
    profileId: `booster-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `booster-${side}`,
      cards: [
        ...new Map(
          cards.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    input,
    result,
    action: input.legalActions.find((a) => a.actionId === result.actionId)!,
  };
}

function apply(
  state: GameState,
  action: LegalAction,
  branch: string,
  selectedChoices?: ReturnType<typeof native>["result"]["selectedChoices"],
) {
  const out = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `booster-${branch}-${state.stateVersion}-${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!out.ok) throw Error(out.error.message);
  return out.state;
}
function complete(state: GameState, branch: string) {
  for (let i = 0; state.run && !state.winner && i < 12; i++) {
    const decision = native(state, branch);
    state = apply(
      state,
      decision.action,
      branch,
      decision.result.selectedChoices,
    );
  }
  return state;
}

it("uses only the quoted advance for a funded win, then repays from the remaining pool", () => {
  const f = celeritineBoosterFundingFixture();
  const start = native(f.state, "win");
  const prep = start.input.legalActions.find(
    (a) => a.source === f.boosterId && a.payload?.serverId === f.target,
  )!;
  const direct = start.input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === f.target,
  )!;
  const targets = evaluateRunnerRunTargets({ input: start.input });
  const projected = targets.find((route) => route.actionId === prep.actionId)!;
  expect(projected.runActionProjection.runRepayment).toMatchObject({
    advance: 6,
    due: 6,
    meatDamage: 1,
  });
  expect(projected.creditsAfterRun).toBe(0);
  expect(projected.routeQuote?.reachability).toBe("guaranteed_access");
  expect(
    targets.find((route) => route.actionId === direct.actionId)?.routeQuote
      ?.reachability,
  ).not.toBe("guaranteed_access");
  expect(start.action.actionId).toBe(prep.actionId);
  const paid = complete(
    apply(f.state, start.action, "win", start.result.selectedChoices),
    "win",
  );
  expect(paid.winner).toBe("runner");
  expect(paid.runner.scoreArea).toContain(f.agenda);
  expect(paid.runner.credits).toBe(0);
  expect(paid.runner.grip.length).toBe(1);
  const runnerUp = start.result.decisionDebug?.actionAlternatives?.find(
    (a) => !a.selected && !a.excluded,
  );
  expect(runnerUp).toBeDefined();
  const alternative = start.input.legalActions.find(
    (a) => a.actionId === runnerUp?.actionId,
  )!;
  const alternativeState = complete(
    apply(f.state, alternative, "alternative"),
    "alternative",
  );
  const unfunded = complete(apply(f.state, direct, "normal-run"), "normal-run");
  for (const path of [alternativeState, unfunded]) {
    expect(path.winner).toBeNull();
    expect(path.runner.scoreArea).not.toContain(f.agenda);
  }
  for (const out of [paid, alternativeState, unfunded])
    expect(
      replayEvents(f.state, out.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(out));
});

it("does not take the advance if the mandatory run-end damage would flatline the Runner", () => {
  const f = celeritineBoosterFundingFixture();
  for (const id of f.state.runner.grip.filter((id) => id !== f.boosterId)) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.unshift(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  const result = native(f.state, "empty-grip");
  expect(result.action.source).not.toBe(f.boosterId);
  const route = evaluateRunnerRunTargets({ input: result.input }).find(
    (e) =>
      e.targetServerId === f.target &&
      e.runActionProjection.runRepayment !== undefined,
  );
  expect(route?.pathPassability).toBe("blocked_by_visible_damage_hand_buffer");
});
