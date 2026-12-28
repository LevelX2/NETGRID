import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { applyNativeAuditAction as execute } from "../../test-fixtures/runner-plan-audit.test-support";
import { buildAiDecisionInputDto } from "../../input-dto";
import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  DeckDefinition,
  GameState,
} from "@netgrid/shared";
import {
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { currentRunnerDrawTaxQuote } from "../../actions/runner-draw-tax-quote";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerFundingNeedSignal } from "../../plans/runner-funding-contracts";
import { runnerExactFundingRouteContract } from "../../runtime/runner-exact-funding-routes";
import { runnerReserveIncomeAlternativeDispositions } from "./funding-income-alternatives";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function fixture(
  credits: number,
  additionalDefinitionId?: number,
  teamworkCount?: number,
) {
  const definitionId = teamworkCount === undefined ? 1198 : 1211;
  const runnerDeck: DeckDefinition = {
    id: `rip-income-native-${definitionId}`,
    name: "Current income with a legal competitor",
    side: "runner",
    identity: 587,
    cards: [
      { id: definitionId, quantity: 1 },
      { id: 309, quantity: additionalDefinitionId === 309 ? 2 : 1 },
      { id: 320, quantity: 10 },
      ...(teamworkCount ? [{ id: 1258, quantity: teamworkCount }] : []),
      ...(additionalDefinitionId !== undefined && additionalDefinitionId !== 309
        ? [{ id: additionalDefinitionId, quantity: 1 }]
        : []),
    ],
  };
  const seed = `rip-income-native-${definitionId}-${credits}${additionalDefinitionId === undefined ? "" : `-${additionalDefinitionId}`}`;
  let state = createGameAfterSetup({
    matchId: seed,
    seed,
    runnerDeck,
    corpDeck: {
      id: "rip-income-blocked-centrals",
      name: "Blocked central controls",
      side: "corp",
      identity: 3,
      cards: [
        { id: 491, quantity: 3 },
        { id: 405, quantity: 8 },
      ],
    },
  });
  matches.add(state.matchId);
  state = execute(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state.corp.credits = 20;
  const iceIds = new Set(
    Object.values(state.cardInstances)
      .filter((card) => card.definitionId === 491)
      .map((card) => card.instanceId),
  );
  for (const id of iceIds) {
    state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
    if (!state.corp.hq.includes(id)) state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  for (const server of ["hq", "rd", "archives"] as const) {
    const install = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        iceIds.has(a.source) &&
        a.payload?.serverId === server,
    )!;
    state = execute(state, install);
    state.cardInstances[install.source]!.rezzed = true;
    state.cardInstances[install.source]!.faceup = true;
  }
  state = toRunnerTurnFromCorpMain(state);
  if (teamworkCount) {
    state.runner.credits = 20;
    for (let i = 0; i < teamworkCount; i++) {
      const resource = moveRunnerCardCopyToGrip(state, 1258);
      state = execute(
        state,
        getLegalActions(state, "runner").find(
          (a) => a.type === "install_card" && a.source === resource,
        )!,
      );
    }
  }
  const all = [...state.runner.grip, ...state.runner.stack];
  const source = all.find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  )!;
  const competitor = all.find(
    (id) => state.cardInstances[id]!.definitionId === 309,
  )!;
  const additional =
    additionalDefinitionId === undefined
      ? undefined
      : all.find(
          (id) =>
            id !== competitor &&
            state.cardInstances[id]!.definitionId === additionalDefinitionId,
        )!;
  const filler = all
    .filter((id) => state.cardInstances[id]!.definitionId === 320)
    .slice(0, additional ? 2 : 3);
  state.runner.grip = [
    source,
    competitor,
    ...(additional ? [additional] : []),
    ...filler,
  ];
  state.runner.stack = all.filter((id) => !state.runner.grip.includes(id));
  for (const id of all)
    state.cardInstances[id]!.zone = {
      side: "runner",
      zone: state.runner.grip.includes(id) ? "grip" : "stack",
    };
  state.runner.credits = credits;
  state.runner.clicks = 2;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = (current = state) =>
    buildAiDecisionInput(current, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: seed,
        side: "runner",
        cards: runnerDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
  return { state, source, competitor, additional, input };
}

function inspect(f: ReturnType<typeof fixture>, state = f.state) {
  const input = f.input(state);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  return { input, candidates };
}

function reserveNeed(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  targetCredits: number,
): Extract<RunnerFundingNeedSignal, { kind: "portfolio_reserve" }> {
  return {
    kind: "portfolio_reserve",
    needId: "runner-portfolio-credit-reserve",
    currentCreditsAtRevalidation: input.playerView.own.credits,
    targetCredits,
    gap: targetCredits - input.playerView.own.credits,
    priorityClass: "P6",
    revalidation: {
      stateVersion: input.playerView.stateVersion,
      status: "portfolio_reserve_open",
    },
    evidenceCode: "runner_finite_portfolio_credit_reserve",
    ...runnerExactFundingRouteContract(input, candidates, {
      demandId: "runner-portfolio-credit-reserve",
      sourcePlanId: "runner.economy:runner-portfolio-credit-reserve",
      purpose: "phase_reserve",
      priority: "phase_reserve",
      hardness: "soft",
      deadline: "end_of_current_turn",
      targetCredits,
      remainingClicks: input.playerView.own.clicks,
      allowIncrementalProgress: false,
      requiredEndTurnHandBuffer: 3,
      reserveDevelopment: { minimumHandBuffer: 3 },
    }),
  };
}

it.each([
  { credits: 2, chosen: 1198, gain: 6 },
  { credits: 3, chosen: 309, gain: 3 },
])(
  "chooses the actual stronger income at $credits credits while keeping both events legal",
  ({ credits, chosen, gain }) => {
    const f = fixture(credits);
    const { input, candidates } = inspect(f);
    const charity = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.source,
    )!;
    const competitor = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.competitor,
    )!;
    expect(charity).toBeDefined();
    expect(competitor).toBeDefined();
    expect(
      candidates.find((candidate) => candidate.actionId === charity.actionId)
        ?.economyProjection,
    ).toMatchObject({
      kind: "immediate_liquid",
      reliability: "guaranteed",
      netLiquidCreditGain: credits <= 2 ? 6 : 2,
    });
    expect(currentRunnerDrawTaxQuote(input, charity)).toMatchObject({
      complete: true,
      projectedCreditsGained: credits <= 2 ? 6 : 2,
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (candidate) => candidate.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("play_event");
    expect(f.state.cardInstances[action.source]!.definitionId).toBe(chosen);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.economy");
    expect(plan.selectedPlan?.dedupeKey).toBe(
      "runner-portfolio-credit-reserve",
    );
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (instance) => instance.instanceId === plan.rootPlanInstanceId,
      )?.moduleState,
    ).toMatchObject({
      kind: "economy",
      need: {
        kind: "portfolio_reserve",
        routeActionIds: [action.actionId],
        routeAssessment: {
          stateVersion: f.state.stateVersion,
          firstStepActionId: action.actionId,
        },
      },
    });
    expect(plan.dispositions).toContainEqual(
      expect.objectContaining({
        actionId: chosen === 1198 ? competitor.actionId : charity.actionId,
        ownerModuleId: "runner.economy",
        disposition: "explicitly_nonproductive",
        evidenceCode: `runner_income_alternative_covered_by_reserve_head:${action.actionId}`,
      }),
    );
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const after = execute(f.state, action);
    expect(after.runner).toMatchObject({ credits: credits + gain, clicks: 1 });
    expect(after.runner.heap).toContain(action.source);
  },
);

it("groups interchangeable income copies for one decision and leaves the other copy playable", () => {
  const f = fixture(3, 309);
  const input = f.input();
  const alternatives = input.legalActions.filter(
    (action) =>
      action.type === "play_event" &&
      [f.competitor, f.additional].includes(action.source),
  );
  expect(alternatives).toHaveLength(2);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = alternatives.find(
    (entry) => entry.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("runner.economy");
  expect(plan.priority?.effectiveClass).toBe("P6");
  expect(plan.rootPlanInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: plan.rootPlanInstanceId,
  });
  const other = alternatives.find(
    (entry) => entry.actionId !== action.actionId,
  )!;
  expect(plan.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: other.actionId,
      ownerModuleId: "runner.economy",
      disposition: "explicitly_nonproductive",
      evidenceCode: `runner_income_alternative_covered_by_reserve_head:${action.actionId}`,
    }),
  );
  const after = execute(f.state, action);
  expect(after.runner).toMatchObject({ credits: 6, clicks: 1 });
  expect(after.runner.grip).toContain(other.source);
  expect(after.runner.heap.filter((id) => id === action.source)).toHaveLength(
    1,
  );
  const remaining = getLegalActions(after, "runner").filter(
    (a) =>
      a.type === "play_event" &&
      [other.source, action.source].includes(a.source),
  );
  expect(remaining.map((a) => a.source)).toEqual([other.source]);
  const spent = execute(after, remaining[0]!);
  expect(spent.runner).toMatchObject({ credits: 9, clicks: 0 });
  for (const id of [action.source, other.source]) {
    expect(spent.runner.heap.filter((card) => card === id)).toHaveLength(1);
  }
});

it("does not equate an independent draw benefit with a weaker pure-income alternative", () => {
  const f = fixture(3, 182);
  const { input, candidates } = inspect(f);
  const need = reserveNeed(input, candidates, 6);
  const selected = input.legalActions.find(
    (action) => action.actionId === need.routeActionIds[0],
  )!;
  expect(selected.source).toBe(f.competitor);
  const drawIncome = input.legalActions.find(
    (action) => action.type === "play_event" && action.source === f.additional,
  )!;
  const dispositions = runnerReserveIncomeAlternativeDispositions({
    input,
    candidates,
    fundingNeeds: [need],
    independentlyOwnedActionIds: new Set(need.routeActionIds),
  });
  expect(
    dispositions.some((entry) => entry.actionId === drawIncome.actionId),
  ).toBe(false);
  expect(
    dispositions.some(
      (entry) =>
        entry.actionId ===
        input.legalActions.find((action) => action.source === f.source)
          ?.actionId,
    ),
  ).toBe(true);
  const planning =
    chooseAiAction(input).decisionDebug!.planFirstDecision!.turnPlanning!;
  for (const [offer, owner] of [
    [selected, "runner.economy"],
    [drawIncome, "runner.develop_board_and_hand"],
  ] as const) {
    const heads = planning.heads.filter(
      (head) => head.actionId === offer.actionId,
    );
    expect(heads.map((head) => head.moduleId)).toEqual([owner]);
    expect(planning.consideredLines).toContainEqual(
      expect.objectContaining({
        firstActionId: offer.actionId,
        rootPlanInstanceId: heads[0]!.rootPlanInstanceId,
      }),
    );
  }
  // Controlled native continuation verifies the collateral that prevents equivalence.
  const after = execute(f.state, drawIncome);
  expect(after.runner).toMatchObject({ credits: 5, clicks: 1 });
  expect(after.runner.grip).toHaveLength(f.state.runner.grip.length);
});

it("keeps a cheaper current income distinct from a larger payout with a five-credit upfront cost", () => {
  const f = fixture(5);
  const { input, candidates } = inspect(f);
  const need = reserveNeed(input, candidates, 9);
  const selected = input.legalActions.find(
    (action) => action.actionId === need.routeActionIds[0],
  )!;
  expect(f.state.cardInstances[selected.source]!.definitionId).toBe(320);
  expect(selected.costs).toEqual([{ clicks: 1, credits: 5 }]);
  const cheaper = input.legalActions.find(
    (action) => action.type === "play_event" && action.source === f.competitor,
  )!;
  const dispositions = runnerReserveIncomeAlternativeDispositions({
    input,
    candidates,
    fundingNeeds: [need],
    independentlyOwnedActionIds: new Set(need.routeActionIds),
  });
  expect(
    dispositions.some((entry) => entry.actionId === cheaper.actionId),
  ).toBe(false);
  const after = execute(f.state, selected);
  expect(after.runner).toMatchObject({ credits: 9, clicks: 1 });
});

it("requires a current bound reserve head and preserves an independently owned alternative", () => {
  const f = fixture(3);
  const { input, candidates } = inspect(f);
  const need = reserveNeed(input, candidates, 6);
  const weaker = input.legalActions.find(
    (action) => action.type === "play_event" && action.source === f.source,
  )!;
  const params = {
    input,
    candidates,
    fundingNeeds: [need],
    independentlyOwnedActionIds: new Set<string>(),
  };
  expect(runnerReserveIncomeAlternativeDispositions(params)).toContainEqual(
    expect.objectContaining({ actionId: weaker.actionId }),
  );
  expect(
    runnerReserveIncomeAlternativeDispositions({ ...params, fundingNeeds: [] }),
  ).toEqual([]);
  const stale = structuredClone(need);
  stale.revalidation.stateVersion -= 1;
  expect(
    runnerReserveIncomeAlternativeDispositions({
      ...params,
      fundingNeeds: [stale],
    }),
  ).toEqual([]);
  const unoffered = structuredClone(input);
  unoffered.legalActions = unoffered.legalActions.filter(
    (action) => action.actionId !== need.routeActionIds[0],
  );
  expect(
    runnerReserveIncomeAlternativeDispositions({ ...params, input: unoffered }),
  ).toEqual([]);
  expect(
    runnerReserveIncomeAlternativeDispositions({
      ...params,
      independentlyOwnedActionIds: new Set([weaker.actionId]),
    }),
  ).toEqual([]);
});

it("rejects a missing quote or a payout that disagrees with the current offer", () => {
  const f = fixture(2);
  const input = f.input();
  const action = input.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.source,
  )!;
  expect(currentRunnerDrawTaxQuote(input, action)).toMatchObject({
    complete: true,
    projectedCreditsGained: 6,
  });
  const missing = { ...action };
  delete missing.runnerDrawTaxQuote;
  expect(() => currentRunnerDrawTaxQuote(input, missing)).toThrow(
    PlanResolutionFailure,
  );
  const mismatch = {
    ...action,
    payload: { ...action.payload, gainCreditsAmount: 2 },
  };
  expect(() => currentRunnerDrawTaxQuote(input, mismatch)).toThrow(
    PlanResolutionFailure,
  );
});

it("rejects the stale six-credit quote after gaining one credit and replans for three over two", () => {
  const f = fixture(2);
  const input = f.input();
  const first = chooseAiAction(input);
  expect(first).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const retained = input.legalActions.find(
    (a) => a.actionId === first.actionId,
  )!;
  expect(retained.source).toBe(f.source);
  expect(currentRunnerDrawTaxQuote(input, retained)).toMatchObject({
    complete: true,
    projectedCreditsGained: 6,
  });

  // Deliberately take the basic credit, then replan with the existing portfolio.
  const changed = execute(
    f.state,
    input.legalActions.find((a) => a.type === "gain_credit")!,
  );
  expect(changed.runner).toMatchObject({ credits: 3, clicks: 1 });
  const current = f.input(changed);
  expect(() => currentRunnerDrawTaxQuote(current, retained)).toThrow(
    PlanResolutionFailure,
  );
  const fresh = current.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.source,
  )!;
  expect(currentRunnerDrawTaxQuote(current, fresh)).toMatchObject({
    complete: true,
    creditsBeforeAction: 3,
    projectedCreditsGained: 2,
  });
  const decision = chooseAiAction(current);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const chosen = current.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(chosen).toMatchObject({ type: "play_event", source: f.competitor });
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.economy" },
    route: { actionId: chosen.actionId, stateVersion: changed.stateVersion },
  });
  const after = execute(changed, chosen);
  expect(after.runner).toMatchObject({ credits: 6, clicks: 0 });
  expect(after.runner.grip).toContain(retained.source);
});

it.each([1, 4])(
  "evaluates Teamwork exactly at %i installed Cyberpunks against a legal three-credit event",
  (count) => {
    const f = fixture(2, undefined, count);
    const { input, candidates } = inspect(f);
    const teamwork = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.source,
    )!;
    const alternative = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.competitor,
    )!;
    expect(currentRunnerDrawTaxQuote(input, teamwork)).toMatchObject({
      complete: true,
      projectedCreditsGained: count,
    });
    expect(
      candidates.find((c) => c.actionId === teamwork.actionId)
        ?.economyProjection,
    ).toMatchObject({ kind: "immediate_liquid", netLiquidCreditGain: count });
    const decision = chooseAiAction(input);
    const chosen = count > 3 ? teamwork : alternative;
    expect(decision).toMatchObject({
      actionId: chosen.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.economy" },
      route: { actionId: chosen.actionId, stateVersion: f.state.stateVersion },
    });
    const result = execute(f.state, chosen);
    expect(result.runner.credits).toBe(2 + Math.max(3, count));
  },
);

it.each([
  { variableInHeap: true, handSize: 4 },
  { variableInHeap: false, handSize: 4 },
  { variableInHeap: true, handSize: 3 },
])(
  "respects the last-click hand floor with $handSize cards and variable payout in heap=$variableInHeap",
  ({ variableInHeap, handSize }) => {
    const f = fixture(3, 1300);
    const { state } = f;
    RealEngineFixtureBuilder.forState(state).withRunnerResourceInstalled(1300);
    const top = variableInHeap ? f.source : f.competitor;
    const hand = variableInHeap ? f.competitor : f.source;
    state.runner.grip = state.runner.grip.filter((id) => id !== top);
    state.runner.heap.push(top);
    state.cardInstances[top]!.zone = { side: "runner", zone: "heap" };
    state.cardInstances[top]!.faceup = true;
    if (handSize === 4) {
      const spare = state.runner.stack.shift()!;
      state.runner.grip.push(spare);
      state.cardInstances[spare]!.zone = { side: "runner", zone: "grip" };
    }
    expect(state.runner.grip).toHaveLength(handSize);
    state.runner.clicks = 1;
    expect(validateGameState(state).ok).toBe(true);
    const raw = f.input();
    const input = { ...raw, ...buildAiDecisionInputDto(raw) };
    const decision = chooseAiAction(input);
    const planning = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
    if (handSize === 3) {
      const chosen = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(chosen).toMatchObject({ type: "play_event", source: top });
    }
    for (const id of [top, hand]) {
      const offer = input.legalActions.find(
        (a) => a.type === "play_event" && a.source === id,
      )!;
      expect(offer).toBeDefined();
      const admitted = id === top || handSize > 3;
      const heads = planning.heads.filter((h) => h.actionId === offer.actionId);
      expect(heads).toHaveLength(admitted ? 1 : 0);
      expect(
        planning.consideredLines!.some(
          (line) => line.firstActionId === offer.actionId,
        ),
      ).toBe(admitted);
      const after = execute(state, offer);
      expect(after.runner.credits).toBe(id === f.source ? 5 : 6);
      expect(after.runner.grip).toHaveLength(
        id === top ? handSize : handSize - 1,
      );
      expect(after.runner.clicks).toBe(0);
      expect(after.runner.heap.includes(top)).toBe(id !== top);
      if (id === top && variableInHeap) {
        expect(currentRunnerDrawTaxQuote(input, offer)).toMatchObject({
          complete: true,
          projectedCreditsGained: 2,
        });
        expect(() =>
          currentRunnerDrawTaxQuote(input, {
            ...offer,
            payload: { ...offer.payload, runnerHeapTopPlayGrantSourceId: hand },
          }),
        ).toThrow(PlanResolutionFailure);
      }
    }
  },
);
