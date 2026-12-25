import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import { getLegalActions, hashGameState } from "@netgrid/engine";
import currentFundingControl from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3bb14-01-scored-only-tag-timing-d39.json";
import { withPublicRunnerRigCompanion } from "./public-runner-rig-companion.test-support";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";

import inactiveAgendaProtectionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed02-01-inactive-agenda-protection-d181.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";

describe("baseline Seed 02 effect-activation checkpoint", () => {
  it("keeps the historical unquoted joint rez closed even without Runner breakers", () => {
    const fixture = structuredClone(
      inactiveAgendaProtectionJson,
    ) as unknown as AiDecisionCheckpointV1;
    const state = fixture.engine.testOnlyGameState;
    // The native visible Bartmoss/Krash rig and prepared income can now pass
    // Fragmentation Storm. This positive funding control needs a real blocker.
    for (const id of state.runner.rig.programs) {
      state.runner.stack.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "runner", zone: "stack" },
        faceup: false,
        rezzed: false,
      });
    }
    state.runner.rig.programs = [];
    fixture.source.kind = "synthetic_companion";
    fixture.engine.stateHash = hashGameState(state);
    const action = getLegalActions(state, "corp").find(
      (action) =>
        action.payload?.placement === "ice" && action.payload.serverId === "r1",
    )!;
    expect(action.payload).toHaveProperty(
      "postInstallRezQuoteDomain",
      "joint_rez_composition",
    );
    expect(
      JSON.parse(String(action.payload?.postInstallSourceRezBranchesQuoteJson)),
    ).toMatchObject({
      complete: true,
      actionId: action.actionId,
      cardId: action.source,
      expiresAtStateVersion: action.expiresAtStateVersion,
      sourceOnlyScope: "preserve_unrezzed_siblings",
      branches: expect.arrayContaining([
        expect.objectContaining({
          ice: expect.arrayContaining([
            expect.objectContaining({ instanceId: action.source, rezzed: true }),
            expect.objectContaining({ rezzed: false }),
          ]),
        }),
      ]),
    });
    expect(
      JSON.parse(String(action.payload?.postInstallFortRunQuoteJson)),
    ).toMatchObject({
      rezComposition: {
        status: "not_certified",
        reason: "unmodeled_card_mechanics",
      },
    });
  });

  it("funds the current Engine-quoted HQ reserve through its exact Defense-to-Economy continuation", () => {
    const fixture = withPublicRunnerRigCompanion(
      bindHistoricalRunEventCadence(
        structuredClone(
          currentFundingControl,
        ) as unknown as AiDecisionCheckpointV1,
      ),
    );
    const result = runAiDecisionCheckpoint(fixture);
    expect(result.ok, result.message).toBe(true);
    const { plan, root, executor, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      { root: "corp.defend_servers", executor: "corp.economy" },
    );
    const blocker = result.input.playerView.servers.find((s) => s.id === "hq")!
      .ice[0]!;
    expect(blocker).toMatchObject({
      definitionId: 471,
      rezzed: false,
      effectiveRezCostQuote: { complete: true, finalCredits: 5 },
    });
    expect(result.input.playerView.own.credits).toBe(3);
    const need = executor.parentNeedId;
    expect(need).toBeDefined();
    expect(root.openNeedIds).toContain(need);
    expect(plan.selectedStep?.needId).toBe(need);
    expect(plan.selectedPlan).toMatchObject({
      moduleId: "corp.economy",
      instanceId: executor.instanceId,
      parentInstanceId: root.instanceId,
      parentNeedId: need,
    });
    expect(executor.moduleState).toMatchObject({
      signal: {
        kind: "parent_funding",
        gap: 2,
        parentPlanInstanceId: root.instanceId,
        parentNeedId: need,
        incrementalDefenseReserve: {
          targetCredits: 5,
          serverId: "hq",
          iceInstanceId: blocker.instanceId,
        },
        fundingRouteAssessment: {
          headActionId: action.actionId,
          fundingProgress: { targetCredits: 5, projectedCredits: 5 },
        },
      },
    });
    expect(plan.assessmentEvidenceCodes).toContain(
      `corp_terminal_central_rez_reserve_required:hq:${blocker.instanceId}:gap_2`,
    );
  });

  it.each([
    [5, "corp_exact_draw_projection_exceeds_hand_capacity"],
    [4, "corp_draw_has_no_exact_parent_need"],
  ] as const)(
    "distinguishes a full HQ from a missing draw need with %i cards",
    (size, reason) => {
      const fixture = structuredClone(
        inactiveAgendaProtectionJson,
      ) as unknown as AiDecisionCheckpointV1;
      const state = fixture.engine.testOnlyGameState;
      if (size === 4) {
        RealEngineFixtureBuilder.forState(state).withCorpHqSize(size);
        fixture.source.kind = "synthetic_companion";
        fixture.engine.stateHash = hashGameState(state);
        fixture.expectation.planExecution!.requiredAssessmentEvidence = [
          "corp_non_strategic_residual_capacity_use",
        ];
      }
      const result = runAiDecisionCheckpoint(fixture);
      expect(result.ok, result.message).toBe(true);
      const { input } = result;
      expect(input.playerView.own.maxHandSize).toBe(5);
      expect(input.playerView.own.gripOrHq).toHaveLength(size);
      const { action, plan, root, executor } = expectCurrentPlanBinding(
        input,
        result.decision!,
        { root: "corp.economy" },
      );
      expect(executor.instanceId).toBe(root.instanceId);
      expect(action).toMatchObject({
        type: "gain_credit",
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      const draw = input.legalActions.find(
        (a) => a.type === "draw_card" && a.source === "basic_action",
      )!;
      expect(draw).toMatchObject({
        costs: [{ clicks: 1 }],
        expiresAtStateVersion: input.playerView.stateVersion,
      });
      expect(
        plan.dispositions.filter((entry) => entry.actionId === draw.actionId),
      ).toMatchObject([
        {
          ownerModuleId: "corp.hand_and_agenda_management",
          disposition: "explicitly_nonproductive",
          evidenceCode: reason,
        },
      ]);
    },
  );
});
