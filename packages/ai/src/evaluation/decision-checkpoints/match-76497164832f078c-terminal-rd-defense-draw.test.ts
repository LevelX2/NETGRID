import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { TraceRulesProfile } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { applyAction } from "@netgrid/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

import d52CaptureJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-76497164832f078c-52-terminal-rd-defense-draw.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type PersistedDecisionCapture = {
  schemaVersion: "netgrid-ai-decision-checkpoint-capture-v1";
  provenance: "persisted_at_decision";
  actor: "corp";
  stateVersion: number;
  stateHash: string;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: {
    sideSafeInput: true;
    inputMatchesActor: true;
    inputMatchesStateVersion: true;
    legalActionSetMatchesHistoricalAudit: true;
    humanPrivateHandExcluded: true;
  };
};

// The recorded position predates the profiles and used a different bid
// flow. Exercise its defense decision under the current explicit profiles.
function captureForProfile(traceRulesProfile: TraceRulesProfile) {
  const capture = currentStoredAiInputs(
    d52CaptureJson,
  ) as unknown as PersistedDecisionCapture;
  capture.input.playerView.traceRulesProfile = traceRulesProfile;
  // Current profile control with the observed public rig and no Heap recovery.
  // Quote the whole position under this profile instead of relabelling an old
  // set of numeric trace and agenda-risk projections.
  capture.input.playerView.opponent.discardCards = [];
  capture.input.playerView.opponent.discardCount = 0;
  const position = corpVisibleBoardCompanion(capture.input, {
    missingVisibility: "standard_installation",
    modify: (state) => {
      // Declare an unhelpful first search result without changing inventory.
      const index = state.corp.rd.findIndex(
        (id) =>
          CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!
            .type === "operation",
      );
      if (index < 0)
        throw Error("The bounded-search control requires a non-ICE draw");
      state.corp.rd.unshift(...state.corp.rd.splice(index, 1));
    },
    omitOpaqueRunnerInstallations: true,
  });
  capture.input = position.input;
  return { ...capture, state: position.state };
}

// A proved installation/funding route suppresses speculative search.
function withholdInstallations(input: AiDecisionInputWithDeckCapabilities) {
  const ice = new Set(
    input.playerView.own.gripOrHq
      .filter((c) => c.type === "ice")
      .map((c) => c.instanceId),
  );
  input.legalActions = input.legalActions.filter(
    (a) => a.type !== "install_card" || !ice.has(a.source),
  );
  return input;
}

function expectDefenseDraw(
  input: AiDecisionInputWithDeckCapabilities,
  decision: ReturnType<typeof chooseAiAction>,
) {
  const binding = expectCurrentPlanBinding(input, decision, {
    root: "corp.defend_servers",
    executor: "corp.defend_servers",
  });
  expect(binding.executor.instanceId).toBe(binding.root.instanceId);
  expect(binding.action).toMatchObject({
    type: "draw_card",
    source: "basic_action",
    costs: [{ clicks: 1 }],
  });
  expect(binding.plan.assessmentEvidenceCodes).toContain(
    "corp_missing_concrete_defense_draw:rd",
  );
  return binding;
}

describe.each([
  "modern_open",
  "classic_blind",
  "classic_blind_corp_ties",
] as const)(
  "match 76497164832f078c terminal R&D defense under %s",
  (profile) => {
    it("draws toward terminal R&D defense when no concrete installation remains", () => {
      const capture = captureForProfile(profile);
      const deckSnapshotId = capture.input.ownDeckSnapshot?.deckSnapshotId;
      expect(deckSnapshotId).toBeDefined();
      withholdInstallations(capture.input);
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        capture.input,
        deckSnapshotId!,
        capture.runtime,
      );

      const decision = chooseAiAction(capture.input);
      const { root, action } = expectDefenseDraw(capture.input, decision);
      expect(decision.decisionDebug?.planKind).toBe("corp.defend_servers");
      expect(decision.evidence).toEqual(
        expect.arrayContaining([
          "plan_step_capability:allocate_server_defense",
          "plan_assessment_evidence:corp_missing_concrete_defense_draw:rd",
        ]),
      );
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan,
      ).toMatchObject({
        instanceId: root.instanceId,
        moduleId: "corp.defend_servers",
        executionState: "executor",
      });
      const selectedLine =
        decision.decisionDebug?.planFirstDecision?.turnPlanning?.selectedLine;
      expect(selectedLine?.cursor).toMatchObject({
        phaseIndex: 0,
        nodeIndex: 0,
      });
      expect(selectedLine?.phases.at(0)).toMatchObject({
        rootPlanInstanceId: root.instanceId,
        rootModuleId: "corp.defend_servers",
        nodes: [{ semanticActionType: "draw.card" }],
      });
      expect(
        decision.decisionDebug?.planFirstDecision?.turnPlanning?.commitment,
      ).toMatchObject({
        rematerialization: {
          status: "executable",
          actionId: action.actionId,
        },
        observationClass: "scheduled_information_boundary",
      });
      expect(
        decision.decisionDebug?.planFirstDecision?.selectionAuthority,
      ).toBe("turn_plan_commitment");
      expect(decision.selectedChoices).toBeUndefined();
    });

    it("does not repeat the same bounded missing-ICE search after an actual unhelpful draw", () => {
      const capture = captureForProfile(profile);
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        capture.input,
        capture.input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime,
      );
      const first = chooseAiAction(withholdInstallations(capture.input));
      const { action: draw } = expectDefenseDraw(capture.input, first);
      const top = capture.state.corp.rd[0]!;
      expect(
        CARD_DEFINITIONS_BY_ID[capture.state.cardInstances[top]!.definitionId]!
          .type,
      ).toBe("operation");
      const drawn = applyAction(capture.state, {
        matchId: capture.state.matchId,
        side: "corp",
        actionId: draw.actionId,
        clientKnownStateVersion: capture.state.stateVersion,
      });
      if (!drawn.ok) throw Error(drawn.error.message);
      expect(drawn.state.corp.hq).toHaveLength(
        capture.state.corp.hq.length + 1,
      );
      expect(drawn.state.corp.hq).toContain(top);
      expect(drawn.state.corp.rd).toHaveLength(
        capture.state.corp.rd.length - 1,
      );
      expect(drawn.state.corp.clicks).toBe(capture.state.corp.clicks - 1);
      const next = withholdInstallations(
        buildAiDecisionInput(drawn.state, "corp", {
          ownDeckSnapshot: capture.input.ownDeckSnapshot!,
          difficulty: capture.input.difficulty,
          profileId: capture.input.profileId,
        }),
      );
      const decision = chooseAiAction(next);
      const action = next.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.type).not.toBe("draw_card");
      expect(action.expiresAtStateVersion).toBe(next.playerView.stateVersion);
      expect(decision.fallbackUsed).toBe(false);
    });
  },
);
