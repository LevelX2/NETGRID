import { afterEach, expect, it } from "vitest";
import { hashState, replayEvents } from "@netgrid/engine";
import { gravekeeperFixture } from "../../../../../tests/cards/gravekeeper/fixture";
import {
  simonGravesSetup,
  startRdAccess,
} from "../../../../../tests/cards/rip-access/fixture";
import { assessRunnerAccessTrashImpact } from "./runner-access-trash-impact";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import { addInstalledRunnerProgramForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { counters: 1, rez: true, breaker: true, trash: true },
  { counters: 2, rez: false, breaker: true, trash: true },
  { counters: 0, rez: false, breaker: true, trash: false },
  { counters: 1, rez: true, breaker: false, trash: false },
])(
  "weighs Gravekeeper after access (advancement $counters, rez $rez, breaker $breaker)",
  ({ counters, rez, breaker, trash }) => {
    const f = gravekeeperFixture({ counters, rez, copies: 0 });
    const program = addInstalledRunnerProgramForTest(
      f.state,
      breaker ? 1192 : 144,
      "rip-access",
    );
    f.state.runner.credits = 3;
    // Controlled run and Corp target. The Runner chooses freely at trash time.
    const access = f.access();
    const option = access.pendingChoice?.options.find(
      (o) => o.value === program,
    );
    const window = option ? applyChoice(access, "corp", option.id) : access;
    const marks = breaker ? counters : 0;
    expect(cardCounterAmount(window, program, "rip")).toBe(marks);
    const input = nativeInput(window, "runner");
    const offered = input.legalActions.find(
      (a) => a.type === "trash_accessed_card" && a.source === input.playerView.run!.accessedCard!.instanceId,
    );
    expect(offered?.payload?.accessTrashTotalCost).toBe(0);
    const decline = input.legalActions.find((a) => a.type === "decline_trash");
    expect(decline).toBeDefined();
    const decision = chooseAiAction(input);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(plan.route).toMatchObject({
      stepId: plan.selectedStep!.stepId,
      planInstanceId: plan.leafExecutorInstanceId,
      actionId: decision.actionId,
      stateVersion: window.stateVersion,
    });
    expect(decision.actionId).toBe((trash ? offered : decline)!.actionId);
    const end = apply(
      window,
      "runner",
      (a) => a.actionId === decision.actionId,
    );
    expect(end.corp.archives.includes(f.source)).toBe(trash);
    expect(end.runner.credits).toBe(window.runner.credits);
    expect(end.runner.clicks).toBe(window.runner.clicks);
    expect(cardCounterAmount(end, program, "rip")).toBe(marks);
    expect(
      replayEvents(f.state, end.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
  },
);

it.each([
  { id: 1169, rez: true, cost: 0, trash: true },
  { id: 1169, rez: false, cost: 0, trash: false },
  { id: 1177, rez: true, cost: 4, trash: false },
])(
  "respects activation and price for RIP source $id (rez $rez)",
  ({ id, rez, cost, trash }) => {
    const { state, source, breaker } = simonGravesSetup(rez, id);
    state.runner.credits = 10;
    const access = startRdAccess(state, "r1");
    const option = access.pendingChoice?.options.find(
      (o) => o.value === breaker,
    );
    const window = option ? applyChoice(access, "corp", option.id) : access;
    const input = nativeInput(window, "runner");
    const offer = input.legalActions.find(
      (a) => a.type === "trash_accessed_card" && a.source === input.playerView.run!.accessedCard!.instanceId,
    )!;
    expect(offer.payload?.accessTrashTotalCost).toBe(cost);
    const impact = assessRunnerAccessTrashImpact({
      input,
      trashAction: offer,
      economyReserve: 0,
    });
    expect(impact?.impactClasses.includes("icebreaker_rip")).toBe(rez);
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(trash ? "trash_accessed_card" : "decline_trash");
    const end = apply(window, "runner", (a) => a.actionId === action.actionId);
    expect(end.corp.archives.includes(source)).toBe(trash);
    expect(cardCounterAmount(end, breaker, "rip")).toBe(rez ? 1 : 0);
    expect(
      replayEvents(state, end.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
  },
);
