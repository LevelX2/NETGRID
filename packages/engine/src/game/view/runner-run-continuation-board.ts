import type {
  GameState,
  VisibleCard,
  RunnerRunContinuationBoard,
} from "@netgrid/shared";
import {
  maxHandSize,
  runnerMemoryLimit,
} from "../../ability-engine/effective-values";
import { quotePublicServerAgendaStealCost } from "../../ability-engine/steal-cost-modifiers";
import {
  visibleCorpArchives,
  visibleCorpCard,
  visibleOwnCardForViewer,
  visibleFreeNetOrCoreDamagePreventionRemaining,
  counterDisplaysField,
  poxCounterDisplaysForServer,
  agendaCostCounterDisplaysForServer,
  purgeableRunnerVirusCounterDisplaysForServer,
  runDestinationLockCounterDisplaysForServer,
  spyCounterDisplaysForServer,
} from "./card-view";
import { visibleRunnerTraceSupportQuote } from "./visible-runner-trace-support-quote";
import { visibleServerStatuses } from "./server-status-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

export function visibleRunnerRunContinuationBoard(
  state: GameState,
  onlyServerId?: RunnerRunContinuationBoard["servers"][number]["id"],
): RunnerRunContinuationBoard {
  // Compose existing read-only fact owners. The full PlayerView facade also
  // derives offer-dependent Corp facts and must not enter quote generation.
  return {
    own: {
      credits: state.runner.credits,
      rig: [
        ...state.runner.rig.programs,
        ...state.runner.rig.hardware,
        ...state.runner.rig.resources,
      ].map((id) => visibleOwnCardForViewer(state, id, "runner")),
      memoryUsed: state.runner.memoryUsed,
      memoryLimit: runnerMemoryLimit(state),
      maxHandSize: maxHandSize(state, "runner"),
      freeNetOrCoreDamagePreventionRemaining:
        visibleFreeNetOrCoreDamagePreventionRemaining(state),
      runnerTraceSupportQuote: visibleRunnerTraceSupportQuote(state),
    },
    corpCredits: state.corp.credits,
    servers: state.corp.servers
      .filter(({ id }) => onlyServerId === undefined || id === onlyServerId)
      .map((server) => ({
        id: server.id,
        label: server.label,
        runnerAgendaStealCostQuote: {
          stateVersion: state.stateVersion,
          serverId: server.id,
          minimumCreditCost: quotePublicServerAgendaStealCost(state, server.id),
          complete: true,
        },
        statuses: visibleServerStatuses(state, server.id),
        ...counterDisplaysField([
          ...(poxCounterDisplaysForServer(state, server.id) ?? []),
          ...(agendaCostCounterDisplaysForServer(state, server.id) ?? []),
          ...(purgeableRunnerVirusCounterDisplaysForServer(state, server.id) ??
            []),
          ...(runDestinationLockCounterDisplaysForServer(state, server.id) ?? []),
          ...(spyCounterDisplaysForServer(state, server.id) ?? []),
        ]),
        root:
          server.id === "archives"
            ? visibleCorpArchives(state, "runner")
            : server.root.map((id) =>
                visibleCorpCard(state, id, "runner", "root"),
              ),
        ...(server.id === "archives" && server.root.length > 0
          ? {
              archivesInstalledRoot: server.root.map((id) =>
                visibleCorpCard(state, id, "runner", "root"),
              ),
            }
          : {}),
        ice: server.ice.map((id) => {
          const card = visibleCorpCard(state, id, "runner", "ice");
          const quote = visibleEffectiveIceRunQuote(state, id, card);
          if (card.known && card.rezzed && !quote)
            throw Error("runner_run_continuation_ice_quote_missing");
          return { ...card, ...(quote ? { effectiveRunQuote: quote } : {}) };
        }),
      })),
  };
}

/** Authoritative unresolved encounter packet after an additional in-flight
 * subroutine. Reused by prevention and paid trace-source projections. */
export function remainingEncounterIceQuote(
  state: GameState,
  card: VisibleCard,
  additionalResolved?: number,
): VisibleCard {
  const run = state.run;
  if (
    !run ||
    run.encounteredIceId !== card.instanceId ||
    !card.effectiveRunQuote
  )
    return card;
  const resolved = new Set([
    ...run.resolvedSubroutineIndexes,
    ...run.brokenSubroutineIndexes,
    ...(run.ignoredSubroutineIndexes ?? []),
    ...(additionalResolved === undefined ? [] : [additionalResolved]),
  ]);
  return {
    ...card,
    effectiveRunQuote: {
      ...card.effectiveRunQuote,
      subroutines: card.effectiveRunQuote.subroutines.filter(
        (_, index) => !resolved.has(index),
      ),
    },
  };
}
