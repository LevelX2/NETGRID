import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "../../corp/defense/maintenance-preparation";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  emptyRunnerGripForTest,
  installRunnerProgramForTest,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import * as registry from "../../../../engine/src/card-implementations/registry";
import * as printedSubroutines from "../../../../engine/src/ability-engine/printed-subroutine-implementations";

const original = JSON.parse(
  readFileSync(
    new URL("./fixtures/floodgate-entry-budget-257.json", import.meta.url),
    "utf8",
  ),
) as {
  state: GameState;
  actorContext: Parameters<typeof buildAiDecisionInput>[2];
};
afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});
function inspect(state: GameState, context = original.actorContext) {
  const validation = validateGameState(state);
  expect(validation.ok, JSON.stringify(validation)).toBe(true);
  const input = buildAiDecisionInput(state, "corp", context);
  const action = input.legalActions.find(
    (a) =>
      a.type === "rez_card" &&
      state.cardInstances[a.source]?.definitionId === 626,
  )!;
  expect(action).toBeDefined();
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId)!;
  return {
    state,
    input,
    action,
    candidate,
    assessment: assessMaintenancePreparation(input, candidate, [])!
      .futureAssessment,
  };
}
function execute(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}
function choose(p: ReturnType<typeof inspect>, owner: string, type: string) {
  const decision = chooseAiAction(p.input),
    plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe(owner);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: p.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const action = p.input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe(type);
  return action;
}
function income(
  cash = 13,
  alternative = false,
  secondIce = false,
  iceDefinition = 441,
  gripDefinition?: number,
) {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      ...ONR_V1_1_2K_CORP_DECK.cards.filter(
        (c) => ![626, 538, iceDefinition].includes(c.id),
      ),
      { id: 626, quantity: 1 },
      { id: 538, quantity: 1 },
      { id: iceDefinition, quantity: 2 },
    ],
  };
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
        (c) => ![137, 139, 186, 218, 283, gripDefinition].includes(c.id),
      ),
      { id: 137, quantity: 1 },
      { id: 139, quantity: 1 },
      { id: 186, quantity: 1 },
      { id: 218, quantity: 1 },
      { id: 283, quantity: 1 },
      ...(gripDefinition === undefined
        ? []
        : [{ id: gripDefinition, quantity: 1 }]),
    ],
  };
  let state = createGameAfterSetup({
    seed: `entry-${cash}-${alternative}-${secondIce}`,
    corpDeck,
    runnerDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 40;
  state.corp.clicks = 10;
  state.runner.credits = cash;
  const source = moveCorpCardToHq(state, 626),
    target = moveCorpCardToHq(state, 538);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === target &&
      a.payload?.serverId === "new_remote",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === target,
  );
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "r1",
  );
  keepOnlyCorpHqCards(state, []);
  const ice = putCorpIceOnServer(state, "r1", iceDefinition);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  if (secondIce) {
    const next = putCorpIceCopyOnServer(state, "r1", iceDefinition);
    state.cardInstances[next]!.rezzed = true;
    state.cardInstances[next]!.faceup = true;
  }
  installRunnerProgramForTest(state, iceDefinition === 441 ? 137 : 139);
  if (alternative) installRunnerProgramForTest(state, 218);
  const quiet = installRunnerProgramForTest(state, 283);
  state.cardInstances[quiet]!.counters = { bit: 0 };
  state.corp.clicks = 0;
  const context = {
    difficulty: "hard" as const,
    decisionId: `entry:${state.stateVersion}`,
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp" as const,
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  };
  return { state, context, source, target, quiet };
}

it("binds the one-sentry model's rez costs and mandatory ETR minimum, retains both pool frames, and completes through the existing owner/route/apply/replay", () => {
  const state = structuredClone(original.state),
    before = hashState(state),
    p = inspect(state);
  expect(state.corp.clicks).toBe(0);
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toEqual(["c2q5"]);
  expect(state.cardInstances.c2q5).toMatchObject({
    definitionId: 441,
    rezzed: true,
  });
  expect(p.input.legalActions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: "rez_card",
        source: "c3va",
        costs: [{ credits: 1 }],
      }),
      expect.objectContaining({
        type: "rez_card",
        source: "c3k5",
        costs: [{ credits: 0 }],
      }),
      expect.objectContaining({ type: "end_turn", costs: [] }),
    ]),
  );
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    schemaVersion: "corp-maintenance-preparation-quote-v6",
    complete: true,
    entryFacts: {
      complete: true,
      runnerHandCount: state.runner.grip.length,
      ice: [
        {
          instanceId: "c2q5",
          breakers: expect.arrayContaining([
            {
              instanceId: publicInstallationOf(state, "cuh"),
              definitionId: 137,
              effectiveStrength: 7,
              subtypes: ["icebreaker", "killer"],
              pumps: [{ creditCost: 1, strengthGain: 1 }],
              breaks: [
                {
                  indexes: [0, 1, 2],
                  creditCost: 6,
                  maximumSubroutinesPerUse: 5,
                },
              ],
            },
          ]),
        },
      ],
    },
  });
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: false,
    currentSetupRejected: true,
    entryStatus: "conditional_model_evaluated",
    entryBudget: {
      complete: true,
      futureRunnerActions: "not_evaluated",
      profiles: [
        {
          frames: [
            { horizon: "current", maximumRemainingNormalCredits: 0 },
            { horizon: "next_runner_turn", maximumRemainingNormalCredits: 2 },
          ],
        },
      ],
    },
  });
  const action = choose(p, "corp.complete_turn", "end_turn");
  expect(action.actionId).toBe(currentOffer(p.input, "end_turn").actionId);
  execute(state, action);
  expect(hashState(state)).toBe(before);
  expect(state.cardInstances.c3va!.rezzed).toBe(false);
  const offer = JSON.stringify(
    buildMatchPlayerOffer(getPlayerView(state, "corp")),
  );
  expect(offer).not.toContain("entryFacts");
  expect(offer).not.toContain("corpMaintenancePreparationQuote");
});
it("finds a real new conditional denial only after entry and pays the exact source rez for known hosted income", () => {
  const f = income(),
    p = inspect(f.state, f.context);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    targets: [
      {
        cardInstanceId: f.target,
        protectedHostedCredits: 12,
        before: { totalCost: 8, canTrash: true },
        after: { totalCost: 11, canTrash: true },
      },
    ],
  });
  expect(p.assessment).toMatchObject({
    productive: true,
    unknown: false,
    entryBudget: {
      complete: true,
      profiles: [
        {
          frames: [
            { maximumRemainingNormalCredits: 7 },
            { maximumRemainingNormalCredits: 9 },
          ],
        },
      ],
    },
  });
  const action = choose(p, "corp.defend_servers", "rez_card");
  expect(action.source).toBe(f.source);
  const next = execute(f.state, action);
  expect(next.corp.credits).toBe(f.state.corp.credits - 1);
  expect(next.cardInstances[f.source]!.rezzed).toBe(true);
});

it("matches the separately named refill frame to an actual paid group break and replay without manufacturing future actions", () => {
  const f = income(),
    initial = structuredClone(f.state),
    p = inspect(f.state, f.context);
  let state = execute(f.state, choose(p, "corp.defend_servers", "rez_card"));
  state = toRunnerTurnFromCorpMain(state);
  expect(state.cardInstances[f.quiet]!.counters?.bit).toBe(2);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  for (let n = 0; n < 8; n++) {
    const breaks = getLegalActions(state, "runner").filter(
      (a) => a.type === "break_subroutine" && a.subroutineIndexes?.length === 3,
    );
    if (breaks.length) break;
    state = apply(state, state.activeSide, (a) => a.type === "continue_run");
  }
  const group = getLegalActions(state, "runner").find(
    (a) => a.type === "break_subroutine" && a.subroutineIndexes?.length === 3,
  )!;
  expect(group).toBeDefined();
  expect(group.subroutineIndexes).toEqual([0, 1, 2]);
  const before = state.runner.credits;
  state = apply(state, "runner", (a) => a.actionId === group.actionId);
  expect(state.runner.credits).toBe(before - 4);
  expect(state.runner.credits).toBe(9);
  expect(state.cardInstances[f.quiet]!.counters?.bit).toBeUndefined();
  expect(
    getPlayerView(state, "corp")
      .opponent.rig!.find((c) => c.instanceId === publicInstallationOf(state, f.quiet))!
      .counterDisplays!.find((d) => d.id === "restricted_pool")!.amount,
  ).toBe(0);
  expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1, 2]);
  expect(p.assessment.entryBudget).toMatchObject({
    profiles: [
      {
        frames: [
          { horizon: "current", maximumRemainingNormalCredits: 7 },
          {
            horizon: "next_runner_turn",
            maximumRemainingNormalCredits: state.runner.credits,
          },
        ],
      },
    ],
  });
  // Bind the post-ICE wallet to a real first matching target access. Other
  // access orders/actions are outside the stated unchanged-cash condition.
  for (
    let n = 0;
    n < 12 && !state.pendingChoice && state.run?.phase !== "access";
    n++
  )
    state = apply(state, state.activeSide, (a) => a.type === "continue_run");
  if (state.pendingChoice) {
    const option = state.pendingChoice.options.find(
      (o) => o.id === f.target || o.value === f.target,
    );
    expect(option).toBeDefined();
    state = applyChoice(state, state.pendingChoice.side, option!.id);
  }
  state = apply(state, "runner", (a) => a.type === "access_card");
  expect(state.run?.accessedCardId).toBe(f.target);
  expect(state.runner.credits).toBe(9);
  const matching = buildAiDecisionInput(state, "corp", {
    ...f.context,
    decisionId: `matching:${state.stateVersion}`,
  });
  const decision = chooseAiAction(matching),
    plan = decision.decisionDebug!.planFirstDecision!;
  const maintenance = matching.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
  expect(plan.route).toMatchObject({
    actionId: maintenance.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  expect(maintenance.type).toBe("enter_maintenance");
  state = execute(state, maintenance);
  expect(state.runner.credits).toBe(9);
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "trash_accessed_card",
    ),
  ).toBe(false);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
it("retains a cheaper damage-taking alternative rather than treating one voluntary all-break path as a maximum-cash proof", () => {
  const f = income(13, true),
    p = inspect(f.state, f.context);
  expect(f.state.runner.grip.length).toBeGreaterThanOrEqual(2);
  expect(p.assessment).toMatchObject({
    productive: false,
    currentSetupRejected: true,
    entryBudget: {
      complete: true,
      profiles: [
        {
          frames: [
            { maximumRemainingNormalCredits: 11 },
            { maximumRemainingNormalCredits: 13 },
          ],
        },
      ],
    },
  });
  choose(p, "corp.complete_turn", "end_turn");
});

it.each([8, 9, 10])(
  "retains unknown future receiver value at cash=%s while deferring its closed currently functionless head",
  (cash) => {
    const state = structuredClone(original.state);
    state.runner.credits = cash;
    const p = inspect(state);
    expect(p.assessment).toMatchObject({
      productive: false,
      unknown: true,
      currentSetupRejected: false,
      entryStatus: "conditional_model_evaluated",
      evidenceCode: expect.stringContaining("receiver_valuation_required"),
      entryBudget: {
        complete: true,
        profiles: [
          {
            frames: [
              { maximumRemainingNormalCredits: cash - 6 },
              { maximumRemainingNormalCredits: cash - 4 },
            ],
          },
        ],
      },
    });
    expect(
      assessMaintenancePreparation(p.input, p.candidate, [])?.currentHead,
    ).toMatchObject({
      status: "deferred",
      reason: "receiver_current_function_has_no_prerequisites_or_bound_support",
    });
    choose(p, "corp.complete_turn", "end_turn");
  },
);
it("does not include a lethal cheap damage alternative when the public remaining hand is empty", () => {
  const f = income(13, true);
  emptyRunnerGripForTest(f.state);
  const p = inspect(f.state, f.context);
  expect(p.assessment).toMatchObject({
    productive: true,
    entryBudget: {
      complete: true,
      profiles: [
        {
          frames: [
            { maximumRemainingNormalCredits: 7 },
            { maximumRemainingNormalCredits: 9 },
          ],
        },
      ],
    },
  });
});
it("carries one restricted pool through both actual ordered ICE and never converts its remainder into trash money", () => {
  const f = income(13, false, true),
    p = inspect(f.state, f.context);
  expect(p.action.corpMaintenancePreparationQuote?.complete).toBe(true);
  expect(p.assessment).toMatchObject({
    productive: false,
    currentSetupRejected: true,
    entryBudget: {
      complete: true,
      profiles: [
        {
          frames: [
            { maximumRemainingNormalCredits: 1 },
            { maximumRemainingNormalCredits: 3 },
          ],
        },
      ],
    },
  });
});
it.each([7, 18])(
  "rejects already-unpayable and both-payable bounded access at cash=%s",
  (cash) => {
    const f = income(cash),
      p = inspect(f.state, f.context);
    expect(p.assessment).toMatchObject({
      productive: false,
      unknown: false,
      currentSetupRejected: true,
    });
    choose(p, "corp.complete_turn", "end_turn");
  },
);

it("keeps bad-publicity/run-only payment separate from normal trash money", () => {
  const f = income(13);
  f.state.corp.badPublicity = 2;
  const p = inspect(f.state, f.context);
  expect(p.assessment).toMatchObject({
    entryBudget: {
      complete: true,
      profiles: [
        {
          frames: [
            { maximumRemainingNormalCredits: 9 },
            { maximumRemainingNormalCredits: 11 },
          ],
        },
      ],
    },
    productive: false,
    currentSetupRejected: true,
  });
});
it("does not claim absence of a private flatline response from a nonempty public hand", () => {
  const f = income(10, false, false, 490);
  while (f.state.runner.grip.length > 1) {
    const id = f.state.runner.grip.pop()!;
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const p = inspect(f.state, f.context);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryFacts: { complete: true },
  });
  expect(p.assessment).toMatchObject({
    unknown: true,
    currentSetupRejected: false,
    productive: false,
    entryBudget: {
      complete: false,
      reason: "hidden_hand_damage_replacement_not_evaluated",
    },
  });
});
it.each([true, false, undefined])(
  "preserves the native preventable=%s damage contract through Entry DTO, hidden response assessment and actual resolution",
  (preventable) => {
    const printed = printedSubroutines.printedSubroutinesForCardImplementation;
    vi.spyOn(
      printedSubroutines,
      "printedSubroutinesForCardImplementation",
    ).mockImplementation((definition) => {
      const result = printed(definition);
      if (definition.id !== 490) return result;
      return (result ?? definition.subroutines)?.map((subroutine) => {
        if (subroutine.type !== "do_damage") return subroutine;
        const varied = { ...subroutine };
        if (preventable === undefined) delete varied.preventable;
        else varied.preventable = preventable;
        return varied;
      });
    });
    const f = income(10, false, false, 490, 290);
    emptyRunnerGripForTest(f.state);
    const response = moveRunnerCardToGrip(f.state, 290);
    const initial = structuredClone(f.state);
    const p = inspect(f.state, f.context);
    const quote = p.action.corpMaintenancePreparationQuote;
    expect(quote?.complete && quote.entryFacts.complete).toBe(true);
    if (!quote?.complete || !quote.entryFacts.complete)
      throw Error("Missing Entry facts");
    const damages = quote.entryFacts.ice[0]!.runQuote.subroutines.filter(
      (subroutine) => subroutine.type === "do_damage",
    );
    expect(damages).toHaveLength(2);
    for (const subroutine of damages) {
      expect(subroutine.preventable).toBe(preventable);
      expect(Object.hasOwn(subroutine, "preventable")).toBe(
        preventable !== undefined,
      );
    }
    expect(() => buildAiDecisionInputDto(p.input)).not.toThrow();
    expect(p.assessment.entryBudget).toMatchObject(
      preventable === false
        ? { complete: true }
        : {
            complete: false,
            reason: "hidden_hand_damage_replacement_not_evaluated",
          },
    );
    // The opposing input only sees the count, while native execution actually
    // contains the response that the public Entry model must not rule out.
    expect(p.input.playerView.opponent.handCount).toBe(1);
    expect(
      JSON.stringify(p.action.corpMaintenancePreparationQuote),
    ).not.toContain(response);
    let state = toRunnerTurnFromCorpMain(execute(f.state, p.action));
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    for (
      let count = 0;
      count < 8 && state.run?.phase !== "encounter_ice";
      count++
    ) {
      state = apply(
        state,
        state.activeSide,
        (action) =>
          action.type === "continue_run" || action.type === "decline_rez",
      );
    }
    expect(state.run?.phase).toBe("encounter_ice");
    state = apply(state, "runner", (action) => action.type === "continue_run");
    if (preventable === false) {
      expect(state.winner).toBe("corp");
      expect(state.gameEndReason).toBe("flatline");
      expect(state.replacementWindow).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
    } else {
      expect(state.winner).toBeNull();
      expect(state.replacementWindow?.candidates).toContainEqual(
        expect.objectContaining({
          sourceRef: expect.objectContaining({ instanceId: response }),
        }),
      );
      expect(state.pendingChoice).toBeDefined();
    }
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
    expect(validateGameState(state).ok).toBe(true);
  },
);
it("evaluates the formerly unmodeled single fixed-rez family at cash5 without assigning unknown receiver value", () => {
  const old = JSON.parse(
    readFileSync(
      new URL(
        "./fixtures/floodgate-conditional-price-245.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  old.state.runner.credits = 5;
  const p = inspect(old.state, old.actorContext);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryFacts: { complete: true },
  });
  expect(p.assessment).toMatchObject({
    unknown: false,
    productive: false,
    currentSetupRejected: true,
    entryBudget: {
      complete: true,
      profiles: [
        {
          frames: [
            { maximumRemainingNormalCredits: 1 },
            { maximumRemainingNormalCredits: 1 },
          ],
        },
        {
          frames: [
            { maximumRemainingNormalCredits: null },
            { maximumRemainingNormalCredits: null },
          ],
        },
      ],
    },
  });
});
it("keeps current unrezzed facts separate from the newly certified conditional post-rez layer", () => {
  const state = structuredClone(original.state);
  state.cardInstances.c2q5!.rezzed = false;
  state.cardInstances.c2q5!.faceup = false;
  const p = inspect(state);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryFacts: {
      complete: true,
      profiles: [{ kind: "current" }, { kind: "fixed_rez" }],
    },
  });
  expect(
    p.input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
      .effectiveRunQuote,
  ).toBeUndefined();
  expect(p.assessment).toMatchObject({
    unknown: true,
    currentSetupRejected: false,
    productive: false,
  });
});
it("keeps unclassified identity mechanics unavailable", () => {
  const originalRegistry = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) =>
      id === 587
        ? ({
            cardDefinitionId: id,
            lifecycle: {
              on_runner_run_start: [
                {
                  effects: [
                    {
                      kind: "gain_credits",
                      recipient: "controller",
                      amount: 3,
                      visibility: "public",
                    },
                  ],
                },
              ],
            },
          } as any)
        : originalRegistry(id),
  );
  const p = inspect(structuredClone(original.state));
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryFacts: { complete: false, reason: "unsupported_entry_mechanics" },
  });
  expect(p.assessment).toMatchObject({
    unknown: true,
    productive: false,
    currentSetupRejected: false,
  });
});

it("keeps pending counter penalties unavailable and preserves the actual signed visible strength", () => {
  const state = structuredClone(original.state);
  state.cardInstances.cuh!.counters = { breaker_strength_penalty: 10 };
  const p = inspect(state);
  expect(
    p.input.playerView.opponent.rig!.find((c) => c.instanceId === publicInstallationOf(state, "cuh"))!
      .strength,
  ).toBe(-3);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryFacts: { complete: false, reason: "unsupported_breaker_effect" },
  });
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: true,
    currentSetupRejected: false,
  });
});

it("does not certify an identity declaration returned for a different definition", () => {
  const originalRegistry = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => (id === 587 ? { cardDefinitionId: 3 } : originalRegistry(id)),
  );
  const p = inspect(structuredClone(original.state));
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryFacts: { complete: false, reason: "unsupported_entry_mechanics" },
  });
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: true,
    currentSetupRejected: false,
  });
});

it.each(["run_lock", "run_start_counter"] as const)(
  "keeps normative %s effects outside the static model",
  (kind) => {
    const state = structuredClone(original.state);
    if (kind === "run_lock") state.runnerTurnFlags!.runLockActionsPending = 1;
    else
      state.cardInstances[state.runner.identity]!.counters = { baskerville: 1 };
    const p = inspect(state);
    expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
      complete: true,
      entryFacts: { complete: false, reason: "unsupported_entry_mechanics" },
    });
    expect(p.assessment).toMatchObject({
      unknown: true,
      currentSetupRejected: false,
      productive: false,
    });
  },
);

it("does not reinterpret an active installed run-start credit effect as harmless payment metadata", () => {
  const originalRegistry = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const implementation = originalRegistry(id);
      return id === 137
        ? ({
            ...implementation!,
            lifecycle: {
              on_runner_run_start: [
                {
                  effects: [
                    {
                      kind: "gain_credits",
                      recipient: "controller",
                      amount: 3,
                      visibility: "public",
                    },
                  ],
                },
              ],
            },
          } as any)
        : implementation;
    },
  );
  const p = inspect(structuredClone(original.state));
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "runner_payment_projection_required",
  });
  expect(p.assessment).toMatchObject({
    unknown: true,
    currentSetupRejected: false,
    productive: false,
  });
});

const driftCases: Array<[string, (q: any) => void, boolean]> = [
  [
    "prevention type",
    (q: any) =>
      (q.entryFacts.ice[0].runQuote.subroutines[0].preventable = "false"),
    true,
  ],
  [
    "prevention on end-the-run",
    (q: any) =>
      (q.entryFacts.ice[0].runQuote.subroutines.find(
        (s: any) => s.type === "end_the_run",
      ).preventable = false),
    true,
  ],
  [
    "prevention drift",
    (q: any) =>
      (q.entryFacts.ice[0].runQuote.subroutines[0].preventable = false),
    false,
  ],
  [
    "omitted prevention drift",
    (q: any) => {
      delete q.entryFacts.ice[0].runQuote.subroutines[0].preventable;
    },
    false,
  ],
  [
    "prepared root",
    (q: any) => q.entryFacts.preparedRootOrder.reverse(),
    false,
  ],
  ["ICE order", (q: any) => (q.entryFacts.ice[0].instanceId = "other"), true],
  [
    "strength",
    (q: any) => {
      q.entryFacts.ice[0].runQuote.effectiveStrength++;
      q.entryFacts.ice[0].runQuote.encounterStrength++;
    },
    false,
  ],
  [
    "routine",
    (q: any) => q.entryFacts.ice[0].runQuote.subroutines[0].amount++,
    false,
  ],
  [
    "breaker cost",
    (q: any) =>
      q.entryFacts.ice[0].breakers.find((b: any) => b.instanceId === publicInstallationOf(original.state, "cuh"))
        .breaks[0].creditCost--,
    false,
  ],
  ["missing breaker", (q: any) => q.entryFacts.ice[0].breakers.pop(), false],
  [
    "pool",
    (q: any) =>
      q.entryFacts.rig.find((c: any) => c.pools.length).pools[0].amount++,
    false,
  ],
  ["hand count", (q: any) => q.entryFacts.runnerHandCount++, false],
  ["host", (q: any) => (q.entryFacts.rig[0].hostedOn = "other-host"), false],
  [
    "encounter reset",
    (q: any) => (q.entryFacts.rig[0].strengthAfterEncounter = 99),
    false,
  ],
  [
    "hosted pool restriction",
    (q: any) =>
      (q.entryFacts.rig.find(
        (c: any) => c.pools.length,
      ).pools[0].requiresHostedBreaker = true),
    true,
  ],
  ["bad publicity", (q: any) => q.entryFacts.badPublicityCredits++, false],
  [
    "identity counter",
    (q: any) => (q.entryFacts.identities.runner.counters.baskerville = 1),
    false,
  ],
  [
    "nested future routine",
    (q: any) =>
      (q.entryFacts.ice[0].runQuote.subroutines[0].unbrokenRunEffect.futureCreditGain = 2),
    true,
  ],
  [
    "nested pump",
    (q: any) =>
      (q.entryFacts.ice[0].breakers[0].pumps[0].futureDuration = "turn"),
    true,
  ],
  [
    "extra horizon",
    (q: any) => (q.entryFacts.futureBudgetHorizon = "unbounded"),
    true,
  ],
  [
    "nonfinite amount",
    (q: any) =>
      (q.entryFacts.rig.find((c: any) => c.pools.length).pools[0].amount =
        Infinity),
    true,
  ],
  ["original action", (q: any) => (q.actionId = "future-action"), true],
  ["state version", (q: any) => q.stateVersion++, true],
  [
    "non-JSON counter record",
    (q: any) => (q.entryFacts.identities.runner.counters = new Date(0)),
    true,
  ],
];
it.each(driftCases)(
  "rejects real packet/Actor drift without a replacement: %s",
  (_name, mutate, dto) => {
    const p = inspect(structuredClone(original.state));
    mutate(p.action.corpMaintenancePreparationQuote);
    expect(() =>
      assessMaintenancePreparation(p.input, p.candidate, []),
    ).toThrow();
    if (dto) expect(() => buildAiDecisionInputDto(p.input)).toThrow();
  },
);
it("binds the actual Actor payment restriction rather than reading an unbound modified pool", () => {
  const p = inspect(structuredClone(original.state));
  const display = p.input.playerView.opponent
    .rig!.flatMap((c) => c.counterDisplays ?? [])
    .find((d) => d.creditPool)!;
  display.creditPool!.requireHostedBreakerForIcebreakerUse = true;
  expect(() => assessMaintenancePreparation(p.input, p.candidate, [])).toThrow(
    "engine_quote_contract_failed",
  );
});
it("keeps genuine concealed resource identities and unknown hands outside the entire future fact packet", () => {
  const f = income();
  let state = toRunnerTurnFromCorpMain(f.state);
  const hidden = moveRunnerCardToGrip(state, 186);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === hidden,
  );
  expect(state.cardInstances[hidden]!.faceup).toBe(false);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice)
    state = applyChoice(
      state,
      state.pendingChoice.side,
      state.pendingChoice.options[0]!.id,
    );
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const a = inspect(state, f.context),
    other = structuredClone(state);
  other.cardInstances[hidden]!.definitionId = 190;
  for (const id of [...other.runner.grip, ...other.runner.stack])
    other.cardInstances[id]!.definitionId = 190;
  const b = inspect(other, f.context);
  expect(a.action.corpMaintenancePreparationQuote).toEqual(
    b.action.corpMaintenancePreparationQuote,
  );
  expect(a.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unproven_runner_visibility",
  });
  for (const side of ["corp", "runner"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(other, side))),
    ).not.toContain("entryFacts");
});
