import type { FirstBloodProfile } from "./first-blood-facts";
import type {
  PublicityPath,
  FlatlinePaths,
  OpponentPublicity,
} from "./first-blood-paths";

// Static preferences for individual uses. There is intentionally no phase
// detector, action selection, numeric AI weight or binding to a match here.
type Priority = "prioritize" | "conditional" | "hold";
type Use = "install" | "activate" | "select" | "play" | "on_access" | "retain";
type Path =
  | "runner.direct_publicity"
  | "runner.trace_publicity"
  | "corp.tag_and_bag"
  | "corp.access_damage";
function directive<
  const Purpose extends string,
  const Conditions extends readonly string[],
>(
  cardId: number,
  path: Path,
  use: Use,
  purpose: Purpose,
  setup: Priority,
  preparation: Priority,
  finish: Priority,
  ...conditions: Conditions
) {
  return {
    cardId,
    path,
    use,
    purpose,
    phases: { setup, preparation, finish },
    conditions,
  } as const;
}

type Source = NonNullable<PublicityPath>["sources"][number];

// Lower bounds for repeated use of one event. Ignore random loss of later
// copies, prevention, other card payments and turn boundaries. These are
// cumulative card requirements, not a required hand size or a success claim.
function requirements(source: Source) {
  const [effect] = source.effects;
  if (!effect || source.effects.length !== 1 || effect.points <= 0) return null;
  const damage = effect.selfDamage.reduce((n, d) => n + d.amount, 0);
  const core = effect.selfDamage.reduce(
    (n, d) => n + (d.type === "core" ? d.amount : 0),
    0,
  );
  return Array.from({ length: source.fromZero.plays }, (_, index) => {
    const plays = index + 1;
    return {
      plays,
      credits:
        source.creditsPerPlay === null ? null : plays * source.creditsPerPlay,
      cardsToSurvive: plays * (1 + damage),
      cardsIfFinalCreditWinsDespiteFlatline: plays + index * damage,
      // Protect every later play even if all earlier damage hits copies.
      copiesToWithstandWorstCaseWithoutRefill: plays + index * damage,
      handLimitLossWithoutPrevention: plays * core,
    };
  });
}

export function runnerDirectives(
  cards: FirstBloodProfile["cards"],
  path: PublicityPath,
  opponent: OpponentPublicity,
) {
  const direct = directivesForDirectHits(cards, path);
  if (!opponent) return direct;
  const reactions = opponent.sources.flatMap((source) => [
    {
      ...directive(
        source.cardId,
        opponent.id,
        "install",
        "prepare_trace_response",
        "conditional",
        "conditional",
        "conditional",
        "credible_trace_threat",
        "reserve_activation_credits",
        "do_not_seek_a_run_for_an_unknown_trace",
      ),
      source,
    },
    {
      ...directive(
        source.cardId,
        opponent.id,
        "activate",
        "cancel_successful_trace",
        "conditional",
        "conditional",
        "conditional",
        "successful_trace_only",
        "spend_installed_source",
        "tags_only_defense",
        "non_tag_component_for_publicity",
      ),
      source,
    },
  ]);
  return [...direct, ...reactions];
}

export function directivesForDirectHits(
  cards: FirstBloodProfile["cards"],
  path: PublicityPath,
) {
  if (!path || path.intent !== "closeout_candidate") return [];
  const coreRisk = path.sources.some((s) =>
    s.effects.some((e) =>
      e.selfDamage.some((d) => d.type === "core" && d.amount > 0),
    ),
  );
  const damageRisk = path.sources.some((s) =>
    s.effects.some((e) => e.selfDamage.some((d) => d.amount > 0)),
  );
  const runners = cards.filter((c) => c.side === "runner");
  const hits = new Set(path.sources.map((s) => s.cardId));
  // A tutor can find a selector. A selector may in turn find the tutor,
  // but a cycle alone is never evidence for a useful target.
  const targets = runners.filter(
    (c) =>
      hits.has(c.cardId) ||
      c.support.some((s) => {
        if (s.kind === "search") return false;
        if (s.kind === "hand_limit") return coreRisk;
        if (s.kind === "selection")
          return runners.some(
            (t) =>
              s.allowedTypes.some((type) => type === t.cardType) &&
              (damageRisk || hits.has(t.cardId)),
          );
        return true;
      }),
  );
  const selectionTargets = runners.filter(
    (c) =>
      targets.includes(c) ||
      c.support.some(
        (s) =>
          s.kind === "search" &&
          targets.some(
            (t) => s.filter === "any_card" || t.cardType === s.filter,
          ),
      ),
  );
  const output = [];
  for (const source of path.sources) {
    output.push({
      ...directive(
        source.cardId,
        path.id,
        "play",
        "credit_publicity",
        "hold",
        "conditional",
        "prioritize",
        "fund_remaining_plays",
        "keep_followup_accessible",
        "survive_until_credit",
        "simultaneous_flatline_only_on_winning_credit",
      ),
      missingFromSinglePass: path.singlePassFromZero.missing,
      requirements: requirements(source),
    });
  }
  for (const card of runners)
    for (const effect of card.support) {
      const id = card.cardId;
      switch (effect.kind) {
        case "hand_limit":
          if (coreRisk)
            output.push({
              ...directive(
                id,
                path.id,
                "install",
                "extend_hand_limit",
                "prioritize",
                "prioritize",
                "conditional",
                "before_negative_limit_at_discard",
                "not_damage_prevention",
              ),
              effect,
            });
          break;
        case "income_until_run":
          output.push({
            ...directive(
              id,
              path.id,
              "install",
              "build_recurring_income",
              "prioritize",
              "conditional",
              "hold",
              "first_payment_next_runner_turn",
              "need_future_funding",
              "no_run_before_payment",
            ),
            effect,
          });
          output.push({
            ...directive(
              id,
              path.id,
              "retain",
              "protect_recurring_income",
              "prioritize",
              "prioritize",
              "conditional",
              "all_installed_copies_lost_at_run_start",
              "weigh_future_income_against_run",
              "no_future_payment_needed_after_victory",
            ),
            effect,
          });
          break;
        case "borrow":
          output.push({
            ...directive(
              id,
              path.id,
              "install",
              "fund_sequence",
              "prioritize",
              "conditional",
              "conditional",
              "only_if_funding_gap",
              "include_per_copy_upkeep",
              "avoid_unpayable_exit",
            ),
            effect,
          });
          break;
        case "extra_actions":
          output.push({
            ...directive(
              id,
              path.id,
              "install",
              "reserve_extra_actions",
              "prioritize",
              "prioritize",
              "conditional",
              "count_install_action",
              "need_future_actions",
            ),
            effect,
          });
          output.push({
            ...directive(
              id,
              path.id,
              "activate",
              "bridge_action_gap",
              "hold",
              "hold",
              "prioritize",
              "only_if_action_gap",
              "win_before_delayed_damage_or_survive_it",
            ),
            effect,
          });
          break;
        case "search": {
          const targetIds = targets
            .filter(
              (t) =>
                effect.filter === "any_card" || t.cardType === effect.filter,
            )
            .map((t) => t.cardId);
          if (targetIds.length)
            output.push({
              ...directive(
                id,
                path.id,
                "play",
                "find_missing_component",
                "conditional",
                "conditional",
                "conditional",
                "target_still_in_stack",
                "reserve_target_cost_and_action",
              ),
              effect,
              targetIds,
            });
          break;
        }
        case "selection": {
          const eligible = runners.filter((t) =>
            effect.allowedTypes.some((type) => type === t.cardType),
          );
          if (!eligible.length) break;
          const eligibleIds = eligible.map((t) => t.cardId);
          const hitIds = eligibleIds.filter((target) => hits.has(target));
          // A repeatable selector is already installed while choosing.
          // Spare copies can still thin the stack or absorb damage.
          const targetIds = selectionTargets
            .filter((t) => t.cardId !== id && eligibleIds.includes(t.cardId))
            .map((t) => t.cardId);
          if (!targetIds.length && !damageRisk) break;
          output.push({
            ...directive(
              id,
              path.id,
              "install",
              "enable_repeated_selection",
              "prioritize",
              "prioritize",
              "conditional",
              "need_selection",
              "reserve_activation_cost",
            ),
            effect,
          });
          if (targetIds.length)
            output.push({
              ...directive(
                id,
                path.id,
                "select",
                "take_needed_components",
                "prioritize",
                "prioritize",
                "prioritize",
                "only_offered_cards",
                "reserve_followup_credits",
              ),
              effect,
              targetIds,
            });
          if (hitIds.length && damageRisk)
            output.push({
              ...directive(
                id,
                path.id,
                "select",
                "secure_followup_copies",
                "hold",
                "conditional",
                "prioritize",
                "more_than_one_hit_remaining",
                "allow_for_random_loss_before_next_hit",
                "reserve_followup_credits",
              ),
              effect,
              hitIds,
            });
          if (
            hitIds.length &&
            effect.shuffleRemainder &&
            eligibleIds.some((target) => !hits.has(target))
          )
            output.push({
              ...directive(
                id,
                path.id,
                "select",
                "concentrate_remaining_hits",
                "conditional",
                "conditional",
                "hold",
                "only_spare_credits_and_grip",
                "do_not_assume_future_draws",
              ),
              effect,
              hitIds,
              nonHitIds: eligibleIds.filter((target) => !hits.has(target)),
            });
          if (damageRisk)
            output.push({
              ...directive(
                id,
                path.id,
                "select",
                "replenish_damage_buffer",
                "hold",
                "conditional",
                "prioritize",
                "even_redundant_copies",
                "reserve_followup_credits",
                "random_damage_may_remove_required_cards",
                "does_not_restore_hand_limit",
              ),
              effect,
              eligibleIds,
            });
          break;
        }
      }
    }
  return output;
}

export function corpDirectives({ tagAndBag, accessDamage }: FlatlinePaths) {
  const output = [];
  if (tagAndBag?.payoffs.length) {
    for (const source of tagAndBag.tagSources.operations)
      output.push({
        ...directive(
          source.cardId,
          tagAndBag.id,
          "play",
          "create_tag_window",
          "hold",
          "conditional",
          "prioritize",
          "trigger_met_last_runner_turn",
          "need_tag",
          "reserve_payoff_cost_and_action",
        ),
        source,
        payoffIds: tagAndBag.payoffs.map((c) => c.cardId),
      });
    for (const source of tagAndBag.tagSources.activated)
      output.push({
        ...directive(
          source.cardId,
          tagAndBag.id,
          "activate",
          "trace_for_tag",
          "hold",
          "conditional",
          "conditional",
          "installed_and_rezzed",
          "successful_trace",
          "reserve_payoff_cost_and_action",
        ),
        source,
        payoffIds: tagAndBag.payoffs.map((c) => c.cardId),
      });
    for (const payoff of tagAndBag.payoffs)
      output.push({
        ...directive(
          payoff.cardId,
          tagAndBag.id,
          "play",
          "convert_existing_tag",
          "hold",
          "conditional",
          "prioritize",
          "minimum_tags_present_now",
          "account_for_damage_prevention_and_grip",
        ),
        payoff,
      });
  }
  // A paid access producing damage and a tag represents one payment.
  const triggers = new Set([
    ...(accessDamage?.sources ?? []),
    ...(tagAndBag?.tagSources.access ?? []),
  ]);
  for (const source of triggers) {
    const createsTagWindow = source.tags && Boolean(tagAndBag?.payoffs.length);
    if (!source.damage && !createsTagWindow) continue;
    output.push({
      ...directive(
        source.cardId,
        source.damage ? "corp.access_damage" : "corp.tag_and_bag",
        "on_access",
        "resolve_access_effect",
        "conditional",
        "conditional",
        "conditional",
        "eligible_zone_and_activation",
        "reserve_payment_once",
        "runner_must_access",
      ),
      source,
      createsTagWindow,
    });
  }
  return output;
}
