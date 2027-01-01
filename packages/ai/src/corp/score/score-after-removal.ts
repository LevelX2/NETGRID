import { quoteCorpGlobalPurgeMandatoryGrossDraw } from "@netgrid/engine";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpVirusPressureSignal } from "../virus-pressure/virus-pressure-types";
import type {
  AiDecisionInput,
  CorpVirusRemovalQuote,
  LegalAction,
} from "@netgrid/shared";
import { hasCorpActionRiskProjection, readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { visibleInstalledRoot } from "../../visible-installed-root";

/** Only a newly legal, paid and unblocked conversion counts. Scoring itself
 * must be rediscovered by this owner using the next real decision. */
export function scoreOpenedByRemoval(
  input: AiDecisionInput,
  action: LegalAction,
  route: CorpVirusRemovalQuote,
) {
  const { effect } = route;
  if (effect.kind !== "score") return;
  const { agendaId, serverId, wins } = effect;
  const projection = readCorpActionRiskProjection(input, action);
  if (!projection.complete) return;
  const after = projection.projectedView;
  const card = visibleInstalledRoot(
    after.servers.find((s) => s.id === serverId),
  ).find((c) => c.known && c.type === "agenda" && c.instanceId === agendaId);
  const score = card?.scoreContinuationQuote;
  if (
    !score?.complete ||
    score.expiresAtStateVersion !== after.stateVersion ||
    score.agendaCardId !== agendaId ||
    score.serverId !== serverId ||
    score.scoreTimingBlockedThisTurn ||
    score.remainingAdvancementCounters !== 0 ||
    !card?.agendaPoints ||
    (!wins && route.grossAfter > after.own.stackOrRdCount)
  )
    return;
  return { agendaId, serverId, wins, points: card.agendaPoints };
}

/** A single advancement may precede the last purge opportunity. The Engine
 * re-offers both moves after paying for it. Never spend the entry click. */
export function bindAdvanceBeforePurge(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  pressure: readonly CorpVirusPressureSignal[],
): CorpScoreProjectSignal {
  if (
    project.phase !== "advance_agenda" ||
    !project.feasible ||
    !project.sameTurnCloseout ||
    project.terminalScore ||
    project.actionIds?.length !== 1 ||
    !pressure.some(
      (s) =>
        s.removesMandatoryDrawShortfall &&
        s.minimumClicks !== undefined &&
        s.minimumClicks < input.playerView.own.clicks &&
        s.actionCost >= input.playerView.own.clicks,
    )
  )
    return project;
  const action = currentLegalActionsById(input).get(project.actionIds[0]!);
  if (
    action?.type !== "advance_card" ||
    action.source !== project.agendaInstanceId ||
    !hasCorpActionRiskProjection(input, action)
  )
    return project;
  const quote = readCorpActionRiskProjection(input, action);
  if (!quote.complete || !quote.purgeAndScoreAvailable) return project;
  const after = quote.projectedView;
  const gross = quoteCorpGlobalPurgeMandatoryGrossDraw(after);
  if (
    gross === undefined ||
    gross > after.own.stackOrRdCount ||
    after.corpMandatoryGrossDrawCount === undefined ||
    after.corpMandatoryGrossDrawCount <= after.own.stackOrRdCount
  )
    return project;
  return { ...project, advanceBeforeDrawRescue: true };
}
