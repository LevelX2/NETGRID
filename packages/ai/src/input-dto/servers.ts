import { type AiPlayerView, type PlayerView } from "@netgrid/shared";
import { readRemotePlacement } from "../corp/scoring-remote/scoring-remote-sites";
import { sanitizeVisibleCardWithOptions } from "./visible-card";
import { sanitizeArchivesInstalledRootCard } from "./archives-installed-root";
import {
  sanitizeCorpAdvancePlanQuote,
  sanitizeRunnerScoringRemoteTrashQuote,
  sanitizeRunnerServerStealCostQuote,
} from "./card-quotes";
import { sanitizeCounterDisplay } from "./counter-display";
import { sanitizeCorpRemoteRezPlanningFields } from "./install-quotes";

function currentRezComposition(
  view: AiPlayerView,
  server: AiPlayerView["servers"][number],
) {
  const proof = server.corpApproachRezComposition;
  const run = view.run;
  if (
    view.side !== "corp" ||
    !proof ||
    !run ||
    view.timingPoint !== "run.approach_ice" ||
    proof.stateVersion !== view.stateVersion ||
    proof.runId !== run.runId ||
    run.phase !== "approach_ice" ||
    run.bypassFirstIceRemaining ||
    run.attackedServerId !== server.id ||
    proof.serverId !== server.id ||
    run.position?.kind !== "ice" ||
    run.position.serverId !== server.id ||
    !Array.isArray(proof.layers) ||
    proof.layers.length < 2 ||
    proof.layers.length !== run.position.iceIndex + 1 ||
    proof.layers.some((layer, i) => {
      const card = server.ice[i];
      if (!layer || !card?.known || card.instanceId !== layer.ice) return true;
      if (card.rezzed) return layer.credits !== null;
      const price = card.effectiveRezCostQuote;
      return (
        !price?.complete ||
        price.costKind !== "fixed" ||
        price.expiresAtStateVersion !== view.stateVersion ||
        price.finalCredits !== layer.credits ||
        !Number.isSafeInteger(layer.credits) ||
        layer.credits < 0
      );
    })
  )
    return {};
  const { stateVersion, runId, serverId, layers } = proof;
  return {
    corpApproachRezComposition: {
      stateVersion,
      runId,
      serverId,
      layers: layers.map(({ ice, credits }) => ({ ice, credits })),
    },
  };
}

function placementFields(
  view: AiPlayerView,
  server: AiPlayerView["servers"][number],
) {
  const corpAgendaRootPlacement = readRemotePlacement(view, server);
  return corpAgendaRootPlacement ? { corpAgendaRootPlacement } : {};
}

export function sanitizeServers(view: AiPlayerView): PlayerView["servers"] {
  return view.servers.map((server) => ({
    id: server.id,
    label: server.label,
    ...currentRezComposition(view, server),
    ...(view.side === "corp"
      ? sanitizeCorpRemoteRezPlanningFields(server, view.stateVersion)
      : {}),
    ...placementFields(view, server),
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
      sanitizeRootCard(card, server.id, view.side, view.stateVersion, view.own.corpCreditGainDebt ?? 0),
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

export function sanitizeRootCard(
  card: PlayerView["servers"][number]["root"][number],
  serverId: PlayerView["servers"][number]["id"],
  side: PlayerView["side"],
  stateVersion: number,
  creditGainDebt: number,
) {
  return sanitizeVisibleCardWithOptions(card, {
    allowRunnerAgendaStealCostQuote: side === "runner",
    expectedRunnerStealServerId: serverId,
    expectedRunnerStealStateVersion: stateVersion,
    allowCorpScoreContinuationQuote:
      serverId !== "archives" &&
      side === "corp" &&
      card.known &&
      card.owner === "corp" &&
      card.controller === "corp" &&
      card.type === "agenda",
    expectedCorpScoreServerId: serverId,
    expectedCorpScoreStateVersion: stateVersion,
    expectedCorpCreditGainDebt: creditGainDebt,
    allowCorpCounterBankPreparationQuote:
      serverId !== "archives" &&
      side === "corp" &&
      card.known &&
      card.owner === "corp" &&
      card.controller === "corp",
    expectedCorpCounterBankLocation: "installed_root",
    expectedCorpCounterBankServerId: serverId,
    expectedCorpCounterBankStateVersion: stateVersion,
  });
}
