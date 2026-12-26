import type { FirstBloodProfile } from "./first-blood-facts";
import { openingFive } from "./first-blood-paths";

export type Facts = Omit<FirstBloodProfile, "binding">;
type Card = Facts["cards"][number];
type Use = Card["uses"][number];

export function sources<K extends Use["effect"]["kind"]>(
  cards: readonly Card[],
  kind: K,
) {
  return cards.flatMap((c) =>
    c.uses
      .filter(
        (u): u is Use & { effect: Extract<Use["effect"], { kind: K }> } =>
          u.effect.kind === kind,
      )
      .map((u) => ({ ...ref(c), ...u })),
  );
}
export function ref(c: Card) {
  return {
    cardId: c.cardId,
    quantity: c.quantity,
    installCost: c.installCost,
    playCost: c.playCost,
  };
}
type Goal = "agenda_points" | "bad_publicity" | "empty_rd_draw" | "flatline";
type Signal = "strong_evidence" | "conditional_route" | "contribution";
type Link = { cardId: number };
type Role = {
  purpose: string;
  use:
    | "install"
    | "play"
    | "activate"
    | "reserve"
    | "consume"
    | "trigger"
    | "score";
  needs: readonly string[];
};
type Way = {
  id: string;
  goal: Goal;
  signal: Signal;
  needs: readonly string[];
  sources: readonly Link[];
};

// Confidence describes identification of the route, never win probability.
// Shared resources can have many uses. They are never additional win routes.
export function strategy(facts: Facts) {
  const ways: Way[] = [];
  const roles = new Map<number, Role[]>();
  function role(
    cards: readonly Link[],
    purpose: string,
    use: Role["use"],
    ...needs: string[]
  ) {
    for (const { cardId } of cards) {
      const list = roles.get(cardId) ?? [];
      list.push({ purpose, use, needs });
      roles.set(cardId, list);
    }
  }
  function way(
    id: string,
    goal: Goal,
    signal: Signal,
    cards: readonly Link[],
    ...needs: string[]
  ) {
    if (cards.length) ways.push({ id, goal, signal, sources: cards, needs });
  }
  function summarize() {
    const income = sources(facts.cards, "gain_credits");
    const draw = sources(facts.cards, "draw_cards");
    for (const c of income)
      role([c], "fund_costs", c.window.use, "pay_before_gain");
    for (const c of draw)
      role([c], "find_missing_partner", c.window.use, "cards_remaining");
    const strong = ways.filter((w) => w.signal === "strong_evidence");
    const choices = strong.length
      ? strong
      : ways.filter((w) => w.signal === "conditional_route");
    const goals = [...new Set(choices.map((w) => w.goal))];
    const main = goals.length === 1 && strong.length ? goals[0]! : null;
    const paths = ways.map(({ sources, ...w }) => {
      const ids = [...new Set(sources.map((c) => c.cardId))];
      const count = facts.cards.reduce(
        (n, c) => n + (ids.includes(c.cardId) ? c.quantity : 0),
        0,
      );
      return {
        ...w,
        sourceIds: ids,
        copies: count,
        openingFiveWithSource: openingFive(facts.totalCards, count),
        position:
          w.signal === "contribution"
            ? "contribution"
            : choices.some((v) => v.id === w.id)
              ? main
                ? "primary"
                : "candidate"
              : "secondary",
      } as const;
    });
    return {
      mainGoal: main,
      competingGoals: goals.length > 1 ? goals : [],
      paths,
      identification: main
        ? "distinct"
        : goals.length > 1
          ? "competing"
          : goals.length
            ? "conditional"
            : "open",
      coverage: "partial",
      income,
      draw,
      cards: facts.cards.map((c) => {
        const uses = roles.get(c.cardId) ?? [];
        const pathIds = paths
          .filter((p) => p.sourceIds.includes(c.cardId))
          .map((p) => p.id);
        return {
          ...ref(c),
          pathIds,
          uses,
          // Retain weaker signals for review. They do not promote the card
          // to an assigned use or constitute a route on their own.
          unassignedHints: uses.length || pathIds.length ? null : c.evidence,
          assignment: uses.length || pathIds.length ? "identified" : "open",
        };
      }),
    } as const;
  }
  return { role, way, summarize };
}
