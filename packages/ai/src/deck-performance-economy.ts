import { isChoiceSourceOf } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { GameEvent, GameState, LegalAction, Side } from "@netgrid/shared";

export type Economy = {
  net: number;
  clicks: number;
  unassigned: number;
  agendaCredits?: number;
};

// Only concrete pool-income mechanics qualify. Discounts, recurring pools,
// temporary grants and printed credit costs are not liquid income.
const incomeKinds = new Set([
  "gain_credits",
  "take_hosted_credits",
  "optional_reveal_grip_hardware_for_reward",
  "gain_credits_after_unsuccessful_run_on_same_fort",
  "three_dice_gain_credits",
  "gain_credits_per_two_counters",
  "gain_credits_per_advancement_counter_on_source",
  "gain_credits_for_runner_trash_history",
  "gain_credits_from_stolen_agenda_advancement_history",
  "start_turn_trash_for_credits",
  "trash_own_rezzed_ice_for_credits",
  "trash_own_installed_cards_for_credits",
  "trash_cards_from_grip_for_credits",
  "shuffle_selected_hq_agendas_into_rd_gain_credits",
  "show_hq_agendas_for_credits",
  "reveal_installed_ice_subtype_for_credits",
  "do_the_drine_unpreventable_core_damage_for_credits",
  "split_roll_between_credits_and_set_aside_dice",
  "successful_run_end_credit_resource",
]);
function producesCredits(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const fact = value as Record<string, unknown>;
  if (
    typeof fact.kind === "string" &&
    incomeKinds.has(fact.kind) &&
    fact.recipient !== "opponent"
  )
    return true;
  return !!(
    fact.gainCredits ||
    fact.gainCreditsOnRez ||
    fact.saleCredits ||
    fact.runnerCentralRunCreditBanks ||
    fact.startTurnTakeCredits ||
    fact.successfulRunRunnerCreditGain ||
    Object.values(fact).some(producesCredits)
  );
}
const incomeCache = new Map<number, boolean>();
function incomeCard(
  id: number | undefined,
  action: LegalAction,
  side = action.side,
): boolean {
  if (id === undefined) return false;
  const card = planningCardByDefinitionId(id);
  if (!card || card.side !== side) return false;
  if (card.cardType === "agenda") {
    // Scoring a money agenda is still a scoring action.
    return (
      !["score_agenda", "install_card", "advance_card"].includes(action.type) &&
      !!card.engine.abilities?.some(
        (a) => a.kind === "activated" && producesCredits(a),
      )
    );
  }
  if (!incomeCache.has(id)) incomeCache.set(id, producesCredits(card.engine));
  return incomeCache.get(id)!;
}

function centralBankPayout(raw: unknown) {
  if (raw === undefined) return 0;
  if (typeof raw !== "string") throw Error("performance_bank_receipt");
  const receipts: unknown = JSON.parse(raw);
  if (!Array.isArray(receipts)) throw Error("performance_bank_receipt");
  let sum = 0;
  for (const r of receipts) {
    if (
      !Number.isSafeInteger(r?.amount) ||
      r.amount < 0 ||
      !Number.isSafeInteger(r.sourceDefinitionId)
    )
      throw Error("performance_bank_receipt");
    sum += r.amount;
  }
  return sum;
}

function amount(n: unknown): number {
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0)
    throw Error("performance_credit_receipt");
  return n;
}

// The terminal action of the previous turn and the automatic effects of the
// next turn can share a single event. Count only actual pool receipts.
function startIncome(event: GameEvent, side: Side) {
  let total = 0;
  for (const e of event.publicPayload.resolvedEffects ?? []) {
    if (
      e.reason !== "start_of_turn" ||
      e.side !== side ||
      (e.kind !== "gain_credits" && e.kind !== "take_hosted_credits")
    )
      continue;
    if (!Number.isSafeInteger(e.sourceDefinitionId))
      throw Error("performance_credit_source");
    total += amount(e.amount);
  }
  return total;
}

function successfulRunEndIncome(event: GameEvent, side: Side): number {
  let total = 0;
  for (const effect of event.publicPayload.resolvedEffects ?? []) {
    if (
      effect.kind !== "gain_credits" ||
      effect.reason !== "successful_run_end_credit_resource" ||
      effect.side !== side
    )
      continue;
    if (
      effect.visibility !== "public" ||
      !Number.isSafeInteger(effect.sourceDefinitionId)
    )
      throw Error("performance_run_end_credit_source");
    total += amount(effect.amount);
  }
  return total;
}

function agendaIncome(before: GameState, action: LegalAction) {
  const p = action.payload;
  if (action.side !== "corp") return 0;
  if (action.type === "score_agenda" && p?.onScoreGainCredits !== undefined)
    return amount(p.onScoreGainCredits);
  if (
    p?.agendaAbility !== "scored_subtype_reveal" ||
    p.scoredSubtypeRevealChoiceOpened === true
  )
    return 0;
  if (action.type !== "score_agenda") {
    const c = before.pendingChoice;
    if (
      action.type !== "resolve_choice" ||
      c?.side !== "corp" ||
      !isChoiceSourceOf(c.source, "scored_agenda.subtype_reveal") ||
      !c.sourceCardInstanceId ||
      !c.sourceCardDefinitionId ||
      !before.corp.scoreArea.includes(c.sourceCardInstanceId) ||
      before.cardInstances[c.sourceCardInstanceId]?.definitionId !==
        c.sourceCardDefinitionId
    )
      throw Error("performance_agenda_source");
  }
  return amount(p.gainedCredits);
}

export function observeEconomy(
  before: GameState,
  after: GameState,
  event: GameEvent,
  action: LegalAction,
  outgoing: Record<Side, Economy>,
  incoming: Record<Side, Economy>,
) {
  const { side, type } = action;
  const source = (
    before.cardInstances[action.source] ??
    (typeof action.payload?.cardId === "string"
      ? before.cardInstances[action.payload.cardId]
      : undefined)
  )?.definitionId;
  const credited = event.publicPayload.sourceDefinitionId;
  const choice =
    type === "resolve_choice" && before.pendingChoice?.side === side
      ? before.pendingChoice
      : undefined;
  const bound =
    choice?.sourceCardDefinitionId ??
    (choice?.sourceCardInstanceId
      ? before.cardInstances[choice.sourceCardInstanceId]?.definitionId
      : undefined);
  const bonus = agendaIncome(before, action);
  const reserves = event.publicPayload.programReserveChanges ?? [];
  let sale = 0;
  for (const change of reserves) {
    if (change.status !== "sold") continue;
    if (side !== "runner" || bound !== change.sourceDefinitionId)
      throw Error("performance_reserve_source");
    sale += amount(change.credits);
  }
  // An optional install and a sale can come from the same reserve card.
  // The actual sale receipt, never the printed ability, determines the payout.
  const reserve = choice?.source === "runner_start.reserve_trade";
  const economic =
    !bonus &&
    !reserve &&
    type !== "score_agenda" &&
    (type === "gain_credit" || incomeCard(bound ?? source ?? credited, action));
  const clicks = action.costs.reduce((sum, c) => sum + (c.clicks ?? 0), 0);
  if (economic) {
    outgoing[side].clicks += clicks || Number(type === "gain_credit");
  }
  const bank = centralBankPayout(
    event.publicPayload.runnerCentralRunCreditBanksPaidJson,
  );
  for (const s of ["runner", "corp"] as const) {
    const row = outgoing[s];
    const start = startIncome(event, s);
    const agenda = s === "corp" ? bonus : 0;
    const payout = s === "runner" ? bank + sale : 0;
    const endIncome = successfulRunEndIncome(event, s);
    const delta = after[s].credits - before[s].credits;
    // The payout is separately witnessed, even if the closing access also pays costs.
    const residual = delta - start - agenda - payout - endIncome;
    row.net += endIncome;
    const attributed =
      !agenda &&
      !reserve &&
      ((side === s && economic && (!start || clicks > 0)) ||
        (!start && credited !== undefined && incomeCard(credited, action, s)));
    if (start || agenda || payout) {
      // For an automatic receipt there must be a matching actual pool change.
      // A simultaneous, separately bound money action owns its own net costs.
      if (residual < 0 && !attributed) {
        row.unassigned += -residual;
        continue;
      }
      incoming[s].net += start;
      row.net += payout;
      if (agenda) row.agendaCredits = amount(row.agendaCredits) + agenda;
    }
    if (attributed) row.net += residual;
    else if (
      residual > 0 &&
      (start ||
        agenda ||
        payout ||
        endIncome ||
        (!source &&
          credited === undefined &&
          ![
            "score_agenda",
            "gain_credit",
            "jack_out",
            "continue_run",
            "draw_card",
          ].includes(type)))
    )
      row.unassigned += residual;
  }
}
