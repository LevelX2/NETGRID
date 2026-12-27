import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  validateGameState,
  replayEvents,
  hashState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  reserveTradeFixture,
  preparedTrade,
  nextTradeTurn,
} from "../../../engine/src/test-fixtures/reserve-trade-fixture";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { putCorpIceOnServer } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { boundOptionalGripInstallProjection } from "../runner/hand-development/optional-grip-install";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
afterEach(resetResidentPlanPortfolioMemory);
it("natively installs the source, prepares a surplus card and resolves next turn", () => {
  const f = reserveTradeFixture(227, [{ id: 227, quantity: 1 }]);
  const other = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 227 && c.instanceId !== f.target,
  )!;
  removeFromAllZones(f.state, other.instanceId);
  f.state.runner.rig.programs.push(other.instanceId);
  Object.assign(other, {
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  });
  f.state.runner.memoryUsed = 1;
  // Established opposing defenses keep real runs legal but unattractive for this setup turn.
  const ice = Object.values(f.state.cardInstances).filter(
    (c) => c.owner === "corp" && c.definitionId === 589,
  );
  expect(ice.length).toBeGreaterThanOrEqual(3);
  for (const [i, server] of f.state.corp.servers.entries()) {
    const c = ice[i]!;
    removeFromAllZones(f.state, c.instanceId);
    server.ice.push(c.instanceId);
    Object.assign(c, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverIce", serverId: server.id },
    });
  }
  const first = choose(f.state);
  expect(first.action.type, JSON.stringify(first.decision.decisionDebug)).toBe(
    "install_card",
  );
  expect(first.action.source).toBe(f.source);
  const next = choose(first.state);
  expect(
    next.action.payload?.cardImplementationEffectKind,
    JSON.stringify(next.decision.decisionDebug),
  ).toBe("prepare_next_turn_reserve_trade");
  expect(next.state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
    f.source,
  );
  const delivered = choose(nextTradeTurn(next.state));
  expect(delivered.decision.selectedChoices?.selectedOptionIds).toEqual([
    "sell",
  ]);
  expect(validateGameState(delivered.state)).toEqual({ ok: true, errors: [] });
}, 30000);
function choose(state: GameState) {
  const counts = new Map<number, number>();
  for (const c of Object.values(state.cardInstances))
    if (c.owner === "runner" && c.instanceId !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "reserve-trade",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  let decision: ReturnType<typeof chooseAiAction>;
  try {
    decision = chooseAiAction(input);
  } catch (error) {
    throw Error(
      JSON.stringify((error as { context?: unknown }).context) || String(error),
      { cause: error },
    );
  }
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const planning = decision.decisionDebug?.planFirstDecision?.turnPlanning;
  if (
    !state.pendingChoice ||
    state.pendingChoice.source === "runner_start.reserve_trade"
  ) {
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
    expect(planning?.consideredLines).toContainEqual(
      expect.objectContaining({
        lineId: planning!.selectedLine.lineId,
        firstActionId: action.actionId,
      }),
    );
  }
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
it("sells an unaffordable program when sale is compulsory and natively resolves the granted MU continuation", () => {
  const unfunded = preparedTrade(227);
  unfunded.state.runner.credits = 0;
  const sold = choose(nextTradeTurn(unfunded.state));
  expect(sold.decision.selectedChoices?.selectedOptionIds).toEqual(["sell"]);
  expect(sold.state.specialZones!.removedFromGame).toContain(unfunded.target);
  expect(sold.state.runner.credits).toBe(4);
  expect(sold.projection).toMatchObject({
    liquidCreditCost: 0,
    runnerCreditGain: 4,
    handCountDelta: 0,
  });
  resetResidentPlanPortfolioMemory();
  const f = preparedTrade(141, [{ id: 224, quantity: 4 }]);
  for (const c of Object.values(f.state.cardInstances).filter(
    (c) => c.definitionId === 224,
  )) {
    removeFromAllZones(f.state, c.instanceId);
    f.state.runner.rig.programs.push(c.instanceId);
    Object.assign(c, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
  }
  f.state.runner.memoryUsed = 4;
  // A visible Wall gives the existing coverage owner a concrete reason to displace support.
  const wall = putCorpIceOnServer(f.state, "rd", 589);
  Object.assign(f.state.cardInstances[wall]!, {
    definitionId: 449,
    faceup: true,
    rezzed: true,
  });
  const state = nextTradeTurn(f.state),
    first = choose(state);
  expect(
    first.state.pendingChoice?.continuation?.family,
    JSON.stringify(first.decision.selectedChoices),
  ).toBe("runner_program_trash_before_install");
  const completed = choose(first.state);
  expect(completed.state.runner.rig.programs).toContain(f.target);
  expect(completed.state.runner.credits).toBe(state.runner.credits - 1);
  expect(validateGameState(completed.state)).toEqual({ ok: true, errors: [] });
}, 30000);
it("natively chooses and pays a useful installation through the Development owner", () => {
  const f = preparedTrade(351);
  const state = nextTradeTurn(f.state),
    before = structuredClone(state);
  const selected = choose(state);
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  expect(
    selected.state.runner.rig.hardware,
    JSON.stringify(selected.decision.selectedChoices),
  ).toContain(f.target);
  expect(selected.state.runner.credits).toBe(state.runner.credits - 2);
  expect(selected.projection).toMatchObject({
    liquidCreditCost: 2,
    runnerCreditGain: 0,
    handCountDelta: 0,
  });
  const replay = replayEvents(
    before,
    selected.state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(selected.state));
  expect(validateGameState(selected.state)).toEqual({ ok: true, errors: [] });
}, 30000);
it("sells a redundant program despite enough credits for its offered installation", () => {
  const f = preparedTrade(227, [{ id: 227, quantity: 1 }]);
  const other = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 227 && c.instanceId !== f.target,
  )!;
  removeFromAllZones(f.state, other.instanceId);
  f.state.runner.rig.programs.push(other.instanceId);
  Object.assign(other, {
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  });
  f.state.runner.memoryUsed = 1;
  const state = nextTradeTurn(f.state);
  expect(state.pendingChoice!.options.some((o) => o.runnerInstallAction)).toBe(
    true,
  );
  const selected = choose(state);
  expect(selected.decision.selectedChoices?.selectedOptionIds).toEqual([
    "sell",
  ]);
  expect(selected.state.specialZones!.removedFromGame).toContain(f.target);
  expect(selected.state.runner.credits).toBe(state.runner.credits + 4);
  expect(selected.projection).toMatchObject({
    liquidCreditCost: 0,
    runnerCreditGain: 4,
  });
}, 30000);
