import type { AiDecision, AiDecisionInput } from "@netgrid/shared";
import type { AiDecisionRuntimeOptions } from "./choose-ai-action";
import {
  choosePlanFirstLiveAction,
  type PlanFirstLiveDependencies,
} from "./plan-first-live-runtime";
import { withDecisionDerivedCache } from "../decision-derived-cache";
import { withAccessCalculations } from "./corp-score-protection-assessment";

export type SemanticRuntimeDecisionContextDependencies =
  PlanFirstLiveDependencies;

export type SemanticRuntimeDecisionContext = {
  chooseSemanticRuntimeAction: (
    input: AiDecisionInput,
    options: AiDecisionRuntimeOptions,
  ) => AiDecision;
};

export function createSemanticRuntimeDecisionContext(
  dependencies: SemanticRuntimeDecisionContextDependencies,
): SemanticRuntimeDecisionContext {
  function chooseSemanticRuntimeAction(
    input: AiDecisionInput,
    options: AiDecisionRuntimeOptions,
  ): AiDecision {
    const choose = () => choosePlanFirstLiveAction(input, options, dependencies);
    return withDecisionDerivedCache(() =>
      withAccessCalculations(choose, options.corpStrategyRequest !== undefined),
    );
  }

  return { chooseSemanticRuntimeAction };
}
