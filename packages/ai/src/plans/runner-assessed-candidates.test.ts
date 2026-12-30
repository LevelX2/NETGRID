import { expect, it, vi } from "vitest";
import { currentLegalActionsById } from "../actions/current-legal-action";
import { withDecisionDerivedCache } from "../decision-derived-cache";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import {
  aiInput,
  legalAction,
} from "../semantic-ai-runtime-cutover.test-support";
import type { PlanSchedulerContext } from "./plan-scheduler";
import { runnerAssessedCandidates } from "./runner-assessed-candidates";

function fixture() {
  const credit = legalAction("income", "runner", "gain_credit", "Credit", {
    clicks: 1,
    credits: 0,
  });
  const input = aiInput("runner", [credit]);
  const context: PlanSchedulerContext = {
    input,
    actionCandidates: buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: input.playerView.stateVersion,
    }),
    turnKey: "runner:1",
  };
  const signal = { actionId: credit.actionId };
  const build = vi.fn((frame: PlanSchedulerContext, request: typeof signal) =>
    frame.actionCandidates
      .filter(
        (candidate) =>
          candidate.actionId === request.actionId &&
          candidate.stateVersion === frame.input.playerView.stateVersion &&
          currentLegalActionsById(frame.input).has(request.actionId) &&
          !frame.actionDispositions?.some(
            (d) => d.actionId === request.actionId,
          ),
      )
      .map((candidate) => ({ candidate, stepValue: 1 })),
  );
  return { context, signal, build, routes: runnerAssessedCandidates(build) };
}

it("hands each signal's assessed candidates to its own route once", () => {
  const { context, signal, build, routes } = fixture();
  const unavailable = { actionId: "absent" };
  withDecisionDerivedCache(() => {
    expect(routes.hasRoute(context, signal)).toBe(true);
    expect(routes.hasRoute(context, unavailable)).toBe(false);
    const candidates = routes.materialize(context, signal);
    expect(candidates.map((c) => c.candidate.actionId)).toEqual([
      signal.actionId,
    ]);
    expect(routes.materialize(context, unavailable)).toEqual([]);
    expect(build).toHaveBeenCalledTimes(2);
    // Materialized arrays belong to their caller.
    candidates.length = 0;
    expect(routes.materialize(context, signal)).toHaveLength(1);
    expect(build).toHaveBeenCalledTimes(3);
  });
});

it("passes the latest assessment with each concrete value to materialization once", () => {
  const { context, signal, build, routes } = fixture();
  withDecisionDerivedCache(() => {
    const first = routes.assess(context, signal);
    expect(first.map((entry) => entry.stepValue)).toEqual([1]);
    build.mockReturnValueOnce([
      { candidate: context.actionCandidates[0]!, stepValue: 17 },
    ]);
    const second = routes.assess(context, signal);
    expect(second.map((entry) => entry.stepValue)).toEqual([17]);
    const materialized = () =>
      routes.materialize(context, signal).map(({ candidate, stepValue }) => ({
        actionId: candidate.actionId,
        stateVersion: candidate.stateVersion,
        stepValue,
      }));
    const expected = {
      actionId: signal.actionId,
      stateVersion: context.input.playerView.stateVersion,
    };
    expect(materialized()).toEqual([{ ...expected, stepValue: 17 }]);
    expect(build).toHaveBeenCalledTimes(2);
    expect(materialized()).toEqual([{ ...expected, stepValue: 1 }]);
    expect(build).toHaveBeenCalledTimes(3);
  });
});

it.each([
  "state version",
  "timing point",
  "side",
  "legal actions",
  "semantic candidates",
  "disposition",
])("rechecks an assessed offer after a change to %s", (change) => {
  const { context, signal, routes } = fixture();
  withDecisionDerivedCache(() => {
    expect(routes.hasRoute(context, signal)).toBe(true);
    if (change === "state version") context.input.playerView.stateVersion++;
    if (change === "timing point")
      context.input.playerView.timingPoint = "access.resolve_card";
    if (change === "side") context.input.side = "corp";
    if (change === "legal actions") context.input.legalActions = [];
    if (change === "semantic candidates") context.actionCandidates = [];
    if (change === "disposition")
      context.actionDispositions = [
        {
          actionId: signal.actionId,
          ownerModuleId: "runner.economy",
          disposition: "explicitly_nonproductive",
          evidenceCode: "covered_by_reserve",
        },
      ];
    expect(routes.materialize(context, signal)).toEqual([]);
  });
});

it("does not share candidates between different contexts, signal instances or decisions", () => {
  const { context, signal, build, routes } = fixture();
  withDecisionDerivedCache(() => {
    expect(routes.hasRoute(context, signal)).toBe(true);
    routes.materialize({ ...context }, signal);
    routes.materialize(context, { ...signal });
    expect(build).toHaveBeenCalledTimes(3);
  });
  withDecisionDerivedCache(() => {
    expect(routes.materialize(context, signal)).toHaveLength(1);
    expect(build).toHaveBeenCalledTimes(4);
  });
});

it("revalidates choices whose selectable options change inside the same window", () => {
  const { context, signal } = fixture();
  const option = { id: "target", label: "Target", selectable: true };
  context.input.playerView.pendingChoice = {
    choiceId: "target-choice",
    side: "runner",
    source: "p3_36.expose_installed_card:test",
    prompt: "Expose",
    kind: "select_cards",
    options: [option],
    minSelections: 0,
    maxSelections: 1,
    stateVersion: context.input.playerView.stateVersion,
    visibility: "hidden_info_barrier",
  };
  const routes = runnerAssessedCandidates((frame: PlanSchedulerContext) =>
    frame.input.playerView.pendingChoice!.options[0]!.selectable
      ? frame.actionCandidates.map((candidate) => ({ candidate, stepValue: 1 }))
      : [],
  );
  withDecisionDerivedCache(() => {
    expect(routes.hasRoute(context, signal)).toBe(true);
    option.selectable = false;
    expect(routes.materialize(context, signal)).toEqual([]);
  });
});
