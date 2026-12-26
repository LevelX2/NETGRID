import { describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";

import shellTradersDecisionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-081-g3-terminal-reserve-consumption-d336.json";
import { evaluateRunnerHandDevelopment } from "../../runner/hand-development/hand-development-evaluation";
import { createDeckCapabilitiesContext } from "../../runtime/deck-capabilities-context";
import { runnerStrategicIntentForInput } from "../../runtime/runner-strategic-intent-context";

describe("CP-081 Shell Traders source-install evaluation", () => {
  it("converts the coherent delayed-install doctrine into the existing install action", () => {
    const input = structuredClone(
      (shellTradersDecisionJson as unknown as { input: AiDecisionInput }).input,
    );
    const deckCapabilities =
      createDeckCapabilitiesContext().deckCapabilitiesForInput(input);
    const strategicIntent = runnerStrategicIntentForInput(
      input,
      deckCapabilities,
    );
    const shellTraders = evaluateRunnerHandDevelopment({
      input,
      deckCapabilities,
      strategicIntent,
    }).find(
      (evaluation) =>
        evaluation.definitionId === 388,
    );

    expect(strategicIntent.engineLineIds).toContain(
      "runner.engine.delayed_install",
    );
    const source = input.playerView.own.gripOrHq.find(card => card.definitionId === 388);
    const install = input.legalActions.find(action => action.type === "install_card" && action.source === source?.instanceId);
    expect(install).toBeDefined();
    expect(shellTraders).toMatchObject({
      developmentRole: "delayed_install_engine",
      strategicFit: "strong",
      currentNeed: "useful_now",
      availability: "legal_now",
      deferReason: "none",
      legalActionId: install!.actionId,
      persistentInstallEvaluation: {
        engineAssessment: {
          kind: "delayed_install_engine",
          readiness: "ready_now",
          outputCapabilities: ["install"],
          deckCompatible: true,
          alreadySatisfied: false,
        },
        stackabilityClass: "cumulative_capacity",
        capabilityDelta: "new_coverage",
        duplicateRole: "none",
      },
    });
    expect(shellTraders?.priority).toBeGreaterThan(0);
    expect(shellTraders?.persistentInstallEvaluation?.finalInstallFit).toBeGreaterThan(0);
  });
});
