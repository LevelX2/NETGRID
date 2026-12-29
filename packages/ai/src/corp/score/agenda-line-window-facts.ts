import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpRunnerRiskWindowViews, readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import {
  assessBoundCorpRunnerWindowRisk,
  type CorpAgendaWindowRisk,
} from "../defense/corp-agenda-window-risk";

export type AgendaLineWindowFacts = {
  risk: CorpAgendaWindowRisk;
  completedPreparation?: {
    agendaCardId: string;
    serverId: string;
    clickCost: number;
    creditCost: number;
    remainingCredits: number;
    remainingClicks: number;
  };
};

export function agendaLineWindowFacts(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  family: string,
  actionId: string,
): AgendaLineWindowFacts | undefined {
  if (project.safekeeping && project.phase === "hold_safekept_agenda") {
    const action = input.legalActions.find(
      (action) => action.actionId === actionId,
    )!;
    const projection = readCorpActionRiskProjection(input, action);
    return {
      risk:
        projection.complete && corpRunnerRiskWindowViews(projection.runnerWindow).length
          ? assessBoundCorpRunnerWindowRisk(input, projection.runnerWindow, 0)
          : {
              knowledge: "unknown",
              stateVersion: input.playerView.stateVersion,
              reason: "custody_funding_window_incomplete",
            },
    };
  }
  const comparison = project.agendaWindowComparison;
  if (!comparison) return undefined;
  if (family === "combined_rush")
    return {
      risk: {
        knowledge: "unknown",
        stateVersion: input.playerView.stateVersion,
        reason: "combined_suffix_requires_native_requote",
      },
    };
  if (family !== "safe_setup" && family !== "fund_setup")
    return {
      risk:
        comparison.knowledge === "known"
          ? comparison.after
          : {
              knowledge: "unknown",
              stateVersion: comparison.stateVersion,
              reason: comparison.reason,
            },
    };
  const action = input.legalActions.find((item) => item.actionId === actionId)!;
  const projection = readCorpActionRiskProjection(input, action);
  if (!projection.complete)
    return {
      risk: {
        knowledge: "unknown",
        stateVersion: input.playerView.stateVersion,
        reason: projection.reason,
      },
    };
  if (!projection.agendaInstallContinuations)
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      owner: "rules_contract",
      unresolvedActionIds: [actionId],
      removalCondition:
        "Publish the native bounded agenda continuations for this preparation head.",
    });
  const targetServerId =
    action.payload?.placement === "ice"
      ? projection.projectedView.servers.find((server) =>
          server.ice.some((card) => card.instanceId === action.source),
        )?.id
      : project.serverId;
  const matching = projection.agendaInstallContinuations.filter(
    (continuation) =>
      continuation.agendaCardId === project.agendaInstanceId &&
      continuation.targetServerId === targetServerId,
  );
  if (matching.length > 1)
    return {
      risk: {
        knowledge: "unknown",
        stateVersion: input.playerView.stateVersion,
        reason: "multiple_native_agenda_followup_variants",
      },
    };
  const continuation = matching[0];
  if (continuation?.complete && corpRunnerRiskWindowViews(continuation.runnerWindow).length) {
    const agendaServer = continuation.projectedView.servers.find((server) =>
      server.root.some((card) => card.instanceId === project.agendaInstanceId),
    );
    const agenda = agendaServer?.root.find(
      (card) => card.instanceId === project.agendaInstanceId,
    );
    const quote = agenda?.scoreContinuationQuote;
    if (
      quote?.complete &&
      quote.expiresAtStateVersion === continuation.projectedView.stateVersion
    ) {
      const postScore =
        project.protectionNeed?.scoreReserve.creditBreakdown
          .filter((reserve) =>
            reserve.reserveId.startsWith("post_score_floor:"),
          )
          .reduce((sum, reserve) => sum + reserve.credits, 0) ?? 0;
      const risk = assessBoundCorpRunnerWindowRisk(
        input, continuation.runnerWindow, quote.creditsRequiredBeforeNextCorpTurn + postScore,
      );
      if (risk.knowledge === "known")
        return {
          risk,
          completedPreparation: {
            agendaCardId: continuation.agendaCardId,
            serverId: agendaServer!.id,
            clickCost: continuation.clickCost,
            creditCost: continuation.creditCost,
            remainingCredits: continuation.projectedView.own.credits,
            remainingClicks: continuation.projectedView.own.clicks,
          },
        };
      return { risk };
    }
  }
  // This is the actual delayed line: the agenda is still in HQ for the next
  // Runner turn. No projected draw or later installation earns score payoff.
  return {
    risk: assessBoundCorpRunnerWindowRisk(input, projection.runnerWindow, 0),
  };
}
