import type { AccessImpactDecisionContext } from "./corp-deck-recovery-impact";

export function runnerAccessScorePrevention(
  view: AccessImpactDecisionContext["playerView"],
  trashActionId: string,
) {
  const quote = view.run?.agendaImpactQuote;
  if (
    !quote ||
    quote.trashActionId !== trashActionId ||
    quote.score?.status !== "available"
  )
    return;

  // Observed agendas provide possible thresholds, never a claim about HQ.
  const agendas = [...view.own.scoreArea, ...view.opponent.scoreArea].flatMap(
    (card) =>
      card.type === "agenda" &&
      card.advancementRequirement !== undefined &&
      card.agendaPoints !== undefined
        ? [
            {
              requirement: card.advancementRequirement,
              points: card.agendaPoints,
            },
          ]
        : [],
  );
  const pointsToWin = view.agendaPointsToWin - view.opponent.agendaPoints;
  const terminal = new Set(
    agendas.filter((a) => a.points >= pointsToWin).map((a) => a.requirement),
  );
  const ordinary = new Set(
    agendas.filter((a) => a.points < pointsToWin).map((a) => a.requirement),
  );

  const risk = (markers: number, thresholds: ReadonlySet<number>) =>
    [...thresholds].filter((requirement) => markers >= requirement).length;
  const ranked = quote.score.alternatives
    .map((line) => ({
      ...line,
      terminal: risk(line.maxAdvancement, terminal),
      ordinary: risk(line.maxAdvancement, ordinary),
      trashNow: line.removedSourceIds.includes(quote.sourceCardInstanceId),
    }))
    .sort(
      (a, b) =>
        a.terminal - b.terminal ||
        a.ordinary - b.ordinary ||
        a.runnerCreditCost - b.runnerCreditCost ||
        a.removedSourceIds.length - b.removedSourceIds.length ||
        Number(b.trashNow) - Number(a.trashNow),
    );
  const best = ranked[0]!;
  if (!best.trashNow) return;
  return {
    removedSourceIds: best.removedSourceIds,
    cost: best.runnerCreditCost,
    maxAdvancement: best.maxAdvancement,
  };
}
