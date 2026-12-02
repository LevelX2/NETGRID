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
    ).toMatchObject({ complete: false, reason: "other_ice_unrezzed" });
    expect(
      JSON.parse(String(action.payload?.postInstallFortRunQuoteJson)),
    ).toMatchObject({
      rezComposition: {
        status: "not_certified",
        reason: "unmodeled_card_mechanics",
      },
    });
  });

  it("funds current Engine-quoted agenda protection through its exact Defense-to-Economy continuation", () => {
    const fixture = withPublicRunnerRigCompanion(
      bindHistoricalRunEventCadence(
        structuredClone(
          currentFundingControl,
        ) as unknown as AiDecisionCheckpointV1,
      ),
    );
    fixture.expectation = {
      acceptableActions: [{ type: "gain_credit" }],
      planExecution: {
        acceptablePlanKinds: ["corp.economy"],
        acceptableCapabilities: ["develop_or_convert_corp_economy"],
        requiredAssessmentEvidence: [
          "corp_terminal_central_rez_reserve_required:hq:c2wt:gap_2",
        ],
      },
    };
    const result = runAiDecisionCheckpoint(fixture);
    expect(result.ok, result.message).toBe(true);
    const plan = result.decision!.decisionDebug!.planFirstDecision!;
    expect(plan).toMatchObject({
      selectedPlan: {
        moduleId: "corp.economy",
        parentInstanceId: plan.rootPlanInstanceId,
        parentNeedId: "terminal-central-rez-reserve:hq:c2wt",
      },
      route: {
        actionId: result.selectedAction!.actionId,
        stateVersion: result.input.playerView.stateVersion,
      },
    });
    expect(
      plan.portfolio.find(
        (instance) => instance.instanceId === plan.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("corp.defend_servers");
  });

  it("preserves hand capacity when the native public rig defeats the installed ICE", () => {
    const fixture = structuredClone(
      inactiveAgendaProtectionJson,
    ) as unknown as AiDecisionCheckpointV1;
    fixture.expectation = {
      acceptableActions: [{ type: "gain_credit" }],
      planExecution: { acceptablePlanKinds: ["corp.economy"] },
    };
    const result = runAiDecisionCheckpoint(fixture);
    expect(result.ok, result.message).toBe(true);
    expect(result.input.playerView.own.gripOrHq).toHaveLength(
      result.input.playerView.own.maxHandSize,
    );
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: "c8",
        ownerModuleId: "corp.hand_and_agenda_management",
        evidenceCode: "corp_exact_draw_projection_exceeds_hand_capacity",
      }),
    );
  });

  it("does not claim a hand-capacity blocker when the Corp has room to draw", () => {
    const fixture = structuredClone(
      inactiveAgendaProtectionJson,
    ) as unknown as AiDecisionCheckpointV1;
    const state = fixture.engine.testOnlyGameState;
    RealEngineFixtureBuilder.forState(state).withCorpHqSize(4);
    fixture.source.kind = "synthetic_companion";
    fixture.engine.stateHash = hashGameState(state);
    fixture.expectation = {
      acceptableActions: [{}],
    };
    const result = runAiDecisionCheckpoint(fixture);
    expect(result.ok, result.message).toBe(true);
    expect(
      result.input.legalActions.some((action) => action.type === "draw_card"),
    ).toBe(true);
    expect(result.decision?.fallbackUsed).toBe(false);
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.dispositions,
    ).not.toContainEqual(
      expect.objectContaining({
        actionId: "c8",
        evidenceCode: "corp_exact_draw_projection_exceeds_hand_capacity",
      }),
    );
  });
});
