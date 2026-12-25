import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { VisibleCard } from "@netgrid/shared";
import { AI_HINTS_BY_CARD, RUNTIME_CARDS } from "../../ai-hints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { runnerInput } from "../../runner-hand-development.test-support";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";

function canonicalCard(definitionId: number): VisibleCard {
  const definition = RUNTIME_CARDS[definitionId];
  if (!definition) throw new Error(`missing_card:${definitionId}`);
  return {
    instanceId: `role-projection:${definitionId}`,
    known: true,
    definitionId,
    title: definition.title,
    type: definition.type as NonNullable<VisibleCard["type"]>,
    subtypes: definition.subtypes,
    rulesText: definition.text,
  };
}

describe("target preferences cannot manufacture hand-development capabilities", () => {
  it("keeps the native SP-601 HQ-trash investment out of own-income coverage", () => {
    const checkpoint = JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-531-r1-g5-d27-crumble-role.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    expect(checkpoint.validation).toMatchObject({
      snapshotHashMatches: true,
      sideSafeInput: true,
      inputMatchesActor: true,
      inputMatchesStateVersion: true,
      legalActionSetMatchesHistoricalAudit: true,
      actorStateMatchesHistoricalSnapshot: true,
      publicEventPrefixComplete: true,
      deckConsumersMatchPersistedProjection: true,
      humanPrivateHandExcluded: true,
    });
    const input = {
      ...checkpoint.input,
      ...buildAiDecisionInputDto(checkpoint.input),
    };
    const visible = [
      ...input.playerView.own.gripOrHq,
      ...input.playerView.own.rig,
      ...input.playerView.servers.flatMap(
        (server: { ice: VisibleCard[]; root: VisibleCard[] }) => [
          ...server.ice,
          ...server.root,
        ],
      ),
    ];
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        visible
          .filter(
            (card: VisibleCard) => card.known !== false && card.definitionId,
          )
          .map((card: VisibleCard) => [card.instanceId, card.definitionId!]),
      ),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const card = input.playerView.own.gripOrHq.find(
      (card: VisibleCard) => card.definitionId === 142,
    );
    const evaluation = evaluateRunnerHandDevelopment({
      input,
      actionCandidates: candidates,
    }).find((entry) => entry.cardInstanceId === card.instanceId)!;

    expect(
      AI_HINTS_BY_CARD.get(card.definitionId)?.targetProfiles?.flatMap(
        (profile) =>
          "preferences" in profile ? (profile.preferences ?? []) : [],
      ),
    ).toContain("denies_corp_economy_or_combo_piece");
    expect(evaluation.developmentRole).toBe("access_payoff");
    expect(evaluation.liquidityTiming).toBe("none");
    expect(
      evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
    ).not.toContain("economy_engine");
    expect(evaluation.evidence).toContain("source:own_runner_hand");
    expect(
      input.legalActions.some(
        (action: { actionId: string }) =>
          action.actionId === evaluation.legalActionId,
      ),
    ).toBe(true);

    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot.deckSnapshotId,
      checkpoint.runtime,
    );
    const decision = chooseAiAction(input);
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      input,
      decision,
      {
        root: "runner.rig_and_coverage",
        executor: "runner.rig_and_coverage",
        target: { kind: "capability", id: "breaker_code_gate" },
      },
    );
    expect(action.type).toBe("draw_card");
    // The known path justifies independent Coverage; an unconfirmed HQ
    // access promise does not manufacture a Central parent.
    expect(executor.instanceId).toBe(root.instanceId);
    expect(root.moduleState).toMatchObject({
      phase: "draw_for_answer",
      gap: {
        requiredRole: "breaker_code_gate",
        targetServerId: "hq",
        answerInHand: false,
      },
    });
    expect(plan.route).toMatchObject({
      capabilityId: "draw_for_answer_breaker_code_gate",
    });
    expect(plan.executionOrigin).toMatchObject({
      rootPlanInstanceId: root.instanceId,
      leafPlanInstanceId: executor.instanceId,
      side: "runner",
      stateVersion: input.playerView.stateVersion,
    });
  });

  it.each([
    [312, "economy_engine"],
    [315, "economy_engine"],
    [378, "economy_engine"],
    [366, "bank_tool"],
    [303, "access_payoff"],
    [367, "access_payoff"],
  ])("preserves the real capability of %s", (definitionId, developmentRole) => {
    const card = canonicalCard(definitionId);
    const input = runnerInput({ credits: 15, hand: [card], legalActions: [] });
    const evaluation = evaluateRunnerHandDevelopment({ input })[0]!;
    expect(evaluation.developmentRole).toBe(developmentRole);
  });

  it("keeps an unaffordable HQ-trash program unavailable", () => {
    const card = canonicalCard(142);
    const input = runnerInput({
      credits: 2,
      hand: [card],
      legalActions: [],
      memoryUsed: 0,
      memoryLimit: 4,
    });
    const evaluation = evaluateRunnerHandDevelopment({ input })[0]!;
    expect(evaluation.developmentRole).toBe("access_payoff");
    expect(evaluation.availability).toBe("missing_credits");
    expect(evaluation.legalActionId).toBeUndefined();
  });
});
