import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { reconcileSelectedRunnerCostPenaltySupportOrigin } from "./run-window-cost-continuation";
import type { PlanSchedulerResult } from "../../plans/plan-scheduler";
function original(d: number) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta592-r8-g03-sequential-trace.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ).checkpoints.find((x: any) => x.decision === d).checkpoint;
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  return { cp, input };
}
afterEach(resetResidentPlanPortfolioMemory);
it("retains the direct central run root across both real Pocket traces and Chiba support (SP-168)", () => {
  const initial = original(124).cp.runtime.residentPlanPortfolio;
  let originalActionId: string | undefined;
  let originalSelectedAtStateVersion: number | undefined;
  for (const d of [124, 126, 127]) {
    const { cp, input } = original(d);
    if (d === 124)
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot.deckSnapshotId,
        cp.runtime,
      );
    const before = JSON.stringify(input),
      z = chooseAiAction(input),
      p = residentPlanPortfolioSnapshot(input)!;
    expect(JSON.stringify(input)).toBe(before);
    if (d === 124 || d === 126) {
      const offer = currentOffer(input, d === 124 ? "continue_run" : "resolve_choice");
      expect(z.actionId).toBe(offer.actionId);
      originalActionId = offer.actionId;
      originalSelectedAtStateVersion = offer.expiresAtStateVersion;
    }
    expect(z.fallbackUsed || z.timeoutUsed).toBe(false);
    expect(p.rootForegroundInstanceId).toBe(initial.rootForegroundInstanceId);
    expect(p.executorInstanceId).toBe(initial.executorInstanceId);
    expect(p.stateVersion).toBe(input.playerView.stateVersion);
    expect(p.pendingRunnerCostPenaltySupportOrigin).toMatchObject({
      rootPlanInstanceId: initial.rootForegroundInstanceId,
      executorInstanceId: initial.executorInstanceId,
      selectedAtStateVersion: originalSelectedAtStateVersion,
      originalActionId,
    });
    if (d === 126)
      expect(z.selectedChoices?.selectedOptionIds).toEqual(["bid_6"]);
    if (d === 127) {
      const a = input.legalActions.find((a: any) => a.actionId === z.actionId)!;
      expect(a.payload.costPenaltySupportOriginalActionId).toBe(originalActionId);
      expect(a.payload.costPenaltySupportWindowId).toBe(126);
      expect(
        input.playerView.own.rig.find(
          (card: { instanceId: string }) => card.instanceId === a.source,
        )?.definitionId,
      ).toBe(191);
    }
  }
});
it.each([
  "valid",
  "wrong_run",
  "wrong_server",
  "wrong_target",
  "wrong_signal",
  "wrong_root",
  "wrong_executor",
  "wrong_pending_root",
  "wrong_pending_executor",
  "missing_pending",
  "missing_target",
  "wrong_step",
  "missing_event",
  "corp_actor",
  "foreign_trace",
  "nontrace_effect",
])(
  "advances a completed trace only with its exact direct run root: %s",
  (variant) => {
    const { cp, input } = original(124),
      previous = cp.runtime.residentPlanPortfolio,
      pending = previous.pendingRunnerCostPenaltySupportOrigin,
      root = previous.instances.find(
        (p: any) => p.instanceId === previous.rootForegroundInstanceId,
      ),
      event = input.eventTail.find((e: any) => e.stateVersionBefore === 122);
    if (variant === "wrong_run") input.playerView.run.runId += 1;
    if (variant === "wrong_server")
      input.playerView.run.attackedServerId = "hq";
    if (variant === "wrong_target") root.target.id = "hq";
    if (variant === "wrong_signal") root.moduleState.signal.serverId = "hq";
    if (variant === "wrong_root")
      previous.rootForegroundInstanceId = "foreign-root";
    if (variant === "wrong_executor")
      previous.executorInstanceId = "foreign-executor";
    if (variant === "wrong_pending_root")
      pending.rootPlanInstanceId = "foreign-root";
    if (variant === "wrong_pending_executor")
      pending.executorInstanceId = "foreign-executor";
    if (variant === "missing_pending")
      delete previous.pendingRunnerCostPenaltySupportOrigin;
    if (variant === "missing_target") delete root.target;
    if (variant === "wrong_step")
      pending.sourceStepId = "run.encounter_ice:121";
    if (variant === "missing_event")
      input.eventTail = input.eventTail.filter((e: any) => e !== event);
    if (variant === "corp_actor") event.publicPayload.actor = "corp";
    if (variant === "foreign_trace") event.publicPayload.traceSourceRunId = 118;
    if (variant === "nontrace_effect")
      event.publicPayload.effectKind = "not-trace";
    const result: Extract<PlanSchedulerResult, { lane: "engine_window" }> = {
      lane: "engine_window",
      actionId: input.legalActions[0].actionId,
      origin: {
        rootPlanInstanceId: "run:119",
        leafPlanInstanceId: "rules.window_resolution",
        side: "runner",
        windowKind: "run",
        windowId: "run.encounter_ice:123",
        stateVersion: 123,
        timingPoint: "run.encounter_ice",
      },
      portfolio: structuredClone(previous),
      diagnostics: [
        { stage: "window", code: "engine_window_single_legal_resolution" },
      ],
    };
    reconcileSelectedRunnerCostPenaltySupportOrigin(input, result, previous);
    expect(result.portfolio!.stateVersion).toBe(
      variant === "valid" ? input.playerView.stateVersion : previous.stateVersion,
    );
    if (variant !== "valid")
      expect(result.portfolio!.pendingRunnerCostPenaltySupportOrigin).toEqual(
        previous.pendingRunnerCostPenaltySupportOrigin,
      );
  },
);
import { getPlayerView, hashGameState, replayEvents } from "@netgrid/engine";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  nativeTraceStep,
  releaseSequentialTraceFixtures,
  sequentialTraceFixture,
} from "./meta-592-sequential-trace.test-support";
afterEach(releaseSequentialTraceFixtures);

it.each([
  { credits: 9, extraHqIce: false, restored: false },
  { credits: 9, extraHqIce: true, restored: true },
  { credits: 12, extraHqIce: false, restored: false },
])(
  "executes current sequential traces with exact payment ownership (%j)",
  (config) => {
    const hashes: string[] = [];
    for (let repeat = 0; repeat < 2; repeat++) {
      const f = sequentialTraceFixture(config.credits, config.extraHqIce);
      let state = f.state;
      const beforeRun = structuredClone(state);
      const inputFor = (current = state) =>
        buildAiDecisionInput(current, "runner", {
          difficulty: "hard",
          ownDeckSnapshot: f.ownDeckSnapshot,
        });
      const start = inputFor();
      const offeredRun = start.legalActions.find(
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      );
      assert.ok(offeredRun);
      // This regression declares the R&D run; unrelated main-phase strategy is
      // outside the trace-continuation contract. The action is Engine-made.
      start.legalActions = [offeredRun];
      start.playerView.legalActions = start.legalActions;
      start.planningStateIdentity = buildPlanningStateIdentity(start);
      const run = chooseAiAction(start),
        origin = run.decisionDebug?.planFirstDecision;
      expect(run).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
        actionId: offeredRun.actionId,
      });
      assert.ok(origin?.rootPlanInstanceId);
      expect(origin.selectedPlan?.moduleId).toBe("runner.pressure_central");
      if (config.restored) {
        const saved = exportAiRuntimeCheckpoint(
          start,
          f.ownDeckSnapshot.deckSnapshotId,
        );
        releaseAiMatchRuntime(state.matchId);
        restoreAiRuntimeCheckpoint(
          start,
          f.ownDeckSnapshot.deckSnapshotId,
          saved,
          { preserveLiveCommitment: true },
        );
        expect(chooseAiAction(start).actionId).toBe(run.actionId);
      }
      state = nativeTraceStep(state, offeredRun, run.selectedChoices);
      const runReplay = replayEvents(
        beforeRun,
        state.eventLog.slice(beforeRun.eventLog.length),
      );
      expect(runReplay.actualFinalStateHash).toBe(hashGameState(state));
      // Controlled current liquidity after a genuinely admitted Run. The test
      // does not claim a native cause for this budget change or Run admission
      // at this smaller budget. All following facts are newly Engine-quoted.
      state.runner.credits = config.credits;
      const initial = structuredClone(state);
      const runId = state.run?.runId;
      let secondBid:
        | {
            actionId: string;
            selectedChoices: typeof run.selectedChoices;
            version: number;
          }
        | undefined;
      let supportCount = 0,
        completed = false;
      for (let guard = 0; guard < 24; guard++) {
        const traces = state.run?.traceSuccessBySubroutineIndex;
        if (traces?.[0] === false && traces[1] === false) {
          completed = true;
          break;
        }
        const selection = selectAiDecisionSideForState(state);
        assert.ok(selection.side);
        if (selection.side === "corp") {
          // Controlled opponent: zero bid on both traces; Corp strategy is not
          // the subject of this Runner ownership regression.
          const choice = getPlayerView(state, "corp").pendingChoice;
          if (choice) {
            expect(choice).toMatchObject({ side: "corp", kind: "bid_amount" });
            const zero = choice.options.find((o) => o.value === 0);
            const action = selection.legalActions.find(
              (a) => a.type === "resolve_choice",
            );
            assert.ok(zero && action);
            state = nativeTraceStep(state, action, {
              choiceId: choice.choiceId,
              selectedOptionIds: [zero.id],
            });
          } else {
            const pass = selection.legalActions.find(
              (a) => a.type === "decline_rez",
            );
            assert.ok(pass);
            state = nativeTraceStep(state, pass);
          }
          continue;
        }
        const input = inputFor(),
          before = JSON.stringify(input);
        const decision = chooseAiAction(input);
        expect(decision).toMatchObject({
          fallbackUsed: false,
          timeoutUsed: false,
        });
        expect(JSON.stringify(input)).toBe(before);
        // A forced Engine window has its own execution origin. The resident
        // direct run parent, rather than that diagnostic window root, persists.
        expect(
          residentPlanPortfolioSnapshot(input)?.rootForegroundInstanceId,
        ).toBe(origin.rootPlanInstanceId);
        expect(state.run?.runId).toBe(runId);
        const action = input.legalActions.find(
          (a) => a.actionId === decision.actionId,
        );
        assert.ok(action);
        if (
          input.playerView.pendingChoice?.kind === "bid_amount" &&
          state.run?.traceSuccessBySubroutineIndex?.[0] === false &&
          !action.payload?.costPenaltySupportOriginalActionId &&
          !secondBid
        ) {
          secondBid = {
            actionId: action.actionId,
            selectedChoices: structuredClone(decision.selectedChoices),
            version: state.stateVersion,
          };
          const optionIds = decision.selectedChoices?.selectedOptionIds;
          assert.ok(Array.isArray(optionIds));
          expect(optionIds).toHaveLength(1);
          const selected = input.playerView.pendingChoice.options.find(
            (o) => o.id === optionIds[0],
          );
          expect(selected?.value).toBe(6);
        }
        if (action.source === f.chiba) {
          supportCount++;
          assert.ok(secondBid);
          const window = state.runnerCostPenaltySupportWindow;
          assert.ok(window);
          expect(window).toMatchObject({
            originalActionId: secondBid.actionId,
            paymentContext: "runner_trace_bid",
            amountDue: 6,
          });
          expect(action.payload).toMatchObject({
            costPenaltySupportOriginalActionId: secondBid.actionId,
            costPenaltySupportWindowId: window.windowId,
            costPenaltySupportAmountDue: window.amountDue,
          });
          expect(
            residentPlanPortfolioSnapshot(input)
              ?.pendingRunnerCostPenaltySupportOrigin,
          ).toMatchObject({
            rootPlanInstanceId: origin.rootPlanInstanceId,
            executorInstanceId: origin.leafExecutorInstanceId,
            originalActionId: secondBid.actionId,
            selectedAtStateVersion: secondBid.version,
          });
        }
        if (action.payload?.runnerCostPenaltySupportContinuation === true) {
          assert.ok(secondBid);
          expect(action.actionId).toBe(secondBid.actionId);
          expect(decision.selectedChoices).toEqual(secondBid.selectedChoices);
        }
        const creditsBefore = state.runner.credits;
        state = nativeTraceStep(state, action, decision.selectedChoices);
        if (action.source === f.chiba) {
          expect(state.runner.credits).toBe(creditsBefore + 3);
          expect(state.runner.heap).toContain(f.chiba);
        }
      }
      expect(completed).toBe(true);
      expect(state.run?.encounteredIceId).toBe(f.pocket);
      expect(supportCount).toBe(config.credits === 9 ? 1 : 0);
      expect(state.runner.tags).toBe(initial.runner.tags);
      expect(state.runner.credits).toBe(0);
      expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
      expect(state.cardInstances[f.quiet]?.counters?.bit).toBe(2);
      expect(state.runner.rig.resources.includes(f.chiba)).toBe(
        config.credits === 12,
      );
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashGameState(state));
      hashes.push(hashGameState(state));
    }
    expect(hashes[0]).toBe(hashes[1]);
  },
);
