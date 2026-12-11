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

/** Minimum cash for a known reduction in the visible matchpoint score line. */
export function runnerScoringRemoteTrashReserve(
  view: AccessImpactDecisionContext["playerView"],
  serverId: string,
): number | undefined {
  const quote = view.servers.find(
    (server) => server.id === serverId,
  )?.runnerScoringRemoteTrashQuote;
  if (
    !quote ||
    quote.stateVersion !== view.stateVersion ||
    quote.serverId !== serverId
  )
    return undefined;
  const pointsToWin = view.agendaPointsToWin - view.opponent.agendaPoints;
  const thresholds = new Set(
    [...view.own.scoreArea, ...view.opponent.scoreArea].flatMap((card) =>
      card.type === "agenda" &&
      card.agendaPoints !== undefined &&
      card.agendaPoints >= pointsToWin &&
      card.advancementRequirement !== undefined
        ? [card.advancementRequirement]
        : [],
    ),
  );
  const baseline = quote.alternatives.find(
    (line) => line.removedSourceIds.length === 0,
  );
  if (!baseline || !thresholds.size) return undefined;
  const risk = (markers: number) =>
    [...thresholds].filter((requirement) => markers >= requirement).length;
  const baselineRisk = risk(baseline.maxAdvancement);
  const best = quote.alternatives
    .map((line) => ({
      cost: line.runnerCreditCost,
      risk: risk(line.maxAdvancement),
    }))
    .filter((line) => line.risk < baselineRisk)
    .sort((a, b) => a.risk - b.risk || a.cost - b.cost)[0];
  return best?.cost;
}
