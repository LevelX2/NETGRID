import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  encounterIce,
  lookingGlassSetup,
  lookingGlassRunnerDeck,
  finishRun,
} from "../../../engine/src/test-fixtures/looking-glass-fixture";
import { runnerRunPathCreditBudgetWithVisiblePools } from "../run-analysis/visible-run-credit-budget";
import {
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  scoreCorpAgendaForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { projectRunnerRigForKnownPath } from "../runner/rig-coverage/projected-rig-path";
import { assessKnownRezzedIcePath } from "../visible-run-analysis";
import { corpVisibleSingleSubroutineIsUnbreakable } from "./corp-score-protection-assessment";

afterEach(resetResidentPlanPortfolioMemory);
function inputFor(s: GameState) {
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: lookingGlassRunnerDeck.id,
      side: "runner",
      cards: lookingGlassRunnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
it.each([3, 5])(
  "native run owner adjusts toward exact strength %s and breaks with Stealth",
  (target) => {
    const f = lookingGlassSetup(target, target === 5);
    if (f.cloak) f.state.cardInstances[f.cloak]!.counters = { bit: 1 };
    f.state.runner.credits = 0;
    let s = encounterIce(f.state, "hq", 449);
    const before = structuredClone(s);
    for (const expected of ["pump_breaker", "break_subroutine"]) {
      const input = inputFor(s);
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(
        action?.type,
        JSON.stringify(decision.decisionDebug?.planFirstDecision),
      ).toBe(expected);
      expect(action.source).toBe(f.glass);
      if (expected === "pump_breaker")
        expect(action.payload?.pumpStrengthAmount).toBe(target === 3 ? -1 : 1);
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "runner.convert_run_window" },
        route: { actionId: action.actionId, stateVersion: s.stateVersion },
      });
      const result = applyAction(s, {
        matchId: s.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: s.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      if (!result.ok) throw Error(result.error.message);
      s = result.state;
    }
    expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(s.runner.credits).toBe(0);
    expect(s.cardInstances[f.glass]?.counters?.bit ?? 0).toBe(0);
    const input = inputFor(s);
    const pool = input.playerView.own
      .rig!.find((c) => c.instanceId === f.glass)!
      .counterDisplays!.find((c) => c.creditPool)!.creditPool!;
    expect(pool.refresh).toMatchObject({
      behavior: "replace_spent_credits",
      pendingReplacement: 2,
    });
    const future = runnerRunPathCreditBudgetWithVisiblePools(
      0,
      input.playerView.own.rig!,
      { creditPoolHorizon: "next_runner_turn" },
    );
    expect(future.stealthCreditsBySourceId?.[f.glass]).toBe(2);
    const missingReceipt = structuredClone(input.playerView.own.rig!);
    delete missingReceipt
      .find((c) => c.instanceId === f.glass)!
      .counterDisplays!.find((c) => c.creditPool)!.creditPool!.refresh!
      .pendingReplacement;
    expect(() =>
      runnerRunPathCreditBudgetWithVisiblePools(0, missingReceipt, {
        creditPoolHorizon: "next_runner_turn",
      }),
    ).toThrow("replacement_receipt");
    s = finishRun(s);
    expect(
      getPlayerView(s, "runner").own.rig!.find((c) => c.instanceId === f.glass)!
        .strength,
    ).toBe(4);
    const result = replayEvents(
      before,
      s.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(result.ok).toBe(true);
    expect(result.actualFinalStateHash).toBe(hashState(s));
  },
);

it("selects the native installation head before a known match-winning remote", () => {
  const f = lookingGlassSetup();
  let s = f.before;
  for (let n = 0; n < 3; n++) {
    scoreRunnerAgendaForTest(s, 588);
    scoreCorpAgendaForTest(s, 588);
  }
  const agenda = putCorpRootInRemote(s, 588);
  s.cardInstances[agenda]!.faceup = true;
  s.cardInstances[agenda]!.counters = { advancement: 2 };
  const hq = s.corp.servers.find((server) => server.id === "hq")!;
  hq.ice = hq.ice.filter((id) => id !== f.ice);
  s.corp.servers.find((server) => server.id === "r1")!.ice.push(f.ice);
  s.cardInstances[f.ice]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "r1",
  };
  s.cardInstances[f.ice]!.rezzed = true;
  s.cardInstances[f.ice]!.faceup = true;
  const input = inputFor(s);
  const target = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === f.glass,
  )!;
  const projection = projectRunnerRigForKnownPath(input, [
    ...input.playerView.own.rig!,
    target,
  ]);
  expect(projection.status).toBe("complete");
  if (projection.status !== "complete") throw Error(projection.reason);
  const path = assessKnownRezzedIcePath(
    projection.input.playerView.servers.find((s) => s.id === "r1")!.ice,
    projection.input.playerView.own.rig!,
    runnerRunPathCreditBudgetWithVisiblePools(
      s.runner.credits - 8,
      projection.input.playerView.own.rig!,
    ),
  );
  expect(path.canReachAccess, JSON.stringify(path)).toBe(true);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(
    action.type,
    JSON.stringify({
      action,
      portfolio: decision.decisionDebug?.planFirstDecision?.portfolio,
      dispositions: decision.decisionDebug?.planFirstDecision?.dispositions,
    }),
  ).toBe("install_card");
  expect(action.source).toBe(f.glass);
  const result = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  s = result.state;
  expect(s.runner.credits).toBe(f.before.runner.credits - 8);
  expect(s.cardInstances[f.glass]!.counters!.bit).toBe(2);
  const followup = inputFor(s);
  const next = chooseAiAction(followup);
  const run = followup.legalActions.find((a) => a.actionId === next.actionId)!;
  expect(run).toMatchObject({ type: "start_run", payload: { serverId: "r1" } });
  const started = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: run.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!started.ok) throw Error(started.error.message);
  s = started.state;
  // Continue the selected native plan to its current encounter and access.
  const execution: string[] = [];
  for (let n = 0; s.run && n < 12; n++) {
    const i = inputFor(s);
    const d = chooseAiAction(i);
    const selected = i.legalActions.find((a) => a.actionId === d.actionId);
    if (!selected) throw Error("Missing current native AI action");
    execution.push(selected.type);
    const r = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: selected.actionId,
      clientKnownStateVersion: s.stateVersion,
      ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    s = r.state;
  }
  expect(
    s.winner,
    JSON.stringify({
      execution,
      agendaPoints: getPlayerView(s, "runner").own.agendaPoints,
      run: s.run?.phase,
    }),
  ).toBe("runner");
});

it.each(["version", "price", "source", "options"] as const)(
  "rejects an unbound installation quote: %s",
  (kind) => {
    const f = lookingGlassSetup();
    const input = inputFor(f.before);
    const a = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === f.glass,
    )!;
    const q = a.runnerInitialPoolInstallQuote!;
    if (kind === "version") q.stateVersion--;
    if (kind === "price") q.costs = [{ credits: 0 }];
    if (kind === "source") q.targetCardInstanceId = "other";
    if (kind === "options") q.options = { ...q.options, hostOnCardId: "other" };
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "engine_quote_contract_failed",
    );
  },
);

it("does not invent an initial pool from a missing or incomplete installation quote", () => {
  const f = lookingGlassSetup();
  const input = inputFor(f.before);
  const a = input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.glass,
  )!;
  delete a.runnerInitialPoolInstallQuote;
  const card = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === f.glass,
  )!;
  expect(
    projectRunnerRigForKnownPath(input, [...input.playerView.own.rig!, card]),
  ).toEqual({
    status: "unknown",
    reason: "unbound_initial_pool_installation",
  });
});

it.each([3, 4, 5])(
  "Corp's forced-effect proof respects exact strength %s and both adjustment directions",
  (target) => {
    const f = lookingGlassSetup(target);
    f.state.runner.credits = 0;
    const input = inputFor(encounterIce(f.state, "hq", 449));
    const ice = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
    expect(
      corpVisibleSingleSubroutineIsUnbreakable({
        ice,
        runnerRig: input.playerView.own.rig!,
        runnerCredits: 0,
      }),
    ).toBe(target === 5);
  },
);

it("does not use ordinary cash to promise an unfunded strength increase and break", () => {
  const f = lookingGlassSetup(5);
  const s = encounterIce(f.state, "hq", 449);
  const input = inputFor(s);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("continue_run");
  const result = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.state.run).toBeUndefined();
    expect(result.state.cardInstances[f.glass]!.counters!.bit).toBe(2);
  }
});
