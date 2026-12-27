import { deriveFirstBloodPaths } from "@netgrid/ai/first-blood";
import type { EditorFacts } from "./first-blood-editor";
import type { DeckPlan } from "../../../../features/decks/DeckPlanRows";

// Keep the same leading paths in the catalogue, selection and private editor.
// In particular, competing goals can *all* be conditional.
export function guidePlan(facts: EditorFacts) {
  return projectPlan(deriveFirstBloodPaths(facts));
}
export function projectPlan({
  side,
  strategy,
}: ReturnType<typeof deriveFirstBloodPaths>): DeckPlan {
  const paths = strategy.paths.filter(
    (p) => p.position === "primary" || p.position === "candidate",
  );
  const goals = [...new Set(paths.map((p) => p.goal))].map((goal) => ({
    goal,
    methods: paths
      .filter((p) => p.goal === goal)
      .map(
        (p) =>
          p.id.replace(
            ".",
            "_",
          ) as DeckPlan["goals"][number]["methods"][number],
      ),
  }));
  const direct = paths.find((p) => p.id === "runner.direct_publicity");
  return {
    side,
    identification: strategy.identification,
    conditional: paths.some((p) => p.signal === "conditional_route"),
    goals,
    ...(direct?.sourceIds.length === 1
      ? {
          directSource: { cardId: direct.sourceIds[0]!, copies: direct.copies },
        }
      : {}),
  };
}
