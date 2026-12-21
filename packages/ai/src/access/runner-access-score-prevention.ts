import type { AccessImpactDecisionContext } from "./corp-deck-recovery-impact";
import type { RunnerAccessAgendaImpactQuote } from "@netgrid/shared";

type View = AccessImpactDecisionContext["playerView"];
type Lines = Extract<
  NonNullable<RunnerAccessAgendaImpactQuote["score"]>,
  { status: "available" }
>["alternatives"];

function bestDenial(view: View, alternatives: Lines, current?: string) {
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

  const baseline = alternatives.find((a) => !a.removedSourceIds.length);
  if (!baseline) return;
  const wins = risk(baseline.maxAdvancement, terminal),
    scores = risk(baseline.maxAdvancement, ordinary);
  return alternatives
    .map((line) => ({
      ...line,
      terminal: risk(line.maxAdvancement, terminal),
      ordinary: risk(line.maxAdvancement, ordinary),
      trashNow:
        current !== undefined && line.removedSourceIds.includes(current),
    }))
    .filter(
      (line) =>
        line.terminal < wins ||
        (line.terminal === wins && line.ordinary < scores),
    )
    .sort(
      (a, b) =>
        a.terminal - b.terminal ||
        a.ordinary - b.ordinary ||
        a.runnerCreditCost - b.runnerCreditCost ||
        a.removedSourceIds.length - b.removedSourceIds.length ||
        Number(b.trashNow) - Number(a.trashNow),
    )[0];
}
function denial(line: NonNullable<ReturnType<typeof bestDenial>>) {
  return {
    removedSourceIds: line.removedSourceIds,
    cost: line.runnerCreditCost,
    maxAdvancement: line.maxAdvancement,
  };
}
export function runnerAccessScorePrevention(view: View, trashActionId: string) {
  const quote = view.run?.agendaImpactQuote;
  if (
    !quote ||
    quote.stateVersion !== view.stateVersion ||
    quote.trashActionId !== trashActionId ||
    quote.score?.status !== "available"
  )
    return;
  const best = bestDenial(
    view,
    quote.score.alternatives,
    quote.sourceCardInstanceId,
  );
  return best?.trashNow ? denial(best) : undefined;
}
export function scoringRemoteDenial(view: View, serverId: string) {
  const quote = view.servers.find(
    (s) => s.id === serverId,
  )?.runnerScoringRemoteTrashQuote;
  if (
    !quote ||
    quote.stateVersion !== view.stateVersion ||
    quote.serverId !== serverId
  )
    return;
  const best = bestDenial(view, quote.alternatives);
  return best ? denial(best) : undefined;
}
export function runnerScoringRemoteTrashReserve(view: View, serverId: string) {
  return scoringRemoteDenial(view, serverId)?.cost;
}
