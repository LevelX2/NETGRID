import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it, vi } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { GameState, LegalAction, AiDecisionInput } from "@netgrid/shared";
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
import { assessStaticEntryBudget } from "../../run-analysis/static-entry-budget";
import { validMaintenanceEntryFacts } from "../../actions/maintenance-entry-facts";
import * as registry from "../../../../engine/src/card-implementations/registry";

const evidenceDirectory = new URL(
  "../../../../../data/local/c22-maintenance-core/p10-entry-profiles/",
  import.meta.url,
);
mkdirSync(evidenceDirectory, { recursive: true });

const original = JSON.parse(
  readFileSync(
    new URL("./fixtures/floodgate-conditional-price-245.json", import.meta.url),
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
  outerDefinition = 436,
) {
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      ...ONR_V1_1_2K_CORP_DECK.cards.filter(
        (c) => ![626, 538, iceDefinition, outerDefinition].includes(c.id),
      ),
      { id: 626, quantity: 1 },
      { id: 538, quantity: 1 },
      { id: iceDefinition, quantity: 2 },
      { id: outerDefinition, quantity: 1 },
    ],
  };
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
        (c) => ![137, 139, 186, 218, 283].includes(c.id),
      ),
      { id: 137, quantity: 1 },
      { id: 139, quantity: 1 },
      { id: 186, quantity: 1 },
      { id: 218, quantity: 1 },
      { id: 283, quantity: 1 },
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
  const outer = putCorpIceOnServer(state, "r1", outerDefinition);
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
  return { state, context, source, target, quiet, outer, ice };
}

it("binds the controlled model's two fixed profiles with separate current/refill wallets and retains their owners", () => {
  const state = structuredClone(original.state),
    p = inspect(state);
  expect(state.corp.credits).toBe(26);
  expect(state.corp.clicks).toBe(0);
  expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toEqual([
    "c2q5",
    "c2p1",
  ]);
  expect(state.cardInstances.c2q5).toMatchObject({
    definitionId: 441,
    rezzed: true,
  });
  expect(state.cardInstances.c2p1).toMatchObject({
    definitionId: 436,
    rezzed: false,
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
      expect.objectContaining({
        type: "rez_card",
        source: "c3bp",
        costs: [{ credits: 4 }],
      }),
      expect.objectContaining({ type: "end_turn", costs: [] }),
    ]),
  );
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    schemaVersion: "corp-maintenance-preparation-quote-v6",
    complete: true,
    entryFacts: {
      complete: true,
      rezComposition: { status: "independent_fixed_branches" },
      profiles: [
        { kind: "current", additionalRezCredits: 0 },
        { kind: "fixed_rez", additionalRezCredits: 7 },
      ],
    },
  });
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: false,
    currentSetupRejected: true,
    entryBudget: {
      complete: true,
      profiles: [
        {
          kind: "current",
          frames: [
            { horizon: "current", maximumRemainingNormalCredits: 7 },
            { horizon: "next_runner_turn", maximumRemainingNormalCredits: 7 },
          ],
        },
        {
          kind: "fixed_rez",
          frames: [
            { horizon: "current", maximumRemainingNormalCredits: 1 },
            { horizon: "next_runner_turn", maximumRemainingNormalCredits: 1 },
          ],
        },
      ],
    },
    profileAdmissions: [{ status: "funded" }, { status: "funded" }],
  });
  const decision = chooseAiAction(p.input),
    plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    p.input.legalActions.some((a) => a.actionId === decision.actionId),
  ).toBe(true);
  expect(decision.actionId).not.toBe(p.action.actionId);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: 245,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const applied = execute(
    state,
    p.input.legalActions.find((a) => a.actionId === decision.actionId)!,
  );
  writeFileSync(
    new URL("exact245.json", evidenceDirectory),
    JSON.stringify(
      {
        initialHash: hashState(state),
        stateVersion: 245,
        heads: p.input.legalActions.map((a) => ({
          id: a.actionId,
          type: a.type,
          costs: a.costs,
        })),
        quote: p.action.corpMaintenancePreparationQuote,
        assessment: p.assessment,
        selected: {
          actionId: decision.actionId,
          owner: plan.selectedPlan?.moduleId,
          route: plan.route,
          step: plan.selectedStep,
        },
        dispositions: plan.dispositions,
        appliedHash: hashState(applied),
        replayOk: true,
      },
      null,
      2,
    ) + "\n",
  );
});
it("does not erase a real denial profile with another own profile's larger wallet", () => {
  const f = income(19),
    p = inspect(f.state, f.context);
  expect(p.assessment).toMatchObject({
    productive: true,
    unknown: false,
    entryBudget: {
      complete: true,
      profiles: [
        {
          kind: "current",
          frames: [
            { maximumRemainingNormalCredits: 13 },
            { maximumRemainingNormalCredits: 15 },
          ],
        },
        {
          kind: "fixed_rez",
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
  execute(f.state, action);
});

function freshAction(
  state: GameState,
  predicate: (a: LegalAction) => boolean,
  side: "runner" | "corp" = state.activeSide,
) {
  const actions = getLegalActions(state, side),
    action = actions.find(predicate);
  expect(
    action,
    JSON.stringify({
      phase: state.run?.phase,
      timing: state.timingPoint,
      side: state.activeSide,
      offers: actions.map((a) => ({
        type: a.type,
        source: a.source,
        indexes: a.subroutineIndexes,
      })),
    }),
  ).toBeDefined();
  return action!;
}
function step(
  state: GameState,
  predicate: (a: LegalAction) => boolean,
  side: "runner" | "corp" = state.activeSide,
) {
  const a = freshAction(state, predicate, side),
    r = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
function until(state: GameState, predicate: (s: GameState) => boolean) {
  for (let n = 0; n < 18 && !predicate(state); n++)
    state = step(
      state,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  expect(predicate(state)).toBe(true);
  return state;
}
function assertReplay(initial: GameState, state: GameState) {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}
function frames(p: ReturnType<typeof inspect>) {
  expect(p.assessment.entryBudget?.complete).toBe(true);
  const q = p.assessment.entryBudget;
  if (!q?.complete) throw Error("entry incomplete");
  return q.profiles.map((x) =>
    x.frames.map((f) => f.maximumRemainingNormalCredits),
  );
}
function originalRun(rez: boolean, breakBoth = true) {
  const initial = structuredClone(original.state),
    source = "c3va",
    outer = "c2p1",
    inner = "c2q5",
    target = "c3k5";
  // Controlled native continuation: choose the matching receiver first in the
  // initial authored Root order. The separate test above retains physical245
  // byte-for-byte; this fixture does not claim to be its original run history.
  initial.corp.servers.find((s) => s.id === "hq")!.root = [target, source];
  let state = execute(initial, inspect(initial).action);
  state = toRunnerTurnFromCorpMain(state);
  state = step(
    state,
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = until(state, (s) =>
    getLegalActions(s, s.activeSide).some(
      (a) => a.type === "rez_ice" && a.source === outer,
    ),
  );
  const corpBefore = state.corp.credits;
  if (rez) {
    state = step(state, (a) => a.type === "rez_ice" && a.source === outer);
    expect(state.corp.credits).toBe(corpBefore - 7);
    state = until(
      state,
      (s) =>
        s.run?.encounteredIceId === outer &&
        getLegalActions(s, s.activeSide).some(
          (a) => a.type === "break_subroutine",
        ),
    );
    const expected = breakBoth ? [0, 1] : [1];
    state = step(
      state,
      (a) =>
        a.type === "break_subroutine" &&
        JSON.stringify(a.subroutineIndexes) === JSON.stringify(expected),
    );
    expect(state.runner.credits).toBe(7);
    state = step(state, (a) => a.type === "continue_run");
    expect(state.run?.nextEncounterNoBreakSubroutines).toBeFalsy();
  } else state = step(state, (a) => a.type === "decline_rez");
  state = until(
    state,
    (s) =>
      s.run?.encounteredIceId === inner &&
      getLegalActions(s, s.activeSide).some(
        (a) => a.type === "break_subroutine",
      ),
  );
  state = step(
    state,
    (a) => a.type === "break_subroutine" && a.subroutineIndexes?.length === 3,
  );
  expect(state.runner.credits).toBe(rez ? 1 : 7);
  for (
    let n = 0;
    n < 15 && !state.pendingChoice && state.run?.phase !== "access";
    n++
  )
    state = step(
      state,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  if (state.pendingChoice) {
    const option = state.pendingChoice.options.find(
      (o) => o.id === target || o.value === target,
    );
    expect(option).toBeDefined();
    state = applyChoice(state, state.pendingChoice.side, option!.id);
  }
  state = step(state, (a) => a.type === "access_card");
  expect(state.run?.accessedCardId).toBe(target);
  state = step(
    state,
    (a) => a.type === "enter_maintenance" && a.source === source,
    "corp",
  );
  const trash = getLegalActions(state, "runner").filter(
    (a) => a.type === "trash_accessed_card",
  );
  expect(trash.length > 0).toBe(!rez);
  assertReplay(initial, state);
  writeFileSync(
    new URL(
      `controlled-${rez ? "fixed-rez" : "current"}-${breakBoth ? "both" : "lock"}.json`,
      evidenceDirectory,
    ),
    JSON.stringify(
      {
        fixtureKind: "controlled_matching_root_first",
        initialHash: hashState(initial),
        finalHash: hashState(state),
        source,
        outer,
        inner,
        target,
        corpCredits: state.corp.credits,
        runnerCredits: state.runner.credits,
        trashOffered: trash.length > 0,
        actions: state.eventLog.length - initial.eventLog.length,
        replayOk: true,
      },
      null,
      2,
    ) + "\n",
  );
  return { state, source, outer, inner, target };
}
it.each([false, true])(
  "executes the actual %s rez profile from fresh legal offers through group payments and matching access/replay",
  (rez) => {
    originalRun(rez);
  },
);
it("charges one BFG group when breaking only the lock, applies real damage, then charges the independent inner group", () => {
  originalRun(true, false);
});

it.each([8, 9, 10])(
  "preserves the unmodeled Omni valuation at cash=%s rather than calling it zero",
  (cash) => {
    const state = JSON.parse(
      readFileSync(
        new URL("./fixtures/floodgate-entry-budget-257.json", import.meta.url),
        "utf8",
      ),
    ).state;
    state.runner.credits = cash;
    const p = inspect(state, original.actorContext);
    expect(p.assessment).toMatchObject({
      productive: false,
      unknown: true,
      currentSetupRejected: false,
      evidenceCode: expect.stringContaining("receiver_valuation_required"),
    });
  },
);
it.each([
  [8, "funded"],
  [7, "lost_funded_route"],
  [6, "not_funded"],
] as const)(
  "binds exact Corp funding %s and does not charge the same ICE reserve twice",
  (cash, status) => {
    const f = income(19);
    f.state.corp.credits = cash;
    const p = inspect(f.state, f.context);
    expect(
      p.assessment.profileAdmissions,
      JSON.stringify(p.assessment.profileAdmissions),
    ).toMatchObject([
      { status: "funded" },
      { status, additionalRezCredits: 7 },
    ]);
    if (status === "funded") expect(p.assessment.productive).toBe(true);
    if (status === "lost_funded_route")
      expect(p.assessment).toMatchObject({
        productive: false,
        currentSetupRejected: true,
        evidenceCode: expect.stringContaining("consumes_funded_rez_profile"),
      });
    if (status === "not_funded") expect(p.assessment.productive).toBe(false);
  },
);
it("retains a score continuation reserve separately in every profile", () => {
  const f = income(19),
    p = inspect(f.state, f.context);
  const q = assessMaintenancePreparation(p.input, p.candidate, [
    {
      serverId: "r1",
      continuationReserve: { requiredCreditsBeforeNextCorpTurn: 30 },
    } as any,
  ])!.futureAssessment;
  expect(q.productive).toBe(false);
  expect(
    q.profileAdmissions,
    JSON.stringify(q.profileAdmissions),
  ).toMatchObject([
    { status: "funded" },
    { status: "not_funded", reason: "score_reserve" },
  ]);
});
it("keeps the known central ICE reservation once while funding that exact same ICE in a profile", () => {
  const state = structuredClone(original.state);
  state.corp.credits = 8;
  for (const server of state.corp.servers.filter((s) => s.id !== "hq"))
    for (const id of server.ice) {
      state.cardInstances[id]!.rezzed = true;
      state.cardInstances[id]!.faceup = true;
    }
  const p = inspect(state);
  expect(
    p.assessment.profileAdmissions,
    JSON.stringify(p.assessment.profileAdmissions),
  ).toMatchObject([
    { status: "funded" },
    { status: "funded", additionalRezCredits: 7 },
  ]);
  expect(p.assessment.currentSetupRejected).toBe(true);
});
it("keeps current and refill pools separate inside each profile and never turns their remainder into trash cash", () => {
  const f = income(19);
  f.state.cardInstances[f.quiet]!.counters = { bit: 0 };
  const p = inspect(f.state, f.context);
  expect(frames(p)).toEqual([
    [13, 15],
    [7, 9],
  ]);
  f.state.cardInstances[f.quiet]!.counters = { bit: 2 };
  expect(frames(inspect(f.state, f.context))).toEqual([
    [15, 15],
    [9, 9],
  ]);
});
it("skips one actual unrezzed intermediate layer without consuming a pending next-encounter lock", () => {
  const f = income(11);
  f.state.cardInstances[f.outer]!.rezzed = true;
  f.state.cardInstances[f.outer]!.faceup = true;
  const middle = putCorpIceCopyOnServer(f.state, "r1", 441),
    server = f.state.corp.servers.find((s) => s.id === "r1")!;
  server.ice = [f.ice, middle, f.outer];
  f.state.cardInstances[f.quiet]!.counters = { bit: 2 };
  const p = inspect(f.state, f.context);
  expect(frames(p)).toEqual([
    [1, 1],
    [null, null],
  ]);
  let state = execute(f.state, p.action),
    initial = structuredClone(f.state);
  state = toRunnerTurnFromCorpMain(state);
  state = step(
    state,
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  state = until(
    state,
    (s) =>
      s.run?.encounteredIceId === f.outer &&
      getLegalActions(s, s.activeSide).some(
        (a) => a.type === "break_subroutine",
      ),
  );
  // Prevent damage but deliberately leave the parameterless next-encounter marker.
  state = step(
    state,
    (a) =>
      a.type === "break_subroutine" &&
      JSON.stringify(a.subroutineIndexes) === "[0]",
  );
  state = step(state, (a) => a.type === "continue_run");
  expect(state.run?.nextEncounterNoBreakSubroutines).toBe(true);
  state = until(state, (s) =>
    getLegalActions(s, s.activeSide).some(
      (a) => a.type === "rez_ice" && a.source === middle,
    ),
  );
  expect(state.run?.nextEncounterNoBreakSubroutines).toBe(true);
  state = step(state, (a) => a.type === "decline_rez");
  state = until(state, (s) => s.run?.encounteredIceId === f.ice);
  expect(state.run?.noBreakSubroutinesActive).toBe(true);
  expect(state.run?.nextEncounterNoBreakSubroutines).toBe(false);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "break_subroutine"),
  ).toBe(false);
  state = step(state, (a) => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  assertReplay(initial, state);
});
it("does not invent an extra encounter when the exact no-break marker is on the final ICE", () => {
  const f = income(11),
    server = f.state.corp.servers.find((s) => s.id === "r1")!;
  server.ice = server.ice.filter((id) => id !== f.ice);
  f.state.corp.hq.push(f.ice);
  f.state.cardInstances[f.ice]!.zone = { side: "corp", zone: "hq" };
  f.state.cardInstances[f.quiet]!.counters = { bit: 2 };
  const p = inspect(f.state, f.context);
  expect(frames(p)).toEqual([
    [11, 11],
    [11, 11],
  ]);
  let state = execute(f.state, p.action),
    initial = structuredClone(f.state);
  state = toRunnerTurnFromCorpMain(state);
  state = step(
    state,
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  state = until(state, (s) =>
    getLegalActions(s, s.activeSide).some(
      (a) => a.type === "rez_ice" && a.source === f.outer,
    ),
  );
  state = step(state, (a) => a.type === "rez_ice" && a.source === f.outer);
  state = until(
    state,
    (s) => s.run?.encounteredIceId === f.outer && s.activeSide === "runner",
  );
  state = step(state, (a) => a.type === "continue_run");
  expect(state.run?.nextEncounterNoBreakSubroutines).toBe(true);
  state = until(state, (s) => s.run?.phase === "access" || !!s.pendingChoice);
  expect(state.run?.noBreakSubroutinesActive).toBeFalsy();
  assertReplay(initial, state);
});

function mutate(p: ReturnType<typeof inspect>, change: (q: any) => void) {
  change(p.action.corpMaintenancePreparationQuote);
}
const profileDriftCases: Array<[string, (q: any) => void, boolean]> = [
  ["null layer", (q: any) => (q.entryFacts.ice[0] = null), false],
  [
    "profile price",
    (q: any) => q.entryFacts.profiles[1].additionalRezCredits++,
    false,
  ],
  [
    "profile source",
    (q: any) => (q.entryFacts.profiles[1].rezIceInstanceId = "other"),
    false,
  ],
  [
    "profile duplicate",
    (q: any) => q.entryFacts.profiles.push(q.entryFacts.profiles[1]),
    false,
  ],
  ["profile reorder", (q: any) => q.entryFacts.profiles.reverse(), false],
  ["rez flag", (q: any) => (q.entryFacts.ice[0].currentRezzed = true), false],
  [
    "postrez version",
    (q: any) =>
      q.entryFacts.ice[0].fixedRez.postRezQuote.expiresAtStateVersion++,
    false,
  ],
  [
    "cost version",
    (q: any) => q.entryFacts.ice[0].fixedRez.costQuote.expiresAtStateVersion++,
    false,
  ],
  [
    "postrez identity",
    (q: any) => q.entryFacts.ice[0].fixedRez.postRezQuote.iceDefinitionId++,
    false,
  ],
  [
    "paid price",
    (q: any) => {
      q.entryFacts.ice[0].fixedRez.costQuote.baseCredits++;
      q.entryFacts.ice[0].fixedRez.costQuote.finalCredits++;
      q.entryFacts.profiles[1].additionalRezCredits++;
    },
    true,
  ],
  [
    "agenda cost",
    (q: any) =>
      (q.entryFacts.ice[0].fixedRez.costQuote.mandatoryAdditionalCosts.agendaPoints = 1),
    false,
  ],
  [
    "future id",
    (q: any) => (q.entryFacts.profiles[1].actionId = "future"),
    false,
  ],
  [
    "future horizon",
    (q: any) => (q.entryFacts.profiles[1].horizon = "future"),
    false,
  ],
  [
    "certificate missing",
    (q: any) => (q.entryFacts.rezComposition = null),
    false,
  ],
  [
    "certificate refused",
    (q: any) =>
      (q.entryFacts.rezComposition = {
        status: "not_certified",
        reason: "modifier_dependency",
      }),
    false,
  ],
  [
    "nested modifier",
    (q: any) =>
      (q.entryFacts.ice[0].fixedRez.costQuote.mandatoryAdditionalCosts.futureTax = 1),
    false,
  ],
  [
    "different lock",
    (q: any) => {
      q.entryFacts.ice[0].runQuote.subroutines[1].unbrokenRunEffect.preventsJackOut = true;
    },
    false,
  ],
  [
    "lock amount",
    (q: any) => {
      q.entryFacts.ice[0].runQuote.subroutines[1].amount = 2;
    },
    false,
  ],
  [
    "rig cash",
    (q: any) =>
      q.entryFacts.rig.find((c: any) => c.pools.length).pools[0].amount++,
    true,
  ],
];
it.each(profileDriftCases)(
  "fails closed on new nested profile/quote/Actor drift: %s",
  (_, change, structuralOnly) => {
    const p = inspect(structuredClone(original.state));
    mutate(p, change);
    expect(() =>
      assessMaintenancePreparation(p.input, p.candidate, []),
    ).toThrow();
    if (structuralOnly)
      expect(() => buildAiDecisionInputDto(p.input)).not.toThrow();
    else expect(() => buildAiDecisionInputDto(p.input)).toThrow();
  },
);
it("keeps private own unrezzed identities and every conditional profile out of both public offers and events", () => {
  const p = inspect(structuredClone(original.state));
  for (const side of ["runner", "corp"] as const) {
    const offer = JSON.stringify(
      buildMatchPlayerOffer(getPlayerView(p.state, side)),
    );
    expect(offer).not.toContain("entryFacts");
    expect(offer).not.toContain("static_fixed_rez_profiles");
    if (side === "runner")
      expect(
        getPlayerView(p.state, side).servers.find((s) => s.id === "hq")!.ice[1],
      ).toMatchObject({ known: false });
  }
  const other = structuredClone(p.state);
  other.cardInstances.c2p1!.definitionId = 441;
  expect(getPlayerView(p.state, "runner")).toEqual(
    getPlayerView(other, "runner"),
  );
  expect(p.state.eventLog.map((e) => e.publicPayload)).toEqual(
    other.eventLog.map((e) => e.publicPayload),
  );
});
it("leaves two unrezzed layers outside the exact domain", () => {
  const f = income();
  f.state.cardInstances[f.ice]!.rezzed = false;
  f.state.cardInstances[f.ice]!.faceup = false;
  const p = inspect(f.state, f.context);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: true,
    entryFacts: { complete: false, reason: "multiple_unrezzed_ice" },
  });
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: true,
    currentSetupRejected: false,
  });
});
it.each([
  "on-rez income",
  "runtime nested",
  "maintenance nested",
  "window nested",
])("does not certify an unknown active or nested transition: %s", (variant) => {
  const originalLookup = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const impl = originalLookup(id);
      if (!impl) return impl;
      if (variant === "on-rez income" && id === 436)
        return {
          ...impl,
          lifecycle: {
            on_rez: [
              {
                kind: "gain_credits",
                recipient: "corp",
                amount: 2,
                visibility: "public",
              } as any,
            ],
          },
        };
      if (variant === "runtime nested" && id === 436)
        return {
          ...impl,
          iceEncounter: { kind: "future_encounter", futureCost: 1 },
        } as any;
      if (variant === "maintenance nested" && id === 626)
        return {
          ...impl,
          maintenance: { ...impl.maintenance, futureRezGain: 1 },
        } as any;
      if (variant === "window nested" && id === 576)
        return {
          ...impl,
          fortRunWindows: impl.fortRunWindows!.map((w) => ({
            ...w,
            futureRezGain: 1,
          })),
        } as any;
      return impl;
    },
  );
  const p = inspect(structuredClone(original.state));
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: true,
    currentSetupRejected: false,
  });
});

it("retains actual alternative-breaker and damage-taking routes in each separate profile", () => {
  const f = income(19, true),
    p = inspect(f.state, f.context);
  expect(frames(p)).toEqual([
    [17, 19],
    [13, 15],
  ]);
  expect(p.assessment).toMatchObject({
    productive: false,
    currentSetupRejected: true,
    unknown: false,
  });
  emptyRunnerGripForTest(f.state);
  const empty = inspect(f.state, f.context);
  expect(frames(empty)).toEqual([
    [13, 15],
    [9, 11],
  ]);
});
it("does not assume a private lethal response is absent in the conditional rez profile", () => {
  const f = income(19, true);
  while (f.state.runner.grip.length > 1) {
    const id = f.state.runner.grip.pop()!;
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const p = inspect(f.state, f.context);
  expect(p.assessment).toMatchObject({
    productive: false,
    unknown: true,
    currentSetupRejected: false,
    entryBudget: {
      complete: false,
      reason: "hidden_hand_damage_replacement_not_evaluated",
    },
  });
});
it("accepts property-order permutations without altering conditional facts or Actor bindings", () => {
  const p = inspect(structuredClone(original.state)),
    q = p.action.corpMaintenancePreparationQuote!;
  if (!q.complete || !q.entryFacts.complete) throw Error("facts unavailable");
  const i = q.entryFacts.ice[0]!,
    old = i.fixedRez!;
  i.fixedRez = {
    postRezQuote: Object.fromEntries(
      Object.entries(old.postRezQuote).reverse(),
    ) as any,
    costQuote: Object.fromEntries(
      Object.entries(old.costQuote).reverse(),
    ) as any,
  };
  q.entryFacts.profiles = q.entryFacts.profiles.map(
    (p) => Object.fromEntries(Object.entries(p).reverse()) as any,
  );
  expect(validMaintenanceEntryFacts(q.entryFacts)).toBe(true);
  expect(() => buildAiDecisionInputDto(p.input)).not.toThrow();
  expect(
    assessMaintenancePreparation(p.input, p.candidate, [])?.futureAssessment,
  ).toEqual(p.assessment);
});

it.each([94, 15])(
  "keeps variable or agenda-cost own rez outside the first fixed profile domain (%s)",
  (outer) => {
    const f = income(19, false, false, 441, outer),
      p = inspect(f.state, f.context);
    const q = p.action.corpMaintenancePreparationQuote!;
    expect(q.complete && q.entryFacts.complete).toBe(false);
    expect(p.assessment).toMatchObject({
      productive: false,
      unknown: true,
      currentSetupRejected: false,
    });
  },
);
it("retains bad publicity as run-only cash independently in both own profiles", () => {
  const f = income(19);
  f.state.corp.badPublicity = 2;
  expect(frames(inspect(f.state, f.context))).toEqual([
    [15, 17],
    [9, 11],
  ]);
});
it("does not inspect genuinely hidden installed Runner resources to certify either own profile", () => {
  const f = income(19);
  let state = toRunnerTurnFromCorpMain(f.state);
  const hidden = moveRunnerCardToGrip(state, 186);
  state = step(
    state,
    (a) => a.type === "install_card" && a.source === hidden,
    "runner",
  );
  expect(state.cardInstances[hidden]!.faceup).toBe(false);
  state = step(state, (a) => a.type === "end_turn", "runner");
  while (state.pendingChoice)
    state = applyChoice(
      state,
      state.pendingChoice.side,
      state.pendingChoice.options[0]!.id,
    );
  state = step(state, (a) => a.type === "mandatory_draw", "corp");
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
  expect(a.assessment).toMatchObject({
    productive: false,
    unknown: true,
    currentSetupRejected: false,
  });
});
