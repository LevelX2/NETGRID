import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import { activeRunIceInstanceId } from "./run-status";
import type { VisibleCard } from "@netgrid/shared";

export function encounterBreakerActions(
  view: PlayerView,
  actions: LegalAction[],
): LegalAction[] {
  const activeIceId = activeRunIceInstanceId(view);
  const encounteredIce = view.run?.encounteredIce ?? null;
  const rigById = new Map(
    runnerRigForView(view).map((card) => [card.instanceId, card]),
  );
  return actions.filter((action) => {
    if (action.type !== "pump_breaker" && action.type !== "break_subroutine")
      return false;
    if (activeIceId && action.payload?.iceId !== activeIceId) return false;
    if (action.type === "break_subroutine") return true;
    const breakerId = breakerIdFromAction(action);
    if (!breakerId) return false;
    const breaker = rigById.get(breakerId);
    return breaker
      ? breakerMatchesEncounteredIce(breaker, encounteredIce)
      : false;
  });
}

export function visibleMatchingRunnerBreakers(view: PlayerView): VisibleCard[] {
  const encounteredIce = view.run?.encounteredIce ?? null;
  return runnerRigForView(view)
    .filter((card) => card.known && Boolean(card.title))
    .filter(isVisibleIcebreaker)
    .filter((card) => breakerMatchesEncounteredIce(card, encounteredIce));
}

export function runnerRigForView(view: PlayerView): VisibleCard[] {
  return view.side === "runner"
    ? (view.own.rig ?? [])
    : (view.opponent.rig ?? []);
}

export function runnerRigCardInstanceMarker(
  runnerRig: VisibleCard[],
  instanceId: string,
): string | null {
  const card = runnerRig.find(
    (candidate) => candidate.instanceId === instanceId,
  );
  const title = card?.known ? card.title?.trim() : undefined;
  if (!title) return null;
  const equalTitleCards = runnerRig.filter(
    (candidate) => candidate.known && candidate.title?.trim() === title,
  );
  if (equalTitleCards.length < 2) return null;
  const index = equalTitleCards.findIndex(
    (candidate) => candidate.instanceId === instanceId,
  );
  return index >= 0 ? `#${index + 1}` : null;
}

export function breakerIdFromAction(action: LegalAction): string | null {
  if (typeof action.payload?.breakerId === "string")
    return action.payload.breakerId;
  return action.source !== "basic_action" && action.source !== "game_rule"
    ? action.source
    : null;
}

function breakerMatchesEncounteredIce(
  breaker: VisibleCard,
  encounteredIce: VisibleCard | null,
): boolean {
  if (!encounteredIce?.known) return true;
  const iceSubtypes = new Set(
    (encounteredIce.subtypes ?? []).map(normalizeBreakerSubtype),
  );
  if (iceSubtypes.size === 0) return true;
  const rulesText = normalizeBreakerRulesText(breaker.rulesText ?? "");
  if (/\bbreak\s+(?:1\s+)?ice\s+subroutine\b/.test(rulesText)) return true;
  if (
    iceSubtypes.has("sentry") &&
    /\bbreak\s+(?:1\s+)?sentry\s+subroutine\b/.test(rulesText)
  )
    return true;
  if (
    iceSubtypes.has("wall") &&
    /\bbreak\s+(?:1\s+)?wall\s+subroutine\b/.test(rulesText)
  )
    return true;
  if (
    iceSubtypes.has("code gate") &&
    /\bbreak\s+(?:1\s+)?code gate\s+subroutine\b/.test(rulesText)
  )
    return true;
  return false;
}

function isVisibleIcebreaker(card: VisibleCard): boolean {
  const subtypes = new Set((card.subtypes ?? []).map(normalizeBreakerSubtype));
  if (subtypes.has("icebreaker")) return true;
  return /\bbreak\s+(?:1\s+)?(?:ice|sentry|wall|code gate)\s+subroutine\b/.test(
    normalizeBreakerRulesText(card.rulesText ?? ""),
  );
}

function normalizeBreakerSubtype(value: string): string {
  return value.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeBreakerRulesText(value: string): string {
  return value.toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}
