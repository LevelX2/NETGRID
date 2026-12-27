import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import type {
  CorpDefenseSignal,
  CorpGenericDefenseSignal,
  CorpScoreProtectionDrawSignal,
  CorpScoreProtectionInstallSignal,
  CorpScoreProtectionStagingInstallSignal,
} from "./corp-defense-contracts";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

import {
  assessFundingOnlyIceStaging,
  buildCorpDefenseTurnPlanningSlice,
} from "../corp/defense/corp-defense-turn-planning";
import { buildPlanningStateIdentity } from "./turn-planning-contracts";

describe("Corp defense/economy turn-planning vertical slice", () => {
  it.each(["current", "wrong_action", "unknown_cost"] as const)(
    "quotes the bounded generic Defense draw without an invented Score parent: %s",
    (variant) => {
      const draw = baseCandidate("draw", "draw.card", "basic_action");
      const signal: CorpGenericDefenseSignal = {
        kind: "generic",
        defenseId: "draw:rd",
        serverId: "rd",
        phase: "draw_for_ice",
        sourceDefinitionIds: [],
        actionIds: ["draw"],
        urgent: true,
        centralPressure: "terminal",
        value: 1000,
        evidenceCode: "corp_missing_concrete_defense_draw:rd",
      };
      if (variant === "wrong_action") signal.actionIds = ["other-draw"];
      if (variant === "unknown_cost")
        draw.costProfile.costKnownStatus = "unknown";
      const slice = buildSlice(decisionInput(), [signal], [], [draw]);
      expect(slice.lines.length).toBe(variant === "current" ? 1 : 0);
      if (variant === "current") {
        expect(slice.lines[0]).toMatchObject({
          disposition: "draw_for_ice",
          currentActionId: "draw",
          priorityClass: "P2",
          defenseValue: 12,
          campaignQuote: { nextMilestoneId: "replan_after_defense_draw" },
        });
        expect(slice.lines[0]!.supportBinding).toBeUndefined();
        expect(slice.lines[0]!.valueClaims[0]).toMatchObject({
          contributionKind: "option_preservation",
          amount: 12,
          dependencyKeys: [],
        });
      }
    },
  );

  it.each([
    {
      urgent: true,
      pressure: "terminal" as const,
      serverId: "rd",
      priority: "P2",
    },
    {
      urgent: false,
      pressure: "material" as const,
      serverId: "rd",
      priority: "P3",
    },
    {
      urgent: false,
      pressure: undefined,
      serverId: "r1",
      priority: "P6",
    },
  ])(
    "quotes $priority for the exact $serverId route instead of another portfolio need",
    ({ urgent, pressure, serverId, priority }) => {
      const input = decisionInput();
      const defense = defenseSignal({
        disposition: "productive",
        effect: "satisfied",
        fundingGap: 0,
        ...(pressure ? { centralPressure: pressure } : {}),
      });
      defense.urgent = urgent;
      defense.serverId = serverId;
      defense.installRoute = {
        ...defense.installRoute!,
        projection: {
          ...defense.installRoute!.projection,
          targetServerId: serverId,
        },
      };
      const slice = buildSlice(
        input,
        [defense],
        [],
        [installCandidate("install-rd", "ice-1", serverId)],
      );
      expect(slice.lines).toHaveLength(1);
      expect(slice.lines[0]).toMatchObject({
        currentActionId: "install-rd",
        targetServerId: serverId,
        priorityClass: priority,
      });
      expect(slice.lines[0]!.terminalClosure).toEqual(
        urgent ? { requiredClicks: 1, requiredCredits: 4 } : undefined,
      );
    },
  );

  it("values the visible agenda exposure fact independently of its diagnostic code", () => {
    const input = decisionInput();
    const defense = defenseSignal({
      disposition: "productive",
      effect: "satisfied",
      fundingGap: 0,
    });
    const candidate = installCandidate("install-rd", "ice-1", "rd");
    const value = (signal: CorpGenericDefenseSignal) =>
      buildSlice(input, [signal], [], [candidate]).lines[0]!.defenseValue;
    const formerDiagnostic = "engine_certified_visible_agenda_exposure_defense";
    expect(value({ ...defense, evidenceCode: formerDiagnostic })).toBe(
      value(defense),
    );
    expect(value({ ...defense, visibleAgendaExposureDefense: true })).toBe(
      value(defense) + 20,
    );
    expect(
      value({
        ...defense,
        visibleAgendaExposureDefense: true,
        evidenceCode: formerDiagnostic,
      }),
    ).toBe(value(defense) + 20);
  });

  it("binds exact funding before the ICE install without duplicating defense value", () => {
    const input = decisionInput();
    offerFundingAction(input, 2);
    const defense = defenseSignal({
      disposition: "funding_only",
      effect: "progress",
      fundingGap: 2,
    });
    const economy: CorpEconomyNeedSignal = {
      kind: "parent_funding",
      needId: "defense-reserve:rd:ice-1",
      gap: 2,
      actionIds: ["gain-credits"],
      immediateDefenseConversion: true,
      parentPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
      parentPlanModuleId: "corp.defend_servers",
      parentNeedId: defense.defenseId,
      incrementalDefenseReserve: {
        targetCredits: 7,
        serverId: "rd",
        iceInstanceId: "ice-1",
      },
      urgentForScore: false,
      evidenceCode: defense.evidenceCode,
    };
    const slice = buildSlice(
      input,
      [defense],
      [economy],
      [economyCandidate(), installCandidate("install-rd", "ice-1", "rd")],
    );
    const line = slice.lines[0]!;

    for (const reliability of ["conditional", "unknown"] as const) {
      const uncertain = economyCandidate();
      uncertain.economyProjection!.reliability = reliability;
      const result = buildSlice(
        input,
        [defense],
        [economy],
        [uncertain, installCandidate("install-rd", "ice-1", "rd")],
      );
      expect(result.lines.some((entry) => entry.rezReadyAfterLine)).toBe(false);
      expect(
        result.lines.some((entry) => entry.currentActionId === "gain-credits"),
      ).toBe(false);
    }
    const wrongFort = installCandidate("install-rd", "ice-1", "hq");
    wrongFort.targetContext!.availableTargets = installCandidate(
      "install-rd",
      "ice-1",
      "rd",
    ).targetContext!.selectedTargets;
    expect(
      buildSlice(input, [defense], [economy], [economyCandidate(), wrongFort])
        .lines,
    ).toEqual([]);
    const staleInput = structuredClone(input);
    staleInput.legalActions.find((action) => action.actionId === "install-rd")!
      .expiresAtStateVersion--;
    expect(
      buildSlice(
        staleInput,
        [defense],
        [economy],
        [economyCandidate(), installCandidate("install-rd", "ice-1", "rd")],
      ).lines,
    ).toEqual([]);

    expect(line).toMatchObject({
      disposition: "fund_then_install",
      currentActionId: "gain-credits",
      fundingGapBefore: 2,
      fundingGapAfter: 0,
      rezReadyAfterLine: true,
    });
    expect(line.nodes.map((node) => node.ownerModuleId)).toEqual([
      "corp.economy",
      "corp.defend_servers",
    ]);
    expect(line.nodes.map((node) => node.planInstanceId)).toEqual([
      "pkb9qmfqz08nftxe07cix61nn",
      expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
    ]);
    expect(line.evidenceCodes).toContain(
      "defense_funding_support_instance:pkb9qmfqz08nftxe07cix61nn",
    );
    expect(
      line.valueClaims.filter(
        (claim) => claim.ownerModuleId === "corp.defend_servers",
      ),
    ).toHaveLength(1);
  });

  it("does not create a Defense funding head from a draw operation when R&D is empty", () => {
    const input = decisionInput();
    input.playerView.own.stackOrRdCount = 0;
    input.legalActions = [
      {
        actionId: "gain-credits",
        side: "corp",
        type: "play_operation",
        label: "Night Shift",
        source: "night-shift-card",
        timingPoint: "corp_action.main",
        costs: [{ clicks: 1 }],
        targetRequirements: [],
        choiceRequirements: [],
        visibility: "private_to_actor",
        expiresAtStateVersion: 30,
        payload: { gainCreditsAmount: 2, drawCardsAmount: 1 },
      },
    ];
    input.playerView.legalActions = structuredClone(input.legalActions);
    const defense = defenseSignal({
      disposition: "funding_only",
      effect: "progress",
      fundingGap: 2,
    });
    const economy: CorpEconomyNeedSignal = {
      kind: "parent_funding",
      needId: "defense-reserve:rd:ice-1",
      gap: 2,
      actionIds: ["gain-credits"],
      immediateDefenseConversion: true,
      parentPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
      parentPlanModuleId: "corp.defend_servers",
      parentNeedId: defense.defenseId,
      incrementalDefenseReserve: {
        targetCredits: 7,
        serverId: "rd",
        iceInstanceId: "ice-1",
      },
      urgentForScore: false,
      evidenceCode: defense.evidenceCode,
    };
    const nightShift = economyCandidate(2);
    nightShift.actionType = "play_operation";
    nightShift.economyProjection = {
      ...nightShift.economyProjection!,
      cardsDrawn: 1,
      cardsConsumed: 1,
      netHandDelta: 0,
    };

    const slice = buildSlice(
      input,
      [defense],
      [economy],
      [nightShift, installCandidate("install-rd", "ice-1", "rd")],
    );

    expect(
      slice.lines.some((line) => line.currentActionId === "gain-credits"),
    ).toBe(false);
    expect(
      slice.lines
        .flatMap((line) => line.nodes)
        .some((node) => node.ownerModuleId === "corp.economy"),
    ).toBe(false);
  });

  it("admits a capped bluff on an empty central only with a credible later-rez horizon", () => {
    const input = decisionInput();
    const defense = defenseSignal({
      disposition: "funding_only",
      effect: "no_progress",
      fundingGap: 2,
    });
    const assessment = assessFundingOnlyIceStaging({
      input,
      signal: defense,
      productiveAlternativeExists: false,
      fundingAlternativeExists: false,
    });
    expect(assessment).toEqual({
      admissible: true,
      disposition: "bounded_bluff",
      bluffValue: 3,
      reasonCode: "bounded_central_bluff_with_credible_funding_horizon",
    });

    const slice = buildSlice(
      input,
      [defense],
      [],
      [installCandidate("install-rd", "ice-1", "rd")],
    );
    expect(slice.lines[0]).toMatchObject({
      disposition: "bounded_bluff",
      bluffValue: 3,
      defenseValue: 0,
      totalValue: -3,
      rezReadyAfterLine: false,
    });
    expect(slice.lines[0]?.valueClaims).toEqual([
      expect.objectContaining({
        ownerModuleId: "corp.defend_servers",
        amount: 3,
      }),
    ]);
    expect(slice.lines[0]?.evidenceCodes).toContain(
      "ice_decision_owned_by_corp_defend_servers",
    );
  });

  it("keeps partial exact funding ahead of staging even when one action cannot close the whole gap", () => {
    const input = decisionInput();
    offerFundingAction(input, 1);
    const defense = defenseSignal({
      disposition: "funding_only",
      effect: "progress",
      fundingGap: 2,
    });
    const economy: CorpEconomyNeedSignal = {
      kind: "parent_funding",
      needId: "defense-reserve:rd:ice-1",
      gap: 2,
      actionIds: ["gain-credits"],
      immediateDefenseConversion: true,
      parentPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
      parentPlanModuleId: "corp.defend_servers",
      parentNeedId: defense.defenseId,
      incrementalDefenseReserve: {
        targetCredits: 7,
        serverId: "rd",
        iceInstanceId: "ice-1",
      },
      urgentForScore: false,
      evidenceCode: defense.evidenceCode,
    };
    const slice = buildSlice(
      input,
      [defense],
      [economy],
      [economyCandidate(1), installCandidate("install-rd", "ice-1", "rd")],
    );

    expect(slice.lines).toEqual([]);
    expect(slice.rejected).toEqual([
      expect.objectContaining({
        defenseId: defense.defenseId,
        reasonCode: "exact_funding_before_install_available",
      }),
    ]);
  });

  it("rejects a weak bluff when useful defense is already available or the target has no pressure gap", () => {
    const input = decisionInput();
    input.playerView.servers.find((server) => server.id === "rd")!.ice = [
      visibleCard("existing-ice", "ice"),
    ];
    const weak = defenseSignal({
      disposition: "funding_only",
      effect: "no_progress",
      fundingGap: 2,
      centralPressure: undefined,
    });
    expect(
      assessFundingOnlyIceStaging({
        input,
        signal: weak,
        productiveAlternativeExists: false,
        fundingAlternativeExists: false,
      }),
    ).toEqual({
      admissible: false,
      reasonCode: "bluff_has_no_defense_or_tempo_basis",
    });
    expect(
      assessFundingOnlyIceStaging({
        input,
        signal: weak,
        productiveAlternativeExists: true,
        fundingAlternativeExists: false,
      }),
    ).toEqual({
      admissible: false,
      reasonCode: "productive_defense_install_available",
    });
  });

  it.each([
    { serverId: "new_remote", requiredPoints: 0, pointBank: 0, ready: true },
    { serverId: "r2", requiredPoints: 1, pointBank: 0, ready: false },
    { serverId: "r2", requiredPoints: 1, pointBank: 1, ready: true },
  ])(
    "keeps staging delegated and distinguishes mandatory point funding: %j",
    ({ serverId, requiredPoints, pointBank, ready }) => {
      const input = decisionInput();
      input.playerView.own.agendaPoints = pointBank;
      const staging: CorpScoreProtectionStagingInstallSignal = {
        kind: "score_protection_staging_install",
        defenseId: "score-protection-staging-install:agenda-1:install-remote",
        serverId,
        phase: "install_ice",
        parentProjectId: "agenda-1",
        parentNeedId: "score-protection:agenda-1",
        delegatedPriorityClass: "P4",
        actionId: "install-remote",
        sourceCardInstanceId: "ice-1",
        sourceDefinitionId: syntheticCardDefinitionId("ice-definition"),
        evidenceCode: `score_protection_staging_install:agenda-1:${serverId}`,
      };
      input.legalActions = [
        {
          actionId: "install-remote",
          side: "corp",
          type: "install_card",
          label: "Install ICE",
          source: "ice-1",
          timingPoint: "corp_action.main",
          costs: [{ clicks: 1 }],
          targetRequirements: [],
          choiceRequirements: [],
          visibility: "private_to_actor",
          expiresAtStateVersion: 30,
          payload: {
            placement: "ice",
            cardId: "ice-1",
            serverId,
            postInstallRezQuoteComplete: true,
            postInstallRezQuoteCardId: "ice-1",
            postInstallRezQuoteTargetServerId: serverId,
            postInstallRezQuoteProjectedServerId:
              serverId === "new_remote" ? "r1" : serverId,
            postInstallRezQuoteExpiresAtStateVersion: 30,
            postInstallRezQuoteFinalCredits: 1,
            postInstallRezQuoteMandatoryAgendaPointCost: requiredPoints,
            ...(requiredPoints > 0
              ? {
                  postInstallRezQuoteMandatoryAdditionalCostKind:
                    "agenda_point",
                }
              : {}),
          },
        },
      ];
      input.playerView.legalActions = structuredClone(input.legalActions);

      const slice = buildSlice(
        input,
        [staging],
        [],
        [installCandidate("install-remote", "ice-1", serverId)],
      );

      expect(slice.lines).toHaveLength(1);
      expect(slice.lines[0]).toMatchObject({
        disposition: "stage_for_later_rez",
        targetServerId: serverId,
        supportBinding: {
          parentPlanInstanceId: expectedPlanId("corp.score_agenda", "agenda-1"),
          parentNeedId: "score-protection:agenda-1",
        },
        currentActionId: "install-remote",
        rezReadyAfterLine: ready,
        priorityClass: "P4",
        bluffValue: 0,
      });
      expect(slice.lines[0]?.campaignQuote.nextMilestoneId).toBe(
        ready
          ? "score_remote_ice_staged_rez_ready"
          : "score_remote_ice_staged_for_later_rez",
      );
      expect(slice.lines[0]?.nodes).toEqual([
        expect.objectContaining({
          ownerModuleId: "corp.defend_servers",
          projectedOnly: false,
        }),
      ]);
      expect(slice.lines[0]?.valueClaims[0]?.conflictKeys).toEqual([
        `server:${serverId}:ice:ice-1`,
      ]);
      expect(slice.lines[0]?.evidenceCodes).toEqual(
        expect.arrayContaining([
          `defense_target:${serverId}`,
          "score_protection_staging_delegated_to_defense_plan",
          "ice_decision_owned_by_corp_defend_servers",
        ]),
      );
    },
  );

  it("turns a funded exact score-protection ICE route into a delegated defense line", () => {
    const input = decisionInput();
    const generic = defenseSignal({
      disposition: "productive",
      effect: "satisfied",
      fundingGap: 0,
    });
    const signal: CorpScoreProtectionInstallSignal = {
      kind: "score_protection_install",
      defenseId: "score-protection-install:agenda-1:install-rd",
      serverId: "rd",
      phase: "install_ice",
      parentProjectId: "agenda-1",
      parentNeedId: "score-protection:agenda-1",
      delegatedPriorityClass: "P4",
      actionId: "install-rd",
      sourceCardInstanceId: "ice-1",
      sourceDefinitionId: syntheticCardDefinitionId("ice-definition"),
      effect: "satisfied",
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      totalInstallAndRezCredits: 2,
      projection: generic.installRoute!
        .projection as CorpScoreProtectionInstallSignal["projection"],
      evidenceCode: "score_protection_satisfied:agenda-1:rd",
    };

    const slice = buildSlice(
      input,
      [signal],
      [],
      [installCandidate("install-rd", "ice-1", "rd")],
    );

    expect(slice.lines).toHaveLength(1);
    expect(slice.lines[0]).toMatchObject({
      currentActionId: "install-rd",
      disposition: "install_rez_ready",
      supportBinding: {
        parentPlanInstanceId: expectedPlanId("corp.score_agenda", "agenda-1"),
        parentNeedId: "score-protection:agenda-1",
      },
      targetServerId: "rd",
      priorityClass: "P4",
      defenseValue: 30,
    });
    expect(slice.lines[0]?.valueClaims[0]).toMatchObject({
      ownerModuleId: "corp.defend_servers",
      objectiveKey: "score-protection:agenda-1",
      dependencyKeys: ["score-protection:agenda-1"],
    });
    expect(slice.lines[0]?.evidenceCodes).toContain(
      "score_protection_install_delegated_to_defense_plan",
    );
  });

  it("ends a score-protection draw phase at the observation boundary and replans", () => {
    const input = decisionInput();
    const signal: CorpScoreProtectionDrawSignal = {
      kind: "score_protection_draw",
      defenseId: "score-defense-draw:agenda-1:draw",
      serverId: "new_remote",
      phase: "draw_for_ice",
      parentProjectId: "agenda-1",
      parentNeedId: "score-protection:agenda-1",
      delegatedPriorityClass: "P4",
      actionId: "draw",
      cleanupReplacementDraw: true,
      drawAttemptState: {
        turnKey: "corp:4",
        remainingAttempts: 1,
      },
      evidenceCode: "score_plan_requires_effective_ice_draw:agenda-1",
    };
    const draw = baseCandidate("draw", "draw.card", "basic_action");
    draw.sourceKind = "basic_action";
    draw.economyProjection = {
      schemaVersion: "action-economy-projection-v1",
      kind: "non_economy",
      timing: "immediate",
      creditRestriction: "general",
      clickCost: 1,
      creditCost: 0,
      cardsDrawn: 1,
      cardsConsumed: 0,
      netHandDelta: 1,
      repeatable: true,
      reliability: "guaranteed",
      source: "basic_action_contract",
      confidence: "high",
      evidence: [],
    };

    const slice = buildSlice(input, [signal], [], [draw]);

    expect(slice.lines[0]).toMatchObject({
      disposition: "draw_for_ice",
      currentActionId: "draw",
      supportBinding: {
        parentPlanInstanceId: expectedPlanId("corp.score_agenda", "agenda-1"),
        parentNeedId: "score-protection:agenda-1",
      },
      priorityClass: "P4",
      campaignQuote: {
        nextMilestoneId: "replan_after_score_protection_draw",
        expiresAt: "current_turn_end",
      },
    });
    expect(slice.lines[0]?.evidenceCodes).toContain(
      "observation_boundary_after_draw",
    );
  });
});

function buildSlice(
  input: AiDecisionInput,
  defenseNeeds: CorpDefenseSignal[],
  economyNeeds: CorpEconomyNeedSignal[],
  candidates: ActionSemanticCandidate[],
) {
  for (const signal of defenseNeeds) {
    const offer =
      signal.kind === "generic"
        ? signal.installRoute?.projection
        : signal.kind === "score_protection_install"
          ? signal
          : undefined;
    if (
      !offer ||
      input.legalActions.some((action) => action.actionId === offer.actionId)
    )
      continue;
    input.legalActions.push({
      actionId: offer.actionId,
      side: "corp",
      type: "install_card",
      label: "Install ICE",
      source: offer.sourceCardInstanceId,
      timingPoint: input.playerView.timingPoint,
      expiresAtStateVersion: input.playerView.stateVersion,
      costs: [{ clicks: 1 }],
      visibility: "private_to_actor",
      targetRequirements: [],
      payload: {
        placement: "ice",
        cardId: offer.sourceCardInstanceId,
        serverId: signal.serverId,
      },
    });
  }
  return buildCorpDefenseTurnPlanningSlice({
    input,
    defenseNeeds,
    economyNeeds,
    candidates,
    stateIdentity: buildPlanningStateIdentity(input),
  });
}

function defenseSignal(params: {
  disposition: "productive" | "funding_only";
  effect: "no_progress" | "progress" | "satisfied";
  fundingGap: number;
  centralPressure?: CorpGenericDefenseSignal["centralPressure"];
}): CorpGenericDefenseSignal {
  return {
    kind: "generic",
    defenseId: "central-defense:rd",
    serverId: "rd",
    phase: "install_ice",
    sourceDefinitionIds: [syntheticCardDefinitionId("ice-definition")],
    actionIds: ["install-rd"],
    urgent: false,
    ...(params.centralPressure
      ? { centralPressure: params.centralPressure }
      : {}),
    installRoute: {
      disposition: params.disposition,
      progressKind:
        params.disposition === "productive"
          ? "funded_structured_central_defense"
          : "funding_required",
      rezFundingGap: params.fundingGap,
      projection: {
        knowledge: "known",
        actionId: "install-rd",
        sourceCardInstanceId: "ice-1",
        sourceDefinitionId: syntheticCardDefinitionId("ice-definition"),
        targetServerId: "rd",
        before: { knowledge: "known" },
        after: {
          knowledge: "known",
          protection: {
            runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
          },
          hardClickReserve: 0,
          totalSelectedRezCost: 4,
          totalScoreReserveCredits: 0,
          minimumAdditionalCreditsToSatisfy: params.fundingGap,
        },
        effect: params.effect,
        evidence: [],
        installCredits: 0,
        installClicks: 1,
        installCostSource: "legal_action_agreed_projection",
        selectedRezCosts: [],
        creditsAfterDefense: 5,
        clicksAfterDefense: 2,
        preservesScoreCreditReserve: true,
        preservesHardClickReserve: true,
        preservesReserves: true,
        funded: params.fundingGap === 0,
      } as unknown as NonNullable<
        CorpGenericDefenseSignal["installRoute"]
      >["projection"],
    },
    value: 10,
    evidenceCode: "test-central-defense",
  };
}

function economyCandidate(netGain = 2): ActionSemanticCandidate {
  return {
    ...baseCandidate("gain-credits", "economy.gain_credit", "operation-1"),
    actionType: "play_operation",
    legalActionRef: {
      actionId: "gain-credits",
      actionType: "play_operation",
      originalPayloadKeys: ["gainCreditsAmount"],
    },
    economyProjection: {
      schemaVersion: "action-economy-projection-v1",
      kind: "immediate_liquid",
      timing: "immediate",
      creditRestriction: "general",
      clickCost: 1,
      creditCost: 0,
      grossLiquidCreditGain: netGain,
      netLiquidCreditGain: netGain,
      cardsDrawn: 0,
      cardsConsumed: 1,
      netHandDelta: -1,
      payoutMode: "fixed",
      repeatable: false,
      reliability: "guaranteed",
      source: "legal_action_payload",
      confidence: "high",
      evidence: [],
    },
  };
}

function installCandidate(
  actionId: string,
  sourceId: string,
  serverId: string,
): ActionSemanticCandidate {
  return {
    ...baseCandidate(actionId, "install.card", sourceId),
    sourceDefinitionId: syntheticCardDefinitionId("ice-definition"),
    targetContext: {
      selectedTargets: [
        {
          targetId: serverId,
          targetKind: "server",
          targetSide: "corp",
          visibilityScope: "actor_private",
          evidence: [],
        },
      ],
      availableTargets: [],
      targetKind: "server",
      targetZones: [],
      targetSide: "corp",
      hiddenInfoPolicy: "none",
      availableTargetsStatus: "engine_provided",
      targetProfileMatches: [],
      targetConstraintResults: [],
    },
  };
}

function baseCandidate(
  actionId: string,
  semanticActionType: string,
  sourceId: string,
): ActionSemanticCandidate {
  return {
    actionId,
    actionType: "install_card",
    actorSide: "corp",
    visibilityScope: "actor_private",
    legalActionRef: {
      actionId,
      actionType: "install_card",
      originalPayloadKeys: [],
    },
    stateVersion: 30,
    sourceKind: "card",
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: syntheticCardDefinitionId(`${sourceId}-definition`),
    abilityBindingMethod: "unresolved",
    semanticActionType,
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
      stateVersion: 30,
      notes: [],
    },
    confidence: "high",
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    hardGates: [],
    evidence: [],
  };
}

function offerFundingAction(input: AiDecisionInput, gainCreditsAmount: number) {
  input.legalActions.push({
    actionId: "gain-credits",
    side: "corp",
    type: "play_operation",
    label: "Funding operation",
    source: "operation-1",
    timingPoint: "corp_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    choiceRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: input.playerView.stateVersion,
    payload: { gainCreditsAmount },
  });
  input.playerView.legalActions = structuredClone(input.legalActions);
}

function decisionInput(): AiDecisionInput {
  return {
    side: "corp",
    difficulty: "hard",
    profileId: "defense-slice",
    seed: "defense-slice",
    decisionId: "defense-slice",
    actionNumber: 30,
    eventTail: [],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      side: "corp",
      stateVersion: 30,
      turnSerial: 4,
      timingPoint: "corp_action.main",
      activeSide: "corp",
      phase: "action",
      own: {
        identity: visibleCard("corp-id", "identity"),
        credits: 5,
        clicks: 3,
        agendaPoints: 0,
        gripOrHq: [visibleCard("ice-1", "ice")],
        stackOrRdCount: 20,
        heapOrArchives: [],
        scoreArea: [],
        maxHandSize: 5,
        tags: 0,
      },
      opponent: {
        identity: visibleCard("runner-id", "identity"),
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
        { id: "rd", label: "R&D", ice: [], root: [] },
        { id: "archives", label: "Archives", ice: [], root: [] },
      ],
      publicEvents: [],
      legalActions: [
        {
          actionId: "gain-credits",
          side: "corp",
          type: "gain_credit",
          label: "1 Credit nehmen",
          source: "basic_action",
          timingPoint: "corp_action.main",
          costs: [{ clicks: 1 }],
          targetRequirements: [],
          choiceRequirements: [],
          visibility: "private_to_actor",
          expiresAtStateVersion: 30,
          payload: {
            abilityFamily: "payment-costs",
            effectKind: "gain_credits",
            gainCreditsAmount: 2,
          },
        },
      ],
      winner: null,
      agendaPointsToWin: 7,
    },
    legalActions: [
      {
        actionId: "gain-credits",
        side: "corp",
        type: "gain_credit",
        label: "1 Credit nehmen",
        source: "basic_action",
        timingPoint: "corp_action.main",
        costs: [{ clicks: 1 }],
        targetRequirements: [],
        choiceRequirements: [],
        visibility: "private_to_actor",
        expiresAtStateVersion: 30,
        payload: {
          abilityFamily: "payment-costs",
          effectKind: "gain_credits",
          gainCreditsAmount: 2,
        },
      },
    ],
  } as unknown as AiDecisionInput;
}

function visibleCard(
  instanceId: string,
  type: NonNullable<VisibleCard["type"]>,
): VisibleCard {
  return {
    instanceId,
    definitionId: syntheticCardDefinitionId(`${instanceId}-definition`),
    title: instanceId,
    type,
    known: true,
    owner: "corp",
    controller: "corp",
  };
}
