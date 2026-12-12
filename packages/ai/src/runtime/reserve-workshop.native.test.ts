import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  validateGameState,
  replayEvents,
  hashState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  reserveWorkshopFixture,
  preparedWorkshop,
  nextTradeTurn,
} from "../../../engine/src/test-fixtures/reserve-workshop-fixture";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { boundOptionalGripInstallProjection } from "../runner/hand-development/optional-grip-install";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { runnerReserveTradeProfile } from "../runner-canonical-hint-semantics";
afterEach(resetResidentPlanPortfolioMemory);

function inputFor(state: GameState) {
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances))
    if (c.owner === "runner" && c.instanceId !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "reserve-workshop",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function choose(state: GameState) {
  const input = inputFor(state);
  let decision: ReturnType<typeof chooseAiAction>;
  try {
    decision = chooseAiAction(input);
  } catch (e) {
    throw Error(
      JSON.stringify((e as { context?: unknown }).context) || String(e),
      { cause: e },
    );
  }
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const planning = decision.decisionDebug?.planFirstDecision?.turnPlanning;
  expect(planning?.heads).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionId: action.actionId,
        witnessValid: true,
        selectedInLine: true,
        moduleId: "runner.develop_board_and_hand",
      }),
    ]),
  );
  expect(planning?.search?.expandedNodeCount).toBeGreaterThan(0);
  const portfolio = residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  );
  const projection = boundOptionalGripInstallProjection(
    input,
    action,
    executor?.moduleState,
  );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.code + ":" + result.error.message);
  return { input, decision, action, projection, state: result.state };
}
function protectCentrals(state: GameState) {
  const ice = Object.values(state.cardInstances).filter(
    (c) => c.owner === "corp" && c.definitionId === 589,
  );
  expect(ice.length).toBeGreaterThanOrEqual(3);
  for (const [i, server] of state.corp.servers.entries()) {
    const c = ice[i]!;
    removeFromAllZones(state, c.instanceId);
    server.ice.push(c.instanceId);
    Object.assign(c, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverIce", serverId: server.id },
    });
  }
}
it("binds the generated material profile and natively builds, prepares and installs useful hardware", () => {
  expect(runnerReserveTradeProfile(AI_HINTS_BY_CARD.get(1242))).toMatchObject({
    fromZone: "heap",
    trashGripSubtype: "chip",
    saleCredits: null,
    retainOnDecline: true,
    installDiscount: 2,
  });
  const f = reserveWorkshopFixture(351, [{ id: 357, quantity: 2 }]);
  // The spare memory chip is redundant beside an installed copy.
  removeFromAllZones(f.state, f.material);
  f.state.runner.stack.push(f.material);
  Object.assign(f.state.cardInstances[f.material]!, {
    faceup: false,
    zone: { side: "runner", zone: "stack" },
  });
  const chips = Object.values(f.state.cardInstances).filter(
    (c) => c.definitionId === 357,
  );
  const existing = chips[0]!,
    material = chips[1]!;
  removeFromAllZones(f.state, existing.instanceId);
  f.state.runner.rig.hardware.push(existing.instanceId);
  Object.assign(existing, {
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "rig" },
  });
  removeFromAllZones(f.state, material.instanceId);
  f.state.runner.grip.push(material.instanceId);
  Object.assign(material, {
    faceup: false,
    rezzed: false,
    zone: { side: "runner", zone: "grip" },
  });
  f.material = material.instanceId;
  protectCentrals(f.state);
  const before = structuredClone(f.state);
  const setup = choose(f.state);
  expect(setup.action.type, JSON.stringify(setup.decision.decisionDebug)).toBe(
    "install_card",
  );
  expect(setup.action.source).toBe(f.source);
  const prepared = choose(setup.state);
  expect(prepared.action.payload?.cardImplementationEffectKind).toBe(
    "prepare_next_turn_reserve_trade",
  );
  expect(prepared.action.payload?.secondTargetCardId).toBe(f.material);
  expect(prepared.state.runner.heap).toContain(f.material);
  expect(prepared.state.runner.rig.hardware).not.toContain(f.target);
  const start = nextTradeTurn(prepared.state);
  const installed = choose(start);
  expect(
    installed.state.runner.rig.hardware,
    JSON.stringify(installed.decision.selectedChoices),
  ).toContain(f.target);
  expect(installed.state.runner.credits).toBe(start.runner.credits - 2);
  expect(installed.projection).toMatchObject({
    liquidCreditCost: 2,
    handCountDelta: 0,
    runnerCreditGain: 0,
  });
  expect(validateGameState(installed.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    installed.state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(installed.state));
}, 30000);
it("natively keeps hardware when an affordable payment would exhaust the current reserve", () => {
  const f = preparedWorkshop(351);
  f.state.runner.credits = 2;
  const start = nextTradeTurn(f.state);
  expect(
    start.pendingChoice!.options.some(
      (o) =>
        o.runnerInstallAction &&
        o.runnerInstallAction.costs.reduce(
          (n, c) => n + (c.credits ?? 0),
          0,
        ) === 2,
    ),
  ).toBe(true);
  const kept = choose(start);
  expect(kept.decision.selectedChoices?.selectedOptionIds).toEqual(["keep"]);
  expect(kept.state.specialZones!.setAside).toContain(f.target);
  expect(kept.projection).toMatchObject({
    liquidCreditCost: 0,
    handCountDelta: 0,
    runnerCreditGain: 0,
  });
  expect(kept.state.runner.credits).toBe(start.runner.credits);
  expect(validateGameState(kept.state).ok).toBe(true);
}, 30000);
it("defers source setup without a heap receiver, with real competing legal actions", () => {
  const f = reserveWorkshopFixture(357);
  removeFromAllZones(f.state, f.target);
  f.state.runner.stack.push(f.target);
  Object.assign(f.state.cardInstances[f.target]!, {
    faceup: false,
    zone: { side: "runner", zone: "stack" },
  });
  protectCentrals(f.state);
  const input = inputFor(f.state);
  expect(
    input.legalActions.some(
      (a) => a.type === "install_card" && a.source === f.source,
    ),
  ).toBe(true);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  if (!action) throw Error("native_setup_action_missing");
  expect(action.source).not.toBe(f.source);
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok).toBe(true);
}, 30000);
