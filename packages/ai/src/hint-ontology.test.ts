import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import generatedArtifact from "../../../data/ai/card-spec-ai-hints-generated.json";
import {
  KNOWN_HINT_ACTION_CAPACITY_CLASSES,
  KNOWN_HINT_EFFECT_KINDS,
  validateAiHintOntologyFields,
  validateAiHintActionCapabilitySemantics,
} from "./hint-ontology";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const currentHints = generatedArtifact.cards.map((record) => record.hint);

describe("AI hint ontology validation", () => {
  it("checks exact cost dimensions in standalone capability validation", () => {
    expect(
      validateAiHintActionCapabilitySemantics([
        { capabilityKey: "draw", costProfile: { clicks: 0.5, credits: -1 } },
      ]).errors.map(({ path }) => path).sort(),
    ).toEqual([
      "$.actionCapabilitySemantics[0].costProfile.clicks",
      "$.actionCapabilitySemantics[0].costProfile.credits",
    ]);
  });

  it("applies the hint side-safety contract to standalone capability effects", () => {
    expect(
      validateAiHintActionCapabilitySemantics([
        {
          capabilityKey: "draw",
          effects: [
            {
              kind: "draw",
              timing: "action",
              scope: "runner",
              privatePayload: "unexpected",
            },
          ],
        },
      ]).errors.some((issue) => issue.kind === "hidden_info_risk"),
    ).toBe(true);
  });

  it("binds open ICE reserve capacity, preparation and install window to the effect", () => {
    const reserve = {
      capabilityId: 1,
      installDiscount: 0,
      prepareActions: 2,
      capacity: 3,
      availability: "installed",
      preparation: "action",
      installWindow: "before_successful_run_finalizes_on_this_fort",
    };
    const effect = {
      kind: "card_recovery",
      scope: "archives",
      target: "open_ice_reserve",
      resource: "cards",
      amount: 3,
      timing: "action",
      iceReserve: reserve,
    };
    const scored = {
      ...reserve,
      availability: "corp_score_area",
      preparation: "on_score",
      prepareActions: 0,
      installWindow: "start_of_owner_turn",
    };
    const onScore = { ...effect, timing: "when_scored", iceReserve: scored };
    for (const valid of [effect, onScore])
      expect(validateAiHintOntologyFields({ effects: [valid] }).errors).toEqual(
        [],
      );
    for (const invalid of [
      { ...effect, amount: 1 },
      { ...effect, iceReserve: { ...reserve, capacity: 0 }, amount: 0 },
      { ...effect, iceReserve: { ...reserve, prepareActions: -1 } },
      { ...effect, iceReserve: { ...reserve, extra: true } },
      { ...effect, iceReserve: { ...reserve, installWindow: "unknown" } },
      { ...onScore, timing: "action" },
      { ...onScore, iceReserve: { ...scored, prepareActions: 1 } },
      { ...onScore, iceReserve: { ...scored, availability: "installed" } },
      {
        ...onScore,
        iceReserve: { ...scored, installWindow: reserve.installWindow },
      },
    ])
      expect(
        validateAiHintOntologyFields({ effects: [invalid] }).errors,
      ).toContainEqual(
        expect.objectContaining({
          kind: "invalid_shape",
          path: "$.effects[0].iceReserve",
        }),
      );
  });

  it("requires the actual post-upkeep Runner connection count for dynamic income", () => {
    const generated = currentHints
      .find((hint) => hint.cardId === 1061)
      ?.effects?.find(
        (effect) => effect.kind === "conditional_start_of_turn_economy",
      );
    const incomeCondition = {
      kind: "runner_installed_connections_after_upkeep",
      connectionsPerCredit: 2,
    };
    expect(generated).toMatchObject({
      scope: "runner",
      timing: "start_of_turn",
      resource: "credits",
      target: "runner.installed_connections_after_upkeep",
      amountKind: "dynamic",
      incomeCondition,
    });
    expect(
      validateAiHintOntologyFields({ effects: [generated] }).errors,
    ).toEqual([]);
    for (const invalid of [
      { ...generated, scope: "corp" },
      { ...generated, amount: 1 },
      { ...generated, target: "runner.connections_before_upkeep" },
      { ...generated, incomeCondition: undefined },
      {
        ...generated,
        incomeCondition: { ...incomeCondition, connectionsPerCredit: 0 },
      },
      {
        ...generated,
        incomeCondition: { ...incomeCondition, connectionsPerCredit: 1.5 },
      },
    ])
      expect(
        validateAiHintOntologyFields({ effects: [invalid] }).errors,
      ).toContainEqual(
        expect.objectContaining({
          kind: "invalid_shape",
          path: "$.effects[0].incomeCondition",
        }),
      );
  });

  it("accepts all generated hints except the exact known asset-economy evidence debt", () => {
    const results = currentHints.map((hint) => ({
      cardId: hint.cardId,
      result: validateAiHintOntologyFields(hint),
    }));
    const failures = results.filter(({ result }) => result.errors.length > 0);
    const remainingKnownDebt = new Set([520, 526, 541]);
    for (const { cardId, result } of failures) {
      expect(remainingKnownDebt.delete(cardId), `unexpected debt on card ${cardId}`).toBe(true);
      expect(result.errors.map((error) => error.kind)).toEqual([
        "asset_economy_without_economy_evidence",
      ]);
    }
  });

  it("keeps the Phase 2 high-impact pilot cards structured and valid", () => {
    const pilotCardIds = [
      422,
      249,
      271,
      255,
      269,
      567,
      578,
      486,
      489,
      514,
    ];
    const hintsByCard = new Map(
      currentHints.map((hint) => [hint.cardId, hint]),
    );
    const strategyCoveredPilotCardIds = new Set([
      567,
      578,
      486,
      489,
      514,
    ]);

    for (const cardId of pilotCardIds) {
      const hint = hintsByCard.get(cardId);
      const description = `Card ${cardId}`;
      expect(hint, description).toBeDefined();
      expect(validateAiHintOntologyFields(hint).errors, description).toEqual([]);
      expect(hint?.requiredMechanics?.length, description).toBeGreaterThan(0);
      expect(hint?.quality?.hintReviewed, description).toBe(true);
      expect(hint?.quality?.strategyCovered, description).toBe(
        strategyCoveredPilotCardIds.has(cardId),
      );
    }
  });

  it("accepts a scored-agenda economy structured effect", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "economy",
          timing: "scored_activated",
          scope: "corp",
          resource: "credits",
          amount: 3,
          repeatable: true,
        },
      ],
    });
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it("accepts a complete finite action-bank profile", () => {
    const result = validateAiHintOntologyFields({
      actionCapacityProfiles: [
        {
          class: "finite_bank",
          timing: "scored_activated",
          recipient: "corp",
          restriction: "unrestricted",
          reliability: "guaranteed",
          sourceResource: "counter",
          expiresAt: "source_leaves_play",
          amount: 1,
          amountKind: "fixed",
          bankable: true,
          repeatable: true,
        },
      ],
    });

    expect(KNOWN_HINT_ACTION_CAPACITY_CLASSES).toContain("finite_bank");
    expect(result.errors).toEqual([]);
  });

  it("rejects fixed or restricted action profiles without their exact contract", () => {
    const result = validateAiHintOntologyFields({
      actionCapacityProfiles: [
        {
          class: "restricted_gain",
          timing: "immediate",
          recipient: "runner",
          restriction: "run_only",
          reliability: "conditional",
          sourceResource: "source_card",
          expiresAt: "resolution",
          amountKind: "fixed",
          bankable: false,
          repeatable: true,
        },
      ],
    });

    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "$.actionCapacityProfiles[0].amount" }),
        expect.objectContaining({
          path: "$.actionCapacityProfiles[0].actionTypes",
        }),
      ]),
    );
  });

  it("rejects asset_economy without independent credit or economy evidence", () => {
    const invalid = validateAiHintOntologyFields({
      effects: [
        {
          kind: "advance",
          timing: "action",
          scope: "installed_card",
          amount: 2,
        },
      ],
      remoteRole: {
        kind: "asset_economy",
        threatLevel: "medium",
        serverScope: "remote",
      },
    });
    const valid = validateAiHintOntologyFields({
      effects: [
        {
          kind: "economy",
          timing: "action",
          scope: "corp",
          resource: "credits",
          amount: 2,
        },
      ],
      remoteRole: {
        kind: "asset_economy",
        threatLevel: "medium",
        serverScope: "remote",
      },
    });

    expect(invalid.errors).toContainEqual(
      expect.objectContaining({
        kind: "asset_economy_without_economy_evidence",
        path: "$.remoteRole.kind",
      }),
    );
    expect(valid.errors).toEqual([]);
  });

  it("accepts reviewed strategy support pairs", () => {
    const result = validateAiHintOntologyFields({
      lineSupport: ["corp.remote_scoring"],
      strategicRole: ["scoring_tool"],
      strategySupportPairs: [
        {
          strategyId: "corp.remote_scoring",
          role: "scoring_tool",
          roleDetail: "score_window_payoff",
          evidence: ["score.free_rez_ice"],
          confidence: "high",
          rationale: "Scored agenda creates a concrete scoring-window payoff.",
        },
      ],
    });

    expect(result.errors).toEqual([]);
  });

  it("rejects invalid strategy support pair role metadata", () => {
    const result = validateAiHintOntologyFields({
      strategySupportPairs: [
        {
          strategyId: "corp.remote_scoring",
          role: "remote_score_helper",
          evidence: [],
          confidence: "certain",
        },
      ],
    });

    expect(result.errors).toContainEqual(
      expect.objectContaining({ kind: "unknown_strategy_support_pair_role" }),
    );
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        kind: "unknown_strategy_support_pair_confidence",
      }),
    );
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        kind: "invalid_shape",
        path: "$.strategySupportPairs[0].evidence",
      }),
    );
  });

  it("accepts a breaker profile with side effects", () => {
    const result = validateAiHintOntologyFields({
      breakerProfile: {
        coverage: ["wall"],
        baseStrength: 2,
        pumpCost: 0,
        breakCost: 0,
        sideEffects: ["forgo_actions"],
      },
    });
    expect(result.errors).toEqual([]);
  });

  it("accepts a future-run ICE effect fixture", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "future_run_effect",
          timing: "encounter",
          scope: "run_path",
        },
      ],
      conditions: [{ kind: "requires_during_run" }],
    });
    expect(result.errors).toEqual([]);
  });

  it("accepts read-only target profiles for search/install effects", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "search",
          timing: "during_run",
          scope: "runner",
        },
      ],
      targetProfiles: [
        {
          zone: "stack_top",
          lookCount: 5,
          targetCardType: "program",
          installsTarget: true,
          installCost: "free",
          shuffleAfter: true,
          showToOpponent: true,
          oncePerRun: true,
        },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it("accepts read-only central information and expose effect kinds", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "hq_info",
          timing: "on_access",
          scope: "hq",
          resource: "cards",
        },
        {
          kind: "expose_info",
          timing: "action",
          scope: "installed_card",
        },
        {
          kind: "ice_trash",
          timing: "during_run",
          scope: "ice",
        },
      ],
      conditions: [
        { kind: "requires_accessed_card" },
        { kind: "requires_during_run" },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it("accepts read-only corp ICE longtail effect and context kinds", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "etr",
          timing: "encounter",
          scope: "run_path",
        },
        {
          kind: "run_lock",
          timing: "trace_success",
          scope: "runner",
          resource: "actions",
        },
        {
          kind: "no_jack_out",
          timing: "during_run",
          scope: "runner",
        },
        {
          kind: "persistent_counter_effect",
          timing: "persistent",
          scope: "runner",
          resource: "counters",
        },
        {
          kind: "trace_credit",
          timing: "encounter",
          scope: "corp",
          resource: "credits",
          amount: 4,
        },
      ],
      conditions: [
        { kind: "requires_encounter" },
        { kind: "requires_unbroken_subroutine" },
        { kind: "requires_later_encounter" },
        { kind: "requires_remaining_ice" },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it("rejects an unknown effect kind", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "magic_win_game",
          timing: "action",
          scope: "runner",
        },
      ],
    });
    expect(result.errors.map((issue) => issue.kind)).toContain(
      "unknown_effect_kind",
    );
  });

  it("rejects an unknown condition kind", () => {
    const result = validateAiHintOntologyFields({
      conditions: [{ kind: "requires_private_runner_hand" }],
    });
    expect(result.errors.map((issue) => issue.kind)).toContain(
      "unknown_condition_kind",
    );
  });

  it("rejects unknown target profile values", () => {
    const result = validateAiHintOntologyFields({
      targetProfiles: [
        {
          zone: "private_runner_stack_order",
          targetCardType: "scheme",
          installCost: "discounted_by_guess",
          shuffleAfter: true,
        },
      ],
    });
    expect(result.errors).toContainEqual(
      expect.objectContaining({ kind: "unknown_target_zone" }),
    );
    expect(result.errors).toContainEqual(
      expect.objectContaining({ kind: "unknown_target_card_type" }),
    );
    expect(result.errors).toContainEqual(
      expect.objectContaining({ kind: "unknown_target_install_cost" }),
    );
  });

  it("rejects hidden-info field names", () => {
    const result = validateAiHintOntologyFields({
      actualRndOrder: ["agenda", "ice"],
      effects: [],
    });
    expect(result.errors.map((issue) => issue.kind)).toContain(
      "hidden_info_risk",
    );
  });

  it("requires opponent signals to be visible-evidence-only", () => {
    const result = validateAiHintOntologyFields({
      opponentSignals: [{ kind: "corp_tag_punish" }],
    });
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        kind: "hidden_info_risk",
        path: "$.opponentSignals[0].visibleEvidenceOnly",
      }),
    );
  });

  it("keeps the ontology module free of planner imports", () => {
    const source = fs.readFileSync(
      path.join(repoRoot, "packages/ai/src/hint-ontology.ts"),
      "utf8",
    );
    const dependencies = ts.preProcessFile(source, true, true).importedFiles
      .map((file) => file.fileName);
    for (const forbidden of ["./corp-plans", "./runner-plans", "./deck-doctrine"])
      expect(dependencies.some((specifier) => specifier.includes(forbidden))).toBe(false);
    expect(KNOWN_HINT_EFFECT_KINDS).toContain("scored_agenda_action");
  });

  it("accepts read-only generated Corp economy and score-conversion kinds", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        { kind: "advance_burst", timing: "action", scope: "corp" },
        { kind: "shuffle_draw", timing: "action", scope: "corp" },
        { kind: "card_recovery", timing: "action", scope: "corp" },
        { kind: "agenda_reveal_economy", timing: "when_scored", scope: "hq" },
        { kind: "advance", timing: "action", scope: "corp" },
        { kind: "install", timing: "action", scope: "corp" },
        { kind: "rez", timing: "action", scope: "corp" },
        { kind: "remote_build", timing: "action", scope: "corp" },
        { kind: "global_modifier", timing: "persistent", scope: "corp" },
        {
          kind: "finite_economy_pool",
          timing: "when_scored",
          scope: "score_area",
        },
      ],
      conditions: [
        { kind: "requires_agenda_in_hq" },
        { kind: "requires_agenda_reveal" },
        { kind: "requires_hq_agenda" },
        { kind: "requires_installed_ice" },
        { kind: "requires_rezzed_ice" },
        { kind: "requires_score_window" },
        { kind: "requires_corp_credits_threshold" },
        { kind: "requires_start_of_turn" },
        { kind: "requires_stolen_agenda_last_turn" },
        { kind: "requires_archives_card" },
        { kind: "requires_rnd_top" },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it("accepts read-only generated Corp node and ambush kinds", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        { kind: "action_economy", timing: "action", scope: "remote" },
        {
          kind: "start_of_turn_economy",
          timing: "start_of_turn",
          scope: "corp",
        },
        { kind: "recurring_economy", timing: "start_of_turn", scope: "corp" },
        { kind: "advanceable_economy", timing: "action", scope: "remote" },
        { kind: "ambush", timing: "on_access", scope: "remote" },
        { kind: "access_punish", timing: "on_access", scope: "accessed_card" },
        { kind: "remote_tax", timing: "during_run", scope: "runner" },
        { kind: "link_penalty", timing: "persistent", scope: "runner" },
        { kind: "economy", timing: "on_rez", scope: "corp" },
      ],
      conditions: [
        { kind: "requires_accessed_card" },
        { kind: "requires_advancement_counter" },
        { kind: "requires_rezzed_card" },
        { kind: "requires_runner_draw" },
        { kind: "requires_runner_pay_or_take_tag" },
      ],
      remoteRole: {
        kind: "tag_punish_asset",
        threatLevel: "medium",
        serverScope: "remote",
      },
    });
    expect(result.errors).toEqual([]);
  });

  it("accepts read-only generated Runner prevention and survival kinds", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "damage_prevention",
          timing: "prevention_window",
          scope: "runner",
          resource: "damage",
          amount: 2,
        },
        {
          kind: "flatline_prevention",
          timing: "flatline_replacement",
          scope: "runner",
          resource: "damage",
        },
        {
          kind: "program_trash_prevention",
          timing: "prevention_window",
          scope: "installed_program",
        },
        {
          kind: "tag_prevention",
          timing: "prevention_window",
          scope: "runner",
          resource: "tags",
        },
        { kind: "trace_defense", timing: "trace_window", scope: "trace" },
        { kind: "base_link", timing: "trace_window", scope: "trace" },
        {
          kind: "hand_size_modifier",
          timing: "persistent",
          scope: "runner",
          resource: "hand_size",
        },
        {
          kind: "action_penalty",
          timing: "persistent",
          scope: "runner",
          resource: "actions",
        },
      ],
      conditions: [
        { kind: "requires_damage" },
        { kind: "requires_flatline" },
        { kind: "requires_program_trash" },
        { kind: "requires_trace_attempt" },
        { kind: "requires_prevention_window" },
        { kind: "requires_turn_limit_available" },
      ],
    });
    expect(result.errors).toEqual([]);
  });

  it("accepts diagnostic TargetProfile V1 and hosting setup fields", () => {
    const result = validateAiHintOntologyFields({
      effects: [
        {
          kind: "program_host",
          timing: "persistent",
          scope: "runner",
          resource: "memory",
          target: "program",
          amount: 3,
        },
      ],
      breakerProfile: {
        configurableCoverage: true,
        coverageCandidates: ["code_gate", "sentry", "wall"],
        oneTimeModeChoice: true,
      },
      targetProfiles: [
        {
          schemaVersion: "target-profile-v1",
          kind: "mode_choice",
          timing: "paid_action",
          targetType: "ice_type",
          purpose: "choose_fixed_breaker_coverage",
          preferences: ["type_missing_in_current_rig"],
          avoid: ["hidden_info_dependent_choice"],
          hiddenInfoPolicy: "visible_or_known_only",
        },
      ],
    });

    expect(result.errors).toEqual([]);
  });

  it("validates closed, sorted capability plan-owner bindings", () => {
    expect(
      validateAiHintOntologyFields({
        side: "runner",
        actionPlanOwnerBindings: [
          {
            capabilityKey: "abilities_activated_build",
            owner: "runner.credit_bank",
            route: "build",
          },
          {
            capabilityKey: "abilities_activated_cash_out",
            owner: "runner.credit_bank",
            route: "cash_out",
          },
        ],
      }).errors,
    ).toEqual([]);
  });

  it("validates exact, sorted action capability semantics", () => {
    expect(
      validateAiHintOntologyFields({
        actionCapabilitySemantics: [
          {
            capabilityKey: "abilities_activated_trace",
            effects: [
              {
                kind: "trace",
                timing: "action",
                scope: "trace",
                target: "trace.source",
                finite: true,
              },
            ],
            functionSignals: ["trace.source"],
            conditions: [{ kind: "requires_trace_attempt" }],
          },
        ],
      }).errors,
    ).toEqual([]);

    for (const actionCapabilitySemantics of [
      [{ capabilityKey: "same" }, { capabilityKey: "same" }],
      [{ capabilityKey: "z-last" }, { capabilityKey: "a-first" }],
      [{ capabilityKey: "", functionSignals: [""] }],
      [
        {
          capabilityKey: "forged-effect",
          effects: [{ kind: "unknown", timing: "action", scope: "runner" }],
        },
      ],
    ])
      expect(
        validateAiHintOntologyFields({ actionCapabilitySemantics }).valid,
      ).toBe(false);
  });

  it.each([
    [
      [
        {
          capabilityKey: "same",
          owner: "runner.credit_bank",
          route: "build",
        },
        {
          capabilityKey: "same",
          owner: "runner.credit_bank",
          route: "cash_out",
        },
      ],
      "duplicate",
    ],
    [
      [{ capabilityKey: "missing-route", owner: "runner.credit_bank" }],
      "missing route",
    ],
    [[{ capabilityKey: "forged", owner: "runner.unknown" }], "forged owner"],
    [
      [{ capabilityKey: "  ", owner: "runner.resource_lifecycle" }],
      "blank capability key",
    ],
    [
      [{ capabilityKey: "wrong-side", owner: "corp.score_agenda" }],
      "wrong side",
    ],
  ])("rejects %s plan-owner bindings", (actionPlanOwnerBindings, _label) => {
    expect(
      validateAiHintOntologyFields({
        side: "runner",
        actionPlanOwnerBindings,
      }).valid,
    ).toBe(false);
  });
});
