import {
  aiLiveRuntimeDependencies,
  chooseAiAction,
  chooseCorpAction,
  chooseRunnerAction,
} from "../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  aiContextDiagnosticDependencies,
  createAiContextDiagnosticsComposition,
} from "../../packages/ai/src/runtime/ai-context-diagnostics-composition";
import { createAiGameSimulator } from "../../packages/ai/src/simulation/ai-game-simulator";
import { createCorpTagPunishWindowComposition } from "../../packages/ai/src/simulation/corp-tag-punish-window-composition";
import { createSimulationDecisionContext } from "../../packages/ai/src/simulation/simulation-decision-context";
import { createQualityTagsForAction } from "../../packages/ai/src/simulation/simulation-quality-adapters";
import type { CorpStrategyRequest } from "../../packages/ai/src/plans/corp-strategy-choice";

export type Compete = NonNullable<CorpStrategyRequest["compete"]>;

// Interpose only at the simulator's free comparison, before the planner
// selects a line. Keep the live controller for both players and all choices.
export type Setup = NonNullable<Parameters<typeof createAiGameSimulator>[1]>;
export function instrument(
  compete: (native: Compete) => Compete,
  setup?: Setup,
  intervention?: {
    index: number;
    evaluate: NonNullable<CorpStrategyRequest["evaluate"]>;
  },
) {
  const d = {
    ...aiLiveRuntimeDependencies,
    ...aiContextDiagnosticDependencies(
      createAiContextDiagnosticsComposition(aiLiveRuntimeDependencies),
    ),
  };
  return createAiGameSimulator(
    {
      ...d,
      ...createCorpTagPunishWindowComposition(d),
      qualityTagsForAction: createQualityTagsForAction(d),
      ...createSimulationDecisionContext({
        chooseRunnerAction,
        chooseCorpAction,
        chooseAiAction(input, options) {
          const request = options?.corpStrategyRequest;
          if (!request?.compete) return chooseAiAction(input, options);
          if (intervention && request.index === intervention.index) {
            // A controlled selection is a separate experiment, never a price
            // for projects the ordinary comparison left incomparable.
            const { compete: _compete, ...base } = request;
            return chooseAiAction(input, {
              ...options,
              corpStrategyRequest: {
                ...base,
                scope: "portfolio",
                evaluate: intervention.evaluate,
              },
            });
          }
          return chooseAiAction(input, {
            ...options,
            corpStrategyRequest: {
              ...request,
              compete: compete(request.compete),
            },
          });
        },
      }),
    },
    setup,
  );
}
