import { runnerMayTrashCorpCards } from "./runner-corp-trash-prohibition";
import { ownUninstallablePrograms } from "../mechanics/own-uninstallable-programs";
import {
  lastCorpTurnScoring,
  runnerAgendaScorePayoutUses,
} from "../mechanics/recent-corp-agenda-score";
import { concealedRunnerResourceExposureSlots } from "../mechanics/concealed-runner-resource-exposure";
import { canAcquireRunnerHardwareInstallAction } from "../mechanics/runner-hardware-action-grant";
import {
  activatedRunnerIcebreakerCounterEffect,
  runnerIcebreakerCounterTargets,
} from "./activated-runner-icebreaker-counter";
import { singleVirusCounterTargets } from "../mechanics/single-virus-counter-removal";
import {
  advancementSourceContext,
  quoteAdvancementDistribution,
} from "../mechanics/advancement-distribution";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import {
  canUseCardImplementationAbilityLimit,
  cardImplementationAbilityLimitFailureMessage,
} from "./card-implementation-ability-limits";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import {
  cardImplementationConditionMet,
  printedCostOnPlayImplementation,
} from "./card-implementation-runtime-shared";
import {
  ownRezzedIceTargetIds,
  sameFortSubroutineTargets,
} from "./card-implementation-runtime-activated-targets";
import { creditCostForActivatedAbility } from "./card-implementation-runtime-activated-costs";
import type {
  ActivatedCardAbilityImplementation,
  OnPlayCardAbilityImplementation,
} from "./definition-types";
import { currentEncounterIceStrengthTarget } from "./encounter-ice-strength";
import { selectableOnPlayBindings } from "./on-play-ability-selection";
import { iceCounterTargets } from "./installed-ice-counters";

export function canResolveOnPlayCardImplementationAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  ability: OnPlayCardAbilityImplementation,
): boolean {
  if (
    ability.condition &&
    !cardImplementationConditionMet(deps, state, ability.condition)
  )
    return false;
  return ability.effects.every((effect) => {
    if (effect.kind === "uninstall_programs_search_stack_install")
      return (
        state.activeSide === "runner" &&
        ownUninstallablePrograms(state).length >= effect.uninstallCount
      );
    if (effect.kind === "gain_runner_credits_per_last_corp_score")
      return (
        state.activeSide === "runner" &&
        lastCorpTurnScoring(state).scoredAsset &&
        runnerAgendaScorePayoutUses(state) < effect.maxPerRunnerTurn
      );

    if (effect.kind === "remove_one_public_virus_counter")
      return singleVirusCounterTargets(state).length > 0;
    if (effect.kind === "distribute_advancement_counters")
      return quoteAdvancementDistribution(state, effect).placements.length > 0;
    if (effect.kind === "expose_installed_cards")
      return effect.scope === "all_ice_single_fort" ||
        effect.scope === "one_card_each_of_distinct_forts"
        ? state.corp.servers.length > 0
        : deps.exposeInstalledCorpCardTargets(state, "any_installed").length >
            0;
    if (effect.kind === "expose_outermost_ice_each_fort")
      return deps.outermostIceEachDataFortExposeCount(state) > 0;
    if (effect.kind === "search_trash_to_grip")
      return deps.searchTrashToGripTargetCount(state, effect.filter) > 0;
    if (effect.kind === "search_stack_to_grip")
      return (
        effect.optional === true ||
        deps.searchStackToGripTargetCount(state, effect.filter) > 0
      );
    if (effect.kind === "move_top_trash_to_grip")
      return deps.topTrashToGripTargetCount(state) > 0;
    if (effect.kind === "search_stack_install")
      return (
        deps.searchStackInstallTargetCount(
          state,
          effect.filter,
          effect.installCost,
        ) > 0
      );
    if (effect.kind === "choose_stack_or_trash_program_install")
      return (
        deps.stackOrTrashProgramInstallTargetCount(state, effect.installCost) >
        0
      );
    if (effect.kind === "look_top_stack_show_to_corp_then_install_matching")
      return state.runner.stack.length > 0;
    if (effect.kind === "look_top_stack_take_matching")
      return (
        state.runner.credits >= 0 &&
        state.runner.stack.length > 0 &&
        deps.lookTopStackTakeMatchingTargetCount(
          state,
          effect.count,
          effect.allowedTypes,
        ) >= 0
      );
    if (effect.kind === "look_top_stack_take_one_arrange_rest")
      return state.runner.stack.length > 0;
    if (effect.kind === "trash_own_installed_cards_for_credits")
      return deps.trashOwnInstalledCardTargetCount(state) >= effect.min;
    if (effect.kind === "trash_cards_from_grip_for_credits")
      return effect.max >= 0;
    if (effect.kind === "pay_rez_cost_to_trash_rezzed_ice")
      return (
        runnerMayTrashCorpCards(state) && deps.rezzedIceTargetCount(state) > 0
      );
    if (
      effect.kind ===
      "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags"
    )
      return (
        runnerMayTrashCorpCards(state) &&
        state.corp.servers.some(
          (server) =>
            server.id === state.runnerTurnFlags?.lastSuccessfulRunServerId,
        )
      );
    if (
      effect.kind === "trash_unrezzed_ice" ||
      effect.kind === "corp_choice_rez_or_trash_ice"
    )
      return (
        (effect.kind === "corp_choice_rez_or_trash_ice" ||
          runnerMayTrashCorpCards(state)) &&
        deps.unrezzedIceTargetCount(state) > 0
      );
    if (effect.kind === "derez_rezzed_black_ice")
      return deps.rezzedBlackIceTargetCount(state) > 0;
    if (effect.kind === "start_runner_program_install_action_bundle")
      return deps.runnerValuPakInstallableProgramCount(state) > 0;
    if (effect.kind === "gain_credits_for_runner_trash_history")
      return (
        state.runnerTurnFlags?.trashedAdvertisementThisTurn === true ||
        state.runnerTurnFlags?.trashedTransactionsThisTurn === true
      );
    return true;
  });
}

export function canResolveActivatedCardImplementationAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  ability: ActivatedCardAbilityImplementation,
  sourceCardId?: CardInstanceId,
): boolean {
  if (
    ability.condition &&
    !cardImplementationConditionMet(
      deps,
      state,
      ability.condition,
      sourceCardId,
    )
  )
    return false;
  if (
    !canUseCardImplementationAbilityLimit(
      deps.abilityLimits,
      state,
      sourceCardId,
      ability.limit,
    )
  )
    return false;
  const effectLegalityState = activatedEffectLegalityState(
    state,
    ability,
    sourceCardId,
  );
  const breakerCounter = activatedRunnerIcebreakerCounterEffect(ability);
  if (breakerCounter)
    return runnerIcebreakerCounterTargets(state, breakerCounter).length > 0;
  return ability.effects.every((effect) => {
    if (effect.kind === "runner_choose_public_virus_counter")
      return singleVirusCounterTargets(state).length > 0;
    if (effect.kind === "corp_install_hq_in_sequence")
      return (
        (!effect.sameFortThenRoll || sourceCardId !== undefined) &&
        deps.canStartCorpHqInstallSequence?.(
          effectLegalityState,
          effect.count,
          effect.sameFortThenRoll ? sourceCardId : undefined,
        ) === true
      );
    if (effect.kind === "expose_concealed_runner_resource")
      return concealedRunnerResourceExposureSlots(state).length > 0;
    if (effect.kind === "grant_runner_hardware_install_action")
      return canAcquireRunnerHardwareInstallAction(state);
    if (effect.kind === "distribute_advancement_counters")
      return (
        quoteAdvancementDistribution(
          state,
          effect,
          advancementSourceContext(state, sourceCardId),
        ).placements.length > 0
      );
    if (effect.kind === "install_hq_upgrades_same_fort_then_draw") {
      if (!deps.canStartHqUpgradeInstall || !sourceCardId)
        throw Error("hq_upgrade_install_legality_owner_missing");
      return deps.canStartHqUpgradeInstall(state, sourceCardId, effect);
    }
    if (
      effect.kind === "corp_draw_then_discard" ||
      effect.kind === "corp_discard_then_gain_draw" ||
      effect.kind === "corp_rd_top_reorder_then_draw" ||
      effect.kind === "corp_faceup_archives_card_to_rd_bottom"
    ) {
      if (!deps.canStartCorpHandArchiveAbility || !sourceCardId)
        throw Error("corp_hand_archive_legality_owner_missing");
      return deps.canStartCorpHandArchiveAbility(state, sourceCardId, effect);
    }
    if (effect.kind === "search_trash_to_grip")
      return deps.searchTrashToGripTargetCount(state, effect.filter) > 0;
    if (effect.kind === "search_stack_to_grip")
      return (
        effect.optional === true ||
        deps.searchStackToGripTargetCount(state, effect.filter) > 0
      );
    if (effect.kind === "move_top_trash_to_grip")
      return deps.topTrashToGripTargetCount(state) > 0;
    if (effect.kind === "move_top_hosted_program_to_grip")
      return (
        sourceCardId !== undefined &&
        Object.entries(state.cardInstances).some(
          ([cardId, instance]) =>
            instance.hostedOn === sourceCardId &&
            deps.definitionFor(state, cardId).type === "program",
        )
      );
    if (effect.kind === "search_stack_install")
      return (
        deps.searchStackInstallTargetCount(
          effectLegalityState,
          effect.filter,
          effect.installCost,
        ) > 0
      );
    if (effect.kind === "choose_stack_or_trash_program_install")
      return (
        deps.stackOrTrashProgramInstallTargetCount(state, effect.installCost) >
        0
      );
    if (effect.kind === "look_top_stack_show_to_corp_then_install_matching")
      return state.runner.stack.length > 0;
    if (effect.kind === "look_top_stack_take_matching")
      return state.runner.stack.length > 0;
    if (effect.kind === "look_top_stack_take_one_arrange_rest")
      return state.runner.stack.length > 0;
    if (effect.kind === "trash_own_installed_cards_for_credits")
      return deps.trashOwnInstalledCardTargetCount(state) >= effect.min;
    if (effect.kind === "trash_cards_from_grip_for_credits")
      return effect.max >= 0;
    if (effect.kind === "trash_own_rezzed_ice_for_credits")
      return ownRezzedIceTargetIds(state).length > 0;
    if (effect.kind === "gain_temporary_trace_credits")
      return Boolean(state.trace);
    if (effect.kind === "remove_same_fort_advancement_counters_for_run_credits")
      return (
        Boolean(state.run) &&
        sourceCardId !== undefined &&
        fortHasAdvancementCounters(state, sourceCardId)
      );
    if (effect.kind === "gain_temporary_corp_run_credits")
      return Boolean(state.run);
    if (effect.kind === "copy_same_fort_ice_subroutine_for_run")
      return sameFortSubroutineTargets(deps, state, sourceCardId).length > 0;
    if (effect.kind === "double_chosen_ice_strength_until_end_of_turn")
      return ownRezzedIceTargetIds(state).length > 0;
    if (
      effect.kind === "remove_all_counters_from_own_same_fort_ice" ||
      effect.kind ==="remove_all_counters_from_source_ice" ||
      effect.kind === "remove_all_counters_from_own_ice"
    )
      return (
        !state.run &&
        state.activeSide === "corp" &&
        state.phase === "corp_action_phase" &&
        sourceCardId !== undefined &&
        iceCounterTargets(state, sourceCardId, effect).length > 0
      );
    if (effect.kind === "add_current_encounter_ice_strength")
      return (
        sourceCardId !== undefined &&
        currentEncounterIceStrengthTarget(
          state,
          sourceCardId,
          effect.target,
        ) !== undefined
      );
    if (effect.kind === "gain_credits_for_runner_trash_history")
      return (
        state.runnerTurnFlags?.trashedAdvertisementThisTurn === true ||
        state.runnerTurnFlags?.trashedTransactionsThisTurn === true
      );
    return true;
  });
}

function fortHasAdvancementCounters(
  state: GameState,
  sourceCardId: CardInstanceId,
): boolean {
  const fort = state.corp.servers.find((server) =>
    server.root.includes(sourceCardId),
  );
  return (
    fort !== undefined &&
    [...fort.root, ...fort.ice].some(
      (cardId) => (state.cardInstances[cardId]?.advancementCounters ?? 0) > 0,
    )
  );
}

function activatedEffectLegalityState(
  state: GameState,
  ability: ActivatedCardAbilityImplementation,
  sourceCardId: CardInstanceId | undefined,
): GameState {
  const creditCost = creditCostForActivatedAbility(ability);
  const controller = sourceCardId
    ? state.cardInstances[sourceCardId]?.controller
    : undefined;
  if (creditCost <= 0 || controller === undefined) return state;
  return controller === "runner"
    ? {
        ...state,
        runner: {
          ...state.runner,
          credits: Math.max(0, state.runner.credits - creditCost),
        },
      }
    : {
        ...state,
        corp: {
          ...state.corp,
          credits: Math.max(0, state.corp.credits - creditCost),
        },
      };
}

export function canPlayPrintedCostOnPlayImplementation(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  definition: CardDefinition,
): boolean {
  const modes = selectableOnPlayBindings(definition);
  if (modes)
    return modes.some(({ ability }) =>
      canResolveOnPlayCardImplementationAbility(deps, state, ability),
    );
  const ability = printedCostOnPlayImplementation(definition);
  return ability
    ? canResolveOnPlayCardImplementationAbility(deps, state, ability)
    : false;
}

export function assertOnPlayCardImplementationAbilityCanResolve(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  ability: OnPlayCardAbilityImplementation,
): void {
  if (canResolveOnPlayCardImplementationAbility(deps, state, ability)) return;
  if (
    ability.condition?.kind === "all_of" ||
    ability.condition?.kind === "credit_pool_at_least" ||
    ability.condition?.kind === "corp_installed_ice_last_turn" ||
    ability.condition?.kind === "corp_has_installed_unrezzed_ice" ||
    ability.condition?.kind === "runner_installed_program_or_hardware_this_turn"
  )
    throw Object.assign(
      new Error("Die Spielbedingungen der Karte sind nicht erfüllt."),
      {
        code: "on_play_condition_not_met",
        owner: "assertOnPlayCardImplementationAbilityCanResolve",
      },
    );
  if (ability.condition?.kind === "corp_general_credits_at_most")
    throw Object.assign(
      new Error(
        "Die Korp hat zu viele allgemeine Credits für diese Operation.",
      ),
      {
        code: "on_play_credit_pool_condition_not_met",
        owner: "assertOnPlayCardImplementationAbilityCanResolve",
      },
    );
  if (ability.condition?.kind === "runner_is_tagged")
    throw new Error("Der Runner muss getaggt sein.");
  if (ability.condition?.kind === "runner_attempted_run_last_turn")
    throw new Error("Der Runner hat im letzten Zug nicht genug Runs versucht.");
  if (ability.condition?.kind === "runner_attempted_run_this_game")
    throw new Error(
      "Der Runner hat in diesem Spiel nicht genug Runs versucht.",
    );
  if (ability.condition?.kind === "runner_trashed_node_last_turn")
    throw new Error("Der Runner hat im letzten Zug keine Node getrasht.");
  if (ability.condition?.kind === "runner_trashed_advertisement_this_turn")
    throw new Error(
      "Der Runner hat in diesem Zug keine Advertisement-Karte getrasht.",
    );
  if (ability.condition?.kind === "runner_trashed_transactions_this_turn")
    throw new Error(
      "Der Runner hat in diesem Zug keine Transactions-Karte getrasht.",
    );
  if (ability.condition?.kind === "runner_installed_resource_last_turn")
    throw new Error(
      "Der Runner hat im letzten Zug keine Resource installiert.",
    );
  if (ability.condition?.kind === "runner_damaged_during_last_three_actions")
    throw new Error(
      "Der Runner wurde in den letzten drei Aktionen nicht verletzt.",
    );
  if (
    ability.condition?.kind === "runner_made_successful_run_on_server_this_turn"
  )
    throw new Error(
      "Der Runner hat in diesem Zug keinen passenden erfolgreichen Run gemacht.",
    );
  if (
    ability.condition?.kind ===
    "runner_made_successful_hq_and_rd_runs_this_turn"
  )
    throw new Error(
      "Der Runner hat in diesem Zug nicht erfolgreich HQ und R&D angegriffen.",
    );
  if (ability.condition?.kind === "corp_rezzed_black_ice_this_turn")
    throw new Error("Die Korp hat in diesem Zug kein Black ICE gerezzt.");
  if (ability.condition?.kind === "runner_liberated_agenda_subtype_this_turn")
    throw new Error(
      "Der Runner hat in diesem Zug keine passende Agenda befreit.",
    );
  if (ability.condition?.kind === "corp_scored_agenda_subtype_last_turn")
    throw new Error(
      "Die Korp hat im letzten Zug keine passende Agenda gescored.",
    );
  throw new Error("Die On-Play-Kartenbedingung ist nicht erfuellt.");
}

export function assertActivatedCardImplementationAbilityCanResolve(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  ability: ActivatedCardAbilityImplementation,
  sourceCardId?: CardInstanceId,
): void {
  if (
    canResolveActivatedCardImplementationAbility(
      deps,
      state,
      ability,
      sourceCardId,
    )
  )
    return;
  if (ability.condition?.kind === "runner_is_tagged")
    throw new Error("Der Runner muss getaggt sein.");
  if (ability.condition?.kind === "source_has_hosted_credits")
    throw new Error("Auf der Quelle muessen Credits liegen.");
  if (ability.condition?.kind === "source_has_advancement_counters")
    throw new Error("Auf der Quelle muessen Advancement-Counter liegen.");
  if (ability.condition?.kind === "runner_attempted_run_last_turn")
    throw new Error("Der Runner hat im letzten Zug nicht genug Runs versucht.");
  if (ability.condition?.kind === "runner_attempted_run_this_game")
    throw new Error(
      "Der Runner hat in diesem Spiel nicht genug Runs versucht.",
    );
  if (ability.condition?.kind === "runner_trashed_node_last_turn")
    throw new Error("Der Runner hat im letzten Zug keine Node getrasht.");
  if (ability.condition?.kind === "runner_trashed_advertisement_this_turn")
    throw new Error(
      "Der Runner hat in diesem Zug keine Advertisement-Karte getrasht.",
    );
  if (ability.condition?.kind === "runner_trashed_transactions_this_turn")
    throw new Error(
      "Der Runner hat in diesem Zug keine Transactions-Karte getrasht.",
    );
  if (ability.condition?.kind === "runner_installed_resource_last_turn")
    throw new Error(
      "Der Runner hat im letzten Zug keine Resource installiert.",
    );
  if (ability.condition?.kind === "runner_damaged_during_last_three_actions")
    throw new Error(
      "Der Runner wurde in den letzten drei Aktionen nicht verletzt.",
    );
  const limitFailureMessage = cardImplementationAbilityLimitFailureMessage(
    ability.limit,
  );
  if (limitFailureMessage) throw new Error(limitFailureMessage);
  throw new Error("Die aktivierte Kartenbedingung ist nicht erfuellt.");
}
