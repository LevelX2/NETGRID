import { buildAiDecisionInput, chooseCorpAction } from "@netgrid/ai";
import {
  applyAction,
  applyRandomizedIceInstallSelection,
  applyRandomizedTraceBidSelection,
  applyRandomizedTurnPlanSelection,
  createGame,
  getLegalActions,
  getPlayerView,
  playerRuleQueries,
} from "@netgrid/engine";
import type { EngineResult, GameState, PlayerAction } from "@netgrid/shared";
import { pathToFileURL } from "node:url";
import { isMainThread, workerData } from "node:worker_threads";
import { AI_DECISION_WORKER_ROLE, runAiDecisionWorker } from "./ai-decision-worker";
import { resolveDeckSetup } from "./deck-setup";
import { startNetgridServer } from "./http-server";

export * from "./http-server";
export * from "./account-password";
export * from "./account-decks";
export * from "./account-match-start-preferences";
export * from "./account-session";
export * from "./connection-audit";
export * from "./card-image-maintenance";
export * from "./internet-hardening";
export * from "./moderation-rbac";
export * from "./multiplayer";
export * from "./storage-sqlite";

export type LocalDemoMatch = {
  state: GameState;
  runnerView: ReturnType<typeof getPlayerView>;
  corpView: ReturnType<typeof getPlayerView>;
};

const LOCAL_DEMO_DECK_SETUP = resolveDeckSetup();

export function createLocalDemoMatch(seed = "local-demo"): LocalDemoMatch {
  const state = createGame({
    seed,
    matchId: "local-demo-match",
    runnerDeck: LOCAL_DEMO_DECK_SETUP.runnerDeck,
    corpDeck: LOCAL_DEMO_DECK_SETUP.corpDeck,
    runnerDeckMetadata: LOCAL_DEMO_DECK_SETUP.runnerSnapshot.publicMetadata,
    corpDeckMetadata: LOCAL_DEMO_DECK_SETUP.corpSnapshot.publicMetadata,
  });
  return views(state);
}

export function submitLocalAction(
  state: GameState,
  action: PlayerAction,
): EngineResult {
  return applyAction(state, action);
}

export function runCorpAiStep(state: GameState): EngineResult | null {
  const legalActions = getLegalActions(state, "corp");
  if (legalActions.length === 0) return null;
  const decision = chooseCorpAction(
    buildAiDecisionInput(state, "corp", {
      difficulty: "easy",
      ownDeckSnapshot: LOCAL_DEMO_DECK_SETUP.corpSnapshot,
      expectedDeckSnapshot: {
        deckSnapshotId: LOCAL_DEMO_DECK_SETUP.corpSnapshot.deckSnapshotId,
        cardPoolSnapshotId:
          state.deckMetadata?.corp.cardPoolSnapshotId ??
          LOCAL_DEMO_DECK_SETUP.corpSnapshot.cardPoolSnapshotId,
        formatProfileId:
          state.deckMetadata?.corp.formatProfileId ??
          LOCAL_DEMO_DECK_SETUP.corpSnapshot.formatProfileId,
        deckHash:
          state.deckMetadata?.corp.deckHash ??
          LOCAL_DEMO_DECK_SETUP.corpSnapshot.deckHash,
      },
    }),
    playerRuleQueries(state, "corp"),
  );
  if (decision.engineCommand && decision.engineCommand.quote.side !== "corp")
    return {
      ok: false,
      state,
      error: { code: "ERR_WRONG_SIDE", message: "Diese Auswahl gehört zur Runner-Seite." },
    };
  switch (decision.selectionKind) {
    case "engine_randomized_ice_install_selection":
      return applyRandomizedIceInstallSelection(state, decision.engineCommand);
    case "engine_randomized_trace_bid_selection":
      return applyRandomizedTraceBidSelection(state, decision.engineCommand);
    case "engine_randomized_turn_plan_selection":
      return applyRandomizedTurnPlanSelection(state, decision.engineCommand);
  }
  if (!decision.actionId) return null;
  return applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId,
    ...(decision.selectedChoices ? { selectedChoices: decision.selectedChoices } : {}),
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `ai-${state.stateVersion}`,
  });
}

function views(state: GameState): LocalDemoMatch {
  return {
    state,
    runnerView: getPlayerView(state, "runner"),
    corpView: getPlayerView(state, "corp"),
  };
}

if (!isMainThread && workerData === AI_DECISION_WORKER_ROLE) {
  runAiDecisionWorker();
} else if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const started = await startNetgridServer();
  console.log(`NETGRID multiplayer server listening on ${started.url}`);
  if (started.bindUrl !== started.url)
    console.log(`NETGRID bind address ${started.bindUrl}`);
  let shuttingDown = false;
  const shutdown = async (reason: "launcher" | "sigint" | "sigterm") => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`NETGRID multiplayer server stopping (${reason})`);
    try {
      await started.close();
      process.exitCode = 0;
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "server_stop_failed",
          reason,
          errorType: error instanceof Error ? error.name : "unknown",
        }),
      );
      process.exitCode = 1;
    } finally {
      process.stdin.pause();
    }
  };
  process.once("SIGINT", () => void shutdown("sigint"));
  process.once("SIGTERM", () => void shutdown("sigterm"));
  if (process.env.NETGRID_LAUNCHER_CONTROL === "stdio") {
    process.stdin.setEncoding("utf8");
    let launcherInput = "";
    process.stdin.on("data", (chunk: string) => {
      launcherInput += chunk;
      const lines = launcherInput.split(/\r?\n/);
      launcherInput = lines.pop() ?? "";
      if (lines.some((line) => line === "shutdown"))
        void shutdown("launcher");
    });
    process.stdin.resume();
  }
}
