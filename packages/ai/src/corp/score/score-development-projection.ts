import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import type {
  AiDecisionInput,
  CorpScoreDevelopmentQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { TurnPlanningHeadCandidate } from "../../plans/turn-planning-contracts";

export type ScoreDevelopmentProjection = Extract<
  CorpScoreDevelopmentQuote,
  { complete: true }
>;

/** Bind only the agenda and fort owned by the admitted Score root. Preserve
 * all current obligations as well as the funded cost of the Runner window. */
export function scoreDevelopmentForHead(params: {
  input: AiDecisionInput;
  head: TurnPlanningHeadCandidate;
  candidate: ActionSemanticCandidate;
  project: CorpScoreProjectSignal | undefined;
  mandatoryCredits: number | undefined;
}): ScoreDevelopmentProjection | undefined {
  const { input, head, candidate, project, mandatoryCredits } = params;
  if (
    !project?.agendaInstanceId ||
    project.safekeeping ||
    head.rootPlanModuleId !== "corp.score_agenda" ||
    head.moduleId !== "corp.score_agenda" ||
    head.executorPlanInstanceId !== head.rootPlanInstanceId ||
    candidate.sourceCardInstanceId !== project.agendaInstanceId ||
    (candidate.semanticActionType !== "install.card" &&
      candidate.semanticActionType !== "score.advance_card")
  )
    return undefined;
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  if (!actionMatchesCurrentDecision(input, action)) return undefined;
  const quote = action.corpScoreDevelopmentQuote;
  if (!quote?.complete) return undefined;
  if (
    quote.targetServerId !== project.serverId ||
    quote.agendaCardId !== project.agendaInstanceId ||
    quote.agendaCardId !== action.source
  )
    return undefined;

  if (quote.outcome.kind === "scored") {
    if (
      !project.sameTurnCloseout ||
      quote.outcome.wins !== project.terminalScore ||
      quote.after.agendaPoints - quote.before.agendaPoints !==
        project.agendaPoints
    )
      return undefined;
  }
  if (quote.after.liquidCredits < (mandatoryCredits ?? 0)) return undefined;

  if (quote.outcome.kind === "conditional_next_corp_turn") {
    // The basic advancement path crosses a Runner turn. A certified closeout
    // uses a different continuation after this same install or advance.
    // Project the head only and rebind the accelerator at the next decision.
    if (project.sameTurnCloseout) return undefined;
    const need = project.protectionNeed;
    const assessment =
      need?.agendaInstallProtection?.actionId === action.actionId
        ? need.agendaInstallProtection.assessment
        : need?.baseline;
    const fundedRezCost =
      assessment?.knowledge === "known" && assessment.fundedProtection
        ? assessment.totalSelectedRezCost
        : 0;
    const rezReserve = Math.max(
      fundedRezCost,
      project.scoreHorizonCertification?.requiredCredits ?? 0,
    );
    const openingReserve = Math.max(
      quote.outcome.minimumOpeningCredits,
      project.continuationReserve?.requiredCreditsBeforeNextCorpTurn ?? 0,
    );
    const paymentDue = currentCorpCreditObligation(input) ?? 0;
    if (quote.after.liquidCredits < rezReserve + openingReserve + paymentDue)
      return undefined;
  }
  return quote;
}
