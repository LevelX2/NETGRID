import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { applyAction, hashState, CARD_DEFINITIONS_BY_ID } from "@netgrid/engine";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessMaintenancePreparation } from "./maintenance-preparation";

afterEach(resetResidentPlanPortfolioMemory);

it.each([274, 318])(
  "retains actual receiver prerequisites at physical state %i and obtains a normal completion route while the known receiver is unavailable",
  (version) => {
    const fixture = JSON.parse(
      readFileSync(
        new URL(
          `./fixtures/maintenance-current-head-${version}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const state: GameState = structuredClone(fixture.state);
    // The scenario starts with the installed board at the beginning of the
    // Corp turn and no successful prior Runner run or recent ICE install.
    beginCorpDevelopmentTurn(state);
    state.runnerTurnRunHistory = { current: null, previous: [] };
    if (!state.corpTurnFlags) throw new Error("fixture_corp_turn_flags_missing");
    state.corpTurnFlags.installedIceThisTurn = false;
    state.corpTurnFlags.installedIceLastTurn = false;
    const before = hashState(state);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-ai-v1.4.2-normal",
      ownDeckSnapshot: fixture.ownDeckSnapshot,
    });
    const action = input.legalActions.find(
      (a) => a.type === "rez_card" && a.source === "c3v9",
    )!;
    const receiverId = "c3k5";
    const receiver = state.cardInstances[receiverId]!;
    expect(receiver.definitionId).toBe(576);
    expect(receiver.rezzed).toBe(false);
    const hqRoot = state.corp.servers.find((fort) => fort.id === "hq")!.root;
    expect(hqRoot).toContain(receiverId);
    expect(hqRoot).toContain(action.source);
    const hqIceIds = state.corp.hq.filter((id) =>
      CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!.type === "ice",
    );
    expect(action.corpMaintenancePreparationQuote).toMatchObject({
      complete: false,
      reason:
        version === 274
          ? "unmodeled_background_transition"
          : "runner_payment_projection_required",
      currentReceiverIds: [receiverId],
      currentReceiverFunctions: [
        {
          cardInstanceId: receiverId,
          definitionId: 576,
          kind: "fort_ice_swap",
          active: false,
          hqIceIds,
        },
      ],
      currentCost: { clicks: 0, credits: 1 },
      currentPreparationExpenses: {
        clicks: 0,
        credits: 1,
        remainingRezCredits: 0,
      },
    });
    const candidate = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    }).find((c) => c.actionId === action.actionId)!;
    expect(
      assessMaintenancePreparation(input, candidate, [])!.currentHead,
    ).toEqual({
      status: "deferred",
      reason: "receiver_current_function_has_no_prerequisites_or_bound_support",
    });
    expect(
      assessMaintenancePreparation(input, candidate, [])!.futureAssessment
        .unknown,
    ).toBe(true);
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(currentOffer(input, "end_turn").actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    expect(hashState(state)).toBe(before);

    const completion = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(completion.ok).toBe(true);
    if (!completion.ok) throw new Error(completion.error.message);
    expect(completion.state.cardInstances[action.source]!.rezzed).toBe(false);
    expect(completion.state.cardInstances[receiverId]!.rezzed).toBe(false);
    expect(completion.state.corp.credits).toBe(state.corp.credits);
    expect(completion.state.phase).toBe(
      version === 274 ? "runner_action_phase" : "corp_discard_phase",
    );
  },
);
