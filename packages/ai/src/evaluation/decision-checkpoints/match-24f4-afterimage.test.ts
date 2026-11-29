import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerDevelopmentHeapRecoveryDispositions } from "../../runner/hand-development/development-recovery-dispositions";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function capture(preserveLiveCommitment = true) {
  const checkpoint = JSON.parse(
    readFileSync(
      new URL("./fixtures/match-24f4-afterimage-d40.json", import.meta.url),
      "utf8",
    ),
  ) as {
    schemaVersion: string;
    provenance: string;
    actor: string;
    stateVersion: number;
    stateHash: string;
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(checkpoint).toMatchObject({
    schemaVersion: "netgrid-ai-decision-checkpoint-replay-v1",
    provenance: "reconstructed_from_persisted_decision_sources",
    actor: "runner",
    stateVersion: 65,
    stateHash: "fnv1a:7cd651f8",
  });
  expect(Object.values(checkpoint.validation)).toEqual(Array(9).fill(true));
  const input = checkpoint.input;
  expect(input.matchId).toBe("match_24f44370ddbd6a2a");
  const deckId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckId) throw new Error("Captured Runner deck binding is required.");
  restoreAiRuntimeCheckpoint(input, deckId, checkpoint.runtime, {
    preserveLiveCommitment,
  });
  return input;
}

describe("match 24f4 Afterimage recovery coverage", () => {
  it.each([true, false])(
    "keeps a redundant Heap recovery owned while selecting another legal plan route (live commitment: %s)",
    (preserveLiveCommitment) => {
      const input = capture(preserveLiveCommitment);
      expect(input.playerView.own).toMatchObject({ credits: 1, clicks: 4 });
      expect(input.playerView.own.gripOrHq).toHaveLength(5);
      const recovery = input.legalActions.find(
        (action) => action.actionId === "r1.c435.c435.activated.772",
      )!;
      expect(recovery.payload).toMatchObject({
        cardImplementationEffectKind: "search_trash_to_grip",
        cardImplementationSearchFilter: "faceup_program",
        cardImplementationSearchTargetIds: "c3wb",
      });
      expect(input.playerView.own.rig).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ instanceId: "c3w9", definitionId: 631 }),
        ]),
      );
      expect(input.playerView.own.heapOrArchives).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ instanceId: "c3wb", definitionId: 631 }),
        ]),
      );
      const original = JSON.stringify(input);
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(decision.actionId).not.toBe(recovery.actionId);
      expect(
        input.legalActions.some((a) => a.actionId === decision.actionId),
      ).toBe(true);
      expect(
        decision.decisionDebug?.actionAlternatives?.find(
          (alternative) => alternative.actionId === recovery.actionId,
        )?.whyNot,
      ).toEqual([
        "explicitly_nonproductive:runner.develop_board_and_hand:runner_heap_recovery_has_no_retained_hand_value",
      ]);
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const debug = decision.decisionDebug!.planFirstDecision!;
      expect(debug.selectedPlan?.moduleId).toBe("runner.expose_information");
      const selectedAction = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      expect(selectedAction).toMatchObject({
        type: "activated_card_ability",
        source: "c46x",
        payload: { cardImplementationAbilityKey: "expose_unrezzed_ice" },
      });
      const selectedServer = input.playerView.servers.find(
        (server) => server.id === selectedAction.payload?.targetServerId,
      )!;
      expect(
        selectedServer.ice[Number(selectedAction.payload?.targetIceIndex)]
          ?.known,
      ).toBe(false);
      expect(debug.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: 65,
        planInstanceId: portfolio.executorInstanceId,
      });
      expect(debug.selectedStep?.stepId).toBe(
        `${portfolio.executorInstanceId}:activate_information_tool`,
      );
      expect(JSON.stringify(input)).toBe(original);
    },
  );

  it("preserves bound recoveries and leaves unresolved ability projections fail-closed", () => {
    const input = capture();
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const recovery = candidates.find(
      (candidate) => candidate.actionId === "r1.c435.c435.activated.772",
    )!;
    const params = {
      input,
      candidates,
      boundActionIds: new Set<string>(),
      existingDispositions: [],
    };
    expect(runnerDevelopmentHeapRecoveryDispositions(params)).toEqual([
      {
        actionId: recovery.actionId,
        ownerModuleId: "runner.develop_board_and_hand",
        disposition: "explicitly_nonproductive",
        evidenceCode: "runner_heap_recovery_has_no_retained_hand_value",
      },
    ]);
    expect(
      runnerDevelopmentHeapRecoveryDispositions({
        ...params,
        boundActionIds: new Set([recovery.actionId]),
      }),
    ).toEqual([]);
    expect(
      runnerDevelopmentHeapRecoveryDispositions({
        ...params,
        candidates: [{ ...recovery, primaryProjectionStatus: "schema_gap" }],
      }),
    ).toEqual([]);
    expect(
      runnerDevelopmentHeapRecoveryDispositions({
        ...params,
        existingDispositions: runnerDevelopmentHeapRecoveryDispositions(params),
      }),
    ).toEqual([]);
  });
});
