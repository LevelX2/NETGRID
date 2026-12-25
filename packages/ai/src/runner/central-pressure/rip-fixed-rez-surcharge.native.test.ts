import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  FIXED_REZ_SURCHARGE_RUNNER_DECK,
  fixedRezSurchargeFixture,
  startFixedRezSurchargeRun,
} from "../../../../engine/src/test-fixtures/rip-fixed-rez-surcharge.test-support";
import {
  drawRunnerCardsForTest,
  moveRunnerCardToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { projectRunnerRunActions } from "../../actions/run-action-projection";

afterEach(resetResidentPlanPortfolioMemory);

function inputFor(
  state: GameState,
  side: Side,
  deck: DeckDefinition = FIXED_REZ_SURCHARGE_RUNNER_DECK,
) {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: `rip-fixed-rez-${side}`,
      side,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  return Object.assign(input, buildAiDecisionInputDto(input));
}

function perform(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}

it.each([1, 2])(
  "lets Corp Defense use the fresh native surcharge price with %s credits",
  (credits) => {
    const f = fixedRezSurchargeFixture({ corpCredits: credits });
    let state = startFixedRezSurchargeRun(f.state, f.sourceId);
    const initial = structuredClone(state);
    const input = inputFor(state, "corp", f.corpDeck);
    expect(input.playerView.run?.corpRezCostSurcharge).toEqual({
      kind: "fixed",
      amount: 1,
      sourceDefinitionId: 1199,
    });
    const rez = input.legalActions.find(
      (a) => a.type === "rez_ice" && a.source === f.iceId,
    );
    expect(Boolean(rez)).toBe(credits === 2);
    if (rez) expect(rez.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(2);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    if (credits === 2)
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "corp.defend_servers" },
        route: { actionId: action.actionId, stateVersion: state.stateVersion },
      });
    else
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectionAuthority: "engine_window",
        engineWindowAction: {
          actionType: "decline_rez",
          reasonCode: "engine_window_single_legal_resolution",
        },
      });
    expect(action.type).toBe(credits === 2 ? "rez_ice" : "decline_rez");
    state = perform(state, action, decision.selectedChoices);
    expect(state.corp.credits).toBe(credits === 2 ? 0 : 1);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it.each([false, true])(
  "lets Central pressure select the native tax run only while its current purpose exists: rezzed=%s",
  (rezzed) => {
    const f = fixedRezSurchargeFixture({
      iceDefinitionId: 456,
      runnerCredits: 30,
    });
    const decoder = moveRunnerCardToGrip(f.state, 591);
    let state = perform(
      f.state,
      getLegalActions(f.state, "runner").find(
        (a) => a.type === "install_card" && a.source === decoder,
      )!,
    );
    drawRunnerCardsForTest(state, Math.max(0, 5 - state.runner.grip.length));
    RealEngineFixtureBuilder.forState(state)
      .withRunnerClicks(1)
      .withCorpHqSize(0);
    Object.assign(state.cardInstances[f.iceId]!, {
      rezzed,
      faceup: rezzed,
      publiclyKnownInstallation: true,
    });
    const initial = structuredClone(state);
    const input = inputFor(state, "runner");
    const initialView = structuredClone(input.playerView);
    const initialOffers = structuredClone(input.legalActions);
    const projection = projectRunnerRunActions({ input }).find(
      (p) => p.sourceCardId === 1199 && p.targetServerId === "rd",
    )!;
    expect(projection.corpRezCostSurcharge).toMatchObject({
      kind: "fixed",
      amount: 1,
    });
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const targets = evaluateRunnerRunTargets({ input });
    const taxRoute = targets.find(
      (target) => target.actionId === projection.actionId,
    )!;
    expect(taxRoute.runActionPayoff).toMatchObject({
      immediateAccessValue: 0,
      economyValue: 0,
    });
    if (rezzed) expect(taxRoute.runActionPayoff.futureSetupValue).toBe(0);
    else expect(taxRoute.runActionPayoff.futureSetupValue).toBeGreaterThan(0);
    expect(input.playerView).toEqual(initialView);
    expect(input.legalActions).toEqual(initialOffers);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan).toMatchObject({
      selectedPlan: {
        moduleId: "runner.pressure_central",
        target: { kind: "server", id: "rd" },
      },
      route: { actionId: action.actionId, stateVersion: state.stateVersion },
    });
    expect(plan?.selectedStep?.planInstanceId).toBe(
      plan?.leafExecutorInstanceId,
    );
    expect(action.expiresAtStateVersion).toBe(state.stateVersion);
    expect(action.payload?.serverId).toBe("rd");
    if (rezzed) {
      expect(action.source).not.toBe(f.sourceId);
      expect(
        action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      ).toBeLessThan(5);
    } else
      expect(action).toMatchObject({ type: "play_event", source: f.sourceId });
    state = perform(state, action, decision.selectedChoices);
    if (rezzed) {
      expect(state.runner.grip).toContain(f.sourceId);
      expect(state.run?.corpRezCostSurcharge).toBeUndefined();
    } else {
      expect(state.runner.heap).toContain(f.sourceId);
      expect(state.runner.credits).toBe(initial.runner.credits - 5);
      expect(state.run?.corpRezCostSurcharge).toEqual({
        kind: "fixed",
        amount: 1,
        sourceDefinitionId: 1199,
      });
    }
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it("keeps the fixed descriptor positive and rejects invalid current public amounts", () => {
  const f = fixedRezSurchargeFixture();
  const state = startFixedRezSurchargeRun(f.state, f.sourceId);
  const input = inputFor(state, "runner");
  Object.assign(input.playerView.run!.corpRezCostSurcharge!, {
    privateTarget: "do_not_forward",
  });
  expect(
    buildAiDecisionInputDto(input).playerView.run!.corpRezCostSurcharge,
  ).toEqual({ kind: "fixed", amount: 1, sourceDefinitionId: 1199 });
  const zero = structuredClone(input);
  Object.assign(zero.playerView.run!.corpRezCostSurcharge!, { amount: 0 });
  expect(
    buildAiDecisionInputDto(zero).playerView.run!.corpRezCostSurcharge,
  ).toEqual({ kind: "fixed", amount: 0, sourceDefinitionId: 1199 });
  for (const amount of [-1, 0.5, "1"]) {
    const invalid = structuredClone(input);
    Object.assign(invalid.playerView.run!.corpRezCostSurcharge!, { amount });
    expect(() => buildAiDecisionInputDto(invalid)).toThrow(
      "run_view_rez_surcharge_rule_invalid",
    );
  }
});
