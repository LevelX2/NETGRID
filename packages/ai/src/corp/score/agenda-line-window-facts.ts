import type { AiDecisionInput, PlayerView } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import {
  assessCorpAgendaWindowRisk,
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
        projection.complete && projection.runnerWindow.complete
          ? riskForView(input, projection.runnerWindow.projectedView, 0)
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
  if (continuation?.complete && continuation.runnerWindow.complete) {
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
      const risk = riskForView(
        input,
        continuation.runnerWindow.projectedView,
        quote.creditsRequiredBeforeNextCorpTurn + postScore,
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
    risk: projection.runnerWindow.complete
      ? riskForView(input, projection.runnerWindow.projectedView, 0)
      : {
          knowledge: "unknown",
          stateVersion: input.playerView.stateVersion,
          reason: projection.runnerWindow.reason,
        },
  };
}

function riskForView(
  input: AiDecisionInput,
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
  reserve: number,
) {
  return assessCorpAgendaWindowRisk(
    {
      ...input,
      playerView: { ...view, legalActions: [], publicEvents: [] },
      legalActions: [],
    },
    reserve,
  );
}
