import type { CorpTurnOption } from "@netgrid/engine";

// Both H baselines use the regular search. Only the two trials below
// construct a new schedule for the free comparison.
export type CorpSearchMethod =
  | "pre_stage_2"
  | "reference"
  | CorpSearchPlan["method"];

type SearchGroup = {
  partition: string;
  option: number;
  action: string;
  command: number;
  recommended: boolean;
};

// Each admitted binding refines the planner partition. No equivalence
// between two plans, recipients or costs is inferred from a shared command.
export type CorpSearchPlan = {
  method: "uniform" | "guided";
  groups: SearchGroup[];
};
export type Refinement = "funding" | "protection" | "score" | "income";

export type CorpSearchObservation = {
  method: CorpSearchPlan["method"];
  commands: number;
  groups: (SearchGroup & {
    boundary: string;
    visits: number;
    pending: number;
  })[];
  coverageVisits: number;
  visits: number;
  refinements: {
    option: number;
    visit: number;
    reason: "equal_share" | "module_offer" | "other_offer";
    effect?: Refinement;
  }[];
};

// Canonicalize before *any* owner lookup or sort that can leave a tie.
// The ordinal only disambiguates otherwise indistinguishable native
// options. It neither certifies equivalence nor authorizes a transition.
export function orderedContinuations(moves: readonly CorpTurnOption[]) {
  // Only an actual repeated offer is the same proof. Two separate native
  // choices with identical visible costs and targets must both survive.
  return [...new Set(moves)]
    .map((move) => ({
      move,
      key: JSON.stringify([
        move.type,
        move.server,
        move.credits,
        move.clicks,
        move.source,
        move.activation,
        move.saleTarget,
      ]),
    }))
    .sort((a, b) => {
      if (a.key !== b.key) return a.key < b.key ? -1 : 1;
      if (a.move.ordinal === undefined || b.move.ordinal === undefined)
        throw Error("corp_position:missing_continuation_order");
      return a.move.ordinal - b.move.ordinal;
    })
    .map(({ move }) => move);
}

// Search one path of each protected binding before allocating any extra
// work. New children go to the front of their own queue along that path.
// A named boundary (including an unknown quote) is not a measured result.
export function scheduleCorpSearch<T extends { effect?: Refinement }>(
  plan: CorpSearchPlan,
  queues: T[][],
  limit: number,
  visit: (node: T) => string,
  initialStops: readonly { stop: string }[],
  observe?: (record: CorpSearchObservation) => void,
) {
  const groups = plan.groups.map((g) => ({
    ...g,
    visits: 0,
    pending: 0,
    boundary: queues[g.option]!.length ? "" : initialStops[g.option]!.stop,
  }));
  const commands = new Map<number, { visits: number; recommended: boolean }>();
  for (const { command, recommended } of groups) {
    const bucket = commands.get(command);
    if (bucket) bucket.recommended ||= recommended;
    else commands.set(command, { visits: 0, recommended });
  }
  const refinements: CorpSearchObservation["refinements"] = [];
  let visits = 0;
  function expand(group: (typeof groups)[number]) {
    group.visits++;
    commands.get(group.command)!.visits++;
    visits++;
    return visit(queues[group.option]!.shift()!);
  }
  while (visits < limit) {
    const open = groups.filter((g) => !g.boundary);
    if (!open.length) break;
    for (const group of open) {
      if (visits === limit) break;
      const stop = expand(group);
      if (stop !== "expanded") group.boundary = stop;
    }
  }
  const coverageVisits = visits;
  // Count commands, not the number of sources that suggested one.
  // The guided pass can spend an extra share on a module proposal
  // and another on an open, owner-checked effect. None of these
  // preferences changes the price of an ending or eliminates siblings.
  function share(group: (typeof groups)[number]) {
    const bucket = commands.get(group.command)!;
    if (plan.method === "uniform") return bucket.visits;
    const effect = queues[group.option]!.some((node) => node.effect);
    return bucket.visits / (1 + Number(bucket.recommended) + Number(effect));
  }
  while (visits < limit) {
    const [next] = groups
      .filter((g) => queues[g.option]!.length)
      .sort(
        (a, b) =>
          share(a) - share(b) || a.visits - b.visits || a.option - b.option,
      );
    if (!next) break;
    const queue = queues[next.option]!;
    if (plan.method === "guided") {
      const priority = queue.findIndex((node) => node.effect);
      if (priority > 0) queue.unshift(queue.splice(priority, 1)[0]!);
    }
    const effect = queue[0]!.effect;
    expand(next);
    if (observe)
      refinements.push({
        option: next.option,
        visit: visits,
        ...(effect ? { effect } : {}),
        reason:
          plan.method === "uniform"
            ? "equal_share"
            : commands.get(next.command)!.recommended
              ? "module_offer"
              : "other_offer",
      });
  }
  if (observe)
    observe({
      method: plan.method,
      commands: commands.size,
      groups: groups.map((group) => ({
        ...group,
        boundary: group.boundary || "budget",
        pending: queues[group.option]!.length,
      })),
      coverageVisits,
      visits,
      refinements,
    });
}
