import type { LegalAction } from "../../lib/presented-player-view";
import { cardCapabilityIdForAction } from "../../i18n/card-capability-action-translations";
import {
  hasInstallPayment,
  localizedServerDisplayLabel,
} from "../../app/action-board-ui";
import type { AppLocale } from "../../i18n/locale";

import {
  groupAmountActions,
  type AmountGroup,
} from "../../app/action-board/amount-actions";

type MenuBranch = "run" | "install" | "icePosition";

export type CardActionMenuEntry =
  | AmountGroup
  | { kind: "action"; action: LegalAction }
  | { kind: MenuBranch; key: string; actions: LegalAction[] };

/** Keep every concrete action intact when grouping choices in the card menu. */
export function cardActionMenuEntries(
  actions: LegalAction[],
): CardActionMenuEntry[] {
  const entries: CardActionMenuEntry[] = [];
  const groups = new Map<string, LegalAction[]>();
  const addToGroup = (kind: MenuBranch, key: string, action: LegalAction) => {
    const existing = groups.get(key);
    if (existing) existing.push(action);
    else {
      const actions = [action];
      groups.set(key, actions);
      entries.push({ kind, key, actions });
    }
  };
  for (const entry of groupAmountActions(actions)) {
    if (entry.kind === "amount") {
      entries.push(entry);
      continue;
    }
    const { action } = entry;
    if (
      action.side === "corp" &&
      action.type === "install_card" &&
      action.payload?.placement === "ice" &&
      typeof action.payload.iceInstallIndex === "number"
    ) {
      // Run projections can differ by insertion point within the same fort.
      const key = JSON.stringify([
        "icePosition",
        action.source,
        action.timingPoint,
        action.expiresAtStateVersion,
        action.payload.cardId,
        action.payload.serverId,
        action.costs,
      ]);
      addToGroup("icePosition", key, action);
      continue;
    }
    if (hasInstallPayment(action)) {
      const key = JSON.stringify([
        "install",
        action.source,
        action.expiresAtStateVersion,
        action.costs,
        action.payload?.runnerInstallPaymentSourceIds,
        Object.entries(action.payload!).filter(
          ([name]) => !name.startsWith("runnerInstallPayment"),
        ),
      ]);
      addToGroup("install", key, action);
      continue;
    }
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
    addToGroup("run", key, action);
  }
  return entries.map((entry) =>
    (entry.kind === "install" || entry.kind === "icePosition") &&
    entry.actions.length === 1
      ? { kind: "action", action: entry.actions[0]! }
      : entry,
  );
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
