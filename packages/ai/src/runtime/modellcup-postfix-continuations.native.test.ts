import { afterEach, expect, it } from "vitest";
import { hashState } from "@netgrid/engine";
import type { AiSimulationConfig } from "../product-simulation";
import { simulateAiGame } from "../product-simulation";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import fixtures from "./test-fixtures/modellcup-postfix-continuations.json";

afterEach(resetResidentPlanPortfolioMemory);

it.each(fixtures)(
  "continues the fresh native product prefix at $key",
  (fixture) => {
    // Free product decisions from the original setup, including warm plan memory.
    // This bounded prefix is a continuation regression, not a scored full game.
    let originalPrefixSeen = false;
    let continuationSeen = false;
    const result = simulateAiGame({
      ...(fixture.config as AiSimulationConfig),
      maxActions: fixture.prefixActions + 2,
      diagnosticAppliedActionCapture: (frame) => {
        expect(frame.decision.fallbackUsed || frame.decision.timeoutUsed).toBe(
          false,
        );
        if (frame.actionIndex === fixture.prefixActions - 1) {
          expect(hashState(frame.stateAfter)).toBe(fixture.prefixHash);
          originalPrefixSeen = true;
        }
        if (frame.actionIndex === fixture.prefixActions) {
          continuationSeen = true;
          if (fixture.key === "A-R_B-C_1") {
            expect(
              (frame.input as AiDecisionInputWithDeckCapabilities)
                .observedTurnPlanAction,
            ).toMatchObject({
              actionId: "rm",
              actionType: "remove_tag",
              boundChoices: [],
            });
          }
        }
      },
    });
    expect(originalPrefixSeen && continuationSeen).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.runtimeFailures).toEqual([]);
    expect(result.replayOk).toBe(true);
    expect(result.actions).toBe(fixture.prefixActions + 2);
  },
  30000,
);
