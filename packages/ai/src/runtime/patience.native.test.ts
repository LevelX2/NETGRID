import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  encounterIce,
  finishPatienceRun,
  nextPatienceTurn,
  patienceRunnerDeck,
  patienceSetup,
} from "../../../engine/src/test-fixtures/patience-fixture";
import { runnerEncounterPaymentForAction } from "./runner-encounter-credit-budget";
import {
  normalizeRunnerRunPathCreditBudget,
  projectBreakerCreditPayment,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../run-analysis/visible-run-credit-budget";
import type { GameState, VisibleCard, CounterCreditUse } from "@netgrid/shared";
import { spendRunnerEncounterBreakerCost } from "./runner-encounter-credit-budget";

afterEach(resetResidentPlanPortfolioMemory);
function inputFor(s: GameState) {
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: patienceRunnerDeck.id,
      side: "runner",
      cards: patienceRunnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}

it.each([true, false])(
  "native run owner respects exact Stealth funding (funded=%s)",
  (funded) => {
    const f = patienceSetup(449, true);
    let s = nextPatienceTurn(f.state);
    s.cardInstances[f.cloak!]!.counters = { bit: funded ? 1 : 0 };
    s.runner.credits = funded ? 0 : 20;
    const before = structuredClone(s);
    s = encounterIce(s, "hq", 449);
    const input = inputFor(s);
    const own = input.playerView.own.rig!.find(
      (c) => c.instanceId === f.patience,
    )!;
    expect(
      own.counterDisplays?.find((d) => d.creditPool)?.creditPool,
    ).toMatchObject({ requireSelfBreakerForIcebreakerUse: true });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(funded ? "break_subroutine" : "continue_run");
    if (funded) {
      expect(action.source).toBe(f.patience);
      expect(runnerEncounterPaymentForAction(input, action)).toMatchObject({
        affordable: true,
        cashCost: 0,
        restrictedSpent: 2,
      });
    }
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: { actionId: action.actionId, stateVersion: s.stateVersion },
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedStep,
    ).toBeDefined();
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
    if (funded) {
      expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
      expect(s.runner.credits).toBe(0);
      expect(s.cardInstances[f.patience]?.counters?.bit ?? 0).toBe(0);
      s = finishPatienceRun(s);
      expect(s.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
      expect(s.cardInstances[f.patience]?.counters?.bit).toBe(1);
    } else {
      expect(s.run).toBeUndefined();
      expect(s.runner.credits).toBe(20);
      expect(s.cardInstances[f.patience]?.counters?.bit).toBe(1);
    }
    expect(validateGameState(s).ok).toBe(true);
    const replay = replayEvents(
      before,
      s.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(s));
  },
);

it("path funding excludes another copy's private credits and never borrows the deferred refund", () => {
  const f = patienceSetup(449, true);
  let s = nextPatienceTurn(f.state);
  s.cardInstances[f.cloak!]!.counters = { bit: 0 };
  s = encounterIce(s, "hq", 449);
  const input = inputFor(s);
  const budget = normalizeRunnerRunPathCreditBudget(
    runnerRunPathCreditBudgetWithVisiblePools(50, input.playerView.own.rig!),
  );
  const assessment = {
    cost: 2,
    breakerInstanceId: f.patience,
    breakerDefinitionId: 1041,
    breakerSubtypes: ["icebreaker", "stealth"],
    endingStrength: 0,
    carriesStrengthAcrossIce: false,
    strengthGainAfterEncounter: 0,
  };
  expect(projectBreakerCreditPayment(budget, assessment).affordable).toBe(
    false,
  );
  expect(
    projectBreakerCreditPayment(budget, { ...assessment, cost: 1 }).affordable,
  ).toBe(true);
  expect(
    projectBreakerCreditPayment(budget, {
      ...assessment,
      cost: 1,
      breakerInstanceId: "another-copy",
    }).affordable,
  ).toBe(false);
  expect(
    getLegalActions(s, "runner").some(
      (a) => a.type === "break_subroutine" && a.source === f.patience,
    ),
  ).toBe(false);
});

it.each([
  ["using_icebreaker_during_run", ["icebreaker", "noisy"], true],
  ["using_icebreaker_during_run_non_noisy", ["icebreaker", "noisy"], false],
  ["using_killer_during_run", ["icebreaker", "killer"], true],
  ["using_killer_during_run", ["icebreaker"], false],
  [
    ["using_icebreaker_during_run_non_noisy", "using_killer_during_run"],
    ["icebreaker", "noisy", "killer"],
    true,
  ],
  [
    ["using_icebreaker_during_run_non_noisy", "using_killer_during_run"],
    ["icebreaker", "noisy"],
    false,
  ],
] as [CounterCreditUse | CounterCreditUse[], string[], boolean][])(
  "shared budgets preserve independent source use %s for %s",
  (use, subtypes, allowed) => {
    const f = patienceSetup();
    const input = inputFor(encounterIce(f.state, "hq", 449));
    const card = input.playerView.own.rig!.find(
      (c) => c.instanceId === f.patience,
    )!;
    // Parameter fixture: source binding and allowed use are independent of printed Patience.
    const source: VisibleCard = {
      ...card,
      subtypes: [...subtypes, "stealth"],
      counterDisplays: [
        {
          id: "parameter-reserve",
          counterType: "bit",
          displayKind: "restricted_pool",
          label: "Credits",
          ariaLabel: "2 Credits",
          amount: 2,
          creditPool: {
            kind: "restricted_credit",
            uses: Array.isArray(use) ? use : [use],
            requireSelfBreakerForIcebreakerUse: true,
          },
        },
      ],
    };
    input.playerView.own.rig = [source];
    const budget = normalizeRunnerRunPathCreditBudget(
      runnerRunPathCreditBudgetWithVisiblePools(50, [source]),
    );
    const assessment = {
      cost: 2,
      breakerInstanceId: source.instanceId,
      breakerDefinitionId: 1041,
      breakerSubtypes: subtypes,
      endingStrength: 0,
      carriesStrengthAcrossIce: false,
      strengthGainAfterEncounter: 0,
    };
    expect(projectBreakerCreditPayment(budget, assessment).affordable).toBe(
      allowed,
    );
    expect(
      projectBreakerCreditPayment(budget, {
        ...assessment,
        breakerInstanceId: "other",
      }).affordable,
    ).toBe(false);
    expect(
      spendRunnerEncounterBreakerCost({
        input,
        breakerId: source.instanceId,
        cost: 2,
        budget,
      }),
    ).toMatchObject({
      affordable: allowed,
      cashCost: 0,
      creditsAfterPayment: 50,
    });
    expect(
      projectBreakerCreditPayment(budget, {
        ...assessment,
        breakerDefinitionId: 591,
      }),
    ).toMatchObject({ affordable: true, cashSpent: allowed ? 0 : 2 });
    source.definitionId = 591;
    expect(
      spendRunnerEncounterBreakerCost({
        input,
        breakerId: source.instanceId,
        cost: 2,
        budget,
      }),
    ).toMatchObject({ affordable: true, cashCost: allowed ? 0 : 2 });
  },
);
