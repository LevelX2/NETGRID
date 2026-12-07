import { afterEach, expect, it } from "vitest";
import {
  getPlayerView,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { currentTraceStartFailureQuote } from "../../../packages/ai/src/actions/trace-start-failure-facts";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { resolvePlanBoundRunnerTraceStartFailureChoice } from "../../../packages/ai/src/runner/run-window/run-window-trace-continuation";
import { selectedRunnerTraceStartFailureOptionId } from "../../../packages/ai/src/runner/run-window/run-window-trace-start-failure-binding";
import type { PlanSchedulerContext } from "../../../packages/ai/src/plans/plan-scheduler";
import { fixture, beginRun } from "./fixture";
import { input, nativeBoundTrace } from "./ai-fixture";
afterEach(resetResidentPlanPortfolioMemory);

const mutations: Record<string, (i: any) => void> = {
  missing: (i) => delete i.playerView.trace.startReactionQuote,
  extra: (i) => (i.playerView.trace.startReactionQuote.hiddenHand = []),
  state: (i) => i.playerView.trace.startReactionQuote.stateVersion++,
  run: (i) => i.playerView.trace.startReactionQuote.runId++,
  trace: (i) => i.playerView.trace.startReactionQuote.traceId++,
  trace_source: (i) =>
    (i.playerView.trace.startReactionQuote.traceSourceCardInstanceId =
      "foreign"),
  trace_definition: (i) =>
    (i.playerView.trace.startReactionQuote.traceSourceDefinitionId = 48),
  routine: (i) => i.playerView.trace.startReactionQuote.sourceSubroutineIndex++,
  action: (i) => (i.playerView.trace.startReactionQuote.actionId = "foreign"),
  choice: (i) => (i.playerView.trace.startReactionQuote.choiceId = "foreign"),
  payment_started: (i) => (i.playerView.trace.corpBidCommitted = true),
  amount_selected: (i) => (i.playerView.trace.corpBid = 0),
  final_result: (i) =>
    (i.playerView.trace.startReactionQuote.finalResult = "successful"),
  precedence: (i) =>
    (i.playerView.trace.startReactionQuote.automaticSuccess = false),
  exposure_unknown: (i) =>
    (i.playerView.trace.startReactionQuote.successExposure.future = []),
  exposure_nan: (i) =>
    (i.playerView.trace.startReactionQuote.successExposure.amount = NaN),
  exposure_infinite: (i) =>
    (i.playerView.trace.startReactionQuote.successExposure.amount = Infinity),
  exposure_fraction: (i) =>
    (i.playerView.trace.startReactionQuote.successExposure.amount = 1.5),
  exposure_negative: (i) =>
    (i.playerView.trace.startReactionQuote.successExposure.amount = -1),
  option_extra: (i) =>
    (i.playerView.trace.startReactionQuote.options[0].future = {
      kind: "ignore",
    }),
  option_cost: (i) =>
    (i.playerView.trace.startReactionQuote.options[0].creditCost = 1),
  option_no_trash: (i) =>
    (i.playerView.trace.startReactionQuote.options[0].trashSource = false),
  option_definition: (i) =>
    (i.playerView.trace.startReactionQuote.options[0].sourceDefinitionId = 48),
  option_index: (i) =>
    (i.playerView.trace.startReactionQuote.options[0].abilityIndex = -1),
  option_index_binding: (i) =>
    i.playerView.trace.startReactionQuote.options[0].abilityIndex++,
  option_duplicate: (i) =>
    i.playerView.trace.startReactionQuote.options.push({
      ...i.playerView.trace.startReactionQuote.options[0],
    }),
  option_source: (i) =>
    (i.playerView.trace.startReactionQuote.options[0].sourceCardInstanceId =
      "foreign"),
  source_controller: (i) =>
    (i.playerView.own.rig.find((c: any) => c.definitionId === 644).controller =
      "corp"),
  source_hidden: (i) =>
    (i.playerView.own.rig.find((c: any) => c.definitionId === 644).known =
      false),
  offered_options: (i) =>
    i.legalActions[0].choiceRequirements[0].optionIds.pop(),
  offered_side: (i) => (i.legalActions[0].side = "corp"),
  offered_version: (i) => i.legalActions[0].expiresAtStateVersion--,
  offered_timing: (i) => (i.legalActions[0].timingPoint = "runner_action.main"),
  offered_cost: (i) => (i.legalActions[0].costs = [{ credits: 1 }]),
  pass_unselectable: (i) =>
    (i.playerView.pendingChoice.options.find(
      (o: any) => o.id === "pass",
    ).selectable = false),
};
it.each(Object.keys(mutations))(
  "rejects nested current quote/offer drift at reader AND DTO: %s",
  (key) => {
    const state = beginRun(fixture(461, true)),
      i = input(state),
      bad = structuredClone(i);
    mutations[key]!(bad);
    expect(() =>
      currentTraceStartFailureQuote(bad.playerView, bad.legalActions),
    ).toThrow(/trace_start_failure_quote/);
    expect(() => buildAiDecisionInputDto(bad)).toThrow(
      /trace_start_failure_quote|AI input LegalAction side mismatch/,
    );
  },
);
it("clones the closed current quote and does not mutate view, offers or input", () => {
  const state = beginRun(fixture(461, true)),
    i = input(state),
    before = structuredClone(i);
  const quote = currentTraceStartFailureQuote(i.playerView, i.legalActions)!;
  expect(quote).toEqual(i.playerView.trace!.startReactionQuote);
  quote.options[0]!.optionId = "changed";
  expect(i).toEqual(before);
  expect(
    buildAiDecisionInputDto(i).playerView.trace!.startReactionQuote,
  ).toEqual(before.playerView.trace!.startReactionQuote);
});
it.each([
  "missing",
  "wrong_root",
  "wrong_executor",
  "wrong_server",
  "wrong_kind",
])(
  "rejects an absent/foreign Run owner instead of inventing one: %s",
  (variant) => {
    const { current, previous } = nativeBoundTrace(true),
      bad = structuredClone(previous);
    if (variant === "wrong_root") bad.rootForegroundInstanceId = "foreign";
    if (variant === "wrong_executor") bad.executorInstanceId = "foreign";
    const executor = bad.instances.find(
      (x) => x.instanceId === bad.executorInstanceId,
    )!;
    if (variant === "wrong_server")
      (executor.moduleState as any).signal.serverId = "hq";
    if (variant === "wrong_kind")
      (executor.moduleState as any).kind = "economy";
    expect(() =>
      resolvePlanBoundRunnerTraceStartFailureChoice(
        { input: current } as PlanSchedulerContext,
        variant === "missing" ? undefined : bad,
      ),
    ).toThrow();
  },
);
it("separates Owner choice from exact Step/Action/Option payload completion", () => {
  const { current, previous } = nativeBoundTrace(true),
    portfolio = structuredClone(previous);
  const resolution = resolvePlanBoundRunnerTraceStartFailureChoice(
    { input: current } as PlanSchedulerContext,
    portfolio,
  )!;
  expect(resolution.origin.rootPlanInstanceId).toBe(
    previous.rootForegroundInstanceId,
  );
  expect(resolution.origin.leafPlanInstanceId).toBe(
    previous.executorInstanceId,
  );
  const choice = current.playerView.pendingChoice!,
    a = current.legalActions[0]!;
  expect(resolution.actionId).toBe(a.actionId);
  expect(
    selectedRunnerTraceStartFailureOptionId(
      current,
      a,
      choice,
      choice.options,
      portfolio,
    ),
  ).toEqual([
    current.playerView.trace!.startReactionQuote!.options[0]!.optionId,
  ]);
  for (const change of [
    (s: any) => (s.choiceId = "foreign"),
    (s: any) => (s.actionId = "foreign"),
    (s: any) => s.observedAtStateVersion--,
    (s: any) => (s.sourceCardInstanceId = "foreign"),
    (s: any) => (s.selectedOptionId = "foreign"),
  ]) {
    const bad = structuredClone(portfolio),
      s = (
        bad.instances.find((x) => x.instanceId === bad.executorInstanceId)!
          .moduleState as any
      ).traceStartFailureChoiceBinding;
    change(s);
    expect(() =>
      selectedRunnerTraceStartFailureOptionId(
        current,
        a,
        choice,
        choice.options,
        bad,
      ),
    ).toThrow();
  }
  const wrongRoot = structuredClone(portfolio);
  wrongRoot.rootForegroundInstanceId = "foreign";
  expect(() =>
    selectedRunnerTraceStartFailureOptionId(
      current,
      a,
      choice,
      choice.options,
      wrongRoot,
    ),
  ).toThrow();
});
it("never exports Runner-private capability choices to a Corp actor", () => {
  const state = beginRun(fixture(461, true)),
    view = getPlayerView(state, "corp");
  expect(
    currentTraceStartFailureQuote(view, getLegalActions(state, "corp")),
  ).toBeUndefined();
  const runnerQuote = getPlayerView(state, "runner").trace?.startReactionQuote;
  if (!runnerQuote)
    throw Error(
      "actual Runner-private quote required by the wrong-side control",
    );
  const bad = structuredClone(view);
  bad.trace!.startReactionQuote = runnerQuote;
  expect(() => currentTraceStartFailureQuote(bad, [])).toThrow(/wrong_side/);
});
