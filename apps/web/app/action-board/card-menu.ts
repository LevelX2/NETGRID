import { installedActionLabel } from "./installed-actions";
import { displayedHand } from "../../lib/card-order";
import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import {
  type InstallMenuLabel,
  hasInstallPayment,
  installPaymentLabels,
  isRunnerProgramInstallContextAction,
  runnerProgramInstallContextLabel,
  installHostLabel,
  programInstallVariantLabel,
  installContextLabel,
  isNewRemoteInstallAction,
} from "./install";
import {
  iceReservePreparationActionLabel,
  capabilityActionRunTargetLabel,
  cardActionModePresentation,
  actionButtonLabel,
  cardContextFallbackLabel,
  triggerAbilityActionLabel,
} from "./action-label";
import { installedCardPlayCostLabel } from "../installed-card-play-cost-presentation";
import {
  scoredAgendaAbilityContextLabel,
  installedCardAbilityContextLabel,
} from "./abilities";
import { postPassActionButtonLabel } from "./post-pass";
import {
  installedIceActionTargetDetail,
  installedIceTargetPresentation,
  actionTargetDetail,
  sparePartTargetDetail,
  archivesRootInstallActionTargetDetail,
  operationIceRezActionLabel,
} from "./targets";
import {
  localizedServerDisplayLabel,
  serverTargetIdForAction,
  serverDisplayLabel,
} from "./servers";
import {
  actionPresentationNoun,
  actionPresentationText,
} from "../../i18n/action-presentation";
import { viewRezActionLabel, rezCardForAction, rezActionLabel } from "./rez";
import type { VisibleCard } from "@netgrid/shared";
import { localizedActionButtonLabel } from "./localized-label";
import { localizedCardCapabilityActionLabel } from "../../i18n/card-capability-action-translations";
import {
  normalizeVisibleTerms,
  stripTrailingActionSourceParenthetical,
} from "./terminology";
import {
  pumpBreakerActionLabel,
  breakSubroutineActionLabel,
} from "./subroutines";
import { stealCostPaymentLabel } from "./access";
import { normalAdvancePresentationActions } from "../normal-advance-actions";

export type CardMenuLabel =
  | InstallMenuLabel
  | "sparePart"
  | "amountTarget"
  | "iceFort"
  | "iceHeading"
  | "icePosition";

export function boardCardActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
  menuLabel: CardMenuLabel = "full",
): string {
  if (
    menuLabel === "iceFort" ||
    menuLabel === "iceHeading" ||
    menuLabel === "icePosition"
  ) {
    const server = action.payload?.serverId;
    const index = action.payload?.iceInstallIndex;
    if (typeof server !== "string" || !server || typeof index !== "number")
      throw Error("ice_install_position_target_missing");
    if (menuLabel === "icePosition")
      return actionPresentationText(locale, "actionInstallIcePosition", {
        position: index + 1,
      });
    const fort = actionPresentationText(locale, "actionInstallProtectServer", {
      server: localizedServerDisplayLabel(server, locale),
    });
    return menuLabel === "iceFort"
      ? fort
      : actionPresentationText(locale, "actionInstallIceHeading", { fort });
  }
  if (menuLabel === "amountTarget") {
    const rootId = action.payload?.partitionTargetCardId;
    if (rootId !== undefined) {
      for (const server of view.servers) {
        const position = server.root.findIndex((c) => c.instanceId === rootId);
        const card = server.root[position];
        if (!card?.known) continue;
        const title =
          publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
          card.title;
        if (!title) throw Error("partition_target_title_missing");
        return `${title} (${localizedServerDisplayLabel(server.id, locale)} · ${position + 1})`;
      }
      throw Error("partition_target_missing");
    }
    if (action.type === "rez_ice" || action.type === "rez_card") {
      for (const server of view.servers) {
        const index = server.ice.findIndex(
          (c) => c.instanceId === action.source,
        );
        if (index >= 0)
          return installedIceTargetPresentation(server.id, index, null, locale);
      }
    }
    const target = installedIceActionTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
      "",
    );
    // A temporary encounter has no installed slot.
    const encountered = view.run?.encounteredIce;
    if (
      !target &&
      action.type === "pump_breaker" &&
      encountered?.known &&
      encountered.instanceId === action.payload?.iceId
    ) {
      const title =
        publicCardTitle(
          encountered.definitionId,
          cardPresentationsById,
          locale,
        ) ?? encountered.title;
      if (title) return title;
    }
    if (!target) throw Error("amount_action_target_missing");
    return target;
  }
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerDiscardHardwareSalvage === true
  ) {
    const id = action.payload.salvageDiscardDefinitionId;
    const reward = action.payload.salvageRewardCredits;
    const discard =
      typeof id === "number" &&
      publicCardTitle(id, cardPresentationsById, locale);
    if (
      !discard ||
      typeof reward !== "number" ||
      !Number.isSafeInteger(reward) ||
      reward < 0
    )
      throw Error("runner_hardware_salvage_menu_unbound");
    return actionPresentationText(locale, "actionHardwareSalvage", {
      discard,
      reward,
    });
  }
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerCoreDamageRepair === true
  ) {
    const cost = action.costs[0]?.credits;
    if (typeof cost !== "number" || !Number.isSafeInteger(cost) || cost < 0)
      throw Error("runner_core_damage_repair_menu_unbound");
    return actionPresentationText(locale, "actionRepairCoreDamage", { cost });
  }
  if (
    action.type === "trigger_ability" &&
    action.payload?.runnerDiscardPriceInspection === true
  ) {
    const id = action.payload.runnerDiscardPriceInspectionTargetDefinitionId;
    const price = action.payload.runnerDiscardPriceInspectionQuote;
    const discard =
      typeof id === "number" &&
      publicCardTitle(id, cardPresentationsById, locale);
    if (
      !discard ||
      typeof price !== "number" ||
      !Number.isSafeInteger(price) ||
      price < 0
    )
      throw Error("runner_discard_price_hq_label_unbound");
    return actionPresentationText(locale, "actionRunnerDiscardPriceHq", {
      discard,
      price,
    });
  }
  if (
    action.type === "trigger_ability" &&
    (action.payload?.runnerDiscardForRootTrash === true ||
      action.payload?.runnerDiscardForBlackIce === true)
  ) {
    const discardId = action.payload.runnerRootTrashDiscardDefinitionId;
    const targetId = action.payload.runnerRootTrashTargetDefinitionId;
    const discard =
      typeof discardId === "number" &&
      publicCardTitle(discardId, cardPresentationsById, locale);
    const target =
      typeof targetId === "number" &&
      publicCardTitle(targetId, cardPresentationsById, locale);
    if (!discard || !target)
      throw Error("runner_discard_public_root_label_unbound");
    return actionPresentationText(
      locale,
      action.payload.runnerDiscardForBlackIce === true
        ? "actionRunnerDiscardForBlackIce"
        : "actionRunnerDiscardForRoot",
      {
        discard,
        target,
        price: Number(action.payload.runnerRootTrashDiscardPrice),
        threshold: Number(action.payload.runnerRootTrashThreshold),
      },
    );
  }
  if (
    action.type === "trigger_ability" &&
    action.payload?.abilityKind === "corp_return_installed_runner_resource"
  ) {
    const id = action.payload.sourceDefinitionId;
    const target =
      typeof id === "number" &&
      publicCardTitle(id, cardPresentationsById, locale);
    if (!target) throw Error("corp_runner_resource_return_label_unbound");
    return actionPresentationText(locale, "actionPaidReturnRunnerResource", {
      target,
      amount: Number(action.payload.trashCostPaid),
    });
  }
  if (
    action.type === "play_operation" &&
    action.payload?.runnerPublicZoneMode !== undefined
  ) {
    if (action.payload.runnerPublicZoneMode === "look_grip")
      return actionPresentationText(locale, "actionInspectRunnerGrip");
    const targetId = action.payload.runnerPublicZoneTargetDefinitionId;
    const target =
      typeof targetId === "number" &&
      publicCardTitle(targetId, cardPresentationsById, locale);
    if (!target) throw Error("operation_public_zone_target_label_unbound");
    return actionPresentationText(
      locale,
      action.payload.runnerPublicZoneMode === "trash_resource"
        ? "actionTrashPublicUniqueResource"
        : "actionRemoveRunnerHeapCard",
      { target },
    );
  }
  if (
    action.type === "play_operation" &&
    typeof action.payload?.operationRdTrashAmount === "number"
  )
    return actionPresentationText(locale, "actionTrashRdForIncome", {
      count: action.payload.operationRdTrashAmount,
      cards: actionPresentationNoun(
        locale,
        "card",
        action.payload.operationRdTrashAmount,
      ),
      credits: Number(action.payload.operationRdTrashCredits),
    });
  if (
    action.type === "play_operation" &&
    action.payload?.operationInnermostIcePrivateId !== undefined
  ) {
    const card = view.own.gripOrHq.find(
      (c) =>
        c.known &&
        c.instanceId === action.payload?.operationInnermostIcePrivateId,
    );
    const serverId = serverTargetIdForAction(action);
    if (!card || !serverId)
      throw Error("corp_innermost_install_menu_target_unbound");
    const name =
      publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
      card.title;
    if (!name) throw Error("corp_innermost_install_menu_title_unbound");
    const position = displayedHand(view).indexOf(card) + 1;
    return actionPresentationText(
      locale,
      "actionInstallIceInnermostWithOperation",
      {
        card: name,
        position,
        server: localizedServerDisplayLabel(serverId, locale),
      },
    );
  }
  if (menuLabel === "sparePart") {
    const target = sparePartTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
    );
    if (!target) throw Error("spare_part_menu_target_missing");
    return target;
  }
  if (hasInstallPayment(action))
    return installPaymentLabels(view, action, cardPresentationsById, locale)[
      menuLabel
    ];
  const reserve = iceReservePreparationActionLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (reserve) return reserve;
  const playCost = installedCardPlayCostLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (playCost) return capabilityActionRunTargetLabel(action, playCost, locale);
  const installed = installedActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
    "card",
  );
  if (installed) return installed;
  const mode = cardActionModePresentation(
    action,
    cardPresentationsById,
    locale,
  );
  if (mode) return mode.label;
  const archivesTarget = archivesRootInstallActionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (archivesTarget)
    return `${actionButtonLabel(action, cardPresentationsById, locale)} (${archivesTarget})`;
  const operationRezLabel = operationIceRezActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (operationRezLabel) return operationRezLabel;
  if (action.type === "rez_card" || action.type === "rez_ice")
    return viewRezActionLabel(view, action, cardPresentationsById, locale);
  if (
    isRunnerProgramInstallContextAction(action) &&
    (action.payload?.hostOnCardId || action.payload?.selectedSubtype)
  )
    return programInstallVariantLabel(
      view,
      action,
      cardPresentationsById,
      locale,
      runnerProgramInstallContextLabel(
        action,
        locale,
        installHostLabel(view, action, cardPresentationsById, locale),
      ),
    );
  const label = contextualCardActionLabel(
    action,
    cardPresentationsById,
    locale,
    rezCardForAction(view, action),
  );
  const target = actionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
    label,
  );
  return target ? `${label} (${target})` : label;
}

export function contextualCardActionLabel(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
  actionCard?: VisibleCard,
): string {
  if (action.type === "play_event" && action.payload?.runRezLockTargetPosition !== undefined)
    return actionButtonLabel(action, cardPresentationsById, locale);
  const reserve = iceReservePreparationActionLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (reserve) return reserve;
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
      true,
    );
  if (action.payload?.strengthCounterTransfer === true) {
    const label = postPassActionButtonLabel(
      action,
      cardPresentationsById,
      locale,
    );
    if (!label) throw Error("strength_counter_transfer_context_label_missing");
    return label;
  }
  const mode = cardActionModePresentation(
    action,
    cardPresentationsById,
    locale,
  );
  if (mode) return mode.label;
  if (action.type === "play_event" && action.payload?.runnerEventRun === true) {
    const serverId = serverTargetIdForAction(action);
    if (!serverId) throw new Error("card_action_run_target_missing");
    return actionPresentationText(locale, "actionRunOn", {
      server: localizedServerDisplayLabel(serverId, locale),
    });
  }
  if (isRunnerProgramInstallContextAction(action))
    return runnerProgramInstallContextLabel(action, locale);
  if (action.type === "rez_card" || action.type === "rez_ice")
    return rezActionLabel(action, locale);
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
      true,
    );
  const capabilityLabel = localizedCardCapabilityActionLabel(
    action,
    locale,
    "card",
  );
  if (capabilityLabel)
    return capabilityActionRunTargetLabel(
      action,
      locale === "de"
        ? normalizeVisibleTerms(capabilityLabel)
        : capabilityLabel,
      locale,
    );
  if (action.type === "play_event" && action.payload?.runnerEventRun === true) {
    const serverId = serverTargetIdForAction(action);
    if (!serverId) throw new Error("card_action_run_target_missing");
    return actionPresentationText(locale, "actionRunOn", {
      server: localizedServerDisplayLabel(serverId, locale),
    });
  }
  if (locale !== "de")
    return localizedActionButtonLabel(
      action,
      locale,
      cardPresentationsById,
      actionCard,
      true,
    );
  switch (action.type) {
    case "gain_credit":
      return (
        scoredAgendaAbilityContextLabel(action) ??
        installedCardAbilityContextLabel(action) ??
        cardContextFallbackLabel(action)
      );
    case "activated_card_ability":
      return cardContextFallbackLabel(action);
    case "install_card":
      return installContextLabel(action);
    case "play_event":
      return playEventContextLabel(action);
    case "start_run":
      return cardContextFallbackLabel(action);
    case "play_operation":
      return "Spielen";
    case "advance_card":
      return "Ausbauen";
    case "score_agenda":
      return scoreAgendaContextLabel(action);
    case "pump_breaker":
      return stripTrailingActionSourceParenthetical(
        pumpBreakerActionLabel(action),
      );
    case "break_subroutine":
      return stripTrailingActionSourceParenthetical(
        breakSubroutineActionLabel(action),
      );
    case "trash_accessed_card":
    case "trash_resource":
      return "Trashen";
    case "steal_agenda":
      return stealCostPaymentLabel(action.payload) ?? "Stehlen";
    case "trigger_ability":
      return triggerAbilityActionLabel(action, true, cardPresentationsById);
    default:
      return cardContextFallbackLabel(action);
  }
}

export function orderedCardContextActions(
  actions: LegalAction[],
  placement: "above" | "below" = "below",
): LegalAction[] {
  function priority(action: LegalAction): number {
    if (action.type === "score_agenda") return placement === "above" ? 2 : -1;
    if (isNewRemoteInstallAction(action)) return 1;
    return 0;
  }
  return normalAdvancePresentationActions(actions).sort(
    (left, right) => priority(left) - priority(right),
  );
}

function playEventContextLabel(action: LegalAction): string {
  const serverId =
    typeof action.payload?.serverId === "string"
      ? action.payload.serverId
      : null;
  if (!serverId)
    return action.payload?.xValue !== undefined
      ? cardContextFallbackLabel(action)
      : "Spielen";
  const serverLabel = serverDisplayLabel(serverId);
  const fullLabel = actionButtonLabel(action);
  if (
    action.payload?.runnerEventRun === true ||
    /\bRun\b/i.test(fullLabel) ||
    /\bDeep Dive\b/i.test(fullLabel)
  )
    return `Run auf ${serverLabel}`;
  return `Spielen auf ${serverLabel}`;
}

function scoreAgendaContextLabel(action: LegalAction): string {
  const selectedServerLabel =
    typeof action.payload?.selectedServerLabel === "string"
      ? action.payload.selectedServerLabel
      : typeof action.payload?.selectedServerId === "string"
        ? serverDisplayLabel(action.payload.selectedServerId)
        : null;
  return selectedServerLabel
    ? `Scoren: ${selectedServerLabel} wählen`
    : "Scoren";
}
