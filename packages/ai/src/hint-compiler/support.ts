import type {
  listPlanningCardsWithFacts,
  PlanningInterpretation,
} from "@netgrid/cards/planning";
import type { AiCardHint } from "../ai-hint-contracts";
import { cardSupportAiSupportedData as aiSupportScenarioData } from "@netgrid/runtime-data/card-support";

export function deriveAiSupportEvidence(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): {
  status: AiCardHint["aiSupportStatus"];
  quality: NonNullable<AiCardHint["quality"]>;
  scenarioRefs: string[];
} {
  const scenario = aiSupportScenarioData.scenarios.find(
    (candidate) => candidate.id === "active_card_support_ai_supported",
  );
  if (
    aiSupportScenarioData.status !== "ai_supported" ||
    scenario === undefined ||
    !scenario.coversCards.includes(entry.facts.id)
  )
    throw new Error(
      `card_spec_ai_support_scenario_evidence_missing: ${entry.facts.id}`,
    );
  const confidence = highestStrategySupportConfidence(
    entry.planning.planningAnnotations?.card ?? [],
  );
  return {
    status: "ai_supported",
    quality: {
      hintReviewed: true,
      needsHumanReview: false,
      strategyCovered: confidence !== undefined,
      ...(confidence === undefined ? {} : { confidence }),
    },
    scenarioRefs: [
      `data/scenarios/card-support-ai-supported-current.json#${scenario.id}`,
    ],
  };
}

function highestStrategySupportConfidence(
  annotations: readonly PlanningInterpretation[],
): "low" | "medium" | "high" | undefined {
  const rank = { low: 0, medium: 1, high: 2 } as const;
  return annotations.reduce<"low" | "medium" | "high" | undefined>(
    (highest, annotation) =>
      annotation.kind === "strategy_support" &&
      (highest === undefined || rank[annotation.confidence] > rank[highest])
        ? annotation.confidence
        : highest,
    undefined,
  );
}
