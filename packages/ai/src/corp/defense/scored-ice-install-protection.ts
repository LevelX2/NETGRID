import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, ServerId } from "@netgrid/shared";
import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import {
  assessBestFundedCorpScoreProtection,
  projectCorpFundedIceInstallRoute,
  type CorpFundedIceInstallRouteProjection,
} from "../../runtime/corp-funded-score-protection";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { ScoredIceInstallSelection } from "./scored-ice-install-types";

/** Alternate entry point, same Defense protection assessment and exact quote readers. */
export function scoredIceInstallProtection(
  input: AiDecisionInput,
  sourceId: string,
  option: Extract<ScoredIceInstallSelection, { kind: "install" }>,
): CorpFundedIceInstallRouteProjection {
  const view = input.playerView,
    choice = view.pendingChoice;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) throw Error("scored_ice_install_current_action_missing");
  const offered = choice?.options.find((o) => o.id === option.optionId);
  const quote = offered?.corpIceInstallQuote;
  const fail = (): never => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind every scored ICE option to its current Engine placement, cost, complete after-board and rez proof domain.",
    );
  };
  if (
    !action ||
    !choice ||
    !quote ||
    quote.schemaVersion !== 1 ||
    quote.actionId !== action.actionId ||
    quote.choiceId !== choice.choiceId ||
    quote.optionId !== option.optionId ||
    quote.stateVersion !== view.stateVersion ||
    quote.sourceCardInstanceId !== sourceId ||
    quote.sourceDefinitionId !== choice.sourceCardDefinitionId ||
    quote.cardId !== option.cardId ||
    quote.definitionId !== option.definitionId ||
    quote.targetServerId !== option.serverId ||
    quote.installCredits !== option.credits ||
    quote.iceInstallIndex !== offered.metadata?.iceInstallIndex ||
    offered.value !== option.cardId ||
    offered.selectable === false ||
    !view.opponent.rig
  )
    return fail();
  const server = view.servers.find((s) => s.id === option.serverId);
  if (!server && option.serverId !== "new_remote") return fail();
  const runnerFacts = {
    runnerRig: view.opponent.rig,
    runnerDeckCount: view.opponent.deckCount,
    runnerSetAside: view.specialZones?.setAside ?? [],
    ...(view.opponent.memoryUsed === undefined
      ? {}
      : { runnerMemoryUsed: view.opponent.memoryUsed }),
    ...(view.opponent.memoryLimit === undefined
      ? {}
      : { runnerMemoryLimit: view.opponent.memoryLimit }),
    runnerCredits: view.opponent.credits,
    runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "next_runner_turn" as const,
    runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(input),
    ...(view.runnerNextTurnCreditClicks === undefined
      ? {}
      : {
          runnerPreparationCreditClicks:
            visibleRunnerNextTurnPreparationCreditGain(
              view.opponent.rig,
              view.runnerNextTurnCreditClicks,
            ),
        }),
  };
  const scoreReserve = { creditBreakdown: [], hardClickReserve: 0 };
  const maximumRunnerAccessSuccessProbability = {
    numerator: 0,
    denominator: 1,
  };
  const baseline = assessBestFundedCorpScoreProtection({
    ...runnerFacts,
    serverIce: server?.ice ?? [],
    ...(server ? { serverRoot: visibleInstalledRoot(server) } : {}),
    targetServerId: option.serverId as ServerId,
    observedAtStateVersion: view.stateVersion,
    availableCorpCredits: view.own.credits,
    availableCorpClicks: view.own.clicks,
    availableCorpAgendaPoints: view.own.agendaPoints,
    scoreReserve,
    maximumRunnerAccessSuccessProbability,
  });
  return projectCorpFundedIceInstallRoute({
    ...runnerFacts,
    action,
    choiceInstall: quote,
    currentStateVersion: view.stateVersion,
    currentCorpCredits: view.own.credits,
    currentCorpClicks: view.own.clicks,
    currentCorpAgendaPoints: view.own.agendaPoints,
    visibleCorpHand: view.own.gripOrHq,
    ...(server ? { currentServer: server } : {}),
    projectedInstallCredits:
      option.credits +
      action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    projectedInstallClicks: action.costs.reduce(
      (sum, c) => sum + (c.clicks ?? 0),
      0,
    ),
    need: {
      needId: `scored-install:${choice.choiceId}:${option.serverId}`,
      parentProjectId: `scored-install:${sourceId}`,
      targetServerId: option.serverId as ServerId,
      observedAtStateVersion: view.stateVersion,
      objective: {
        kind: "funded_remote_access_risk",
        maximumRunnerAccessSuccessProbability,
        policySource: "current_scored_ice_install_defense",
      },
      scoreReserve,
      baseline,
    },
  });
}
