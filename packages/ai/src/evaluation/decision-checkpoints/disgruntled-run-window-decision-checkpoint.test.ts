import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { afterEach, describe, expect, it } from "vitest";
import {
  parseCanonicalCapabilityId,
  canonicalCapabilityId,
  capabilityKey,
} from "@netgrid/cards/engine";
import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-disgruntled-01-post-pass-derez-d277.json";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assertTurnPlanCommitment } from "../../plans/turn-plan-commitment";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

const fixture = () =>
  structuredClone(checkpointJson) as unknown as AiDecisionCheckpointV1;
afterEach(resetResidentPlanPortfolioMemory);

describe("Disgruntled Ice Technician run-window checkpoint", () => {
  it("binds the persisted Rent-I-Con continuation to its canonical CardSpec capability", () => {
    const checkpoint = fixture();
    const portfolio = checkpoint.runtime.residentPlanPortfolio!;
    const commitment = portfolio.turnPlanCommitment!;
    const lease = portfolio.turnPlanExecutionLease!;
    expect(() => assertTurnPlanCommitment(commitment)).not.toThrow();
    const phase = commitment.phases[commitment.cursor.phaseIndex]!;
    const node = phase.nodes[commitment.cursor.nodeIndex]!;
    const invocation = node.invocation;
    expect(invocation.semanticActionType).toBe("breaker.break_subroutine");
    const source =
      checkpoint.engine.testOnlyGameState.cardInstances[
        invocation.sourceCardInstanceId!
      ]!;
    expect(source).toBeDefined();
    const binding = invocation.sourceAbilityBinding!;
    expect(binding.kind).toBe("card_spec_capability_key");
    if (binding.kind !== "card_spec_capability_key")
      throw Error("Missing canonical breaker binding");
    expect(parseCanonicalCapabilityId(binding.sourceAbilityId)).toMatchObject({
      cardDefinitionId: source.definitionId,
      capabilityKey: "break_any_subroutine_and_trash_after_run",
    });
    expect(binding).not.toHaveProperty("abilityId");
    expect(commitment.nextExpectedTransition).toMatchObject({
      phaseId: phase.phaseId,
      nodeId: node.nodeId,
      routeKey: invocation.routeKey,
    });
    expect(lease).toMatchObject({
      commitmentId: commitment.commitmentId,
      sourcePlanId: commitment.sourcePlanId,
      phaseId: phase.phaseId,
      nodeId: node.nodeId,
      routeKey: invocation.routeKey,
      expectationId: commitment.nextExpectedTransition.expectationId,
      currentBinding: {
        stateVersion: commitment.lastValidatedStateIdentity.stateVersion,
      },
    });
  });

  it("rejects a persisted route when its actual bound breaker capability changes", () => {
    const checkpoint = fixture();
    const commitment =
      checkpoint.runtime.residentPlanPortfolio!.turnPlanCommitment!;
    expect(() => assertTurnPlanCommitment(commitment)).not.toThrow();
    const node =
      commitment.phases[commitment.cursor.phaseIndex]!.nodes[
        commitment.cursor.nodeIndex
      ]!;
    const source =
      checkpoint.engine.testOnlyGameState.cardInstances[
        node.invocation.sourceCardInstanceId!
      ]!;
    const binding = node.invocation.sourceAbilityBinding!;
    if (binding.kind !== "card_spec_capability_key")
      throw Error("Missing canonical breaker binding");
    binding.sourceAbilityId = canonicalCapabilityId(
      source.definitionId,
      capabilityKey("pump_strength_one"),
    );
    expect(() => assertTurnPlanCommitment(commitment)).toThrow();
  });

  it("keeps the real post-pass ability inside runner.convert_run_window", () => {
    const checkpoint = fixture();
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const offered = result.input.legalActions.find(
      (action) =>
        action.payload?.cardImplementationAbilityKey ===
        "post_pass_derez_fully_broken_ice_end_run",
    )!;
    expect(offered).toBeDefined();
    const state = structuredClone(checkpoint.engine.testOnlyGameState);
    state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    const target = state.run!.lastPassedIceId!;
    expect(state.cardInstances[target]!.rezzed).toBe(true);
    const targetRef = publicInstallationOf(state, target);
    expect(targetRef).toBeDefined();
    expect(targetRef).not.toBe(target);
    expect(result.selectedAction).toMatchObject({
      actionId: offered.actionId,
      source: offered.source,
      timingPoint: "run.jack_out_window",
      expiresAtStateVersion: state.stateVersion,
      payload: {
        abilityId: "derez_fully_broken_passed_ice_and_end_run",
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey:
          "post_pass_derez_fully_broken_ice_end_run",
        targetIceId: targetRef,
        targetIceDefinitionId: state.cardInstances[target]!.definitionId,
        paymentAmount: 0,
      },
    });
    expect(
      parseCanonicalCapabilityId(
        offered.payload!.cardImplementationAbilityId as number,
      ),
    ).toMatchObject({
      cardDefinitionId: state.cardInstances[offered.source]!.definitionId,
      capabilityKey: "post_pass_derez_fully_broken_ice_end_run",
    });
    expect(result.selectedAction?.payload).not.toHaveProperty(
      "runnerUtilityAbility",
    );
    const decision = result.decision!;
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(result.input)!;
    const root = portfolio.instances.find(
      (p) => p.instanceId === plan.rootPlanInstanceId,
    )!;
    expect(root.moduleId).toBe("runner.convert_run_window");
    expect(plan.leafExecutorInstanceId).toBe(portfolio.executorInstanceId);
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.route).toMatchObject({
      planInstanceId: plan.leafExecutorInstanceId,
      actionId: offered.actionId,
      actionType: "trigger_ability",
      semanticActionType: "card_ability.trigger",
      stateVersion: state.stateVersion,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_action_assessment_evidence:runner_post_pass_derez_and_end_run_plan_admissible",
        `plan_action_assessment_evidence:runner_post_pass_target:${targetRef}`,
      ]),
    );
    const candidate = buildActionSemanticCandidates({
      legalActions: result.input.legalActions,
      observerSide: "runner",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(result.input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    }).find((entry) => entry.actionId === offered.actionId);
    expect(candidate).toMatchObject({
      sourceKind: "card",
      sourceCardInstanceId: offered.source,
      sourceDefinitionId: state.cardInstances[offered.source]!.definitionId,
      abilityId: offered.payload!.cardImplementationAbilityId,
      abilityBindingMethod: "canonical_capability_id",
      projectionIssues: [],
    });
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.cardInstances[target]!.rezzed).toBe(false);
    expect(applied.state.run).toBeFalsy();
    const replay = replayEvents(
      state,
      applied.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (!replay.ok) throw Error("Native post-pass derez replay failed");
    expect(hashGameState(replay.state)).toBe(hashGameState(applied.state));
    expect(JSON.stringify(result.input)).not.toMatch(
      /cardInstances|privatePayload|sessionToken|reconnectToken|joinToken/,
    );
  });
});
