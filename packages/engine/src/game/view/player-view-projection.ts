import type { AgendaInstallIce } from "./agenda-install-ice";
import { obligationDebtCreditsDue } from "../../mechanics/obligation-debt";
import { visibleMismatchedPumpBreakerIds } from "./visible-pump-mismatch";
import { visibleDeferredRunnerDamage } from "./visible-deferred-runner-damage";
import { runnerAgendaWinBlocked } from "../install/runner-agenda-score-license";
import { quoteInstalledRunnerCreditAdvances } from "../run/run-start-credit-advance";
import { successfulRunServerId } from "../run/run-server-identities";
import { installedCardEncounterProjection } from "./installed-card-encounter-projection";
import { corpCreditGainDebtRemaining } from "../economy/credit-gain";
import { runnerHqAccessBonusForState, runnerRdAccessBonusForState } from "../access/breach-state";
import { runnerClassicDeflectionQuote } from "./runner-classic-deflection-quote";
import { visibleCorpFutureFlexibleClicks } from "../turn/corp-future-action-budget";
import {
  runnerActionDebtPending,
  runnerActionsPerTurn,
} from "../turn/turn-basic-execution";
import { visibleTraceStartBoostQuote } from "./visible-trace-start-boost";
import { traceStartReactionQuote } from "./trace-start-reaction-quote";
import { corpMandatoryDrawCounts } from "../hidden-zone/corp-draw-counts";
import { visibleCorpInstalledDrawQuotes } from "./visible-corp-installed-draw-quote";
import { visibleCorpScoreCreditGainQuotes } from "./visible-corp-score-credit-gain-quote";
import { visibleRunnerPostPassCounterPreparations } from "./runner-post-pass-counter-preparation";
import { accessProgressForBreach } from "../access/access-progress";
// ARCH-5R extracts only the read-only PlayerView projection.
// This module creates no LegalActions, executes no actions, and mutates no
// GameState. The host passes LegalActions in from the game legal-actions facade.
import { visibleRunnerTagReceiptDamageQuote } from "./runner-tag-receipt-quote";
import {
  isRemoteServerId,
  opponentDeckPublicMetadata,
  type GameState,
  type LegalAction,
  type PlayerView,
  type Side,
} from "@netgrid/shared";
import {
  maxHandSize,
  runnerMemoryLimit,
} from "../../ability-engine/effective-values";
import { projectInstalledCorpIceRezCost } from "../payment";
import { runJackOutAdditionalCost } from "../run/run-duration-payment";
import { successfulRunEffectTargetMatches } from "../run/run-server-identities";
import { runnerActiveSuccessfulRunFortIceTrashQuote } from "../turn/runner-fort-ice-trash-quote";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import {
  agendaPoints,
  counterDisplaysField,
  agendaCostCounterDisplaysForServer,
  poxCounterDisplaysForServer,
  purgeableRunnerVirusCounterDisplaysForServer,
  runDestinationLockCounterDisplaysForServer,
  spyCounterDisplaysForServer,
  visibleCorpArchives,
  visibleCorpCard,
  visibleCorpIdentityCard,
  visibleFreeNetOrCoreDamagePreventionRemaining,
  visibleOwnCard,
  visibleSpecialZones,
} from "./card-view";
import { visibleChoice } from "./choice-view";
import { iceRedistributionBoard } from "./ice-redistribution-board";
import { concealedReferenceProjection } from "./concealed-references";
import {
  visibleEncounterForSide,
  visibleRunnerRig,
} from "./visible-runner-rig";
import { visibleCorpAdvancePlanQuote } from "./visible-corp-advance-plan-quote";
import {
  publicRunFollowupOpportunity,
  publicPendingSequenceRunCount,
} from "./run-followup-opportunity";
import {
  visibleCurrentRunLockBidQuote,
  visibleTraceBidEffect,
} from "./visible-trace-bid-effect";
import { toPublicEventForSide } from "./public-event-view";
import { visibleCorpIceRezResourceExchangeQuote } from "./visible-rez-resource-exchange-quote";
import { visibleCorpEncounterDefenseQuotes } from "./visible-corp-encounter-defense-quote";
import { visibleCorpPassTaxRezQuote } from "./visible-pass-tax-rez-quote";
import { visibleCorpTraceIceRezQuotes } from "./visible-trace-ice-rez-quote";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import {
  quoteCorpCentralAccesses,
  quoteCorpCurrentCentralAccess,
} from "./corp-central-access-quotes";
import {
  quoteCorpApproachRezComposition,
  quoteCorpArchivesFixedRezComposition,
} from "./post-install-rez-composition";
import { quoteCorpRemoteRezPlanning } from "./corp-remote-rez-planning";
import { corpRemoteAgendaPlacement } from "../install/corp-root-placement";
import { definitionFor } from "../state/card-server-lookup";
import { visibleCorpScoreContinuationQuote } from "./visible-corp-score-continuation-quote";
import { visibleCorpCounterBankPreparationQuote } from "./visible-corp-counter-bank-preparation-quote";
import { visibleCorpRestrictedCreditBankQuote } from "./visible-corp-restricted-credit-bank-quote";
import { visibleOwnCorpScoredAgenda } from "./visible-corp-archives-install-abilities";
import { visibleServerStatuses } from "./server-status-view";
import {
  quoteKnownAgendaStealCreditCeiling,
  quotePublicServerAgendaStealCost,
} from "../../ability-engine/steal-cost-modifiers";
import {
  visibleRunnerTraceBidCapacity,
  visibleRunnerTraceSupportQuote,
} from "./visible-runner-trace-support-quote";
import {
  visibleCorpIcePostRezRunQuote,
  visibleRunnerSubtypeRezQuotes,
  visibleInstalledFirstPaidStopRunQuote,
} from "./visible-post-rez-run-quote";
import { traceCorpValue } from "../trace/trace-result";
import { normalizeTraceRulesProfile } from "../trace/trace-rules-profile";

import { runnerFutureEncounterAugmentationQuote } from "./runner-future-encounter-augmentation-quote";
import { quoteRunnerScoringRemoteTrash } from "./runner-access-agenda-impact-quote";

/** The same native root facts for a complete board and a single installation. */
export function visibleInstalledRootCard(
  state: GameState,
  id: string,
  serverId: GameState["corp"]["servers"][number]["id"],
  side: Side,
  legalActions: readonly LegalAction[],
  includeRunnerRootObservations = false,
) {
  const visibleRoot = visibleCorpCard(
    state,
    id,
    side,
    "root",
    includeRunnerRootObservations,
  );
  const continuationQuote =
    side === "corp" && visibleRoot.type === "agenda"
      ? visibleCorpScoreContinuationQuote(state, id, serverId)
      : undefined;
  const counterBankPreparationQuote =
    side === "corp"
      ? visibleCorpCounterBankPreparationQuote(state, id)
      : undefined;
  const restrictedCreditBankQuote =
    side === "corp"
      ? visibleCorpRestrictedCreditBankQuote(state, id)
      : undefined;
  const currentPassTaxRezQuote =
    side === "corp"
      ? visibleCorpPassTaxRezQuote(state, id, legalActions)
      : undefined;
  return {
    ...visibleRoot,
    ...(currentPassTaxRezQuote ? { currentPassTaxRezQuote } : {}),
    ...(continuationQuote
      ? { scoreContinuationQuote: continuationQuote }
      : {}),
    ...(counterBankPreparationQuote ? { counterBankPreparationQuote } : {}),
    ...(restrictedCreditBankQuote ? { restrictedCreditBankQuote } : {}),
  };
}

export function buildPlayerViewProjection(
  state: GameState,
  side: Side,
  legalActions: LegalAction[],
  options: {
    publicEventLimit?: number;
    /** Normalize visible cards on both sides before intersecting spectator views. */
    publicTable?: boolean;
    /** Closing forecasts need only placement, not another rez search. */
    includeCorpRemotePlanning?: boolean | "placement";
    includeRunnerRootObservations?: boolean;
  } = {},
  agendaIce?: AgendaInstallIce,
): PlayerView {
  const accessProgress = state.run?.breach
    ? accessProgressForBreach(state.run.breach)
    : undefined;
  const limit = options.publicEventLimit;
  if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0))
    throw new Error(
      "PlayerView public event limit must be a nonnegative integer.",
    );
  const runnerSide = side === "runner";
  const corpRestrictedCreditFields = state.corpTemporaryInstallRezCredits
    ? {
        installRezOnlyCredits:
          state.corp.credits - corpGeneralCreditAvailability(state),
      }
    : {};
  const rezIceActionsBySource = new Map<string, LegalAction[]>();
  if (!runnerSide) {
    for (const action of legalActions) {
      if (action.type !== "rez_ice") continue;
      const actions = rezIceActionsBySource.get(action.source);
      if (actions) actions.push(action);
      else rezIceActionsBySource.set(action.source, [action]);
    }
  }
  const corpCentralAccessQuotes =
    side === "corp" ? quoteCorpCentralAccesses(state) : undefined;
  const corpCurrentCentralAccessQuote =
    side === "corp"
      ? quoteCorpCurrentCentralAccess(state, corpCentralAccessQuotes)
      : undefined;
  const includeCorpRemotePlanning =
    side === "corp" && options.includeCorpRemotePlanning === true;
  const includePlacement =
    includeCorpRemotePlanning ||
    (side === "corp" && options.includeCorpRemotePlanning === "placement");
  const hqAgendaDefinitions = includePlacement
    ? state.corp.hq
        .map((id) => definitionFor(state, id))
        .filter((definition) => definition.type === "agenda")
    : [];
  const runnerNeedsScoringRemoteTrashQuotes =
    runnerSide &&
    state.timingPoint === "runner_action.main" &&
    (options.includeRunnerRootObservations === true ||
      agendaPoints(state, "corp") >= state.agendaPointsToWin - 2);
  // Discarded cards are not installed roots. Only the Corp sees both
  // copies of its discard pile. The Runner needs its own visibility filter
  // and steal quotes, and installed Archives upgrades stay separate.
  const ownArchives = runnerSide
    ? []
    : state.corp.archives.map((id) => visibleOwnCard(state, id));
  const iceRows = agendaIce?.(state, legalActions);
  const visibleServers = state.corp.servers.map((server) => {
    const statuses = visibleServerStatuses(state, server.id);
    const includeRunnerRootObservations =
      runnerSide &&
      server.kind === "remote" &&
      options.includeRunnerRootObservations === true;
    const runnerScoringRemoteTrashQuote = runnerNeedsScoringRemoteTrashQuotes
      ? quoteRunnerScoringRemoteTrash(
          state,
          server.id,
          includeRunnerRootObservations,
        )
      : undefined;
    const advancePlanQuote =
      side === "corp"
        ? visibleCorpAdvancePlanQuote(state, server.id, legalActions)
        : undefined;
    const ice = iceRows?.get(server.id) ?? server.ice.map((id) => {
      const rezIceActions = rezIceActionsBySource.get(id) ?? [];
      const visibleIce = visibleCorpCard(state, id, side, "ice");
      const effectiveRunQuote = visibleEffectiveIceRunQuote(
        state,
        id,
        visibleIce,
      );
      const unavailableProjection =
        !effectiveRunQuote &&
        visibleIce.known &&
        visibleIce.rezzed === true &&
        visibleIce.type === "ice"
          ? installedCardEncounterProjection(state, id)
          : undefined;
      const effectiveRunQuoteUnavailable =
        unavailableProjection?.complete === false && visibleIce.definitionId
          ? {
              status: "unknown" as const,
              reason: unavailableProjection.reason,
              stateVersion: state.stateVersion,
              iceInstanceId: id,
              iceDefinitionId: visibleIce.definitionId,
            }
          : undefined;
      if (
        visibleIce.known &&
        visibleIce.rezzed === true &&
        visibleIce.type === "ice" &&
        !effectiveRunQuote &&
        !effectiveRunQuoteUnavailable
      ) {
        throw new Error(
          `Known rezzed ICE ${visibleIce.definitionId ?? id} is missing its effective run quote.`,
        );
      }
      const discardStrength =
        side === "corp" &&
        server.id === "hq" &&
        state.timingPoint === "corp_discard.select_cards"
          ? runnerFutureEncounterAugmentationQuote(
              state,
              visibleIce,
              "corp_discard",
            )
          : undefined;
      const runnerFutureEncounterAugmentation = runnerSide
        ? runnerFutureEncounterAugmentationQuote(state, visibleIce)
        : undefined;
      const baseRezCostQuote =
        side === "corp" || visibleIce.known
          ? projectInstalledCorpIceRezCost(state, id)
          : undefined;
      const firstPaidStop =
        side === "corp"
          ? visibleInstalledFirstPaidStopRunQuote(
              state,
              id,
              visibleIce,
              baseRezCostQuote,
            )
          : undefined;
      const effectiveRezCostQuote =
        firstPaidStop &&
        baseRezCostQuote?.complete &&
        baseRezCostQuote.costKind === "variable" &&
        baseRezCostQuote.variableParameter.kind ===
          "paid_end_the_run_subroutines"
          ? {
              ...baseRezCostQuote,
              variableParameter: {
                ...baseRezCostQuote.variableParameter,
                firstEndTheRunRunQuote: firstPaidStop,
              },
            }
          : baseRezCostQuote;
      const runnerSubtypeRezQuotes =
        side === "runner" && server.ice.length === 1
          ? visibleRunnerSubtypeRezQuotes(
              state,
              id,
              visibleIce,
              effectiveRezCostQuote,
            )
          : undefined;
      const effectivePostRezRunQuote =
        side === "corp" || visibleIce.known
          ? visibleCorpIcePostRezRunQuote(state, id, visibleIce)
          : undefined;
      const effectiveRezResourceExchangeQuote =
        side === "corp"
          ? visibleCorpIceRezResourceExchangeQuote(state, id, visibleIce)
          : undefined;
      const effectivePostRezActionRunQuotes =
        side === "corp"
          ? rezIceActions
              .filter(
                (action) =>
                  action.payload?.variableRezKind === "x_strength" ||
                  action.payload?.variableRezKind === "x_counters" ||
                  action.corpIceRezPaymentQuote?.derezDiscount !== undefined,
              )
              .flatMap((action) => {
                const quote = visibleCorpIcePostRezRunQuote(
                  state,
                  id,
                  visibleIce,
                  action,
                );
                return quote ? [{ ...quote, actionId: action.actionId }] : [];
              })
          : [];
      const effectiveRezActionResourceExchangeQuotes =
        side === "corp"
          ? rezIceActions.flatMap((action) => {
              const count = action.payload?.effectiveSubroutineCountAfterRez;
              const selectedSubtypes =
                action.payload?.variableRezKind === "alternate_subtype" &&
                typeof action.payload.selectedSubtypesAfterRez === "string"
                  ? action.payload.selectedSubtypesAfterRez
                      .split(",")
                      .filter((subtype) => subtype.length > 0)
                  : undefined;
              if (
                (!Number.isSafeInteger(count) || (count as number) < 0) &&
                (!selectedSubtypes || selectedSubtypes.length === 0)
              ) {
                return [];
              }
              const quote = visibleCorpIceRezResourceExchangeQuote(
                state,
                id,
                visibleIce,
                {
                  ...(Number.isSafeInteger(count)
                    ? { hardEndTheRunSubroutineCountAfterRez: count as number }
                    : {}),
                  ...(selectedSubtypes
                    ? { subtypesAfterRez: selectedSubtypes }
                    : {}),
                },
              );
              return quote ? [{ actionId: action.actionId, quote }] : [];
            })
          : [];
      const currentEncounterDefenseQuotes =
        side === "corp"
          ? visibleCorpEncounterDefenseQuotes(state, visibleIce, legalActions)
          : [];
      const currentTraceIceRezQuotes =
        side === "corp"
          ? visibleCorpTraceIceRezQuotes(state, visibleIce, rezIceActions)
          : [];
      return {
        ...visibleIce,
        ...(currentTraceIceRezQuotes.length
          ? { currentTraceIceRezQuotes }
          : {}),
        ...(currentEncounterDefenseQuotes.length > 0
          ? { currentEncounterDefenseQuotes }
          : {}),
        ...(effectiveRunQuote ? { effectiveRunQuote } : {}),
        ...(effectiveRunQuoteUnavailable
          ? { effectiveRunQuoteUnavailable }
          : {}),
        ...(discardStrength
          ? {
              corpDiscardHqStrength: {
                stateVersion: state.stateVersion,
                serverId: "hq" as const,
                assumption: "same_board_accept_strength" as const,
                quote: discardStrength,
              },
            }
          : {}),
        ...(runnerFutureEncounterAugmentation
          ? { runnerFutureEncounterAugmentation }
          : {}),
        ...(runnerSubtypeRezQuotes ? { runnerSubtypeRezQuotes } : {}),
        ...(effectivePostRezRunQuote ? { effectivePostRezRunQuote } : {}),
        ...(side === "runner" && visibleIce.known && visibleIce.rezzed === false
          ? { runnerKnownIceRezQuotes: true as const }
          : {}),
        ...(effectivePostRezActionRunQuotes.length > 0
          ? { effectivePostRezActionRunQuotes }
          : {}),
        ...(effectiveRezCostQuote ? { effectiveRezCostQuote } : {}),
        ...(effectiveRezResourceExchangeQuote
          ? { effectiveRezResourceExchangeQuote }
          : {}),
        ...(effectiveRezActionResourceExchangeQuotes.length > 0
          ? { effectiveRezActionResourceExchangeQuotes }
          : {}),
      };
    });
    iceRows?.set(server.id, ice);
    const corpApproachRezComposition =
      side === "corp" && state.run?.attackedServerId === server.id
        ? quoteCorpApproachRezComposition(state, ice)
        : undefined;
    const corpArchivesFixedRezComposition =
      side === "corp" && server.id === "archives"
        ? quoteCorpArchivesFixedRezComposition(state, ice)
        : undefined;
    const corpRemoteRezPlanning = includeCorpRemotePlanning
      ? quoteCorpRemoteRezPlanning(state, server, ice)
      : undefined;
    const corpAgendaRootPlacement =
      includePlacement &&
      server.kind === "remote" &&
      isRemoteServerId(server.id)
        ? {
            serverId: server.id,
            stateVersion: state.stateVersion,
            ...corpRemoteAgendaPlacement(state, server, hqAgendaDefinitions),
          }
        : undefined;
    const installedRoot = server.root.map((id) =>
      visibleInstalledRootCard(state, id, server.id, side, legalActions, includeRunnerRootObservations),
    );
    return {
      id: server.id,
      label: server.label,
      ...(corpApproachRezComposition ? { corpApproachRezComposition } : {}),
      ...(corpArchivesFixedRezComposition
        ? { corpArchivesFixedRezComposition }
        : {}),
      ...(corpAgendaRootPlacement ? { corpAgendaRootPlacement } : {}),
      ...(corpRemoteRezPlanning ? { corpRemoteRezPlanning } : {}),
      ...(advancePlanQuote ? { corpAdvancePlanQuote: advancePlanQuote } : {}),
      ...(runnerScoringRemoteTrashQuote
        ? { runnerScoringRemoteTrashQuote }
        : {}),
      ...(side === "runner"
        ? {
            runnerAgendaStealCostQuote: {
              stateVersion: state.stateVersion,
              serverId: server.id,
              minimumCreditCost: quotePublicServerAgendaStealCost(
                state,
                server.id,
              ),
              complete: true as const,
            },
          }
        : {}),
      ice,
      root:
        server.id === "archives"
          ? runnerSide
            ? visibleCorpArchives(state, "runner")
            : ownArchives.map((card) => ({ ...card }))
          : installedRoot,
      ...(server.id === "archives" && installedRoot.length
        ? { archivesInstalledRoot: installedRoot }
        : {}),
      ...(statuses.length > 0 ? { statuses } : {}),
      ...counterDisplaysField([
        ...(poxCounterDisplaysForServer(state, server.id) ?? []),
        ...(agendaCostCounterDisplaysForServer(state, server.id) ?? []),
        ...(purgeableRunnerVirusCounterDisplaysForServer(state, server.id) ??
          []),
        ...(runDestinationLockCounterDisplaysForServer(state, server.id) ?? []),
        ...(spyCounterDisplaysForServer(state, server.id) ?? []),
      ]),
    };
  });

  const encounter = visibleEncounterForSide(state, side);
  const { ice: encounteredIce, quote: encounteredIceRunQuote } = encounter;
  const followupRunOpportunity = publicRunFollowupOpportunity(state);
  const runnerRig = visibleRunnerRig(state, side, encounter);
  const mismatchedPumpBreakerIds =
    side === "runner" && state.run?.phase === "encounter_ice"
      ? visibleMismatchedPumpBreakerIds(
          state,
          encounteredIce,
          runnerRig,
          legalActions,
        )
      : [];
  const breakSources = state.run?.breakerState?.brokenSubroutineBreakerByIndex;
  const visibleBreaks =
    state.run?.phase === "encounter_ice" && breakSources
      ? state.run.brokenSubroutineIndexes.flatMap((index) => {
          const id = breakSources[index];
          return id &&
            runnerRig.some(
              (card) =>
                card.instanceId === id &&
                card.known &&
                card.faceup &&
                card.type === "program",
            )
            ? [[index, id] as const]
            : [];
        })
      : [];
  const pendingSequenceRunCount = publicPendingSequenceRunCount(state);
  const approachedIce = state.run?.approachIceExposeViewingIceId
    ? visibleCorpCard(
        state,
        state.run.approachIceExposeViewingIceId,
        side,
        "ice",
      )
    : undefined;
  // Only the ICE just shown by the Engine is eligible. Other unrezzed ICE
  // retain their ordinary hidden projection, including on the same server.
  const exposedPostRezRunQuote =
    runnerSide && approachedIce?.known
      ? visibleCorpIcePostRezRunQuote(
          state,
          approachedIce.instanceId,
          approachedIce,
        )
      : undefined;
  const exposedRezCostQuote =
    runnerSide && approachedIce?.known
      ? projectInstalledCorpIceRezCost(state, approachedIce.instanceId)
      : undefined;
  const successfulRunSpendCreditsToDeny =
    runnerSide &&
    state.run?.successfulRunAccessReplacement ===
      "runner_spend_corp_lose_credits" &&
    successfulRunEffectTargetMatches(state.run);
  const successfulRunFortIceTrashQuote = runnerSide
    ? runnerActiveSuccessfulRunFortIceTrashQuote(state)
    : undefined;
  const classicDeflectionQuote = runnerSide
    ? runnerClassicDeflectionQuote(state, legalActions, encounteredIceRunQuote)
    : undefined;
  const accessServerOverride =
    state.run && successfulRunEffectTargetMatches(state.run)
      ? state.run.accessServerOverride
      : undefined;
  const accessServerId =
    state.run?.breach?.queue[state.run.breach.currentIndex]?.serverId ??
    state.run?.breach?.serverId ??
    accessServerOverride ??
    state.run?.attackedServerId;
  const knownAgendaStealCredits =
    includeCorpRemotePlanning && accessServerId !== undefined
      ? quoteKnownAgendaStealCreditCeiling(state, accessServerId)
      : undefined;
  const run = state.run
    ? {
        runId: state.run.runId,
        ...(accessServerId !== undefined &&
        knownAgendaStealCredits !== undefined
          ? {
              corpKnownAgendaStealCreditCeiling: {
                runId: state.run.runId,
                stateVersion: state.stateVersion,
                serverId: accessServerId,
                credits: knownAgendaStealCredits,
              },
            }
          : {}),
        ...(classicDeflectionQuote ? { classicDeflectionQuote } : {}),
        ...(successfulRunFortIceTrashQuote
          ? { successfulRunFortIceTrashQuote }
          : {}),
        attackedServerId: state.run.attackedServerId,
        successfulServerId: successfulRunServerId(state.run),
        ...(successfulRunSpendCreditsToDeny
          ? { successfulRunSpendCreditsToDeny: true as const }
          : {}),
        ...(accessServerOverride ? { accessServerOverride } : {}),
        ...(state.run.runEndTrashUsedBreakerIdsThisRun?.length
          ? {
              runEndTrashUsedBreakerIdsThisRun: [
                ...new Set(state.run.runEndTrashUsedBreakerIdsThisRun),
              ],
            }
          : {}),
        ...(state.run.phase === "encounter_ice" &&
        state.run.bartmossUsedBreakerIdsThisEncounter?.length
          ? {
              postPassTrashCheckUsedBreakerIdsThisEncounter: [
                ...new Set(state.run.bartmossUsedBreakerIdsThisEncounter),
              ],
            }
          : {}),
        ...(visibleBreaks.length
          ? {
              brokenSubroutineBreakerByIndex: Object.fromEntries(visibleBreaks),
            }
          : {}),
        phase: state.run.phase,
        ...(mismatchedPumpBreakerIds.length ? { mismatchedPumpBreakerIds } : {}),
        position: { ...state.run.position },
        ...(approachedIce
          ? {
              approachedIce: {
                ...approachedIce,
                ...(exposedPostRezRunQuote
                  ? { effectivePostRezRunQuote: exposedPostRezRunQuote }
                  : {}),
                ...(exposedRezCostQuote
                  ? { effectiveRezCostQuote: exposedRezCostQuote }
                  : {}),
              },
            }
          : {}),
        ...(encounteredIce
          ? {
              encounteredIce: {
                ...encounteredIce,
                ...(side === "corp"
                  ? {
                      currentEncounterDefenseQuotes:
                        visibleCorpEncounterDefenseQuotes(
                          state,
                          encounteredIce,
                          legalActions,
                        ),
                    }
                  : {}),
                ...(encounteredIceRunQuote
                  ? { effectiveRunQuote: encounteredIceRunQuote }
                  : {}),
              },
            }
          : {}),
        ...(state.run.accessedCardId
          ? {
              accessedCard: visibleCorpCard(
                state,
                state.run.accessedCardId,
                side,
                "root",
              ),
            }
          : {}),
        ...(state.run.secretSpendGuessRunAutoPassIceId
          ? {
              pendingAutoPassIceId: visibleCorpCard(
                state,
                state.run.secretSpendGuessRunAutoPassIceId,
                side,
                "ice",
              ).instanceId,
            }
          : {}),
        ...(state.run.nextApproachBypasses?.length
          ? {
              nextApproachBypassIceIds: [
                ...new Set(
                  state.run.nextApproachBypasses
                    .filter(
                      (r) =>
                        r.serverId === state.run!.attackedServerId &&
                        state.corp.servers.some(
                          (s) =>
                            s.id === r.serverId &&
                            s.ice.includes(r.targetIceId),
                        ),
                    )
                    .map(
                      (r) =>
                        visibleCorpCard(state, r.targetIceId, side, "ice")
                          .instanceId,
                    ),
                ),
              ],
            }
          : {}),
        ...(state.run.rezLockedIceId
          ? {
              rezLockedVisibleIceId: visibleCorpCard(
                state,
                state.run.rezLockedIceId,
                side,
                "ice",
              ).instanceId,
            }
          : {}),
        ...(state.run.bypassFirstIceRemaining !== undefined
          ? { bypassFirstIceRemaining: state.run.bypassFirstIceRemaining }
          : {}),
        ...(state.run.hasPassedIce ? { hasPassedIce: true as const } : {}),
        ...(state.run.breach
          ? {
              breach: {
                breachId: state.run.breach.breachId,
                serverId: state.run.breach.serverId,
                ...(state.run.breach.pileServerId ? { pileServerId: state.run.breach.pileServerId } : {}),
                currentIndex: state.run.breach.currentIndex,
                remainingCount: state.run.breach.queue.filter(
                  (entry) => entry.status === "pending",
                ).length,
                completed: state.run.breach.completed,
                ...(accessProgress ? { accessProgress } : {}),
              },
            }
          : {}),
        ...(state.run.badPublicityCredits !== undefined
          ? { badPublicityCredits: state.run.badPublicityCredits }
          : {}),
        ...(state.run.runnerRunTemporaryCredits
          ? {
              runnerRunTemporaryCredits: {
                ...state.run.runnerRunTemporaryCredits,
              },
            }
          : {}),
        ...(state.run.unpreventableCoreDamageAtRunEnd
          ? {
              unpreventableCoreDamageAtRunEnd: {
                ...state.run.unpreventableCoreDamageAtRunEnd,
              },
            }
          : {}),
        ...(state.run.runTraceLinkBonus !== undefined
          ? { runTraceLinkBonus: state.run.runTraceLinkBonus }
          : {}),
        ...(state.run.corpRezCostSurcharge
          ? { corpRezCostSurcharge: { ...state.run.corpRezCostSurcharge } }
          : {}),
        ...(state.run.eventApproachIceExposeBeforeRez
          ? { eventApproachIceExposeBeforeRez: true }
          : {}),
        ...(state.run.prohibitNoisyIcebreakers
          ? { prohibitNoisyIcebreakers: true }
          : {}),
        ...(state.run.nextEncounterNoBreakSubroutines
          ? { nextEncounterNoBreakSubroutines: true }
          : {}),
        ...(state.run.encounterTaxForFutureIce
          ? { encounterTaxForFutureIce: state.run.encounterTaxForFutureIce }
          : {}),
        ...(state.run.noBreakSubroutinesActive
          ? { noBreakSubroutinesActive: true }
          : {}),
        ...(state.run.phase === "encounter_ice"
          ? {
              afterEncounterJackOut: {
                locked:
                  state.run.nextEncounterJackOutLock === true ||
                  state.run.jackOutLockedForRun === true,
                additionalCost: runJackOutAdditionalCost(state.run, state),
              },
            }
          : {}),
        ...(state.run.runnerCreditGainOnCorpRez !== undefined
          ? { runnerCreditGainOnCorpRez: state.run.runnerCreditGainOnCorpRez }
          : {}),
        ...(state.run.damagePreventionPool
          ? { damagePreventionPool: { ...state.run.damagePreventionPool } }
          : {}),
        successful: state.run.successful,
        ...(pendingSequenceRunCount > 0 ? { pendingSequenceRunCount } : {}),
        ...(followupRunOpportunity ? { followupRunOpportunity } : {}),
      }
    : undefined;
  const trace = state.trace;
  const traceRulesProfile = normalizeTraceRulesProfile(state.traceRulesProfile);
  const traceBidsRevealed = trace?.bidsRevealed === true;
  const traceBidEffect = visibleTraceBidEffect(state);
  const currentRunLockBidQuote =
    side === "corp" && traceBidEffect === undefined
      ? visibleCurrentRunLockBidQuote(state, legalActions)
      : undefined;
  const startReactionQuote = traceStartReactionQuote(state, legalActions, side);
  const startBoostQuote = visibleTraceStartBoostQuote(
    state,
    legalActions,
    side,
  );
  const visibleTrace = trace
    ? {
        traceId: trace.traceId,
        ...(startReactionQuote ? { startReactionQuote } : {}),
        ...(startBoostQuote ? { startBoostQuote } : {}),
        ...(trace.sourceRunId !== undefined
          ? { sourceRunId: trace.sourceRunId }
          : {}),
        sourceCardInstanceId: trace.sourceCardInstanceId,
        ...(trace.subroutineIndex !== undefined &&
        ((run?.encounteredIce?.instanceId === trace.sourceCardInstanceId &&
          run.encounteredIce.known) ||
          (side === "corp" &&
            trace.status === "trace_success_program_trash" &&
            state.corp.servers.some((server) =>
              server.ice.includes(trace.sourceCardInstanceId),
            )))
          ? { sourceSubroutineIndex: trace.subroutineIndex }
          : {}),
        ...(traceBidEffect ? { bidEffect: traceBidEffect } : {}),
        ...(currentRunLockBidQuote ? { currentRunLockBidQuote } : {}),
        sourceDefinitionId: trace.sourceDefinitionId,
        profile: normalizeTraceRulesProfile(trace.traceRulesProfile),
        phase: trace.status,
        printedTrace: trace.traceLimit,
        ...(trace.baseStrengthBonus !== undefined
          ? { baseStrengthBonus: trace.baseStrengthBonus }
          : {}),
        effectiveTraceLimit: Math.max(
          0,
          Math.floor(
            side === "corp" || traceBidsRevealed
              ? (trace.effectiveTraceLimit ?? trace.traceLimit)
              : trace.traceLimit - (trace.rabbitTraceLimitReduction ?? 0),
          ),
        ),
        ...(side === "corp" && typeof trace.corpBidMax === "number"
          ? { corpBidMax: trace.corpBidMax }
          : {}),
        bidsRevealed: traceBidsRevealed,
        corpBidCommitted: trace.corpBid !== undefined,
        runnerBidCommitted: trace.runnerBid !== undefined,
        visibleOpponentBidCapacity: runnerSide
          ? Math.max(0, Math.floor(trace.corpBidMax ?? state.corp.credits))
          : visibleRunnerTraceBidCapacity(state, "corp"),
        ...(side === "corp" && trace.corpBidPaymentCommitment
          ? {
              ownCommittedPayment: {
                amount: trace.corpBidPaymentCommitment.bid,
                sources: trace.corpBidPaymentCommitment.breakdown.map(
                  (entry) => ({
                    kind: entry.kind,
                    amount: entry.amount,
                    ...(entry.sourceCardInstanceId
                      ? { sourceCardInstanceId: entry.sourceCardInstanceId }
                      : {}),
                    ...(entry.sourceDefinitionId
                      ? { sourceDefinitionId: entry.sourceDefinitionId }
                      : {}),
                  }),
                ),
              },
            }
          : {}),
        ...(side === "runner" && trace.runnerBidPaymentCommitment
          ? {
              ownCommittedPayment: {
                amount: trace.runnerBidPaymentCommitment.amount,
                sources: trace.runnerBidPaymentCommitment.breakdown.map(
                  (entry) => ({
                    kind: entry.kind,
                    amount: entry.amount,
                    ...(entry.sourceCardInstanceId
                      ? { sourceCardInstanceId: entry.sourceCardInstanceId }
                      : {}),
                    ...(entry.sourceDefinitionId
                      ? { sourceDefinitionId: entry.sourceDefinitionId }
                      : {}),
                  }),
                ),
              },
            }
          : {}),
        ...(trace.corpBid !== undefined &&
        (side === "corp" || trace.bidsRevealed === true)
          ? {
              corpBid: trace.corpBid,
              corpStrength: traceCorpValue(trace),
            }
          : {}),
        ...(typeof trace.runnerLink === "number"
          ? { runnerLink: trace.runnerLink }
          : {}),
        ...(trace.runnerBid !== undefined &&
        (side === "runner" || trace.bidsRevealed === true)
          ? { runnerBid: trace.runnerBid }
          : {}),
        ...(typeof trace.runnerStrength === "number" &&
        trace.bidsRevealed === true
          ? { runnerStrength: trace.runnerStrength }
          : {}),
        ...(typeof trace.postBidLinkBonus === "number" &&
        trace.bidsRevealed === true
          ? { postRevealLinkBonus: trace.postBidLinkBonus }
          : {}),
        ...(typeof trace.successful === "boolean" && trace.bidsRevealed === true
          ? { successful: trace.successful }
          : {}),
      }
    : undefined;

  const tagReceiptDamage =
    side === "runner" ? visibleRunnerTagReceiptDamageQuote(state) : undefined;
  const mandatoryCorpDraw =
    side === "corp" ? corpMandatoryDrawCounts(state) : undefined;
  const runnerNextTurnBasicClicks = Math.max(
    0,
    runnerActionsPerTurn(state) - runnerActionDebtPending(state),
  );
  const deferredRunnerDamage = visibleDeferredRunnerDamage(state, side);
  const iceRedistribution = iceRedistributionBoard(state, visibleServers);
  const view: PlayerView = {
    ...(state.archiveService?.markers ? {archiveServiceMarkers:state.archiveService.markers} : {}),
    ...(deferredRunnerDamage ? { deferredRunnerDamage } : {}),
    rulesFormatId: state.rulesFormatId,
    rulesFormatRevision: state.rulesFormatRevision,
    side,
    ...(tagReceiptDamage
      ? { runnerTagReceiptDamageQuote: tagReceiptDamage }
      : {}),
    runnerNextTurnBasicClicks,
    ...(runnerAgendaWinBlocked(state)
      ? { runnerAgendaWinBlocked: true as const }
      : {}),
    runnerNextTurnCreditClicks: Math.max(0, runnerNextTurnBasicClicks - 1),
    ...(state.corp.badPublicity > 0
      ? { runnerNextRunBadPublicityCredits: state.corp.badPublicity }
      : {}),
    stateVersion: state.stateVersion,
    turnSerial: Math.max(0, Math.floor(state.turnSerial ?? 0)),
    ...(state.turnActionsSpent !== undefined
      ? { turnActionsSpent: state.turnActionsSpent }
      : {}),
    traceRulesProfile,
    timingPoint: state.timingPoint,
    activeSide: state.activeSide,
    phase: state.phase,
    ...(visibleTrace ? { trace: visibleTrace } : {}),
    own: runnerSide
      ? {
          identity: visibleOwnCard(state, state.runner.identity),
          credits: state.runner.credits,
          clicks: state.runner.clicks,
          agendaPoints: agendaPoints(state, "runner"),
          gripOrHq: state.runner.grip.map((id) => visibleOwnCard(state, id)),
          stackOrRdCount: state.runner.stack.length,
          heapOrArchives: state.runner.heap.map((id) =>
            visibleOwnCard(state, id),
          ),
          scoreArea: state.runner.scoreArea.map((id) =>
            visibleOwnCard(state, id),
          ),
          rig: runnerRig,
          memoryUsed: state.runner.memoryUsed,
          memoryLimit: runnerMemoryLimit(state),
          maxHandSize: maxHandSize(state, "runner"),
          coreDamage: state.runner.coreDamage,
          ...(state.runnerCyberPsychosis ? { runnerCyberPsychosis: { ...state.runnerCyberPsychosis } } : {}),
          ...(state.runnerRunQuota
            ? {
                runnerRunQuota: {
                  ...state.runnerRunQuota,
                  runsThisTurn: state.runnerTurnFlags?.runAttemptsThisTurn ?? 0,
                },
              }
            : {}),
          tags: state.runner.tags,
          freeNetOrCoreDamagePreventionRemaining:
            visibleFreeNetOrCoreDamagePreventionRemaining(state),
          runnerTraceSupportQuote: visibleRunnerTraceSupportQuote(state),
          runnerHqAccessBonus: runnerHqAccessBonusForState(state),
          runnerRdAccessBonus: runnerRdAccessBonusForState(state),
          ...(() => {
            const preview = state.runnerTurnFlags?.privateStackPreview;
            if (
              !preview ||
              preview.stateVersion > state.stateVersion ||
              preview.actionOrdinal !==
                (state.runnerTurnFlags?.runnerActionOrdinal ?? 0) ||
              preview.rngCursor !== state.randomCounter ||
              !preview.cardIds.every(
                (id, index) => state.runner.stack[index] === id,
              )
            )
              return {};
            return {
              runnerStackPreview: preview.cardIds.map((id) =>
                visibleOwnCard(state, id),
              ),
            };
          })(),
          ...(() => {
            const preview = state.runnerTurnFlags?.privateRdPreview;
            if (
              !preview ||
              preview.stateVersion > state.stateVersion ||
              preview.rngCursor !== state.randomCounter ||
              !preview.cardIds.every((id, index) => state.corp.rd[index] === id)
            )
              return {};
            return {
              runnerRdPreview: preview.cardIds.map((id, index) => ({
                ...visibleOwnCard(state, id),
                instanceId: "inspection-" + (index + 1),
              })),
            };
          })(),
          ...(() => {
            const runnerRunAdvanceQuote =
              quoteInstalledRunnerCreditAdvances(state);
            return runnerRunAdvanceQuote ? { runnerRunAdvanceQuote } : {};
          })(),
          availableBadPublicityRunCredits: Math.max(
            0,
            Math.floor(state.corp.badPublicity),
          ),
        }
      : {
          identity: visibleCorpIdentityCard(state),
          credits: state.corp.credits,
          ...corpRestrictedCreditFields,
          clicks: state.corp.clicks,
          corpFutureFlexibleClicks: visibleCorpFutureFlexibleClicks(state),
          ...(corpCreditGainDebtRemaining(state) > 0
            ? { corpCreditGainDebt: corpCreditGainDebtRemaining(state) }
            : {}),
          agendaPoints: agendaPoints(state, "corp"),
          gripOrHq: state.corp.hq.map((id) => {
            const visibleCard = visibleOwnCard(state, id);
            const counterBankPreparationQuote =
              visibleCorpCounterBankPreparationQuote(state, id);
            return {
              ...visibleCard,
              ...(counterBankPreparationQuote
                ? { counterBankPreparationQuote }
                : {}),
            };
          }),
          stackOrRdCount: state.corp.rd.length,
          heapOrArchives: ownArchives,
          scoreArea: state.corp.scoreArea.map((id) =>
            visibleOwnCorpScoredAgenda(state, id),
          ),
          maxHandSize: maxHandSize(state, "corp"),
          tags: state.runner.tags,
          ...(state.activeObligationDebtCount !== undefined &&
          state.activeObligationDebtCount > 0
            ? {
                corpEndTurnCreditObligation: {
                  creditsDue: obligationDebtCreditsDue(state),
                  expiresAtStateVersion: state.stateVersion,
                  deadline: "end_of_corp_turn" as const,
                  consequence: "lose_game" as const,
                },
              }
            : {}),
        },
    opponent: runnerSide
      ? {
          identity: visibleCorpIdentityCard(state),
          credits: state.corp.credits,
          ...corpRestrictedCreditFields,
          clicks: state.corp.clicks,
          agendaPoints: agendaPoints(state, "corp"),
          tags: state.runner.tags,
          handCount: state.corp.hq.length,
          maxHandSize: maxHandSize(state, "corp"),
          deckCount: state.corp.rd.length,
          discardCount: state.corp.archives.length,
          scoreArea: state.corp.scoreArea.map((id) =>
            visibleOwnCard(state, id),
          ),
        }
      : {
          identity: visibleOwnCard(state, state.runner.identity),
          credits: state.runner.credits,
          clicks: state.runner.clicks,
          agendaPoints: agendaPoints(state, "runner"),
          tags: state.runner.tags,
          handCount: state.runner.grip.length,
          maxHandSize: maxHandSize(state, "runner"),
          coreDamage: state.runner.coreDamage,
          ...(state.runnerCyberPsychosis ? { runnerCyberPsychosis: { ...state.runnerCyberPsychosis } } : {}),
          ...(state.runnerRunQuota
            ? {
                runnerRunQuota: {
                  ...state.runnerRunQuota,
                  runsThisTurn: state.runnerTurnFlags?.runAttemptsThisTurn ?? 0,
                },
              }
            : {}),
          deckCount: state.runner.stack.length,
          discardCount: state.runner.heap.length,
          discardCards: state.runner.heap.map((id) =>
            visibleOwnCard(state, id),
          ),
          scoreArea: state.runner.scoreArea.map((id) =>
            visibleOwnCard(state, id),
          ),
          rig: runnerRig,
          memoryUsed: state.runner.memoryUsed,
          memoryLimit: runnerMemoryLimit(state),
        },
    servers: visibleServers,
    ...(iceRedistribution ? { iceRedistribution } : {}),
    ...(side === "runner"
      ? {
          runnerPostPassCounterPreparations:
            visibleRunnerPostPassCounterPreparations(state, visibleServers),
        }
      : {}),
    ...(mandatoryCorpDraw
      ? {
          corpMandatoryBaseDrawQuote: mandatoryCorpDraw.base,
          corpMandatoryGrossDrawCount: mandatoryCorpDraw.gross,
          corpInstalledDrawQuotes: visibleCorpInstalledDrawQuotes(state),
          corpScoreCreditGainQuotes: visibleCorpScoreCreditGainQuotes(state),
        }
      : {}),
    ...(corpCentralAccessQuotes
      ? { corpCentralAccessQuotes: [...corpCentralAccessQuotes] }
      : {}),
    ...(corpCurrentCentralAccessQuote ? { corpCurrentCentralAccessQuote } : {}),
    specialZones: visibleSpecialZones(state, side),
    ...(run ? { run } : {}),
    ...(state.deckMetadata
      ? {
          deckMetadata: {
            own:
              side === "runner"
                ? state.deckMetadata.runner
                : state.deckMetadata.corp,
            opponent: opponentDeckPublicMetadata(
              side === "runner"
                ? state.deckMetadata.corp
                : state.deckMetadata.runner,
            ),
          },
        }
      : {}),
    publicEvents: [],
    legalActions,
    winner: state.winner,
    agendaPointsToWin: state.agendaPointsToWin,
    ...(state.gameEndReason ? { gameEndReason: state.gameEndReason } : {}),
  };
  const choice = state.pendingChoice?.side === side
    ? visibleChoice(state, state.pendingChoice, view)
    : undefined;
  const project = concealedReferenceProjection(state, side, visibleServers, options.publicTable);
  if (choice) view.pendingChoice = choice;
  // References in previous events belong to the position at event time.
  const projected = project(view);
  projected.publicEvents = (limit === undefined
    ? state.eventLog
    : limit === 0 ? [] : state.eventLog.slice(-limit)
  ).map(event => toPublicEventForSide(event, side, options.publicTable === true));
  return projected;
}
