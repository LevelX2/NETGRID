import { afterEach, expect, it } from "vitest";
import { cardSpec as mailbox } from "../../../packages/cards/src/specs/maintenance-window/mw_r34_mailbox-zero.card-spec";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveRunnerCardToGrip,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { nativeInput } from "../final-support/fixture";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { validateRunnerActivatedDrawQuote } from "../../../packages/ai/src/actions/runner-activated-draw-facts";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import {
  boundCurrentStepProjection,
  buildProjectedDecisionFrame,
  certifiedTurnProjectionDeltaFromCandidate,
  applyCertifiedTurnProjectionDelta,
} from "../../../packages/ai/src/plans/turn-projection";
import { runnerDrawHandCapacityGap } from "../../../packages/ai/src/actions/runner-activated-draw-facts";

const baseDraw = mailbox.engine.abilities[0]!.effects[0]!.amount;
afterEach(resetResidentPlanPortfolioMemory);
it("keeps draw tax and private replacement on the existing pipeline after source payment", () => {
  const f = fixture();
  const crash = "native_draw_replacement";
  f.state.cardInstances[crash] = {
    instanceId: crash,
    definitionId: 369,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  f.state.runner.rig.resources.push(crash);
  addRezzedCorpRootForTest(f.state, 525, "r1", "native_draw_tax");
  const before = structuredClone(f.state),
    { action } = candidateFor(f.state, f.first);
  const grossDraw = baseDraw + 1; // Crash Everett adds one draw before filtering.
  expect(action.payload).toMatchObject({
    projectedGrossDrawCount: grossDraw,
    projectedNetHandDelta: baseDraw,
    visibleDrawTaxSourceCount: 1,
  });
  let state = apply(f.state, "runner", (a) => a.actionId === action.actionId);
  expect(state.cardInstances[f.first]!.maintenance).toBe(true);
  let taxes = 0;
  while (state.pendingChoice?.source.startsWith("runner_draw.draw_tax:")) {
    const choice = state.pendingChoice,
      a = getLegalActions(state, "runner").find(
        (a) => a.type === "resolve_choice",
      )!;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["pay_credit"],
      },
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    taxes++;
    if (taxes > grossDraw) throw Error("unexpected draw-tax sequence");
  }
  expect(taxes).toBe(grossDraw);
  expect(state.pendingChoice?.source).toContain("p3_61.crash_draw");
  const choice = state.pendingChoice!,
    a = getLegalActions(state, "runner")[0]!;
  const top = choice.options.find((o) => o.id.startsWith("top_"))!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [top.id] },
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(result.state.runner.grip).toHaveLength(baseDraw);
  expect(result.state.runner.credits).toBe(before.runner.credits - grossDraw);
  expect(getPlayerView(result.state, "runner").own.maxHandSize).toBe(6);
  expect(
    replayEvents(before, result.state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(result.state) });
});
function fixture(handSize = 0) {
  let state = createGameAfterSetup({
    seed: "mailbox-native-costs",
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 689, quantity: 2 }],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  state.runner.clicks = 12;
  const first = moveRunnerCardToGrip(state, 689);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === first,
  );
  const second = moveRunnerCardCopyToGrip(state, 689);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === second,
  );
  for (const id of state.runner.grip.splice(handSize)) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  for (const server of ["hq", "rd", "archives"] as const)
    addRezzedCorpIceForTest(state, 476, server, `closed-${server}`);
  state.runner.credits = 12;
  state.runner.clicks = 1;
  return { state, first, second };
}
function candidateFor(
  state: ReturnType<typeof fixture>["state"],
  source: string,
) {
  const input = nativeInput(state, "runner");
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      [...input.playerView.own.gripOrHq, ...input.playerView.own.rig!]
        .filter((c) => c.known)
        .map((c) => [c.instanceId, c.definitionId!]),
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const action = input.legalActions.find(
    (a) => a.type === "activated_card_ability" && a.source === source,
  )!;
  return {
    input,
    action,
    candidate: candidates.find((c) => c.actionId === action.actionId)!,
  };
}
it("admits the real maintenance draw head, executes the printed draw and preserves its Plan/Step/Route", () => {
  const f = fixture(),
    before = structuredClone(f.state),
    i = nativeInput(f.state, "runner"),
    d = chooseAiAction(i);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(a.type).toBe("activated_card_ability");
  expect([f.first, f.second]).toContain(a.source);
  const pf = d.decisionDebug!.planFirstDecision!;
  expect(pf.selectedStep?.planInstanceId).toBe(pf.leafExecutorInstanceId);
  expect(pf.route).toMatchObject({
    actionId: a.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: pf.leafExecutorInstanceId,
  });
  const r = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: a.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  expect(r.state.runner.grip).toHaveLength(baseDraw);
  expect(r.state.cardInstances[a.source]!.maintenance).toBe(true);
  expect(getPlayerView(r.state, "runner").own.maxHandSize).toBe(6);
  expect(
    replayEvents(before, r.state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(r.state) });
});
it.each([0, 3, 4])(
  "projects capacity after payment with two copies and %s cards, without touching live state",
  (handSize) => {
    const f = fixture(handSize),
      h = hashState(f.state),
      { input, action, candidate } = candidateFor(f.state, f.first);
    expect(action.runnerActivatedDrawQuote).toMatchObject({
      handLimitBefore: 7,
      handLimitAfterCosts: 6,
      cost: { clicks: 1, credits: 0, maintenanceSourceCardId: f.first },
    });
    expect(runnerDrawHandCapacityGap(input, candidate)).toBe(6 - handSize);
    const bound = boundCurrentStepProjection(input, candidate)!;
    expect(bound).toMatchObject({
      handCapacityDelta: -1,
      boundaryKind: "private_observation",
    });
    const frame = buildProjectedDecisionFrame({
      input,
      rulesContext: input.planningRulesContext!,
      stateIdentity: input.planningStateIdentity!,
      turnKey: "mailbox",
    });
    const delta = certifiedTurnProjectionDeltaFromCandidate({
      frame,
      candidate,
      currentStepProjection: bound,
    });
    const projected = applyCertifiedTurnProjectionDelta(frame, delta);
    expect(projected.ownHand.capacity).toBe(6);
    expect(hashState(f.state)).toBe(h);
    const next = apply(
      f.state,
      "runner",
      (a) => a.actionId === action.actionId,
    );
    expect(next.runner.grip).toHaveLength(handSize + baseDraw);
    expect(getPlayerView(next, "runner").own.maxHandSize).toBe(
      projected.ownHand.capacity,
    );
    expect(next.cardInstances[f.second]!.maintenance).not.toBe(true);
  },
);
it("keeps short-stack draw counts exact and rejects stale or altered receipts", () => {
  const f = fixture();
  for (const id of f.state.runner.stack.splice(2)) {
    f.state.runner.heap.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    f.state.cardInstances[id]!.faceup = true;
  }
  const { action, candidate } = candidateFor(f.state, f.first);
  expect(candidate.economyProjection?.netHandDelta).toBe(2);
  for (const change of ["version", "source", "price", "capability"] as const) {
    const altered = structuredClone(action),
      q = altered.runnerActivatedDrawQuote!;
    if (change === "version") q.stateVersion++;
    if (change === "source") q.sourceCardInstanceId = f.second;
    if (change === "price") q.cost.credits++;
    if (change === "capability") q.sourceAbilityId = 99999999;
    expect(() => validateRunnerActivatedDrawQuote(altered)).toThrow();
  }
  const before = JSON.stringify(action.runnerActivatedDrawQuote);
  const next = apply(f.state, "runner", (a) => a.actionId === action.actionId);
  expect(next.runner.grip).toHaveLength(2);
  expect(before).not.toContain(f.state.runner.stack[0]);
});
