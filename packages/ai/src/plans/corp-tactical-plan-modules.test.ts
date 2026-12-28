import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { compactCampaignId } from "./compact-plan-identity";
import type { CorpCorePlanDomain } from "./corp-core-plan-contracts";
import { corpSpecialDevelopmentAdmission } from "./corp-tactical-module-support";
import {
  type CorpPlanDomain,
  type CorpTacticalPlanDomain,
} from "./corp-tactical-plan-contracts";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

import { createCorpTacticalPlanModules } from "./corp-tactical-plan-modules";
import {
  instantiatePlanProposal,
  planInstanceIdForProposal,
} from "./plan-instance";
import type { ResidentPlanPortfolio } from "./resident-plan-portfolio";
import type { PlanSchedulerContext } from "./plan-scheduler";

describe("Corp tactical plan modules", () => {
  it("creates purge only for strategically material virus pressure", () => {
    const purge = candidate(
      "purge",
      "purge_virus_counters",
      "counter.purge_runner_virus",
    );
    const module = tacticalModule("corp.respond_to_virus_pressure");
    expect(
      module.discover(
        context([purge], {
          virusPressure: [
            {
              pressureId: "virus",
              actionId: purge.actionId,
              stateVersion: 10,
              actionCost: 3,
              virusCounters: 3,
              impactValue: 2500,
              critical: true,
              purgeUseful: true,
              evidenceCode: "highlighter_pressure",
            },
          ],
        }),
      )[0],
    ).toMatchObject({
      initialViability: "ready",
      executionClass: "urgent_response",
    });
    expect(
      module.discover(
        context([purge], {
          virusPressure: [
            {
              pressureId: "virus",
              actionId: purge.actionId,
              stateVersion: 10,
              actionCost: 3,
              virusCounters: 3,
              impactValue: 0,
              critical: false,
              purgeUseful: false,
              evidenceCode: "irrelevant_virus",
            },
          ],
        }),
      ),
    ).toEqual([]);
  });

  it("keeps preparation as a root and rejects rootless legacy execution", () => {
    const prepare = cardAction("prepare", "play.corp_operation", "punish-card");
    const trace = cardAction("trace", "trace.initiate", "punish-card");
    const campaignModule = tacticalModule("corp.punish_campaign");
    const sequenceModule = tacticalModule("corp.execute_punish_sequence");
    const prepareContext = context([prepare], {
      punishCampaigns: [punishSignal("prepare")],
    });
    const traceContext = context([trace], {
      punishCampaigns: [punishSignal("trace")],
    });
    const campaign = campaignModule.discover(prepareContext)[0]!;

    expect(campaign.persistencePolicy).toBe("sticky_goal");
    expect(campaign.parentInstanceId).toBeUndefined();
    expect(sequenceModule.discover(traceContext)).toEqual([]);
  });

  it("assigns a bound punish-support rez to the preparation campaign", () => {
    const rez = cardAction("rez-support", "corp_window.rez", "punish-card");
    const module = tacticalModule("corp.punish_campaign");
    const moduleContext = context([rez], {
      punishCampaigns: [
        {
          ...punishSignal("prepare"),
          initiatingSemanticActionType: "corp_window.rez",
        },
      ],
    });
    const instance = instantiatePlanProposal(
      module.discover(moduleContext)[0]!,
      10,
    );
    expect(
      module
        .materialize(instance, {} as never, moduleContext)
        .candidates.map((entry) => entry.candidate.actionId),
    ).toEqual([rez.actionId]);
  });

  it("binds a punish-support preparation to its exact planned placement action", () => {
    const hq = cardAction(
      "install-paris-hq",
      "install.card",
      "paris-city-grid",
    );
    const rd = cardAction(
      "install-paris-rd",
      "install.card",
      "paris-city-grid",
    );
    const signal = {
      ...punishSignal("prepare"),
      sourceDefinitionIds: [syntheticCardDefinitionId("paris-city-grid")],
      actionIds: [hq.actionId],
      initiatingSemanticActionType: "install.card",
    };
    const module = tacticalModule("corp.punish_campaign");
    const moduleContext = context([hq, rd], {
      punishCampaigns: [signal],
    });
    const instance = instantiatePlanProposal(
      module.discover(moduleContext)[0]!,
      10,
    );

    expect(
      module
        .materialize(instance, {} as never, moduleContext)
        .candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["install-paris-hq"]);
  });

  it("claims P1 only for a strong terminal quote on the persistent root", () => {
    const kill = cardAction("kill", "damage.net", "punish-card");
    const module = tacticalModule("corp.punish_campaign");
    const uncertainContext = context([kill], {
      punishCampaigns: [quotedPunishSignal("kill", "belief_supported", true)],
    });
    const strongContext = context([kill], {
      punishCampaigns: [
        quotedPunishSignal("kill", "visible_state_forced", true),
      ],
    });
    const reactiveContext = context([kill], {
      punishCampaigns: [
        quotedPunishSignal("kill", "robust_but_reactive", true),
      ],
    });
    const uncertainInstance = instantiatePlanProposal(
      module.discover(uncertainContext)[0]!,
      10,
    );
    const strongInstance = instantiatePlanProposal(
      module.discover(strongContext)[0]!,
      10,
    );
    const reactiveInstance = instantiatePlanProposal(
      module.discover(reactiveContext)[0]!,
      10,
    );

    expect(
      module.assess(uncertainInstance, uncertainContext, emptyPortfolio())
        .priorityClaim.requestedClass,
    ).toBe("P4");
    expect(
      module.assess(strongInstance, strongContext, emptyPortfolio())
        .priorityClaim.requestedClass,
    ).toBe("P1");
    expect(
      module.assess(reactiveInstance, reactiveContext, emptyPortfolio())
        .priorityClaim.requestedClass,
    ).toBe("P1");
  });

  it("executes only the quoted current head and waits for a StateVersion requote", () => {
    const trace = cardAction("trace", "trace.initiate", "punish-card");
    const module = tacticalModule("corp.execute_punish_sequence");
    const corpContext = context([trace], {
      punishCampaigns: [quotedPunishSignal("trace")],
    });
    const instance = instantiatePlanProposal(
      module.discover(corpContext)[0]!,
      10,
    );
    const materialized = module.materialize(instance, {} as never, corpContext);

    expect(
      materialized.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["trace"]);
    expect(materialized.continuation).toBeUndefined();
  });

  it("binds a synthetic complete quote to its exact current trace head", () => {
    const operation = cardAction(
      "play-trace-operation",
      "play.corp_operation",
      "punish-card",
    );
    const module = tacticalModule("corp.execute_punish_sequence");
    const corpContext = context([operation], {
      punishCampaigns: [
        {
          ...quotedPunishSignal("trace"),
          initiatingSemanticActionType: "play.corp_operation",
          actionIds: [operation.actionId],
          routeContract: {
            ...quotedPunishSignal("trace").routeContract!,
            currentHeadActionId: operation.actionId,
          },
        },
      ],
    });
    const proposal = module.discover(corpContext)[0]!;
    const instance = instantiatePlanProposal(proposal, 10);

    expect(proposal.parentInstanceId).toBe(
      planInstanceIdForProposal({
        moduleId: "corp.punish_campaign",
        dedupeKey: punishSignal("trace").campaignId,
      }),
    );
    expect(proposal.parentNeedId).toBe("punish-execution:campaign:route");
    expect(
      module
        .materialize(instance, {} as never, corpContext)
        .candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["play-trace-operation"]);
  });

  it("rejects generic ambush development without purpose", () => {
    expect(
      corpSpecialDevelopmentAdmission({
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
      }),
    ).toEqual({ admitted: false, reasonCode: "no_concrete_corp_purpose" });

    const module = tacticalModule("corp.ambush_and_bluff");
    const install = {
      ...cardAction("install", "install.card", "ambush"),
      runProjectionSummary: {
        serverId: "r1",
        serverKind: "remote" as const,
        source: "legal_action_payload" as const,
        evidence: [],
      },
    };
    expect(
      module.discover(
        context([install], {
          ambushes: [
            {
              commitmentVersion: "corp_ambush_commitment_v1",
              ambushId: "ambush",
              sourceDefinitionId: syntheticCardDefinitionId("ambush"),
              sourceInstanceId: "ambush-instance",
              actionIds: ["install"],
              serverId: "r1",
              phase: "install",
              assignedDomainPlanIds: [],
              duplicateAlreadyInstalled: false,
              affordableOrSupportable: true,
              plannedAtStateVersion: 10,
              plannedAdvancementTarget: 0,
              value: 5,
              evidenceCode: "card_in_hq",
            },
          ],
        }),
      ),
    ).toEqual([]);
  });

  it("materializes each same-definition ambush copy only through its exact install action", () => {
    const installA = {
      ...cardAction("install-a", "install.card", "ambush"),
      sourceCardInstanceId: "ambush-a",
      runProjectionSummary: {
        serverId: "r1",
        serverKind: "remote" as const,
        source: "legal_action_payload" as const,
        evidence: [],
      },
    };
    const installB = {
      ...cardAction("install-b", "install.card", "ambush"),
      sourceCardInstanceId: "ambush-b",
      runProjectionSummary: {
        serverId: "r1",
        serverKind: "remote" as const,
        source: "legal_action_payload" as const,
        evidence: [],
      },
    };
    const module = tacticalModule("corp.ambush_and_bluff");
    const corpContext = context([installA, installB], {
      ambushes: [
        ambushSignal("install", "ambush-a", "install-a"),
        ambushSignal("install", "ambush-b", "install-b"),
      ],
    });
    const plans = module.discover(corpContext);

    expect(plans).toHaveLength(2);
    expect(
      Object.fromEntries(
        plans.map((proposal) => {
          const instance = instantiatePlanProposal(proposal, 10);
          return [
            proposal.dedupeKey,
            module
              .materialize(instance, {} as never, corpContext)
              .candidates.map((entry) => entry.candidate.actionId),
          ];
        }),
      ),
    ).toEqual({
      "ambush:ambush-a": ["install-a"],
      "ambush:ambush-b": ["install-b"],
    });
  });

  it("materializes recycling from the recycler source to the exact Ambush target", () => {
    const recycle = {
      ...cardAction(
        "recycle-trap",
        "corp_board.return_installed_card_to_hq",
        "recycler-definition",
      ),
      sourceCardInstanceId: "recycler-instance",
    };
    const module = tacticalModule("corp.ambush_and_bluff");
    const corpContext = context([recycle], {
      ambushes: [
        {
          ...ambushSignal("trigger", "ambush-instance", "recycle-trap"),
          phase: "recycle",
          recycleRoute: {
            actionId: "recycle-trap",
            recyclerSourceInstanceId: "recycler-instance",
            recyclerSourceDefinitionId: syntheticCardDefinitionId(
              "recycler-definition",
            ),
            targetCardInstanceId: "ambush-instance",
          },
        },
      ],
    });
    const proposal = module.discover(corpContext)[0]!;
    const materialization = module.materialize(
      instantiatePlanProposal(proposal, 10),
      {} as never,
      corpContext,
    );

    expect(materialization.step).toMatchObject({
      capability: {
        semanticActionTypes: ["corp_board.return_installed_card_to_hq"],
        requiredSourceDefinitionIds: [
          syntheticCardDefinitionId("recycler-definition"),
        ],
      },
      target: { kind: "card", id: "ambush-instance" },
    });
    expect(
      materialization.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual(["recycle-trap"]);
  });

  it("keeps install, advance and trigger steps bound to one ambush instance", () => {
    const module = tacticalModule("corp.ambush_and_bluff");
    const phases = [
      {
        phase: "install" as const,
        action: {
          ...cardAction("install-a", "install.card", "ambush"),
          sourceCardInstanceId: "ambush-a",
        },
      },
      {
        phase: "advance" as const,
        action: {
          ...cardAction("advance-a", "score.advance_card", "ambush"),
          sourceCardInstanceId: "ambush-a",
        },
      },
      {
        phase: "trigger" as const,
        action: {
          ...cardAction("trigger-a", "card_ability.trigger", "ambush"),
          sourceCardInstanceId: "ambush-a",
        },
      },
    ];

    for (const { phase, action } of phases) {
      const sibling = {
        ...action,
        actionId: `${phase}-b`,
        sourceCardInstanceId: "ambush-b",
      };
      const corpContext = context([action, sibling], {
        ambushes: [ambushSignal(phase, "ambush-a", action.actionId)],
      });
      const proposal = module.discover(corpContext)[0]!;
      const instance = instantiatePlanProposal(proposal, 10);
      const materialized = module.materialize(
        instance,
        {} as never,
        corpContext,
      );

      expect(
        materialized.candidates.map((entry) => entry.candidate.actionId),
      ).toEqual([action.actionId]);
      expect(materialized.step.target).toEqual(
        phase === "install"
          ? { kind: "server", id: "r1" }
          : { kind: "card", id: "ambush-a" },
      );
      if (phase === "trigger") {
        expect(
          module.assess(instance, corpContext, emptyPortfolio()).feasibility
            .confidence,
        ).toBe("rules_proven");
      }
    }
  });

  it("materializes only the exact allowed draw or choice offer", () => {
    const draw = candidate("draw", "draw_card", "draw.card");
    const choice = candidate("discard", "resolve_choice", "choice.resolve");
    const candidates = [
      draw,
      { ...draw, actionId: "unbound-draw" },
      choice,
      { ...choice, actionId: "unbound-choice" },
    ];
    const signal = {
      handPlanId: "hand-plan",
      agendaCount: 0,
      handSize: 2,
      maximumHandSize: 5,
      concretePurposeCode: "handle_exact_hand_need",
      value: 20,
      evidenceCode: "concrete_hand_need",
    };
    const module = tacticalModule("corp.hand_and_agenda_management");
    const materialize = (
      handSignal: CorpTacticalPlanDomain["handManagement"][number],
    ) => {
      const moduleContext = context(candidates, {
        handManagement: [handSignal],
      });
      const instance = instantiatePlanProposal(
        module.discover(moduleContext)[0]!,
        10,
      );
      return module
        .materialize(instance, {} as never, moduleContext)
        .candidates.map((entry) => entry.candidate.actionId);
    };
    const drawSignal = {
      ...signal,
      phase: "draw_for_plan" as const,
      actionIds: [draw.actionId],
      parentPlanInstanceId: expectedPlanId("corp.create_score_window", "target"),
      parentNeedId: "draw-one",
    };

    expect(materialize(drawSignal)).toEqual([draw.actionId]);
    expect(materialize({ ...drawSignal, routeAllowed: false })).toEqual([]);
    expect(
      materialize({
        ...signal,
        phase: "discard_window",
        actionIds: [choice.actionId],
        cardChoiceBinding: {
          actionId: choice.actionId,
          choiceId: "discard",
          stateVersion: 10,
          source: "discard_phase",
          selectedOptionIds: [],
        },
      }),
    ).toEqual([choice.actionId]);
    expect(module.discover(context(candidates, {}))).toEqual([]);
  });

  it("materializes an exact mixed economy action only when it projects a draw", () => {
    const mixedDraw = {
      ...cardAction("night-shift", "economy.gain_credit", 507),
      economyProjection: { cardsDrawn: 1 } as never,
    };
    const noDraw = {
      ...mixedDraw,
      actionId: "credit-only",
      legalActionRef: {
        ...mixedDraw.legalActionRef,
        actionId: "credit-only",
      },
      economyProjection: { cardsDrawn: 0 } as never,
    };
    const handSignal = {
      handPlanId: "draw-for-plan",
      parentPlanInstanceId: expectedPlanId("corp.score_agenda", "general"),
      parentNeedId: "score-material:general",
      phase: "draw_for_plan" as const,
      agendaCount: 0,
      handSize: 1,
      maximumHandSize: 5,
      actionIds: ["night-shift", "credit-only"],
      concretePurposeCode: "find_plan_material",
      value: 20,
      evidenceCode: "concrete_draw_need",
    };
    const schedulerContext = context([mixedDraw, noDraw], {
      handManagement: [handSignal],
    });
    const module = tacticalModule("corp.hand_and_agenda_management");
    const proposal = module.discover(schedulerContext)[0]!;
    const instance = instantiatePlanProposal(proposal, 10);

    const materialized = module.materialize(
      instance,
      module.assess(instance, schedulerContext, emptyPortfolio()) as never,
      schedulerContext,
    );

    expect(instance).toMatchObject({
      moduleId: "corp.hand_and_agenda_management",
      dedupeKey: handSignal.handPlanId,
      target: { kind: "player", id: "corp" },
      parentInstanceId: handSignal.parentPlanInstanceId,
      parentNeedId: handSignal.parentNeedId,
    });
    expect(
      materialized.candidates.map((entry) => entry.candidate.actionId),
    ).toEqual([mixedDraw.actionId]);
    expect(materialized.step.capability.semanticActionTypes).toContain(
      "economy.gain_credit",
    );
  });

  it("admits draw and card development only as exact support while preserving HQ overflow as a root", () => {
    const draw = candidate("draw", "draw_card", "draw.card");
    const develop = cardAction(
      "install-score-support",
      "install.card",
      "score-support",
    );
    const module = tacticalModule("corp.hand_and_agenda_management");
    const parentInstanceId = planInstanceIdForProposal({
      moduleId: "corp.score_agenda",
      dedupeKey: "agenda",
    });
    const moduleContext = context([draw, develop], {
      handManagement: [
        {
          handPlanId: "unbound-draw",
          phase: "draw_for_plan",
          agendaCount: 0,
          handSize: 2,
          maximumHandSize: 5,
          actionIds: [draw.actionId],
          concretePurposeCode: "generic_draw",
          value: 10,
          evidenceCode: "generic_draw_without_parent",
        },
        {
          handPlanId: "partial-card-support",
          parentPlanInstanceId: parentInstanceId,
          phase: "develop_card",
          sourceDefinitionIds: [syntheticCardDefinitionId("score-support")],
          actionIds: [develop.actionId],
          agendaCount: 1,
          handSize: 2,
          maximumHandSize: 5,
          concretePurposeCode: "partial_support",
          value: 20,
          evidenceCode: "partial_support_without_need",
        },
        {
          handPlanId: "bound-card-support",
          parentPlanInstanceId: parentInstanceId,
          parentNeedId: "score-setup:agenda:score-support",
          phase: "develop_card",
          sourceDefinitionIds: [syntheticCardDefinitionId("score-support")],
          actionIds: [develop.actionId],
          agendaCount: 1,
          handSize: 2,
          maximumHandSize: 5,
          concretePurposeCode: "exact_support",
          value: 30,
          evidenceCode: "exact_parent_support",
        },
        {
          handPlanId: "resolve-hq-overflow:corp:1",
          phase: "resolve_hq_overflow",
          agendaCount: 1,
          handSize: 6,
          maximumHandSize: 5,
          actionIds: [develop.actionId],
          exactActionRoute: true,
          concretePurposeCode: "resolve_overflow",
          overflowResolutionState: {
            turnKey: "corp:1",
            initialOverflowCount: 1,
            maximumConversions: 1,
            remainingConversions: 1,
          },
          value: 40,
          evidenceCode: "exact_hq_overflow",
        },
      ],
    });
    const proposals = module.discover(moduleContext);

    expect(proposals.map((proposal) => proposal.dedupeKey).sort()).toEqual([
      "bound-card-support",
      "resolve-hq-overflow:corp:1",
    ]);
    const boundSupport = proposals.find(
      (proposal) => proposal.dedupeKey === "bound-card-support",
    )!;
    const overflow = proposals.find(
      (proposal) => proposal.dedupeKey === "resolve-hq-overflow:corp:1",
    )!;
    expect(boundSupport).toMatchObject({
      persistencePolicy: "flexible_support",
      moduleId: "corp.hand_and_agenda_management",
      parentInstanceId,
      parentNeedId: "score-setup:agenda:score-support",
      target: { kind: "card", id: String(develop.sourceDefinitionId) },
    });
    const support = instantiatePlanProposal(boundSupport, 10);
    const materialized = module.materialize(support, {} as never, moduleContext);
    expect(materialized.step.capability).toMatchObject({
      capabilityId: "develop_card",
      requiredSourceDefinitionIds: [develop.sourceDefinitionId],
    });
    expect(materialized.candidates.map((entry) => entry.candidate.actionId))
      .toEqual([develop.actionId]);
    expect(overflow).toMatchObject({
      persistencePolicy: "sticky_goal",
    });
    expect(overflow).not.toHaveProperty("parentInstanceId");
    expect(overflow).not.toHaveProperty("parentNeedId");
  });

  it("leaves an unneeded purge ownerless so coverage failure is visible", () => {
    const purge = candidate(
      "purge",
      "purge_virus_counters",
      "counter.purge_runner_virus",
    );
    expect(
      tacticalModule("corp.respond_to_virus_pressure").discover(
        context([purge], {}),
      ),
    ).toEqual([]);
  });
});

function tacticalModule(moduleId: string) {
  return createCorpTacticalPlanModules().find(
    (module) => module.moduleId === moduleId,
  )!;
}

function punishSignal(phase: "prepare" | "trace" | "tag" | "damage" | "kill") {
  return {
    campaignId: compactCampaignId({
      ownerModuleId: "corp.punish_campaign",
      objectiveKey: "fixture-punish-campaign",
    }),
    identity: {
      ownerModuleId: "corp.punish_campaign" as const,
      objectiveKey: "fixture-punish-campaign",
    },
    phase,
    sourceDefinitionIds: [syntheticCardDefinitionId("punish-card")],
    feasible: true,
    guarantee: "visible_state_forced" as const,
    visibleTerminalProjection: false,
    value: 30,
    evidenceCode: "visible_punish_line",
  };
}

function quotedPunishSignal(
  phase: "trace" | "tag" | "damage" | "kill",
  guarantee:
    | "belief_supported"
    | "visible_state_forced"
    | "robust_but_reactive" = "visible_state_forced",
  terminal = false,
) {
  return {
    ...punishSignal(phase),
    actionIds: [phase === "kill" ? "kill" : phase],
    initiatingSemanticActionType:
      phase === "trace"
        ? "trace.initiate"
        : phase === "tag"
          ? "tag.apply"
          : "damage.net",
    guarantee,
    ...(terminal ? { terminalCondition: "runner_flatline" as const } : {}),
    visibleTerminalProjection: terminal,
    routeContract: {
      contractVersion: "corp_punish_route_signal_v1" as const,
      quoteStatus: "complete" as const,
      quoteStateVersion: 10,
      routeId: "route",
      totalClicks: 1,
      totalActionCredits: 0,
      corpResponseCredits: 0,
      totalCorpCredits: 0,
      fundingGap: 0,
      fundingActionIds: [],
      horizon: "execute" as const,
      executionNeedId: "punish-execution:campaign:route",
      fundingNeedId: "punish-funding:campaign:route",
      currentHeadStepId: "head",
      currentHeadActionId: phase === "kill" ? "kill" : phase,
      currentSourceInstanceId: "punish-source",
      currentSourceDefinitionId: syntheticCardDefinitionId("punish-card"),
    },
  };
}

function ambushSignal(
  phase: "install" | "advance" | "trigger" | "recycle",
  sourceInstanceId: string,
  actionId: string,
) {
  return {
    commitmentVersion: "corp_ambush_commitment_v1" as const,
    ambushId: `ambush:${sourceInstanceId}`,
    sourceDefinitionId: syntheticCardDefinitionId("ambush"),
    sourceInstanceId,
    actionIds: [actionId],
    serverId: "r1",
    phase,
    purposeCode: "develop_ambush",
    assignedDomainPlanIds: ["ambush"],
    duplicateAlreadyInstalled: false,
    affordableOrSupportable: true,
    plannedAtStateVersion: 10,
    plannedAdvancementTarget: phase === "advance" ? 1 : 0,
    value: 10,
    evidenceCode: "exact_ambush_action",
  };
}

function context(
  candidates: ActionSemanticCandidate[],
  overrides: Partial<CorpTacticalPlanDomain>,
): PlanSchedulerContext {
  return {
    input: {
      side: "corp",
      legalActions: candidates.map((value) => ({
        actionId: value.actionId,
        type: value.actionType,
        side: value.actorSide,
        source: value.sourceCardInstanceId,
        timingPoint: "corp_action.main",
        expiresAtStateVersion: value.stateVersion,
      })),
      playerView: {
        rulesFormatId: "unlimited",
        rulesFormatRevision: "classic-2026-12-06",
        stateVersion: 10,
        timingPoint: "corp_action.main",
        own: {
          clicks: 3,
          credits: 11,
          gripOrHq: Array.from({ length: 6 }, (_, index) => ({
            instanceId: `overflow-card-${index}`,
          })),
          maxHandSize: 5,
        },
      },
    } as unknown as AiDecisionInput,
    actionCandidates: candidates,
    turnKey: "corp:1",
    domain: domain(overrides),
  };
}

function domain(overrides: Partial<CorpTacticalPlanDomain>): CorpPlanDomain {
  const core: CorpCorePlanDomain = {
    scoreProjects: [],
    remoteProjects: [],
    defenseNeeds: [],
    economyNeeds: [],
  };
  return {
    ...core,
    virusPressure: overrides.virusPressure ?? [],
    punishCampaigns: overrides.punishCampaigns ?? [],
    ambushes: overrides.ambushes ?? [],
    handManagement: overrides.handManagement ?? [],
  };
}

function emptyPortfolio(): ResidentPlanPortfolio {
  return {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "corp",
    stateVersion: 10,
    instances: [],
    completionHistory: [],
    transitions: [],
  };
}

function cardAction(
  actionId: string,
  semanticActionType: string,
  definition: number | string,
): ActionSemanticCandidate {
  const sourceDefinitionId =
    typeof definition === "string"
      ? syntheticCardDefinitionId(definition)
      : definition;
  return {
    ...candidate(actionId, actionId, semanticActionType),
    ...(definition === "punish-card" && { sourceCardInstanceId: "punish-source" }),
    sourceKind: "card",
    sourceDefinitionId,
  };
}

function candidate(
  actionId: string,
  actionType: string,
  semanticActionType: string,
): ActionSemanticCandidate {
  return {
    actionId,
    actionType,
    actorSide: "corp",
    legalActionRef: {
      actionId,
      actionType,
      originalPayloadKeys: [],
    },
    stateVersion: 10,
    sourceKind: "basic_action",
    abilityBindingMethod: "unresolved",
    semanticActionType,
    visibilityScope: "actor_private",
    cardContextSignals: [],
    actionTacticSignals: [],
    strategySupport: [],
    conditions: [],
    risks: [],
    constraints: [],
    costProfile: { costKnownStatus: "known", additionalCosts: [] },
    timingProfile: {},
    boardContext: {
      source: "ai_decision_input",
      sideSafe: true,
      stateVersion: 10,
      notes: [],
    },
    confidence: "high",
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    hardGates: [],
    evidence: [],
  };
}
