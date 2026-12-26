import type { FirstBloodProfile } from "./first-blood";

// The same input works for catalogue entries and on-demand profiles.
// No deck ID, guide, match state or AI capability is part of this judgement.
type Facts = Omit<FirstBloodProfile, "binding">;
type Card = Facts["cards"][number];

function copies(cards: readonly { quantity: number }[]) {
  return cards.reduce((sum, c) => sum + c.quantity, 0);
}

// A sample from the unmodified deck, without replacement, search or redraw.
// Below five cards there is no such sample, even in the editor.
function openingFive(size: number, a: number, b?: number) {
  if (size < 5) return null;
  function miss(count: number) {
    let p = 1;
    for (let i = 0; i < 5; i++) p *= Math.max(0, size - count - i) / (size - i);
    return p;
  }
  if (b === undefined) return 1 - miss(a);
  if (!a || !b) return 0;
  // Inclusion-exclusion for two disjoint sets of cards.
  return 1 - miss(a) - miss(b) + miss(a + b);
}

function publicity(facts: Facts) {
  const direct = facts.directPublicity;
  if (!direct || direct.printedPoints === 0) return null;
  const { printedPoints, threshold } = direct;
  const sources = facts.cards.flatMap((card) => {
    if (card.side !== "runner" || !card.directPublicity.length) return [];
    const points = card.directPublicity.reduce((n, e) => n + e.points, 0);
    const plays = Math.ceil(threshold / points);
    return [
      {
        cardId: card.cardId,
        quantity: card.quantity,
        effects: card.directPublicity,
        // Budget if using only this source, even if a copy is missing.
        fromZero: {
          plays,
          credits:
            card.playCost?.kind === "fixed"
              ? plays * card.playCost.credits
              : null,
        },
      },
    ];
  });
  const missing = Math.max(0, threshold - printedPoints);
  return {
    id: "runner.direct_publicity",
    goal: "bad_publicity",
    intent: missing <= 1 ? "closeout_candidate" : "contribution_only",
    sources,
    singlePassFromZero: { threshold, printedPoints, missing },
    openingFiveWithSource: openingFive(facts.totalCards, copies(sources)),
    // The threshold checks credited points. Resolving each earlier hit and
    // surviving its damage are independent requirements.
    requires: [
      "pay_each_play",
      "survive_until_credit",
      "reach_credited_threshold",
    ],
  } as const;
}

function accessRoles(card: Extract<Card, { side: "corp" }>) {
  return card.access.flatMap((trigger) => {
    const tags = trigger.effects.some(
      (e) => e.kind === "add_tags" && e.recipient === "runner",
    );
    const damage = trigger.effects.some(
      (e) => e.kind === "damage" && e.recipient === "runner",
    );
    if (!tags && !damage) return [];
    // One trigger can serve both roles. Never charge for it twice.
    return [
      { cardId: card.cardId, quantity: card.quantity, tags, damage, trigger },
    ];
  });
}

function flatline(facts: Facts) {
  const cards = facts.cards.filter((c) => c.side === "corp");
  const access = cards.flatMap(accessRoles);
  const operations = cards.flatMap((c) =>
    c.tagOperation
      ? [
          {
            cardId: c.cardId,
            quantity: c.quantity,
            ...c.tagOperation,
            window: "previous_runner_turn" as const,
            needsSuccessfulTrace:
              c.tagOperation.trigger.kind === "run_attempts",
          },
        ]
      : [],
  );
  const payoffs = cards.flatMap((c) =>
    c.taggedMeatDamage
      ? [
          {
            cardId: c.cardId,
            quantity: c.quantity,
            ...c.taggedMeatDamage,
          },
        ]
      : [],
  );
  const accessTags = access.filter((a) => a.tags);
  const accessDamage = access.filter((a) => a.damage);
  const hasSource = operations.length > 0 || accessTags.length > 0;
  const hasPayoff = payoffs.length > 0;
  const tagAndBag =
    !hasSource && !hasPayoff
      ? null
      : ({
          id: "corp.tag_and_bag",
          evidence: !hasPayoff
            ? "no_identified_payoff"
            : !hasSource
              ? "no_identified_tag_source"
              : "conditional_chain",
          tagSources: { operations, access: accessTags },
          // The tag need not have been created by any of these operations.
          requires: "tag_at_damage_play",
          payoffs,
          openingFiveWithBothOperations: openingFive(
            facts.totalCards,
            copies(operations),
            copies(payoffs),
          ),
        } as const);
  return {
    goal: hasPayoff || accessDamage.length ? "flatline" : null,
    tagAndBag,
    accessDamage: accessDamage.length
      ? ({ id: "corp.access_damage", sources: accessDamage } as const)
      : null,
  } as const;
}

/** Partial explanations, never a promise of victory or a play recommendation. */
export function deriveFirstBloodPaths(facts: Facts) {
  const revision = "fb03-paths-v1";
  return facts.side === "runner"
    ? ({
        revision,
        side: facts.side,
        directPublicity: publicity(facts),
      } as const)
    : ({ revision, side: facts.side, ...flatline(facts) } as const);
}
