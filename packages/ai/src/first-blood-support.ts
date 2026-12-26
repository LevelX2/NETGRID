import type { PlanningCardView } from "@netgrid/cards/planning";

// Keep separate uses of one card distinct. Only effects whose requirements
// are represented here can support a directive.
type Support =
  | { kind: "hand_limit"; increase: number }
  | { kind: "search"; filter: "any_card" | "hardware" | "resource" | "program" }
  | {
      kind: "selection";
      actions: number;
      look: number;
      allowedTypes: readonly string[];
      creditsPerCard: number;
      shuffleRemainder: boolean;
    }
  | {
      kind: "borrow";
      gain: number;
      lossPerTurn: number;
      payOnExitOrLose: number;
    }
  | {
      kind: "extra_actions";
      actions: number;
      endOfTurnDamage: number;
      damageType: string;
      preventable: boolean;
      limit: string;
    };

export function runnerSupport({ engine }: PlanningCardView): Support[] {
  const result: Support[] = [];
  for (const m of engine.modifiers ?? []) {
    if (
      m.kind === "hand_size" &&
      m.operation === "increase" &&
      m.activeWhile === "installed" &&
      m.side === "runner" &&
      m.sourceZone === "runner_installed"
    )
      result.push({ kind: "hand_limit", increase: m.amount });
  }
  for (const ability of engine.abilities ?? []) {
    if (ability.condition || ability.effects.length !== 1) continue;
    const effect = ability.effects[0];
    if (
      ability.kind === "on_play" &&
      ability.costs === "printed" &&
      !ability.playSelection &&
      effect?.kind === "search_stack_to_grip" &&
      !effect.installFoundCard &&
      (effect.selectionCount ?? 1) === 1 &&
      (effect.filter === "any_card" ||
        effect.filter === "hardware" ||
        effect.filter === "resource" ||
        effect.filter === "program")
    )
      result.push({ kind: "search", filter: effect.filter });
    if (
      ability.kind === "activated" &&
      ability.timing === "runner_main" &&
      !ability.limit &&
      ability.costs.length === 1 &&
      ability.costs[0]?.kind === "action" &&
      effect?.kind === "look_top_stack_take_matching"
    )
      result.push({
        kind: "selection",
        actions: ability.costs[0].amount,
        look: effect.count,
        allowedTypes: effect.allowedTypes,
        creditsPerCard: effect.costPerTaken,
        shuffleRemainder: effect.shuffleRemainder,
      });
  }
  const extra = engine.runnerUtilityLongtail;
  if (
    extra?.kind === "optional_extra_action_with_delayed_damage" &&
    extra.damageTiming === "end_of_turn"
  )
    result.push({
      kind: "extra_actions",
      actions: extra.extraActions,
      endOfTurnDamage: extra.damageAmount,
      damageType: extra.damageType,
      preventable: extra.preventable,
      limit: extra.limit,
    });
  const lifecycle = engine.lifecycle;
  const gain = lifecycle?.on_install?.[0];
  const due = lifecycle?.start_of_runner_turn?.[0];
  const loss = due?.effects[0];
  const exit = lifecycle?.on_leave_play?.[0];
  if (
    lifecycle?.on_install?.length === 1 &&
    gain?.kind === "gain_credits" &&
    !gain.condition &&
    gain.recipient === "controller" &&
    lifecycle.start_of_runner_turn?.length === 1 &&
    !due?.condition &&
    due?.effects.length === 1 &&
    loss?.kind === "lose_credits" &&
    loss.recipient === "controller" &&
    loss.amount !== undefined &&
    loss.mode !== "all" &&
    lifecycle.on_leave_play?.length === 1 &&
    exit?.kind === "pay_credits_or_lose_game" &&
    exit.payer === "controller" &&
    exit.loseSide === "controller"
  )
    result.push({
      kind: "borrow",
      gain: gain.amount,
      lossPerTurn: loss.amount,
      payOnExitOrLose: exit.amount,
    });
  return result;
}
