import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import {
  runAwareActionButtonLabel,
  paymentSupportContinuationLabel,
} from "./run-label";
import { activeRunIceInstanceId } from "./run-status";
import { isSelfModifyingCodeAction, hasLegalAction } from "./action-context";
import { actionButtonLabel } from "./action-label";
import {
  visibleMatchingRunnerBreakers,
  breakerIdFromAction,
  runnerRigCardInstanceMarker,
  runnerRigForView,
} from "./breakers";
import { actionPresentationText } from "../../i18n/action-presentation";
import { sourceCardTitleForAction } from "./references";
import {
  pumpBreakerStrengthAmount,
  breakSubroutineTargetLabel,
} from "./subroutines";

export function runWindowActionButtonLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string {
  if (locale !== "de")
    return runAwareActionButtonLabel(
      view,
      action,
      cardPresentationsById,
      locale,
    );
  if (action.payload?.runnerCostPenaltySupportContinuation === true)
    return paymentSupportContinuationLabel(action);
  const activeIceId = activeRunIceInstanceId(view);
  if (isSelfModifyingCodeAction(action)) {
    return "SMC: Programm suchen";
  }
  if (action.type === "continue_run" && view.run?.phase === "encounter_ice") {
    const base = actionButtonLabel(action, cardPresentationsById);
    if (/^Subroutinen auslösen\b/i.test(base)) return base;
  }
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    activeIceId &&
    action.payload?.iceId === activeIceId
  ) {
    return compactRunWindowBreakerLabel(
      view,
      action,
      cardPresentationsById,
      locale,
    );
  }
  return runAwareActionButtonLabel(view, action, cardPresentationsById, locale);
}

export function runBreakerActionHint(
  view: PlayerView,
  runActions: LegalAction[],
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string | null {
  if (view.run?.phase !== "encounter_ice") return null;
  if (view.side !== "runner") {
    const visibleBreakers = visibleMatchingRunnerBreakers(view);
    if (visibleBreakers.length > 0)
      return actionPresentationText(
        locale,
        visibleBreakers.length === 1
          ? "runMatchingBreakerHint"
          : "runMatchingBreakersHint",
        {
          cards: `${visibleBreakers
            .slice(0, 2)
            .map(
              (card) =>
                publicCardTitle(
                  card.definitionId,
                  cardPresentationsById,
                  locale,
                ) ?? card.title,
            )
            .join(", ")}${visibleBreakers.length > 2 ? " …" : ""}`,
        },
      );
    return null;
  }
  if (
    hasLegalAction(runActions, "pump_breaker") ||
    hasLegalAction(runActions, "break_subroutine")
  )
    return null;
  const hasOpenSubroutines = runActions.some(
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true &&
      typeof action.payload.unbrokenSubroutineCount === "number" &&
      action.payload.unbrokenSubroutineCount > 0,
  );
  return hasOpenSubroutines
    ? actionPresentationText(locale, "runNoBreakerActionHint")
    : null;
}

function compactRunWindowBreakerLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string {
  const breakerTitle = sourceCardTitleForAction(
    view,
    action,
    cardPresentationsById,
    locale,
  );
  const breakerId = breakerIdFromAction(action);
  const instanceMarker = breakerId
    ? runnerRigCardInstanceMarker(runnerRigForView(view), breakerId)
    : null;
  const breakerLabel = [breakerTitle, instanceMarker].filter(Boolean).join(" ");
  if (action.type === "pump_breaker") {
    return `${breakerLabel ? `${breakerLabel} ` : ""}+${pumpBreakerStrengthAmount(action)} Stärke`;
  }
  const subroutineLabel = breakSubroutineTargetLabel(action);
  return `${breakerLabel ? `${breakerLabel}: ` : ""}${subroutineLabel}`;
}

export function runWindowActionInstanceDetail(
  view: PlayerView,
  action: LegalAction,
): string | null {
  if (action.type !== "pump_breaker" && action.type !== "break_subroutine")
    return null;
  const breakerId = breakerIdFromAction(action);
  if (!breakerId) return null;
  const runnerRig = runnerRigForView(view);
  const breaker = runnerRig.find((card) => card.instanceId === breakerId);
  if (!breaker?.known) return null;
  const instanceMarker = runnerRigCardInstanceMarker(runnerRig, breakerId);
  const lifecycleDetails = (breaker.lifecycleMarkers ?? []).map(
    (marker) => `${marker.label}: ${marker.detail}.`,
  );
  if (!instanceMarker && lifecycleDetails.length === 0) return null;
  const qualifiedTitle = `${breaker.title ?? "Installierte Karte"}${instanceMarker ? ` ${instanceMarker}` : ""}`;
  return [
    ...(instanceMarker
      ? [
          `${qualifiedTitle}: Diese Aktion verwendet genau diese installierte Karte.`,
        ]
      : []),
    ...lifecycleDetails,
  ].join(" ");
}
