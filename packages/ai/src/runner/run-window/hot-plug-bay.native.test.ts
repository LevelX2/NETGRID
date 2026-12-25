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
import { validatePreEncounterInstallQuote } from "../../actions/pre-encounter-install-quote";
import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { visibleRunnerPreEncounterInstallQuote } from "../../../../engine/src/game/view/runner-pre-encounter-install-quote";
import { projectLegalActionForQuote } from "../../../../engine/src/game/action-quote-projection";
import { chooseRunnerAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerPreEncounterInstallAssessment } from "./run-window-grip-install";
import { runnerRunRiskContractReassessment } from "./run-window-assessment";
import { quoteRunnerRunRiskReserve } from "../../run-analysis/runner-run-risk-reserve";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import {
  applyAction,
  hashState,
  replayEvents,
  getPlayerView,
  getLegalActions,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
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

it("keeps the reserve on the fresh hand and complete path without spending the path twice", () => {
  const f = prepared(),
    input = inputFor(f.state);
  const action = input.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.cardId === f.program,
  )!;
  const q = validatePreEncounterInstallQuote(action)!;
  if (!q.complete) throw Error("Missing native installation quote");
  const origin: RunnerRunOrigin = {
    runRiskContract: {
      schemaVersion: "runner-run-risk-contract-v1",
      serverId: "hq",
      observedAtStateVersion: input.playerView.stateVersion,
      runCommitment: "full_path",
      unrezzedIceRisk: 0,
      runnerCreditsAtEntry: input.playerView.own.credits,
      runnerHandCountAtEntry: input.playerView.own.gripOrHq.length,
      visibleDuringRunRezSupport: false,
      evidenceCodes: [],
      reserveQuote: quoteRunnerRunRiskReserve({
        purpose: "access",
        riskTolerance: "standard",
        visibleCoverage: "none",
        knownPathCost: 0,
        creditsAfterKnownPath: input.playerView.own.credits,
        unknownIceCount: 0,
        unknownIcePositions: [],
        corpRezCredits: input.playerView.opponent.credits,
        corpRezExposureActive: false,
        riskCreditBuffer: 0,
        runnerGripCount: input.playerView.own.gripOrHq.length,
        requiredAccessHandBuffer: 0,
        informationProbeAllowed: false,
        runnerRig: input.playerView.own.rig,
      }),
    },
  };
  let checked = false;
  const assessment = runnerPreEncounterInstallAssessment(
    input,
    action,
    origin,
    (payment, fresh, path) => {
      checked = true;
      expect(fresh.playerView.own.gripOrHq).toHaveLength(0);
      // The reserve must see the actual installed rig and its operational
      // state, not the presentation metadata/order of the quote.
      const operationalRig = (rig: NonNullable<typeof q.after.own.rig>) =>
        rig.map(({ instanceId, definitionId, strength, maintenance, counters,
          subtypes, installedAsRunnerProgram, rezzed }) => ({
          instanceId, definitionId, strength, maintenance, counters,
          subtypes, installedAsRunnerProgram, rezzed,
        })).sort((a, b) => a.instanceId.localeCompare(b.instanceId));
      expect(operationalRig(fresh.playerView.own.rig!)).toEqual(
        operationalRig(q.after.own.rig!),
      );
      expect(payment.budget.credits).toBe(q.after.own.credits);
      const reserve = runnerRunRiskContractReassessment(
        fresh,
        origin,
        payment,
        path,
      );
      expect(reserve?.currentReserveQuote?.creditsAfterKnownPath).toBe(
        path.creditsAfterPath,
      );
      expect(reserve?.currentReserveQuote?.knownPathCost).toBe(
        payment.budget.credits - path.creditsAfterPath,
      );
      return reserve?.decision === "preserve_continuation";
    },
  );
  expect(checked).toBe(true);
  expect(assessment?.admissible).toBe(true);
});

it.each([
  [2, 5, true],
  [3, 4, false],
  [3, 5, true],
] as const)(
  "binds the actual program-count transition (%s installed, %s credits, install %s)",
  (count, credits, install) => {
    let f = hotPlugFixture(false, "Millipede");
    for (const id of [226, 228, 285].slice(0, count)) {
      const card = moveRunnerCardCopyToGrip(f.state, id);
      f.state = apply(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === card,
      );
    }
    for (const id of f.state.runner.grip.filter((id) => id !== f.program)) {
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    f.state.runner.grip = [f.program];
    f = openHotPlug(f);
    f.state.runner.credits = credits;
    const before = structuredClone(f.state),
      i = inputFor(before),
      unchanged = hashState(before);
    const offered = i.legalActions.find(
      (a) => a.type === "install_card" && a.payload?.cardId === f.program,
    )!;
    const q = validatePreEncounterInstallQuote(offered)!;
    expect(q.complete).toBe(true);
    if (!q.complete) throw Error("Missing native install projection");
    expect(q.after.servers.find((s) => s.id === "hq")!.ice[0]!.strength).toBe(
      count === 3 ? 2 : 1,
    );
    expect(offered.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(0);
    expect(q.after.own.credits).toBe(credits);
    expect(q.after.own.maxHandSize).toBe(i.playerView.own.maxHandSize - 1);
    const decision = chooseRunnerAction(i);
    expect(hashState(before)).toBe(unchanged);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(install ? "install_card" : "continue_run");
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    const after = applyAction(before, {
      matchId: before.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: before.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!after.ok) throw Error(JSON.stringify(after.error));
    expect(after.state.runner.credits).toBe(credits);
    expect(after.state.runner.rig.programs.includes(f.program)).toBe(install);
    if (install)
      expect(
        getPlayerView(after.state, "runner").servers.find((s) => s.id === "hq")!
          .ice[0]!.strength,
      ).toBe(q.after.servers.find((s) => s.id === "hq")!.ice[0]!.strength);
    expect(
      replayEvents(before, after.state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after.state));
    if (install) {
      let state = after.state;
      for (
        let n = 0;
        n < 16 &&
        state.run &&
        ["approach_ice", "encounter_ice"].includes(state.run.phase);
        n++
      ) {
        const current = inputFor(state),
          next = chooseRunnerAction(current);
        expect(next.fallbackUsed || next.timeoutUsed).toBe(false);
        const head = current.legalActions.find(
          (a) => a.actionId === next.actionId,
        );
        if (!head) throw Error("No current native continuation head");
        const result = applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: head.actionId,
          clientKnownStateVersion: state.stateVersion,
          ...(next.selectedChoices
            ? { selectedChoices: next.selectedChoices }
            : {}),
        });
        if (!result.ok) throw Error(JSON.stringify(result.error));
        state = result.state;
      }
      expect(state.run).toBeDefined();
      expect(state.run!.phase).not.toBe("encounter_ice");
      expect(state.run!.phase).not.toBe("approach_ice");
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(state));
    }
  },
);

it("recomputes another fort's relative ICE and strips all private install facts from ordinary offers", () => {
  const f = hotPlugFixture(false, "Simple Sentry ICE");
  for (const id of [226, 228, 285]) {
    const card = moveRunnerCardCopyToGrip(f.state, id);
    f.state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === card,
    );
  }
  const relative = addRezzedCorpIceForTest(
    f.state,
    670,
    "rd",
    "other_fort_relative",
  );
  const opened = openHotPlug(f),
    before = hashState(opened.state),
    view = getPlayerView(opened.state, "runner");
  const a = view.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.cardId === f.program,
  )!;
  const q = validatePreEncounterInstallQuote(a)!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error("Missing native board");
  const relativeRef = opened.state.cardInstances[relative]!.publicInstallation;
  expect(relativeRef).toBeDefined();
  expect(relativeRef).not.toBe(relative);
  expect(view.servers.find((s) => s.id === "rd")!.ice[0]).toMatchObject({
    instanceId: relativeRef, definitionId: 670, strength: 1,
  });
  expect(q.after.servers.find((s) => s.id === "rd")!.ice.find(
    (c) => c.instanceId === relativeRef,
  )).toMatchObject({ definitionId: 670, strength: 2 });
  for (const side of ["runner", "corp"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(opened.state, side))),
    ).not.toContain("runnerPreEncounterInstallQuote");
  expect(hashState(opened.state)).toBe(before);
});

it("keeps newly revealed identities behind the native submission boundary", () => {
  const f = hotPlugFixture(false, "Simple Sentry ICE");
  const secret = addRezzedCorpIceForTest(f.state, 670, "rd", "still_hidden");
  f.state.cardInstances[secret]!.rezzed = false;
  f.state.cardInstances[secret]!.faceup = false;
  const opened = openHotPlug(f),
    i = inputFor(opened.state);
  const a = i.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.cardId === f.program,
  )!;
  const before = hashState(opened.state);
  const nativeOffers = getLegalActions(opened.state, "runner").filter(
    (offer) => offer.actionId === a.actionId,
  );
  expect(nativeOffers).toHaveLength(1);
  const native = nativeOffers[0]!;
  const iceId = opened.state.run!.preEncounterInstallWindow!.iceId;
  expect(native).toMatchObject({
    actionId: a.actionId, source: a.source, type: "install_card",
    expiresAtStateVersion: opened.state.stateVersion,
    payload: { iceId, cardId: f.program },
    costs: a.costs,
  });
  // Actor-side offers use an opaque ice reference; the native quote owner
  // must be called with the exact current internal offer, not that view.
  expect(a.payload?.iceId).not.toBe(iceId);
  const q = visibleRunnerPreEncounterInstallQuote(opened.state, native, () => {
    const after = projectLegalActionForQuote(opened.state, native);
    after.cardInstances[secret]!.rezzed = true;
    after.cardInstances[secret]!.faceup = true;
    return after;
  });
  expect(q).toMatchObject({ complete: false, reason: "unresolved_transition" });
  expect(q).not.toHaveProperty("after");
  expect(hashState(opened.state)).toBe(before);
});

it.each([
  "missing",
  "version",
  "source",
  "target",
  "cost",
  "geometry",
  "strength",
  "extra",
])("rejects a drifted native installation quote: %s", (kind) => {
  const f = prepared(),
    i = inputFor(f.state);
  const a = structuredClone(
    i.legalActions.find(
      (a) => a.type === "install_card" && a.payload?.cardId === f.program,
    )!,
  );
  const q = a.runnerPreEncounterInstallQuote!;
  if (kind === "missing") delete a.runnerPreEncounterInstallQuote;
  if (kind === "version") q.stateVersion++;
  if (kind === "source") q.sourceCardInstanceId = "foreign";
  if (kind === "target") q.targetCardInstanceId = "foreign";
  if (kind === "cost") q.costs.push({ credits: 1 });
  if (kind === "geometry") q.iceId = "foreign";
  if (kind === "extra") Reflect.set(q, "hiddenDeck", ["secret"]);
  if (kind === "strength" && q.complete)
    q.after.servers.find(
      (s) => s.id === "hq",
    )!.ice[0]!.effectiveRunQuote!.effectiveStrength = NaN;
  expect(() => validatePreEncounterInstallQuote(a)).toThrow(
    "engine_quote_contract_failed",
  );
});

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
    if (kind === "operational")
      changed.playerView.own.rig!.find((c) => c.instanceId === f.bay)!.rezzed =
        false;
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
  const f = hotPlugFixture();
  payMaintenanceEntryCost(f.state, f.bay);
  while (f.state.runner.grip.length > 5) {
    const id = f.state.runner.grip.pop()!;
    f.state.runner.stack.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    f.state.cardInstances[id]!.faceup = false;
  }
  const input = inputFor(f.state),
    repair = input.legalActions.find(
      (a) => a.type === "repair_card" && a.source === f.bay,
    )!;
  expect(runnerHandRepairDevelopments(input)).toContainEqual(
    expect.objectContaining({
      actionIds: [repair.actionId],
      priorityClass: "P6",
      value: -2,
    }),
  );
  const decision = chooseRunnerAction(input);
  expect(decision.actionId).not.toBe(repair.actionId);
  expect(decision.fallbackUsed).toBe(false);
});
