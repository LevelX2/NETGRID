import type { CorpDecisionObservation } from "../plans/corp-decision-observation";
import type { CorpPositionOutlook } from "../plans/corp-position-search";

// Count projection calls, including ones which stop at an information
// boundary. A rejected or pending successor has never used a search slot.
export function explainSearchCoverage(
  observation: Pick<CorpDecisionObservation, "searchLimit" | "previews">,
  roots: readonly (
    | Pick<CorpPositionOutlook, "nodes" | "limited">
    | undefined
  )[],
) {
  const { searchLimit: limit, previews } = observation;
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
  for (const p of previews) {
    const row = byOption[p.option];
    if (!row || !p.path.length) throw Error("corp_explanation:search_option");
    if (p.visit === "excluded" || p.visit === "pending") {
      if (p.value !== null || (p.stop === "budget") !== (p.visit === "pending"))
        throw Error("corp_explanation:search_unvisited");
      row[p.visit]++;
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
    if (p.value === null) row.unknown++;
    else if (
      p.stop === "game_over" ||
      (p.stop === "turn_complete" && p.position?.after.attack)
    )
      row.endings++;
  }
  for (const row of byOption) {
    const root = roots[row.option];
    if (
      !root ||
      row.visits !== root.nodes ||
      row.pending > 0 !== root.limited ||
      (row.pending > 0 && visits !== limit) ||
      (!row.visits && !row.pending)
    )
      throw Error("corp_explanation:search_totals");
  }
  return {
    limit,
    visits,
    byDepth,
    covered: byOption.filter((r) => r.endings > 0).length,
    byOption,
  };
}
