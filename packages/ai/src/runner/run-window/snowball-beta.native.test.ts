import { afterEach, expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import {
  fixture,
  begin,
  endRun,
  replay,
  strength,
  breakOne,
  apply,
  offer,
} from "../../../../engine/src/test-fixtures/snowball-beta-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerEncounterPaymentForAction } from "../../runtime/runner-encounter-credit-budget";
import {
  runnerRunPathCreditBudgetWithVisiblePools,
  normalizeRunnerRunPathCreditBudget,
  projectBreakerCreditPayment,
} from "../../run-analysis/visible-run-credit-budget";
import type { GameState } from "@netgrid/shared";
import {
  patienceCorpDeck,
  patienceRunnerDeck,
} from "../../../../engine/src/test-fixtures/patience-fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  scoreCorpAgendaForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);

function inputFor(s: GameState) {
  const counts = new Map<number, number>();
  for (const c of Object.values(s.cardInstances))
    if (c.owner === "runner" && c.instanceId !== s.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    eventTail: s.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "snowball-beta-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  return Object.assign(input, buildAiDecisionInputDto(input));
}

it("chooses native pump and breaks through the run owner, spends Stealth and reaches the single run-end reward", () => {
  const f = fixture({ strength: 1 });
  let s = begin(f.state);
  const observed: string[] = [];
  for (
    let n = 0;
    n < 4 && (s.run?.brokenSubroutineIndexes.length ?? 0) < 2;
    n++
  ) {
    const input = inputFor(s);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const a = getLegalActions(s, "runner").find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(a, JSON.stringify(decision.decisionDebug)).toBeDefined();
    expect(
      ["pump_breaker", "break_subroutine"],
      JSON.stringify(decision.decisionDebug),
    ).toContain(a.type);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: { actionId: a.actionId, stateVersion: s.stateVersion },
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedStep,
    ).toBeDefined();
    const payment = runnerEncounterPaymentForAction(input, a);
    expect(payment.affordable).toBe(true);
    expect(payment.cashCost).toBe(0);
    expect(payment.restrictedSpent).toBe(1);
    observed.push(a.type);
    const result = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: s.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) throw Error("native failed");
    s = result.state;
  }
  expect(observed).toEqual([
    "pump_breaker",
    "break_subroutine",
    "break_subroutine",
  ]);
  expect(strength(s, f.breaker)).toBe(3);
  s = endRun(s);
  expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
  expect(s.runner.credits).toBe(f.before.runner.credits);
  replay(f.before, s);
});

it("retains a natively earned self-only reserve through DTO and rejects funding another copy or ordinary cash in current and path budgets", () => {
  const f = fixture({ copies: 2 });
  let s = breakOne(begin(f.state), f.breaker, 0);
  s = apply(s, offer(s, "continue_run"));
  expect(s.cardInstances[f.breaker]!.counters?.bit).toBe(1);
  s.runner.clicks = 1;
  s.cardInstances[f.cloaks[0]!]!.counters = {};
  s = begin(s);
  const input = buildAiDecisionInputDto(inputFor(s));
  expect(
    input.playerView.own.rig!.find((c) => c.instanceId === f.breaker)!
      .counterDisplays,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        creditPool: expect.objectContaining({
          requireSelfBreakerForIcebreakerUse: true,
        }),
      }),
    ]),
  );
  const a = offer(
    s,
    "break_subroutine",
    (a) => a.payload?.breakerId === f.breaker,
  );
  expect(runnerEncounterPaymentForAction(input, a)).toMatchObject({
    affordable: true,
    cashCost: 0,
    restrictedSpent: 1,
  });
  const budget = normalizeRunnerRunPathCreditBudget(
    runnerRunPathCreditBudgetWithVisiblePools(
      s.runner.credits,
      input.playerView.own.rig!,
    ),
  );
  const common = {
    cost: 1,
    breakerDefinitionId: 1044,
    breakerSubtypes: ["icebreaker", "stealth"],
    endingStrength: 1,
    carriesStrengthAcrossIce: true,
    strengthGainAfterEncounter: 1,
  };
  expect(
    projectBreakerCreditPayment(budget, {
      ...common,
      breakerInstanceId: f.breaker,
    }).affordable,
  ).toBe(true);
  expect(
    projectBreakerCreditPayment(budget, {
      ...common,
      breakerInstanceId: f.copies[1]!,
    }).affordable,
  ).toBe(false);
  const before = structuredClone(s);
  const decision = chooseAiAction(inputFor(s));
  const chosen = getLegalActions(s, "runner").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(chosen.type).toBe("break_subroutine");
  expect(chosen.source).toBe(f.breaker);
  s = apply(s, chosen, decision.selectedChoices);
  expect(s.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
  replay(before, s);
});

it("declines an affordable pump when only the later run-end reward could fund the required break", () => {
  const f = fixture({ strength: 1, iceDefinitionId: 449 });
  f.state.cardInstances[f.cloaks[0]!]!.counters = { bit: 1 };
  let s = begin(f.state);
  const input = inputFor(s);
  expect(input.legalActions.some((a) => a.type === "pump_breaker")).toBe(true);
  expect(s.runner.credits).toBeGreaterThan(10);
  const before = structuredClone(s);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("continue_run");
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.convert_run_window" },
    route: { actionId: action.actionId, stateVersion: s.stateVersion },
  });
  s = apply(s, action, decision.selectedChoices);
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[f.cloaks[0]!]!.counters?.bit).toBe(1);
  expect(s.cardInstances[f.breaker]!.counters?.bit ?? 0).toBe(0);
  replay(before, s);
});

it("selects the installation head and executes its funded run through access", () => {
  const f = fixture({
    strength: 1,
    iceDefinitionId: 449,
    corpDeck: patienceCorpDeck,
    runnerDeck: {
      ...patienceRunnerDeck,
      id: "snowball-beta-preparation",
      cards: patienceRunnerDeck.cards.map((c) =>
        c.id === 1041 ? { ...c, id: 1044 } : c,
      ),
    },
  });
  let s = f.state;
  // Controlled preparation position: the external source is installed,
  // the empty breaker is in hand; all subsequent decisions are native.
  removeFromAllZones(s, f.breaker);
  s.runner.grip.push(f.breaker);
  s.cardInstances[f.breaker]!.zone = { side: "runner", zone: "grip" };
  s.runner.clicks = 2;
  s.runner.credits = 10;
  for (let n = 0; n < 3; n++) {
    scoreRunnerAgendaForTest(s, 588);
    scoreCorpAgendaForTest(s, 588);
  }
  const agenda = putCorpRootInRemote(s, 588);
  s.cardInstances[agenda]!.faceup = true;
  s.cardInstances[agenda]!.counters = { advancement: 2 };
  s.corp.servers.find((server) => server.id === "rd")!.ice = s.corp.servers
    .find((server) => server.id === "rd")!
    .ice.filter((id) => id !== f.ice);
  s.corp.servers.find((server) => server.id === "r1")!.ice.push(f.ice);
  s.cardInstances[f.ice]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "r1",
  };
  const before = structuredClone(s);
  const execution: string[] = [];
  for (let n = 0; n < 14 && !s.winner; n++) {
    const input = inputFor(s);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action, JSON.stringify(decision.decisionDebug)).toBeDefined();
    if (n === 0) {
      expect(action.type, JSON.stringify(decision.decisionDebug)).toBe(
        "install_card",
      );
      expect(
        s.cardInstances[action.source!]!.definitionId,
        JSON.stringify({
          action,
          selected: decision.decisionDebug?.planFirstDecision?.selectedPlan,
        }),
      ).toBe(1044);
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedStep,
      ).toBeDefined();
      expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: s.stateVersion,
      });
    }
    if (n === 1)
      expect(action).toMatchObject({
        type: "start_run",
        payload: { serverId: "r1" },
      });
    execution.push(action.type);
    s = apply(s, action, decision.selectedChoices);
    if (n === 0) {
      expect(s.runner.credits).toBe(0);
      expect(s.runner.rig.programs).toContain(action.source);
      expect(s.cardInstances[action.source!]!.counters?.bit ?? 0).toBe(0);
    }
  }
  expect(execution).toEqual(
    expect.arrayContaining([
      "pump_breaker",
      "break_subroutine",
      "steal_agenda",
    ]),
  );
  expect(s.winner).toBe("runner");
  replay(before, s);
});
