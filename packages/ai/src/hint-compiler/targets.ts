import type {
  listPlanningCardsWithFacts,
  PlanningInterpretation,
} from "@netgrid/cards/planning";
import type { AiCardHint } from "../ai-hint-contracts";
import {
  usesClosedExtendedMechanicalProfile,
  isSelfOnlyIceStrengthModifier,
} from "./mechanics";
import { closedPlanningValues } from "./values";
import {
  KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
  KNOWN_HINT_TARGET_PROFILE_AVOIDS,
} from "../hint-ontology";

export function deriveTargetProfiles(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): NonNullable<AiCardHint["targetProfiles"]> {
  const preferences =
    entry.planning.planningAnnotations?.card?.filter(
      (annotation) => annotation.kind === "target_preference",
    ) ?? [];
  const preference = preferences[0];
  const exposesInstalledCards =
    entry.planning.engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "expose_installed_cards",
      ),
    ) === true;
  if (preferences.length > 0 && exposesInstalledCards)
    return preferences.flatMap((targetPreference) => {
      const serverProfile = deriveClosedExtendedTargetProfile(
        entry,
        targetPreference,
      );
      return [
        { ...serverProfile, hiddenInfoPolicy: "legal_targets_only" as const },
        {
          ...serverProfile,
          purpose: `${targetPreference.purpose}_card_selection`,
          targetType: "card" as const,
          hiddenInfoPolicy: "legal_targets_only" as const,
        },
      ];
    });
  if (
    preferences.length > 0 &&
    (usesClosedExtendedMechanicalProfile(entry) ||
      hasCorpMainTraceTagAssetPlacementOwner(entry) ||
      hasClosedTargetPreferenceOwner(entry.planning.engine))
  )
    return preferences.map((targetPreference) =>
      deriveClosedExtendedTargetProfile(entry, targetPreference),
    );
  const positionalStrengthProfiles =
    entry.planning.engine.modifiers?.flatMap(
      (modifier): NonNullable<AiCardHint["targetProfiles"]> =>
        modifier.kind === "ice_strength" &&
        entry.facts.side === "corp" &&
        !isSelfOnlyIceStrengthModifier(modifier) &&
        modifier.appliesTo.position !== undefined
          ? [
              {
                schemaVersion: "target-profile-v1",
                kind: "use_target",
                timing: "corp_rez_window",
                targetType: "installed_ice",
                purpose: "rez_support_visible_installed_ice",
                hiddenInfoPolicy: "legal_targets_only",
                installedIcePosition: modifier.appliesTo.position,
                ...(modifier.appliesTo.subtype
                  ? { requiredSubtypes: [modifier.appliesTo.subtype] }
                  : {}),
                serverScope: modifier.appliesTo.sameServerAsSource
                  ? "source_fort"
                  : "any_visible_server",
                ...(modifier.appliesTo.sameServerAsSource
                  ? {
                      activeRunConstraint: "same_fort_upcoming_ice_when_active",
                    }
                  : {}),
              },
            ]
          : [],
    ) ?? [];
  if (positionalStrengthProfiles.length) return positionalStrengthProfiles;
  const requiredSubtype = entry.planning.engine.modifiers?.flatMap(
    (modifier) =>
      (modifier.kind === "rez_cost" || modifier.kind === "ice_strength") &&
      !isSelfOnlyIceStrengthModifier(modifier) &&
      modifier.appliesTo.subtype !== undefined
        ? [modifier.appliesTo.subtype]
        : [],
  )[0];
  const sameFortAdditionalSubroutine =
    entry.planning.engine.modifiers?.some(
      (modifier) =>
        modifier.kind === "additional_subroutine" &&
        modifier.appliesTo.cardType === "ice" &&
        modifier.appliesTo.sameServerAsSource === true,
    ) === true;
  // This describes an already-bound rez decision. The scope comes directly
  // from a closed mechanical modifier, so the defense plan need not recreate
  // card-specific target semantics from labels or rules text.
  const modifierRezSupportProfiles: NonNullable<AiCardHint["targetProfiles"]> =
    [
      ...(requiredSubtype === undefined
        ? []
        : [
            {
              schemaVersion: "target-profile-v1" as const,
              kind: "use_target" as const,
              timing: "corp_rez_window" as const,
              targetType: "installed_ice" as const,
              purpose: "rez_support_visible_installed_ice",
              preferences: [],
              avoid: [
                "hidden_info_dependent_choice",
              ] as Array<"hidden_info_dependent_choice">,
              hiddenInfoPolicy: "legal_targets_only" as const,
              requiredSubtypes: [requiredSubtype],
              serverScope: "any_visible_server" as const,
            },
          ]),
      ...(sameFortAdditionalSubroutine
        ? [
            {
              schemaVersion: "target-profile-v1" as const,
              kind: "use_target" as const,
              timing: "corp_rez_window" as const,
              targetType: "installed_ice" as const,
              purpose: "rez_support_visible_installed_ice",
              preferences: [],
              avoid: [
                "hidden_info_dependent_choice",
              ] as Array<"hidden_info_dependent_choice">,
              hiddenInfoPolicy: "legal_targets_only" as const,
              serverScope: "source_fort" as const,
              activeRunConstraint:
                "same_fort_upcoming_ice_when_active" as const,
            },
          ]
        : []),
    ];
  if (preference?.kind === "target_preference" && sameFortAdditionalSubroutine)
    return [
      {
        schemaVersion: "target-profile-v1",
        kind: "install_target",
        timing: "on_install",
        targetType: "server",
        purpose: preference.purpose,
        ...(preference.preferences === undefined
          ? {}
          : {
              preferences: closedPlanningValues(
                preference.preferences,
                KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                "target_preference",
              ),
            }),
        ...(preference.avoid === undefined
          ? {}
          : {
              avoid: closedPlanningValues(
                preference.avoid,
                KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                "target_avoid",
              ),
            }),
        hiddenInfoPolicy: "public_or_controller_known_only",
      },
      ...modifierRezSupportProfiles,
    ];
  if (preference?.kind === "target_preference" && requiredSubtype !== undefined)
    return [
      {
        schemaVersion: "target-profile-v1",
        kind: "use_target",
        timing: "corp_rez_window",
        targetType: "installed_ice",
        purpose: preference.purpose,
        ...(preference.preferences === undefined
          ? {}
          : {
              preferences: closedPlanningValues(
                preference.preferences,
                KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                "target_preference",
              ),
            }),
        avoid: ["hidden_info_dependent_choice"],
        hiddenInfoPolicy: "legal_targets_only",
        requiredSubtypes: [requiredSubtype],
        serverScope: "any_visible_server",
      },
      ...modifierRezSupportProfiles,
    ];
  if (modifierRezSupportProfiles.length > 0) return modifierRezSupportProfiles;
  const capabilityPreferences = new Map(
    (entry.planning.planningAnnotations?.capabilities ?? []).flatMap(
      (capability) => {
        const target = capability.annotations.find(
          (annotation) => annotation.kind === "target_preference",
        );
        return target?.kind === "target_preference"
          ? [[capability.capabilityKey, target] as const]
          : [];
      },
    ),
  );
  const installBinding = entry.planning.engine.installTargetBinding;
  if (installBinding !== undefined) {
    const target = capabilityPreferences.get(installBinding.capabilityKey);
    if (target !== undefined) {
      const base = {
        schemaVersion: "target-profile-v1" as const,
        kind:
          installBinding.kind === "choose_installed_ice_on_install"
            ? ("install_target" as const)
            : ("mode_choice" as const),
        timing: "on_install" as const,
        targetType:
          installBinding.kind === "choose_installed_ice_on_install"
            ? ("installed_ice" as const)
            : ("ice_type" as const),
        purpose: target.purpose,
        ...(target.preferences === undefined
          ? {}
          : {
              preferences: closedPlanningValues(
                target.preferences,
                KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                "target_preference",
              ),
            }),
        ...(target.avoid === undefined
          ? {}
          : {
              avoid: closedPlanningValues(
                target.avoid,
                KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                "target_avoid",
              ),
            }),
        hiddenInfoPolicy: "visible_or_known_only" as const,
      };
      const subtypeChange = entry.planning.engine.icebreakerSubtypeChange;
      if (subtypeChange !== undefined) {
        const changeTarget = capabilityPreferences.get(
          subtypeChange.capabilityKey,
        );
        if (changeTarget === undefined) return [base];
        return [
          base,
          {
            ...base,
            timing: "paid_action" as const,
            purpose: changeTarget.purpose,
            ...(changeTarget.preferences === undefined
              ? {}
              : {
                  preferences: closedPlanningValues(
                    changeTarget.preferences,
                    KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                    "target_preference",
                  ),
                }),
            ...(changeTarget.avoid === undefined
              ? {}
              : {
                  avoid: closedPlanningValues(
                    changeTarget.avoid,
                    KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                    "target_avoid",
                  ),
                }),
          },
        ];
      }
      return [base];
    }
  }
  const onPlay = entry.planning.engine.abilities?.find(
    (ability) => ability.kind === "on_play",
  );
  if (onPlay !== undefined) {
    const target = capabilityPreferences.get(onPlay.capabilityKey);
    const onPlayEffectKinds = new Set(
      (onPlay.effects ?? []).map((effect) => effect.kind),
    );
    const trashesRecentlyInstalledResource = onPlay.effects?.some(
      (effect) =>
        effect.kind === "trace" &&
        effect.onSuccess.some(
          (outcome) =>
            outcome.kind === "trash_runner_resource_and_add_tag" &&
            outcome.target === "runner_resource_installed_last_turn",
        ),
    );
    if (target !== undefined && trashesRecentlyInstalledResource)
      return [
        {
          schemaVersion: "target-profile-v1",
          kind: "use_target",
          timing: "on_play",
          targetType: "resource",
          purpose: target.purpose,
          ...(target.preferences === undefined
            ? {}
            : {
                preferences: closedPlanningValues(
                  target.preferences,
                  KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                  "target_preference",
                ),
              }),
          ...(target.avoid === undefined
            ? {}
            : {
                avoid: closedPlanningValues(
                  target.avoid,
                  KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                  "target_avoid",
                ),
              }),
          hiddenInfoPolicy: "legal_targets_only",
        },
      ];
    if (
      target !== undefined &&
      (onPlayEffectKinds.has("search_trash_to_grip") ||
        onPlayEffectKinds.has("trash_cards_from_grip_for_credits"))
    )
      return [
        {
          schemaVersion: "target-profile-v1",
          kind: "use_target",
          timing: "on_play",
          targetType: "card",
          purpose: target.purpose,
          ...(target.preferences === undefined
            ? {}
            : {
                preferences: closedPlanningValues(
                  target.preferences,
                  KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                  "target_preference",
                ),
              }),
          ...(target.avoid === undefined
            ? {}
            : {
                avoid: closedPlanningValues(
                  target.avoid,
                  KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                  "target_avoid",
                ),
              }),
          hiddenInfoPolicy: "public_or_controller_known_only",
        },
      ];
    if (target !== undefined && onPlayEffectKinds.has("search_stack_to_grip"))
      return [
        {
          schemaVersion: "target-profile-v1",
          kind: "use_target",
          timing: "on_play",
          targetType: "card",
          purpose: target.purpose,
          ...(target.preferences === undefined
            ? {}
            : {
                preferences: closedPlanningValues(
                  target.preferences,
                  KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                  "target_preference",
                ),
              }),
          ...(target.avoid === undefined
            ? {}
            : {
                avoid: closedPlanningValues(
                  target.avoid,
                  KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                  "target_avoid",
                ),
              }),
          hiddenInfoPolicy: "public_or_controller_known_only",
        },
      ];
    if (
      target !== undefined &&
      onPlayEffectKinds.has("distribute_advancement_counters")
    )
      return [
        {
          schemaVersion: "target-profile-v1",
          kind: "use_target",
          timing: "on_play",
          targetType: "card",
          purpose: target.purpose,
          ...(target.preferences === undefined
            ? {}
            : {
                preferences: closedPlanningValues(
                  target.preferences,
                  KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                  "target_preference",
                ),
              }),
          ...(target.avoid === undefined
            ? {}
            : {
                avoid: closedPlanningValues(
                  target.avoid,
                  KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                  "target_avoid",
                ),
              }),
          hiddenInfoPolicy: "public_or_controller_known_only",
        },
      ];
    if (
      target !== undefined &&
      (onPlayEffectKinds.has("search_stack_install") ||
        onPlayEffectKinds.has("choose_stack_or_trash_program_install"))
    )
      return [
        {
          schemaVersion: "target-profile-v1",
          kind: "search_install_target",
          timing: "on_play",
          targetType: "program",
          purpose: target.purpose,
          ...(target.preferences === undefined
            ? {}
            : {
                preferences: closedPlanningValues(
                  target.preferences,
                  KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                  "target_preference",
                ),
              }),
          ...(target.avoid === undefined
            ? {}
            : {
                avoid: closedPlanningValues(
                  target.avoid,
                  KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                  "target_avoid",
                ),
              }),
          hiddenInfoPolicy: "public_or_controller_known_only",
        },
      ];
  }
  const scoredAgenda = entry.planning.engine.scoredAgenda;
  if (scoredAgenda !== undefined && "capabilityKey" in scoredAgenda) {
    const target = capabilityPreferences.get(scoredAgenda.capabilityKey);
    if (target !== undefined) {
      const scoredTargetShape =
        scoredAgenda.kind === "reveal_top_rd_install_and_rez_ice_trash_rest"
          ? {
              kind: "install_target" as const,
              targetType: "server" as const,
            }
          : scoredAgenda.kind === "reveal_installed_ice_subtype_for_credits"
            ? {
                kind: "use_target" as const,
                targetType: "installed_ice" as const,
              }
            : scoredAgenda.kind === "score_rez_installed_ice_at_no_cost"
              ? {
                  kind: "use_target" as const,
                  targetType: "installed_ice" as const,
                }
              : {
                  kind: "install_target" as const,
                  targetType: "card" as const,
                };
      return [
        {
          schemaVersion: "target-profile-v1",
          kind: scoredTargetShape.kind,
          timing: "on_score",
          targetType: scoredTargetShape.targetType,
          purpose: target.purpose,
          ...(target.preferences === undefined
            ? {}
            : {
                preferences: closedPlanningValues(
                  target.preferences,
                  KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
                  "target_preference",
                ),
              }),
          ...(target.avoid === undefined
            ? {}
            : {
                avoid: closedPlanningValues(
                  target.avoid,
                  KNOWN_HINT_TARGET_PROFILE_AVOIDS,
                  "target_avoid",
                ),
              }),
          hiddenInfoPolicy: "public_or_controller_known_only",
        },
      ];
    }
  }
  const ownedCapabilityPreferences = [
    ...capabilityPreferences.entries(),
  ].filter(([capabilityKey]) =>
    mechanicalOwnerHasCapabilityKey(entry.planning.engine, capabilityKey),
  );
  if (ownedCapabilityPreferences.length > 0)
    return ownedCapabilityPreferences.map(([capabilityKey, preference]) => {
      const abilities = entry.planning.engine.abilities;
      const scopedAbilities = abilities?.filter((ability) =>
        mechanicalOwnerHasCapabilityKey(ability, capabilityKey),
      );
      return deriveClosedExtendedTargetProfile(
        scopedAbilities !== undefined && scopedAbilities.length > 0
          ? {
              ...entry,
              planning: {
                ...entry.planning,
                engine: {
                  ...entry.planning.engine,
                  abilities: scopedAbilities,
                },
              },
            }
          : entry,
        preference,
      );
    });
  if (capabilityPreferences.size > 0)
    throw new Error(
      `card_spec_target_preference_without_supported_mechanical_owner: ${entry.facts.id}`,
    );
  return [];
}

function mechanicalOwnerHasCapabilityKey(
  value: unknown,
  capabilityKey: string,
): boolean {
  if (Array.isArray(value))
    return value.some((entry) =>
      mechanicalOwnerHasCapabilityKey(entry, capabilityKey),
    );
  if (value === null || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (record.capabilityKey === capabilityKey) return true;
  return Object.values(record).some((entry) =>
    mechanicalOwnerHasCapabilityKey(entry, capabilityKey),
  );
}

/** A targetless, installed Corp trace/tag ability leaves this card-level
 * preference with the asset's installation owner, not an activation choice. */
function hasCorpMainTraceTagAssetPlacementOwner(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
): boolean {
  const abilities = entry.planning.engine.abilities;
  return (
    entry.facts.side === "corp" &&
    entry.facts.type === "asset" &&
    abilities !== undefined &&
    abilities.length > 0 &&
    abilities.every(
      (ability) =>
        ability.kind === "activated" &&
        ability.timing === "corp_main" &&
        ability.effects.length === 1 &&
        ability.effects[0]?.kind === "trace" &&
        ability.effects[0].onSuccess.length > 0 &&
        ability.effects[0].onSuccess.every(
          (effect) =>
            effect.kind === "add_tags" && effect.recipient === "runner",
        ),
    )
  );
}

function hasClosedTargetPreferenceOwner(
  engine: ReturnType<
    typeof listPlanningCardsWithFacts
  >[number]["planning"]["engine"],
): boolean {
  return (
    engine.variableRez?.kind === "alternate_subtype" ||
    engine.corpIceReserve !== undefined ||
    engine.variableRez?.kind === "x_strength" ||
    engine.variableRez?.kind === "x_counters" ||
    engine.variableRez?.kind === "paid_end_the_run_subroutines" ||
    engine.fortRunWindows !== undefined ||
    engine.icebreakerAbilities !== undefined ||
    engine.icebreakerSubtypeChange !== undefined ||
    engine.runnerRunStrengthBoost !== undefined ||
    engine.runnerEventTargetedEffect !== undefined ||
    engine.runnerProgramReserve !== undefined ||
    engine.runnerSparePartMemory !== undefined ||
    engine.runnerReserveTrade !== undefined ||
    engine.runnerProgramSwap !== undefined ||
    engine.hostedProgramCapacity !== undefined ||
    engine.restrictedHostedCreditSource !== undefined ||
    engine.trashPreventionSources !== undefined ||
    engine.virusCounter !== undefined ||
    engine.successfulRunFollowups !== undefined ||
    engine.runnerUtilityLongtail !== undefined ||
    engine.runnerEventLongtail !== undefined ||
    engine.remainingReplacementLongtail?.kind ===
      "hidden_draw_keep_or_top_replacement" ||
    engine.hiddenReplacementLongtail?.kind ===
      "conceal_and_reorder_installed_ice" ||
    engine.hiddenReplacementLongtail?.kind ===
      "secret_spend_guess_then_targeted_bypass_run" ||
    engine.hiddenReplacementLongtail?.kind ===
      "purge_replacement_with_runner_virus_counter_cleanup" ||
    engine.corpUtility !== undefined ||
    engine.lifecycle?.start_of_corp_turn?.some((trigger) =>
      trigger.effects.some(
        (effect) => effect.kind === "show_hq_agendas_for_credits",
      ),
    ) === true ||
    engine.lifecycle?.on_score?.some(
      (effect) => effect.kind === "trash_corp_installed_cards_in_source_server",
    ) === true ||
    engine.lifecycle?.on_rez?.some(
      (effect) => effect.kind === "replace_source_fort_cards_from_hq",
    ) === true ||
    engine.modifiers?.some(
      (modifier) => modifier.kind === "new_data_fort_creation_lock",
    ) === true ||
    engine.abilities?.some((ability) =>
      ability.effects?.some((effect) =>
        effect.kind === "make_run"
          ? true
          : [
              "copy_same_fort_ice_subroutine_for_run",
              "corp_choice_derez_last_rezzed_black_ice_or_bad_publicity",
              "expose_installed_cards",
              "expose_installed_card",
              "prepare_ice_encounter_strength",
              "free_rez_installed_ice_with_counters",
              "remove_same_fort_advancement_counters_for_run_credits",
              "search_stack_install",
              "search_stack_to_grip",
              "look_top_stack_take_matching",
              "look_top_stack_take_one_arrange_rest",
              "search_trash_to_grip",
              "trash_cards_from_grip_for_credits",
              "trash_own_installed_cards_for_credits",
              "trash_own_rezzed_ice_for_credits",
              "derez_rezzed_black_ice",
              "trash_unrezzed_ice",
            ].includes(effect.kind),
      ),
    ) === true
  );
}

function deriveClosedExtendedTargetProfile(
  entry: ReturnType<typeof listPlanningCardsWithFacts>[number],
  preference: Extract<PlanningInterpretation, { kind: "target_preference" }>,
): NonNullable<AiCardHint["targetProfiles"]>[number] {
  const engine = entry.planning.engine;
  const planningFields = {
    schemaVersion: "target-profile-v1" as const,
    purpose: preference.purpose,
    ...(preference.preferences === undefined
      ? {}
      : {
          preferences: closedPlanningValues(
            preference.preferences,
            KNOWN_HINT_TARGET_PROFILE_PREFERENCES,
            "target_preference",
          ),
        }),
    ...(preference.avoid === undefined
      ? {}
      : {
          avoid: closedPlanningValues(
            preference.avoid,
            KNOWN_HINT_TARGET_PROFILE_AVOIDS,
            "target_avoid",
          ),
        }),
  };
  if (hasCorpMainTraceTagAssetPlacementOwner(entry))
    return {
      ...planningFields,
      kind: "install_target",
      timing: "on_install",
      targetType: "server",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  const lookTopStack = engine.abilities
    ?.flatMap((ability) => ability.effects ?? [])
    .find((effect) => effect.kind === "look_top_stack_take_matching");
  if (lookTopStack?.kind === "look_top_stack_take_matching")
    return {
      ...planningFields,
      kind: "use_target",
      timing: "activated_ability",
      targetType:
        lookTopStack.allowedTypes.length === 1 &&
        lookTopStack.allowedTypes[0] === "program"
          ? "program"
          : "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  const revealTopStackAndInstall = engine.abilities
    ?.flatMap((ability) => ability.effects ?? [])
    .find(
      (effect) =>
        effect.kind === "look_top_stack_show_to_corp_then_install_matching",
    );
  if (
    revealTopStackAndInstall?.kind ===
    "look_top_stack_show_to_corp_then_install_matching"
  )
    return {
      ...planningFields,
      kind: "search_install_target",
      timing: "activated_ability",
      targetType:
        revealTopStackAndInstall.allowedTypes.length === 1 &&
        revealTopStackAndInstall.allowedTypes[0] === "program"
          ? "program"
          : "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "search_stack_to_grip"),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "activated_ability",
      targetType: "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "look_top_stack_take_one_arrange_rest",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "search_trash_to_grip" ||
          effect.kind === "trash_cards_from_grip_for_credits",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "trash_own_installed_cards_for_credits",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "move_advancement_counters",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "activated_ability",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "derez_rezzed_black_ice",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "installed_ice",
      hiddenInfoPolicy: "visible_or_known_only",
    };
  if (
    engine.hiddenReplacementLongtail?.kind ===
    "conceal_and_reorder_installed_ice"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "ice_position",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.hiddenReplacementLongtail?.kind ===
    "secret_spend_guess_then_targeted_bypass_run"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "installed_ice",
      hiddenInfoPolicy: "visible_or_known_only",
    };
  if (
    engine.hiddenReplacementLongtail?.kind ===
    "purge_replacement_with_runner_virus_counter_cleanup"
  )
    return {
      ...planningFields,
      kind: "replacement_target",
      timing: "replacement_window",
      targetType: "counter",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "trash_unrezzed_ice"),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "pay_rez_cost_to_trash_rezzed_ice",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "installed_ice",
      hiddenInfoPolicy: "visible_or_known_only",
    };
  if (
    engine.remainingReplacementLongtail?.kind ===
    "hidden_draw_keep_or_top_replacement"
  )
    return {
      ...planningFields,
      kind: "replacement_target",
      timing: "replacement_window",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.lifecycle?.on_score?.some(
      (effect) => effect.kind === "trash_corp_installed_cards_in_source_server",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_score",
      targetType: "program",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (
    engine.printedSubroutines?.some(
      (subroutine) => subroutine.kind === "choose_mode",
    )
  )
    return {
      ...planningFields,
      kind: "mode_choice",
      timing: "encounter_resolution",
      targetType: "mode_choice",
      hiddenInfoPolicy: "legal_options_only",
    };
  if (engine.variableRez?.kind === "alternate_subtype")
    return {
      ...planningFields,
      kind: "mode_choice",
      timing: "encounter_resolution",
      targetType: "mode_choice",
      hiddenInfoPolicy: "legal_options_only",
    };
  if (engine.variableRez?.kind === "x_strength")
    return {
      ...planningFields,
      kind: "mode_choice",
      timing: "corp_rez_window",
      targetType: "mode_choice",
      hiddenInfoPolicy: "legal_options_only",
    };
  if (engine.variableRez?.kind === "paid_end_the_run_subroutines")
    return {
      ...planningFields,
      kind: "mode_choice",
      timing: "corp_rez_window",
      targetType: "mode_choice",
      hiddenInfoPolicy: "legal_options_only",
    };
  if (
    engine.fortRunWindows?.some(
      (window) =>
        window.kind === "move_self_to_different_position_on_same_fort",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "paid_or_triggered_reposition",
      targetType: "ice_position",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.fortRunWindows?.some(
      (window) => window.kind === "discounted_rez_ice_on_this_fort",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "corp_rez_window",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
      serverScope: "source_fort",
    };
  if (
    engine.fortRunWindows?.some(
      (window) =>
        window.kind === "temporary_hq_ice_encounter_after_successful_run" ||
        window.kind === "swap_unrezzed_fort_ice_with_hq_ice",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
      serverScope: "source_fort",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "free_rez_installed_ice_with_counters",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "corp_rez_window",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.fortRunWindows?.some(
      (window) =>
        window.kind ===
        "add_advancement_counters_after_passing_last_ice_on_this_fort",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "copy_same_fort_ice_subroutine_for_run",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.lifecycle?.on_rez?.some(
      (effect) => effect.kind === "replace_source_fort_cards_from_hq",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind ===
          "remove_same_fort_advancement_counters_for_run_credits",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.icebreakerSubtypeChange !== undefined)
    return {
      ...planningFields,
      kind: "mode_choice",
      timing: "paid_action",
      targetType: "ice_type",
      hiddenInfoPolicy: "visible_or_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "make_run" &&
          effect.eventApproachIceExposeBeforeRez === true,
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "start_of_run",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "expose_installed_card" ||
          effect.kind === "prepare_ice_encounter_strength",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "activated_ability",
      targetType: "card",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "expose_installed_cards",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "server",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "make_run" &&
          effect.runnerCreditGainOnCorpRez !== undefined,
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind ===
          "corp_choice_derez_last_rezzed_black_ice_or_bad_publicity",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "search_stack_install"),
    )
  )
    return {
      ...planningFields,
      kind: "search_install_target",
      timing: "activated_ability",
      targetType: "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.modifiers?.some(
      (modifier) => modifier.kind === "new_data_fort_creation_lock",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (engine.agendaAccessReplacement?.kind === "install_as_runner_program")
    return {
      ...planningFields,
      kind: "replacement_target",
      timing: "on_access",
      targetType: "accessed_card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.printedSubroutines?.some(
      (subroutine) => subroutine.kind === "trash_program",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "subroutine_resolution",
      targetType: "program",
      hiddenInfoPolicy: "visible_or_known_only",
    };
  if (
    engine.printedSubroutines?.some(
      (subroutine) => subroutine.kind === "deflect_run",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "subroutine_resolution",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (engine.fortRunWindows !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing: "start_of_run",
      targetType: "ice_position",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.corpUtility?.kind ===
      "draw_corp_cards_then_shuffle_hq_card_into_rd" ||
    engine.corpUtility?.kind === "corp_archives_to_hq"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.corpUtility?.kind === "corp_draw_extra_then_bottom_one")
    return {
      ...planningFields,
      kind: "replacement_target",
      timing: "replacement_window",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.lifecycle?.start_of_corp_turn?.some((trigger) =>
      trigger.effects.some(
        (effect) => effect.kind === "show_hq_agendas_for_credits",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "start_of_turn",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.corpUtility?.kind === "fort_start_reorder_ice")
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "server",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.corpUtility?.kind === "gain_restricted_install_actions")
    return {
      ...planningFields,
      kind: "install_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.corpUtility?.kind === "corp_rd_top_reorder")
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.corpUtility?.kind === "move_installed_corp_card_to_hq")
    return {
      ...planningFields,
      kind: "use_target",
      timing: "activated_ability",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.accessEffects !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_access",
      targetType: "card",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) =>
          effect.kind === "double_chosen_ice_strength_until_end_of_turn",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "activated_ability",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerUtilityLongtail?.kind ===
    "hq_access_expose_all_installed_corp_cards"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "hq_access",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerUtilityLongtail?.kind === "derez_fully_broken_passed_ice" ||
    engine.runnerUtilityLongtail?.kind ===
      "derez_fully_broken_passed_ice_and_end_run"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "encounter_resolution",
      targetType: "installed_ice",
      hiddenInfoPolicy: "visible_or_known_only",
    };
  if (
    engine.runnerEventLongtail?.kind ===
    "trash_grip_search_stack_to_grip_equal_count"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerEventLongtail?.kind ===
    "grip_install_program_or_hardware_with_temporary_credits"
  )
    return {
      ...planningFields,
      kind: "install_target",
      timing: "on_play",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerEventLongtail?.kind ===
    "search_stack_install_program_free_then_run_return_or_penalty"
  )
    return {
      ...planningFields,
      kind: "search_install_target",
      timing: "on_play",
      targetType: "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerEventLongtail?.kind ===
    "do_the_drine_unpreventable_core_damage_for_credits"
  )
    return {
      ...planningFields,
      kind: "mode_choice",
      timing: "on_play",
      targetType: "mode_choice",
      hiddenInfoPolicy: "legal_options_only",
    };
  if (engine.runnerEventLongtail?.kind === "library_search_run")
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
    };
  const makeRun = engine.abilities
    ?.flatMap((ability) => ability.effects ?? [])
    .find((effect) => effect.kind === "make_run");
  if (makeRun?.kind === "make_run")
    return makeRun.successfulRunAccessReplacement !== undefined
      ? {
          ...planningFields,
          kind: "replacement_target",
          timing: "after_successful_run",
          targetType: "card",
          hiddenInfoPolicy: "current_access_only",
        }
      : {
          ...planningFields,
          kind: "use_target",
          timing: "on_play",
          targetType: "server",
          hiddenInfoPolicy: "legal_targets_only",
        };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some((effect) => effect.kind === "private_look"),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.icebreakerAbilities?.some(
      (ability) =>
        ability.kind === "break_subroutine" &&
        ability.onSuccessfulBreak?.some(
          (effect) => effect.kind === "lose_bits_from_stealth_sources",
        ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.icebreakerAbilities !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing: "during_ice_encounter",
      targetType: "subroutine",
      hiddenInfoPolicy: "legal_targets_only",
    };
  if (engine.runnerRunStrengthBoost !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing: "during_ice_encounter",
      targetType: "icebreaker",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.corpIceReserve !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing:
        engine.corpIceReserve.preparation === "on_score"
          ? "on_score"
          : "paid_action",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerSparePartMemory !== undefined ||
    engine.runnerReserveTrade !== undefined
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "paid_action",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.runnerProgramReserve !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing: "after_successful_run",
      targetType: "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.runnerProgramSwap !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing: "paid_action",
      targetType: "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerEventTargetedEffect?.kind ===
    "temporarily_derez_rezzed_ice_by_title"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.runnerEventTargetedEffect !== undefined)
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_play",
      targetType:
        engine.runnerEventTargetedEffect.kind ===
          "return_installed_program_then_install_grip_program" ||
        engine.runnerEventTargetedEffect.kind ===
          "return_and_reinstall_same_program"
          ? "program"
          : "icebreaker",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.hostedProgramCapacity !== undefined)
    return {
      ...planningFields,
      kind: "hosted_install_target",
      timing: "on_install",
      targetType:
        engine.hostedProgramCapacity.allowedProgramSubtypes?.length === 1 &&
        engine.hostedProgramCapacity.allowedProgramSubtypes[0] === "icebreaker"
          ? "icebreaker"
          : "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.restrictedHostedCreditSource?.usableFor.includes("install_programs")
  )
    return {
      ...planningFields,
      kind: "install_target",
      timing: "paid_action",
      targetType: "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.trashPreventionSources !== undefined)
    return {
      ...planningFields,
      kind: "replacement_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.successfulRunFollowups?.some(
      (followup) =>
        followup.kind === "force_rez_ice_outermost_inward_after_successful_run",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "after_successful_run",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
      serverScope: "source_fort",
    };
  if (
    engine.successfulRunFollowups?.some(
      (followup) => followup.kind === "reverse_ice_on_successful_run_fort",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "after_successful_run",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
      serverScope: "source_fort",
    };
  if (
    engine.successfulRunFollowups?.some(
      (followup) => followup.kind === "successful_run_before_access_effect",
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "server",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.virusCounter?.addOnSuccessfulRun !== undefined) {
    const addOnSuccessfulRun = engine.virusCounter.addOnSuccessfulRun;
    if (
      addOnSuccessfulRun.server === "any" &&
      addOnSuccessfulRun.counterScope.kind === "chosen_fully_broken_ice"
    )
      return {
        ...planningFields,
        kind: "use_target",
        timing: "after_successful_run",
        targetType: "installed_ice",
        hiddenInfoPolicy: "visible_or_known_only",
        serverScope: "source_fort",
      };
    const server = addOnSuccessfulRun.server;
    if (server !== "hq" && server !== "rd")
      throw new Error("card_spec_unknown_virus_counter_target_profile_server");
    return {
      ...planningFields,
      kind: "use_target",
      timing: server === "hq" ? "hq_access" : "rnd_access",
      targetType: "accessed_card",
      hiddenInfoPolicy: "current_access_only",
    };
  }
  if (
    engine.runnerUtilityLongtail?.kind === "successful_run_fort_counter_expose"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "after_successful_run",
      targetType: "server",
      hiddenInfoPolicy: "legal_targets_only",
      serverScope: "source_fort",
    };
  if (engine.runnerUtilityLongtail?.kind === "trash_fully_broken_passed_ice")
    return {
      ...planningFields,
      kind: "use_target",
      timing: "encounter_resolution",
      targetType: "installed_ice",
      hiddenInfoPolicy: "visible_or_known_only",
      serverScope: "source_fort",
    };
  if (
    engine.runnerUtilityLongtail?.kind ===
    "replace_installed_program_trash_with_host_on_source"
  )
    return {
      ...planningFields,
      kind: "replacement_target",
      timing: "replacement_window",
      targetType: "program",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (
    engine.runnerUtilityLongtail?.kind ===
    "hidden_resource_current_access_free_trash"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "current_access_only",
    };
  if (
    engine.corpUtility?.kind === "trash_runner_resources_if_tagged" ||
    engine.corpUtility?.kind === "trash_runner_resources"
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  if (engine.corpUtility?.kind === "installed_hardware_trash_by_counter")
    return {
      ...planningFields,
      kind: "use_target",
      timing: "on_use",
      targetType: "card",
      hiddenInfoPolicy: "visible_or_known_only",
    };
  if (
    engine.abilities?.some((ability) =>
      ability.effects?.some(
        (effect) => effect.kind === "trash_own_rezzed_ice_for_credits",
      ),
    )
  )
    return {
      ...planningFields,
      kind: "use_target",
      timing: "activated_ability",
      targetType: "installed_ice",
      hiddenInfoPolicy: "public_or_controller_known_only",
    };
  throw new Error(
    `card_spec_target_preference_without_supported_mechanical_owner: ${entry.facts.id}`,
  );
}
