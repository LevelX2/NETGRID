import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { describe, expect, it } from "vitest";
import {
  CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  type AiDecision,
} from "@netgrid/shared";

import { chooseAiAction } from "../index";
import { createAiGameSimulator } from "./ai-game-simulator";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";

describe("AI game simulator Engine-randomized decisions", () => {
  it("applies and replays the actual head from a randomized TurnPlan", () => {
    let selections = 0;
    const simulator = createAiGameSimulator({
      chooseDecisionForSimulation: (side, input, config): AiDecision => {
        const credit = input.legalActions.find(
          (action) => action.type === "gain_credit",
        );
        const draw = input.legalActions.find(
          (action) => action.type === "draw_card",
        );
        if (
          selections ||
          side !== "corp" ||
          !credit ||
          !draw ||
          !input.matchId
        ) {
          return chooseAiAction(input, config.aiDecisionRuntimeOptions);
        }
        const quoted =
          config.aiDecisionRuntimeOptions?.quoteRandomizedTurnPlanSelection?.({
            schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
            matchId: input.matchId,
            side,
            stateVersion: input.playerView.stateVersion,
            timingPoint: input.playerView.timingPoint,
            opportunityKey: "simulation:test-turn-plan",
            candidates: [
              {
                familyKey: "safe_setup",
                lineId: "simulation:credit",
                actionId: credit.actionId,
                weight: 1,
              },
              {
                familyKey: "pure_rush",
                lineId: "simulation:draw",
                actionId: draw.actionId,
                weight: 1,
              },
            ],
          });
        if (!quoted?.ok)
          throw new Error("The simulator did not quote the TurnPlan heads.");
        selections += 1;
        return {
          selectionKind: "engine_randomized_turn_plan_selection",
          engineCommand: {
            kind: "engine_randomized_turn_plan_selection",
            quote: quoted.quote,
          },
          reasonCode: "test.simulation_randomized_turn_plan",
          explanation: "Exercise the state-bound randomized head selection.",
          consideredActionIds: [credit.actionId, draw.actionId],
          fallbackUsed: false,
        };
      },
      simulationSideUsesSemanticRuntime: () => true,
      runnerHandUseDiagnosticsForSimulationAction: () => ({}),
      runnerReserveDiagnosticsForSimulationAction: () => ({}),
      runnerCentralPressureDiagnosticsForSimulationAction: () => ({}),
      runnerBreakerCoverageDiagnosticsForSimulationAction: () => ({}),
      runnerEconomySetupDiagnosticsForSimulationAction: () => ({}),
      tagPunishWindowDiagnosticsForSimulationAction: () => ({}),
      corpFutureRunIceDiagnosticsForSimulationAction: () => ({}),
      qualityTagsForAction: () => [],
    });
    const capturedIndices: number[] = [];
    const appliedHeads: AiSimulationAppliedActionCapture[] = [];
    const result = simulator.simulateAiGame({
      replayPolicy: "always",
      seed: "turn-plan-simulation",
      maxActions: 12,
      diagnosticAppliedActionCapture(step) {
        if (step.application.kind === "engine_randomized_turn_plan_selection")
          appliedHeads.push(step);
      },
      corpPositionCapture(batch) {
        capturedIndices.push(...batch.positions.map((row) => row.actionIndex));
      },
    });
    expect(selections).toBe(1);
    expect(result.errors).toEqual([]);
    expect(result.replayOk).toBe(true);
    expect(appliedHeads).toHaveLength(1);
    const head = appliedHeads[0]!;
    if (head.application.kind !== "engine_randomized_turn_plan_selection")
      throw Error("missing randomized TurnPlan receipt");
    expect(head.decision.consideredActionIds).toContain(head.legalAction.actionId);
    expect(head.application.receipt).toMatchObject({
      selectedCandidate: { actionId: head.legalAction.actionId },
      selectedLegalAction: {
        actionId: head.legalAction.actionId,
        source: head.legalAction.source,
        type: head.legalAction.type,
      },
      stateVersionBefore: head.stateBefore.stateVersion,
      timingPoint: head.legalAction.timingPoint,
    });
    expect(result.actionSequence[head.actionIndex]).toMatchObject({
      side: "corp",
      actionType: head.legalAction.type,
      stateVersionBefore: head.stateBefore.stateVersion,
      timingPoint: head.legalAction.timingPoint,
    });
    expect(capturedIndices).toContain(head.actionIndex);
  });

  it("binds Punish route quotes to the current simulation state and overrides foreign callbacks", () => {
    let stateBoundQuotes = 0;
    let foreignQuotes = 0;
    const simulator = createAiGameSimulator({
      chooseDecisionForSimulation: (side, input, config): AiDecision => {
        if (
          side === "corp" &&
          stateBoundQuotes === 0 &&
          input.playerView.timingPoint === "corp_action.main"
        ) {
          if (!input.matchId)
            throw new Error(
              "Simulation Punish quote is missing match binding.",
            );
          const quote = config.aiDecisionRuntimeOptions?.quoteCorpPunishRoute?.(
            {
              schemaVersion: CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
              matchId: input.matchId,
              side: "corp",
              stateVersion: input.playerView.stateVersion,
              timingPoint: input.playerView.timingPoint,
              campaignId: "test:simulation-state-bound-punish",
              routeId: "test:missing-source-route",
              steps: [
                {
                  stepId: "test:missing-source-step",
                  order: 0,
                  kind: "meat_damage",
                  sourceCardInstanceId: "missing-source",
                  sourceCapabilityBindingKind: "card_spec_capability_key",
                  sourceCapabilityId: Number.MAX_SAFE_INTEGER,
                },
              ],
            },
          );
          expect(quote?.ok).toBe(true);
          if (!quote?.ok)
            throw new Error(
              quote?.error.message ??
                "Simulator did not provide a state-bound Punish quote.",
            );
          expect(quote.quote).toMatchObject({
            matchId: input.matchId,
            stateVersion: input.playerView.stateVersion,
            timingPoint: input.playerView.timingPoint,
            complete: false,
            incompleteReasons: ["source_unavailable"],
          });
          stateBoundQuotes += 1;
        }
        return chooseAiAction(input, config.aiDecisionRuntimeOptions);
      },
      simulationSideUsesSemanticRuntime: () => true,
      runnerHandUseDiagnosticsForSimulationAction: () => ({}),
      runnerReserveDiagnosticsForSimulationAction: () => ({}),
      runnerCentralPressureDiagnosticsForSimulationAction: () => ({}),
      runnerBreakerCoverageDiagnosticsForSimulationAction: () => ({}),
      runnerEconomySetupDiagnosticsForSimulationAction: () => ({}),
      tagPunishWindowDiagnosticsForSimulationAction: () => ({}),
      corpFutureRunIceDiagnosticsForSimulationAction: () => ({}),
      qualityTagsForAction: () => [],
    });

    const summary = simulator.simulateAiGame({
      replayPolicy: "always",
      seed: "punish-state-bound-callback",
      maxActions: 12,
      aiDecisionRuntimeOptions: {
        quoteCorpPunishRoute: () => {
          foreignQuotes += 1;
          throw new Error("foreign Punish quote callback must be overridden");
        },
      },
    });

    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(stateBoundQuotes).toBe(1);
    expect(foreignQuotes).toBe(0);
    expect(summary.replayOk).toBe(true);
    expect(JSON.stringify(summary)).not.toMatch(
      /simulation-state-bound-punish|missing-source-route|requestEcho/,
    );
  });

  it("quotes, applies, traces, and replays the Engine-selected LegalAction", () => {
    let randomizedSelections = 0;
    const simulator = createAiGameSimulator({
      chooseDecisionForSimulation: (_side, input, config): AiDecision => {
        const hqIce = input.legalActions.find(
          (action) =>
            action.type === "install_card" &&
            action.payload?.placement === "ice" &&
            action.payload.serverId === "hq" &&
            typeof action.payload.cardId === "string",
        );
        const rdIce = input.legalActions.find(
          (action) =>
            action.type === "install_card" &&
            action.payload?.placement === "ice" &&
            action.payload.serverId === "rd" &&
            action.payload.cardId === hqIce?.payload?.cardId,
        );
        if (randomizedSelections === 0 && hqIce && rdIce && input.matchId) {
          const quote =
            config.aiDecisionRuntimeOptions?.quoteRandomizedIceInstallSelection?.(
              {
                schemaVersion:
                  ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
                matchId: input.matchId,
                side: "corp",
                stateVersion: input.playerView.stateVersion,
                timingPoint: input.playerView.timingPoint,
                planStepId: expectedPlanId("corp.defend_servers", "simulation-near-tie-test"),
                candidates: [
                  { actionId: hqIce.actionId, targetServerId: "hq" },
                  { actionId: rdIce.actionId, targetServerId: "rd" },
                ],
              },
            );
          if (!quote?.ok) {
            throw new Error(
              quote?.error.message ??
                "Simulator did not provide an Engine quote callback.",
            );
          }
          randomizedSelections += 1;
          return {
            selectionKind: "engine_randomized_ice_install_selection",
            engineCommand: {
              kind: "engine_randomized_ice_install_selection",
              quote: quote.quote,
            },
            reasonCode: "test.simulation_randomized_ice_near_tie",
            explanation:
              "Exercise the simulator's atomic Engine-randomized decision path.",
            consideredActionIds: [hqIce.actionId, rdIce.actionId],
            fallbackUsed: false,
          };
        }
        return chooseAiAction(input, config.aiDecisionRuntimeOptions);
      },
      simulationSideUsesSemanticRuntime: () => true,
      runnerHandUseDiagnosticsForSimulationAction: () => ({}),
      runnerReserveDiagnosticsForSimulationAction: () => ({}),
      runnerCentralPressureDiagnosticsForSimulationAction: () => ({}),
      runnerBreakerCoverageDiagnosticsForSimulationAction: () => ({}),
      runnerEconomySetupDiagnosticsForSimulationAction: () => ({}),
      tagPunishWindowDiagnosticsForSimulationAction: () => ({}),
      corpFutureRunIceDiagnosticsForSimulationAction: () => ({}),
      qualityTagsForAction: () => [],
    });

    const appliedHeads: AiSimulationAppliedActionCapture[] = [];
    const summary = simulator.simulateAiGame({
      replayPolicy: "always",
      seed: "near-0",
      maxActions: 12,
      diagnosticAppliedActionCapture(step) {
        if (step.application.kind === "engine_randomized_ice_install_selection")
          appliedHeads.push(step);
      },
    });

    expect(randomizedSelections).toBe(1);
    expect(summary.errors).toEqual([]);
    expect(summary.runtimeFailures).toEqual([]);
    expect(summary.replayOk).toBe(true);
    expect(appliedHeads).toHaveLength(1);
    const head = appliedHeads[0]!;
    if (head.application.kind !== "engine_randomized_ice_install_selection")
      throw Error("missing randomized ICE receipt");
    const targetServerId = head.legalAction.payload?.serverId;
    expect(head.decision.consideredActionIds).toContain(head.legalAction.actionId);
    expect(head.application.receipt).toMatchObject({
      selectedCandidate: { actionId: head.legalAction.actionId, targetServerId },
      selectedLegalAction: {
        actionId: head.legalAction.actionId,
        source: head.legalAction.source,
        type: "install_card",
      },
      stateVersionBefore: head.stateBefore.stateVersion,
      timingPoint: head.legalAction.timingPoint,
    });
    expect(summary.actionSequence[head.actionIndex]).toMatchObject({
      side: "corp",
      actionType: "install_card",
      targetServerId,
      stateVersionBefore: head.stateBefore.stateVersion,
      timingPoint: head.legalAction.timingPoint,
    });
  });
});
