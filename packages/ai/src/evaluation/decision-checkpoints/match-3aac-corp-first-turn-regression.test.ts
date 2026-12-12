import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import { applyAction, getLegalActions } from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3aac-01-corp-first-turn-no-premature-end-d4.json";
import singleCounterPurgeJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-3aac-02-single-tax-counter-no-purge-d67.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 3aac Corp regression evidence", () => {
  it("funds the exact measurable HQ-defense route and installs it instead of completing the turn", () => {
    const checkpoint = structuredClone(
      checkpointJson,
    ) as unknown as AiDecisionCheckpointV1;
    const before = structuredClone(checkpoint.engine.testOnlyGameState);
    before.eventLog = structuredClone(checkpoint.engine.eventPrefix);
    const offers = getLegalActions(before, "corp").filter(
      (action) =>
        action.type === "install_card" &&
        before.cardInstances[action.source]?.definitionId === 75 && // Credit Blocks
        action.payload?.placement === "ice" &&
        action.payload?.serverId === "hq",
    );
    expect(offers).toHaveLength(1);
    const offer = offers[0]!;
    expect(offer).toMatchObject({
      costs: [{ clicks: 1 }],
      payload: {
        postInstallRezQuoteFinalCredits: 6,
        postInstallRezQuoteExpiresAtStateVersion: before.stateVersion,
      },
    });
    expect(before.corp.credits).toBe(5);
    const fundingEvidence = `corp_defense_exact_route_funding_required:hq:${offer.actionId}`;
    checkpoint.expectation.acceptableActions = [{ type: "gain_credit" }];
    checkpoint.expectation.planExecution = {
      acceptablePlanKinds: ["corp.economy"],
      acceptableCapabilities: ["develop_or_convert_corp_economy"],
      requiredAssessmentEvidence: [fundingEvidence],
    };
    const result = runAiDecisionCheckpoint(checkpoint);

    expect(checkpoint.difficulty).toBe("hard");
    expect(result.input.playerView.own.clicks).toBe(2);
    expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
    const {
      root: defenseRoot,
      executor,
      portfolio,
      action,
    } = expectCurrentPlanBinding(result.input, result.decision!, {
      root: "corp.defend_servers",
      executor: "corp.economy",
    });
    expect(action).toMatchObject({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    const defenseRootInstanceId = defenseRoot.instanceId;
    const fundingExecutorId = executor.instanceId;
    const parentNeedId = executor.parentNeedId;
    expect(parentNeedId).toBeDefined();
    expect(portfolio).toMatchObject({
      rootForegroundInstanceId: defenseRootInstanceId,
      executorInstanceId: fundingExecutorId,
    });
    expect(defenseRoot).toMatchObject({
      moduleId: "corp.defend_servers",
      target: { kind: "capability", id: "allocate_server_defense" },
      phase: "defense",
      openNeedIds: expect.arrayContaining([parentNeedId]),
      moduleState: {
        kind: "defense",
        signals: expect.arrayContaining([
          expect.objectContaining({
            defenseId: parentNeedId,
            serverId: "hq",
            phase: "install_ice",
            actionIds: [offer.actionId],
            installRoute: expect.objectContaining({
              progressKind: "funding_required",
              rezFundingGap: 1,
            }),
          }),
        ]),
      },
      persistencePolicy: "locked_sequence",
    });
    expect(executor).toMatchObject({
      moduleId: "corp.economy",
      instanceId: fundingExecutorId,
      parentInstanceId: defenseRootInstanceId,
      moduleState: {
        signal: {
          kind: "parent_funding",
          gap: 1,
          parentNeedId,
          parentPlanInstanceId: defenseRootInstanceId,
          immediateDefenseConversion: true,
          incrementalDefenseReserve: {
            serverId: "hq",
            iceInstanceId: offer.source,
            targetCredits: 6,
          },
          fundingRouteAssessment: {
            headActionId: action.actionId,
            fundingProgress: { targetCredits: 6, projectedCredits: 6 },
          },
          evidenceCode: fundingEvidence,
        },
      },
    });
    expect(result.decision?.evidence).toEqual(
      expect.arrayContaining([
        `plan_first_root:${defenseRootInstanceId}`,
        `plan_first_executor:${fundingExecutorId}`,
        "plan_step_capability:develop_or_convert_corp_economy",
        `plan_assessment_evidence:${fundingEvidence}`,
      ]),
    );
    expect(result.decision?.decisionDebug?.planFirstDecision).toMatchObject({
      selectionAuthority: "turn_plan_commitment",
      rootPlanInstanceId: defenseRootInstanceId,
      leafExecutorInstanceId: fundingExecutorId,
      route: {
        planInstanceId: fundingExecutorId,
        actionId: result.selectedAction?.actionId,
        capabilityId: "develop_or_convert_corp_economy",
      },
      turnPlanning: {
        mode: "cutover",
        selectedLine: {
          phases: [
            expect.objectContaining({
              rootPlanInstanceId: defenseRootInstanceId,
              rootModuleId: "corp.defend_servers",
              rootProvenance: "admitted_support",
              supportBindings: expect.arrayContaining([
                expect.objectContaining({
                  planInstanceId: fundingExecutorId,
                  parentNeedId,
                }),
              ]),
            }),
          ],
        },
      },
    });
    const funded = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: result.decision!.actionId!,
      clientKnownStateVersion: before.stateVersion,
    });
    expect(funded.ok).toBe(true);
    if (!funded.ok) throw Error(JSON.stringify(funded.error));
    expect([funded.state.corp.credits, funded.state.corp.clicks]).toEqual([
      6, 1,
    ]);
    const next = buildAiDecisionInput(funded.state, "corp", {
      ownDeckSnapshot: checkpoint.deckSnapshot,
      difficulty: "hard",
    });
    const install = chooseAiAction(next);
    const followup = expectCurrentPlanBinding(next, install, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    expect(followup.root.instanceId).toBe(defenseRootInstanceId);
    expect(followup.executor.instanceId).toBe(defenseRootInstanceId);
    expect(followup.action).toMatchObject({
      type: "install_card",
      source: offer.source,
      costs: [{ clicks: 1 }],
      payload: {
        serverId: "hq",
        placement: "ice",
        postInstallRezQuoteFinalCredits: 6,
      },
    });
    const installed = applyAction(funded.state, {
      matchId: before.matchId,
      side: "corp",
      actionId: followup.action.actionId,
      clientKnownStateVersion: funded.state.stateVersion,
    });
    if (!installed.ok) throw Error(installed.error.message);
    expect(
      installed.state.corp.servers.find((s) => s.id === "hq")?.ice,
    ).toEqual([offer.source]);
    expect(installed.state.corp.hq).not.toContain(offer.source);
    expect(installed.state.corp).toMatchObject({ clicks: 0, credits: 6 });
  });

  it("rejects a three-action purge for one visible virus counter", () => {
    const result = runAiDecisionCheckpoint(
      structuredClone(
        singleCounterPurgeJson,
      ) as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
    expect(result.selectedAction?.type).not.toBe("purge_runner_virus_counters");
    expect(
      result.decision?.decisionDebug?.actionAlternatives?.find(
        (entry) => entry.actionType === "purge_runner_virus_counters",
      ),
    ).toMatchObject({
      selected: false,
      excluded: true,
      whyNot: expect.arrayContaining([
        "explicitly_nonproductive:corp.respond_to_virus_pressure:corp_virus_purge_has_no_visible_strategic_pressure",
      ]),
    });
  });
});
