import type {
  CardInstanceId,
  GameState,
  SubroutineDefinition,
  VisiblePrintedSubroutineModeOutcomeQuote,
} from "@netgrid/shared";
import { loseRunnerActions } from "../state/economy-mutation";
import { normalMaintenanceRepairCost } from "../../mechanics/maintenance-repair";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { projectPrintedSubroutineModeCost } from "./printed-subroutine-mode-cost";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { traceAutoSuccessSource } from "../trace/trace-auto-success";
import { installedTraceStartFailureSources } from "../trace/trace-start-reaction";
import { rabbitTraceLimitReductionForIceTrace } from "../trace/ice-trace-limit";
import {
  traceCorpBaseStrength,
  traceRulesDefinitionForState,
} from "../trace/trace-rules-profile";
import { visibleCorpCard } from "../view/card-view";
import { visibleEffectiveIceRunQuote } from "../view/visible-run-quote";
import { visibleRunnerMaximumPreRevealTraceStrength } from "../view/visible-runner-trace-support-quote";
import { projectPrintedTraceResponseBranches } from "../trace/visible-printed-trace-response-frontier";

/** Facts of paying this mode's current state cost. It does not choose a mode,
 * invent a future Action or simulate an opponent's private response. */
export function printedSubroutineModeOutcomeQuote(
  state: GameState,
  sourceId: CardInstanceId,
  mode: NonNullable<SubroutineDefinition["modes"]>[number],
): VisiblePrintedSubroutineModeOutcomeQuote {
  const serverIce =
    state.corp.servers.find((candidate) => candidate.ice.includes(sourceId))
      ?.ice ??
    // An ICE encountered from HQ comes after the last ICE of the fort.
    (isCurrentTemporaryIceEncounter(state, sourceId) ? [sourceId] : undefined);
  if (!serverIce || state.run?.encounteredIceId !== sourceId)
    throw Error("printed_mode_outcome_source_missing");
  // The actual action drains automatic cost income before offering a trace
  // bid. Use that same rule path and a receipt sink, not a fabricated action.
  const projected = projectPrintedSubroutineModeCost(state, sourceId, mode);
  const incomeComplete =
    !projected.pendingMaintenanceEntryCreditRewards &&
    !projected.pendingCorpCreditGainReplacement;
  const followingIce = serverIce
    .slice(0, serverIce.indexOf(sourceId))
    .filter(
      (id) =>
        projected.cardInstances[id]?.rezzed &&
        !projected.cardInstances[id]?.maintenance,
    )
    .map((id) => {
      const card = visibleCorpCard(projected, id, "runner", "ice");
      const quote = visibleEffectiveIceRunQuote(projected, id, card);
      if (
        !card.known ||
        !card.definitionId ||
        card.strength === undefined ||
        !card.subtypes ||
        !quote
      )
        throw Error("printed_mode_following_ice_quote_missing");
      return {
        instanceId: id,
        definitionId: card.definitionId,
        strength: card.strength,
        subtypes: card.subtypes,
        effectiveRunQuote: quote,
      };
    });
  const result: VisiblePrintedSubroutineModeOutcomeQuote = {
    sourceMaintenance: projected.cardInstances[sourceId]!.maintenance === true,
    ...(mode.costs.length
      ? { repairCost: normalMaintenanceRepairCost(projected, sourceId) }
      : {}),
    followingIce,
  };
  if (mode.subroutine.type === "runner_lose_actions") {
    if (mode.subroutine.amount === undefined)
      throw Error("printed_mode_action_loss_amount_missing");
    result.runnerActionsLost = loseRunnerActions(
      projected,
      mode.subroutine.amount,
    );
  }
  if (mode.subroutine.type !== "initiate_trace") return result;
  const ids = runnerInstalledCardIds(projected);
  const publicIds = ids.filter(
    (id) => projected.cardInstances[id]?.faceup === true,
  );
  const allPublic = ids.length === publicIds.length;
  const automatic = traceAutoSuccessSource({
    runnerInstalledCardIds: () => publicIds,
    definitionFor: (id) => definitionFor(projected, id),
  });
  const rules = traceRulesDefinitionForState(projected);
  const base = traceCorpBaseStrength({
    traceLimit: mode.subroutine.traceLimit!,
    traceRulesProfile: rules.profile,
  });
  const maximum = allPublic
    ? visibleRunnerMaximumPreRevealTraceStrength(projected)
    : undefined;
  const responseKnown = allPublic && (maximum !== undefined || !!automatic);
  const regularCredits =
    projected.corp.credits -
    (projected.corpTemporaryInstallRezCredits?.remaining ?? 0);
  const regularCreditBidLimit =
    !allPublic || !incomeComplete
      ? undefined
      : Math.max(
          0,
          rules.corpBidLimitMode === "payment_capacity"
            ? regularCredits
            : Math.min(
                regularCredits,
                Math.max(
                  0,
                  mode.subroutine.traceLimit! -
                    rabbitTraceLimitReductionForIceTrace(projected),
                ),
              ),
        );
  const minimumBid = automatic
    ? 0
    : maximum === undefined
      ? undefined
      : Math.max(0, maximum + (rules.tieWinner === "runner" ? 1 : 0) - base);
  const guaranteed =
    responseKnown &&
    installedTraceStartFailureSources(projected).length === 0 &&
    minimumBid !== undefined &&
    regularCreditBidLimit !== undefined &&
    minimumBid <= regularCreditBidLimit;
  result.trace = {
    profile: rules.profile,
    corpBaseStrength: base,
    ...(allPublic && incomeComplete
      ? { regularCreditBalance: regularCredits }
      : {}),
    ...(regularCreditBidLimit !== undefined ? { regularCreditBidLimit } : {}),
    ...(!incomeComplete && allPublic
      ? {
          fundingUnknownReason:
            "credit_gain_replacement_choice_required" as const,
        }
      : {}),
    responseKnown,
    ...(!responseKnown
      ? {
          responseUnknownReason: allPublic
            ? ("additional_trace_response" as const)
            : ("hidden_runner_support" as const),
        }
      : {}),
    ...(maximum !== undefined ? { runnerMaximumStrength: maximum } : {}),
    ...(guaranteed ? { guaranteedSuccessBid: minimumBid } : {}),
    automaticSuccess: !!automatic,
    automaticAdditionalTags: automatic?.additionalTagAmount ?? 0,
    publicResponseFrontier: projectPrintedTraceResponseBranches(projected, {
      sourceId,
      subroutine: mode.subroutine,
      bids: [...new Set([0, ...(guaranteed ? [minimumBid!] : [])])],
    }).quote,
  };
  return result;
}
