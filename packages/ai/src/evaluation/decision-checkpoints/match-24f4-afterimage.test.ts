import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { currentRunnerMainBoardCompanion } from "./search-preparation-quote.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import type { DevelopmentState } from "../../runner/hand-development/development-types";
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
  });
  expect(Object.values(checkpoint.validation)).toEqual(Array(9).fill(true));
  // Afterimage now installs directly from the Heap. The archived replay
  // retains its provenance; this declared native component keeps its known
  // board while deriving every offer and visible card from the current rules.
  const model = currentRunnerMainBoardCompanion(checkpoint.input);
  expect(model.assumptions).toContain(
    "component_cost_quote_not_historical_game_state",
  );
  const input = buildAiDecisionInput(model.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: checkpoint.input.ownDeckSnapshot!,
  });
  expect(input.matchId).toBe("match_24f44370ddbd6a2a");
  const deckId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckId) throw new Error("Captured Runner deck binding is required.");
  restoreAiRuntimeCheckpoint(input, deckId, checkpoint.runtime, {
    preserveLiveCommitment,
  });
  return input;
}

function heapRecovery(input: AiDecisionInputWithDeckCapabilities) {
  const rig = input.playerView.own.rig!;
  const source = rig.find((card) => card.definitionId === 662)!;
  const recovery = currentOffer(
    {
      ...input,
      legalActions: input.legalActions.filter(
        (action) =>
          action.source === source.instanceId &&
          action.payload?.cardImplementationEffectKind ===
            "install_faceup_heap_program",
      ),
    },
    "activated_card_ability",
  );
  const target = input.playerView.own.heapOrArchives.find(
    (card) => card.instanceId === recovery.payload?.targetCardId,
  )!;
  expect(target.installCost).toBeDefined();
  expect(
    recovery.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
  ).toBe(1);
  expect(
    recovery.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
  ).toBe(Math.max(0, target.installCost! - 2));
  return recovery;
}

describe("match 24f4 Afterimage recovery coverage", () => {
  it.each([true, false])(
    "keeps the current Heap installation owned while preferring information (live commitment: %s)",
    (preserveLiveCommitment) => {
      const input = capture(preserveLiveCommitment);
      expect(input.playerView.own).toMatchObject({ credits: 1, clicks: 4 });
      expect(input.playerView.own.gripOrHq).toHaveLength(5);
      const recovery = heapRecovery(input);
      const installed = input.playerView.own.rig!.filter(
        (card) => card.definitionId === 631,
      );
      const discarded = input.playerView.own.heapOrArchives.filter(
        (card) => card.definitionId === 631,
      );
      expect(installed).toHaveLength(1);
      expect(discarded).toHaveLength(1);
      expect(discarded[0]!.instanceId).not.toBe(installed[0]!.instanceId);
      expect(recovery.payload).toMatchObject({
        cardImplementationEffectKind: "install_faceup_heap_program",
        cardImplementationRemoveSourceCost: true,
        targetDefinitionId: 631,
        targetCardId: discarded[0]!.instanceId,
      });
      const original = JSON.stringify(input);
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(decision.actionId).not.toBe(recovery.actionId);
      expect(
        input.legalActions.some((a) => a.actionId === decision.actionId),
      ).toBe(true);
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const development = portfolio.instances.find(
        (instance) =>
          instance.moduleId === "runner.develop_board_and_hand" &&
          instance.target?.kind === "capability" &&
          instance.target.id === "662",
      );
      expect(development).toBeDefined();
      expect(
        (development!.moduleState as DevelopmentState).signal.actionIds,
      ).toContain(recovery.actionId);
      expect(
        decision.decisionDebug?.actionAlternatives?.find(
          (alternative) => alternative.actionId === recovery.actionId,
        ),
      ).toMatchObject({
        selected: false,
        whyNot: [`not_selected_by_plan:${portfolio.executorInstanceId}`],
      });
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

  it("executes the current direct Heap installation at its quoted discount", () => {
    const input = capture();
    const model = currentRunnerMainBoardCompanion(input);
    const action = heapRecovery(input);
    const target = String(action.payload!.targetCardId);
    const paid = action.costs.reduce(
      (sum, cost) => sum + (cost.credits ?? 0),
      0,
    );
    const applied = applyAction(model.state, {
      matchId: model.state.matchId,
      side: "runner",
      clientKnownStateVersion: model.state.stateVersion,
      actionId: action.actionId,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.runner.rig.programs).toContain(target);
    expect(applied.state.runner.heap).not.toContain(target);
    expect(applied.state.runner.grip).not.toContain(target);
    expect(applied.state.cardInstances[action.source]!.zone.zone).toBe(
      "removed_from_game",
    );
    expect(applied.state.runner.credits).toBe(
      model.state.runner.credits - paid,
    );
    expect(applied.state.runner.clicks).toBe(model.state.runner.clicks - 1);
    const replay = replayEvents(
      model.state,
      applied.state.eventLog.slice(model.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(applied.state));
  });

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
    const offer = heapRecovery(input);
    const recovery = candidates.find(
      (candidate) => candidate.actionId === offer.actionId,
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
