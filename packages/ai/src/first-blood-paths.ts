import type { FirstBloodProfile } from "./first-blood-facts";

// The same input works for catalogue entries and on-demand profiles.
// No deck ID, guide, match state or AI capability is part of this judgement.
type Facts = Omit<FirstBloodProfile, "binding">;
type Card = Facts["cards"][number];

function copies(cards: readonly { quantity: number }[]) {
  return cards.reduce((sum, c) => sum + c.quantity, 0);
}

// A sample without replacement. Pass the known remaining counts after
// removing selected cards, never a hidden order or an opponent's stack.
function miss(size: number, count: number, draws: number) {
  let p = 1;
  for (let i = 0; i < draws; i++)
    p *= Math.max(0, size - count - i) / (size - i);
  return p;
}
export function selectionChance(size: number, targets: number, draws: number) {
  if (
    size < draws ||
    targets > size ||
    targets < 0 ||
    draws < 0 ||
    ![size, targets, draws].every(Number.isSafeInteger)
  )
    return null;
  return 1 - miss(size, targets, draws);
}
function openingFive(size: number, a: number, b?: number) {
  if (size < 5) return null;
  if (b === undefined) return selectionChance(size, a, 5);
  if (!a || !b) return 0;
  // Inclusion-exclusion for two disjoint sets of cards.
  return 1 - miss(size, a, 5) - miss(size, b, 5) + miss(size, a + b, 5);
}

export function publicity(facts: Facts) {
  const direct = facts.directPublicity;
  if (!direct || direct.printedPoints === 0) return null;
  const { printedPoints, threshold } = direct;
  const sources = facts.cards.flatMap((card) => {
    if (card.side !== "runner" || !card.directPublicity.length) return [];
    const points = card.directPublicity.reduce((n, e) => n + e.points, 0);
    if (points <= 0) return [];
    const plays = Math.ceil(threshold / points);
    const creditsPerPlay =
      card.playCost?.kind === "fixed" ? card.playCost.credits : null;
    return [
      {
        cardId: card.cardId,
        quantity: card.quantity,
        creditsPerPlay,
        effects: card.directPublicity,
        // Budget if using only this source, even if a copy is missing.
        fromZero: {
          plays,
          credits: creditsPerPlay === null ? null : plays * creditsPerPlay,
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

export function flatline(facts: Facts) {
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

export type PublicityPath = ReturnType<typeof publicity>;
export type FlatlinePaths = ReturnType<typeof flatline>;
