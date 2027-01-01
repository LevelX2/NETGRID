import type { PlanningCardView } from "@netgrid/cards/planning";

// Keep timing, targets and payment with the effect. Do not infer use from
// a card name, hint rank or membership in a particular catalogue list.
function uses({ engine, side }: PlanningCardView) {
  const result = [];
  for (const ability of engine.abilities ?? []) {
    if (ability.kind !== "on_play" && ability.kind !== "activated") continue;
    if (ability.kind === "on_play" && ability.costs !== "printed") continue;
    const window =
      ability.kind === "on_play"
        ? ({
            use: "play",
            condition: ability.condition ?? null,
            selection: ability.playSelection ?? null,
          } as const)
        : ({
            use: "activate",
            timing: ability.timing,
            costs: ability.costs,
            condition: ability.condition ?? null,
            limit: ability.limit ?? null,
          } as const);
    for (const effect of ability.effects) {
      switch (effect.kind) {
        case "move_top_trash_to_grip":
        case "shuffle_grip_trash_and_stack_then_draw":
        case "make_run":
        case "add_current_run_access_count":
        case "add_bad_publicity_from_frame_up_history":
        case "corp_choice_derez_last_rezzed_black_ice_or_bad_publicity":
        case "trash_own_installed_cards_for_credits":
        case "pay_rez_cost_to_trash_rezzed_ice":
        case "trash_unrezzed_ice":
        case "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags":
        case "distribute_advancement_counters":
        case "move_advancement_counters":
        case "free_rez_installed_ice_with_counters":
          result.push({ window, effect });
          break;
        case "draw_cards":
        case "gain_actions":
        case "gain_credits":
          if (
            (effect.recipient === "controller" || effect.recipient === side) &&
            !(
              effect.kind === "gain_credits" &&
              (effect.condition || effect.per)
            )
          )
            result.push({ window, effect });
          break;
      }
    }
  }
  return result;
}

function additionalTags({ engine }: PlanningCardView) {
  const operations = [];
  const activated = [];
  for (const a of engine.abilities ?? []) {
    if (a.effects.length !== 1) continue;
    const [e] = a.effects;
    if (
      a.kind === "activated" &&
      e?.kind === "trace" &&
      e.onSuccess.some((s) => s.kind === "add_tags" && s.recipient === "runner")
    ) {
      activated.push({
        timing: a.timing,
        costs: a.costs,
        condition: a.condition ?? null,
        trace: e,
      });
    }
    const price = engine.characteristics.playCost;
    if (
      a.kind !== "on_play" ||
      a.costs !== "printed" ||
      a.playSelection ||
      price?.kind !== "fixed"
    )
      continue;
    if (
      a.condition?.kind === "runner_trashed_node_last_turn" &&
      e?.kind === "add_tags" &&
      e.recipient === "runner"
    )
      operations.push({
        credits: price.credits,
        tags: e.amount,
        trigger: { kind: "node_trashed" } as const,
      });
    if (
      a.condition?.kind === "runner_attempted_run_last_turn" &&
      e?.kind === "trace" &&
      e.onSuccess.length === 1 &&
      e.onSuccess[0]?.kind === "add_tags_by_trace_margin_over_runner_link"
    )
      operations.push({
        credits: price.credits,
        tags: "trace_margin" as const,
        trigger: {
          kind: "run_attempts",
          minimumRuns: a.condition.minimumRuns,
          traceLimit: e.traceLimit,
        } as const,
      });
  }
  return { operations, activated };
}

export function runnerMechanics({ engine }: PlanningCardView) {
  const replacement = engine.remainingReplacementLongtail;
  return {
    connection: engine.characteristics.subtypes.some((t) => t === "connection"),
    unique: engine.unique ?? null,
    breaker: Boolean(engine.icebreakerAbilities?.length),
    virus: engine.virusCounter ?? null,
    license: engine.runnerAgendaScoreLicense ?? null,
    multiAccess: (engine.modifiers ?? []).filter(
      (m) => m.kind === "access_count" && m.activeWhile === "installed",
    ),
    drawReplacement:
      replacement?.kind === "hidden_draw_keep_or_top_replacement"
        ? replacement
        : null,
  };
}

// Preserve the full modifier. Variable subtype choices, repeat effects and
// conditional breaker surcharges cannot be assigned from a list alone.
function iceSupport({ engine }: PlanningCardView) {
  const support = [];
  for (const m of engine.modifiers ?? []) {
    if (m.activeWhile !== "rezzed" || m.sourceZone !== "corp_root") continue;
    if (
      m.kind === "rez_cost" &&
      m.appliesTo.cardType === "ice" &&
      !m.appliesTo.selectedSubtypeAsSource
    )
      support.push(m);
    if (
      m.kind === "additional_subroutine" &&
      !m.repeat &&
      !m.appliesTo.sourceCardOnly &&
      !m.appliesTo.subtypeAnyOf
    )
      support.push(m);
    if (
      m.kind === "break_subroutine_cost" &&
      !m.appliesToRunner &&
      !m.onlySubroutineType
    )
      support.push(m);
  }
  return support;
}

export function corpMechanics(card: PlanningCardView) {
  const { engine } = card;
  const debt = engine.remainingReplacementLongtail;
  const extra = engine.uniqueDirectLongtail;
  const support = iceSupport(card);
  return {
    ...(support.length ? { iceSupport: support } : {}),
    ...(card.cardType === "ice"
      ? { printedSubtypes: engine.characteristics.subtypes }
      : {}),
    advancement: engine.characteristics.numeric.advancementRequirement,
    scored: engine.scoredAgenda ?? null,
    rez: engine.characteristics.numeric.rezCost,
    stopsRun:
      engine.printedSubroutines?.some((s) => s.kind === "end_the_run") ?? false,
    debt: debt?.kind === "obligation_debt" ? debt : null,
    leaveRisk: extra?.kind === "rezzed_leave_action_gain_asset" ? extra : null,
    tags: additionalTags(card),
  };
}
export { uses };
