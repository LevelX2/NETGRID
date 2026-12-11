import type { LegalAction } from "../../lib/presented-player-view";
import { cardCapabilityIdForAction } from "../../i18n/card-capability-action-translations";
import { localizedServerDisplayLabel } from "../../app/action-board-ui";
import type { AppLocale } from "../../i18n/locale";

export type CardActionMenuEntry =
  | { kind: "action"; action: LegalAction }
  | { kind: "run"; key: string; actions: LegalAction[] };

/** Group the offered routes of one overload/income ability; keep every action intact. */
export function cardActionMenuEntries(
  actions: LegalAction[],
): CardActionMenuEntry[] {
  const entries: CardActionMenuEntry[] = [];
  const groups = new Map<
    string,
    Extract<CardActionMenuEntry, { kind: "run" }>
  >();
  for (const action of actions) {
    if (
      action.type !== "activated_card_ability" ||
      action.payload?.runActionKind !== "make_run" ||
      action.payload.effectKind !== "gain_credits" ||
      !action.costs.some(
        (cost) => cost.maintenanceSourceCardId === action.source,
      )
    ) {
      entries.push({ kind: "action", action });
      continue;
    }
    const capability = cardCapabilityIdForAction(action);
    if (capability === null) throw Error("card_run_menu_capability_missing");
    const amount = action.payload.gainCreditsAmount;
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("card_run_menu_income_missing");
    if (typeof action.payload.serverId !== "string" || !action.payload.serverId)
      throw Error("card_run_menu_target_missing");
    const key = JSON.stringify([
      action.source,
      capability,
      action.expiresAtStateVersion,
      amount,
    ]);
    const existing = groups.get(key);
    if (existing) existing.actions.push(action);
    else {
      const group = { kind: "run" as const, key, actions: [action] };
      groups.set(key, group);
      entries.push(group);
    }
  }
  return entries;
}

export function cardRunTargetLabel(
  action: LegalAction,
  locale: AppLocale,
): string {
  const server = action.payload?.serverId;
  if (typeof server !== "string" || !server)
    throw Error("card_run_menu_target_missing");
  return localizedServerDisplayLabel(server, locale);
}
