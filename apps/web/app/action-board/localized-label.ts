import type { LegalAction } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { VisibleCard } from "@netgrid/shared";
import {
  localizedActionDefinitionTitle,
  localizedActionCardTitle,
  localizedActionCreditAmount,
} from "./terminology";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../../i18n/action-presentation";
import { visibleRezCardTitle } from "./rez";
import { serverInstallActionLabel } from "./install";
import {
  serverTargetIdForAction,
  localizedServerDisplayLabel,
} from "./servers";
import { maintenancePaymentLabel } from "../../i18n/maintenance-payment-presentation";
import {
  signedPumpStrengthAmount,
  selectedSubroutineIndexes,
} from "./subroutines";

export function localizedActionButtonLabel(
  action: LegalAction,
  locale: AppLocale,
  cardPresentationsById?: PublicCardPresentationsById,
  actionCard?: VisibleCard,
  cardContext = false,
): string {
  if (action.payload?.actionEconomyAbility === "pass_restricted_install_window")
    return actionPresentationText(locale, "choicePass");
  const pair = action.payload?.runnerEndRunPairAction;
  if (pair !== undefined) {
    const source =
      localizedActionDefinitionTitle(
        action.payload?.runnerEndRunPairSourceDefinitionId,
        cardPresentationsById,
      ) ?? actionCard?.title;
    if (!source) throw Error("aubrey_action_presentation_source_missing");
    if (pair === "begin") {
      const credits = action.costs[0]?.credits;
      if (typeof credits !== "number")
        throw Error("aubrey_action_presentation_cost_missing");
      if (cardContext)
        return actionPresentationText(locale, "aubreyActivateOnCard", { credits });
      return actionPresentationText(locale, "aubreyActivate", {
        source,
        credits,
      });
    }
    if (
      pair === "run" &&
      typeof action.payload?.serverId === "string" &&
      typeof action.payload?.runnerEndRunPairOrdinal === "number"
    )
      return actionPresentationText(locale, "aubreyRun", {
        source,
        ordinal: action.payload.runnerEndRunPairOrdinal,
        server: localizedServerDisplayLabel(action.payload.serverId, locale),
      });
    if (pair === "blocked")
      return actionPresentationText(locale, "aubreyBlocked", { source });
    if (pair === "finish")
      return actionPresentationText(locale, "aubreyFinish", { source });
  }
  const resourceRun = action.payload?.runnerAbility;
  if (resourceRun === "bank_resource_sacrifice_remote_run" || resourceRun === "resource_sacrifice_remote_run") {
    const language = locale === "de" ? "de" : "en";
    const source = typeof action.payload?.sourceDefinitionId === "number"
      ? publicCardTitle(action.payload.sourceDefinitionId, cardPresentationsById, language) : undefined;
    const resource = typeof action.payload?.targetDefinitionId === "number"
      ? publicCardTitle(action.payload.targetDefinitionId, cardPresentationsById, language) : undefined;
    const serverId = serverTargetIdForAction(action);
    if (source && resource && resourceRun === "bank_resource_sacrifice_remote_run")
      return actionPresentationText(locale, "actionBankResourceSacrificeRun", {source,resource});
    if (source && serverId && action.payload?.resourceSacrificeStoredGrant === true)
      return actionPresentationText(locale, "actionSpendResourceSacrificeRun", {source,server:localizedServerDisplayLabel(serverId,locale)});
    if (source && resource && serverId)
      return actionPresentationText(locale, "actionResourceSacrificeRun", {source,resource,server:localizedServerDisplayLabel(serverId,locale)});
    return action.label;
  }
  if (action.payload?.runnerAbility === "bank_strength_marker_central_run") {
    const language = locale === "de" ? "de" : "en";
    const source =
      typeof action.payload.sourceDefinitionId === "number"
        ? publicCardTitle(
            action.payload.sourceDefinitionId,
            cardPresentationsById,
            language,
          )
        : undefined;
    const breaker =
      typeof action.payload.targetDefinitionId === "number"
        ? publicCardTitle(
            action.payload.targetDefinitionId,
            cardPresentationsById,
            language,
          )
        : undefined;
    return source && breaker
      ? actionPresentationText(locale, "actionBankStrengthMarkerCentralRun", {
          source,
          breaker,
        })
      : action.label;
  }
  if (typeof action.payload?.namedIceDerezMatchingCount === "number")
    return actionPresentationText(locale, "actionTemporarilyDerezNamedIce", {
      count: action.payload.namedIceDerezMatchingCount,
    });
  if (action.payload?.runnerAbility === "remove_runner_cyber_psychosis") {
    const target =
      localizedActionDefinitionTitle(
        action.payload.cyberPsychosisHardwareDefinitionId,
        cardPresentationsById,
      ) ?? actionCard?.title;
    const position = action.payload.cyberPsychosisHardwarePosition;
    if (!target || typeof position !== "number")
      throw Error("cyber_psychosis_hardware_presentation_unbound");
    return actionPresentationText(locale, "actionRemoveCyberPsychosis", {
      target: `${target} #${position}`,
    });
  }
  if (action.payload?.runnerAbility === "remove_runner_run_quota") {
    const target =
      localizedActionDefinitionTitle(
        action.payload.runnerRunQuotaProgramDefinitionId,
        cardPresentationsById,
      ) ?? actionCard?.title;
    const position = action.payload.runnerRunQuotaProgramPosition;
    if (!target || typeof position !== "number")
      throw Error("runner_run_quota_target_presentation_unbound");
    return actionPresentationText(locale, "actionRemoveRunnerRunQuota", {
      target: `${target} #${position}`,
    });
  }
  if (action.payload?.runnerHackStrengthCounterPlacement === 3) {
    const target = localizedActionDefinitionTitle(
      action.payload.targetCardDefinitionId,
      cardPresentationsById,
    );
    const position = action.payload.targetRunnerIcebreakerPosition;
    if (!target || typeof position !== "number")
      throw Error("hack_counter_placement_presentation_unbound");
    return actionPresentationText(locale, "placeHackCountersOnBreaker", {
      target: `${target} #${position}`,
    });
  }
  if (
    action.payload?.cardImplementationEffectKind ===
    "park_and_switch_hosted_deck"
  )
    return actionPresentationText(locale, "actionSwitchHostedDeck");
  if (
    action.type === "install_card" &&
    typeof action.payload?.deckHostTargetDefinitionId === "number"
  ) {
    const host = localizedActionDefinitionTitle(
      action.payload.deckHostTargetDefinitionId,
      cardPresentationsById,
    );
    if (host)
      return actionPresentationText(locale, "actionInstallDeckInHost", {
        host,
      });
  }
  if (
    action.payload?.cardImplementationEffectKind ===
    "mutate_chosen_runner_icebreaker_counter"
  ) {
    const p = action.payload;
    const target = localizedActionDefinitionTitle(
      p.targetCardDefinitionId,
      cardPresentationsById,
    );
    if (!target || typeof p.targetRunnerIcebreakerPosition !== "number")
      throw Error("activated_breaker_counter_target_presentation_unbound");
    return actionPresentationText(
      locale,
      p.counterType === "rip"
        ? "actionRemoveRipCounter"
        : "actionAddBreakerStrengthCounter",
      { target: `${target} #${p.targetRunnerIcebreakerPosition}` },
    );
  }
  if (
    action.payload?.cardImplementationEffectKind ===
    "remove_one_public_virus_counter"
  ) {
    const p = action.payload;
    const def = localizedActionDefinitionTitle(
      p.singleVirusCounterTargetDefinitionId,
      cardPresentationsById,
    );
    const server =
      typeof p.singleVirusCounterTargetServerId === "string"
        ? localizedServerDisplayLabel(
            p.singleVirusCounterTargetServerId,
            locale,
          )
        : undefined;
    const position =
      typeof p.singleVirusCounterTargetPosition === "string"
        ? Number(p.singleVirusCounterTargetPosition.split(":")[1]) + 1
        : undefined;
    return actionPresentationText(locale, "actionSingleVirusCounterRemoval", {
      target:
        def && typeof p.singleVirusCounterTargetPublicPosition === "number"
          ? `${def} #${p.singleVirusCounterTargetPublicPosition}`
          : server && position
            ? `${server} · ICE ${position}`
            : (server ??
              actionPresentationText(locale, "actionVirusCounterCorpPool")),
      cost: action.costs[0]?.credits ?? 0,
    });
  }
  if (
    action.type === "trigger_ability" &&
    action.payload?.abilityKind === "corp_trash_installed_runner_resource"
  ) {
    const card = localizedActionDefinitionTitle(
      action.payload.sourceDefinitionId,
      cardPresentationsById,
    );
    if (!card) throw Error("corp_resource_trash_action_source_missing");
    return cardContext
      ? actionPresentationText(locale, "actionTrash")
      : actionPresentationText(locale, "actionTrashCard", { card });
  }
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "boost_icebreaker_for_run"
  ) {
    const target = localizedActionDefinitionTitle(
      action.payload.targetCardDefinitionId,
      cardPresentationsById,
    );
    const mode = action.payload.strengthBoostMode;
    const encounter =
      action.payload.strengthBoostDuration === "current_encounter";
    const amount = Number(
      mode === "die"
        ? action.payload.strengthBoostDieAmount
        : action.payload.strengthBoostAmount,
    );
    const threshold = Number(action.payload.strengthBoostDieThreshold);
    if (
      !target ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      !["safe", "die"].includes(String(mode)) ||
      !["current_encounter", "current_run"].includes(
        String(action.payload.strengthBoostDuration),
      ) ||
      (mode === "die" &&
        (!Number.isSafeInteger(threshold) || threshold < 1 || threshold > 6))
    )
      throw Error("strength_support_action_presentation_invalid");
    return actionPresentationText(
      locale,
      mode === "die"
        ? encounter
          ? "actionRollCardStrengthForEncounter"
          : "actionRollCardStrengthForRun"
        : encounter
          ? "actionBoostCardStrengthForEncounter"
          : "actionBoostCardStrengthForRun",
      { target, amount, threshold },
    );
  }
  const title =
    (action.type === "repair_card" &&
    actionCard?.known &&
    actionCard.instanceId === action.source
      ? (publicCardTitle(
          actionCard.definitionId,
          cardPresentationsById,
          locale,
        ) ?? actionCard.title)
      : null) ??
    visibleRezCardTitle(action, actionCard, cardPresentationsById) ??
    localizedActionCardTitle(action, cardPresentationsById);
  const named = (
    key:
      | "actionUseNamedCardAbility"
      | "actionInstallCard"
      | "actionPlayCard"
      | "actionAdvanceNamedCard"
      | "actionScoreCard"
      | "actionRezCard"
      | "actionOverloadCard"
      | "actionMaintainCard"
      | "actionReserveNamedHostedCredits"
      | "actionReleaseNamedHostedCredits"
      | "actionTrashCard"
      | "actionStealCard",
    fallbackKey:
      | "actionUseCardAbility"
      | "actionInstall"
      | "actionPlay"
      | "actionAdvance"
      | "actionScore"
      | "actionRez"
      | "actionEnterMaintenance"
      | "actionRepairCard"
      | "actionReserveHostedCredits"
      | "actionReleaseHostedCredits"
      | "actionTrash"
      | "actionSteal"
      | "actionStealAgenda",
  ): string =>
    title && !cardContext
      ? actionPresentationText(locale, key, { card: title })
      : actionPresentationText(locale, fallbackKey);
  switch (action.type) {
    case "set_hosted_credit_reservation":
      return action.payload?.reserveHostedCredits === true
        ? named("actionReserveNamedHostedCredits", "actionReserveHostedCredits")
        : named(
            "actionReleaseNamedHostedCredits",
            "actionReleaseHostedCredits",
          );
    case "mandatory_draw":
      return actionPresentationText(locale, "actionMandatoryDraw");
    case "gain_credit": {
      if (action.source === "basic_action")
        return actionPresentationText(locale, "actionGainCredit");
      const amount = localizedActionCreditAmount(action);
      return amount !== null
        ? actionPresentationText(locale, "actionTakeCredits", {
            count: amount,
            credits: actionPresentationNoun(locale, "credit", amount),
          })
        : named("actionUseNamedCardAbility", "actionUseCardAbility");
    }
    case "draw_card":
      return actionPresentationText(locale, "actionDrawCard");
    case "activated_card_ability":
      if (
        action.payload?.cardImplementationEffectKind ===
        "rotate_ordered_runner_program_host"
      )
        return actionPresentationText(locale, "actionRotateOrderedProgram");
      return named("actionUseNamedCardAbility", "actionUseCardAbility");
    case "trigger_ability":
      return named("actionUseNamedCardAbility", "actionUseCardAbility");
    case "install_card":
      return (
        serverInstallActionLabel(action, locale) ??
        named("actionInstallCard", "actionInstall")
      );
    case "play_event":
    case "play_operation":
      return named("actionPlayCard", "actionPlay");
    case "advance_card":
      return named("actionAdvanceNamedCard", "actionAdvance");
    case "score_agenda":
      return named("actionScoreCard", "actionScore");
    case "start_run": {
      const serverId = serverTargetIdForAction(action);
      if (
        serverId &&
        action.payload?.runnerAbility === "strength_marker_central_run"
      ) {
        const language = locale === "de" ? "de" : "en";
        const source =
          typeof action.payload.sourceDefinitionId === "number"
            ? publicCardTitle(
                action.payload.sourceDefinitionId,
                cardPresentationsById,
                language,
              )
            : undefined;
        const breaker =
          typeof action.payload.targetDefinitionId === "number"
            ? publicCardTitle(
                action.payload.targetDefinitionId,
                cardPresentationsById,
                language,
              )
            : undefined;
        if (source && action.payload.strengthMarkerStoredGrant === true)
          return actionPresentationText(
            locale,
            "actionSpendStrengthMarkerCentralRun",
            { source, server: localizedServerDisplayLabel(serverId, locale) },
          );
        if (source && breaker)
          return actionPresentationText(
            locale,
            "actionStrengthMarkerCentralRun",
            {
              source,
              breaker,
              server: localizedServerDisplayLabel(serverId, locale),
            },
          );
        return action.label;
      }
      return serverId
        ? actionPresentationText(locale, "actionRunOn", {
            server: localizedServerDisplayLabel(serverId, locale),
          })
        : actionPresentationText(locale, "groupRun");
    }
    case "jack_out": {
      const amount = action.costs.reduce(
        (sum, entry) => sum + (entry.credits ?? 0),
        0,
      );
      return amount > 0
        ? actionPresentationText(locale, "actionJackOutWithCost", {
            amount,
            credits: actionPresentationNoun(locale, "credit", amount),
          })
        : actionPresentationText(locale, "actionJackOut");
    }
    case "rez_ice":
    case "rez_card":
      return named("actionRezCard", "actionRez");
    case "decline_rez":
      return actionPresentationText(locale, "actionDeclineRez");
    case "enter_maintenance":
      return named("actionOverloadCard", "actionEnterMaintenance");
    case "decline_maintenance":
      return actionPresentationText(locale, "actionDeclineMaintenance");
    case "repair_card": {
      const payment = maintenancePaymentLabel(
        action,
        cardPresentationsById,
        locale,
      );
      const base = named("actionMaintainCard", "actionRepairCard");
      if (action.payload?.maintenanceReserveId) {
        const reserve = localizedActionDefinitionTitle(
          action.payload.maintenanceReserveDefinitionId,
          cardPresentationsById,
        );
        const id = action.payload.maintenanceReserveServerId;
        if (
          !reserve ||
          typeof id !== "string" ||
          typeof action.costs[0]?.credits !== "number"
        )
          throw Error("maintenance_reserve_label_invalid");
        return actionPresentationText(locale, "actionMaintainWithReserve", {
          base,
          reserve,
          server: localizedServerDisplayLabel(id, locale),
          credits: action.costs[0].credits,
        });
      }
      return payment ? `${base} (${payment})` : base;
    }
    case "continue_run":
      return actionPresentationText(locale, "actionContinueRun");
    case "access_card":
      return actionPresentationText(locale, "actionAccessCard");
    case "decline_trash": {
      const gain = action.payload?.accessAgendaDeclineGainCredits;
      if (typeof gain === "number" && Number.isSafeInteger(gain) && gain >= 0)
        return actionPresentationText(locale, "actionDeclineAgendaForCredits", {
          credits: gain,
        });
      if (
        typeof action.payload?.agendaVoluntaryDeclineSourceDefinitionId ===
        "number"
      )
        return actionPresentationText(locale, "actionDeclineAgendaVoluntarily");
      return actionPresentationText(locale, "actionFinishAccess");
    }
    case "steal_agenda":
      return named("actionStealCard", "actionStealAgenda");
    case "trash_accessed_card":
    case "trash_resource":
      return named("actionTrashCard", "actionTrash");
    case "pump_breaker":
      return actionPresentationText(locale, "actionStrengthIncrease", {
        amount: signedPumpStrengthAmount(action),
      });
    case "break_subroutine": {
      const indexes = selectedSubroutineIndexes(action);
      if (action.payload?.breakerReturnsToGripOnBreak === true)
        return actionPresentationText(locale, "actionBreakAndReturnToGrip", {
          number: (indexes[0] ?? 0) + 1,
        });
      if (indexes.length > 1)
        return actionPresentationText(
          locale,
          "actionBreakNumberedSubroutines",
          {
            numbers: indexes.map((index) => index + 1).join(", "),
          },
        );
      const count = Number(action.payload?.breakSubroutineCount ?? 1);
      const subroutineIndex = indexes[0];
      return subroutineIndex !== undefined &&
        Number.isInteger(subroutineIndex) &&
        subroutineIndex >= 0
        ? actionPresentationText(locale, "actionBreakSubroutine", {
            number: subroutineIndex + 1,
          })
        : count > 1
          ? actionPresentationText(locale, "actionBreakSubroutines", { count })
          : actionPresentationText(locale, "actionBreakSubroutine", {
              number: 1,
            });
    }
    case "remove_tag":
      return actionPresentationText(locale, "actionRemoveTag");
    case "purge_virus_counters":
    case "purge_runner_virus_counters":
      return actionPresentationText(locale, "actionPurgeVirusCounters");
    case "forgo_action":
      return actionPresentationText(locale, "actionForgoAction");
    case "end_turn": {
      const expected = action.payload?.runnerRunHistoryEndTurnGainQuote;
      return typeof expected === "number" && expected > 0
        ? actionPresentationText(locale, "actionEndTurnWithRunIncome", {
            amount: expected,
          })
        : actionPresentationText(locale, "actionEndTurn");
    }
    case "move_to_set_aside":
      return actionPresentationText(locale, "actionMoveToSetAside");
    case "move_to_removed_from_game":
      return actionPresentationText(locale, "actionMoveToRemoved");
    case "return_from_set_aside":
      return actionPresentationText(locale, "actionReturnFromSetAside");
    case "change_card_control":
      return actionPresentationText(locale, "actionChangeControl");
    case "stop_restricted_action_sequence":
      return actionPresentationText(locale, "actionStopInstallSequence");
    case "resolve_choice":
      return actionPresentationText(locale, "actionConfirmDecision");
    default:
      return actionPresentationText(locale, "actionGeneric");
  }
}
