import { decisionDerivedValue } from "../decision-derived-cache";
import type {
  PlanMaterialization,
  PlanSchedulerContext,
} from "./plan-scheduler";

type Candidates = PlanMaterialization["candidates"];

type Assessment = {
  context: PlanSchedulerContext;
  stateVersion: number;
  legalActions: PlanSchedulerContext["input"]["legalActions"];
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
  return {
    hasRoute(context: PlanSchedulerContext, signal: Signal) {
      const candidates = build(context, signal);
      const { input, actionCandidates, actionDispositions } = context;
      if (!input.playerView.pendingChoice) {
        assessments(context).set(signal, {
          context,
          stateVersion: input.playerView.stateVersion,
          legalActions: input.legalActions,
          actionCandidates,
          actionDispositions,
          candidates,
        });
      }
      return candidates.length > 0;
    },
    materialize(context: PlanSchedulerContext, signal: Signal): Candidates {
      const { input } = context;
      if (input.playerView.pendingChoice) return build(context, signal);
      const entries = assessments(context);
      const prior = entries.get(signal);
      if (prior?.context !== context) return build(context, signal);
      entries.delete(signal);
      if (
        prior.stateVersion !== input.playerView.stateVersion ||
        prior.legalActions !== input.legalActions ||
        prior.actionCandidates !== context.actionCandidates ||
        prior.actionDispositions !== context.actionDispositions
      )
        return build(context, signal);
      return prior.candidates;
    },
  };
}
