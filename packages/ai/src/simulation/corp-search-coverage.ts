import type { CorpDecisionObservation } from "../plans/corp-decision-observation";
import type { CorpPositionOutlook } from "../plans/corp-position-search";

// Count projection calls, including ones which stop at an information
// boundary. A rejected or pending successor has never used a search slot.
export function explainSearchCoverage(
  observation: Pick<
    CorpDecisionObservation,
    "searchLimit" | "previews" | "search"
  >,
  roots: readonly (
    | Pick<CorpPositionOutlook, "nodes" | "limited">
    | undefined
  )[],
  completeRounds = false,
) {
  const { searchLimit: limit, previews, search } = observation;
  if (limit === undefined && !previews.length && roots.every((o) => !o))
    return null;
  if (
    limit === undefined ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !roots.length
  )
    throw Error("corp_explanation:search_limit");
  const byOption = roots.map((_, option) => ({
    option,
    visits: 0,
    unknown: 0,
    endings: 0,
    excluded: 0,
    pending: 0,
  }));
  let visits = 0;
  const byDepth: number[] = [];
  const boundaries = new Map<number, string>();
  const refinements: number[] = [];
  for (const p of previews) {
    const row = byOption[p.option];
    if (!row || !p.path.length) throw Error("corp_explanation:search_option");
    if (p.visit === "excluded" || p.visit === "pending") {
      if (p.value !== null || (p.stop === "budget") !== (p.visit === "pending"))
        throw Error("corp_explanation:search_unvisited");
      row[p.visit]++;
      if (
        p.visit === "excluded" &&
        p.path.length === 1 &&
        p.path[0] === "draw_card" &&
        p.stop === "information_boundary"
      )
        boundaries.set(p.option, p.stop);
      continue;
    }
    const depth = p.path.length;
    visits++;
    if (
      p.visit !== visits ||
      visits > limit ||
      p.stop === "budget" ||
      depth > byDepth.length + 1
    )
      throw Error("corp_explanation:search_order");
    byDepth[depth - 1] = (byDepth[depth - 1] ?? 0) + 1;
    row.visits++;
    if (search) {
      if (visits > search.coverageVisits) refinements.push(p.option);
      else if (boundaries.has(p.option))
        throw Error("corp_explanation:early_refinement");
      else if (p.stop !== "expanded") boundaries.set(p.option, p.stop);
    }
    if (p.value === null) row.unknown++;
    else if (
      p.stop === "game_over" ||
      (p.stop === "turn_complete" && p.position?.after.attack)
    )
      row.endings++;
  }
  // H deliberately leaves the tail of its budget unused if it cannot
  // serve a complete round. Both trials can spend a partial last round.
  const active = byOption.filter((row) => row.pending > 0).length;
  const blockedRound = completeRounds && !search && limit - visits < active;
  for (const row of byOption) {
    const root = roots[row.option];
    if (
      !root ||
      row.visits !== root.nodes ||
      row.pending > 0 !== root.limited ||
      (row.pending > 0 && visits !== limit && !blockedRound) ||
      (!row.visits && !row.pending && !boundaries.has(row.option))
    )
      throw Error("corp_explanation:search_totals");
  }
  if (
    search &&
    (search.groups.length !== roots.length ||
      search.visits !== visits ||
      search.commands !== new Set(search.groups.map((g) => g.command)).size ||
      search.coverageVisits + refinements.length !== visits ||
      search.refinements.length !== refinements.length ||
      search.refinements.some(
        (r, i) =>
          r.visit !== search.coverageVisits + i + 1 ||
          r.option !== refinements[i],
      ) ||
      search.groups.some(
        (g, i) =>
          g.option !== i ||
          g.visits !== byOption[i]!.visits ||
          g.pending !== byOption[i]!.pending ||
          g.boundary !== (boundaries.get(i) ?? "budget") ||
          (!boundaries.has(i) && (refinements.length || !g.pending)),
      ))
  )
    throw Error("corp_explanation:search_groups");
  return {
    limit,
    visits,
    byDepth,
    covered: byOption.filter((r) => r.endings > 0).length,
    byOption,
    ...(search ? { search } : {}),
  };
}
