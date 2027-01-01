import type { Side, PublicGameEvent } from "@netgrid/shared";
import type {
  ActionSlotDisplay,
  ActionSlotVisual,
  CostChipView,
} from "./board-types";
import type {
  LegalAction,
  VisibleChoiceOption,
} from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import { isSelfModifyingCodeAction } from "./action-context";
import {
  actionPresentationNoun,
  actionPresentationText,
} from "../../i18n/action-presentation";

export function baseActionSlotCapacity(side: Side): number {
  return side === "runner" ? 4 : 3;
}

export function actionSlotDisplay(
  side: Side,
  currentClicks: number,
  displayCapacity: number | undefined,
  active: boolean,
): ActionSlotDisplay {
  const available = Math.max(0, Math.floor(currentClicks));
  const baseCapacity = baseActionSlotCapacity(side);
  const shouldShowSlots = active || available > 0;
  const capacity = shouldShowSlots
    ? Math.max(
        baseCapacity,
        Math.floor(displayCapacity ?? baseCapacity),
        available,
      )
    : 0;
  const spent = Math.max(0, capacity - available);
  const slots = Array.from(
    { length: capacity },
    (_, index): ActionSlotVisual => {
      return {
        index,
        state: index < spent ? "spent" : "available",
        bonus: index >= baseCapacity,
      };
    },
  );
  return {
    available,
    spent,
    capacity,
    baseCapacity,
    slots,
  };
}

export function actionSlotCapacityForTurn(
  side: Side,
  currentClicks: number,
  events: PublicGameEvent[],
): number {
  const available = Math.max(0, Math.floor(currentClicks));
  return Math.max(
    baseActionSlotCapacity(side),
    available + spentActionClicksThisTurn(side, events),
  );
}

function spentActionClicksThisTurn(
  side: Side,
  events: PublicGameEvent[],
): number {
  const eventsThisTurn: PublicGameEvent[] = [];
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (!event) continue;
    const payload = event.publicPayload ?? {};
    if (payload.actor !== side) continue;
    if ((payload.actionType ?? event?.type) === "end_turn") break;
    eventsThisTurn.push(event);
  }

  let spent = 0;
  for (let index = eventsThisTurn.length - 1; index >= 0; index -= 1) {
    const event = eventsThisTurn[index];
    const payload = event?.publicPayload ?? {};
    const clicks = positiveInteger(payload.actionCostClicks);
    if (clicks === 0) continue;

    const ordinalStart = positiveInteger(payload.turnActionOrdinalStart);
    if (ordinalStart === 0) {
      spent += clicks;
      continue;
    }

    const ordinalEnd = Math.max(
      ordinalStart + clicks - 1,
      positiveInteger(payload.turnActionOrdinalEnd),
    );
    spent = Math.max(spent, ordinalEnd);
  }
  return spent;
}

export function positiveInteger(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : 0;
}

/** Additional agenda points are bound to an installation offer, not inferred
 * from a card name, printed price or current score. */
export function installAgendaPointCostChip(
  action: Partial<Pick<LegalAction, "type" | "payload">>,
  locale: AppLocale | string = "de",
): CostChipView | undefined {
  if (action.type !== "install_card") return;
  const amount = action.payload?.installAgendaPointCost;
  if (amount === undefined || amount === 0) return;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("install_agenda_point_cost_invalid");
  return {
    kind: "agenda",
    amount,
    label: `${amount} ${actionPresentationNoun(locale, "agendaPoint", amount)}`,
  };
}

export function actionCostChips(
  action: Pick<LegalAction, "costs"> &
    Partial<Pick<LegalAction, "type" | "payload">>,
  locale: AppLocale | string = "de",
): CostChipView[] {
  if (isSelfModifyingCodeAction(action)) return [];
  const totals = action.costs.reduce<{ clicks: number; credits: number }>(
    (acc, cost) => {
      acc.clicks += cost.clicks ?? 0;
      acc.credits += cost.credits ?? 0;
      return acc;
    },
    { clicks: 0, credits: 0 },
  );
  const chips: CostChipView[] = [];
  if (totals.clicks > 0) {
    chips.push({
      kind: "action",
      amount: totals.clicks,
      label: `${totals.clicks} ${actionPresentationNoun(locale, "action", totals.clicks)}`,
    });
  }
  if (totals.credits > 0) {
    chips.push({
      kind: "credit",
      amount: totals.credits,
      label: `${totals.credits} ${actionPresentationNoun(locale, "credit", totals.credits)}`,
    });
  }
  const agendaCost = installAgendaPointCostChip(action, locale);
  if (agendaCost) chips.push(agendaCost);
  const maintenanceSources = new Set(
    action.costs.flatMap((cost) =>
      cost.maintenanceSourceCardId !== undefined
        ? [cost.maintenanceSourceCardId]
        : [],
    ),
  );
  if (maintenanceSources.size > 0) {
    chips.push({
      kind: "maintenance",
      amount: maintenanceSources.size,
      label: actionPresentationText(
        locale,
        maintenanceSources.size === 1
          ? "costSourceMaintenance"
          : "costSourcesMaintenance",
        { count: maintenanceSources.size },
      ),
    });
  }
  return chips;
}

export function choiceOptionCostChips(
  option: Pick<VisibleChoiceOption, "metadata">,
  locale: AppLocale | string = "de",
): CostChipView[] {
  if (option.metadata?.accessAdvancementCost !== undefined) return [];
  const creditCost = option.metadata?.creditCost;
  if (
    typeof creditCost !== "number" ||
    !Number.isInteger(creditCost) ||
    creditCost < 0
  )
    return [];
  return [
    {
      kind: "credit",
      amount: creditCost,
      label: `${creditCost} ${actionPresentationNoun(locale, "credit", creditCost)}`,
    },
  ];
}

export function actionConsumesClick(
  action: Pick<LegalAction, "costs">,
): boolean {
  return action.costs.some((cost) => positiveInteger(cost.clicks) > 0);
}
