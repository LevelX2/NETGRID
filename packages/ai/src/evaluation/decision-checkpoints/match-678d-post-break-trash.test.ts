import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { focusCheckpointActions } from "./focus-checkpoint-actions.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function capture() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-678d-d50-post-break-trash.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
}

afterEach(resetResidentPlanPortfolioMemory);

describe("match 678d D50 central opening", () => {
  it("starts the affordable post-break removal plan before generic draw", () => {
    const { input, runtime, validation } = capture();
    assertReplayFacts(validation);
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    // Compare the post-break installation with generic draw. Hunt's newly
    // admitted direct HQ preparation is an independent current P4 route.
    const huntSources = new Set(
      input.playerView.own.gripOrHq
        .filter((card) => card.definitionId === 298)
        .map((card) => card.instanceId),
    );
    focusCheckpointActions(input, (offer) => !huntSources.has(offer.source));
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );

    const decision = chooseAiAction(input);
    const install = input.legalActions.find(a => a.actionId === decision.actionId)!;
    expect(install).toMatchObject({ type: "install_card", costs: [{ clicks: 1, credits: 0 }] });
    expect(install.payload?.runnerProgramTrashBeforeInstall).not.toBe(true);
    expect(input.playerView.own.gripOrHq.find(c => c.instanceId === install.source)?.definitionId).toBe(280);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan?.route).toMatchObject({
      planInstanceId: expect.toBeOneOf(
        plan?.portfolio
          .filter(
            (instance) =>
              instance.moduleId === "runner.pressure_central" &&
              /^(central:hq|central:rd)$/.test(instance.dedupeKey),
          )
          .map((instance) => instance.instanceId) ?? [],
      ),
      capabilityId: "develop_280",
    });
    expect(plan?.portfolio).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instanceId: expectedPlanId("runner.pressure_central", "central:rd"),
          viability: "ready",
          phase: "develop_payoff",
        }),
      ]),
    );
    expect(decision.fallbackUsed).toBe(false);
  });
});
