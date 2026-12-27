import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import * as planningRegistry from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CardDefinitionId,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION } from "@netgrid/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import {
  corpRegionReplacementComponent,
  corpUpgradeInstallPlacementComponent,
  corpUpgradePlacementAssessment,
  corpUpgradePlacementExclusion,
} from "./corp-upgrade-placement";

const AGENDA_DIFFICULTY_UPGRADES = [586, 123, 130, 135] as const;
const SIMPLE_ICE_ID = syntheticCardDefinitionId("simple_ice");
const TEST_AGENDA_ID = syntheticCardDefinitionId("test-agenda");
afterEach(() => vi.restoreAllMocks());

describe("Corp upgrade placement signal contract", () => {
  it.each(["hq", "rd"] as const)(
    "defers same-fort basic-advance support on %s despite ICE and a held agenda",
    (serverId) => {
      const scenario = placementScenario(722, serverId, {
        hqIce: [visibleCard("ice", SIMPLE_ICE_ID, "ice")],
        hqAgendas: [
          visibleCard("agenda", 426, "agenda", {
            advancementRequirement: 2,
          }),
        ],
      });
      expect(corpUpgradePlacementAssessment(scenario)).toMatchObject({
        recommendation: "defer",
        reason: "normal_advance_reward_without_eligible_target",
      });
      expect(
        corpUpgradeInstallPlacementComponent(scenario)?.value,
      ).toBeLessThan(0);
    },
  );

  it.each([
    "empty",
    "ice_only",
    "nonadvanceable_node",
    "completed_agenda",
    "last_counter",
  ])("does not invent a local advancement payoff from %s", (variant) => {
    const scenario = placementScenario(722, "r1", {
      remoteIce:
        variant === "ice_only"
          ? [visibleCard("ice", SIMPLE_ICE_ID, "ice")]
          : [],
      remoteRoot:
        variant === "nonadvanceable_node"
          ? [visibleCard("node", 559, "asset")]
          : variant === "completed_agenda" || variant === "last_counter"
            ? [
                visibleCard("agenda", 588, "agenda", {
                  advancementRequirement: 3,
                  advancementCounters: variant === "completed_agenda" ? 3 : 2,
                  controller: "corp",
                }),
              ]
            : [],
    });
    if (variant === "completed_agenda" || variant === "last_counter")
      scenario.input.legalActions.push(basicAdvance("agenda"));
    expect(corpUpgradePlacementAssessment(scenario)).toMatchObject({
      recommendation: "defer",
      reason: "normal_advance_reward_without_eligible_target",
    });
  });

  it("keeps same-fort basic-advance support with useful installed agenda progress", () => {
    const scenario = placementScenario(722, "r1", {
      remoteRoot: [
        visibleCard("agenda", 426, "agenda", {
          advancementRequirement: 2,
          controller: "corp",
        }),
      ],
    });
    scenario.input.legalActions.push(basicAdvance("agenda"));
    expect(corpUpgradePlacementAssessment(scenario)).toMatchObject({
      recommendation: "allow",
      candidateActiveUtility: ["normal_root_advance_support"],
    });
  });

  it("retains an independently useful ICE effect when the same card has no advancement consumer", () => {
    const scenario = placementScenario(722, "hq", {
      hqIce: [visibleCard("ice", SIMPLE_ICE_ID, "ice")],
    });
    // A compound upgrade's separate, already projected function keeps its own purpose.
    scenario.actionSemanticCandidate.cardContextSignals.push(
      "ice.corp_strength_support",
    );
    expect(corpUpgradePlacementAssessment(scenario)).toMatchObject({
      recommendation: "allow",
      candidateActiveUtility: ["ice_supported_run_defense"],
    });
    expect(
      corpUpgradeInstallPlacementComponent(scenario)?.value,
    ).toBeGreaterThan(0);
  });

  it("does not require ICE for known fast-advance preparation in an existing empty fort", () => {
    const agenda = visibleCard("agenda", 426, "agenda", {
      advancementRequirement: 2,
      controller: "corp",
    });
    const scenario = placementScenario(722, "r1", {
      hqAgendas: [agenda],
      agendaInstalls: [agendaInstall(agenda)],
    });
    expect(corpUpgradePlacementAssessment(scenario)?.recommendation).toBe(
      "allow",
    );
  });

  it("recognizes the same capability under a different definition, title, price and amount", () => {
    const definitionId = syntheticCardDefinitionId(
      "another-local-advance-support-upgrade",
    );
    const originalLookup = planningRegistry.planningCardByDefinitionId;
    const original = originalLookup(722)!;
    const projected = {
      ...original,
      cardDefinitionId: definitionId,
      engine: {
        ...original.engine,
        normalAdvanceReward: {
          ...original.engine.normalAdvanceReward!,
          creditCost: 0,
          amount: 3,
        },
      },
    };
    vi.spyOn(planningRegistry, "planningCardByDefinitionId").mockImplementation(
      (id) => (id === definitionId ? projected : originalLookup(id)),
    );
    const sourceOn = (serverId: "hq" | "r1") => {
      const scenario = placementScenario(722, serverId, {
        remoteRoot: [
          visibleCard("agenda", 426, "agenda", {
            controller: "corp",
            advancementRequirement: 2,
          }),
        ],
      });
      scenario.sourceCard.definitionId = definitionId;
      scenario.sourceCard.title = "Unrelated future upgrade";
      scenario.actionSemanticCandidate.sourceDefinitionId = definitionId;
      scenario.input.legalActions.push(basicAdvance("agenda"));
      return scenario;
    };
    expect(corpUpgradePlacementAssessment(sourceOn("hq"))?.recommendation).toBe(
      "defer",
    );
    expect(corpUpgradePlacementAssessment(sourceOn("r1"))).toMatchObject({
      recommendation: "allow",
      candidateActiveUtility: ["normal_root_advance_support"],
    });
  });

  it("accepts an Engine-offered advanceable Node instead of requiring an agenda", () => {
    const scenario = placementScenario(722, "r1", {
      remoteRoot: [
        visibleCard("counter-node", 540, "asset", { controller: "corp" }),
      ],
    });
    scenario.input.legalActions.push(basicAdvance("counter-node"));
    expect(corpUpgradePlacementAssessment(scenario)?.recommendation).toBe(
      "allow",
    );
  });

  it("retains a real overadvance consumer after ordinary agenda progress is complete", () => {
    const scenario = placementScenario(722, "r1", {
      remoteRoot: [
        visibleCard("overadvance", 66, "agenda", {
          controller: "corp",
          advancementRequirement: 3,
          advancementCounters: 3,
        }),
      ],
    });
    scenario.input.legalActions.push(basicAdvance("overadvance"));
    expect(corpUpgradePlacementAssessment(scenario)?.recommendation).toBe(
      "allow",
    );
  });

  it.each(["unknown", "other_controller", "stale", "wrong_card"])(
    "does not accept an unbound installed development target: %s",
    (variant) => {
      const card = visibleCard("agenda", 426, "agenda", {
        controller: "corp",
        advancementRequirement: 2,
      });
      const advance = basicAdvance(card.instanceId);
      if (variant === "unknown") card.known = false;
      if (variant === "other_controller") card.controller = "runner";
      if (variant === "stale") advance.expiresAtStateVersion--;
      if (variant === "wrong_card") advance.payload!.cardId = "other";
      const scenario = placementScenario(722, "r1", { remoteRoot: [card] });
      scenario.input.legalActions.push(advance);
      expect(corpUpgradePlacementAssessment(scenario)?.recommendation).toBe(
        "defer",
      );
    },
  );

  it("fails closed when the destination difficulty quote is missing", () => {
    const agenda = visibleCard("agenda", 426, "agenda", { controller: "corp" });
    const install = agendaInstall(agenda);
    delete install.payload!
      .agendaInstallScoreHorizonQuoteAdvancementRequirement;
    const scenario = placementScenario(722, "r1", {
      hqAgendas: [agenda],
      agendaInstalls: [install],
    });
    expect(() => corpUpgradePlacementAssessment(scenario)).toThrow(
      expect.objectContaining({ code: "invalid_player_view_card_projection" }),
    );
  });

  it("uses the destination difficulty instead of inventing progress from HQ difficulty", () => {
    const agenda = visibleCard("agenda", 588, "agenda", {
      controller: "corp",
      advancementRequirement: 3,
    });
    const install = agendaInstall(agenda);
    install.payload!.agendaInstallScoreHorizonQuoteAdvancementRequirement = 1;
    const scenario = placementScenario(722, "r1", {
      hqAgendas: [agenda],
      agendaInstalls: [install],
    });
    expect(corpUpgradePlacementAssessment(scenario)?.recommendation).toBe(
      "defer",
    );
  });

  it.each(["eligible", "unknown", "wrong_fort", "stale", "missing_action"])(
    "requires an exact known prepared consumer for local basic-advance support: %s",
    (variant) => {
      const agenda = visibleCard("agenda", 426, "agenda", {
        advancementRequirement: 2,
        controller: "corp",
      });
      if (variant === "unknown") agenda.known = false;
      const install = agendaInstall(agenda);
      if (variant === "wrong_fort") install.payload!.serverId = "r2";
      if (variant === "stale") install.expiresAtStateVersion = 0;
      const scenario = placementScenario(722, "r1", {
        remoteIce: [visibleCard("ice", SIMPLE_ICE_ID, "ice")],
        hqAgendas: [agenda],
        agendaInstalls: variant === "missing_action" ? [] : [install],
      });
      expect(corpUpgradePlacementAssessment(scenario)?.recommendation).toBe(
        variant === "eligible" ? "allow" : "defer",
      );
    },
  );

  it.each(AGENDA_DIFFICULTY_UPGRADES)(
    "carries the active hint for %s through projection into the central mismatch score",
    (definitionId) => {
      const component = placementComponent(definitionId, "hq");

      expect(component).toEqual(
        expect.objectContaining({
          key: "corp_upgrade_install_placement_mismatch",
          value: expect.toSatisfy((value: number) => Number.isFinite(value) && value < 0),
          reason: expect.stringContaining(
            "mismatch:agenda_difficulty_requires_remote_scoring_fort",
          ),
        }),
      );
      expect(component?.reason).toContain(`card:${definitionId}`);
      for (const serverId of ["hq", "rd"] as const) {
        for (const regionReplacementWarning of [false, true]) {
          expect(
            corpUpgradePlacementAssessment(
              placementScenario(definitionId, serverId, {
                regionReplacementWarning,
              }),
            ),
          ).toMatchObject({
            recommendation: "defer",
            reason: "agenda_difficulty_requires_remote_scoring_fort",
          });
        }
      }
    },
  );

  it.each([
    [586, "research"],
    [123, "gray_ops"],
    [130, "research"],
    [135, "black_ops"],
  ] as const)(
    "gives %s positive fit on a prepared scoring remote",
    (definitionId, agendaSubtype) => {
      const agenda = eligibleAgenda(agendaSubtype);
      const options = {
        remoteIce: [visibleCard("remote-ice", SIMPLE_ICE_ID, "ice")],
        hqAgendas: [agenda],
        agendaInstalls: [agendaInstall(agenda)],
      };
      const component = placementComponent(definitionId, "r1", {
        ...options,
      });

      expect(component).toEqual(
        expect.objectContaining({
          key: "corp_upgrade_install_placement_fit",
          value: expect.toSatisfy((value: number) => Number.isFinite(value) && value > 0),
          reason: expect.stringContaining(
            "fit:agenda_difficulty_prepared_score_remote",
          ),
        }),
      );
      expect(
        corpUpgradePlacementAssessment(
          placementScenario(definitionId, "r1", {
            ...options,
          }),
        )?.recommendation,
      ).toBe("allow");
    },
  );

  it("gives Research Bunker its strongest fit on an active scoreline remote", () => {
    const agenda = eligibleAgenda("research");
    const prepared = placementComponent(130, "r1", {
      remoteIce: [visibleCard("remote-ice", SIMPLE_ICE_ID, "ice")],
      hqAgendas: [agenda],
      agendaInstalls: [agendaInstall(agenda)],
    });
    const component = placementComponent(130, "r1", {
      remoteRoot: [
        visibleCard("remote-agenda", 588, "agenda", {
          advancementRequirement: 3,
          subtypes: ["research"],
        }),
      ],
    });

    expect(component).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_fit",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value > 0 && value > (prepared?.value ?? Infinity)),
        reason: expect.stringContaining(
          "fit:agenda_difficulty_active_scoreline_remote",
        ),
      }),
    );
  });

  it("places an agenda-steal tax only beside a visible agenda", () => {
    const active = placementComponent(578, "r1", {
      remoteRoot: [
        visibleCard("remote-agenda", 588, "agenda", {
          advancementRequirement: 3,
        }),
      ],
    });
    const empty = placementComponent(578, "r1");

    expect(active).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_fit",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value > 0),
        reason: expect.stringContaining(
          "fit:agenda_steal_tax_active_scoreline_remote",
        ),
      }),
    );
    expect(empty).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_defer",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value < 0),
        reason: expect.stringContaining(
          "defer_reason:no_visible_agenda_for_steal_tax",
        ),
      }),
    );
  });

  it("recognizes a same-fort agenda-steal tax as useful on central servers", () => {
    expect(placementComponent(578, "rd")).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_fit",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value > 0),
        reason: expect.stringContaining("fit:central_agenda_steal_tax"),
      }),
    );
  });

  it("keeps Panic Button as an HQ-only counterexample", () => {
    expect(placementComponent(125, "hq")).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_fit",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value > 0),
        reason: expect.stringContaining("fit:hq_run_condition"),
      }),
    );
    expect(placementComponent(125, "r1")).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_mismatch",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value < 0),
        reason: expect.stringContaining("mismatch:requires_hq_run"),
      }),
    );
  });

  it("defers Dr. Dreff until the Engine certifies a concrete future encounter route", () => {
    expect(placementComponent(570, "hq")).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_defer",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value < 0),
        reason: expect.stringContaining(
          "defer_reason:future_encounter_support_requires_engine_certified_route",
        ),
      }),
    );
  });

  it("keeps Simon Francisco on HQ or R&D as a central counterexample", () => {
    expect(placementComponent(131, "rd")).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_fit",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value > 0),
        reason: expect.stringContaining("fit:central_access_reduction"),
      }),
    );
    expect(placementComponent(131, "r1")).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_mismatch",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value < 0),
        reason: expect.stringContaining("mismatch:requires_hq_or_rd"),
      }),
    );
  });

  it("defers pass-ICE tax upgrades until their fort actually has ICE", () => {
    const deferred = placementComponent(128, "hq");
    expect(deferred).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_defer",
        reason: expect.stringContaining("defer_reason:ice_support_without_ice"),
      }),
    );
    expect(deferred?.value).toBeLessThan(0);
    expect(
      placementComponent(128, "hq", {
        hqIce: [visibleCard("hq-ice", SIMPLE_ICE_ID, "ice")],
      }),
    ).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_install_placement_fit",
        value: expect.toSatisfy((value: number) => Number.isFinite(value) && value > 0),
        reason: expect.stringContaining("fit:ice_support_existing_ice"),
      }),
    );
  });

  it("defers a region replacement without active marginal utility", () => {
    const replacement = placementScenario(130, "r1", {
      regionReplacementWarning: true,
      remoteIce: [visibleCard("remote-ice", SIMPLE_ICE_ID, "ice")],
      remoteRoot: [
        visibleCard("research-bunker-installed", 130, "upgrade", {
          subtypes: ["region"],
        }),
        eligibleAgenda("research"),
      ],
    });

    expect(corpRegionReplacementComponent(replacement)).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_region_replacement_defer",
        value: 0,
        reason: expect.stringContaining(
          "placement_reason:region_replacement_without_marginal_value",
        ),
      }),
    );
    expect(corpUpgradePlacementExclusion(replacement)).toEqual(
      expect.objectContaining({
        key: "corp_upgrade_region_replacement_without_marginal_value",
      }),
    );
    expect(corpUpgradeInstallPlacementComponent(replacement)).toBeUndefined();
  });

  it("allows a region replacement that activates the current agenda category", () => {
    const replacement = placementScenario(130, "r1", {
      regionReplacementWarning: true,
      remoteRoot: [
        visibleCard("networked-center-installed", 123, "upgrade", {
          subtypes: ["region"],
        }),
        visibleCard("research-agenda", TEST_AGENDA_ID, "agenda", {
          subtypes: ["research"],
        }),
      ],
    });

    expect(corpUpgradePlacementAssessment(replacement)).toMatchObject({
      recommendation: "allow",
      reason: "region_replacement_adds_active_utility",
      marginalUtility: ["score.research_difficulty_discount"],
    });
    expect(corpUpgradePlacementExclusion(replacement)).toBeUndefined();
  });

  it.each(AGENDA_DIFFICULTY_UPGRADES.slice(1))(
    "defers %s with no compatible current agenda despite installed ICE",
    (definitionId) => {
      const scenario = placementScenario(definitionId, "r1", {
        remoteIce: [visibleCard("ice", SIMPLE_ICE_ID, "ice")],
      });
      expect(corpUpgradePlacementAssessment(scenario)).toMatchObject({
        recommendation: "defer",
        reason: "agenda_difficulty_without_eligible_agenda",
      });
      expect(corpUpgradeInstallPlacementComponent(scenario)?.value).toSatisfy((value: number) => Number.isFinite(value) && value < 0);
      expect(corpUpgradePlacementExclusion(scenario)?.key).toBe(
        "corp_upgrade_agenda_difficulty_without_eligible_agenda",
      );
    },
  );

  it.each([
    "wrong_category",
    "unknown",
    "missing_action",
    "wrong_source",
    "wrong_fort",
    "stale",
    "wrong_timing",
  ])("does not invent prepared Weapons Depot support from %s", (variant) => {
    const agenda = eligibleAgenda("black_ops");
    const action = agendaInstall(agenda);
    if (variant === "wrong_category") agenda.subtypes = ["research"];
    if (variant === "unknown") agenda.known = false;
    if (variant === "wrong_source") action.source = "another-agenda";
    if (variant === "wrong_fort") action.payload!.serverId = "r2";
    if (variant === "stale") action.expiresAtStateVersion = 0;
    if (variant === "wrong_timing")
      action.timingPoint = "corp_discard.select_cards";
    const scenario = placementScenario(135, "r1", {
      remoteIce: [visibleCard("ice", SIMPLE_ICE_ID, "ice")],
      hqAgendas: [agenda],
      agendaInstalls: variant === "missing_action" ? [] : [action],
    });
    expect(corpUpgradePlacementAssessment(scenario)?.recommendation).toBe(
      "defer",
    );
  });

  it("does not treat an advanced ambush as an active Agenda discount target", () => {
    const component = placementComponent(AGENDA_DIFFICULTY_UPGRADES[0], "r1", {
      remoteIce: [visibleCard("ice", SIMPLE_ICE_ID, "ice")],
      remoteRoot: [
        visibleCard("ambush", 560, "asset", {
          advancementCounters: 2,
        }),
      ],
    });
    expect(component?.value).toSatisfy((value: number) => Number.isFinite(value) && value < 0);
    expect(component?.reason).toContain(
      "defer_reason:no_scoring_remote_payoff",
    );
  });

  it("preserves unrestricted Washington prepared support without a held agenda", () => {
    expect(
      placementComponent(AGENDA_DIFFICULTY_UPGRADES[0], "r1", {
        remoteIce: [visibleCard("ice", SIMPLE_ICE_ID, "ice")],
      })?.value,
    ).toSatisfy((value: number) => Number.isFinite(value) && value > 0);
  });
});

function basicAdvance(cardId: string): LegalAction {
  return {
    actionId: `advance.${cardId}`,
    side: "corp",
    type: "advance_card",
    label: "Entwickeln",
    source: cardId,
    timingPoint: "corp_action.main",
    costs: [{ clicks: 1, credits: 1 }],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
    payload: { cardId },
  };
}

function eligibleAgenda(
  subtype: "research" | "gray_ops" | "black_ops",
): VisibleCard {
  return visibleCard("eligible-agenda", TEST_AGENDA_ID, "agenda", {
    subtypes: [subtype],
  });
}

function agendaInstall(card: VisibleCard): LegalAction {
  return {
    actionId: `cc.${card.instanceId}.r1`,
    side: "corp",
    type: "install_card",
    label: "Agenda installieren",
    source: card.instanceId,
    timingPoint: "corp_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
    payload: {
      cardId: card.instanceId,
      serverId: "r1",
      placement: "root",
      agendaInstallScoreHorizonQuoteSchemaVersion:
        CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
      agendaInstallScoreHorizonQuoteCardId: card.instanceId,
      agendaInstallScoreHorizonQuoteTargetServerId: "r1",
      agendaInstallScoreHorizonQuoteExpiresAtStateVersion: 1,
      agendaInstallScoreHorizonQuoteAdvancementRequirement:
        card.advancementRequirement ?? 3,
    },
  };
}

function placementComponent(
  definitionId: CardDefinitionId,
  serverId: "hq" | "rd" | "r1",
  options: {
    regionReplacementWarning?: boolean;
    hqIce?: VisibleCard[];
    remoteIce?: VisibleCard[];
    remoteRoot?: VisibleCard[];
    hqAgendas?: VisibleCard[];
    agendaInstalls?: LegalAction[];
  } = {},
) {
  return corpUpgradeInstallPlacementComponent(
    placementScenario(definitionId, serverId, options),
  );
}

function placementScenario(
  definitionId: CardDefinitionId,
  serverId: "hq" | "rd" | "r1",
  options: {
    regionReplacementWarning?: boolean;
    hqIce?: VisibleCard[];
    remoteIce?: VisibleCard[];
    remoteRoot?: VisibleCard[];
    hqAgendas?: VisibleCard[];
    agendaInstalls?: LegalAction[];
  } = {},
) {
  const sourceCard = visibleCard(
    `${definitionId}-instance`,
    definitionId,
    "upgrade",
  );
  const action: LegalAction = {
    actionId: `cc.${sourceCard.instanceId}.${serverId}`,
    side: "corp",
    type: "install_card",
    label: `Karte in ${serverId} installieren`,
    source: sourceCard.instanceId,
    timingPoint: "corp_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
    payload: {
      cardId: sourceCard.instanceId,
      serverId,
      placement: "root",
      effectKind: "install_card",
      ...(options.regionReplacementWarning
        ? { regionReplacementWarning: true }
        : {}),
    },
  };
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "corp",
    stateVersion: 1,
    visibleSourceDefinitionsByInstanceId: {
      [sourceCard.instanceId]: definitionId,
    },
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  if (!candidate) throw new Error("Expected projected install candidate");

  return {
    input: {
      side: "corp",
      playerView: {
        rulesFormatId: "unlimited",
        rulesFormatRevision: "classic-2026-12-06",
        side: "corp",
        timingPoint: "corp_action.main",
        stateVersion: 1,
        own: { gripOrHq: options.hqAgendas ?? [] },
        servers: [
          { id: "hq", label: "HQ", ice: options.hqIce ?? [], root: [] },
          { id: "rd", label: "R&D", ice: [], root: [] },
          { id: "archives", label: "Archives", ice: [], root: [] },
          {
            id: "r1",
            label: "Remote 1",
            ice: options.remoteIce ?? [],
            root: options.remoteRoot ?? [],
          },
        ],
      },
      legalActions: [action, ...(options.agendaInstalls ?? [])],
    } as unknown as AiDecisionInput,
    action,
    roles: ["upgrade"],
    actionSemanticCandidate: candidate,
    sourceCard,
    serverId,
  };
}

function visibleCard(
  instanceId: string,
  definitionId: CardDefinitionId,
  type: NonNullable<VisibleCard["type"]>,
  extra: Omit<
    Partial<VisibleCard>,
    "instanceId" | "definitionId" | "known" | "title" | "type"
  > = {},
): VisibleCard {
  return {
    instanceId,
    definitionId,
    known: true,
    title: instanceId,
    type,
    rezzed: false,
    advancementCounters: 0,
    ...extra,
  };
}
