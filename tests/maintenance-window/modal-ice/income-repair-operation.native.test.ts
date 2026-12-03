import { afterEach, expect, it } from "vitest";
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
import { removeEverywhere } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function fixture(credits: number) {
  const matchId = `income-repair-operation-${credits}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: matchId,
    corpDeck: {
      ...decks.decks.corp,
      cards: decks.decks.corp.cards.map((c) =>
        c.id === 671 ? { ...c, quantity: 2 } : c,
      ),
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
    .withCorpRemoteRoot("r1", 671, 0, { rezzed: true, faceup: true })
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
      restoredIncome: { actionCost: 1, creditedGain: 2 },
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
    expect(next.corp.credits).toBe(credits + 2);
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
  const f = fixture(20);
  const second = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 671 && c.instanceId !== f.target,
  )!;
  removeEverywhere(f.state, second.instanceId);
  RealEngineFixtureBuilder.forState(f.state).ensureServer("r2");
  f.state.corp.servers.find((s) => s.id === "r2")!.root.push(second.instanceId);
  Object.assign(second, {
    zone: { side: "corp", zone: "serverRoot", serverId: "r2" },
    rezzed: true,
    faceup: true,
  });
  expect(validateGameState(f.state).ok).toBe(true);
  const input = nativeInput(f.state, "corp"),
    operation = input.legalActions.find(
      (a) => a.source === f.source && a.type === "play_operation",
    )!;
  expect(operation.maintenanceIncomeRepairQuote).toMatchObject({
    currentIncomePerAction: 2,
  });
  expect(chooseAiAction(input).actionId).not.toBe(operation.actionId);
});
