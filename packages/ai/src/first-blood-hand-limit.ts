import { directivesForDirectHits } from "./first-blood-directives";
import type { FirstBloodProfile } from "./first-blood-facts";
import { publicity } from "./first-blood-paths";

// Follow exactly one intermediate search. A selector may also be a target
// of that search. Neither a cycle nor another tutor creates a hand-size card.
export function handLimitAccess(facts: FirstBloodProfile) {
  const uses = directivesForDirectHits(facts.cards, publicity(facts));
  const selectors = uses.filter((u) => u.purpose === "take_needed_components");
  const limits = uses.filter((u) => u.purpose === "extend_hand_limit");
  const cards = new Map(facts.cards.map((c) => [c.cardId, c]));
  const result = [];
  for (const search of uses) {
    if (search.purpose !== "find_missing_component") continue;
    const source = cards.get(search.cardId)!;
    if (source.cardType !== "event") continue;
    const via = selectors.filter((s) => s.targetIds.includes(source.cardId));
    const targets = limits.filter((t) => search.targetIds.includes(t.cardId));
    if (!via.length || !targets.length) continue;
    result.push({
      searchId: source.cardId,
      copies: source.quantity,
      playCost: source.playCost,
      filter: search.effect.filter,
      // FB-03 only recognizes searches for a single card into the grip.
      picksPerPlay: 1 as const,
      targets: search.targetIds.map((cardId) => ({
        cardId,
        purposes: uses.filter((u) => u.cardId === cardId).map((u) => u.purpose),
      })),
      selectors: via.map((s) => ({
        cardId: s.cardId,
        copies: cards.get(s.cardId)!.quantity,
        ...s.effect,
      })),
      handLimit: targets.map((t) => {
        const card = cards.get(t.cardId)!;
        return {
          cardId: card.cardId,
          copies: card.quantity,
          installCost: card.installCost,
          increase: t.effect.increase,
        };
      }),
    });
  }
  return result;
}

export type HandLimitAccess = ReturnType<typeof handLimitAccess>;
