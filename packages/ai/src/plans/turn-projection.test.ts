import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import {
  CURRENT_RULES_BASELINE,
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  DEMO_DECKS,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpEconomyCandidateHasExecutablePayload } from "../corp/economy/economy-routes";
import { corpHqOverflowCandidateIsExactCurrentConversion } from "../corp/hand-management/hand-overflow";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { costProfileForAction } from "../actions/action-cost-timing";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import {
  buildPlanningRulesContext,
  buildPlanningStateIdentity,
} from "./turn-planning-contracts";
import {
  applyCertifiedTurnProjectionDelta,
  assessTurnObservationBoundary,
  boundCurrentStepProjection,
  buildProjectedDecisionFrame,
  certifiedTurnProjectionDeltaFromCandidate,
  PROJECTED_DECISION_FRAME_SCHEMA_VERSION,
  TurnProjectionError,
  type TurnProjectionDelta,
} from "./turn-projection";

describe("turn projection", () => {
  it("bounds random breaker damage without predicting a roll or a lost card", () => {
    const input = decisionInput();
    input.side = "runner";
    const view = input.playerView;
    view.side = view.activeSide = "runner";
    view.timingPoint = "run.encounter_ice";
    const ice = view.servers.find((s) => s.id === "rd")!.ice[0]!;
    ice.rezzed = true;
    view.run = {
      attackedServerId: "rd",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    view.own.rig = [{
      ...card("breaker", "breaker", "program"),
      owner: "runner",
      controller: "runner",
      definitionId: 219,
    }];
    const action: LegalAction = {
      actionId: "break",
      side: "runner",
      type: "break_subroutine",
      source: "breaker",
      label: "Brechen",
      timingPoint: view.timingPoint,
      expiresAtStateVersion: view.stateVersion,
      costs: [{ credits: 0 }],
      targetRequirements: [],
      visibility: "private_to_actor",
      payload: { breakerId: "breaker", iceId: ice.instanceId!, subroutineIndex: 0 },
    };
    input.legalActions = [action];
    const offer = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: view.stateVersion,
    })[0]!;
    const projected = () => {
      const frame = projectedFrame(input);
      const currentStepProjection = boundCurrentStepProjection(input, offer);
      const delta = certifiedTurnProjectionDeltaFromCandidate({
        frame,
        candidate: offer,
        currentStepProjection,
      });
      return { delta, currentStepProjection };
    };
    expect(projected().delta.handCountDelta).toEqual({ minimum: -2, maximum: 0 });
    view.own.gripOrHq.push(card("third", "agenda", "agenda"), card("fourth", "agenda", "agenda"));
    expect(projected().delta).toMatchObject({
      handCountDelta: { minimum: -3, maximum: 0 },
      forgetHandIdentities: true,
    });
    expect(projected().currentStepProjection?.boundaryKind).toBe("public_random_outcome");
    view.own.rig[0]!.definitionId = 226;
    expect(projected().delta.handCountDelta).toEqual({ minimum: 0, maximum: 0 });
  });

  it("bounds the visible entry tax only while moving to active ICE", () => {
    const input = decisionInput();
    input.side = "runner";
    const view = input.playerView;
    view.side = view.activeSide = "runner";
    view.timingPoint = "run.jack_out_window";
    const ice = view.servers.find((s) => s.id === "rd")!.ice[0]!;
    ice.rezzed = true;
    view.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      encounterTaxForFutureIce: 2,
      successful: false,
    };
    const action: LegalAction = {
      actionId: "continue",
      side: "runner",
      type: "continue_run",
      source: "game_rule",
      label: "Run fortsetzen",
      timingPoint: view.timingPoint,
      expiresAtStateVersion: view.stateVersion,
      costs: [],
      targetRequirements: [],
      visibility: "private_to_actor",
    };
    input.legalActions = [action];
    const offer = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: view.stateVersion,
    })[0]!;
    const quote = () => boundCurrentStepProjection(input, offer);
    const delta = () =>
      certifiedTurnProjectionDeltaFromCandidate({
        frame: projectedFrame(input),
        candidate: offer,
        currentStepProjection: quote(),
      }).creditDelta;
    expect(delta()).toEqual({ minimum: -2, maximum: 0 });
    view.run.badPublicityCredits = 1;
    expect(delta()).toEqual({ minimum: -1, maximum: 0 });
    view.run.runnerRunTemporaryCredits = {
      sourceDefinitionId: syntheticCardDefinitionId("temporary"),
      remaining: 1,
      returnUnusedAtRunEnd: true,
    };
    expect(delta()).toEqual({ minimum: 0, maximum: 0 });
    delete view.run.runnerRunTemporaryCredits;
    view.run.nextApproachBypassIceIds = [ice.instanceId!];
    expect(quote()).toBeUndefined();
    delete view.run.nextApproachBypassIceIds;
    ice.rezzed = false;
    expect(quote()).toBeUndefined();
    ice.rezzed = true;
    view.run.phase = "encounter_ice";
    expect(quote()).toBeUndefined();
    view.run.phase = "movement";
    action.expiresAtStateVersion--;
    expect(quote()).toBeUndefined();
  });

  it("matches the native Accounts Receivable payment and payout", () => {
    const cardId = 493;
    const corpDeck = DEMO_DECKS.demo_corp_001;
    const setup = createGameAfterSetup({
      seed: "projection-accounts-receivable",
      runnerDeck: DEMO_DECKS.demo_runner_001,
      corpDeck: {
        ...corpDeck,
        cards: [...corpDeck.cards, { id: cardId, quantity: 1 }],
      },
      traceRulesProfile: "modern_open",
    });
    const draw = getLegalActions(setup, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!;
    const opening = applyAction(setup, {
      matchId: setup.matchId,
      side: "corp",
      actionId: draw.actionId,
      clientKnownStateVersion: setup.stateVersion,
    });
    if (!opening.ok) throw new Error(opening.error.message);
    const state = opening.state;
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(cardId);
    const playerView = getPlayerView(state, "corp");
    const legalActions = getLegalActions(state, "corp");
    const card = playerView.own.gripOrHq.find(
      (entry) => entry.definitionId === cardId,
    )!;
    const offer = buildActionSemanticCandidates({
      legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
    }).find(
      (entry) =>
        entry.sourceCardInstanceId === card.instanceId &&
        entry.actionType === "play_operation",
    )!;
    const input = {
      ...decisionInput(),
      matchId: state.matchId,
      playerView,
      legalActions,
    };
    expect(corpEconomyCandidateHasExecutablePayload(input, offer)).toBe(true);
    const staleOffer = {
      ...input,
      legalActions: legalActions.map((action) =>
        action.actionId === offer.actionId
          ? { ...action, timingPoint: "game.checkpoint" as const }
          : action,
      ),
    };
    expect(corpEconomyCandidateHasExecutablePayload(staleOffer, offer)).toBe(
      false,
    );
    expect(corpHqOverflowCandidateIsExactCurrentConversion(input, offer)).toBe(
      true,
    );
    for (const netHandDelta of [-Infinity, -1.5, -2]) {
      expect(
        corpHqOverflowCandidateIsExactCurrentConversion(input, {
          ...offer,
          economyProjection: { ...offer.economyProjection!, netHandDelta },
        }),
      ).toBe(false);
    }
    expect(
      corpHqOverflowCandidateIsExactCurrentConversion(input, {
        ...offer,
        economyProjection: {
          ...offer.economyProjection!,
          reliability: "unknown",
        },
      }),
    ).toBe(false);

    const frame = projectedFrame(input);
    const delta = certifiedTurnProjectionDeltaFromCandidate({
      frame,
      candidate: offer,
    });
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: offer.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(delta.creditDelta).toEqual({ minimum: 4, maximum: 4 });
    expect(result.state.corp.credits).toBe(9);
    expect(applyCertifiedTurnProjectionDelta(frame, delta).ownCredits).toEqual({
      minimum: result.state.corp.credits,
      maximum: result.state.corp.credits,
    });
  });

  it.each(["pump_breaker", "break_subroutine"] as const)(
    "prices only the exact current %s payment-window opening",
    (type) => {
      const input = decisionInput();
      input.side = "runner";
      input.playerView.side = "runner";
      input.playerView.timingPoint = "run.encounter_ice";
      input.playerView.own.credits = 1;
      const ice = input.playerView.servers[1]!.ice[0]!;
      input.playerView.run = {
        runId: 1,
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: 0 },
        encounteredIce: ice,
        successful: false,
      };
      const action: LegalAction = {
        actionId: "runner.current_breaker_action",
        type,
        side: "runner",
        label: "Current breaker action",
        source: "runner-breaker",
        timingPoint: "run.encounter_ice",
        expiresAtStateVersion: 10,
        costs: [{ credits: 2 }],
        targetRequirements: [],
        visibility: "public",
        payload: {
          breakerId: "runner-breaker",
          iceId: ice.instanceId,
          runnerCostPenaltySupportOpeningCreditAmount: 2,
        },
      };
      input.legalActions = [action];
      const offer = {
        ...candidate({ netCredits: 0, netHand: 0, netActions: 0 }),
        actionId: action.actionId,
        actionType: type,
        costProfile: costProfileForAction(action),
      };
      expect(boundCurrentStepProjection(input, offer)).toEqual({
        liquidCreditCost: 0,
        boundaryKind: "engine_continuation",
      });
      action.payload!.runnerCostPenaltySupportOpeningCreditAmount = 1;
      expect(boundCurrentStepProjection(input, offer)).toBeUndefined();
      action.payload!.runnerCostPenaltySupportOpeningCreditAmount = 2;
      action.payload!.runnerCostPenaltySupportContinuation = true;
      expect(boundCurrentStepProjection(input, offer)).toBeUndefined();
      delete action.payload!.runnerCostPenaltySupportContinuation;
      action.payload!.iceId = "different-ice";
      expect(boundCurrentStepProjection(input, offer)).toBeUndefined();
      action.payload!.iceId = ice.instanceId;
      action.expiresAtStateVersion++;
      expect(boundCurrentStepProjection(input, offer)).toBeUndefined();
    },
  );
  it("prices only the exact legal program-install payment-window opening", () => {
    const input = decisionInput();
    input.side = "runner";
    input.playerView.side = "runner";
    input.playerView.timingPoint = "runner_action.main";
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 1;
    const action: LegalAction = {
      actionId: "rc.runner-wall-breaker",
      type: "install_card",
      side: "runner",
      label: "Wall-Breaker installieren",
      source: "runner-wall-breaker",
      timingPoint: "runner_action.main",
      expiresAtStateVersion: 10,
      costs: [{ clicks: 1, credits: 6 }],
      targetRequirements: [],
      visibility: "private_to_actor",
      payload: {
        cardId: "runner-wall-breaker",
        runnerCostPenaltySupportOpeningCreditAmount: 6,
      },
    };
    input.legalActions = [action];
    const offer = {
      ...candidate({ netCredits: 0, netHand: 0, netActions: 0 }),
      actionId: action.actionId,
      actionType: action.type,
      costProfile: costProfileForAction(action),
    };
    const projection = () => boundCurrentStepProjection(input, offer);
    expect(projection()).toEqual({
      liquidCreditCost: 0,
      boundaryKind: "engine_continuation",
    });
    action.payload!.runnerCostPenaltySupportOpeningCreditAmount = 5;
    expect(projection()).toBeUndefined();
    action.payload!.runnerCostPenaltySupportOpeningCreditAmount = 6;
    action.payload!.cardId = "different-program";
    expect(projection()).toBeUndefined();
    action.payload!.cardId = action.source;
    action.payload!.runnerCostPenaltySupportContinuation = true;
    expect(projection()).toBeUndefined();
    delete action.payload!.runnerCostPenaltySupportContinuation;
    action.payload!.runnerProgramTrashBeforeInstall = true;
    expect(projection()).toBeUndefined();
    delete action.payload!.runnerProgramTrashBeforeInstall;
    action.expiresAtStateVersion++;
    expect(projection()).toBeUndefined();
  });
  it("deducts certified agenda costs and rejects a payment below zero", () => {
    const input = decisionInput();
    input.playerView.own.agendaPoints = 1;
    const frame = projectedFrame(input);
    const payout = candidate({ netCredits: 12, netHand: 0, netActions: 0 });
    payout.costProfile.additionalCosts = ["agendaPointCost"];
    payout.costProfile.agendaPointCost = 1;
    const delta = certifiedTurnProjectionDeltaFromCandidate({
      frame,
      candidate: payout,
    });
    expect(
      applyCertifiedTurnProjectionDelta(frame, delta).ownAgendaPoints,
    ).toEqual({ minimum: 0, maximum: 0 });
    expect(frame.ownAgendaPoints).toEqual({ minimum: 1, maximum: 1 });
    expect(() =>
      applyCertifiedTurnProjectionDelta(frame, {
        ...delta,
        agendaPointDelta: { minimum: -2, maximum: -2 },
      }),
    ).toThrow(/invalid_agenda_point_payment/);
    delete payout.costProfile.agendaPointCost;
    expect(() =>
      certifiedTurnProjectionDeltaFromCandidate({ frame, candidate: payout }),
    ).toThrow(/agenda_point_cost_not_exact/);
  });

  it("repeats the same frame and fingerprint for the same planning input", () => {
    const first = projectedFrame(decisionInput());
    const repeated = projectedFrame(decisionInput());

    expect(repeated).toEqual(first);
    expect(repeated.projectedFrameKey).toBe(first.projectedFrameKey);
  });

  it("builds an immutable side-safe frame with complete known-zone keys", () => {
    const input = decisionInput();
    const frame = projectedFrame(input);

    expect(frame).toMatchObject({
      schemaVersion: PROJECTED_DECISION_FRAME_SCHEMA_VERSION,
      side: "corp",
      ownCredits: { minimum: 5, maximum: 5 },
      actionCapacityLedger: {
        unrestricted: { minimum: 3, maximum: 3 },
      },
      ownHand: {
        count: { minimum: 2, maximum: 2 },
        capacity: 5,
      },
      projectedCleanup: {
        dispositionCoverageComplete: true,
        requiredDiscardRange: { minimum: 0, maximum: 0 },
      },
    });
    expect(frame.ownKnownZones.map((zone) => zone.zoneId)).toEqual(
      expect.arrayContaining([
        "own_hand",
        "own_discard",
        "own_scored",
        "server:rd:ice",
      ]),
    );
    expect(frame.projectedFrameKey).toMatch(/^fnv1a:/);
    expect(input.playerView.own.credits).toBe(5);
  });

  it("projects only guaranteed side-safe semantic deltas without mutating the base", () => {
    const input = decisionInput();
    const frame = projectedFrame(input);
    const delta = certifiedTurnProjectionDeltaFromCandidate({
      frame,
      candidate: candidate({
        netCredits: 4,
        netHand: -1,
        netActions: -1,
      }),
    });
    const projected = applyCertifiedTurnProjectionDelta(frame, delta);

    expect(projected.ownCredits).toEqual({ minimum: 9, maximum: 9 });
    expect(projected.ownHand.count).toEqual({ minimum: 1, maximum: 1 });
    expect(projected.actionCapacityLedger.unrestricted).toEqual({
      minimum: 2,
      maximum: 2,
    });
    expect(projected.projectedFrameKey).not.toBe(frame.projectedFrameKey);
    expect(frame.ownCredits).toEqual({ minimum: 5, maximum: 5 });
  });

  it("tracks restricted action tokens exactly and rejects overconsumption", () => {
    const frame = projectedFrame(decisionInput());
    const tokenId = "restricted-install-actions";
    const grant = {
      tokenId,
      remaining: 3,
      allowedActionTypes: ["install_card"],
      expiresAt: "side_turn_end",
    };
    const addition: TurnProjectionDelta = {
      schemaVersion: "turn-projection-delta-v1",
      deltaId: "add-restricted-capacity",
      expectedBaseFrameKey: frame.projectedFrameKey,
      certification: "legal_action_semantics",
      actionCapacityDelta: { minimum: -1, maximum: -1 },
      restrictedActionCapacityAdds: [grant],
      creditDelta: { minimum: 0, maximum: 0 },
      handCountDelta: { minimum: 0, maximum: 0 },
      knownZoneMoves: [],
      boardUpdates: [],
      usageAdds: [],
      publicEventFactAdds: [],
      reservations: [],
      portfolioProgress: [],
      uncertainty: [],
    };
    const withToken = applyCertifiedTurnProjectionDelta(frame, addition);
    const addAgain = (overrides: Partial<typeof grant>) =>
      applyCertifiedTurnProjectionDelta(withToken, {
        ...addition,
        expectedBaseFrameKey: withToken.projectedFrameKey,
        actionCapacityDelta: { minimum: 0, maximum: 0 },
        restrictedActionCapacityAdds: [{ ...grant, ...overrides }],
      });
    expect(addAgain({}).actionCapacityLedger.restrictedTokens).toEqual([
      { ...grant, remaining: 6 },
    ]);
    expect(() => addAgain({ allowedActionTypes: ["draw_card"] })).toThrow(
      /conflicting_restricted_capacity_add/,
    );
    expect(() => addAgain({ expiresAt: "window_end" })).toThrow(
      /conflicting_restricted_capacity_add/,
    );
    const consumed = applyCertifiedTurnProjectionDelta(withToken, {
      schemaVersion: "turn-projection-delta-v1",
      deltaId: "consume-restricted-capacity",
      expectedBaseFrameKey: withToken.projectedFrameKey,
      certification: "legal_action_semantics",
      actionCapacityDelta: { minimum: 0, maximum: 0 },
      restrictedActionCapacityConsumes: [{ tokenId, amount: 2 }],
      creditDelta: { minimum: 0, maximum: 0 },
      handCountDelta: { minimum: 0, maximum: 0 },
      knownZoneMoves: [],
      boardUpdates: [],
      usageAdds: [],
      publicEventFactAdds: [],
      reservations: [],
      portfolioProgress: [],
      uncertainty: [],
    });

    expect(consumed.actionCapacityLedger.restrictedTokens).toEqual([
      expect.objectContaining({ tokenId, remaining: 1 }),
    ]);
    expect(() =>
      applyCertifiedTurnProjectionDelta(consumed, {
        schemaVersion: "turn-projection-delta-v1",
        deltaId: "overconsume-restricted-capacity",
        expectedBaseFrameKey: consumed.projectedFrameKey,
        certification: "legal_action_semantics",
        actionCapacityDelta: { minimum: 0, maximum: 0 },
        restrictedActionCapacityConsumes: [{ tokenId, amount: 2 }],
        creditDelta: { minimum: 0, maximum: 0 },
        handCountDelta: { minimum: 0, maximum: 0 },
        knownZoneMoves: [],
        boardUpdates: [],
        usageAdds: [],
        publicEventFactAdds: [],
        reservations: [],
        portfolioProgress: [],
        uncertainty: [],
      }),
    ).toThrowError(/restricted_capacity_overconsumed/);
  });

  it("moves a known own card and advances it only from an exact base frame", () => {
    const input = decisionInput();
    const frame = projectedFrame(input);
    const projected = applyCertifiedTurnProjectionDelta(frame, {
      schemaVersion: "turn-projection-delta-v1",
      deltaId: "install-agenda",
      expectedBaseFrameKey: frame.projectedFrameKey,
      certification: "plan_module_exact",
      actionCapacityDelta: { minimum: -1, maximum: -1 },
      creditDelta: { minimum: 0, maximum: 0 },
      handCountDelta: { minimum: -1, maximum: -1 },
      knownZoneMoves: [
        {
          instanceId: "agenda-1",
          fromZoneId: "own_hand",
          toZoneId: "server:r1:root",
        },
      ],
      boardUpdates: [
        {
          instanceId: "agenda-1",
          zoneId: "server:r1:root",
          serverId: "r1",
          advancementDelta: 1,
        },
      ],
      usageAdds: ["installed_this_turn:agenda-1"],
      publicEventFactAdds: [],
      reservations: [],
      portfolioProgress: [],
      uncertainty: [],
    });

    expect(
      projected.ownKnownZones.find((zone) => zone.zoneId === "server:r1:root")
        ?.instanceIds,
    ).toContain("agenda-1");
    expect(
      projected.ownKnownBoard.find((card) => card.instanceId === "agenda-1"),
    ).toMatchObject({ serverId: "r1", advancement: 1 });
    expect(projected.usageLedger).toContain("installed_this_turn:agenda-1");

    expect(() =>
      applyCertifiedTurnProjectionDelta(projected, {
        schemaVersion: "turn-projection-delta-v1",
        deltaId: "stale-delta",
        expectedBaseFrameKey: frame.projectedFrameKey,
        certification: "plan_module_exact",
        actionCapacityDelta: { minimum: 0, maximum: 0 },
        creditDelta: { minimum: 0, maximum: 0 },
        handCountDelta: { minimum: 0, maximum: 0 },
        knownZoneMoves: [],
        boardUpdates: [],
        usageAdds: [],
        publicEventFactAdds: [],
        reservations: [],
        portfolioProgress: [],
        uncertainty: [],
      }),
    ).toThrowError(/base_frame_mismatch/);
  });

  it("ends a draw at a private boundary but values remaining capacity abstractly", () => {
    const early = assessTurnObservationBoundary({
      boundaryKind: "private_observation",
      remainingActionCapacity: { minimum: 3, maximum: 3 },
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["draw_one_card"],
    });
    const late = assessTurnObservationBoundary({
      boundaryKind: "private_observation",
      remainingActionCapacity: { minimum: 0, maximum: 0 },
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["draw_one_card"],
    });

    expect(early.postBoundaryOptionality).toEqual({
      minimum: 3,
      maximum: 3,
      unit: "usable_actions",
    });
    expect(late.postBoundaryOptionality.maximum).toBe(0);
    expect(JSON.stringify(early)).not.toMatch(
      /futureAction|futureCard|nextPhase/,
    );
  });

  it("binds need-hit optionality to bounded probabilities", () => {
    const boundary = assessTurnObservationBoundary({
      boundaryKind: "private_observation",
      remainingActionCapacity: { minimum: 2, maximum: 2 },
      residualTurnValueBasis: "open_need_hit_distribution",
      immediateOutcomeCodes: ["search_for_icebreaker"],
      hitProbabilityBands: [
        {
          needId: "breaker:barrier",
          minimumProbability: 0.2,
          maximumProbability: 0.45,
        },
      ],
    });
    expect(boundary.postBoundaryOptionality).toEqual({
      minimum: 0.2,
      maximum: 0.45,
      unit: "need_hit_probability",
    });
    expect(() =>
      assessTurnObservationBoundary({
        boundaryKind: "private_observation",
        remainingActionCapacity: { minimum: 2, maximum: 2 },
        residualTurnValueBasis: "open_need_hit_distribution",
        immediateOutcomeCodes: [],
        hitProbabilityBands: [
          {
            needId: "invalid",
            minimumProbability: 0.8,
            maximumProbability: 0.2,
          },
        ],
      }),
    ).toThrow(TurnProjectionError);
  });

  it("marks every unclassified own hand instance before cleanup", () => {
    const input = decisionInput();
    const rulesContext = buildPlanningRulesContext({
      rulesBaseline: CURRENT_RULES_BASELINE,
      formatProfileId: "test-format",
      cardPoolSnapshotId: "test-pool",
    });
    const frame = buildProjectedDecisionFrame({
      input,
      rulesContext,
      stateIdentity: buildPlanningStateIdentity(input),
      turnKey: "corp:1",
      handDispositions: new Map([["agenda-1", "campaign_hold"]]),
    });

    expect(frame.projectedCleanup).toEqual(
      expect.objectContaining({
        dispositionCoverageComplete: false,
        unclassifiedInstanceIds: ["operation-1"],
      }),
    );
  });
});

function projectedFrame(input: AiDecisionInput) {
  return buildProjectedDecisionFrame({
    input,
    rulesContext: buildPlanningRulesContext({
      rulesBaseline: CURRENT_RULES_BASELINE,
      formatProfileId: "test-format",
      cardPoolSnapshotId: "test-pool",
    }),
    stateIdentity: buildPlanningStateIdentity(input),
    turnKey: "corp:1",
    handDispositions: new Map([
      ["agenda-1", "campaign_hold"],
      ["operation-1", "current_plan_route"],
    ]),
  });
}

function candidate(params: {
  netCredits: number;
  netHand: number;
  netActions: number;
}): ActionSemanticCandidate {
  return {
    actionId: "play-operation",
    actionType: "play_operation",
    actorSide: "corp",
    visibilityScope: "actor_private",
    legalActionRef: {
      actionId: "play-operation",
      actionType: "play_operation",
      originalPayloadKeys: [],
    },
    sourceKind: "card",
    sourceCardInstanceId: "operation-1",
    sourceDefinitionId: syntheticCardDefinitionId("operation"),
    abilityBindingMethod: "unresolved",
    semanticActionType: "economy.gain_credit",
    cardContextSignals: [],
    actionTacticSignals: [],
    strategySupport: [],
    conditions: [],
    risks: [],
    constraints: [],
    costProfile: {
      clickCost: 1,
      creditCost: 0,
      costKnownStatus: "known",
      additionalCosts: [],
    },
    timingProfile: {},
    boardContext: {
      source: "ai_decision_input",
      sideSafe: true,
      stateVersion: 10,
      notes: [],
    },
    confidence: "high",
    stateVersion: 10,
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    hardGates: [],
    evidence: [],
    economyProjection: {
      schemaVersion: "action-economy-projection-v1",
      kind: "immediate_liquid",
      timing: "immediate",
      creditRestriction: "general",
      clickCost: 1,
      creditCost: 0,
      grossLiquidCreditGain: params.netCredits,
      netLiquidCreditGain: params.netCredits,
      cardsDrawn: 0,
      cardsConsumed: 1,
      netHandDelta: params.netHand,
      payoutMode: "fixed",
      repeatable: "unknown",
      reliability: "guaranteed",
      source: "legal_action_payload",
      confidence: "high",
      evidence: [],
    },
    actionCapacityProjection: {
      schemaVersion: "action-capacity-projection-v1",
      kind: "non_action_capacity",
      timing: "immediate",
      restriction: "unrestricted",
      allowedActionTypes: [],
      listedActionCost: 1,
      grossActionsGained: 0,
      generatedActionsConsumedByCurrentAction: 0,
      preExistingActionCost: 1,
      followupActionCapacity: 0,
      netCurrentTurnActionDelta: params.netActions,
      actionDebt: 0,
      selfFinancing: false,
      source: "legal_action_payload",
      reliability: "guaranteed",
      repeatable: "unknown",
      confidence: "high",
      evidence: [],
    },
  };
}

function decisionInput(): AiDecisionInput {
  const agenda = card("agenda-1", "agenda", "agenda");
  const operation = card("operation-1", "operation", "operation");
  const ice = card("rd-ice", "ice", "ice");
  return {
    side: "corp",
    difficulty: "hard",
    profileId: "projection-test",
    seed: "projection-test",
    decisionId: "projection-test",
    actionNumber: 10,
    eventTail: [],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      side: "corp",
      stateVersion: 10,
      timingPoint: "corp_action.main",
      activeSide: "corp",
      phase: "action",
      own: {
        identity: card("corp-id", "corp-id", "identity"),
        credits: 5,
        clicks: 3,
        agendaPoints: 0,
        gripOrHq: [agenda, operation],
        stackOrRdCount: 20,
        heapOrArchives: [],
        scoreArea: [],
        maxHandSize: 5,
        tags: 0,
      },
      opponent: {
        identity: card("runner-id", "runner-id", "identity"),
        credits: 5,
        clicks: 4,
        agendaPoints: 0,
        tags: 0,
        handCount: 5,
        maxHandSize: 5,
        deckCount: 40,
        discardCount: 0,
        scoreArea: [],
      },
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [ice], root: [] },
        { id: "archives", label: "Archives", ice: [], root: [] },
        { id: "r1", label: "Remote 1", ice: [], root: [] },
      ],
      publicEvents: [],
      legalActions: [],
      winner: null,
      agendaPointsToWin: 7,
    },
    legalActions: [],
  } as unknown as AiDecisionInput;
}

function card(
  instanceId: string,
  fixtureName: string,
  type: NonNullable<VisibleCard["type"]>,
): VisibleCard {
  return {
    instanceId,
    definitionId: syntheticCardDefinitionId(fixtureName),
    title: fixtureName,
    type,
    known: true,
    owner: "corp",
    controller: "corp",
  };
}
