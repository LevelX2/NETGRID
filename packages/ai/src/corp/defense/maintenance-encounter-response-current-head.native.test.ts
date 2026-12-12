import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import "../../../../../tests/maintenance-window/fort-strength-relay/strength-protection.test-support";
import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
  getLegalActions,
} from "@netgrid/engine";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
import * as implementations from "../../../../engine/src/card-implementations/registry";
import { maintenanceReceiverFunctions } from "../../../../engine/src/game/view/maintenance-receiver-functions";
import { runnerIceStrengthReductionsIgnored } from "../../../../engine/src/ability-engine/encounter-ice-strength";
import { removeEverywhere } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "./maintenance-preparation";
import {
  fortFixture,
  encounter,
  apply,
  offered,
  assertReplay,
} from "../../../../../tests/maintenance-window/fort-strength-relay/fixture";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/maintenance-current-head-415.json", import.meta.url),
    "utf8",
  ),
);
afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});

function currentResponseFixture() {
  const state: GameState = structuredClone(fixture.state);
  // This generic response test needs one local receiver. The live Switchyard
  // now has a different run-start family; keep it on another fort in this
  // controlled setup, without inventing its former post-pass mechanics.
  const mobile = state.cardInstances.c411!;
  const hq = state.corp.servers.find((s) => s.id === "hq")!;
  const rd = state.corp.servers.find((s) => s.id === "rd")!;
  hq.root = hq.root.filter((id) => id !== mobile.instanceId);
  rd.root.push(mobile.instanceId);
  mobile.zone = { side: "corp", zone: "serverRoot", serverId: "rd" };
  return state;
}
function maintenanceOffer(input: AiDecisionInput) {
  const sources = input.playerView.servers
    .find((server) => server.id === "hq")!
    .root.filter((card) => card.definitionId === 626);
  expect(sources).toHaveLength(1);
  const offers = input.legalActions.filter(
    (action) => action.type === "rez_card" && action.source === sources[0]!.instanceId,
  );
  expect(offers).toHaveLength(1);
  return offers[0]!;
}
function responseInput(active = false) {
  const state = currentResponseFixture();
  if (active)
    Object.assign(state.cardInstances.c45i!, { rezzed: true, faceup: true });
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  return { state, input };
}
function inspect({ state, input } = responseInput()) {
  const action = maintenanceOffer(input);
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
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
    assessment: assessMaintenancePreparation(input, candidate, [])!,
  };
}
function responseFact(input: AiDecisionInput) {
  const f = maintenanceOffer(input)
    .corpMaintenancePreparationQuote!.currentReceiverFunctions!.find(
      (f) => f.cardInstanceId === "c45i",
    )!;
  if (f.kind !== "encounter_ice_strength_response")
    throw Error("Expected current response family");
  return f;
}
function currentEncounter() {
  const clown = CARD_DEFINITIONS.find((c) => c.title === "Clown")!,
    breaker = CARD_DEFINITIONS.find((c) => c.title === "Corrosion")!,
    wall = CARD_DEFINITIONS.find((c) => c.title === "Wall of Static")!;
  const f = fortFixture([clown.id, breaker.id], wall.id);
  const source = Object.values(f.state.cardInstances).find(
    (c) => c.definitionId === 672,
  )!;
  removeEverywhere(f.state, source.instanceId);
  f.state.corp.servers.find((s) => s.id === "hq")!.root.push(source.instanceId);
  Object.assign(source, {
    zone: { side: "corp", zone: "serverRoot", serverId: "hq" },
    faceup: true,
    rezzed: true,
  });
  f.state.runner.credits = 1;
  return {
    ...f,
    sourceId: source.instanceId,
    state: encounter(f),
    before: structuredClone(f.state),
  };
}
function facts(s: GameState, id: string) {
  return maintenanceReceiverFunctions(
    s,
    "hq",
    [id],
    getLegalActions(s, "corp"),
  )[0]!;
}

it("completes the controlled response fixture using the real completion plan, step, route and Engine", () => {
  const state = currentResponseFixture();
  const initialHash = hashState(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  const decision = chooseAiAction(input),
    plan = decision.decisionDebug!.planFirstDecision!;
  const chosen = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(chosen.type).toBe("end_turn");
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: chosen.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: chosen.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(validateGameState(applied.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    applied.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(applied.state));
  expect(hashState(state)).toBe(initialHash);
});

it.each([false, true])(
  "keeps the known response family with active=%s outside its window, without manufacturing future value",
  (active) => {
    const p = inspect(responseInput(active));
    expect(responseFact(p.input)).toMatchObject({ active, actionIds: [] });
    expect(p.assessment.currentHead).toEqual({
      status: "deferred",
      reason: "receiver_current_function_has_no_prerequisites_or_bound_support",
    });
    expect(p.assessment.futureAssessment).toMatchObject({
      unknown: true,
      parentPotential: { status: "unknown" },
    });
    const decision = chooseAiAction(p.input);
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("corp.complete_turn");
  },
);

it("retains the real beginning-window defense plan, pays credit and self-trash, and keeps the paid effect through Engine and replay", () => {
  const f = currentEncounter(),
    current = facts(f.state, f.sourceId);
  const action = offered(
    f.state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === f.sourceId,
  );
  expect(current).toMatchObject({
    kind: "encounter_ice_strength_response",
    active: true,
    actionIds: [action.actionId],
  });
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    ownDeckSnapshot: {
      deckSnapshotId: "native-current-response",
      side: "corp",
      cards: f.corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const decision = chooseAiAction(input),
    plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision.actionId).toBe(action.actionId);
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const after = apply(f.state, action);
  expect(after.corp.credits).toBe(f.state.corp.credits - 1);
  expect(after.corp.archives).toContain(f.sourceId);
  expect(runnerIceStrengthReductionsIgnored(after, f.ice)).toBe(true);
  expect(
    after.run!.encounterIceRunnerReductionProtection!.sourceCardInstanceId,
  ).toBe(f.sourceId);
  assertReplay(f.before, after);
});

it.each(["before encounter", "Corp passed", "source derezzed", "unaffordable"])(
  "does not invent a current response for %s",
  (scenario) => {
    const f = currentEncounter();
    let state = f.state;
    if (scenario === "before encounter") state = f.before;
    if (scenario === "Corp passed")
      state = apply(
        state,
        offered(state, "corp", (a) => a.type === "continue_run"),
      );
    if (scenario === "source derezzed")
      state.cardInstances[f.sourceId]!.rezzed = false;
    if (scenario === "unaffordable") state.corp.credits = 0;
    expect(facts(state, f.sourceId)).toMatchObject({
      kind: "encounter_ice_strength_response",
      actionIds: [],
    });
  },
);

it("leaves a receiver with additional unmodeled mechanics unknown", () => {
  const original = implementations.cardImplementationForDefinitionId;
  vi.spyOn(
    implementations,
    "cardImplementationForDefinitionId",
  ).mockImplementation((id) => {
    const implementation = original(id);
    return id === 672 && implementation
      ? { ...implementation, lifecycle: {} }
      : implementation;
  });
  const p = inspect();
  expect(
    p.action.corpMaintenancePreparationQuote!.currentReceiverFunctions,
  ).toMatchObject([{ kind: "unknown" }]);
  expect(p.assessment.currentHead.status).toBe("unknown");
});

it.each([
  "action",
  "duplicate",
  "source",
  "definition",
  "activity",
  "unknown field",
])("rejects current response %s drift", (drift) => {
  const setup = responseInput(true);
  const f = responseFact(setup.input);
  if (drift === "action" || drift === "duplicate") {
    const unrelated = currentOffer(setup.input, "end_turn").actionId;
    f.actionIds = drift === "action" ? [unrelated] : [unrelated, unrelated];
  }
  if (drift === "source") f.cardInstanceId = "c411";
  if (drift === "definition") f.definitionId = 652;
  if (drift === "activity") f.active = false;
  if (drift === "unknown field")
    Object.assign(f, { futureReductionPrevented: true });
  expect(() => inspect(setup)).toThrow();
});
