import {
  runnerProgramReserveProfile,
  runnerSparePartMemoryProfile,
} from "./runner-canonical-hint-semantics";
import type { CardDefinitionId } from "@netgrid/shared";
import {
  CLASSIC_CARD_IDS,
  ORIGINALSET_V1_CARD_IDS,
  PROTEUS_CARD_IDS,
} from "@netgrid/catalog";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";

import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { buildActionCardSemanticProfilesByDefinitionId } from "./actions/action-card-semantic-profiles";

function syntheticHint(
  engine: Record<string, unknown>,
  options: { side?: "corp" | "runner"; type?: string } = {},
) {
  const entry = listPlanningCardsWithFacts().find(
    (candidate) =>
      candidate.facts.side === (options.side ?? "runner") &&
      candidate.planning.engine.abilities === undefined &&
      candidate.planning.engine.lifecycle === undefined &&
      candidate.planning.engine.printedSubroutines === undefined &&
      candidate.planning.engine.scoredAgenda === undefined &&
      candidate.planning.engine.virusCounter === undefined,
  )!;
  return deriveCardSpecAiHint({
    ...entry,
    facts: {
      ...entry.facts,
      ...(options.type === undefined ? {} : { type: options.type }),
    },
    planning: {
      ...entry.planning,
      engine: { ...entry.planning.engine, ...engine },
    },
  } as never);
}

it("carries independent reserve trigger and discount through the shared semantic profile", () => {
  for (const server of ["hq", "rd", "archives"] as const)
    for (const installDiscount of [0, 2, 5]) {
      const hint = syntheticHint(
        {
          runnerProgramReserve: {
            capabilityKey: "successful_run_program_reserve",
            addressability: ["plan", "action", "choice", "quote", "debug"],
            trigger: "successful_run",
            server,
            fromZone: "heap",
            target: "program",
            capacity: 1,
            wait: "before_current_turn",
            installDiscount,
            installActions: 1,
            onSourceLeave: "return_to_heap",
            visibility: "public",
          },
        },
        { type: "program" },
      );
      expect(runnerProgramReserveProfile(hint)).toEqual({
        capabilityKey: "successful_run_program_reserve",
        server,
        installDiscount,
        installActions: 1,
        wait: "before_current_turn",
      });
    }
});
function actualHint(cardId: CardDefinitionId) {
  const entry = listPlanningCardsWithFacts().find(
    (candidate) => candidate.facts.id === cardId,
  );
  if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
  const mechanicalPlanning = { ...entry.planning };
  delete mechanicalPlanning.planningAnnotations;
  return deriveCardSpecAiHint({
    ...entry,
    // These are mechanical translator witnesses. Strategy-rationale evidence
    // is covered by its separate owner and must not mask them.
    planning: mechanicalPlanning,
  });
}

it.each([1, 5])(
  "retains the restriction of an installed hosted pool with %i credits",
  (amount) => {
    for (const restricted of [true, false]) {
      const hint = syntheticHint({
        lifecycle: {
          on_install: [
            {
              kind: "add_hosted_credits",
              target: "source",
              amount,
              visibility: "public",
            },
          ],
        },
        restrictedHostedCreditSource: restricted
          ? {
              capacity: amount,
              counterType: "bit",
              usableFor: ["increase_link"],
              refresh: {
                timing: "start_of_runner_turn",
                mode: "refill_to_capacity_if_used",
              },
            }
          : undefined,
      });
      expect(hint.effects).toContainEqual(
        expect.objectContaining({
          kind: "finite_economy_pool",
          timing: "install",
          resource: "credits",
          amount,
          economyMode: restricted ? "restricted_credit" : "fixed_pool",
        }),
      );
    }
  },
);

function targetAnnotatedEntry(cardId: CardDefinitionId) {
  const entry = listPlanningCardsWithFacts().find(
    (candidate) => candidate.facts.id === cardId,
  );
  if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
  return {
    ...entry,
    planning: {
      ...entry.planning,
      planningAnnotations: {
        schemaVersion: "card-planning-annotations-v1" as const,
        card:
          entry.planning.planningAnnotations?.card?.filter(
            (annotation) => annotation.kind === "target_preference",
          ) ?? [],
        capabilities:
          entry.planning.planningAnnotations?.capabilities
            ?.map((capability) => ({
              ...capability,
              annotations: capability.annotations.filter(
                (annotation) => annotation.kind === "target_preference",
              ),
            }))
            .filter((capability) => capability.annotations.length > 0) ?? [],
      },
    },
  };
}

const activated = (effects: unknown[]) => ({
  kind: "activated",
  capabilityKey: "synthetic_typed_capability",
  timing: "runner_paid",
  costs: [],
  effects,
});

describe("generic typed CardSpec AI translators", () => {
  it("does not create a trace/tag placement owner from the annotation alone", () => {
    const entry = targetAnnotatedEntry(522);
    expect(
      deriveCardSpecAiHint({
        ...entry,
        planning: {
          ...entry.planning,
          engine: { ...entry.planning.engine, abilities: [] },
        },
      }).targetProfiles,
    ).toBeUndefined();
  });
  it.each([false, true])(
    "retains the installed trace/tag asset's placement preference independent of its identity: renamed=%s",
    (renamed) => {
      const original = targetAnnotatedEntry(522);
      // Keep a supported catalog identity so the independent support-evidence
      // gate remains active while the mechanical translator is renamed.
      const entry = renamed
        ? {
            ...original,
            facts: {
              ...original.facts,
              id: 521,
              title: "Synthetic trace asset",
            },
          }
        : original;
      expect(
        deriveCardSpecAiHint(entry as never).targetProfiles,
      ).toContainEqual(
        expect.objectContaining({
          schemaVersion: "target-profile-v1",
          kind: "install_target",
          timing: "on_install",
          targetType: "server",
          purpose: "establish_tag_source_in_protected_empty_remote",
        }),
      );
    },
  );
  it("preserves the conditional periodic Bad Publicity payoff from typed virus mechanics", () => {
    const expected = {
      kind: "run_tax",
      scope: "corp",
      timing: "start_of_turn",
      target: "virus.bad_publicity_per_counter_roll",
      amountKind: "dynamic",
      repeatable: true,
    };
    const actual = actualHint(152);
    expect(actual.effects).toContainEqual(expected);
    expect(
      buildActionCardSemanticProfilesByDefinitionId()[152]?.functionalEffects,
    ).toContainEqual(expected);
    expect(actual.functionSignals).toEqual(
      expect.arrayContaining([
        "corp.bad_publicity_pressure",
        "risk.random_outcome",
      ]),
    );
    const engine = listPlanningCardsWithFacts().find((e) => e.facts.id === 152)!
      .planning.engine;
    expect(
      syntheticHint({ virusCounter: engine.virusCounter }, { type: "program" })
        .effects,
    ).toContainEqual(expected);
    expect(() =>
      syntheticHint(
        {
          virusCounter: {
            ...engine.virusCounter,
            startOfCorpTurn: {
              ...engine.virusCounter!.startOfCorpTurn,
              successDieValues: [1, 2],
            },
          },
        },
        { type: "program" },
      ),
    ).toThrow("card_spec_unknown_virus_bad_publicity_roll_shape");
  });

  it("preserves pre-rez approach information without depending on a card name or annotation", () => {
    const expected = {
      kind: "expose_info",
      scope: "ice",
      timing: "during_run",
      target: "run.expose_approached_ice_before_rez",
      finite: true,
    };
    expect(actualHint(162).effects).toContainEqual(expected);
    const effect = {
      kind: "make_run",
      target: { kind: "chosen_server" },
      eventApproachIceExposeBeforeRez: true,
    };
    expect(
      syntheticHint({ abilities: [activated([effect])] }, { type: "event" })
        .effects,
    ).toContainEqual(expected);
    expect(
      syntheticHint(
        {
          abilities: [
            activated([{ ...effect, eventApproachIceExposeBeforeRez: false }]),
          ],
        },
        { type: "event" },
      ).effects,
    ).not.toContainEqual(expected);
  });

  it("projects direct lifecycle score credits without strategy annotations and keeps conditional pools distinct", () => {
    const charity = actualHint(60);
    expect(charity.roles).not.toContain("no_ability_agenda");
    expect(charity.effects).toContainEqual(
      expect.objectContaining({
        kind: "economy",
        scope: "corp",
        timing: "when_scored",
        target: "score.credit_gain",
        amount: 9,
      }),
    );
    expect(charity.functionSignals).toEqual(
      expect.arrayContaining(["economy.burst_credit", "score.credit_gain"]),
    );
    const renamed = syntheticHint(
      {
        lifecycle: {
          on_score: [
            {
              kind: "gain_credits",
              recipient: "corp",
              amount: 6,
              visibility: "public",
            },
          ],
        },
      },
      { side: "corp", type: "agenda" },
    );
    expect(renamed.effects).toContainEqual(
      expect.objectContaining({
        timing: "when_scored",
        target: "score.credit_gain",
        amount: 6,
      }),
    );
    expect(() =>
      syntheticHint(
        {
          lifecycle: {
            on_score: [
              {
                kind: "gain_credits",
                recipient: "corp",
                amount: -1,
                visibility: "public",
              },
            ],
          },
        },
        { side: "corp", type: "agenda" },
      ),
    ).toThrow("card_spec_unknown_score_credit_gain_shape");
    expect(actualHint(408).effects).not.toContainEqual(
      expect.objectContaining({ target: "score.credit_gain" }),
    );
    expect(actualHint(421).effects).not.toContainEqual(
      expect.objectContaining({ target: "score.credit_gain" }),
    );
  });
  it("projects a legal multi-central virus conversion as Corp action denial", () => {
    const viralPipeline = actualHint(157);

    expect(viralPipeline.actionCapabilitySemantics).toContainEqual(
      expect.objectContaining({
        capabilityKey: "convert_socket_set_to_pipe_counter",
        effects: expect.arrayContaining([
          expect.objectContaining({
            kind: "persistent_counter_effect",
            scope: "corp",
            timing: "action",
            resource: "actions",
            target: "virus.corp_action_denial",
            amount: 1,
          }),
        ]),
        functionSignals: expect.arrayContaining(["virus.corp_action_denial"]),
      }),
    );
  });

  it("binds Batch 9 rez and targeted-bypass choices to their mechanical owners", () => {
    const sandstorm = deriveCardSpecAiHint(targetAnnotatedEntry(94));
    expect(sandstorm.targetProfiles).toContainEqual(
      expect.objectContaining({
        purpose: "choose_paid_end_the_run_subroutine_count",
        kind: "mode_choice",
        timing: "corp_rez_window",
        targetType: "mode_choice",
        hiddenInfoPolicy: "legal_options_only",
      }),
    );

    const socialEngineering = deriveCardSpecAiHint(targetAnnotatedEntry(323));
    expect(socialEngineering.targetProfiles).toContainEqual(
      expect.objectContaining({
        purpose: "bypass_chosen_ice",
        kind: "use_target",
        timing: "on_play",
        targetType: "installed_ice",
        hiddenInfoPolicy: "visible_or_known_only",
      }),
    );
  });

  it("keeps multiple actor-private choices bound to their own capability", () => {
    const ronin = deriveCardSpecAiHint(targetAnnotatedEntry(387));

    expect(ronin.targetProfiles).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          purpose: "top_five_hardware_choice",
          targetType: "card",
          hiddenInfoPolicy: "public_or_controller_known_only",
        }),
        expect.objectContaining({
          purpose: "expose_relevant_installed_corp_card",
          targetType: "card",
          hiddenInfoPolicy: "legal_targets_only",
        }),
      ]),
    );
  });

  it("treats an own-stack program search as controller-known selection", () => {
    const shortCircuit = deriveCardSpecAiHint(targetAnnotatedEntry(389));

    expect(shortCircuit.targetProfiles).toContainEqual({
      schemaVersion: "target-profile-v1",
      kind: "use_target",
      timing: "activated_ability",
      targetType: "program",
      purpose: "program_search_to_hand",
      preferences: [
        "program_repairs_missing_coverage",
        "best_cards_for_current_plan",
        "best_cards_for_current_state",
      ],
      hiddenInfoPolicy: "public_or_controller_known_only",
    });
  });

  it("binds Reconnaissance rez-credit planning to the chosen run server", () => {
    const reconnaissance = deriveCardSpecAiHint(targetAnnotatedEntry(178));

    expect(reconnaissance.targetProfiles).toContainEqual({
      schemaVersion: "target-profile-v1",
      kind: "use_target",
      timing: "on_play",
      targetType: "server",
      purpose: "choose_server_for_corp_rez_credit_gain",
      preferences: ["high_expected_corp_rez_count"],
      avoid: ["hidden_info_dependent_choice"],
      hiddenInfoPolicy: "legal_targets_only",
    });
  });

  it("projects a runner turn-start credit engine that ends on the first run", () => {
    const conference = actualHint(396);

    expect(conference.effects).toEqual(
      expect.arrayContaining([
        {
          kind: "economy",
          scope: "runner",
          timing: "start_of_turn",
          resource: "credits",
          target: "economy.turn_start_credit",
          amount: 2,
          repeatable: true,
        },
        {
          kind: "delayed_penalty",
          scope: "runner",
          timing: "start_of_run",
          target: "risk.ends_on_run",
          finite: true,
        },
      ]),
    );
    expect(conference.functionSignals).toEqual(
      expect.arrayContaining(["economy.generic", "economy.turn_start_credit"]),
    );

    const entry = listPlanningCardsWithFacts().find(
      (candidate) => candidate.facts.id === 396,
    );
    if (entry === undefined) throw new Error("missing_top_runners_conference");
    const withoutRunStartTrash = deriveCardSpecAiHint({
      ...entry,
      planning: {
        ...entry.planning,
        planningAnnotations: undefined,
        engine: {
          ...entry.planning.engine,
          lifecycle: {
            ...entry.planning.engine.lifecycle,
            on_runner_run_start: undefined,
          },
        },
      },
    } as never);
    expect(withoutRunStartTrash.effects ?? []).not.toContainEqual(
      expect.objectContaining({ target: "risk.ends_on_run" }),
    );
  });

  it("projects an exact installed-program access ambush without text inference", () => {
    const experimental = actualHint(535);

    expect(experimental.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "ambush",
          scope: "accessed_card",
          timing: "on_access",
        }),
        expect.objectContaining({
          kind: "program_trash",
          scope: "installed_program",
          timing: "on_access",
          amountKind: "dynamic",
        }),
      ]),
    );

    const entry = listPlanningCardsWithFacts().find(
      (candidate) => candidate.facts.id === 535,
    );
    if (entry === undefined) throw new Error("missing_experimental_ai");
    const withoutAccessEffect = deriveCardSpecAiHint({
      ...entry,
      planning: {
        ...entry.planning,
        planningAnnotations: undefined,
        engine: { ...entry.planning.engine, accessEffects: undefined },
      },
    } as never);
    expect(withoutAccessEffect.effects ?? []).not.toContainEqual(
      expect.objectContaining({ kind: "program_trash", timing: "on_access" }),
    );
  });

  it("binds Blood Cat trace and tag semantics to its exact capability", () => {
    const entry = listPlanningCardsWithFacts().find(
      (candidate) => candidate.facts.id === 522,
    );
    if (entry === undefined) throw new Error("missing_blood_cat_test_card");

    const hint = deriveCardSpecAiHint(entry);

    expect(hint.actionCapabilitySemantics).toContainEqual(
      expect.objectContaining({
        capabilityKey: "abilities_activated_corp_main_trace",
        effects: expect.arrayContaining([
          expect.objectContaining({
            kind: "trace",
            scope: "trace",
            timing: "action",
          }),
          expect.objectContaining({
            kind: "tag_source",
            scope: "runner",
            timing: "action",
            amount: 1,
          }),
        ]),
        functionSignals: expect.arrayContaining(["tag.source", "trace.source"]),
        strategySupportPairs: expect.arrayContaining([
          expect.objectContaining({
            strategyId: "corp.tag_trace_punish",
            evidence: ["tactic_signal_anchor:tag.source"],
          }),
          expect.objectContaining({
            strategyId: "corp.tag_trace_punish",
            evidence: ["tactic_signal_anchor:trace.source"],
          }),
        ]),
      }),
    );

    const traceWithoutOutcome = syntheticHint(
      {
        abilities: [
          activated([{ kind: "trace", traceLimit: 5, onSuccess: [] }]),
        ],
      },
      { side: "corp", type: "asset" },
    );
    expect(traceWithoutOutcome.actionCapabilitySemantics?.[0]?.effects).toEqual(
      [expect.objectContaining({ kind: "trace" })],
    );
    expect(
      traceWithoutOutcome.actionCapabilitySemantics?.[0]?.functionSignals,
    ).not.toContain("tag.source");
  });

  it("projects a typed delayed-install countdown without widening nearby cards", () => {
    const shell = actualHint(388);
    expect(shell.roles).toContain("delayed_install");
    expect(shell.effects).toContainEqual({
      kind: "install",
      scope: "runner",
      timing: "persistent",
      resource: "cards",
      target: "setup.install_countdown",
      repeatable: true,
    });
    expect(shell.functionSignals).toEqual(
      expect.arrayContaining([
        "setup.delayed_install",
        "setup.install_countdown",
      ]),
    );

    const shellEntry = listPlanningCardsWithFacts().find(
      (entry) => entry.facts.id === 388,
    );
    if (!shellEntry) throw new Error("missing_shell_traders_test_card");
    const withoutCountdown = deriveCardSpecAiHint({
      ...shellEntry,
      planning: {
        ...shellEntry.planning,
        planningAnnotations: undefined,
        engine: {
          ...shellEntry.planning.engine,
          hiddenReplacementLongtail: undefined,
        },
      },
    } as never);
    expect(withoutCountdown.roles).not.toContain("delayed_install");
    expect(withoutCountdown.effects ?? []).not.toContainEqual(
      expect.objectContaining({ target: "setup.install_countdown" }),
    );
  });

  it("retains reviewed trace sources and checks every current typed trace source", () => {
    const cards = listPlanningCardsWithFacts();
    const directTraceCount = (entry: (typeof cards)[number]) => {
      const engine = entry.planning.engine;
      return [
        ...(engine.printedSubroutines ?? []),
        ...(engine.abilities ?? []).flatMap((ability) => ability.effects),
        ...(engine.accessEffects ?? []).flatMap((access) => access.effects),
      ].filter((effect) => effect.kind === "trace").length;
    };
    const directTraceCards = cards.filter(
      (entry) => directTraceCount(entry) > 0,
    );
    const directCountsById = new Map(
      directTraceCards.map((entry) => [
        entry.facts.id,
        directTraceCount(entry),
      ]),
    );
    const dynamicTraceCards = cards.filter(
      (entry) =>
        entry.planning.engine.relativeIce?.dynamicTraceSubroutines !==
        undefined,
    );

    // Reviewed sources in completed sets remain required. Additions in any set
    // are allowed and still pass through the semantic checks below.
    for (const { setId, setCardIds, requiredIds } of [
      { setId: "classic", setCardIds: CLASSIC_CARD_IDS, requiredIds: [9] },
      {
        setId: "proteus",
        setCardIds: PROTEUS_CARD_IDS,
        requiredIds: [72, 83, 108, 110, 111],
      },
      {
        setId: "originalset-v1",
        setCardIds: ORIGINALSET_V1_CARD_IDS,
        requiredIds: [
          419, 425, 433, 439, 440, 448, 452, 453, 455, 458, 460, 461, 463, 467,
          472, 476, 495, 496, 522, 584,
        ],
      },
    ]) {
      for (const id of requiredIds) {
        expect(setCardIds, `${setId}:${id}`).toContain(id);
        expect(
          directCountsById.get(id) ?? 0,
          `${setId}:${id}`,
        ).toBeGreaterThanOrEqual(1);
      }
    }
    // Retain the existing expansion witnesses without closing their growing sets.
    for (const id of [728, 729, 1126])
      expect(directCountsById.get(id) ?? 0, String(id)).toBeGreaterThanOrEqual(
        1,
      );
    expect(directCountsById.get(472)).toBeGreaterThanOrEqual(2);
    expect(directCountsById.get(1126)).toBeGreaterThanOrEqual(3);
    expect(PROTEUS_CARD_IDS).toContain(84);
    expect(dynamicTraceCards.map((entry) => entry.facts.id)).toContain(84);

    for (const entry of [...directTraceCards, ...dynamicTraceCards]) {
      const planning = { ...entry.planning };
      delete planning.planningAnnotations;
      const hint = deriveCardSpecAiHint({ ...entry, planning });
      expect(hint.effects, String(entry.facts.id)).toContainEqual(
        expect.objectContaining({ kind: "trace" }),
      );
      if (entry.planning.engine.relativeIce?.dynamicTraceSubroutines)
        expect(hint.effects, String(entry.facts.id)).toContainEqual(
          expect.objectContaining({ kind: "trace", amountKind: "dynamic" }),
        );
    }
  });

  it("projects typed installed tag-punish setup from access, utility, and random payoff mechanics", () => {
    const turbeau = actualHint(584);
    expect(turbeau.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "trace",
          scope: "runner",
          timing: "on_access",
        }),
        expect.objectContaining({
          kind: "tag_source",
          scope: "runner",
          timing: "trace_success",
          amount: 1,
        }),
      ]),
    );
    expect(turbeau.conditions).toEqual(
      expect.arrayContaining([
        { kind: "requires_accessed_card" },
        { kind: "requires_trace_success" },
      ]),
    );

    const omniscience = actualHint(545);
    expect(omniscience.effects).toContainEqual(
      expect.objectContaining({
        kind: "tag_source",
        scope: "runner",
        timing: "end_of_turn",
        amount: 1,
      }),
    );

    const schlaghund = actualHint(551);
    expect(schlaghund.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "damage",
          scope: "runner",
          timing: "action",
          amount: 10,
        }),
        expect.objectContaining({
          kind: "tag_punish_payoff",
          scope: "runner",
          timing: "action",
        }),
      ]),
    );
    expect(schlaghund.conditions).toContainEqual({
      kind: "requires_runner_tagged",
    });
  });

  it("keeps Codecracker's printed install and memory costs separate from ability prices", () => {
    const hint = actualHint(226);

    expect(hint.costProfile).toMatchObject({
      clicks: 1,
      credits: 2,
      memory: 1,
    });
    expect(hint.breakerProfile).toMatchObject({
      breakCost: 0,
      pumpCost: 1,
      pumpStrengthAmount: 1,
    });
  });

  it("projects Data Raven and Asp trace outcomes from exact printed unions", () => {
    const dataRaven = actualHint(448);
    const asp = actualHint(433);

    expect(dataRaven.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "trace", target: "trace.source" }),
        expect.objectContaining({
          kind: "tag_source",
          target: "corp_ice.trace_tag",
          amount: 1,
        }),
        expect.objectContaining({
          kind: "persistent_counter_effect",
          target: "corp_ice.trace_tag_counter_counter",
          amount: 1,
        }),
        expect.objectContaining({
          kind: "persistent_counter_effect",
          timing: "start_of_turn",
          resource: "tags",
          target: "runner_counter_trace_tag_counter_start_of_runner_turn_tags",
          amount: 1,
        }),
      ]),
    );
    expect(dataRaven.conditions).toEqual(
      expect.arrayContaining([
        { kind: "requires_trace_attempt" },
        { kind: "requires_trace_success" },
      ]),
    );
    expect(asp.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "etr" }),
        expect.objectContaining({ kind: "run_lock", amount: 1 }),
      ]),
    );
  });

  it("derives each persistent Runner-counter consequence from its typed contract", () => {
    const baskerville = actualHint(9);
    const cerberus = actualHint(439);
    const mastiff = actualHint(467);

    expect(baskerville.effects).toContainEqual(
      expect.objectContaining({
        kind: "persistent_counter_effect",
        timing: "start_of_run",
        resource: "net_damage",
        target: "runner_counter_baskerville_run_start_net_damage",
        amount: 2,
      }),
    );
    expect(cerberus.effects).toContainEqual(
      expect.objectContaining({
        kind: "persistent_counter_effect",
        timing: "start_of_run",
        resource: "net_damage",
        target: "runner_counter_cerberus_run_start_net_damage",
        amount: 2,
      }),
    );
    expect(mastiff.effects).toContainEqual(
      expect.objectContaining({
        kind: "persistent_counter_effect",
        timing: "start_of_run",
        resource: "brain_damage",
        target: "runner_counter_mastiff_run_start_brain_damage",
        amount: 1,
      }),
    );
    expect(mastiff.effects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          target: "runner_counter_baskerville_run_start_net_damage",
        }),
      ]),
    );
  });

  it("projects Boardwalk virus pressure and the Corp purge action cost", () => {
    const hint = actualHint(220);

    expect(hint.functionSignals).toEqual(
      expect.arrayContaining([
        "virus.counter_gain_on_successful_run",
        "virus.corp_purgeable_counter",
      ]),
    );
    expect(hint.effects).toContainEqual(
      expect.objectContaining({
        kind: "persistent_counter_effect",
        timing: "successful_run",
        amount: 1,
      }),
    );
    expect(hint.actionCapacityProfiles).toContainEqual(
      expect.objectContaining({
        class: "action_cost",
        recipient: "corp",
        restriction: "purge_only",
        amount: 3,
        actionTypes: ["purge_virus_counters"],
      }),
    );
  });

  it("preserves agenda trace and scored hosted-credit ownership and timing", () => {
    const netwatch = actualHint(419);
    const coup = actualHint(405);

    expect(netwatch.cardType).toBe("agenda");
    expect(netwatch.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "trace", target: "trace.source" }),
        expect.objectContaining({ kind: "tag_source", amount: 1 }),
      ]),
    );
    expect(coup.cardType).toBe("agenda");
    expect(coup.effects).toContainEqual(
      expect.objectContaining({
        kind: "finite_economy_pool",
        scope: "corp",
        timing: "when_scored",
        target: "economy.hosted_credit_bank",
        amount: 15,
      }),
    );
  });

  it("projects Baedeker and Back Door trace-link windows from typed effects", () => {
    for (const cardId of [215, 364]) {
      const hint = actualHint(cardId);
      expect(hint.effects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "base_link",
            timing: "trace_window",
          }),
          expect.objectContaining({
            kind: "link",
            timing: "trace_window",
            amount: 1,
          }),
        ]),
      );
      expect(hint.functionSignals).toEqual(
        expect.arrayContaining(["trace.base_link", "trace.link_boost"]),
      );
    }
  });

  it("emits typed target skeletons for SMC and Mystery Box without inventing them elsewhere", () => {
    const smc = actualHint(271);
    const mysteryBox = actualHint(255);

    expect(smc.targetProfiles).toContainEqual(
      expect.objectContaining({
        kind: "search_install_target",
        timing: "activated_ability",
        targetType: "program",
      }),
    );
    expect(mysteryBox.targetProfiles).toContainEqual({
      zone: "stack_top",
      targetCardType: "program",
      lookCount: 5,
      showToOpponent: true,
      shuffleAfter: true,
    });
    expect(smc.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "search",
          scope: "stack",
          target: "program",
        }),
        expect.objectContaining({
          kind: "install",
          scope: "installed_card",
          target: "program",
        }),
      ]),
    );
    expect(mysteryBox.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "topdeck_info",
          scope: "stack",
          target: "look_top_stack",
          amount: 5,
        }),
        expect.objectContaining({
          kind: "search",
          scope: "stack",
          target: "top_stack_matching_card",
          amount: 5,
        }),
        expect.objectContaining({
          kind: "install",
          scope: "installed_card",
          target: "program",
          amount: 1,
        }),
      ]),
    );

    const noTarget = syntheticHint({
      abilities: [activated([{ kind: "search_stack_install_like" }])],
    });
    expect(noTarget.targetProfiles).toBeUndefined();
    expect(noTarget.effects ?? []).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "search" }),
        expect.objectContaining({ kind: "install" }),
      ]),
    );
  });

  it("compiles Reflector's single any-of matcher without duplicating coverage", () => {
    expect(actualHint(267).breakerProfile).toMatchObject({
      coverage: ["unknown_special"],
      breakCost: 0,
      maxSubroutinesPerBreak: 1,
    });
  });

  it("retains runner self-trash semantics when trashing is an ability cost", () => {
    expect(actualHint(271)).toMatchObject({
      effects: expect.arrayContaining([
        expect.objectContaining({
          kind: "program_trash",
          timing: "during_run",
          target: "source.trash",
        }),
      ]),
      functionSignals: expect.arrayContaining(["risk.self_trash"]),
    });
  });

  it("keeps scored agenda placement and rez-support choices on their actual target dimensions", () => {
    const hintFor = (cardId: CardDefinitionId) => {
      const entry = listPlanningCardsWithFacts().find(
        (candidate) => candidate.facts.id === cardId,
      );
      if (!entry) throw new Error(`missing_test_card:${cardId}`);
      return deriveCardSpecAiHint(entry);
    };

    expect(hintFor(428).targetProfiles).toContainEqual(
      expect.objectContaining({
        kind: "install_target",
        timing: "on_score",
        targetType: "server",
        purpose: "choose_server_for_revealed_ice_install",
      }),
    );
    expect(hintFor(431).targetProfiles).toContainEqual(
      expect.objectContaining({
        kind: "use_target",
        timing: "corp_rez_window",
        targetType: "installed_ice",
        purpose: "rez_support_visible_installed_ice",
        requiredSubtypes: ["wall"],
      }),
    );
  });

  it("does not invent a target choice for a fort already bound by the successful run", () => {
    const entry = targetAnnotatedEntry(238);

    expect(deriveCardSpecAiHint(entry).targetProfiles).toBeUndefined();
  });

  it("projects Data Crèche as a successful-run bonus run without grip-reset semantics", () => {
    const hint = actualHint(335);

    expect(hint).toMatchObject({
      roles: expect.arrayContaining(["run_support"]),
      effects: expect.arrayContaining([
        expect.objectContaining({
          kind: "future_run_effect",
          timing: "after_successful_run",
          target: "make_run",
        }),
      ]),
      functionSignals: expect.arrayContaining(["run.make_run"]),
      requiredMechanics: expect.arrayContaining([
        "successful_run_trigger",
        "make_run",
      ]),
    });
    expect(hint.roles).not.toContain("remote_support");
    expect(hint.functionSignals).not.toContain("run.successful_run_grip_reset");
    expect(hint.tacticSignals ?? []).not.toContain(
      "run.successful_run_grip_reset",
    );
    expect(hint.requiredMechanics).not.toEqual(
      expect.arrayContaining(["shuffle_grip_into_stack", "draw_cards"]),
    );
    expect(hint.riskTags).not.toContain("hidden_zone");
  });

  it("compiles all Originalset target preferences through exact typed owner unions", () => {
    const entries = listPlanningCardsWithFacts().filter(
      (entry) =>
        ORIGINALSET_V1_CARD_IDS.includes(entry.facts.id) &&
        ((entry.planning.planningAnnotations?.card?.some(
          (annotation) => annotation.kind === "target_preference",
        ) ??
          false) ||
          (entry.planning.planningAnnotations?.capabilities?.some(
            (capability) =>
              capability.annotations.some(
                (annotation) => annotation.kind === "target_preference",
              ),
          ) ??
            false)),
    );
    expect(
      entries.reduce(
        (count, entry) =>
          count +
          (entry.planning.planningAnnotations?.card?.filter(
            (annotation) => annotation.kind === "target_preference",
          ).length ?? 0) +
          (entry.planning.planningAnnotations?.capabilities
            ?.flatMap((capability) => capability.annotations)
            .filter((annotation) => annotation.kind === "target_preference")
            .length ?? 0),
        0,
      ),
    ).toBe(74);
    for (const entry of entries)
      expect(() =>
        deriveCardSpecAiHint(targetAnnotatedEntry(entry.facts.id)),
      ).not.toThrow();

    const witnesses = [
      [
        258,
        {
          timing: "after_successful_run",
          targetType: "installed_ice",
          serverScope: "source_fort",
        },
      ],
      [
        287,
        {
          kind: "install_target",
          timing: "paid_action",
          targetType: "program",
        },
      ],
      [
        289,
        { kind: "use_target", timing: "on_play", targetType: "installed_ice" },
      ],
      [312, { kind: "use_target", timing: "on_play", targetType: "card" }],
      [
        343,
        {
          kind: "replacement_target",
          timing: "replacement_window",
          targetType: "program",
        },
      ],
      [501, { kind: "install_target", timing: "on_play", targetType: "card" }],
      [
        506,
        { kind: "use_target", timing: "on_play", targetType: "ice_position" },
      ],
      [510, { kind: "use_target", timing: "on_play", targetType: "card" }],
      [
        528,
        {
          kind: "use_target",
          timing: "activated_ability",
          targetType: "card",
        },
      ],
    ] as const;
    for (const [cardId, expected] of witnesses)
      expect(
        deriveCardSpecAiHint(targetAnnotatedEntry(cardId)).targetProfiles,
      ).toContainEqual(expect.objectContaining(expected));

    expect(
      deriveCardSpecAiHint(targetAnnotatedEntry(258)).targetProfiles?.filter(
        (profile) => "schemaVersion" in profile,
      ),
    ).toHaveLength(1);
    expect(
      deriveCardSpecAiHint(targetAnnotatedEntry(256)).targetProfiles,
    ).toBeUndefined();
  });

  it("rejects near-matching target families without the exact typed owner kind", () => {
    const forged = (
      cardId: CardDefinitionId,
      engine: Record<string, unknown>,
    ) => {
      const entry = targetAnnotatedEntry(cardId);
      return () =>
        deriveCardSpecAiHint({
          ...entry,
          planning: {
            ...entry.planning,
            engine: { ...entry.planning.engine, ...engine },
          },
        } as never);
    };

    expect(
      forged(134, {
        abilities: [
          {
            ...targetAnnotatedEntry(134).planning.engine.abilities?.[0],
            effects: [{ kind: "trash_own_rezzed_ice_for_credits_like" }],
          },
        ],
      })().targetProfiles,
    ).toBeUndefined();
    expect(
      forged(287, {
        restrictedHostedCreditSource: {
          ...targetAnnotatedEntry(287).planning.engine
            .restrictedHostedCreditSource,
          usableFor: ["play_events"],
        },
      }),
    ).toThrow("card_spec_target_preference_without_supported_mechanical_owner");
    expect(
      forged(258, {
        virusCounter: {
          ...targetAnnotatedEntry(258).planning.engine.virusCounter,
          addOnSuccessfulRun: {
            server: "any",
            counterScope: { kind: "source_card" },
            amount: 1,
            visibility: "public",
          },
        },
      }),
    ).toThrow("card_spec_unknown_virus_counter_target_profile_server");
    expect(
      forged(528, {
        corpUtility: { kind: "encounter_tag", visibility: "public" },
      }),
    ).toThrow("card_spec_target_preference_without_supported_mechanical_owner");
  });

  it("projects static play, install, memory, and rez facts", () => {
    const runner = syntheticHint(
      {
        characteristics: {
          ...listPlanningCardsWithFacts()[0]!.planning.engine.characteristics,
          numeric: {
            ...listPlanningCardsWithFacts()[0]!.planning.engine.characteristics
              .numeric,
            installCost: 3,
            memoryCost: 2,
          },
        },
      },
      { side: "runner", type: "program" },
    );
    expect(runner.costProfile).toMatchObject({
      clicks: 1,
      credits: 3,
      memory: 2,
    });

    const operation = syntheticHint(
      {
        characteristics: {
          ...listPlanningCardsWithFacts()[0]!.planning.engine.characteristics,
          playCost: { kind: "fixed", credits: 4 },
        },
      },
      { side: "corp", type: "operation" },
    );
    expect(operation.costProfile).toMatchObject({ clicks: 1, credits: 4 });

    const ice = syntheticHint(
      {
        characteristics: {
          ...listPlanningCardsWithFacts()[0]!.planning.engine.characteristics,
          numeric: {
            ...listPlanningCardsWithFacts()[0]!.planning.engine.characteristics
              .numeric,
            rezCost: 6,
          },
        },
      },
      { side: "corp", type: "ice" },
    );
    expect(ice.costProfile).toMatchObject({ credits: 6 });
  });

  it("projects generic effects, conditions, and target shape without inventing preferences", () => {
    const hint = syntheticHint({
      abilities: [
        {
          ...activated([
            {
              kind: "look_top_stack_take_matching",
              count: 4,
              allowedTypes: ["program"],
              costPerTaken: 1,
              revealTakenToCorp: true,
              shuffleRemainder: true,
              visibility: "hidden_info_barrier",
            },
            {
              kind: "move_top_trash_to_grip",
              recipient: "runner",
              visibility: "hidden_info_barrier",
            },
          ]),
          condition: { kind: "runner_is_tagged" },
        },
      ],
    });

    expect(hint.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "topdeck_info",
          target: "look_top_stack",
          amount: 4,
        }),
        expect.objectContaining({
          kind: "card_recovery",
          target: "move_top_trash_to_grip",
        }),
      ]),
    );
    expect(hint.conditions).toContainEqual({ kind: "requires_runner_tagged" });
    expect(hint.targetProfiles).toContainEqual({
      zone: "stack_top",
      targetCardType: "program",
      lookCount: 4,
      costPerTaken: 1,
      showToOpponent: true,
      shuffleAfter: true,
    });
    expect(
      hint.targetProfiles?.some((profile) => "preferences" in profile),
    ).toBe(false);
  });

  it("projects trace outcomes and link windows from their exact typed unions", () => {
    const hint = syntheticHint({
      abilities: [
        activated([
          {
            kind: "trace",
            traceLimit: 5,
            onSuccess: [
              {
                kind: "add_tags",
                recipient: "runner",
                amount: 2,
                visibility: "public",
              },
              { kind: "end_run", visibility: "public" },
              {
                kind: "runner_run_lock_until_action_paid",
                amount: 3,
                visibility: "public",
              },
              {
                kind: "preventable_damage",
                recipient: "runner",
                damageType: "net",
                amount: 4,
                visibility: "public",
              },
              {
                kind: "add_counter",
                recipient: "runner",
                counterType: "baskerville",
                amount: 1,
                visibility: "public",
              },
            ],
            visibility: "public",
          },
          { kind: "use_base_link", baseLink: 2, visibility: "public" },
          { kind: "increase_trace_link", amount: 3, visibility: "public" },
        ]),
      ],
    });
    expect(hint.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "trace", target: "trace.source" }),
        expect.objectContaining({ kind: "tag_source", amount: 2 }),
        expect.objectContaining({ kind: "etr" }),
        expect.objectContaining({ kind: "run_lock", amount: 3 }),
        expect.objectContaining({
          kind: "damage",
          resource: "net_damage",
          amount: 4,
        }),
        expect.objectContaining({
          kind: "persistent_counter_effect",
          amount: 1,
        }),
        expect.objectContaining({ kind: "base_link", amount: 2 }),
        expect.objectContaining({ kind: "link", amount: 3 }),
      ]),
    );
    expect(hint.conditions).toEqual(
      expect.arrayContaining([
        { kind: "requires_trace_attempt" },
        { kind: "requires_trace_success" },
      ]),
    );
  });

  it("projects make-run supplements, hosted-credit ownership, virus, and draw tax", () => {
    const hint = syntheticHint({
      abilities: [
        activated([
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            bypassFirstIce: true,
            runTemporaryCredits: {
              side: "runner",
              amount: 4,
              usableFor: "any_runner_cost_during_this_run",
              returnUnusedAtRunEnd: true,
            },
            successfulRunRunnerCreditGain: 3,
            afterRunCompletedUnpreventableCoreDamage: 1,
            visibility: "public",
          },
          {
            kind: "add_hosted_credits",
            target: "source",
            amount: 2,
            visibility: "public",
          },
        ]),
      ],
      virusCounter: {
        counterKind: "boardwalk",
        addOnSuccessfulRun: {
          server: "any",
          counterScope: { kind: "source_card" },
          amount: 1,
          visibility: "public",
        },
      },
      remainingReplacementLongtail: {
        kind: "runner_draw_tax_tag",
        avoidTagCost: 1,
        visibility: "public",
      },
    });
    expect(hint.functionSignals).toEqual(
      expect.arrayContaining([
        "run.make_run",
        "run.bypass_first_ice",
        "economy.run_credits",
        "risk.self_damage",
        "virus.counter_gain_on_successful_run",
        "virus.corp_purgeable_counter",
        "draw.runner_tax",
      ]),
    );
    expect(hint.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "future_run_effect",
          target: "make_run",
        }),
        expect.objectContaining({
          kind: "counter_economy",
          scope: "runner",
          timing: "action",
        }),
        expect.objectContaining({
          kind: "persistent_counter_effect",
          timing: "successful_run",
        }),
        expect.objectContaining({
          kind: "tag_source",
          target: "runner_draw_tax_tag",
        }),
      ]),
    );
    expect(hint.targetProfiles).toContainEqual(
      expect.objectContaining({
        targetType: "server",
        purpose: "make_run:synthetic_typed_capability",
      }),
    );
  });

  it("keeps scored-agenda and printed lock semantics kind-specific", () => {
    const scored = syntheticHint(
      {
        scoredAgenda: {
          kind: "gain_credits_on_score",
          recipient: "corp",
          amount: 7,
          visibility: "public",
        },
      },
      { side: "corp", type: "agenda" },
    );
    expect(scored.effects).toContainEqual(
      expect.objectContaining({
        kind: "economy",
        timing: "when_scored",
        target: "score.credit_gain",
        amount: 7,
      }),
    );
    expect(scored.functionSignals).not.toContain("score.remote_fort_creation");

    const ice = syntheticHint(
      {
        printedSubroutines: [
          {
            kind: "prohibit_break_and_jack_out_next_ice",
            text: "*Runner cannot break any subroutines of the next piece of ice encountered during the run, and cannot jack out until after that encounter.",
          },
          {
            kind: "runner_run_lock_actions",
            amount: 2,
            text: "synthetic",
          },
        ],
      },
      { side: "corp", type: "ice" },
    );
    expect(ice.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "future_encounter_effect",
          target: "corp_ice.next_ice_break_lock",
        }),
        expect.objectContaining({
          kind: "no_jack_out",
          target: "corp_ice.next_ice_jack_out_lock",
        }),
        expect.objectContaining({ kind: "run_lock", amount: 2 }),
      ]),
    );
  });

  it("does not infer typed signals from forged near-match kinds", () => {
    const hint = syntheticHint({
      abilities: [
        {
          ...activated([
            { kind: "gain_credits_like", amount: 99, recipient: "runner" },
            { kind: "make_running", bypassFirstIce: true },
            { kind: "use_base_link_like", baseLink: 7 },
          ]),
          condition: { kind: "runner_is_tagged_like" },
        },
      ],
      scoredAgenda: { kind: "gain_credits_on_score_like", amount: 12 },
    });
    expect(hint.functionSignals).not.toContain("economy.burst_credit");
    expect(hint.functionSignals).not.toContain("run.bypass_first_ice");
    expect(hint.functionSignals).not.toContain("trace.base_link");
    expect(hint.functionSignals).not.toContain(
      "virus.counter_gain_on_successful_run",
    );
    expect(hint.functionSignals).not.toContain("score.credit_gain");
    expect(hint.conditions).not.toContainEqual({
      kind: "requires_runner_tagged",
    });
    expect(hint.effects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ amount: 99 }),
        expect.objectContaining({ target: "bypass_first_ice" }),
      ]),
    );

    expect(() =>
      syntheticHint({
        virusCounterLike: {
          addOnSuccessfulRun: { target: "source", amount: 9 },
        },
      }),
    ).toThrow("card_spec_hint_unsupported_family: virusCounterLike");
  });

  it("does not infer static prices from lookalike characteristic fields", () => {
    const hint = syntheticHint(
      {
        characteristics: {
          ...listPlanningCardsWithFacts()[0]!.planning.engine.characteristics,
          numeric: {
            ...listPlanningCardsWithFacts()[0]!.planning.engine.characteristics
              .numeric,
            installCost: null,
            memoryCost: null,
            installationCost: 99,
            mu: 8,
          },
        },
      },
      { side: "runner", type: "program" },
    );

    expect(hint.costProfile).toEqual({ clicks: 1 });
  });

  it("binds Batch 12 target semantics to the real choice owners", () => {
    const tesseract = deriveCardSpecAiHint(targetAnnotatedEntry(582));
    expect(tesseract.targetProfiles).toContainEqual(
      expect.objectContaining({
        purpose: "add_etr_subroutine_to_fort_ice",
        kind: "install_target",
        timing: "on_install",
        targetType: "server",
        hiddenInfoPolicy: "public_or_controller_known_only",
      }),
    );
    expect(tesseract.targetProfiles).toContainEqual(
      expect.objectContaining({
        purpose: "rez_support_visible_installed_ice",
        kind: "use_target",
        timing: "corp_rez_window",
        targetType: "installed_ice",
        serverScope: "source_fort",
      }),
    );

    const syd = deriveCardSpecAiHint(targetAnnotatedEntry(134));
    expect(syd.targetProfiles).toContainEqual(
      expect.objectContaining({
        purpose: "trash_rezzed_ice_for_credit_cashout",
        kind: "use_target",
        timing: "activated_ability",
        targetType: "installed_ice",
        hiddenInfoPolicy: "public_or_controller_known_only",
      }),
    );

    expect(
      deriveCardSpecAiHint(targetAnnotatedEntry(42)).targetProfiles,
    ).toBeUndefined();
    expect(
      deriveCardSpecAiHint(targetAnnotatedEntry(244)).targetProfiles,
    ).toBeUndefined();
  });

  it("derives Batch 12 trace outcomes and rez discounts without false tax semantics", () => {
    const chihuahua = actualHint(72);
    expect(chihuahua.functionSignals).toEqual(
      expect.arrayContaining([
        "corp_ice.trace_source",
        "trace.source",
        "corp_ice.damage_source",
        "corp_ice.net_damage",
        "damage.payoff",
      ]),
    );
    expect(chihuahua.functionSignals).not.toContain("tax.runner_persistent");

    const skalderviken = actualHint(553);
    expect(skalderviken.functionSignals).toContain("economy.rez_discount");
    expect(skalderviken.tacticSignals).toContain("ice.corp_rez_discount");
    expect(skalderviken.tacticSignals).not.toContain("tax.ice");

    const dataRaven = actualHint(448);
    expect(dataRaven.functionSignals).toEqual(
      expect.arrayContaining([
        "corp_ice.tag_source",
        "tag.source",
        "tax.runner_persistent",
      ]),
    );
  });

  it("keeps Batch 12 strategy ownership proportional to each card", () => {
    const fullHint = (cardId: CardDefinitionId) => {
      const entry = listPlanningCardsWithFacts().find(
        (candidate) => candidate.facts.id === cardId,
      );
      if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
      return deriveCardSpecAiHint(entry);
    };

    expect(fullHint(66).strategyAnchors).toEqual(["corp.overadvance_value"]);
    expect(fullHint(43).strategyAnchors).toEqual(["runner.interface_closeout"]);
    expect(fullHint(293).strategyAnchors).toEqual([
      "runner.interface_closeout",
    ]);
    expect(fullHint(579).strategyAnchors).toBeUndefined();
    expect(fullHint(317).planRoles).toContain("hq_credit_denial");
    expect(fullHint(354).planRoles).not.toContain("build_rig");
    expect(fullHint(244).planRoles).toContain("information_tool");
    expect(fullHint(134).strategyAnchors).toBeUndefined();
  });

  it("keeps Batch 14 choices on their actual target and information boundary", () => {
    const fullHint = (cardId: CardDefinitionId) => {
      const entry = listPlanningCardsWithFacts().find(
        (candidate) => candidate.facts.id === cardId,
      );
      if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
      return deriveCardSpecAiHint(entry);
    };

    expect(fullHint(238).targetProfiles).toBeUndefined();
    expect(fullHint(143).targetProfiles).toBeUndefined();

    expect(fullHint(213).targetProfiles).toContainEqual(
      expect.objectContaining({
        kind: "hosted_install_target",
        targetType: "program",
        hiddenInfoPolicy: "public_or_controller_known_only",
      }),
    );
    expect(fullHint(311).targetProfiles).toContainEqual(
      expect.objectContaining({
        kind: "use_target",
        timing: "on_play",
        targetType: "card",
        hiddenInfoPolicy: "public_or_controller_known_only",
      }),
    );

    for (const cardId of [102, 91])
      expect(fullHint(cardId).targetProfiles).toContainEqual(
        expect.objectContaining({
          purpose: "move_mobile_ice_within_current_fort",
          targetType: "ice_position",
          hiddenInfoPolicy: "public_or_controller_known_only",
          preferences: expect.not.arrayContaining([
            "protects_agenda_remote",
            "protects_central_access_pressure",
          ]),
        }),
      );

    const projectConsultants = fullHint(512);
    expect(projectConsultants.targetProfiles).toContainEqual(
      expect.objectContaining({
        purpose: "advance_high_value_corp_card_distribution",
        targetType: "card",
        hiddenInfoPolicy: "public_or_controller_known_only",
      }),
    );
    expect(projectConsultants.actionPlanOwnerBindings).toContainEqual({
      capabilityKey: "abilities_on_play_distribute_advancement_counters",
      owner: "corp.score_agenda",
    });

    for (const [cardId, purpose] of [
      [127, "replace_installed_fort_cards_from_hq"],
      [501, "install_best_legal_target"],
      [129, "remove_advancement_counters_for_temporary_credits"],
      [186, "install_best_program_for_current_rig_need_or_encounter"],
    ] as const) {
      const profile = fullHint(cardId).targetProfiles?.find(
        (candidate) => "purpose" in candidate && candidate.purpose === purpose,
      );
      expect(profile).toBeDefined();
      expect(
        profile !== undefined && "avoid" in profile ? profile.avoid : [],
      ).not.toContain("hidden_info_dependent_choice");
    }

    expect(
      fullHint(186).actionCapabilitySemantics?.find(
        (semantics) => semantics.capabilityKey === "search_install_program",
      )?.effects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "install",
        target: "program",
        installCost: "normal",
      }),
    );
  });

  it("keeps Batch 14 roles, restricted resources, and liabilities mechanically exact", () => {
    const fullHint = (cardId: CardDefinitionId) => {
      const entry = listPlanningCardsWithFacts().find(
        (candidate) => candidate.facts.id === cardId,
      );
      if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
      return deriveCardSpecAiHint(entry);
    };

    const weefle = fullHint(185);
    expect(weefle.planRoles).toContain("safe_probe_run");
    expect(weefle.planRoles).not.toContain("pressure_rnd");
    expect(weefle.functionSignals).toContain("defense.run_damage_prevention");
    expect(weefle.effects).toContainEqual(
      expect.objectContaining({
        kind: "damage_prevention",
        target: "run.damage_prevention_pool",
        amount: 7,
      }),
    );

    const totalGenetic = fullHint(328);
    expect(totalGenetic.planRoles).toContain("recover_from_tags");
    expect(totalGenetic.functionSignals).toEqual(
      expect.arrayContaining([
        "tag.removal",
        "defense.tag_prevention",
        "defense.next_tag_prevention",
      ]),
    );
    expect(totalGenetic.effects).toContainEqual(
      expect.objectContaining({
        kind: "tag_prevention",
        target: "avoid_next_tag",
        amount: 1,
      }),
    );

    const marionette = fullHint(87);
    expect(marionette.strategyAnchors).toBeUndefined();
    expect(marionette.functionSignals).toContain(
      "corp_ice.self_bounce_or_maintenance_drawback",
    );
    expect(marionette.riskTags).toContain("self_bounce_or_maintenance_cost");
    expect(marionette.riskTags).not.toContain("start_run_reposition");

    const loan = fullHint(380);
    expect(loan.riskTags).toContain("loss_condition");
    expect(loan.functionSignals).toEqual(
      expect.arrayContaining([
        "risk.debt_loss_condition",
        "risk.lose_game_debt",
      ]),
    );

    const omniscience = fullHint(545);
    expect(omniscience.actionStrategySupportPairs).toContainEqual(
      expect.objectContaining({
        role: "enabler",
        evidence: ["tactic_signal_anchor:tag.additional_source"],
      }),
    );
    expect(omniscience.actionStrategySupportPairs).not.toContainEqual(
      expect.objectContaining({
        evidence: ["tactic_signal_anchor:tag.source"],
      }),
    );

    const falseEcho = fullHint(238);
    expect(falseEcho.planRoles).toContain("tax_corp_rez");
    expect(falseEcho.functionSignals).toEqual(
      expect.arrayContaining([
        "economy.corp_credit_denial",
        "ice.force_rez",
        "info.ice_recon",
      ]),
    );
    expect(falseEcho.effects).toContainEqual(
      expect.objectContaining({
        kind: "rez",
        target: "force_rez_bound_fort_ice_outermost_inward",
      }),
    );

    const governmentContract = fullHint(117);
    expect(governmentContract.strategyAnchors).toEqual([
      "corp.economy_rez_reserve",
    ]);
    expect(governmentContract.effects).toContainEqual(
      expect.objectContaining({
        kind: "finite_economy_pool",
        target: "economy.corp_install_rez_credit",
        economyMode: "restricted_credit",
        amount: 3,
      }),
    );

    const leland = fullHint(379);
    expect(leland.planRoles).toEqual(
      expect.arrayContaining(["survive_meat_damage", "avoid_tags"]),
    );
    expect(leland.functionSignals).toContain("defense.meat_damage_prevention");
    expect(leland.functionSignals).not.toContain(
      "defense.brain_damage_prevention",
    );

    const chiba = fullHint(191);
    expect(chiba.planRoles).toContain("emergency_payment");
    expect(chiba.effects).toContainEqual(
      expect.objectContaining({ timing: "payment_window", amount: 4 }),
    );

    const armageddon = fullHint(136);
    expect(armageddon.planRoles).toContain("pressure_rnd");
    expect(armageddon.functionSignals).toEqual(
      expect.arrayContaining([
        "access.rnd_replacement",
        "virus.doom_counter",
        "install.corp_random_trash",
        "risk.random_outcome",
      ]),
    );
    expect(armageddon.effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "access_replacement",
          target: "virus.doom_counter",
        }),
        expect.objectContaining({
          kind: "persistent_counter_effect",
          target: "install.corp_random_trash",
        }),
      ]),
    );

    const trode = fullHint(344);
    expect(trode.planRoles).toContain("survive_net_damage");
    expect(trode.functionSignals).toEqual(
      expect.arrayContaining([
        "defense.net_damage_prevention",
        "run.break_cost_penalty",
        "subroutine.ap_ignore_non_trace_or_net_damage",
      ]),
    );

    for (const cardId of [102, 91, 17, 143, 129])
      expect(fullHint(cardId).strategyAnchors).toBeUndefined();
  });

  it("keeps Batch 15 choices on their mechanical owner and information boundary", () => {
    const fullHint = (cardId: CardDefinitionId) => {
      const entry = listPlanningCardsWithFacts().find(
        (candidate) => candidate.facts.id === cardId,
      );
      if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
      return deriveCardSpecAiHint(entry);
    };

    expect(fullHint(195).targetProfiles).toBeUndefined();
    expect(fullHint(292).targetProfiles).toContainEqual(
      expect.objectContaining({
        purpose: "successful_hq_run_rezzed_ice_trash",
        targetType: "installed_ice",
        hiddenInfoPolicy: "visible_or_known_only",
      }),
    );

    for (const cardId of [504, 516]) {
      const hint = fullHint(cardId);
      expect(hint.targetProfiles).toContainEqual(
        expect.objectContaining({
          purpose: "advance_high_value_corp_card_distribution",
          targetType: "card",
          hiddenInfoPolicy: "public_or_controller_known_only",
        }),
      );
      expect(hint.actionPlanOwnerBindings).toContainEqual({
        capabilityKey: "abilities_on_play_distribute_advancement_counters",
        owner: "corp.score_agenda",
      });
    }

    expect(fullHint(559).actionPlanOwnerBindings).toContainEqual({
      capabilityKey: "abilities_activated_corp_main_move_advancement_counters",
      owner: "corp.score_agenda",
    });
    for (const cardId of [527, 511])
      expect(fullHint(cardId).targetProfiles).toContainEqual(
        expect.objectContaining({
          targetType: "card",
          hiddenInfoPolicy: expect.not.stringContaining("hidden"),
        }),
      );
  });

  it("projects Batch 15 run exchanges, liabilities, and breaker side effects generically", () => {
    const fullHint = (cardId: CardDefinitionId) => {
      const entry = listPlanningCardsWithFacts().find(
        (candidate) => candidate.facts.id === cardId,
      );
      if (entry === undefined) throw new Error(`missing_test_card:${cardId}`);
      return deriveCardSpecAiHint(entry);
    };

    const submarine = actualHint(394);
    expect(submarine.functionSignals).toEqual(
      expect.arrayContaining([
        "run.ends_run_after_effect",
        "trace.ends_run_after_encounter",
      ]),
    );
    expect(submarine.riskTags).toContain("run_ends_after_encounter");
    expect(submarine.effects).toContainEqual(
      expect.objectContaining({
        kind: "delayed_penalty",
        target: "run.ends_after_current_encounter",
      }),
    );

    const nevinyrral = fullHint(543);
    expect(nevinyrral.planRoles).toContain("corp_action_tempo");
    expect(nevinyrral.riskTags).toContain("loss_condition");
    expect(nevinyrral.functionSignals).toEqual(
      expect.arrayContaining([
        "action.corp_repeatable_extra_action",
        "risk.loss_condition",
      ]),
    );

    const deathFromAbove = fullHint(195);
    expect(deathFromAbove.tacticSignals ?? []).not.toContain(
      "corp.remote_protection",
    );
    expect(deathFromAbove.strategyAnchors).toEqual(["runner.remote_trash"]);
    expect(deathFromAbove.functionSignals).toEqual(
      expect.arrayContaining([
        "access.remote_root_wipe",
        "run.remote_sabotage",
      ]),
    );
    expect(deathFromAbove.effects).toContainEqual(
      expect.objectContaining({
        kind: "access_replacement",
        target: "remote.root_wipe",
      }),
    );

    const blink = fullHint(219);
    expect(blink.planRoles).not.toContain("safe_probe_run");
    expect(blink.roles).not.toContain("self_trash");
    expect(blink.functionSignals).not.toContain("breaker.self_trash_risk");
    expect(blink.functionSignals).toEqual(
      expect.arrayContaining([
        "breaker.random_failure",
        "risk.random_outcome",
        "risk.runner_net_damage",
      ]),
    );
    expect(blink.riskTags).toEqual(
      expect.arrayContaining(["random_outcome", "net_damage"]),
    );

    const bulldozer = fullHint(140);
    expect(bulldozer.riskTags).toContain("stealth_loss");
    expect(bulldozer.functionSignals).toEqual(
      expect.arrayContaining([
        "breaker.stealth_payment_loss",
        "breaker.next_sentry_free_break",
      ]),
    );
    expect(bulldozer.effects).toContainEqual(
      expect.objectContaining({
        kind: "future_encounter_effect",
        target: "breaker.next_sentry_free_break",
      }),
    );
  });
});

it("carries independent spare type, action price and memory bonus through the shared semantic profile", () => {
  for (const target of ["hardware", "program"] as const)
    for (const actions of [1, 2])
      for (const memoryBonus of [1, 3]) {
        const hint = syntheticHint(
          {
            runnerSparePartMemory: {
              capabilityKey: "heap_spare_part_memory",
              addressability: ["plan", "action", "quote", "debug"],
              timing: "owner_main_outside_run",
              fromZone: "heap",
              target,
              capacity: 1,
              actions,
              memoryBonus,
              onSourceLeave: "return_to_heap",
              visibility: "public",
            },
          },
          { type: "hardware" },
        );
        expect(runnerSparePartMemoryProfile(hint)).toEqual({
          capabilityKey: "heap_spare_part_memory",
          target,
          actions,
          memoryBonus,
        });
      }
});
