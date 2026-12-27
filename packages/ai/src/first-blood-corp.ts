import { ref, sources, strategy, type Facts } from "./first-blood-strategy";
import { copies, openingFive, type FlatlinePaths } from "./first-blood-paths";

export function corpStrategy(facts: Facts, damage: FlatlinePaths) {
  const cards = facts.cards.filter((c) => c.side === "corp");
  const { way, role, summarize } = strategy(facts);
  const target = facts.rules.agendaPointsToWin;
  const agendas = cards.flatMap((c) => {
    if (c.cardType !== "agenda" || c.agendaPoints === null) return [];
    const { advancement, scored } = c.mechanics;
    const bonus =
      scored?.kind === "overadvance_bonus_agenda_points"
        ? scored.perExcessAdvancementCounters
        : null;
    return [
      {
        ...ref(c),
        advancement,
        points: c.agendaPoints,
        scored,
        missingAfterOnePrintedScore: Math.max(0, target - c.agendaPoints),
        nextBonus:
          bonus !== null && advancement !== null
            ? { counters: advancement + bonus, points: c.agendaPoints + 1 }
            : null,
      },
    ];
  });
  const ice = cards
    .filter((c) => c.cardType === "ice")
    .map((c) => ({
      ...ref(c),
      rez: c.mechanics.rez,
      printedSubtypes: c.mechanics.printedSubtypes,
      stopsRun: c.mechanics.stopsRun,
    }));
  const stops = ice.filter((c) => c.stopsRun);
  // Eligible printed targets are possibilities, never a live rez quote
  // or a change to the ICE's printed cost or subroutines.
  const iceSupport = cards.flatMap((c) =>
    (c.mechanics.iceSupport ?? []).map((modifier) => {
      const tax = modifier.kind === "break_subroutine_cost";
      const subtype = tax ? undefined : modifier.appliesTo.subtype;
      const sameServer = tax
        ? modifier.sameServerAsSource
        : modifier.appliesTo.sameServerAsSource;
      const targetIds = ice
        .filter(
          (target) =>
            !subtype ||
            target.printedSubtypes?.some(
              (t) => t.replaceAll(" ", "_") === subtype,
            ),
        )
        .map((target) => target.cardId);
      if (targetIds.length)
        role(
          [c],
          tax
            ? "tax_each_subroutine_break"
            : modifier.kind === "rez_cost"
              ? "reduce_ice_rez_cost"
              : "append_subroutine",
          "install",
          "source_rezzed",
          "eligible_ice",
          ...(sameServer ? ["same_server"] : []),
        );
      return { ...ref(c), rez: c.mechanics.rez, modifier, targetIds };
    }),
  );
  const financing = sources(
    cards,
    "free_rez_installed_ice_with_counters",
  ).filter((s) => s.effect.lifecycle === "rent_to_own_start_corp_turn");
  const financed = ice.map((c) => ({
    ...c,
    openingFiveWithFinancing: openingFive(
      facts.totalCards,
      c.quantity,
      copies(financing),
    ),
  }));
  const markers = sources(cards, "distribute_advancement_counters");
  const transfer = sources(cards, "move_advancement_counters");
  const actions = sources(cards, "gain_actions")
    .filter((s) => s.window.use === "play")
    .map((s) => ({ ...s, netActions: s.effect.amount - 1 }));
  const cashOut = sources(cards, "gain_credits").filter(
    (s) =>
      s.window.use === "activate" &&
      s.window.costs.some(
        (cost) =>
          cost.kind === "advancement_counter" && cost.source === "source",
      ) &&
      transfer.some(
        (t) => t.cardId === s.cardId && t.effect.source === "source_card",
      ),
  );
  const obligations = cards.flatMap((c) =>
    c.mechanics.debt
      ? [{ ...ref(c), ...c.mechanics.debt, loss: "unpaid_debt" as const }]
      : [],
  );
  const leaveRisk = cards.flatMap((c) =>
    c.mechanics.leaveRisk
      ? [
          {
            ...ref(c),
            rez: c.mechanics.rez,
            ...c.mechanics.leaveRisk,
            loss: "leaves_while_rezzed" as const,
          },
        ]
      : [],
  );
  const afterScore = agendas.filter(
    (c) => c.scored?.kind === "score_rez_installed_ice_at_no_cost",
  );
  if (agendas.length) {
    // Generic ICE can defend HQ or R&D just as well. Require additional
    // evidence before promoting scoring over another independent route.
    const special = [...markers, ...transfer];
    const protectedRoute =
      stops.length > 0 && (financing.length > 0 || afterScore.length > 0);
    const signal =
      special.length || protectedRoute
        ? "strong_evidence"
        : "conditional_route";
    way(
      "corp.agenda_scoring",
      "agenda_points",
      signal,
      agendas,
      "install_and_advance",
      "score_to_target",
    );
    way(
      "corp.protected_scoring",
      "agenda_points",
      "conditional_route",
      stops,
      "protect_scoring_server",
      "fund_rez",
      "runner_may_pass",
    );
    way(
      "corp.advance_counters",
      "agenda_points",
      "conditional_route",
      markers,
      "pay_cost",
      "installed_advanceable_target",
    );
    way(
      "corp.transfer",
      "agenda_points",
      "conditional_route",
      transfer,
      "store_before_moving",
      "eligible_target",
    );
    way(
      "corp.extra_actions",
      "agenda_points",
      "conditional_route",
      actions,
      "pay_before_gain",
      "spend_play_action",
    );
    role(agendas, "score_to_target", "score", "sufficient_advancement");
    role(
      afterScore,
      "free_rez_after_score",
      "trigger",
      "installed_ice",
      "score_first",
    );
    role(stops, "protect_scoring_fort", "install", "reserve_rez_credits");
    for (const m of markers)
      role([m], "add_markers", m.window.use, "pay_cost", "eligible_target");
    for (const t of transfer) {
      // An operation selects a donor. Only a bank that actually pays out
      // its own counters has a competing use for those same counters.
      if (t.effect.source === "source_card")
        role(
          [t],
          "reserve_markers",
          "reserve",
          cashOut.some((c) => c.cardId === t.cardId)
            ? "do_not_cash_out_same_counter"
            : "retain_source_counters",
        );
      role(
        [t],
        "move_stored_markers",
        t.window.use,
        t.effect.source === "source_card" ? "source_counters" : "choose_donor",
        "available_counters",
        "eligible_target",
      );
    }
    role(actions, "accelerate_scoring", "play", "net_gain_after_play");
  }
  role(
    cashOut,
    "cash_out_marker",
    "activate",
    "forgo_transfer_of_spent_counter",
  );
  if (ice.length)
    role(
      financing,
      "finance_ice",
      "play",
      "installed_ice",
      "future_term_payments",
    );
  role(
    obligations,
    "borrow_against_agenda_point",
    "install",
    "rez_cost",
    "recurring_debt",
  );
  role(
    leaveRisk,
    "gain_actions_at_risk",
    "install",
    "must_not_leave_while_rezzed",
  );
  const chain = damage.tagAndBag;
  if (chain) {
    const tags = [
      ...chain.tagSources.operations,
      ...chain.tagSources.activated,
      ...chain.tagSources.access,
    ];
    way(
      chain.id,
      "flatline",
      tags.length && copies(chain.payoffs) > 1
        ? "strong_evidence"
        : "conditional_route",
      chain.payoffs,
      "sufficient_tags_at_play",
      "fund_damage",
      "exceed_remaining_grip_after_prevention",
    );
    role(
      chain.tagSources.operations,
      "give_tags",
      "play",
      "previous_turn_trigger",
    );
    role(
      chain.tagSources.activated,
      "trace_for_tag",
      "activate",
      "successful_trace",
    );
    role(
      chain.tagSources.access,
      "tag_on_access",
      "trigger",
      "eligible_access",
      "pay_once",
    );
    role(
      chain.payoffs,
      "deal_tagged_damage",
      "play",
      "minimum_tags_present_now",
    );
  }
  if (damage.accessDamage) {
    const path = damage.accessDamage;
    way(
      path.id,
      "flatline",
      "conditional_route",
      path.sources,
      "eligible_access",
      "pay_once",
      "exceed_remaining_grip_after_prevention",
    );
    role(
      path.sources,
      "damage_on_access",
      "trigger",
      "eligible_access",
      "pay_once",
    );
  }
  return {
    scoring: {
      target,
      printedPoints: facts.agendaPoints,
      agendas,
      ice: financed,
      iceSupport,
      financing,
      markers,
      transfer,
      cashOut,
      actions,
      afterScore,
    },
    risks: { obligations, leaveRisk },
    strategy: summarize(),
  };
}
