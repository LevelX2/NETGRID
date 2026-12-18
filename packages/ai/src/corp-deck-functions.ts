import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { CardDefinitionId } from "@netgrid/shared";
import type { AiDeckStrategyDeckSnapshot } from "./deck-strategy-snapshot";

export const scoreAccelerationSignals = [
  "score.advance_burst",
  "score.fast_advance_support",
  "score.net_extra_action",
  "score.banked_action_support",
  "score.compatible_discount",
];
export const corpIncomeSignals = [
  "economy.operation_income",
  "economy.rd_liquidation",
  "economy.asset_income",
  "economy.turn_start_credit",
  "economy.rez_income",
  "economy.scored_action_income",
  "score.credit_gain",
  "economy.recurring",
];
export const icePressureSignals = [
  "ice.etr",
  "corp_ice.conditional_end_run",
  "ice.future_pressure",
  "corp_ice.encounter_tax",
  "corp_ice.net_damage",
  "corp_ice.meat_damage",
  "corp_ice.brain_damage",
  "corp_ice.program_trash",
  "corp_ice.conditional_program_trash",
  "trace.source",
  "tag.source",
  "damage.payoff",
  "run.corp_redirect",
];

// Printed subtype spellings include both "gray-ops" and "gray_ops".
export function printedSubtypeMatches(
  subtypes: readonly string[],
  label: string,
) {
  const key = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  return subtypes.some((s) => key(s) === key(label));
}

// Count potential targets from printed facts only. A scored source cannot
// discount its own score. A different copy can still benefit.
export function agendaDiscountTargets(
  id: CardDefinitionId,
  cards: AiDeckStrategyDeckSnapshot["cards"],
) {
  const source = planningCardByDefinitionId(id);
  if (!source) throw Error("corp_roles:missing_discount_source:" + id);
  const targets = new Set<CardDefinitionId>();
  for (const m of source.engine.modifiers ?? []) {
    if (
      m.kind !== "agenda_difficulty" ||
      m.operation !== "reduce" ||
      m.amount <= 0
    )
      continue;
    for (const entry of cards) {
      if (entry.quantity <= 0 || (entry.cardId === id && entry.quantity === 1))
        continue;
      const candidate = planningCardByDefinitionId(entry.cardId);
      if (!candidate)
        throw Error("corp_roles:missing_discount_target:" + entry.cardId);
      if (candidate.cardType !== "agenda") continue;
      if (
        m.appliesTo.subtype !== undefined &&
        !printedSubtypeMatches(
          candidate.engine.characteristics.subtypes,
          m.appliesTo.subtype,
        )
      )
        continue;
      targets.add(entry.cardId);
    }
  }
  return [...targets].sort((a, b) => a - b);
}
