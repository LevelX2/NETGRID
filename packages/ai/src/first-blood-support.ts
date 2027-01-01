import type { PlanningCardView } from "@netgrid/cards/planning";

// Keep separate uses of one card distinct. Only effects whose requirements
// are represented here can support a directive.
type Support =
  | { kind: "hand_limit"; increase: number }
  | { kind: "income_until_run"; creditsPerRunnerTurnStart: number }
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

// A response window belongs to the opponent's successful trace. It does
// not imply a run, and cancelling a tag-only result is purely defensive.
export function tracePublicity({ engine }: PlanningCardView) {
  return (engine.abilities ?? []).flatMap((ability) => {
    if (
      ability.kind !== "activated" ||
      ability.timing !== "trace_success_cancel_window" ||
      ability.condition ||
      ability.limit ||
      ability.costs.length !== 2 ||
      ability.effects.length !== 2
    )
      return [];
    const payment = ability.costs.find((cost) => cost.kind === "credit");
    const trash = ability.costs.find((cost) => cost.kind === "trash_source");
    const reward = ability.effects.find(
      (effect) =>
        effect.kind ===
        "add_bad_publicity_if_cancelled_trace_has_non_tag_effect",
    );
    if (
      !payment ||
      trash?.amount !== 1 ||
      !reward ||
      !ability.effects.some(
        (effect) => effect.kind === "cancel_successful_trace_effect",
      )
    )
      return [];
    return [
      {
        trigger: "cancel_successful_trace" as const,
        activationCredits: payment.amount,
        consumesSource: true as const,
        pointsIfNonTagEffect: reward.amount,
        pointsIfTagsOnly: 0 as const,
      },
    ];
  });
}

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
  const turnEffect = due?.effects[0];
  if (
    lifecycle?.start_of_runner_turn?.length === 1 &&
    due &&
    !due.condition &&
    due.effects.length === 1 &&
    turnEffect?.kind === "gain_credits" &&
    turnEffect.per === undefined &&
    !turnEffect.condition &&
    (turnEffect.recipient === "controller" ||
      turnEffect.recipient === "runner") &&
    lifecycle.on_runner_run_start?.some(
      (trigger) =>
        !trigger.condition &&
        trigger.effects.some((effect) => effect.kind === "trash_source"),
    )
  ) {
    result.push({
      kind: "income_until_run",
      creditsPerRunnerTurnStart: turnEffect.amount,
    });
  }
  const exit = lifecycle?.on_leave_play?.[0];
  if (
    lifecycle?.on_install?.length === 1 &&
    gain?.kind === "gain_credits" &&
    gain.per === undefined &&
    !gain.condition &&
    gain.recipient === "controller" &&
    lifecycle.start_of_runner_turn?.length === 1 &&
    !due?.condition &&
    due?.effects.length === 1 &&
    turnEffect?.kind === "lose_credits" &&
    turnEffect.recipient === "controller" &&
    turnEffect.amount !== undefined &&
    turnEffect.mode !== "all" &&
    lifecycle.on_leave_play?.length === 1 &&
    exit?.kind === "pay_credits_or_lose_game" &&
    exit.payer === "controller" &&
    exit.loseSide === "controller"
  )
    result.push({
      kind: "borrow",
      gain: gain.amount,
      lossPerTurn: turnEffect.amount,
      payOnExitOrLose: exit.amount,
    });
  return result;
}
