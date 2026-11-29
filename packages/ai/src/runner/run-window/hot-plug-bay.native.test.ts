import "../../../../../tests/cards/hot-plug-bay/adapter";
import {
  apply,
  moveRunnerCardCopyToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { payMaintenanceEntryCost } from "../../../../engine/src/game/state/maintenance-state";
import { validateRunnerMaintenanceHandRepairQuote } from "../../actions/runner-maintenance-hand-repair-facts";
import { runnerHandRepairDevelopments } from "../hand-development/maintenance-hand-repair";
import { boundCurrentStepProjection } from "../../plans/turn-projection";
import { afterEach, expect, it } from "vitest";
import {
  hotPlugFixture,
  openHotPlug,
} from "../../../../../tests/cards/hot-plug-bay/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseRunnerAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerPreEncounterInstallAssessment } from "./run-window-grip-install";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
function prepared() {
  const f = hotPlugFixture(true, "Simple Sentry ICE");
  const kept = f.state.runner.grip.filter((id) => id === f.program);
  for (const id of f.state.runner.grip.filter((id) => id !== f.program)) {
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    f.state.cardInstances[id]!.faceup = false;
  }
  f.state.runner.grip = kept;
  return openHotPlug(f);
}
const inputFor = (state: GameState) => {
  const counts = new Map<number, number>();
  for (const [id, card] of Object.entries(state.cardInstances)) {
    if (card.owner === "runner" && id !== state.runner.identity)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  }
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "hot-plug-native-runner",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
};

it("executes the real discounted hand installation under the run plan, exact step, route and executor", () => {
  const f = prepared(),
    initial = structuredClone(f.state);
  const input = inputFor(f.state);
  const install = input.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.cardId === f.program,
  )!;
  expect(
    runnerPreEncounterInstallAssessment(input, install, undefined, () => true),
  ).toMatchObject({ admissible: true, binding: "current_window" });
  const before = hashState(f.state);
  const decision = chooseRunnerAction(input);
  if (!decision.actionId)
    throw new Error("Missing selected installation action");
  expect(hashState(f.state)).toBe(before);
  expect(decision.actionId).toBe(install.actionId);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(pf.route).toMatchObject({
    actionId: install.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  expect(pf.leafExecutorInstanceId).toBe(pf.selectedPlan?.instanceId);
  const applied = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: decision.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!applied.ok) throw new Error(JSON.stringify(applied.error));
  expect(applied.state.runner.rig.programs).toContain(f.program);
  expect(applied.state.runner.clicks).toBe(f.state.runner.clicks);
  expect(applied.state.runner.credits).toBe(f.state.runner.credits); // Real 1-credit Raptor minus Rig Doctor's one credit.
  const continuation = chooseRunnerAction(inputFor(applied.state));
  const action = inputFor(applied.state).legalActions.find(
    (a) => a.actionId === continuation.actionId,
  )!;
  expect(action.payload?.preEncounterInstallContinue).toBe(true);
  expect(continuation.decisionDebug!.planFirstDecision!.lane).toBe(
    "engine_window",
  );
  expect(continuation.fallbackUsed).toBe(false);
  expect(continuation.timeoutUsed).toBe(false);
  const entered = applyAction(applied.state, {
    matchId: applied.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: applied.state.stateVersion,
  });
  if (!entered.ok) throw new Error(JSON.stringify(entered.error));
  expect(entered.state.run?.encounteredIceId).toBe(f.ice);
  const replay = replayEvents(
    initial,
    entered.state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(entered.state));
});

it("rejects an install that adds no current coverage or net payment improvement", () => {
  const base = hotPlugFixture(true, "Simple Sentry ICE");
  base.state = apply(
    base.state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === base.program,
  );
  const program = moveRunnerCardCopyToGrip(
    base.state,
    base.programDefinition.id,
  );
  const f = openHotPlug({ ...base, program }),
    input = inputFor(f.state);
  const action = input.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.cardId === program,
  )!;
  expect(
    runnerPreEncounterInstallAssessment(input, action, undefined, () => true),
  ).toMatchObject({
    admissible: false,
    evidenceCodes: expect.arrayContaining([
      "no_current_coverage_or_net_payment_improvement",
    ]),
  });
});
it("keeps uncertain ICE and missing source bindings fail-closed", () => {
  const f = prepared(),
    input = inputFor(f.state);
  const action = input.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.cardId === f.program,
  )!;
  const unbound = structuredClone(action);
  delete unbound.abilityRef;
  expect(
    runnerPreEncounterInstallAssessment(input, unbound, undefined, () => true)
      ?.admissible,
  ).toBe(false);
  const unknown = structuredClone(input);
  const ice = unknown.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
  ice.known = false;
  delete ice.effectiveRunQuote;
  expect(
    runnerPreEncounterInstallAssessment(unknown, action, undefined, () => true)
      ?.admissible,
  ).toBe(false);
});

it("binds the actual maintenance price, hand consumption and hand-limit loss in the existing current-step projector", () => {
  const f = prepared(),
    input = inputFor(f.state);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const action = input.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.cardId === f.program,
  )!;
  const candidate = candidates.find((c) => c.actionId === action.actionId)!;
  expect(boundCurrentStepProjection(input, candidate)).toEqual({
    liquidCreditCost: 0,
    boundaryKind: "engine_continuation",
    handInstall: { cardInstanceId: f.program, handCapacityDelta: -1 },
  });
  for (const kind of [
    "source",
    "target",
    "capability",
    "version",
    "extra_cost",
    "operational",
  ] as const) {
    const changed = structuredClone(input);
    const bound = changed.legalActions.find(
      (a) => a.actionId === action.actionId,
    )!;
    if (kind === "source")
      bound.payload!.preEncounterInstallSourceId = f.program;
    if (kind === "target") bound.payload!.cardId = f.bay;
    if (kind === "capability")
      bound.payload!.preEncounterInstallCapabilityId = 1;
    if (kind === "version") bound.expiresAtStateVersion -= 1;
    if (kind === "extra_cost") bound.costs.push({ credits: 1 });
    if (kind === "operational") changed.playerView.own.rig!.find(c => c.instanceId === f.bay)!.rezzed = false;
    expect(boundCurrentStepProjection(changed, candidate)).toBeUndefined();
  }
});

it("restores the real Bay's current hand buffer through Development and the ordinary repair action", () => {
  const f = hotPlugFixture();
  payMaintenanceEntryCost(f.state, f.bay);
  while (f.state.runner.grip.length < 6)
    f.state = apply(f.state, "runner", (a) => a.type === "draw_card");
  f.state.runner.clicks = 1;
  f.state.runner.credits = 1;
  const input = inputFor(f.state),
    repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.bay,
    )!;
  expect(repair.runnerMaintenanceHandRepairQuote).toMatchObject({
    handLimitBefore: 5,
    handLimitAfter: 6,
  });
  expect(runnerHandRepairDevelopments(input)).toContainEqual(
    expect.objectContaining({
      actionIds: [repair.actionId],
      priorityClass: "P4",
      value: 120,
    }),
  );
  const decision = chooseRunnerAction(input);
  expect(decision.actionId).toBe(repair.actionId);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: repair.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  expect(result.state.cardInstances[f.bay]!.maintenance).toBeUndefined();
  expect(result.state.runner.credits).toBe(0);
});

it("rejects drifted private hand-repair receipts without accepting another cost or source", () => {
  const f = hotPlugFixture();
  payMaintenanceEntryCost(f.state, f.bay);
  const input = inputFor(f.state),
    repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.bay,
    )!;
  for (const kind of ["source", "version", "cost", "shape"] as const) {
    const changed = structuredClone(repair),
      q = changed.runnerMaintenanceHandRepairQuote!;
    if (kind === "source") q.sourceCardInstanceId = f.program;
    if (kind === "version") q.stateVersion += 1;
    if (kind === "cost") q.cost.credits += 1;
    if (kind === "shape") Reflect.set(q, "futureIncome", 4);
    expect(() => validateRunnerMaintenanceHandRepairQuote(changed)).toThrow(
      "engine_quote_contract_failed",
    );
  }
});

it("defers hand-capacity repair when there is no current hand-buffer need", () => {
  const f = hotPlugFixture(); payMaintenanceEntryCost(f.state, f.bay);
  while (f.state.runner.grip.length > 5) {
    const id = f.state.runner.grip.pop()!; f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" }; f.state.cardInstances[id]!.faceup = false;
  }
  const input = inputFor(f.state), repair = input.legalActions.find(a => a.type === "repair_card" && a.source === f.bay)!;
  expect(runnerHandRepairDevelopments(input)).toContainEqual(expect.objectContaining({ actionIds: [repair.actionId], priorityClass: "P6", value: -2 }));
  const decision = chooseRunnerAction(input);
  expect(decision.actionId).not.toBe(repair.actionId); expect(decision.fallbackUsed).toBe(false);
});
