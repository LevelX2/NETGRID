import {
  type RunnerRunContinuationBoard,
  type LegalAction,
} from "@netgrid/shared";
import {
  sanitizeVisibleCard,
  sanitizeVisibleCardWithOptions,
} from "./visible-card";
import { sanitizeRunnerServerStealCostQuote } from "./card-quotes";
import { sanitizeCounterDisplay } from "./counter-display";
import { encounterStrengthStock } from "../actions/encounter-strength-stock";
import { sanitizeArchivesInstalledRootCard } from "./archives-installed-root";

export function sanitizeRunnerRunContinuationBoard(
  board: RunnerRunContinuationBoard,
  stateVersion: number,
): RunnerRunContinuationBoard {
  return {
    own: {
      credits: board.own.credits,
      ...(board.own.rig
        ? {
            rig: board.own.rig.map((c, _, rig) => ({
              ...sanitizeVisibleCard(c),
              ...encounterStrengthStock(c, rig, stateVersion),
            })),
          }
        : {}),
      ...(board.own.memoryUsed !== undefined
        ? { memoryUsed: board.own.memoryUsed }
        : {}),
      ...(board.own.memoryLimit !== undefined
        ? { memoryLimit: board.own.memoryLimit }
        : {}),
      maxHandSize: board.own.maxHandSize,
      ...(board.own.freeNetOrCoreDamagePreventionRemaining !== undefined
        ? {
            freeNetOrCoreDamagePreventionRemaining:
              board.own.freeNetOrCoreDamagePreventionRemaining,
          }
        : {}),
      ...(board.own.runnerTraceSupportQuote
        ? {
            runnerTraceSupportQuote: structuredClone(
              board.own.runnerTraceSupportQuote,
            ),
          }
        : {}),
    },
    corpCredits: board.corpCredits,
    servers: board.servers.map((server) => ({
      id: server.id,
      label: server.label,
      ...(server.counterDisplays
        ? {
            counterDisplays: server.counterDisplays.map(sanitizeCounterDisplay),
          }
        : {}),
      ...(server.statuses
        ? { statuses: structuredClone(server.statuses) }
        : {}),
      ...(server.runnerAgendaStealCostQuote
        ? {
            runnerAgendaStealCostQuote: sanitizeRunnerServerStealCostQuote(
              server.runnerAgendaStealCostQuote,
              server.id,
              stateVersion,
            ),
          }
        : {}),
      ice: server.ice.map((c) =>
        sanitizeVisibleCardWithOptions(c, {
          allowEncounteredIceRunQuote: true,
        }),
      ),
      ...(server.id === "archives" && server.archivesInstalledRoot !== undefined
        ? {
            archivesInstalledRoot: server.archivesInstalledRoot.map((card) =>
              sanitizeArchivesInstalledRootCard(card),
            ),
          }
        : {}),
      root: server.root.map((c) =>
        sanitizeVisibleCardWithOptions(c, {
          allowRunnerAgendaStealCostQuote: true,
          expectedRunnerStealServerId: server.id,
          expectedRunnerStealStateVersion: stateVersion,
        }),
      ),
    })),
  };
}

export function sanitizeCorpTurnCompletionQuote(action: LegalAction) {
  const quote = action.corpTurnCompletionQuote!;
  if (
    action.type !== "end_turn" ||
    action.source !== "game_rule" ||
    action.side !== "corp" ||
    action.timingPoint !== "corp_action.main" ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== action.expiresAtStateVersion
  ) {
    throw new Error("Invalid Corp turn completion quote binding.");
  }
  const payout = quote.payoutOnly;
  if (payout !== undefined && (
    quote.transition !== "runner_turn_start" ||
    !payout || typeof payout.actionId !== "string" || !payout.actionId ||
    payout.actionId === action.actionId ||
    typeof payout.source !== "string" || !payout.source ||
    !Number.isSafeInteger(payout.ability) ||
    !Number.isSafeInteger(payout.counters) || payout.counters <= 0 ||
    !Number.isSafeInteger(payout.creditsPerCounter) || payout.creditsPerCounter <= 0
  )) throw Error("Invalid Corp payout-only exit quote.");
  const binding = {
    ...(payout ? { payoutOnly: {
      actionId: payout.actionId,
      source: payout.source,
      ability: payout.ability,
      counters: payout.counters,
      creditsPerCounter: payout.creditsPerCounter,
    } } : {}),
    actionId: quote.actionId,
    stateVersion: quote.stateVersion,
  };
  if (quote.transition === "engine_continuation")
    return { ...binding, transition: quote.transition };
  if (
    !["corp_discard", "runner_turn_start", "obligation_debt_unpaid"].includes(
      quote.transition,
    ) ||
    !Number.isSafeInteger(quote.creditsPaid) ||
    quote.creditsPaid < 0 ||
    (quote.transition === "obligation_debt_unpaid" && quote.creditsPaid !== 0)
  ) {
    throw new Error("Invalid Corp turn completion quote outcome.");
  }
  return {
    ...binding,
    transition: quote.transition,
    creditsPaid: quote.creditsPaid,
  };
}
