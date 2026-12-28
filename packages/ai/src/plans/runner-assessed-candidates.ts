import { currentLegalActionsById } from "../actions/current-legal-action";
import { decisionDerivedValue } from "../decision-derived-cache";
import type {
  PlanMaterialization,
  PlanSchedulerContext,
} from "./plan-scheduler";

type Candidates = PlanMaterialization["candidates"];

type Assessment = {
  context: PlanSchedulerContext;
  actions: ReturnType<typeof currentLegalActionsById>;
  actionCandidates: PlanSchedulerContext["actionCandidates"];
  actionDispositions: PlanSchedulerContext["actionDispositions"];
  candidates: Candidates;
};

/** Pass an assessment's candidates to its own materialization once.
 * Discovery and each new assessment still revalidate the owner's signal.
 * Choice options must always be checked against the live window. */
export function runnerAssessedCandidates<Signal extends object>(
  build: (context: PlanSchedulerContext, signal: Signal) => Candidates,
) {
  function assessments(context: PlanSchedulerContext) {
    return decisionDerivedValue(
      context.input,
      build,
      () => new WeakMap<Signal, Assessment>(),
    );
  }
  function assess(
    context: PlanSchedulerContext,
    signal: Signal,
  ): readonly Readonly<Candidates[number]>[] {
    const candidates = build(context, signal);
    const { input, actionCandidates, actionDispositions } = context;
    const entries = assessments(context);
    if (input.playerView.pendingChoice) {
      entries.delete(signal);
    } else {
      entries.set(signal, {
        context,
        actions: currentLegalActionsById(input),
        actionCandidates,
        actionDispositions,
        candidates,
      });
    }
    return candidates;
  }
  return {
    assess,
    hasRoute(context: PlanSchedulerContext, signal: Signal) {
      return assess(context, signal).length > 0;
    },
    materialize(context: PlanSchedulerContext, signal: Signal): Candidates {
      const { input } = context;
      const entries = assessments(context);
      const prior = entries.get(signal);
      if (prior?.context !== context) return build(context, signal);
      entries.delete(signal);
      if (
        input.playerView.pendingChoice ||
        prior.actions !== currentLegalActionsById(input) ||
        prior.actionCandidates !== context.actionCandidates ||
        prior.actionDispositions !== context.actionDispositions
      )
        return build(context, signal);
      return prior.candidates;
    },
  };
}
