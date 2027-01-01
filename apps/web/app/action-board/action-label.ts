import type { LegalAction } from "../../lib/presented-player-view";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import { upgradeExchangeActionPresentation } from "../../i18n/upgrade-exchange-action-presentation";
import {
  localizedServerDisplayLabel,
  serverTargetIdForAction,
} from "./servers";
import { normalAdvanceActionPresentation } from "../normal-advance-actions";
import { virusHandActionPresentation } from "../../i18n/virus-hand-action-presentation";
import { actionPresentationText } from "../../i18n/action-presentation";
import type { VisibleCard } from "@netgrid/shared";
import { localizedActionButtonLabel } from "./localized-label";
import { isCorpEncounterPassAction } from "./automatic-actions";
import { serverInstallActionLabel } from "./install";
import { postPassActionButtonLabel } from "./post-pass";
import { localizedCardCapabilityActionLabel } from "../../i18n/card-capability-action-translations";
import { normalizeVisibleTerms, stripActionSourcePrefix } from "./terminology";
import { stealAgendaActionButtonLabel } from "./access";
import {
  pumpBreakerActionLabel,
  breakSubroutineActionLabel,
} from "./subroutines";
import { actionHasAbility } from "../action-payload";
import { isApproachIceExposeAction } from "./action-context";
import {
  approachIceExposeActionLabel,
  resourceAbilityContextLabel,
} from "./abilities";

export function cardActionModePresentation(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
) {
  return (
    upgradeExchangeActionPresentation(
      action,
      cardPresentationsById,
      locale,
      (server) => localizedServerDisplayLabel(server, locale),
    ) ??
    normalAdvanceActionPresentation(action, cardPresentationsById, locale) ??
    virusHandActionPresentation(
      action,
      cardPresentationsById,
      locale,
      (server) => localizedServerDisplayLabel(server, locale),
    )
  );
}

export function iceReservePreparationActionLabel(
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | undefined {
  if (action.payload?.corpIceReserveAction !== "prepare") return;
  const id = action.payload.targetDefinitionId;
  const title = publicCardTitle(
    typeof id === "number" ? id : undefined,
    cardPresentationsById,
    locale,
  );
  if (!title) throw Error("ice_reserve_prepare_target_missing");
  return actionPresentationText(
    locale,
    action.payload.iceReserveFromHq
      ? "actionPrepareIceReserveHq"
      : "actionPrepareIceReserve",
    {
      card: title,
    },
  );
}

export function actionButtonLabel(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
  actionCard?: VisibleCard,
): string {
  if (
    action.type === "end_turn" &&
    action.payload?.runnerEndTurnActionsForgone !== undefined
  )
    return actionPresentationText(locale, "actionBeginTurnEnd");
  if (
    action.payload?.actionEconomyAbility === "pass_restricted_install_window" ||
    action.payload?.runnerEndRunPairAction !== undefined ||
    (action.type === "end_turn" &&
      action.payload?.runnerRunHistoryEndTurnGainQuote !== undefined)
  )
    return localizedActionButtonLabel(action, locale, cardPresentationsById, actionCard);
  if (action.payload?.runnerAbility === "bank_hardware_trash_restricted_run") {
    const target = action.payload.targetDefinitionId;
    const hardware = publicCardTitle(typeof target === "number" ? target : undefined,
      cardPresentationsById, locale);
    return actionPresentationText(locale, "actionBankHardwareTrashRun", {
      hardware: hardware ?? actionPresentationText(locale, "actionHardwareCostTarget"),
    });
  }
  if (action.payload?.runnerAbility === "spend_hardware_trash_restricted_run") {
    const server = serverTargetIdForAction(action);
    if (server) return actionPresentationText(locale, "actionSpendHardwareTrashRun", {
      server: localizedServerDisplayLabel(server, locale),
    });
  }
  if (action.payload?.mandatoryRunOnlyAction===true) {
    const target=serverTargetIdForAction(action);
    const id=action.payload.mandatoryRunSourceDefinitionId;
    const source=publicCardTitle(typeof id==="number"?id:undefined,cardPresentationsById,locale);
    if(target&&source)
      return actionPresentationText(locale,"actionMandatoryRunOnly",{source,server:localizedServerDisplayLabel(target,locale)});
  }
  if (action.payload?.selectiveVirusRemovalMode === "turn_start")
    return actionPresentationText(locale,"actionSelectiveVirusAtTurnStart");
  if (action.type === "trigger_ability" &&
      (action.payload?.criticalPathMode === "click" || action.payload?.criticalPathMode === "credits"))
    return actionPresentationText(locale,
      action.payload.criticalPathMode === "click" ? "actionCriticalPathClick" : "actionCriticalPathCredits");

  if (action.payload?.runnerTitleRecall === true) {
    const { runnerTitleRecallTargetDefinitionId, runnerTitleRecallCopyCount } = action.payload;
    const target = publicCardTitle(
      typeof runnerTitleRecallTargetDefinitionId === "number" ? runnerTitleRecallTargetDefinitionId : undefined,
      cardPresentationsById,
      locale,
    );
    if (target && typeof runnerTitleRecallCopyCount === "number")
      return actionPresentationText(locale, "actionRunnerTitleRecall", { target, count: runnerTitleRecallCopyCount });
  }
  if (action.payload?.installedArchivesRecovery === true)
    return actionPresentationText(
      locale,
      action.payload.installedArchivesRecoveryTargetType === "upgrade"
        ? "actionRecoverUpgradeFromArchives"
        : "actionRecoverIceFromArchives",
    );
  if (
    action.type === "trigger_ability" &&
    action.payload?.corpRootSupportMode === "install"
  )
    return actionPresentationText(locale, "actionRootSupportInstall");
  if (
    action.type === "trigger_ability" &&
    action.payload?.corpRootSupportMode === "move"
  ) {
    const {
      targetDefinitionId,
      targetTitle,
      fromServerId,
      targetRootPosition,
    } = action.payload;
    const destination = serverTargetIdForAction(action);
    if (
      typeof fromServerId === "string" &&
      destination &&
      typeof targetRootPosition === "number"
    ) {
      const card =
        publicCardTitle(
          typeof targetDefinitionId === "number"
            ? targetDefinitionId
            : undefined,
          cardPresentationsById,
          locale,
        ) ?? (typeof targetTitle === "string" ? targetTitle : undefined);
      if (card)
        return actionPresentationText(locale, "actionRootSupportMove", {
          card,
          from: localizedServerDisplayLabel(fromServerId, locale),
          to: localizedServerDisplayLabel(destination, locale),
          position: targetRootPosition,
        });
    }
  }
  if (
    action.type === "install_card" &&
    action.payload?.runnerHardwareInstallReservePayment === true
  ) {
    const amount = action.payload.runnerInstallPaymentHostedCredits;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("hardware_install_reserve_payment_label_unbound");
    return actionPresentationText(
      locale,
      amount
        ? "actionInstallHardwareWithBits"
        : "actionInstallHardwareWithoutBits",
      { amount },
    );
  }
  if (
    action.type === "install_card" &&
    action.payload?.runnerDeckInstallPayment === true
  ) {
    const amount = action.payload.runnerInstallPaymentHostedCredits;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("deck_install_payment_label_unbound");
    return actionPresentationText(
      locale,
      amount ? "actionInstallDeckWithBits" : "actionInstallDeckWithoutBits",
      { amount },
    );
  }
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "license_trash_rd_top"
  )
    return actionPresentationText(locale, "actionLicenseTrashRdTop");
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerAbility === "license_break_encounter"
  )
    return actionPresentationText(locale, "actionLicenseEncounterBreak");
  const licenseSubtype = action.payload?.licenseAgendaSubtype;
  if (
    (action.type === "install_card" || action.type === "trigger_ability") &&
    (licenseSubtype === "black_ops" ||
      licenseSubtype === "gray_ops" ||
      licenseSubtype === "research")
  ) {
    const subtypeLabel = actionPresentationText(
      locale,
      licenseSubtype === "black_ops"
        ? "actionLicenseAgendaBlackOps"
        : licenseSubtype === "gray_ops"
          ? "actionLicenseAgendaGrayOps"
          : "actionLicenseAgendaResearch",
    );
    return actionPresentationText(
      locale,
      action.type === "install_card"
        ? "actionInstallAgendaLicense"
        : "actionChangeAgendaLicense",
      { subtype: subtypeLabel },
    );
  }
  const zeroSubtype =
    action.payload?.cardImplementationRunBaseStrengthZeroSubtype;
  if (
    action.type === "activated_card_ability" &&
    (zeroSubtype === "code_gate" || zeroSubtype === "wall")
  ) {
    const server = serverTargetIdForAction(action);
    if (!server) throw Error("license_base_strength_run_target_missing");
    return actionPresentationText(locale, "actionLicenseRunBaseZero", {
      server: localizedServerDisplayLabel(server, locale),
      ice: actionPresentationText(
        locale,
        zeroSubtype === "code_gate"
          ? "actionLicenseIceCodeGates"
          : "actionLicenseIceWalls",
      ),
    });
  }
  if (
    action.type === "activated_card_ability" &&
    typeof action.payload?.protectedRunEncounterStrengthIncrease === "number"
  ) {
    const server = serverTargetIdForAction(action);
    if (!server) throw Error("protected_run_target_server_missing");
    return actionPresentationText(locale, "actionProtectedRun", {
      server: localizedServerDisplayLabel(server, locale),
      strength: action.payload.protectedRunEncounterStrengthIncrease,
    });
  }
  if (
    action.type === "play_event" &&
    typeof action.payload?.runRezLockTargetPosition === "number"
  ) {
    const server = serverTargetIdForAction(action);
    if (!server) throw Error("run_rez_lock_target_server_missing");
    return actionPresentationText(locale, "actionRunAndLockIceRez", {
      server: localizedServerDisplayLabel(server, locale),
      position: action.payload.runRezLockTargetPosition,
    });
  }
  if (
    action.type === "trash_accessed_card" &&
    typeof action.payload?.cyberpunkBreachTrashSource === "number"
  ) {
    const remaining = action.payload.cyberpunkBreachFreeTrashes;
    if (
      typeof remaining !== "number" ||
      !Number.isSafeInteger(remaining) ||
      remaining < 1
    )
      throw Error("action_cyberpunk_trash_budget_invalid");
    return actionPresentationText(locale, "actionCyberpunkBreachTrash", {
      remaining,
    });
  }
  if (action.payload?.runnerAbility === "bank_stored_access_trash_run")
    return actionPresentationText(locale,"actionStoredAccessTrashBank");
  if (action.payload?.runnerAbility === "shuffle_grip_and_redraw")
    return actionPresentationText(locale,"actionStoredAccessTrashRedraw");
  if (action.payload?.runnerAbility === "spend_stored_access_trash_run") {
    const server=serverTargetIdForAction(action);
    if (server) return actionPresentationText(locale,"actionStoredAccessTrashRun",{server:localizedServerDisplayLabel(server,locale)});
  }
  if (typeof action.payload?.storedAccessTrashOfferSourceDefinitionId === "number")
    return actionPresentationText(locale,"actionStoredAccessTrashCurrent");
  if (action.payload?.runnerAbility === "runner_distinct_fort_run_programme")
    return actionPresentationText(locale,"actionDistinctFortProgramme");
  if (action.payload?.runnerAbility === "runner_distinct_fort_run_programme_forfeit")
    return actionPresentationText(locale,"actionDistinctFortProgrammeForfeit");
  if (action.payload?.runnerAbility === "paid_strength_bound_stealth_trash") {
    const cost = publicCardTitle(
      Number(action.payload.stealthTrashCostDefinitionId),
      cardPresentationsById,
      locale,
    );
    const target = publicCardTitle(
      Number(action.payload.targetIceDefinitionId),
      cardPresentationsById,
      locale,
    );
    if (!cost || !target) return normalizeVisibleTerms(action.label);
    return actionPresentationText(locale, "actionTrashStealthToTrashIce", {
      cost,
      target,
      n: String(action.payload.stealthTrashCostOption),
      total: String(action.payload.stealthTrashCostOptions),
    });
  }
  if (
    action.type === "break_subroutine" &&
    action.payload?.breakerDrainsAllStealthOnUse === true
  ) {
    return actionPresentationText(locale, "actionTrashBreakDrainStealth", {
      count: action.subroutineIndexes?.length ?? 0,
    });
  }
  if (
    action.payload?.runnerAbility === "paid_strength_bound_stealth_pass" ||
    action.payload?.runnerAbility === "paid_strength_bound_stealth_boost"
  ) {
    return actionPresentationText(
      locale,
      action.payload.runnerAbility === "paid_strength_bound_stealth_pass"
        ? "actionStealthStrengthPass"
        : "actionStealthStrengthBoost",
      {},
    );
  }
  if (action.payload?.runnerAbility === "remove_icebreaker_rip_counter" ||
      action.payload?.runnerAbility === "remove_program_murphy_counter") {
    const id = action.payload.sourceDefinitionId;
    const target =
      publicCardTitle(
        typeof id === "number" ? id : undefined,
        cardPresentationsById,
        locale === "de" ? "de" : "en",
      ) ??
      (typeof action.payload.sourceTitle === "string"
        ? action.payload.sourceTitle
        : undefined);
    if (!target) throw Error("rip_removal_target_title_missing");
    return actionPresentationText(locale, action.payload.runnerAbility === "remove_program_murphy_counter"
      ? "actionRemoveMurphyCounter" : "actionRemoveRipCounter", { target });
  }
  if (action.payload?.requiredInstallRun === "start") {
    const server = serverTargetIdForAction(action);
    if (!server) throw Error("required_install_run_target_missing");
    return actionPresentationText(locale, "actionRequiredInstallRun", {
      server: localizedServerDisplayLabel(server, locale),
    });
  }
  if (action.payload?.requiredInstallRun === "unavailable")
    return actionPresentationText(
      locale,
      "actionRequiredInstallRunUnavailable",
    );
  if (
    action.payload?.runnerAbility === "boost_icebreaker_for_run" ||
    (action.type === "trigger_ability" &&
      action.payload?.abilityKind === "corp_trash_installed_runner_resource")
  )
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
    );
  const reserve = iceReservePreparationActionLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (reserve) return reserve;
  if (isCorpEncounterPassAction(action))
    return actionPresentationText(locale, "actionCorpEncounterPass");
  if (
    action.type === "install_card" &&
    action.payload?.placement === "ice" &&
    typeof action.payload.iceInstallIndex === "number"
  ) {
    const label = serverInstallActionLabel(action, locale);
    if (!label) throw Error("ice_install_position_target_missing");
    return label;
  }
  const mode = cardActionModePresentation(
    action,
    cardPresentationsById,
    locale,
  );
  if (mode) return mode.label;
  const postPassLabel = postPassActionButtonLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (postPassLabel) return postPassLabel;
  if (
    action.type === "enter_maintenance" ||
    action.type === "decline_maintenance" ||
    action.type === "repair_card" ||
    action.type === "set_hosted_credit_reservation"
  )
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
    );
  const capabilityLabel = localizedCardCapabilityActionLabel(action, locale);
  if (capabilityLabel)
    return capabilityActionRunTargetLabel(action, capabilityLabel, locale);
  if (action.type === "play_event" && action.payload?.runnerEventRun === true)
    return capabilityActionRunTargetLabel(
      action,
      localizedActionButtonLabel(
        action,
        locale,
        cardPresentationsById,
        actionCard,
      ),
      locale,
    );
  if (locale !== "de" || action.type === "jack_out")
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
    );
  switch (action.type) {
    case "mandatory_draw":
      return "Pflichtkarte ziehen";
    case "gain_credit":
      return action.source === "basic_action"
        ? "Credit nehmen"
        : normalizeVisibleTerms(action.label);
    case "draw_card":
      return "Karte ziehen";
    case "install_card":
      return (
        (action.payload?.rootReplacement
          ? serverInstallActionLabel(action, locale)
          : null) ?? normalizeVisibleTerms(action.label)
      );
    case "activated_card_ability":
      return normalizeVisibleTerms(action.label || "Kartenfähigkeit nutzen");
    case "decline_rez":
      return normalizeVisibleTerms(action.label || "Nicht rezzen");
    case "continue_run":
      return normalizeVisibleTerms(action.label || "Run fortsetzen");
    case "access_card":
      return "Zugriff auf Karte";
    case "decline_trash": {
      const gain = action.payload?.accessAgendaDeclineGainCredits;
      return typeof gain === "number" && Number.isSafeInteger(gain) && gain >= 0
        ? `Agenda nicht stehlen · ${gain} Credits erhalten`
        : typeof action.payload?.agendaVoluntaryDeclineSourceDefinitionId ===
            "number"
          ? "Agenda freiwillig nicht stehlen"
          : "Zugriff abschließen";
    }
    case "steal_agenda":
      return stealAgendaActionButtonLabel(action);
    case "advance_card":
      return "Installation ausbauen";
    case "end_turn":
      return "Zug beenden";
    case "stop_restricted_action_sequence":
      return normalizeVisibleTerms(
        action.label || "Installationssequenz beenden",
      );
    case "resolve_choice":
      return normalizeVisibleTerms(action.label || "Entscheidung bestätigen");
    case "pump_breaker":
      return pumpBreakerActionLabel(action);
    case "break_subroutine":
      return breakSubroutineActionLabel(action);
    case "trigger_ability":
      return triggerAbilityActionLabel(action, false, cardPresentationsById);
    default:
      return normalizeVisibleTerms(action.label);
  }
}

export function capabilityActionRunTargetLabel(
  action: LegalAction,
  label: string,
  locale: AppLocale,
): string {
  if (action.type !== "play_event" || action.payload?.runnerEventRun !== true)
    return label;
  const serverId = serverTargetIdForAction(action);
  if (!serverId) throw new Error("card_action_run_target_missing");
  return `${label} (${localizedServerDisplayLabel(serverId, locale)})`;
}

export function triggerAbilityActionLabel(
  action: LegalAction,
  compact = false,
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  if (actionHasAbility(action, "self_modifying_code_install_program")) {
    return compact
      ? "Programm suchen"
      : "Trashen: Programm aus Stack installieren";
  }
  if (isApproachIceExposeAction(action)) {
    return approachIceExposeActionLabel(action);
  }
  return (
    resourceAbilityContextLabel(action, cardPresentationsById) ??
    (compact
      ? cardContextFallbackLabel(action)
      : normalizeVisibleTerms(action.label))
  );
}

export function cardContextFallbackLabel(action: LegalAction): string {
  return stripActionSourcePrefix(action.label || actionButtonLabel(action));
}
