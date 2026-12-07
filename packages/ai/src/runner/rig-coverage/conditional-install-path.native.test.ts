import { afterEach, expect, it } from "vitest";
import { applyAction, getLegalActions } from "@netgrid/engine";
import { conditionalRigProjectionFixture } from "../../../../engine/src/test-fixtures/conditional-rig-projection-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { runnerCoverageInstallActionValues } from "./coverage-recovery";
import { projectRunnerRigForKnownPath } from "./projected-rig-path";

afterEach(resetResidentPlanPortfolioMemory);
it.each([0, 1])(
  "evaluates and admits native coverage installation with wear %i",
  (strain) => {
    const { state, targetId, runnerDeck } =
      conditionalRigProjectionFixture(strain);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "conditional-coverage-install",
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const install = getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === targetId,
    )!;
    const before = JSON.stringify(input);
    const values = runnerCoverageInstallActionValues(
      input,
      candidates,
      "hq",
      "breaker_code_gate",
    );
    expect(Number.isFinite(values[install.actionId])).toBe(true);
    const target = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === targetId,
    )!;
    const projected = projectRunnerRigForKnownPath(input, [
      ...input.playerView.own.rig!,
      target,
    ]);
    expect(projected.status).toBe("complete");
    if (projected.status !== "complete") throw Error(projected.reason);
    expect(() => buildAiDecisionInputDto(projected.input)).not.toThrow();
    expect(JSON.stringify(input)).toBe(before);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      input.legalActions.some((a) => a.actionId === decision.actionId),
    ).toBe(true);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: install.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "conditional-install-native",
      }).ok,
    ).toBe(true);
  },
);
