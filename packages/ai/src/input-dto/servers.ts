import { type AiPlayerView, isRemoteServerId, type PlayerView } from "@netgrid/shared";
import { sanitizeVisibleCardWithOptions } from "./visible-card";
import { sanitizeArchivesInstalledRootCard } from "./archives-installed-root";
import {
  sanitizeCorpAdvancePlanQuote,
  sanitizeRunnerScoringRemoteTrashQuote,
  sanitizeRunnerServerStealCostQuote,
} from "./card-quotes";
import { sanitizeCounterDisplay } from "./counter-display";
import { sanitizeCorpRemoteRezPlanningFields } from "./install-quotes";

function currentRezPair(
  view: AiPlayerView,
  server: AiPlayerView["servers"][number],
) {
  const pair = server.corpApproachRezPair;
  const run = view.run;
  if (
    view.side !== "corp" ||
    !pair ||
    !run ||
    view.timingPoint !== "run.approach_ice" ||
    pair.stateVersion !== view.stateVersion ||
    pair.runId !== run.runId ||
    run.phase !== "approach_ice" ||
    run.bypassFirstIceRemaining ||
    run.attackedServerId !== server.id ||
    pair.serverId !== server.id ||
    run.position?.serverId !== server.id ||
    server.ice.length < 2 ||
    run.position?.kind !== "ice" ||
    run.position.iceIndex !== server.ice.length - 1 ||
    pair.outer !== server.ice.at(-1)?.instanceId ||
    pair.inner !== server.ice.at(-2)?.instanceId ||
    !Number.isSafeInteger(pair.outerCredits) ||
    pair.outerCredits < 0 ||
    !Number.isSafeInteger(pair.innerCredits) ||
    pair.innerCredits < 0
  )
    return {};
  const {
    stateVersion,
    runId,
    serverId,
    inner,
    outer,
    innerCredits,
    outerCredits,
  } = pair;
  return {
    corpApproachRezPair: {
      stateVersion,
      runId,
      serverId,
      inner,
      outer,
      innerCredits,
      outerCredits,
    },
  };
}

export function sanitizeServers(view: AiPlayerView): PlayerView["servers"] {
  return view.servers.map((server) => ({
    id: server.id,
    label: server.label,
    ...(server.corpApproachRezPair ? currentRezPair(view, server) : {}),
    ...(view.side === "corp"
      ? sanitizeCorpRemoteRezPlanningFields(server, view.stateVersion)
      : {}),
    ...(view.side === "corp" &&
    isRemoteServerId(server.id) &&
    server.corpAgendaRootPlacement?.serverId === server.id &&
    server.corpAgendaRootPlacement.stateVersion === view.stateVersion &&
    typeof server.corpAgendaRootPlacement.canReceiveAgenda === "boolean"
      ? {
          corpAgendaRootPlacement: {
            serverId: server.id,
            stateVersion: view.stateVersion,
            canReceiveAgenda: server.corpAgendaRootPlacement.canReceiveAgenda,
          },
        }
      : {}),
    ...(view.side === "corp" &&
    server.id === "archives" &&
    Array.isArray(server.corpArchivesFixedRezComposition?.iceOrder) &&
    (server.corpArchivesFixedRezComposition.rezCreditCeiling === undefined ||
      Number.isSafeInteger(
        server.corpArchivesFixedRezComposition.rezCreditCeiling,
      ))
      ? {
          corpArchivesFixedRezComposition: {
            stateVersion: server.corpArchivesFixedRezComposition.stateVersion,
            iceOrder: [...server.corpArchivesFixedRezComposition.iceOrder],
            ...(server.corpArchivesFixedRezComposition.rezCreditCeiling !==
            undefined
              ? {
                  rezCreditCeiling:
                    server.corpArchivesFixedRezComposition.rezCreditCeiling,
                }
              : {}),
          },
        }
      : {}),
    ...(view.side === "corp" && server.corpAdvancePlanQuote
      ? {
          corpAdvancePlanQuote: sanitizeCorpAdvancePlanQuote(
            server.corpAdvancePlanQuote,
            server.id,
            view.stateVersion,
          ),
        }
      : {}),
    ...(view.side === "runner" && server.runnerScoringRemoteTrashQuote
      ? {
          runnerScoringRemoteTrashQuote: sanitizeRunnerScoringRemoteTrashQuote(
            server.runnerScoringRemoteTrashQuote,
            server,
            view.stateVersion,
          ),
        }
      : {}),
    ...(view.side === "runner" && server.runnerAgendaStealCostQuote
      ? {
          runnerAgendaStealCostQuote: sanitizeRunnerServerStealCostQuote(
            server.runnerAgendaStealCostQuote,
            server.id,
            view.stateVersion,
          ),
        }
      : {}),
    ice: server.ice.map((card) =>
      sanitizeVisibleCardWithOptions(card, {
        allowCorpDiscardHqStrength:
          view.side === "corp" &&
          view.timingPoint === "corp_discard.select_cards" &&
          server.id === "hq" &&
          card.owner === "corp" &&
          card.controller === "corp",
        allowRunnerKnownIceRezQuotes:
          view.side === "runner" &&
          card.runnerKnownIceRezQuotes === true &&
          card.known &&
          card.owner === "corp" &&
          card.controller === "corp" &&
          card.type === "ice" &&
          card.rezzed === false,
        allowCorpRezCostQuote:
          view.side === "corp" &&
          card.known &&
          card.owner === "corp" &&
          card.controller === "corp" &&
          card.type === "ice",
        allowCorpPostRezRunQuote:
          view.side === "corp" &&
          card.known &&
          card.owner === "corp" &&
          card.controller === "corp" &&
          card.type === "ice" &&
          card.rezzed === false,
        expectedCorpRezServerId: server.id,
        expectedCorpRezStateVersion: view.stateVersion,
      }),
    ),
    root: server.root.map((card) =>
      sanitizeVisibleCardWithOptions(card, {
        allowRunnerAgendaStealCostQuote: view.side === "runner",
        expectedRunnerStealServerId: server.id,
        expectedRunnerStealStateVersion: view.stateVersion,
        allowCorpScoreContinuationQuote:
          server.id !== "archives" &&
          view.side === "corp" &&
          card.known &&
          card.owner === "corp" &&
          card.controller === "corp" &&
          card.type === "agenda",
        expectedCorpScoreServerId: server.id,
        expectedCorpScoreStateVersion: view.stateVersion,
        expectedCorpCreditGainDebt: view.own.corpCreditGainDebt ?? 0,
        allowCorpCounterBankPreparationQuote:
          server.id !== "archives" &&
          view.side === "corp" &&
          card.known &&
          card.owner === "corp" &&
          card.controller === "corp",
        expectedCorpCounterBankLocation: "installed_root",
        expectedCorpCounterBankServerId: server.id,
        expectedCorpCounterBankStateVersion: view.stateVersion,
      }),
    ),
    ...(server.id === "archives" && server.archivesInstalledRoot !== undefined
      ? {
          archivesInstalledRoot: server.archivesInstalledRoot.map((card) =>
            sanitizeArchivesInstalledRootCard(card, {
              allowCorpCounterBankPreparationQuote:
                view.side === "corp" &&
                card.known &&
                card.owner === "corp" &&
                card.controller === "corp",
              expectedCorpCounterBankLocation: "installed_root",
              expectedCorpCounterBankServerId: server.id,
              expectedCorpCounterBankStateVersion: view.stateVersion,
            }),
          ),
        }
      : {}),
    ...(server.counterDisplays
      ? {
          counterDisplays: server.counterDisplays.map(sanitizeCounterDisplay),
        }
      : {}),
    ...(server.statuses
      ? { statuses: server.statuses.map((status) => ({ ...status })) }
      : {}),
  }));
}
