import { vi } from "vitest";
import * as registry from "../../../packages/engine/src/card-implementations/registry";

// No current printing combines tag avoidance with a draw. Extend Fall Guy's
// actual trash cost only in tests of the generic nested draw continuation.
export function useAvoidanceDrawFixture() {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const rule = original(id);
      if (id !== 373 || !rule?.tagPreventionSources) return rule;
      return {
        ...rule,
        tagPreventionSources: rule.tagPreventionSources.map((source) => ({
          ...source,
          activeOnlyDuring: "during_run" as const,
          onAvoid: {
            kind: "draw_cards" as const,
            recipient: "runner" as const,
            amount: 2,
          },
        })),
      };
    },
  );
}
