import { installedActionLabel } from "./installed-actions";
import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import type { PublicCardPresentationsById } from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import { installedCardPlayCostLabel } from "../installed-card-play-cost-presentation";
import {
  capabilityActionRunTargetLabel,
  actionButtonLabel,
} from "./action-label";
import { preEncounterProgramInstallLabel } from "./install";
import {
  archivesRootInstallActionTargetDetail,
  operationIceRezActionLabel,
  actionTargetDetail,
} from "./targets";

import { postPassActionButtonLabel } from "./post-pass";
import {
  visibleRezCardTitle,
  rezCardForAction,
  viewRezActionLabel,
} from "./rez";
import { actionPresentationText } from "../../i18n/action-presentation";
import { sourceCardTitleForAction, visibleActionCards } from "./references";
import {
  runCurrentIceLabel,
  activeRunIceInstanceId,
  runCurrentIceTargetLabel,
} from "./run-status";

/** The fort heading identifies the target, but unlike a hand menu it does
 * not identify the card being played. Keep the full bound action alongside it. */
export function serverRunEventLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string {
  const title = sourceCardTitleForAction(view, action, cardPresentationsById, locale);
  if (!title) throw new Error("card_action_run_source_missing");
  const source = action.abilityRef?.sourceCardInstanceId ?? action.source;
  const offered = new Set(
    view.legalActions
      .filter(a => a.type === "play_event" && a.payload?.runnerEventRun === true &&
        a.payload.serverId === action.payload?.serverId)
      .map(a => a.abilityRef?.sourceCardInstanceId ?? a.source),
  );
  const cards = [...view.own.gripOrHq, ...view.own.heapOrArchives].filter(c =>
    offered.has(c.instanceId),
  );
  const card = cards.find(c => c.instanceId === source);
  const copies = card?.known && card.definitionId !== undefined
    ? cards.filter(c => c.known && c.definitionId === card.definitionId)
    : [];
  const marker = copies.length > 1 ? ` #${copies.findIndex(c => c.instanceId === source) + 1}` : "";
  const label = runAwareActionButtonLabel(view, action, cardPresentationsById, locale);
  return `${title}${marker} · ${label}`;
}

export function runAwareActionButtonLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string {
  const playCost = installedCardPlayCostLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (playCost) return capabilityActionRunTargetLabel(action, playCost, locale);
  const preEncounterInstall = preEncounterProgramInstallLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (preEncounterInstall) return preEncounterInstall;
  const installed = installedActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
    "list",
  );
  if (installed) return installed;
  const archivesTarget = archivesRootInstallActionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (archivesTarget)
    return `${actionButtonLabel(action, cardPresentationsById, locale)} (${archivesTarget})`;
  const postPassLabel = postPassActionButtonLabel(
    action,
    cardPresentationsById,
    locale,
  );
  if (postPassLabel) return postPassLabel;
  const operationRezLabel = operationIceRezActionLabel(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  if (operationRezLabel) return operationRezLabel;
  const rezTitle =
    action.type === "rez_ice" || action.type === "rez_card"
      ? visibleRezCardTitle(
          action,
          rezCardForAction(view, action),
          cardPresentationsById,
        )
      : null;
  if (rezTitle)
    return viewRezActionLabel(
      view,
      action,
      cardPresentationsById,
      locale,
      rezTitle,
    );
  if (
    action.type === "decline_rez" &&
    action.payload?.runRootRezPass === true &&
    view.timingPoint === "run.movement_rez_window" &&
    view.run?.phase === "movement" &&
    view.run.position
  ) {
    return actionPresentationText(
      locale,
      view.run.position.kind === "ice"
        ? "actionContinueToApproach"
        : "actionContinueToAccess",
    );
  }
  const maintenanceCard =
    action.type === "repair_card"
      ? visibleActionCards(view).find(
          (card) => card.instanceId === action.source,
        )
      : undefined;
  if (action.type === "repair_card" && !maintenanceCard?.known)
    throw new Error("card_action_maintenance_source_missing");
  const base = actionButtonLabel(
    action,
    cardPresentationsById,
    locale,
    maintenanceCard,
  );
  const target = actionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
    base,
  );
  if (target) return `${base} (${target})`;
  if (action.type === "repair_card") return base;
  if (view.run && action.type === "jack_out") {
    const ice = runCurrentIceLabel(view);
    return ice
      ? actionPresentationText(locale, "runJackOutAtIce", { ice })
      : actionPresentationText(locale, "runJackOutBeforeAccess");
  }
  if (locale !== "de")
    return localizedRunAwareActionButtonLabel(
      view,
      action,
      locale,
      cardPresentationsById,
    );
  if (action.payload?.runnerCostPenaltySupportContinuation === true)
    return paymentSupportContinuationLabel(action);
  if (!view.run) return base;
  const iceLabel = runCurrentIceLabel(view);
  if (action.type === "continue_run") {
    if (action.payload?.encounterContinue === true) {
      if (base === "ICE passieren" && iceLabel) return `${iceLabel} passieren`;
      return iceLabel ? `${base} an ${iceLabel}` : base;
    }
    if (view.run.phase === "movement")
      return iceLabel
        ? `Weiterlaufen: zu ${iceLabel}`
        : "Weiterlaufen: zum Zugriff";
    if (view.run.phase === "approach_ice" && iceLabel)
      return `Annäherung an ${iceLabel} fortsetzen`;
  }
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    iceLabel &&
    action.payload?.iceId === activeRunIceInstanceId(view)
  ) {
    return `${base} gegen ${runCurrentIceTargetLabel(view, cardPresentationsById) ?? iceLabel}`;
  }
  return base;
}

function localizedRunAwareActionButtonLabel(
  view: PlayerView,
  action: LegalAction,
  locale: Exclude<AppLocale, "de">,
  cardPresentationsById?: PublicCardPresentationsById,
): string {
  const base = actionButtonLabel(
    action,
    cardPresentationsById,
    locale,
    rezCardForAction(view, action),
  );
  if (!view.run) return base;
  const iceLabel = runCurrentIceLabel(view);
  if (action.type === "continue_run") {
    if (action.payload?.encounterContinue === true) {
      if (action.payload?.encounterPassIce === true && iceLabel)
        return actionPresentationText(locale, "runPassIce", { ice: iceLabel });
      return iceLabel
        ? actionPresentationText(locale, "runContinueToIce", { ice: iceLabel })
        : actionPresentationText(locale, "actionContinueRun");
    }
    if (view.run.phase === "movement")
      return iceLabel
        ? actionPresentationText(locale, "runContinueToIce", { ice: iceLabel })
        : actionPresentationText(locale, "runContinueToAccess");
    if (view.run.phase === "approach_ice" && iceLabel)
      return actionPresentationText(locale, "runContinueApproach", {
        ice: iceLabel,
      });
  }
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    iceLabel &&
    action.payload?.iceId === activeRunIceInstanceId(view)
  )
    return actionPresentationText(locale, "runActionAgainstIce", {
      action: base,
      ice: runCurrentIceTargetLabel(view, cardPresentationsById) ?? iceLabel,
    });
  return base;
}

export function paymentSupportContinuationLabel(action: LegalAction): string {
  const originalLabel = action.label.replace(
    /^Ohne weiteren Bank-Support fortfahren:\s*/i,
    "",
  );
  return originalLabel
    ? `Zahlung abschließen: ${originalLabel}`
    : "Zahlung abschließen";
}
