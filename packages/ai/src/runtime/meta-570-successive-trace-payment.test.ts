import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
afterEach(resetResidentPlanPortfolioMemory);
function original() {
  return JSON.parse(
    readFileSync(
      new URL(
        "./test-fixtures/meta-570-successive-trace-payment.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
}
it("retains the contest owner through rez, two mandatory traces and the selected bid payment", () => {
  const saved = original();
  expect(saved.provenance.checkedStates).toBe(183);
  expect(hashState(saved.state)).toBe(saved.checkpoint.stateHash);
  expect(
    Object.values(saved.checkpoint.validation).every((v) => v === true),
  ).toBe(true);
  let state: GameState = saved.state;
  const initial = state;
  if (!initial.run)
    throw new Error("Missing the native run at the checkpoint.");
  const runExecutor = planInstanceIdForProposal({
    moduleId: "runner.convert_run_window",
    dedupeKey: `run:${initial.run.runId}`,
  });
  const actions: string[] = [];
  const bids: string[][] = [];
  let support = 0;
  for (let n = 0; n < 24; n++) {
    const side = state.activeSide;
    const input =
      n === 0
        ? structuredClone(saved.checkpoint.input)
        : buildAiDecisionInput(state, side, {
            difficulty: "hard",
            eventTail: state.eventLog,
            ownDeckSnapshot: saved.deckSnapshots[side],
          });
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    if (n === 0)
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId!,
        saved.checkpoint.runtime,
      );
    const before = JSON.stringify(input),
      d = chooseAiAction(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
    const a = input.legalActions.find((x: any) => x.actionId === d.actionId)!;
    expect(a).toBeDefined();
    actions.push(a.type);
    if (side === "runner" && n === 0)
      expect(residentPlanPortfolioSnapshot(input)).toMatchObject({
        stateVersion: 182,
        pendingRunnerCostPenaltySupportOrigin: {
          rootPlanInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
          executorInstanceId: runExecutor,
          originalActionId: a.actionId,
          selectedAtStateVersion: 182,
        },
      });
    if (a.payload?.costPenaltySupportWindowId) {
      support++;
      expect(d.decisionDebug?.planFirstDecision?.executionOrigin).toMatchObject(
        {
          rootPlanInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
          leafPlanInstanceId: runExecutor,
        },
      );
    }
    if (
      side === "runner" &&
      a.type === "resolve_choice" &&
      input.playerView.pendingChoice?.kind === "bid_amount"
    ) {
      const ids = d.selectedChoices!.selectedOptionIds;
      if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string"))
        throw Error("Invalid native bid options");
      bids.push(ids);
    }
    const r = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    state = r.state;
    if (!getPlayerView(state, "runner").run) break;
  }
  expect(support).toBe(1);
  expect(bids.slice(0, 2)).toEqual([["bid_6"], ["bid_6"]]);
  expect(getPlayerView(state, "runner").own.tags).toBe(0);
  expect(
    getPlayerView(state, "runner").own.rig?.some((c) => c.definitionId === 191),
  ).toBe(false);
  expect(actions).toContain("access_card");
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  if (!replay.ok) throw Error("Replay failed");
  expect(hashState(replay.state)).toBe(hashState(state));
});
it.each(["gap", "wrong_server", "wrong_run", "foreign_executor"] as const)(
  "binds the newly selected current encounter step independently of a corrupt older movement origin: %s",
  (boundary) => {
    const saved = original(),
      input = structuredClone(saved.checkpoint.input),
      runtime = structuredClone(saved.checkpoint.runtime);
    const previous = runtime.residentPlanPortfolio;
    const oldOrigin = previous.pendingRunnerCostPenaltySupportOrigin;
    if (!oldOrigin) throw Error("Missing controlled previous movement origin");
    const oldExecutor = previous.instances.find(
      (instance: { instanceId: string }) =>
        instance.instanceId === oldOrigin.executorInstanceId,
    );
    if (!oldExecutor) throw Error("Missing controlled previous executor");
    const rez = input.eventTail.find(
      (event: { type: string; stateVersionAfter: number }) =>
        event.type === "rez_ice" &&
        event.stateVersionAfter === input.playerView.stateVersion,
    );
    if (!rez) throw Error("Missing the native revealed encounter transition");
    if (boundary === "gap")
      input.eventTail = input.eventTail.filter(
        (event: unknown) => event !== rez,
      );
    if (boundary === "wrong_server") rez.publicPayload.serverId = "rd";
    if (boundary === "wrong_run") {
      // Corrupt the old origin, not today's authoritative Engine Run facts.
      oldExecutor.moduleState.signal.windowId = `run:${input.playerView.run.runId + 1}`;
    }
    if (boundary === "foreign_executor")
      oldExecutor.parentInstanceId = "foreign";
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot.deckSnapshotId,
      runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (candidate: { actionId: string }) =>
        candidate.actionId === decision.actionId,
    );
    expect(action).toMatchObject({
      type: "continue_run",
      payload: { encounterContinue: true },
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const origin = portfolio.pendingRunnerCostPenaltySupportOrigin!;
    // The old movement head and this freshly selected encounter head are
    // different actual offers. Matching a historical version number proves
    // neither adoption nor corruption of that old head.
    expect(action.actionId).not.toBe(oldOrigin.originalActionId);
    expect(origin).toMatchObject({
      originalActionId: action.actionId,
      selectedAtStateVersion: input.playerView.stateVersion,
      rootPlanInstanceId: plan.rootPlanInstanceId,
      executorInstanceId: plan.leafExecutorInstanceId,
      sourceStepId: plan.selectedStep!.stepId,
    });
    expect(origin.selectedAtStateVersion).toBeGreaterThan(
      oldOrigin.selectedAtStateVersion,
    );
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: origin.executorInstanceId,
      stepId: origin.sourceStepId,
    });
    expect(
      portfolio.instances.find(
        (instance) => instance.instanceId === origin.executorInstanceId,
      ),
    ).toMatchObject({
      moduleId: "runner.convert_run_window",
      parentInstanceId: origin.rootPlanInstanceId,
    });
    const applied = applyAction(saved.state, {
      matchId: saved.state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: saved.state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.trace?.sourceRunId).toBe(saved.state.run.runId);
  },
);

it.each([
  "missing_completion",
  "wrong_trace",
  "wrong_choice",
  "wrong_step",
] as const)("does not adopt a foreign trace completion: %s", (boundary) => {
  const saved = original();
  let state: GameState = saved.state;
  for (let n = 0; n < 3; n++) {
    const side = state.activeSide,
      input =
        n === 0
          ? structuredClone(saved.checkpoint.input)
          : buildAiDecisionInput(state, side, {
              difficulty: "hard",
              eventTail: state.eventLog,
              ownDeckSnapshot: saved.deckSnapshots[side],
            });
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    if (n === 0)
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId!,
        saved.checkpoint.runtime,
      );
    const d = chooseAiAction(input);
    if (!d.actionId) throw Error("Missing native chosen action");
    const r = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: d.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    state = r.state;
  }
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: saved.deckSnapshots.runner,
  });
  const event = input.eventTail!.find((e) => e.stateVersionBefore === 184)!;
  if (boundary === "missing_completion")
    delete event.publicPayload.traceSuccessful;
  if (boundary === "wrong_trace") event.publicPayload.traceSourceRunId = 1;
  if (boundary === "wrong_choice")
    event.publicPayload.choiceId = "foreign_choice";
  if (boundary === "wrong_step") event.publicPayload.traceStep = "corp_bid";
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  const decision = chooseAiAction(input);
  // Corrupt completion evidence may not bridge the old payment origin. The
  // still-live run may independently select its next step from current facts.
  expect(decision.decisionDebug?.planFirstDecision?.lane).toBe("plan");
  expect(
    residentPlanPortfolioSnapshot(input)?.pendingRunnerCostPenaltySupportOrigin
      ?.selectedAtStateVersion,
  ).toBe(input.playerView.stateVersion);
});
