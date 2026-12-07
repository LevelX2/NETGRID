import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";
import type {
  AiDecisionInput,
  LegalAction,
  PublicGameEvent,
  VisibleCard,
} from "@netgrid/shared";

import {
  projectRunnerVisibleIceDamage,
  runnerDamageLockedHandScoreComponents,
  runnerDamageThreatAssessment,
  runnerFutureEncounterDamageJackOutAssessment,
  runnerKnownAccessDamageJackOutAssessment,
  runnerKnownAccessDamageScoreComponent,
  runnerRecentFutureEncounterDamageSafetyAbort,
  runnerVisibleLethalIceDamageAssessment,
  runnerVisibleLethalIceDamageJackOutAssessment,
} from "./runner-damage-threat-assessment";

describe("runnerDamageThreatAssessment", () => {
  it("recognizes complete damage tokens across action separators and case", () => {
    const types = ["APPLY_NET", "effect-Core", "damage2", "score", "internet"];
    const events = types.map((type, i) => ({ ...event(type, i + 1, {}), type }));
    const result = runnerDamageThreatAssessment(input({
      handCount: 3, stateVersion: 8, events,
    }));
    expect(result.deckBelief.attemptedCorpDamageEvents).toBe(2);
  });

  const retiredDamageCards = () => [
    card({
      definitionId: 558,
      type: "asset",
      rezzed: true,
    }),
    card({
      definitionId: 568,
      type: "upgrade",
      rezzed: true,
    }),
    card({ definitionId: 440, type: "ice", rezzed: true }),
  ];

  it("keeps discarded damage cards as deck knowledge without activating the virtual Archives root", () => {
    const assessment = runnerDamageThreatAssessment(
      input({
        handCount: 3,
        stateVersion: 40,
        servers: [{ id: "archives", ice: [], root: retiredDamageCards() }],
      }),
    );
    expect(assessment.deckBelief.visibleDamageSourceCount).toBe(3);
    expect(assessment.flatlineRisk).toMatchObject({
      level: "suspected",
      activeDamageSourceCount: 0,
      activeDeliverySourceCount: 0,
      recommendedHandFloor: 2,
    });
  });

  it("preserves the active damage sources in an installed remote root", () => {
    const assessment = runnerDamageThreatAssessment(
      input({
        handCount: 3,
        stateVersion: 40,
        servers: [
          {
            id: "r1",
            ice: [],
            root: retiredDamageCards().filter((c) => c.type !== "ice"),
          },
        ],
      }),
    );
    expect(assessment.flatlineRisk.activeDamageSourceCount).toBe(2);
  });

  it("keeps installed Archives ICE active while excluding its discarded root cards", () => {
    const assessment = runnerDamageThreatAssessment(
      input({
        handCount: 3,
        stateVersion: 40,
        servers: [
          {
            id: "archives",
            ice: [
              card({
                definitionId: 440,
                type: "ice",
                rezzed: true,
              }),
            ],
            root: retiredDamageCards().filter((c) => c.type !== "ice"),
          },
        ],
      }),
    );
    expect(assessment.flatlineRisk.activeDamageSourceCount).toBe(1);
    expect(assessment.deckBelief.visibleDamageSourceCount).toBe(3);
  });

  it("raises a warning from a previously revealed trace-tag operation", () => {
    const assessment = runnerDamageThreatAssessment(
      input({
        handCount: 4,
        stateVersion: 12,
        events: [
          event("seen-chance-observation", 10, {
            actionType: "access_card",
            cardDefinitionId: 496,
          }),
        ],
      }),
    );

    expect(assessment).toMatchObject({
      deckBelief: {
        level: "suspected",
        visibleDeliverySourceCount: 1,
        signalScore: 1,
      },
      flatlineRisk: { level: "suspected", recommendedHandFloor: 2 },
    });
    expect(assessment.deckBelief.signalKinds).toContain("trace_tag_source");
  });

  it("confirms deck belief without keeping an inactive window acute", () => {
    const assessment = runnerDamageThreatAssessment(
      input({
        handCount: 4,
        stateVersion: 14,
        events: [
          event("seen-chance-observation", 10, {
            actionType: "access_card",
            cardDefinitionId: 496,
          }),
          event("seen-urban-renewal", 12, {
            actionType: "access_card",
            cardDefinitionId: 519,
          }),
        ],
      }),
    );

    expect(assessment).toMatchObject({
      deckBelief: {
        level: "confirmed",
        visibleDamageSourceCount: 1,
        visibleDeliverySourceCount: 1,
        visibleDamagePayoffCount: 1,
      },
      flatlineRisk: {
        level: "suspected",
        recommendedHandFloor: 2,
      },
    });
    expect(assessment.deckBelief.signalKinds).toEqual(
      expect.arrayContaining([
        "damage_delivery_combo",
        "damage_source",
        "punish_payoff",
        "trace_tag_source",
      ]),
    );
  });

  it.each([2, 3])(
    "prepares for observed operation punishment at %i public Corp credits",
    (credits) => {
      const current = input({
        handCount: 3,
        stateVersion: 14,
        events: [
          event("seen-scorched", 10, {
            actor: "runner",
            actionType: "access_card",
            cardDefinitionId: 514,
          }),
          event("seen-urban", 12, {
            actor: "runner",
            actionType: "access_card",
            cardDefinitionId: 519,
          }),
        ],
      });
      current.playerView.activeSide = "runner";
      current.playerView.opponent.credits = credits;
      expect(runnerDamageThreatAssessment(current).flatlineRisk).toMatchObject({
        level: credits >= 3 ? "critical" : "suspected",
        recommendedHandFloor: credits >= 3 ? 4 : 2,
      });
    },
  );

  it("does not claim an upcoming operation when the observed opponent hand is empty", () => {
    const current = input({
      handCount: 3,
      stateVersion: 14,
      opponentHandCount: 0,
      events: [
        event("seen-scorched", 10, {
          actor: "runner",
          actionType: "access_card",
          cardDefinitionId: 514,
        }),
        event("seen-urban", 12, {
          actor: "runner",
          actionType: "access_card",
          cardDefinitionId: 519,
        }),
      ],
    });
    current.playerView.activeSide = "runner";
    current.playerView.opponent.credits = 20;
    expect(
      runnerDamageThreatAssessment(current).flatlineRisk.recommendedHandFloor,
    ).toBe(2);
  });

  it("keeps four cards against a confirmed tagged punish threat", () => {
    const current = input({
      handCount: 3,
      stateVersion: 14,
      events: [
        event("seen-chance-observation", 10, {
          actionType: "access_card",
          cardDefinitionId: 496,
        }),
        event("seen-urban-renewal", 12, {
          actionType: "access_card",
          cardDefinitionId: 519,
        }),
      ],
    });
    current.playerView.own.tags = 1;

    expect(runnerDamageThreatAssessment(current)).toMatchObject({
      deckBelief: { level: "confirmed" },
      flatlineRisk: {
        level: "confirmed",
        handCount: 3,
        recommendedHandFloor: 4,
      },
    });
  });

  it("does not infer punish cards from unknown opponent hand slots", () => {
    expect(
      runnerDamageThreatAssessment(
        input({ handCount: 4, stateVersion: 14, opponentHandCount: 5 }),
      ),
    ).toMatchObject({
      deckBelief: { level: "none", signalScore: 0 },
      flatlineRisk: { level: "none" },
    });
  });

  it("does not turn a tag by itself into damage evidence", () => {
    const tagged = input({ handCount: 1, stateVersion: 14 });
    tagged.playerView.own.tags = 1;

    expect(runnerDamageThreatAssessment(tagged)).toMatchObject({
      deckBelief: { level: "none", signalScore: 0 },
      flatlineRisk: { level: "none", recommendedHandFloor: 1 },
    });
  });

  it("does not mistake generic trace ice plus a non-damage access ambush for a damage deck", () => {
    expect(
      runnerDamageThreatAssessment(
        input({
          handCount: 1,
          stateVersion: 14,
          servers: [
            {
              id: "r1",
              ice: [
                card({
                  definitionId: 476,
                  type: "ice",
                  rezzed: true,
                }),
              ],
              root: [
                card({
                  definitionId: 527,
                  type: "asset",
                  rezzed: true,
                }),
              ],
            },
          ],
        }),
      ),
    ).toMatchObject({
      deckBelief: {
        level: "none",
        visibleDamageSourceCount: 0,
        visibleDeliverySourceCount: 0,
        independentSignalDefinitionCount: 0,
        signalScore: 0,
      },
      flatlineRisk: { level: "none" },
    });
  });

  it("treats recent visible damage at empty hand as critical survival pressure", () => {
    const assessment = runnerDamageThreatAssessment(
      input({
        handCount: 0,
        stateVersion: 39,
        events: [
          event("setup-net-damage", 32, {
            actionType: "net_damage",
            damageType: "net",
            damageAmount: 2,
            sourceTitle: "Setup!",
          }),
        ],
        servers: [
          {
            id: "rd",
            ice: [card({ definitionId: syntheticCardDefinitionId("rd-ice"), type: "ice", rezzed: false })],
            root: [],
          },
        ],
      }),
    );

    expect(assessment).toMatchObject({
      flatlineRisk: {
        level: "critical",
        handCount: 0,
        recommendedHandFloor: 4,
        criticalRunSuppression: true,
      },
    });
    expect(assessment.flatlineRisk.riskyRunServerIds).toEqual(["rd"]);
    expect(assessment.evidence).toEqual(
      expect.arrayContaining([
        "runner_flatline_risk_level:critical",
        "runner_flatline_risk_risky_servers:rd",
      ]),
    );
  });

  it("decays stale one-off damage evidence below confirmed pressure", () => {
    const assessment = runnerDamageThreatAssessment(
      input({
        handCount: 4,
        stateVersion: 40,
        events: [
          event("old-net-damage", 2, {
            actionType: "net_damage",
            damageType: "net",
            damageAmount: 1,
            sourceTitle: "Old trace",
          }),
        ],
      }),
    );

    expect(assessment.flatlineRisk.level).toBe("suspected");
    expect(assessment.flatlineRisk.recommendedHandFloor).toBe(2);
    expect(assessment.flatlineRisk.criticalRunSuppression).toBe(false);
    expect(assessment.evidence).toEqual(
      expect.arrayContaining([
        "runner_damage_deck_belief_level:confirmed",
        "runner_flatline_risk_level:suspected",
        "runner_flatline_risk_legacy_state_distance:38",
      ]),
    );
  });

  it("penalizes continuing into the sole known advanced access-damage ambush", () => {
    const continueRun: LegalAction = {
      actionId: "continue-run",
      side: "runner",
      type: "continue_run",
      label: "Continue",
      source: "game_rule",
      timingPoint: "run.jack_out_window",
      costs: [],
      targetRequirements: [],
      visibility: "private_to_actor",
      expiresAtStateVersion: 25,
    };
    const current = input({
      handCount: 4,
      stateVersion: 25,
      servers: [
        {
          id: "r1",
          ice: [],
          root: [
            card({
              definitionId: 558,
              type: "asset",
              rezzed: true,
              advancementCounters: 2,
            }),
          ],
        },
      ],
    });
    current.playerView.timingPoint = "run.jack_out_window";
    current.playerView.run = {
      attackedServerId: "r1",
      phase: "movement",
      position: { kind: "server", serverId: "r1" },
      successful: false,
    };
    current.legalActions = [
      continueRun,
      {
        ...continueRun,
        actionId: "jack-out",
        type: "jack_out",
        label: "Jack out",
      },
    ];

    expect(runnerKnownAccessDamageScoreComponent(current, continueRun)).toEqual(
      expect.objectContaining({
        key: "runner_known_access_damage_ambush",
        value: -2600,
      }),
    );
    expect(runnerKnownAccessDamageJackOutAssessment(current)).toEqual(
      expect.objectContaining({
        serverId: "r1",
        damageRisk: 2,
        evidenceCode: expect.stringContaining(
          "runner_known_access_damage_ambush_requires_jack_out",
        ),
      }),
    );
  });

  it("requires jack-out when a witnessed future-encounter damage effect would break the safe hand floor", () => {
    const current = input({
      handCount: 4,
      stateVersion: 20,
      events: [
        event("run-start", 18, {
          actor: "runner",
          actionType: "start_run",
        }),
        event("fatal-attractor-fired", 19, {
          actor: "runner",
          actionType: "continue_run",
          sourceDefinitionId: 454,
          unbrokenSubroutineCount: 1,
          resolvedEffects: [
            {
              effectId: 0,
              kind: "resolve_subroutine",
              visibility: "public",
              side: "runner",
              reason: "ice_subroutine",
              sourceDefinitionId: 454,
              amount: 3,
            },
          ],
        }),
      ],
    });
    current.playerView.timingPoint = "run.jack_out_window";
    current.playerView.run = {
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "ice", serverId: "hq", iceIndex: 1 },
      successful: false,
    };

    expect(runnerFutureEncounterDamageJackOutAssessment(current)).toMatchObject(
      {
        sourceDefinitionId: 454,
        projectedDamage: 3,
        handCount: 4,
        projectedHandAfterDamage: 1,
        requiredHandFloor: 3,
      },
    );
  });

  it("does not project a future encounter effect after every source subroutine was broken", () => {
    const current = input({
      handCount: 3,
      stateVersion: 20,
      events: [
        event("run-start", 18, {
          actor: "runner",
          actionType: "start_run",
        }),
        event("fatal-attractor-fully-broken", 19, {
          actor: "runner",
          actionType: "continue_run",
          sourceDefinitionId: 454,
          unbrokenSubroutineCount: 0,
        }),
      ],
    });
    current.playerView.timingPoint = "run.jack_out_window";
    current.playerView.run = {
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "ice", serverId: "hq", iceIndex: 1 },
      successful: false,
    };

    expect(
      runnerFutureEncounterDamageJackOutAssessment(current),
    ).toBeUndefined();
  });

  it("does not reuse same-encounter damage for a distinct non-damage future encounter effect", () => {
    const current = input({
      handCount: 4,
      stateVersion: 20,
      events: [
        event("run-start", 18, {
          actor: "runner",
          actionType: "start_run",
        }),
        event("bolter-swarm-fired", 19, {
          actor: "runner",
          actionType: "continue_run",
          sourceDefinitionId: 10,
        }),
      ],
    });
    current.playerView.timingPoint = "run.jack_out_window";
    current.playerView.run = {
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "ice", serverId: "hq", iceIndex: 1 },
      successful: false,
    };

    expect(
      runnerFutureEncounterDamageJackOutAssessment(current),
    ).toBeUndefined();
  });

  it("requires jack-out before visible core damage can cause a cleanup flatline", () => {
    const current = input({
      handCount: 3,
      maxHandSize: 2,
      stateVersion: 20,
    });
    current.playerView.timingPoint = "run.jack_out_window";
    current.playerView.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    current.legalActions = [
      action("continue", "continue_run", "game_rule"),
      action("jack-out", "jack_out", "game_rule"),
    ];
    const brainDrain = card({
      definitionId: 11,
      type: "ice",
      rezzed: true,
    });
    Object.assign(brainDrain, {
      strength: 3,
      subtypes: ["sentry", "black_ice", "ap"],
      effectiveRunQuote: {
        iceInstanceId: brainDrain.instanceId,
        iceDefinitionId: 11,
        effectiveStrength: 3,
        subroutines: [
          {
            id: "brain-drain-random-damage",
            type: "random_damage",
            amount: 3,
            damageType: "core",
            sourceDefinitionId: 11,
          },
        ],
      },
    });

    expect(
      runnerVisibleLethalIceDamageJackOutAssessment(current, [brainDrain]),
    ).toMatchObject({
      sourceDefinitionId: 11,
      projectedDamage: 3,
      damageType: "core",
      handCount: 3,
      evidenceCode: expect.stringMatching(
        /runner_visible_lethal_ice_damage_requires_jack_out.*cleanup_flatline:true.*effective_max_hand_after:-1/,
      ),
    });

    current.playerView.own.freeNetOrCoreDamagePreventionRemaining = 1;
    expect(
      runnerVisibleLethalIceDamageJackOutAssessment(current, [brainDrain]),
    ).toBeUndefined();
  });

  it("accumulates guaranteed damage across visible subroutines", () => {
    const current = input({
      handCount: 3,
      maxHandSize: 5,
      stateVersion: 20,
    });
    current.playerView.timingPoint = "run.jack_out_window";
    current.playerView.run = {
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "ice", serverId: "rd", iceIndex: 0 },
      successful: false,
    };
    current.legalActions = [
      action("continue", "continue_run", "game_rule"),
      action("jack-out", "jack_out", "game_rule"),
    ];
    const cumulativeDamageIce = card({
      definitionId: syntheticCardDefinitionId("test-cumulative-damage-ice"),
      type: "ice",
      rezzed: true,
    });
    Object.assign(cumulativeDamageIce, {
      strength: 3,
      subtypes: ["sentry"],
      effectiveRunQuote: {
        iceInstanceId: cumulativeDamageIce.instanceId,
        iceDefinitionId: cumulativeDamageIce.definitionId,
        effectiveStrength: 3,
        subroutines: [
          {
            id: "first-net-damage",
            type: "do_damage",
            amount: 2,
            damageType: "net",
          },
          {
            id: "second-net-damage",
            type: "do_damage",
            amount: 2,
            damageType: "net",
          },
        ],
      },
    });

    expect(
      runnerVisibleLethalIceDamageJackOutAssessment(current, [
        cumulativeDamageIce,
      ]),
    ).toMatchObject({
      projectedDamage: 4,
      projectedHandAfterDamage: -1,
      evidenceCode: expect.stringMatching(
        /cumulative_damage:4.*immediate_flatline:true/,
      ),
    });
  });

  it("enforces an explicit confirmed-damage hand floor before visible ice damage", () => {
    const current = input({
      handCount: 3,
      maxHandSize: 5,
      stateVersion: 20,
    });
    const dataDarts = card({
      definitionId: 446,
      type: "ice",
      rezzed: true,
    });
    Object.assign(dataDarts, {
      strength: 3,
      subtypes: ["ap", "hellbolt", "sentry"],
      effectiveRunQuote: {
        iceInstanceId: dataDarts.instanceId,
        iceDefinitionId: dataDarts.definitionId,
        effectiveStrength: 3,
        subroutines: [
          {
            id: "data-darts-net-damage",
            type: "do_damage",
            amount: 3,
            damageType: "net",
            sourceDefinitionId: dataDarts.definitionId,
          },
        ],
      },
    });

    expect(
      runnerVisibleLethalIceDamageAssessment(current, [dataDarts], {
        requiredHandFloor: 3,
      }),
    ).toMatchObject({
      projectedDamage: 3,
      projectedHandAfterDamage: 0,
      requiredHandFloor: 3,
      evidenceCode: expect.stringMatching(
        /runner_visible_ice_damage_below_required_hand_floor.*required_floor:3.*below_required_floor:true/,
      ),
    });
  });

  it.each([2, 3])(
    "checks the minimum grip after possible next-encounter damage at H%s",
    (handCount) => {
      const current = input({ handCount, stateVersion: 20 });
      const result = projectRunnerVisibleIceDamage(current, [], {
        deferredNextEncounterDamage: [
          {
            iceInstanceId: "source",
            subroutineId: "future-net",
            sourceDefinitionId: 454,
            amount: 3,
          },
        ],
      });
      expect(result.assessment).toMatchObject({
        projectedDamage: 3,
        requiredHandFloor: 3,
        evidenceCode: expect.stringContaining("next_encounter_damage_amount:3"),
      });
    },
  );

  it("accounts for the possible follow-up damage and its prevention only once with other damage", () => {
    const current = input({ handCount: 8, stateVersion: 20 });
    const followUp = card({
      definitionId: syntheticCardDefinitionId("test-next-net-ice"),
      type: "ice",
      rezzed: true,
    });
    followUp.effectiveRunQuote = {
      iceInstanceId: followUp.instanceId,
      iceDefinitionId: syntheticCardDefinitionId("test-next-net-ice"),
      effectiveStrength: 3,
      subroutines: [
        { id: "net", type: "do_damage", amount: 3, damageType: "net" },
      ],
    };
    const damageOptions = {
      deferredNextEncounterDamage: [
        {
          iceInstanceId: "source",
          subroutineId: "future-net",
          sourceDefinitionId: 454,
          amount: 3,
        },
      ],
    };
    expect(projectRunnerVisibleIceDamage(current, [], damageOptions)).toEqual({
      projectedDamage: 3,
      projectedCoreDamage: 0,
      projectedHandAfterDamage: 5,
    });
    expect(
      projectRunnerVisibleIceDamage(current, [followUp], damageOptions),
    ).toMatchObject({
      projectedDamage: 6,
      projectedHandAfterDamage: 2,
      assessment: { requiredHandFloor: 3 },
    });
    expect(
      projectRunnerVisibleIceDamage(current, [followUp], {
        ...damageOptions,
        runDamagePreventionRemaining: 1,
      }),
    ).toEqual({
      projectedDamage: 5,
      projectedCoreDamage: 0,
      projectedHandAfterDamage: 3,
    });
  });

  it("keeps the aborted server route blocked until Runner development changes it", () => {
    const events = [
      event("corp-turn-ended", 17, {
        actor: "corp",
        actionType: "end_turn",
      }),
      event("run-start", 18, {
        actor: "runner",
        actionType: "start_run",
        serverId: "r1",
      }),
      event("fatal-attractor-fired", 19, {
        actor: "runner",
        actionType: "continue_run",
        sourceDefinitionId: 454,
        unbrokenSubroutineCount: 1,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "resolve_subroutine",
            visibility: "public",
            side: "runner",
            reason: "ice_subroutine",
            sourceDefinitionId: 454,
            amount: 3,
          },
        ],
      }),
      event("safety-abort", 20, {
        actor: "runner",
        actionType: "jack_out",
      }),
    ];
    const blocked = input({
      handCount: 4,
      stateVersion: 20,
      events,
    });

    expect(runnerRecentFutureEncounterDamageSafetyAbort(blocked)).toMatchObject(
      {
        serverId: "r1",
        sourceDefinitionId: 454,
      },
    );

    const developed = input({
      handCount: 5,
      stateVersion: 21,
      events: [
        ...events,
        event("runner-developed", 21, {
          actor: "runner",
          actionType: "install_card",
        }),
      ],
    });
    expect(
      runnerRecentFutureEncounterDamageSafetyAbort(developed),
    ).toBeUndefined();
  });

  it("prefers liquid reaction reserve when core damage locks the last-click hand buffer", () => {
    const current = input({
      handCount: 3,
      maxHandSize: 3,
      credits: 6,
      clicks: 1,
      stateVersion: 39,
      events: [
        event("recent-core-damage", 37, {
          actionType: "core_damage",
          damageType: "core",
          damageAmount: 2,
        }),
      ],
    });
    const gain = action("gain", "gain_credit", "basic_action");
    const draw = action("draw", "draw_card", "basic_action");
    const install = action(
      "install",
      "install_card",
      current.playerView.own.gripOrHq[0]!.instanceId,
    );

    expect(runnerDamageThreatAssessment(current)).toMatchObject({
      flatlineRisk: {
        level: "confirmed",
        effectiveMaxHandSize: 3,
        handBufferHeadroom: 0,
      },
    });
    expect(runnerDamageLockedHandScoreComponents(current, gain)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "runner_damage_locked_hand_reaction_reserve",
          value: 650,
        }),
      ]),
    );
    expect(runnerDamageLockedHandScoreComponents(current, draw)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "runner_damage_locked_hand_last_click_draw",
          value: -450,
        }),
      ]),
    );
    expect(runnerDamageLockedHandScoreComponents(current, install)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "runner_damage_locked_hand_install_spend",
          value: -1000,
        }),
      ]),
    );
  });

  it("does not suppress an immediate breaker installation at the same locked hand floor", () => {
    const current = input({
      handCount: 3,
      maxHandSize: 3,
      credits: 6,
      clicks: 1,
      stateVersion: 39,
      events: [
        event("recent-core-damage", 37, {
          actionType: "core_damage",
          damageType: "core",
          damageAmount: 2,
        }),
      ],
    });
    current.playerView.own.gripOrHq[0] = card({
      definitionId: 251,
      type: "program",
    });
    const installKrash = action(
      "install-krash",
      "install_card",
      current.playerView.own.gripOrHq[0].instanceId,
    );

    expect(
      runnerDamageLockedHandScoreComponents(current, installKrash),
    ).toEqual([]);
  });
});

function input(params: {
  handCount: number;
  stateVersion: number;
  events?: readonly PublicGameEvent[];
  opponentHandCount?: number;
  maxHandSize?: number;
  credits?: number;
  clicks?: number;
  servers?: Array<{
    id: string;
    ice: VisibleCard[];
    root: VisibleCard[];
  }>;
}): AiDecisionInput {
  return {
    side: "runner",
    playerView: {
      stateVersion: params.stateVersion,
      own: {
        gripOrHq: Array.from({ length: params.handCount }, (_, index) =>
          card({ definitionId: syntheticCardDefinitionId(`hand-${index}`), type: "event" }),
        ),
        heapOrArchives: [],
        rig: [],
        scoreArea: [],
        credits: params.credits ?? 0,
        clicks: params.clicks ?? 4,
        maxHandSize: params.maxHandSize ?? 5,
      },
      opponent: {
        identity: card({ definitionId: syntheticCardDefinitionId("corp-identity"), type: "identity" }),
        handCount: params.opponentHandCount ?? 5,
      },
      servers: (params.servers ?? []).map((server) => ({
        id: server.id,
        label: server.id,
        ice: server.ice,
        root: server.root,
      })),
      publicEvents: [...(params.events ?? [])],
    },
    eventTail: [],
    legalActions: [],
  } as unknown as AiDecisionInput;
}

function card(params: {
  definitionId: number;
  type: NonNullable<VisibleCard["type"]>;
  rezzed?: boolean;
  advancementCounters?: number;
}): VisibleCard {
  return {
    instanceId: `${params.definitionId}-instance`,
    definitionId: params.definitionId,
    title: String(params.definitionId),
    owner: "corp",
    controller: "corp",
    type: params.type,
    known: true,
    ...(params.rezzed !== undefined ? { rezzed: params.rezzed } : {}),
    ...(params.advancementCounters !== undefined
      ? { advancementCounters: params.advancementCounters }
      : {}),
  };
}

function action(
  actionId: string,
  type: LegalAction["type"],
  source: string,
): LegalAction {
  return {
    actionId,
    side: "runner",
    type,
    label: actionId,
    source,
    timingPoint: "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 39,
  };
}

function event(
  label: string,
  stateVersionAfter: number,
  publicPayload: PublicGameEvent["publicPayload"],
): PublicGameEvent {
  return {
    eventId: stateVersionAfter + 1,
    type: publicPayload.actionType ?? "corp_action",
    stateVersionBefore: stateVersionAfter - 1,
    stateVersionAfter,
    stateHashAfter: `fnv1a:${label}`,
    visibilityClass: "public",
    publicPayload: { actor: publicPayload.actor ?? "corp", ...publicPayload },
  };
}
