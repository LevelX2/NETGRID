import { sanitizeRunnerTraceExitQuote } from "../actions/runner-trace-exit-facts";
import { sanitizeRunnerTagReceiptDamageQuote } from "../actions/runner-tag-receipt-quote";
import { deferredNormalAdvanceActions } from "../actions/normal-advance-actions";
import {
  type VisibleTraceStartReactionQuote,
  type CorpPunishRouteQuoteSet,
  type CorpAgendaInstallRiskProjection,
  type LegalAction,
  type PlayerView,
  type AiPlayerView,
  type AiPublicEvent,
} from "@netgrid/shared";
import { sanitizeCurrentCorpPunishQuoteSet } from "../corp/punish/punish-route-quote-sanitizer";
import { sanitizeVisibleCard } from "./visible-card";
import { sanitizeVisibleChoiceRequest } from "./choice";
import { sanitizeRunnerRunContinuationBoard } from "./continuation-board";
import { sanitizeAction } from "./legal-action";
import { sanitizeServers } from "./servers";

import {
  validateRunStartCreditPools,
  validateInstallRezCredits,
  validateCorpResources,
  projectPlayers,
} from "./player-resources";
import {
  validateRunContext,
  validateDeflection,
  validateEncounter,
  projectRun,
} from "./run-view";
import { validateTurnForecasts, projectTurnForecasts } from "./turn-forecasts";
export function sanitizePlayerView(
  view: AiPlayerView,
  publicEvents: AiPublicEvent[],
  startReactionQuote?: VisibleTraceStartReactionQuote,
  startBoostQuote?: import("@netgrid/shared").VisibleTraceState["startBoostQuote"],
  nativeInstalls?: ReadonlyMap<LegalAction, CorpAgendaInstallRiskProjection>,
): AiPlayerView {
  validateRunStartCreditPools(view);
  const traceExitBidQuote = sanitizeRunnerTraceExitQuote(view);
  const traceWithoutBoost = view.trace
    ? (({ startBoostQuote: _boost, runnerExitBidQuote: _exit, ...trace }) =>
        trace)(view.trace)
    : undefined;
  const tagReceiptDamage = sanitizeRunnerTagReceiptDamageQuote(view);

  const runContext = validateRunContext(view);
  validateInstallRezCredits(view);
  const classicDeflection = validateDeflection(view);
  const corpPunishRouteQuoteSet = sanitizeCorpPunishRouteQuoteSet(view);

  validateEncounter(view);
  const forecasts = validateTurnForecasts(view);
  const resources = validateCorpResources(view);
  const debt = view.deferredRunnerDamage;
  if (
    debt &&
    (!Number.isSafeInteger(debt.amount) ||
      debt.amount <= 0 ||
      debt.turnSerial !== view.turnSerial ||
      (debt.minimumDamage !== undefined &&
        (view.side !== "runner" ||
          !Number.isSafeInteger(debt.minimumDamage) ||
          debt.minimumDamage < 0 ||
          debt.minimumDamage > debt.amount)))
  )
    throw Error("ai_deferred_runner_damage_quote_invalid");
  return {
    ...(debt
      ? {
          deferredRunnerDamage: {
            amount: debt.amount,
            turnSerial: debt.turnSerial,
            ...(debt.minimumDamage !== undefined
              ? { minimumDamage: debt.minimumDamage }
              : {}),
          },
        }
      : {}),
    side: view.side,
    stateVersion: view.stateVersion,
    ...(tagReceiptDamage
      ? { runnerTagReceiptDamageQuote: tagReceiptDamage }
      : {}),

    rulesFormatId: view.rulesFormatId,
    rulesFormatRevision: view.rulesFormatRevision,
    ...(view.runnerAgendaWinBlocked === true
      ? { runnerAgendaWinBlocked: true as const }
      : {}),
    ...projectTurnForecasts(view, forecasts),
    traceRulesProfile: view.traceRulesProfile ?? "modern_open",
    ...(view.turnSerial !== undefined ? { turnSerial: view.turnSerial } : {}),
    ...(view.turnActionsSpent !== undefined
      ? { turnActionsSpent: view.turnActionsSpent }
      : {}),
    timingPoint: view.timingPoint,
    activeSide: view.activeSide,
    phase: view.phase,
    ...(traceWithoutBoost
      ? {
          trace: {
            ...traceWithoutBoost,
            ...(traceExitBidQuote
              ? { runnerExitBidQuote: traceExitBidQuote }
              : {}),
            ...(startBoostQuote ? { startBoostQuote } : {}),
            ...(startReactionQuote
              ? {
                  startReactionQuote: {
                    ...startReactionQuote,
                    linkPayments: startReactionQuote.linkPayments.complete
                      ? {
                          complete: true,
                          options: startReactionQuote.linkPayments.options.map(
                            (p) => ({
                              optionIds: p.optionIds.slice(),
                              linkBonus: p.linkBonus,
                              after: sanitizeRunnerRunContinuationBoard(
                                p.after,
                                startReactionQuote.stateVersion,
                              ),
                            }),
                          ),
                        }
                      : startReactionQuote.linkPayments,
                  },
                }
              : {}),
          },
        }
      : {}),
    ...(Number.isSafeInteger(view.archiveServiceMarkers) && (view.archiveServiceMarkers ?? 0) > 0
      ? {archiveServiceMarkers:view.archiveServiceMarkers!} : {}),
    ...projectPlayers(view, resources),
    servers: sanitizeServers(view),

    ...(view.specialZones
      ? {
          specialZones: {
            setAside: view.specialZones.setAside.map(sanitizeVisibleCard),
            removedFromGame:
              view.specialZones.removedFromGame.map(sanitizeVisibleCard),
            setAsideCount: view.specialZones.setAsideCount,
            removedFromGameCount: view.specialZones.removedFromGameCount,
          },
        }
      : {}),
    ...(view.side === "corp" && view.corpCentralAccessQuotes
      ? {
          corpCentralAccessQuotes: view.corpCentralAccessQuotes.map(
            (quote) => ({
              serverId: quote.serverId,
              stateVersion: quote.stateVersion,
              complete: quote.complete,
              effectiveAccessCount: quote.effectiveAccessCount,
              isMultiaccess: quote.isMultiaccess,
              sourceDefinitionIds: quote.sourceDefinitionIds.slice(),
              serverBoundEffects: quote.serverBoundEffects.map((effect) => ({
                id: effect.id,
                kind: effect.kind,
                serverId: effect.serverId,
                counterKind: effect.counterKind,
                formula: effect.formula,
                sourceDefinitionId: effect.sourceDefinitionId,
                counterCount: effect.counterCount,
                additionalAccessCount: effect.additionalAccessCount,
              })),
            }),
          ),
        }
      : {}),
    ...(view.side === "corp" && view.corpCurrentCentralAccessQuote
      ? {
          corpCurrentCentralAccessQuote: {
            stateVersion: view.corpCurrentCentralAccessQuote.stateVersion,
            runId: view.corpCurrentCentralAccessQuote.runId,
            serverId: view.corpCurrentCentralAccessQuote.serverId,
            accessCount: view.corpCurrentCentralAccessQuote.accessCount,
          },
        }
      : {}),
    ...(corpPunishRouteQuoteSet ? { corpPunishRouteQuoteSet } : {}),
    ...projectRun(view, runContext, classicDeflection),
    ...(view.deckMetadata
      ? {
          deckMetadata: {
            own: { ...view.deckMetadata.own },
            opponent: { ...view.deckMetadata.opponent },
          },
        }
      : {}),
    ...(view.pendingChoice
      ? {
          pendingChoice: sanitizeVisibleChoiceRequest(
            {
              choice: view.pendingChoice,
              playerViewStateVersion: view.stateVersion,
              playerViewSide: view.side,
              ownCredits: view.own.credits,
              ownAgendaPoints: view.own.agendaPoints,
              ownScoreArea: view.own.scoreArea,
              ownGrip: view.own.gripOrHq,
              ownRig: view.own.rig ?? [],
              opponentRig: view.opponent.rig ?? [],
              publicSetAside: view.specialZones?.setAside ?? [],
              ownHeap: view.own.heapOrArchives,
              servers: view.servers,
            },
            view.run,
            sanitizeLegalAction,
          ),
        }
      : {}),
    publicEvents,
    legalActions: deferredNormalAdvanceActions(view.legalActions).map((action) =>
      sanitizeAction(action, sanitizeProjectedView, nativeInstalls?.get(action)),
    ),
    winner: view.winner,
    agendaPointsToWin: view.agendaPointsToWin,
    ...(view.gameEndReason ? { gameEndReason: view.gameEndReason } : {}),
  };
}

export function sanitizeCorpPunishRouteQuoteSet(
  view: AiPlayerView,
): CorpPunishRouteQuoteSet | undefined {
  return sanitizeCurrentCorpPunishQuoteSet(view, sanitizeLegalAction);
}

// A projected position carries neither a second action tree nor event history.
function sanitizeProjectedView(
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
) {
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...projectedView
  } = sanitizePlayerView({ ...view, legalActions: [], publicEvents: [] }, []);
  return projectedView;
}

export function sanitizeLegalAction(action: LegalAction): LegalAction {
  return sanitizeAction(action, sanitizeProjectedView);
}
