import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  resolveRunnerFundingDamageChoice,
  selectedRunnerFundingDamageResponse,
} from "../runner/economy/self-damage-funding-continuation";
import type { PlanSchedulerContext } from "../plans/plan-scheduler";
import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { releaseAiMatchRuntime } from "./match-runtime-memory";
import { runnerDeck as baseRunnerDeck } from "../../../../tests/maintenance-window/paid-stress-test/fixture";
import { CARD_DEFINITIONS_BY_ID } from "../../../engine/src/card-definitions";
import {
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  toRunnerTurn,
  scoreRunnerAgendaForTest,
  removeEverywhere,
  putCorpRootInRemote,
  putCorpIceOnServer,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  encounterIce,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
const runnerDeck = {
  ...baseRunnerDeck,
  cards: [...baseRunnerDeck.cards, { id: 224, quantity: 1 }],
};
const corpDeck = {
  ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  cards: [
    ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK.cards,
    { id: 645, quantity: 1 },
    { id: 578, quantity: 1 },
  ],
};
const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});
function fixture(seed: string, extraCorpCard?: number) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed,
      runnerDeck,
      corpDeck:
        extraCorpCard === undefined
          ? corpDeck
          : {
              ...corpDeck,
              cards: [...corpDeck.cards, { id: extraCorpCard, quantity: 1 }],
            },
    }),
  );
  matches.add(state.matchId);
  let points = 0;
  const defs = new Set<number>();
  const agendas = () =>
    Object.values(state.cardInstances).filter(
      (c) =>
        c.owner === "corp" &&
        c.zone.zone !== "scoreArea" &&
        CARD_DEFINITIONS_BY_ID[c.definitionId]?.type === "agenda",
    );
  for (const c of agendas()) {
    if (points >= 5) break;
    const value = CARD_DEFINITIONS_BY_ID[c.definitionId]!.agendaPoints!;
    if (points + value >= 7 || defs.has(c.definitionId)) continue;
    scoreRunnerAgendaForTest(state, c.definitionId);
    defs.add(c.definitionId);
    points += value;
  }
  const target = agendas().find((c) => c.definitionId === 404)!;
  expect(target).toBeDefined();
  removeEverywhere(state, target.instanceId);
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [target.instanceId],
  });
  state.cardInstances[target.instanceId]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  };
  state.cardInstances[target.instanceId]!.faceup = true;
  const tax = putCorpRootInRemote(state, 578);
  state.cardInstances[tax]!.faceup = true;
  state.cardInstances[tax]!.rezzed = true;
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(5);
  return state;
}
function decisionInput(state: GameState) {
  const side = state.activeSide,
    deck = side === "runner" ? runnerDeck : corpDeck;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "final-two-" + side,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function decide(state: GameState) {
  const input = decisionInput(state);
  const d = chooseAiAction(input);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const a = input.legalActions.find((a) => a.actionId === d.actionId)!;
  return { input, d, a };
}
function apply(state: GameState, result: ReturnType<typeof decide>) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: result.a.side,
    actionId: result.a.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.d.selectedChoices
      ? { selectedChoices: result.d.selectedChoices }
      : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}
function finish(before: GameState, state: GameState) {
  for (let n = 0; !state.winner && n < 18; n++)
    state = apply(state, decide(state));
  expect(state.winner).toBe("runner");
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  return state;
}
it.each([5, 7])(
  "compares native program retention and the same winning access at %i credits",
  (credits) => {
    let state = fixture("fixed-mongoose-" + credits);
    const program = installRunnerProgramForTest(state, 224);
    putCorpIceOnServer(state, "r1", 645);
    state.runner.credits = credits;
    // Controlled native Run invocation. All competing current encounter actions remain offered.
    state = encounterIce(state, "r1", 645);
    expect(validateGameState(state).errors).toEqual([]);
    const before = structuredClone(state),
      r = decide(state);
    expect(r.a.payload?.payOrTrashProgramSubroutinePayment ?? 0).toBe(
      credits === 7 ? 2 : 0,
    );
    expect(r.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "runner.convert_run_window",
    );
    const final = finish(before, apply(state, r));
    expect(final.runner.rig.programs.includes(program)).toBe(credits === 7);
  },
);
it.each([
  { credits: 7, badPublicity: 0, retains: false },
  { credits: 9, badPublicity: 0, retains: true },
  { credits: 5, badPublicity: 2, retains: false },
  { credits: 7, badPublicity: 2, retains: true },
])(
  "reserves the inner ICE's two credits at $credits cash and $badPublicity Run credits",
  ({ credits, badPublicity, retains }) => {
    let state = fixture(`mongoose-inner-toll-${credits}-${badPublicity}`, 642);
    const program = installRunnerProgramForTest(state, 224);
    const inner = putCorpIceOnServer(state, "r1", 642);
    Object.assign(state.cardInstances[inner]!, { rezzed: true, faceup: true });
    putCorpIceOnServer(state, "r1", 645);
    state.runner.credits = credits;
    state.corp.badPublicity = badPublicity;
    state = encounterIce(state, "r1", 645);
    expect(validateGameState(state).errors).toEqual([]);
    expect(state.run?.badPublicityCredits ?? 0).toBe(badPublicity);
    const before = structuredClone(state),
      r = decide(state);
    const visibleInner = r.input.playerView.servers
      .find((s) => s.id === "r1")!
      .ice.find((card) => card.instanceId === publicInstallationOf(state, inner))!;
    expect(visibleInner.definitionId).toBe(642);
    const innerQuote = visibleInner.effectiveRunQuote!;
    expect(
      innerQuote.subroutines.map((s) => ({ type: s.type, amount: s.amount })),
    ).toEqual([{ type: "end_the_run_unless_runner_pays", amount: 2 }]);
    expect(r.a.payload?.payOrTrashProgramSubroutinePayment ?? 0).toBe(
      retains ? 2 : 0,
    );
    expect(r.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "runner.convert_run_window",
    );
    const final = finish(before, apply(state, r));
    expect(final.runner.rig.programs.includes(program)).toBe(retains);
    expect(final.runner.credits).toBe(0);
  },
);

it.each([7, 8])(
  "preserves the current Mongoose pass price before the winning access at %i credits",
  (credits) => {
    let state = fixture("mongoose-rasmin-" + credits, 128);
    const program = installRunnerProgramForTest(state, 224);
    const rasmin = putCorpRootInRemote(state, 128);
    Object.assign(state.cardInstances[rasmin]!, { rezzed: true, faceup: true });
    putCorpIceOnServer(state, "r1", 645);
    state.runner.credits = credits;
    state = encounterIce(state, "r1", 645);
    expect(validateGameState(state).errors).toEqual([]);
    const before = structuredClone(state),
      r = decide(state);
    for (const action of r.input.legalActions) {
      const q = action.runnerProgramPreservationQuote;
      if (!q) continue;
      expect(q.complete).toBe(true);
      if (!q.complete) throw Error(q.reason);
      for (const outcome of q.outcomes) {
        expect(outcome.after.own.credits).toBe(credits - q.payment - 1);
        expect(outcome.runAfter).toMatchObject({
          runId: state.run!.runId,
          phase: "movement",
          position: { kind: "server", serverId: "r1" },
        });
      }
    }
    expect(r.a.payload?.payOrTrashProgramSubroutinePayment ?? 0).toBe(
      credits === 8 ? 2 : 0,
    );
    const final = finish(before, apply(state, r));
    expect(final.runner.rig.programs.includes(program)).toBe(credits === 8);
    expect(final.runner.credits).toBe(credits === 8 ? 0 : 1);
  },
);

function fundingFixture(mode: "none" | "free" | "paid" | "fatal") {
  const state = fixture("fixed-stress-" + mode);
  for (const id of state.runner.grip.splice(0)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const source = moveRunnerCardCopyToGrip(state, 730);
  if (mode === "free") installRunnerProgramForTest(state, 273);
  if (mode === "paid") installRunnerHardwareForTest(state, 676);
  const hand = mode === "fatal" ? 1 : mode === "paid" ? 2 : 4;
  while (state.runner.grip.length < hand) {
    const id = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId !== 730,
    )!;
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  state.runner.credits = mode === "paid" ? 2 : 0;
  state.runner.clicks = 2;
  return { state, source };
}
it.each(["none", "free", "paid"] as const)(
  "freely selects a complete winning funding route with %s prevention",
  (mode) => {
    let { state, source } = fundingFixture(mode);
    const before = structuredClone(state),
      r = decide(state),
      pf = r.d.decisionDebug!.planFirstDecision!;
    expect(r.a.source).toBe(source);
    expect(r.a.type).toBe("play_event");
    expect(pf.selectedPlan?.moduleId).toBe("runner.economy");
    const previous = residentPlanPortfolioSnapshot(r.input)!;
    const root = previous.instances.find(
      (i) => i.instanceId === pf.rootPlanInstanceId,
    )!;
    expect(root.moduleId).toBe("runner.contest_remote");
    expect(previous.executorInstanceId).toBe(pf.leafExecutorInstanceId);
    expect(previous.turnPlanExecutionLease).toBeDefined();
    const executor = previous.instances.find(
      (i) => i.instanceId === previous.executorInstanceId,
    )!;
    expect(executor.parentInstanceId).toBe(root.instanceId);
    state = apply(state, r);
    if (mode !== "none") {
      const response = decide(state),
        rp = response.d.decisionDebug!.planFirstDecision!;
      expect(rp.executionOrigin).toMatchObject({
        rootPlanInstanceId: pf.rootPlanInstanceId,
        leafPlanInstanceId: pf.leafExecutorInstanceId,
        stateVersion: state.stateVersion,
        windowKind: "mandatory_choice",
        windowId: state.pendingChoice!.choiceId,
      });
      const selected = response.d.selectedChoices?.selectedOptionIds;
      expect(Array.isArray(selected)).toBe(true);
      const option = state.pendingChoice!.options.find(
        (o) => Array.isArray(selected) && selected.includes(o.id),
      )!;
      expect(option.metadata?.amount).toBe(mode === "free" ? 2 : 1);
      expect(response.d.selectedChoices?.choiceId).toBe(
        state.pendingChoice!.choiceId,
      );
      state = apply(state, response);
      expect(state.runner.credits).toBe(5);
    }
    const final = finish(before, state);
    expect(final.runner.grip).toHaveLength(
      mode === "free" ? 3 : mode === "paid" ? 0 : 1,
    );
  },
);
it("does not admit lethal funding even for a visible winning agenda", () => {
  const { state, source } = fundingFixture("fatal");
  const r = decide(state);
  expect(r.a.source).not.toBe(source);
  const q = r.input.legalActions.find(
    (a) => a.source === source && a.type === "play_event",
  )!.runnerSelfDamageEconomyQuote!;
  expect(
    q.complete && q.outcomes.every((o) => o.flatline && o.creditGain === 0),
  ).toBe(true);
});
it.each([
  "valid",
  "source",
  "state",
  "root",
  "parent",
  "executor",
  "option",
  "response_binding",
  "run_window",
] as const)("retains the exact funding response binding: %s", (variant) => {
  const { state } = fundingFixture("free"),
    head = decide(state),
    previous = structuredClone(residentPlanPortfolioSnapshot(head.input)!);
  const pending = apply(state, head),
    input = decisionInput(pending);
  const executor = previous.instances.find(
    (i) => i.instanceId === previous.executorInstanceId,
  )!;
  if (variant === "source")
    input.playerView.pendingChoice!.sourceCardInstanceId += "_foreign";
  if (variant === "state") input.playerView.stateVersion++;
  if (variant === "root") previous.rootForegroundInstanceId = "foreign-root";
  if (variant === "parent") executor.parentInstanceId = "foreign-parent";
  if (variant === "executor") previous.executorInstanceId = "foreign-executor";
  if (variant === "option")
    input.playerView.pendingChoice!.options =
      input.playerView.pendingChoice!.options.filter(
        (o) => o.metadata?.amount !== 2,
      );
  const resolve = () =>
    resolveRunnerFundingDamageChoice(
      { input } as PlanSchedulerContext,
      previous,
    );
  if (variant === "run_window") {
    // Scope mutation only. The existing shadow-baseline simulation covers the real later Run window.
    const other = fixture("funding-window-scope");
    putCorpIceOnServer(other, "r1", 645);
    const otherRun = getPlayerView(
      encounterIce(other, "r1", 645),
      "runner",
    ).run;
    if (!otherRun) throw Error("Missing native Run scope counterexample");
    input.playerView.run = otherRun;
    expect(resolve()).toBeUndefined();
    expect(
      selectedRunnerFundingDamageResponse(
        input,
        input.legalActions[0]!,
        previous,
      ),
    ).toBeUndefined();
    return;
  }
  if (variant !== "valid" && variant !== "response_binding") {
    expect(resolve).toThrow(/window_origin_missing/);
    return;
  }
  const resolution = resolve()!;
  expect(resolution.origin).toMatchObject({
    rootPlanInstanceId: previous.rootForegroundInstanceId,
    leafPlanInstanceId: previous.executorInstanceId,
    stateVersion: input.playerView.stateVersion,
  });
  const action = input.legalActions.find(
    (a) => a.actionId === resolution.actionId,
  )!;
  if (variant === "response_binding")
    input.playerView.pendingChoice!.choiceId += "_foreign";
  const selected = () =>
    selectedRunnerFundingDamageResponse(input, action, previous);
  if (variant === "response_binding")
    expect(selected).toThrow(/window_origin_missing/);
  else
    expect(selected()).toEqual([
      input.playerView.pendingChoice!.options.find(
        (o) => o.metadata?.amount === 2,
      )!.id,
    ]);
});

it.each(["one_click", "unknown_ice", "replacement"] as const)(
  "requires a complete known funded route before source admission: %s",
  (variant) => {
    const { state, source } = fundingFixture(
      variant === "replacement" ? "fatal" : "none",
    );
    if (variant === "one_click") state.runner.clicks = 1;
    if (variant === "unknown_ice") putCorpIceOnServer(state, "r1", 645);
    if (variant === "replacement") installRunnerProgramForTest(state, 234);
    const r = decide(state);
    expect(r.a.source).not.toBe(source);
    if (variant === "unknown_ice")
      expect(
        r.input.playerView.servers.find((s) => s.id === "r1")!.ice[0]!.known,
      ).toBe(false);
    if (variant === "replacement")
      expect(
        r.input.legalActions.find(
          (a) => a.source === source && a.type === "play_event",
        )!.runnerSelfDamageEconomyQuote,
      ).toMatchObject({ complete: false, reason: "response_required" });
  },
);
