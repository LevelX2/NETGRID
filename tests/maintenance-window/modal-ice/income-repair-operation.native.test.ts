import { afterEach, expect, it } from "vitest";
import { cardSpec as helix } from "../../../packages/cards/src/specs/maintenance-window/mw_c18_priority-relay.card-spec";
import { cardSpec as hub } from "../../../packages/cards/src/specs/maintenance-window/mw_c55_direction-finding-hub.card-spec";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import type { DeckDefinition } from "../../../packages/shared/src/index";
import { RealEngineFixtureBuilder } from "../../../packages/ai/src/evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import { validateIncomeRepairQuote } from "../../../packages/ai/src/actions/maintenance-income-repair-facts";
import decks from "../../../packages/ai/src/runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { apply, nativeInput } from "../final-support/fixture";

const helixIncome = helix.engine.abilities[0]!.effects[0]!.amount;
const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function fixture(
  credits: number,
  extraCorpCards: DeckDefinition["cards"] = [],
  targetDefinitionId = 671,
) {
  const matchId = `income-repair-operation-${credits}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    corpDeck: {
      ...decks.decks.corp,
      cards: [...decks.decks.corp.cards, ...extraCorpCards],
    } as DeckDefinition,
    runnerDeck: decks.decks.runner as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRunnerCredits(0)
    .withRezzedCorpIceOnServer("hq", 622)
    .withRezzedCorpIceOnServer("rd", 654)
    .withRezzedCorpIceOnServer("archives", 635)
    .withRezzedCorpIceOnServer("r1", 642)
    .withCorpRemoteRoot("r1", targetDefinitionId, 0, {
      rezzed: true,
      faceup: true,
    })
    .withCorpCardInHq(669);
  const source = state.corp.hq[0]!,
    target = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  state.cardInstances[target]!.maintenance = true;
  expect(validateGameState(state).ok).toBe(true);
  return { state, source, target };
}

it.each([0, 20])(
  "admits and executes the real income repair operation with %s credits through Economy, then freshly activates the target",
  (credits) => {
    const f = fixture(credits),
      input = nativeInput(f.state, "corp"),
      before = hashState(f.state),
      operation = input.legalActions.find(
        (a) => a.type === "play_operation" && a.source === f.source,
      )!;
    expect(operation).toBeDefined();
    expect(operation.maintenanceIncomeRepairQuote).toMatchObject({
      sourceCardInstanceId: f.source,
      sourceDefinitionId: 669,
      targetCardInstanceId: f.target,
      targetDefinitionId: 671,
      currentCost: { clicks: 1, credits: 0 },
      currentIncomePerAction: 1,
      restoredIncome: { actionCost: 1, creditedGain: helixIncome },
    });
    const decision = chooseAiAction(input),
      pf = decision.decisionDebug!.planFirstDecision!;
    expect(decision).toMatchObject({
      actionId: operation.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(pf.selectedPlan?.moduleId).toBe("corp.economy");
    expect(pf.route).toMatchObject({
      actionId: operation.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: pf.selectedStep!.planInstanceId,
      stepId: pf.selectedStep!.stepId,
    });
    expect(hashState(f.state)).toBe(before);
    let next = apply(f.state, operation, decision.selectedChoices);
    expect(next.corp.archives).toContain(f.source);
    expect(next.cardInstances[f.target]!.maintenance).toBeUndefined();
    expect(next.corp.credits).toBe(credits);
    expect(next.corp.clicks).toBe(f.state.corp.clicks - 1);
    const followInput = nativeInput(next, "corp"),
      follow = chooseAiAction(followInput),
      action = followInput.legalActions.find(
        (a) => a.actionId === follow.actionId,
      )!;
    expect(action).toMatchObject({
      type: "activated_card_ability",
      source: f.target,
    });
    expect(
      follow.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.economy");
    next = apply(next, action, follow.selectedChoices);
    expect(next.corp.credits).toBe(credits + helixIncome);
    expect(validateGameState(next).ok).toBe(true);
    const replay = replayEvents(
      f.state,
      next.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
    ).not.toContain("maintenanceIncomeRepairQuote");
    for (const change of [
      { sourceCardInstanceId: f.target },
      { targetCardInstanceId: f.source },
      { currentCost: { clicks: 1, credits: 2 } },
      { stateVersion: -1 },
    ]) {
      const tampered = structuredClone(operation);
      Object.assign(tampered.maintenanceIncomeRepairQuote!, change);
      expect(() => validateIncomeRepairQuote(tampered)).toThrow();
    }
  },
);

it("keeps income restoration deferred without a following action", () => {
  const f = fixture(0);
  f.state.corp.clicks = 1;
  const input = nativeInput(f.state, "corp"),
    operation = input.legalActions.find(
      (a) => a.source === f.source && a.type === "play_operation",
    )!;
  expect(operation.maintenanceIncomeRepairQuote).toMatchObject({
    actionsAfterRepair: 0,
  });
  expect(chooseAiAction(input).actionId).not.toBe(operation.actionId);
});

it("keeps a redundant restored income function deferred", () => {
  // The active Helix already earns more per action than the overloaded hub.
  const f = fixture(20, [{ id: 726, quantity: 1 }], 726);
  RealEngineFixtureBuilder.forState(f.state).withCorpRemoteRoot("r2", 671, 0, {
    rezzed: true,
    faceup: true,
  });
  const incomeSource = f.state.corp.servers.find((s) => s.id === "r2")!
    .root[0]!;
  expect(validateGameState(f.state)).toEqual({ ok: true, errors: [] });
  const input = nativeInput(f.state, "corp"),
    operation = input.legalActions.find(
      (a) => a.source === f.source && a.type === "play_operation",
    )!,
    income = input.legalActions.find(
      (a) => a.source === incomeSource && a.type === "activated_card_ability",
    )!;
  expect(operation).toBeDefined();
  expect(income).toBeDefined();
  expect(operation.maintenanceIncomeRepairQuote).toMatchObject({
    sourceCardInstanceId: f.source,
    targetCardInstanceId: f.target,
    currentIncomePerAction: helixIncome,
    restoredIncome: {
      actionCost: 1,
      creditedGain: hub.engine.abilities[0]!.effects[0]!.amount,
    },
  });
  expect(chooseAiAction(input).actionId).not.toBe(operation.actionId);
  const next = apply(f.state, income);
  expect(next.corp.credits).toBe(f.state.corp.credits + helixIncome);
  expect(next.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(next.cardInstances[f.target]!.maintenance).toBe(true);
  expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    f.state,
    next.eventLog.slice(f.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
});
