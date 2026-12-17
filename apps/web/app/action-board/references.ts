import {
  type PlayerView,
  type LegalAction,
  visibleServerCards,
} from "../../lib/presented-player-view";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import type { VisibleCard } from "@netgrid/shared";

export function sourceCardTitleForAction(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById?: PublicCardPresentationsById,
  locale: AppLocale = "de",
): string | null {
  const sourceId =
    action.abilityRef?.sourceCardInstanceId ??
    (action.source !== "basic_action" && action.source !== "game_rule"
      ? action.source
      : undefined);
  if (!sourceId) return null;
  const sourceCard = visibleActionCards(view).find(
    (card) => card.instanceId === sourceId,
  );
  return sourceCard?.known
    ? (publicCardTitle(
        sourceCard.definitionId,
        cardPresentationsById,
        locale,
      ) ??
        sourceCard.title ??
        null)
    : null;
}

export function cardRefsForAction(action: LegalAction): string[] {
  const refs = new Set<string>();
  if (action.source !== "basic_action" && action.source !== "game_rule")
    refs.add(action.source);
  const payload = action.payload ?? {};
  if (
    action.type === "activated_card_ability" &&
    payload.cardImplementationEffectKind === "expose_concealed_runner_resource"
  )
    addStringRef(refs, payload.hiddenResourceSlotId);
  addStringRef(refs, payload.cardId);
  addStringRef(refs, payload.resourceId);
  addStringRef(refs, payload.breakerId);
  if (action.abilityRef?.sourceCardInstanceId)
    refs.add(action.abilityRef.sourceCardInstanceId);
  if (action.type !== "pump_breaker" && action.type !== "break_subroutine") {
    for (const requirement of action.targetRequirements) {
      if (requirement.sourceIceRef) refs.add(requirement.sourceIceRef);
    }
  }
  return Array.from(refs);
}

export function serverRefsForAction(action: LegalAction): string[] {
  const refs = new Set<string>();
  const serverId = action.payload?.serverId;
  if (typeof serverId === "string") refs.add(serverId);
  for (const requirement of action.targetRequirements) {
    for (const allowedServer of requirement.allowedServers ?? [])
      refs.add(allowedServer);
  }
  return Array.from(refs);
}

export function visibleActionCards(view: PlayerView): VisibleCard[] {
  return [
    ...view.own.gripOrHq,
    ...view.own.heapOrArchives,
    ...view.own.scoreArea,
    ...(view.own.rig ?? []),
    ...view.opponent.scoreArea,
    ...(view.opponent.rig ?? []),
    ...view.servers.flatMap(visibleServerCards),
    ...(view.run?.approachedIce ? [view.run.approachedIce] : []),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
    ...(view.run?.accessedCard ? [view.run.accessedCard] : []),
  ];
}

export function addStringRef(refs: Set<string>, value: unknown): void {
  if (typeof value === "string" && value.trim()) refs.add(value);
}
