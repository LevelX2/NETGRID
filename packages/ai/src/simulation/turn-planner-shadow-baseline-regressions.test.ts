import { isRemoteServerId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup, applyAction } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import {
  listMatchProgressionBenchmarkDeckSlots,
  simulateAiGame,
} from "../simulation";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import { resolveBenchmarkDeckSlot } from "./benchmark-deck-slot-resolver";

const SLOT_ID = "strategy_panel_net_damage_black_ice";
const TOP_RUNNERS_CONFERENCE = 396;

describe("turn-planner shadow behavior-baseline regressions", () => {
  it("owns a current native Top Runners' Conference installation with the card actually held", () => {
    const runnerDeck = { ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: TOP_RUNNERS_CONFERENCE, quantity: 1 }] };
    const state = createGameAfterSetup({ seed: "conference-plan-owner", runnerDeck });
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.runnerTurnRunHistory = { current: [], previous: null };
    RealEngineFixtureBuilder.forState(state).withRunnerGripSize(4)
      .withRunnerCardInGrip(TOP_RUNNERS_CONFERENCE).withRunnerCredits(10).withRunnerClicks(4);
    resetResidentPlanPortfolioMemory();
    const input = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: { deckSnapshotId: "conference-plan-owner", side: "runner",
        cards: runnerDeck.cards.map(c => ({ cardId: c.id, quantity: c.quantity })) },
    });
    input.legalActions = input.legalActions.filter(a => a.type === "install_card" &&
      state.cardInstances[a.source]!.definitionId === TOP_RUNNERS_CONFERENCE);
    expect(input.legalActions).toHaveLength(1);
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(input.legalActions[0]!.actionId);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("runner.recurring_economy");
    const result = applyAction(state, { matchId: state.matchId, side: "runner",
      actionId: decision.actionId!, clientKnownStateVersion: state.stateVersion });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.rig.resources).toContain(input.legalActions[0]!.source);
  });

  it("keeps score-remote defense preparation clean under conservative uncertainty [legacy_compare]", () => {
    const summary = runSeedSummary("ai-behavior-baseline-v1-08", 160);
    const agendaInstallIndex = summary.actionSequence.findIndex(
      (entry) =>
        entry.side === "corp" &&
        entry.actionType === "install_card" &&
        entry.targetCardType === "agenda" &&
        isRemoteServerId(entry.targetServerId) === true,
    );
    const agendaServerId =
      summary.actionSequence[agendaInstallIndex]?.targetServerId;
    const isProtectedRemoteIceInstall = (
      entry: (typeof summary.actionSequence)[number],
      index: number,
    ) =>
      (agendaInstallIndex < 0 || index < agendaInstallIndex) &&
      entry.side === "corp" &&
      entry.actionType === "install_card" &&
      entry.targetCardType === "ice" &&
      isRemoteServerId(entry.targetServerId) === true &&
      (agendaInstallIndex < 0 || entry.targetServerId === agendaServerId) &&
      entry.planKind === "corp.defend_servers";
    const protectedRemoteIceInstallIndex = summary.actionSequence.findIndex(
      isProtectedRemoteIceInstall,
    );
    const corpActionDiagnostic = JSON.stringify(
      summary.actionSequence
        .filter(
          (entry) =>
            entry.side === "corp" && (entry.actionsRemainingBefore ?? 0) > 0,
        )
        .map((entry) => ({
          stateVersionBefore: entry.stateVersionBefore,
          turnNumber: entry.turnNumber,
          actionsRemainingBefore: entry.actionsRemainingBefore,
          actionType: entry.actionType,
          planKind: entry.planKind,
          targetServerId: entry.targetServerId,
          targetCardType: entry.targetCardType,
        })),
      undefined,
      2,
    );

    expect(summary.errors).toEqual([]);
    expect(["action_limit", "game_result"]).toContain(summary.terminationKind);
    expect(summary.actions).toBeGreaterThan(0);
    expect(summary.actions).toBeLessThanOrEqual(160);
    expect(
      protectedRemoteIceInstallIndex,
      corpActionDiagnostic,
    ).toBeGreaterThanOrEqual(0);
    if (agendaInstallIndex >= 0) {
      expect(agendaInstallIndex).toBeGreaterThan(
        protectedRemoteIceInstallIndex,
      );
    }
  }, 180_000);
});

function runSeedSummary(seed: string, maxActions: number) {
  const slot = listMatchProgressionBenchmarkDeckSlots().find(
    (candidate) => candidate.slotId === SLOT_ID,
  );
  if (!slot) throw new Error(`Missing benchmark slot ${SLOT_ID}.`);
  const resolved = resolveBenchmarkDeckSlot(slot);
  if (!resolved.ok) throw new Error(resolved.reason);
  return simulateAiGame({
    seed,
    maxActions,
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    ...resolved.config,
    aiDecisionRuntimeOptions: {
      corpTurnPlannerMode: "legacy_compare",
      runnerTurnPlannerMode: "legacy_compare",
    },
  });
}
