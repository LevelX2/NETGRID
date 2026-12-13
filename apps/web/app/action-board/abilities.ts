import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import { installedIceActionTargetDetail } from "./targets";
import { actionPresentationText } from "../../i18n/action-presentation";
import {
  selectedSubroutineIndexes,
  signedPumpStrengthAmount,
} from "./subroutines";
import { localizedServerDisplayLabel } from "./servers";
import {
  normalizeVisibleTerms,
  stripActionSourcePrefix,
  shellTradersTargetTitle,
  targetTitleFromDefinition,
} from "./terminology";
import { actionHasAbility } from "../action-payload";

export function iceCounterRepairActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const kind = action.payload?.cardImplementationEffectKind;
  if (kind === "install_faceup_heap_program") {
    const id = action.payload?.targetDefinitionId;
    if (typeof id !== "number") throw Error("heap_install_target_missing");
    const target = publicCardTitle(id, presentations, locale);
    if (!target) throw Error("heap_install_target_title_missing");
    return actionPresentationText(locale, "actionHeapInstall", { target });
  }
  if (
    kind !== "repair_ice_counters" &&
    kind !== "remove_all_counters_from_own_same_fort_ice" &&
    kind !== "remove_all_counters_from_own_ice"
  )
    return null;
  const ids = [
    action.payload?.targetCardId,
    action.payload?.iceCounterSecondTargetId,
  ].filter((id) => id !== undefined);
  const targets = ids.map((id) =>
    installedIceActionTargetDetail(
      view,
      { ...action, payload: { ...action.payload, targetCardId: id } },
      presentations,
      locale,
      "",
    ),
  );
  if (targets.length < 1 || targets.some((target) => !target))
    throw new Error("card_action_ice_counter_targets_missing");
  if (kind === "repair_ice_counters") {
    const amount = action.payload?.iceRepairAmount;
    if (typeof amount !== "number") throw Error("ice_repair_amount_missing");
    return actionPresentationText(locale, "actionRepairIceAmount", {
      amount,
      target: targets[0]!,
    });
  }
  return `${actionPresentationText(locale, "actionRepairIce")} (${targets.join("; ")})`;
}

export function installedIcebreakerActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (action.type !== "pump_breaker" && action.type !== "break_subroutine")
    return null;
  const iceId = action.payload?.iceId;
  if (typeof iceId !== "string")
    throw new Error("card_action_breaker_target_missing");
  const target = installedIceActionTargetDetail(
    view,
    { ...action, payload: { ...action.payload, targetCardId: iceId } },
    presentations,
    locale,
    "",
  );
  // Temporary encounters have their own run location, not an installed ICE slot.
  if (!target) return null;
  const indexes = selectedSubroutineIndexes(action);
  if (
    action.type === "break_subroutine" &&
    (indexes.length === 0 || new Set(indexes).size !== indexes.length)
  )
    throw new Error("card_action_break_targets_missing");
  const label =
    action.type === "pump_breaker"
      ? actionPresentationText(locale, "actionStrengthIncrease", {
          amount: signedPumpStrengthAmount(action),
        })
      : indexes.length === 1
        ? actionPresentationText(locale, "actionBreakSubroutine", {
            number: indexes[0]! + 1,
          })
        : actionPresentationText(locale, "actionBreakNumberedSubroutines", {
            numbers: indexes.map((index) => index + 1).join(", "),
          });
  const overload = action.costs.some(
    (cost) => cost.maintenanceSourceCardId === action.source,
  );
  const prefix = overload
    ? actionPresentationText(locale, "actionEnterMaintenance") + ": "
    : action.costs.some((cost) => cost.trashInstalledCardId === action.source)
      ? actionPresentationText(locale, "actionTrashSource") + ": "
      : "";
  return `${prefix}${label} (${target})`;
}

export function installedCardSacrificeActionLabel(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const id = action.payload?.sacrificeCardId;
  if (id === undefined) return null;
  const amount = action.payload?.scoreConversionAdvancementAmount;
  if (
    typeof id !== "string" ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !action.costs.some((c) => c.trashInstalledCardId === id)
  )
    throw Error("card_action_installed_sacrifice_binding_invalid");
  let target = installedIceActionTargetDetail(
    view,
    action,
    presentations,
    locale,
    "",
  );
  if (!target) {
    const fort = view.servers.find((s) =>
      s.root.some((c) => c.instanceId === id),
    );
    const index = fort?.root.findIndex((c) => c.instanceId === id);
    if (!fort || index === undefined || index < 0 || !fort.root[index]!.known)
      throw Error("card_action_installed_sacrifice_target_missing");
    const card = fort.root[index]!;
    const title =
      id === action.source
        ? actionPresentationText(locale, "actionThisCard")
        : (publicCardTitle(card.definitionId, presentations, locale) ??
          card.title);
    if (!title) throw Error("card_action_installed_sacrifice_title_missing");
    target = `${localizedServerDisplayLabel(fort.id, locale)} · ${index + 1} · ${title}`;
  }
  return actionPresentationText(locale, "actionTrashForAdvancement", {
    target,
    amount,
  });
}

export function approachIceExposeActionLabel(action: LegalAction): string {
  const normalizedLabel = normalizeVisibleTerms(action.label);
  const sourceTitle = /^([^:]+):/.exec(normalizedLabel)?.[1]?.trim();
  const prefix = sourceTitle ? `${sourceTitle}: ` : "";
  if (action.payload?.approachIceExposeViewDecision === "finish")
    return `${prefix}Ansehen beenden`;
  return action.payload?.approachIceExposeDecision === "decline"
    ? `${prefix}Ansehen überspringen`
    : `${prefix}ICE ansehen`;
}

export function installedCardAbilityContextLabel(
  action: LegalAction,
): string | null {
  if (typeof action.payload?.v1917AssetAbility === "string") {
    switch (action.payload.v1917AssetAbility) {
      case "gain_credits": {
        const amount = Number(
          action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 0,
        );
        return amount > 0
          ? `${amount} ${amount === 1 ? "Credit" : "Credits"}`
          : stripActionSourcePrefix(action.label);
      }
      case "trace_3_tag": {
        const limit = Number(action.payload.traceLimit ?? 3);
        return Number.isFinite(limit) && limit > 0
          ? `Trace ${limit} starten`
          : stripActionSourcePrefix(action.label);
      }
      case "reveal_rd_top":
        return "Oberste F&E-Karte aufdecken";
      case "rescheduler_hq_shuffle_draw":
        return "HQ in F&E mischen und ziehen";
      case "meat_damage_1":
        return "1 Meat Damage";
      case "spinn_load_pool": {
        const amount = Number(action.payload.addCounterAmount ?? 6);
        return Number.isFinite(amount) && amount > 0
          ? `${amount} Bits laden`
          : "Bits laden";
      }
      case "trash_installed_runner_card":
      case "remove_virus_counter":
        return stripActionSourcePrefix(action.label);
      default:
        return stripActionSourcePrefix(action.label);
    }
  }
  if (
    action.payload?.v1920AssetAbility ===
    "south_african_mining_corp_gain_6_trash"
  ) {
    const amount = Number(
      action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 6,
    );
    return amount > 0
      ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
      : "Credits nehmen";
  }
  return null;
}

export function scoredAgendaAbilityContextLabel(
  action: LegalAction,
): string | null {
  if (
    action.payload?.agendaAbility !== "corporate_coup" &&
    action.payload?.agendaAbility !== "political_coup"
  )
    return null;
  const amount = Number(
    action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 3,
  );
  return amount > 0
    ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
    : "Credits nehmen";
}

export function resourceAbilityContextLabel(
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  if (action.payload?.runnerAbility === "remove_data_raven_counter")
    return "Raven-Counter entfernen";
  if (actionHasAbility(action, "set_aside_from_grip")) {
    const targetTitle = shellTradersTargetTitle(action, cardPresentationsById);
    return targetTitle
      ? `${targetTitle} zur Seite legen`
      : "Karte zur Seite legen";
  }
  if (actionHasAbility(action, "remove_shell_counter")) {
    const targetTitle = shellTradersTargetTitle(action, cardPresentationsById);
    const remainingCounters = action.payload?.remainingCountersBefore;
    const targetLabel =
      targetTitle &&
      typeof remainingCounters === "number" &&
      Number.isInteger(remainingCounters) &&
      remainingCounters >= 0
        ? `${targetTitle} (${remainingCounters})`
        : targetTitle;
    return targetLabel
      ? `Shell-Counter von ${targetLabel} entfernen`
      : "Shell-Counter entfernen";
  }
  switch (action.payload?.resourceAbility) {
    case "broker_load_credits":
      return "3 Credits laden";
    case "broker_take_credits": {
      const amount = Number(
        action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 0,
      );
      return amount > 0
        ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
        : "Credits nehmen";
    }
    case "short_term_contract_take_credits": {
      const amount = Number(
        action.payload.gainCreditsAmount ?? action.payload.gainedCredits ?? 2,
      );
      return amount > 0
        ? `${amount} ${amount === 1 ? "Credit" : "Credits"} nehmen`
        : "Credits nehmen";
    }
    case "junkyard_bbs_return_top_heap": {
      const targetTitle = targetTitleFromDefinition(
        action,
        cardPresentationsById,
      );
      return targetTitle
        ? `${targetTitle} aus der Ablage auf die Hand nehmen`
        : "Oberste Karte aus der Ablage auf die Hand nehmen";
    }
    default:
      return null;
  }
}
