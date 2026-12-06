import type { AiDecisionInput } from "@netgrid/shared";
import { assessConditionalStrengthSupportDevelopment } from "./conditional-strength-support-development";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import { conditionalBreakerStrengthModifier } from "../../actions/conditional-breaker-strength-facts";

/** Conditional support is an inventory investment, never an unconditional
 * strength increase in a future path quote. The exact counter predicate stays
 * with the canonical mechanic and is checked against visible ICE by its owner. */
export function assessConditionalBreakerStrengthDevelopment(
  input: AiDecisionInput,
  evaluation: RunnerHandDevelopmentEvaluation,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
) {
  if (!conditionalBreakerStrengthModifier(evaluation.definitionId)) return;
  return assessConditionalStrengthSupportDevelopment(
    input,
    evaluation,
    targets,
    economy,
    "conditional_breaker_strength",
  );
}
