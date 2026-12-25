import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type PlayerAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { cardCounterAmount } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { rifle, riflePass, rifleRoll } from "../../../../../tests/cards/rifle/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { assessStrengthBoundBypass } from "./strength-bound-bypass-assessment";

afterEach(resetResidentPlanPortfolioMemory);

function execute(state: GameState, id: string, selectedChoices?: PlayerAction["selectedChoices"]) {
  const result = applyAction(state, {
    matchId: state.matchId, side: "runner", actionId: id, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "rifle-native-" + state.stateVersion + "-" + id, ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(replayEvents(state, result.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

it.each([1, 5])("binds the native Rifle decision to the %i-card hand reserve and its payable alternative", (handSize) => {
  const f = rifleRoll(4);
  const state = f.encounter;
  expect(state.runner.grip).toHaveLength(5);
  // A controlled hand-reserve boundary on the same native encounter. The
  // healthy original contest must not pretend certain ETR is useful access.
  for (const id of state.runner.grip.slice(handSize)) {
    removeFromAllZones(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  expect(validateGameState(state).ok).toBe(true);
  expect(state.runner.grip).toHaveLength(handSize);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(5);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `rifle-hand-reserve-${handSize}`,
    ownDeckSnapshot: {
      side: "runner", deckSnapshotId: "rifle-native",
      cards: [...DEMO_DECKS.demo_runner_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: rifle, quantity: 1 }],
    },
  });
  const result = chooseAiAction(input);
  const actions = getLegalActions(state, "runner");
  const chosen = actions.find((a) => a.actionId === result.actionId)!;
  const nativeOffer = actions.find((a) =>
    a.payload?.runnerAbility === riflePass && a.source === f.breaker &&
    a.payload.strengthBoundBypassIceId === f.ice,
  )!;
  const playerOffer = getPlayerView(state, "runner").legalActions.find(
    (a) => a.actionId === nativeOffer.actionId,
  )!;
  expect(nativeOffer.payload?.strengthBoundBypassSuccessFaces).toBe(4);
  expect(nativeOffer.payload?.strengthBoundBypassStealthLoss).toBe(7);
  expect(playerOffer.payload?.strengthBoundBypassSuccessFaces).toBe(4);
  expect(playerOffer.payload?.strengthBoundBypassStealthLoss).toBe(7);
  expect(playerOffer.payload?.dieRoll).toBeUndefined();
  const offer = input.legalActions.find((a) => a.actionId === nativeOffer.actionId)!;
  expect(offer.source).toBe(f.breaker);
  expect(offer.payload?.strengthBoundBypassIceId).toBe(publicInstallationOf(state, f.ice));
  expect(offer.payload?.strengthBoundBypassSuccessFaces).toBe(4);
  expect(offer.payload?.strengthBoundBypassStealthLoss).toBe(7);
  expect(offer.payload?.dieRoll).toBeUndefined();
  const assessment = assessStrengthBoundBypass(input, offer);
  const plan = result.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    planInstanceId: plan.leafExecutorInstanceId,
    stepId: plan.selectedStep!.stepId,
    actionId: chosen.actionId,
    stateVersion: state.stateVersion,
  });
  expect(result.fallbackUsed || result.timeoutUsed).toBe(false);
  expect(actions.some((a) => a.type === "jack_out")).toBe(false);
  const stop = actions.filter((a) => a.type === "continue_run" && a.payload?.encounterWillEndRun === true);
  expect(stop).toHaveLength(1);
  const stopped = execute(state, stop[0]!.actionId);
  expect(stopped.run).toBeUndefined();
  expect(stopped.runner.credits).toBe(state.runner.credits);
  expect(stopped.runner.coreDamage).toBe(state.runner.coreDamage);
  if (handSize === 1) {
    expect(assessment).toMatchObject({ admissible: false });
    expect(assessment?.evidenceCodes).toContain("runner_preserve_grip_against_possible_core_damage");
    expect(chosen.actionId).toBe(stop[0]!.actionId);
  } else {
    expect(assessment).toMatchObject({ admissible: true, binding: "current_window" });
    expect(chosen.actionId).toBe(offer.actionId);
    expect(input.playerView.servers.find((s) => s.id === state.run!.attackedServerId)?.root)
      .toContainEqual(expect.objectContaining({ known: true, type: "agenda", agendaPoints: 3 }));
  }

  const passed = execute(state, offer.actionId);
  expect(passed.run?.lastIcePassage?.kind).toBe("bypassed");
  expect(passed.runner.credits).toBe(state.runner.credits - 2);
  expect(passed.runner.coreDamage).toBe(state.runner.coreDamage);
  expect(f.stealthSources.map((id) => cardCounterAmount(passed, id, "bit"))).toEqual([0, 0]);
  if (handSize === 5) {
    let won = passed;
    for (let step = 0; step < 8 && !won.winner; step++) {
      const side = won.pendingChoice?.side ?? won.activeSide;
      const continuation = getLegalActions(won, side).filter((a) =>
        (a.type === "steal_agenda" && a.source === f.agenda) ||
        a.type === "access_card" ||
        a.type === "decline_rez" || a.type === "continue_run",
      );
      expect(continuation).toHaveLength(1);
      const next = applyAction(won, {
        matchId: won.matchId, side, actionId: continuation[0]!.actionId,
        clientKnownStateVersion: won.stateVersion,
      });
      if (!next.ok) throw Error(next.error.message);
      won = next.state;
    }
    expect(won.winner).toBe("runner");
    expect(won.runner.scoreArea).toContain(f.agenda);
    expect(replayEvents(passed, won.eventLog.slice(passed.eventLog.length)))
      .toMatchObject({ ok: true, actualFinalStateHash: hashState(won) });
  }
});
