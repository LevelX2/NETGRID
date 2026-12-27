import {
  copies,
  openingFive,
  type PublicityPath,
  type OpponentPublicity,
} from "./first-blood-paths";
import { ref, sources, strategy, type Facts } from "./first-blood-strategy";

type Runner = Extract<Facts["cards"][number], { side: "runner" }>;

function consumption(
  cards: Runner[],
  direct: PublicityPath,
  size: number,
  threshold: number,
) {
  const suppliers = cards
    .filter((c) => c.mechanics.connection)
    .map((c) => ({
      ...ref(c),
      unique: c.mechanics.unique,
      beforeConsumption: c.support.filter((s) => s.kind === "extra_actions"),
      drawReplacement: c.mechanics.drawReplacement,
    }));
  const installations = copies(suppliers);
  // Alternatives share one pool of installations. Never sum their bounds.
  const conversions = cards.flatMap((c) => {
    const cost = c.connectionPublicity;
    if (!cost) return [];
    const plays = Math.min(
      c.quantity,
      Math.floor(installations / cost.consumed),
    );
    const credits = c.playCost?.kind === "fixed" ? c.playCost.credits : null;
    return [
      {
        ...ref(c),
        ...cost,
        plays,
        installationsNeeded: c.quantity * cost.consumed,
        eventCredits: credits === null ? null : plays * credits,
        pointsFromPairs: plays * cost.points,
        openingFiveWithEventAndConnection: openingFive(
          size,
          c.quantity,
          installations,
        ),
      },
    ];
  });
  const [only] = conversions;
  if (!only) return null;
  const combined =
    conversions.length === 1
      ? (direct?.singlePassFromZero.printedPoints ?? 0) + only.pointsFromPairs
      : null;
  const hit = direct?.sources[0];
  const directCredits = !direct
    ? 0
    : direct.sources.length === 1 && hit && hit.creditsPerPlay !== null
      ? hit.quantity * hit.creditsPerPlay
      : null;
  return {
    suppliers,
    installations,
    conversions,
    singlePass:
      combined === null
        ? null
        : {
            points: combined,
            missing: Math.max(0, threshold - combined),
            allEventCredits:
              directCredits === null || only.eventCredits === null
                ? null
                : directCredits + only.eventCredits,
          },
    competingSales: sources(cards, "trash_own_installed_cards_for_credits"),
    requires: [
      "install_each_consumed_copy",
      "respect_uniqueness_and_order",
      "no_double_spend",
      "delayed_damage_still_due",
    ],
  };
}

function access(cards: Runner[]) {
  const runs = sources(cards, "make_run");
  const breakers = cards.filter((c) => c.mechanics.breaker).map(ref);
  const bypass = runs.filter((s) => s.effect.bypassFirstIce);
  const removal = [
    ...sources(cards, "trash_unrezzed_ice"),
    ...sources(cards, "pay_rez_cost_to_trash_rezzed_ice"),
    ...sources(
      cards,
      "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags",
    ),
  ];
  const viruses = cards.flatMap((c) =>
    c.mechanics.virus ? [{ ...ref(c), virus: c.mechanics.virus }] : [],
  );
  const attrition = viruses.filter(
    (c) =>
      c.virus.startOfCorpTurn?.kind ===
      "trash_top_rd_cards_faceup_per_two_counters",
  );
  const forcedDraw = viruses.filter(
    (c) => c.virus.startOfCorpTurn?.kind === "draw_extra_cards_per_counter",
  );
  const randomPoints = viruses.filter(
    (c) =>
      c.virus.startOfCorpTurn?.kind === "roll_per_counter_add_bad_publicity",
  );
  const multiAccess = [
    ...cards.flatMap((c) =>
      c.mechanics.multiAccess.map((m) => ({ ...ref(c), modifier: m })),
    ),
    ...sources(cards, "add_current_run_access_count"),
    ...viruses.filter((c) => c.virus.centralAccessCountModifier),
  ];
  const license = cards.flatMap((c) =>
    c.mechanics.license
      ? [{ ...ref(c), ...c.mechanics.license, while: "in_play" as const }]
      : [],
  );
  return {
    breakers,
    runs,
    bypass,
    removal,
    multiAccess,
    privateLooks: runs.filter(
      (s) => s.effect.successfulRunAccessReplacement === "private_look_top_rd",
    ),
    license,
    attrition,
    forcedDraw,
    randomPoints,
    accessEvidence:
      breakers.length || bypass.length || removal.length
        ? "tools_identified"
        : "no_reliable_access_identified",
    agendaAccessReplacement: runs.filter(
      (s) =>
        s.effect.successfulRunAccessReplacement === "runner_gain_agenda_point",
    ),
    conditionalRunPoints: runs.filter((s) => s.effect.badPublicityRunAftermath),
    dualCentral: sources(cards, "add_bad_publicity_from_frame_up_history"),
    corpChoice: sources(
      cards,
      "corp_choice_derez_last_rezzed_black_ice_or_bad_publicity",
    ),
  };
}

export function runnerStrategy(
  facts: Facts,
  direct: PublicityPath,
  opponent: OpponentPublicity,
) {
  const cards = facts.cards.filter((c) => c.side === "runner");
  const { way, role, summarize } = strategy(facts);
  const threshold = facts.directPublicity!.threshold;
  const connections = consumption(cards, direct, facts.totalCards, threshold);
  const a = access(cards);
  const recovery = {
    top: sources(cards, "move_top_trash_to_grip"),
    shuffle: sources(cards, "shuffle_grip_trash_and_stack_then_draw"),
  };
  const replay =
    direct && recovery.top.length
      ? direct.sources.map((hit) => ({
          cardId: hit.cardId,
          replayCredits: hit.creditsPerPlay,
          requires: [
            "matching_top_of_heap",
            "pay_retrieval_and_replay",
            "survive_damage_again",
          ],
        }))
      : [];
  const strongDirect = direct?.intent === "closeout_candidate";
  // A strong direct package cannot turn a stray event without any usable
  // pair into a second primary route.
  const strongPairs =
    connections?.singlePass &&
    connections.singlePass.points >= threshold - 1 &&
    connections.conversions.some(
      (c) =>
        c.plays > 0 && (!strongDirect || c.pointsFromPairs >= threshold - 1),
    );
  if (direct) {
    way(
      direct.id,
      "bad_publicity",
      strongDirect ? "strong_evidence" : "contribution",
      direct.sources,
      ...direct.requires,
    );
    role(direct.sources, "direct_points", "play", ...direct.requires);
  }
  if (opponent) {
    way(
      opponent.id,
      "bad_publicity",
      "contribution",
      opponent.sources,
      ...opponent.requires,
    );
    role(opponent.sources, "cancel_trace", "activate", ...opponent.requires);
  }
  if (connections) {
    way(
      "runner.connection_publicity",
      "bad_publicity",
      strongPairs
        ? "strong_evidence"
        : connections.conversions.some((c) => c.plays)
          ? "conditional_route"
          : "contribution",
      connections.conversions,
      ...connections.requires,
    );
    role(
      connections.conversions,
      "convert_connections",
      "play",
      "enough_installed_connections",
      "fund_event",
    );
    role(
      connections.suppliers,
      "supply_connections",
      "install",
      "respect_unique_limits",
    );
    role(
      connections.suppliers,
      "pay_connection_cost",
      "consume",
      "forgo_future_uses",
    );
    role(
      connections.suppliers.filter((c) => c.beforeConsumption.length),
      "gain_actions_before_consumption",
      "activate",
      "end_turn_damage_remains",
    );
    role(
      connections.competingSales,
      "cash_in_installed_cards",
      "play",
      "do_not_resell_consumed_connections",
    );
  }
  role(
    recovery.top,
    "retrieve_top_of_heap",
    "activate",
    "matching_top_of_heap",
    "pay_retrieval_and_replay",
  );
  role(
    recovery.shuffle,
    "recycle_and_redraw",
    "play",
    "random_redraw_no_guaranteed_reuse",
  );
  const exhausted = [...a.attrition, ...a.forcedDraw];
  way(
    "runner.rd_exhaustion",
    "empty_rd_draw",
    a.attrition.length && a.forcedDraw.length
      ? "strong_evidence"
      : "conditional_route",
    exhausted,
    "successful_rd_runs",
    "retain_counters_until_corp_turn",
    "corp_must_draw_from_empty_rd",
  );
  role(
    a.attrition,
    "thin_rd",
    "trigger",
    "sufficient_counters",
    "corp_turn_start",
  );
  role(
    a.forcedDraw,
    "force_draw",
    "trigger",
    "retain_counters",
    "corp_turn_start",
  );
  const agendaTools = [
    ...a.breakers,
    ...a.bypass,
    ...a.removal,
    ...a.multiAccess,
    ...a.agendaAccessReplacement,
  ];
  const specialized =
    a.multiAccess.length ||
    a.agendaAccessReplacement.length ||
    a.removal.length;
  way(
    "runner.agenda_access",
    "agenda_points",
    specialized && copies(agendaTools) > 1
      ? "strong_evidence"
      : "conditional_route",
    agendaTools,
    "reach_server",
    "gain_agenda_points",
    "no_active_score_lock",
  );
  role(a.breakers, "break_ice", "install", "compatible_ice_and_budget");
  role(a.bypass, "bypass_first_ice", "play", "remaining_ice_unresolved");
  role(
    a.removal,
    "remove_ice",
    "play",
    "successful_run_condition",
    "eligible_target",
  );
  for (const bonus of a.multiAccess)
    role(
      [bonus],
      "increase_access",
      "window" in bonus ? bonus.window.use : "trigger",
      "eligible_server",
      "actual_access",
      "not_forced_draw",
    );
  for (const look of a.privateLooks)
    role(
      [look],
      "inspect_rd_instead_of_access",
      look.window.use,
      "successful_run",
      "no_access_bonuses_on_this_run",
      "not_forced_draw",
    );
  role(
    a.agendaAccessReplacement,
    "gain_point_instead_of_access",
    "play",
    "successful_run",
  );
  way(
    "runner.run_publicity",
    "bad_publicity",
    a.randomPoints.length && a.dualCentral.length
      ? "strong_evidence"
      : a.randomPoints.length || a.dualCentral.length
        ? "conditional_route"
        : "contribution",
    [
      ...a.dualCentral,
      ...a.randomPoints,
      ...a.conditionalRunPoints,
      ...a.corpChoice,
      ...a.license,
    ],
    "check_each_trigger",
    "no_fixed_yield",
  );
  role(
    a.randomPoints,
    "roll_for_points",
    "trigger",
    "successful_hq_run",
    "retain_counters",
    "roll_required",
  );
  role(
    a.dualCentral,
    "use_both_centrals",
    "play",
    "successful_hq_and_rd_same_turn",
  );
  role(
    a.license,
    "convert_steal_and_block_agenda_win",
    "install",
    "while_in_play_only",
  );
  role(
    a.conditionalRunPoints,
    "seek_qualifying_run_effect",
    "play",
    "matching_subtypes",
  );
  role(a.corpChoice, "offer_corp_choice", "play", "corp_can_decline_points");
  for (const c of cards)
    for (const effect of c.support) {
      if (effect.kind === "extra_actions")
        role([c], effect.kind, "activate", "delayed_damage");
      if (effect.kind === "income_until_run")
        role([c], effect.kind, "install", "lose_future_income_on_run_start");
      if (effect.kind === "borrow")
        role([c], effect.kind, "install", "reserve_exit_payment");
      if (effect.kind === "selection")
        role([c], effect.kind, "activate", "eligible_cards", "fund_selection");
      if (effect.kind === "search")
        role([c], effect.kind, "play", "eligible_target");
      if (effect.kind === "hand_limit")
        role([c], effect.kind, "install", "does_not_prevent_damage");
    }
  return {
    connections,
    noRunContributions: {
      direct: direct?.singlePassFromZero.printedPoints ?? 0,
      withInstalledConnections: connections?.singlePass ?? null,
      excludes: ["opponent_trace", "run_triggers", "reuse", "random_yield"],
    },
    recovery: { ...recovery, replay },
    access: a,
    agendaTarget: facts.rules.agendaPointsToWin,
    strategy: summarize(),
  };
}
