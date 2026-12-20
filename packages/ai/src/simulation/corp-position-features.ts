import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import { reconstructBeliefState } from "../belief-state";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";

// Only these numeric inputs can leave the projection. No IDs, actions or labels.
const fields = {
  turnSerial: "count",
  clicks: "count",
  corpCredits: "count",
  installRezOnlyCredits: "count",
  runnerCredits: "count",
  corpPoints: "points",
  runnerPoints: "points",
  hqCards: "count",
  hqAgendas: "count",
  hqIce: "count",
  hqOperations: "count",
  rdCards: "count",
  remoteForts: "count",
  installedAgendas: "count",
  ice: "count",
  rezzedIce: "count",
  runnerHandSize: "count",
  runnerTags: "count",
  visibleRigCards: "count",
  visibleBreakers: "count",
  runnerRunStarts: "count",
  runnerEventPlays: "count",
  runnerInstalls: "count",
  centralPressureEvents: "count",
  remotePressureEvents: "count",
  installedCardsKnownToRunner: "count",
  hqPressure: "score",
  rdPressure: "score",
  remotePressure: "score",
  remoteEventShare: "optionalShare",
} as const;

export type CorpPositionFeatures = {
  [K in keyof typeof fields]: (typeof fields)[K] extends "optionalShare"
    ? number | null
    : number;
};

export function validateCorpPositionFeatures(
  features: CorpPositionFeatures,
): void {
  if (Object.keys(features).some((key) => !Object.hasOwn(fields, key))) {
    throw new Error("corp_position:unexpected_feature");
  }
  for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
    const kind = fields[key];
    const value = features[key];
    if (kind === "optionalShare" && value === null) continue;
    if (
      !Object.hasOwn(features, key) ||
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      (kind !== "points" && value < 0) ||
      (kind === "count" || kind === "points"
        ? !Number.isSafeInteger(value)
        : value > 1)
    )
      throw new Error(`corp_position:invalid_feature:${key}`);
  }
  if (features.installRezOnlyCredits > features.corpCredits) {
    throw new Error("corp_position:invalid_credit_breakdown");
  }
}

export function projectCorpPosition(
  input: AiDecisionInput,
): CorpPositionFeatures {
  const view = input.playerView;
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.phase !== "corp_action_phase" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice
  ) {
    throw new Error("corp_position:wrong_window");
  }
  const { own, opponent, turnSerial, servers } = view;
  if (
    turnSerial === undefined ||
    !Array.isArray(opponent.rig) ||
    !Array.isArray(own.gripOrHq) ||
    !Array.isArray(servers) ||
    own.gripOrHq.some((card) => !card.known || !card.type)
  ) {
    throw new Error("corp_position:incomplete_view");
  }
  const belief = reconstructBeliefState(input);
  const model = belief.corpOpponentModel;
  if (!model) throw new Error("corp_position:missing_corp_belief");
  const history = model.runnerAggressionMemory;
  const runnerEvents = belief.eventClassifications.filter(
    (event) => event.actor === "runner",
  );
  const ice = servers.flatMap((server) => server.ice);
  const features: CorpPositionFeatures = {
    turnSerial,
    clicks: own.clicks,
    corpCredits: own.credits,
    // By the PlayerView contract absence means zero. This amount is included in credits.
    installRezOnlyCredits: own.installRezOnlyCredits ?? 0,
    runnerCredits: opponent.credits,
    corpPoints: own.agendaPoints,
    runnerPoints: opponent.agendaPoints,
    hqCards: own.gripOrHq.length,
    hqAgendas: own.gripOrHq.filter((card) => card.type === "agenda").length,
    hqIce: own.gripOrHq.filter((card) => card.type === "ice").length,
    hqOperations: own.gripOrHq.filter((card) => card.type === "operation")
      .length,
    rdCards: own.stackOrRdCount,
    remoteForts: servers.filter((server) => isRemoteServerId(server.id)).length,
    installedAgendas: servers
      .flatMap(visibleInstalledRoot)
      .filter((card) => card.type === "agenda").length,
    ice: ice.length,
    rezzedIce: ice.filter((card) => card.rezzed).length,
    runnerHandSize: opponent.handCount,
    runnerTags: opponent.tags,
    visibleRigCards: opponent.rig.filter((card) => card.known).length,
    visibleBreakers: model.breakerAvailabilityEstimate.installedBreakers,
    runnerRunStarts: runnerEvents.filter(
      (event) => event.actionType === "start_run",
    ).length,
    runnerEventPlays: runnerEvents.filter(
      (event) => event.actionType === "play_event",
    ).length,
    runnerInstalls: runnerEvents.filter(
      (event) => event.actionType === "install_card",
    ).length,
    centralPressureEvents: history.centralRuns,
    remotePressureEvents: history.remoteRuns,
    installedCardsKnownToRunner: model.runnerKnownCorpCardMemory.length,
    hqPressure: model.runnerThreatModel.hqPressure,
    rdPressure: model.runnerThreatModel.rndPressure,
    remotePressure: model.runnerThreatModel.remotePressure,
    // The existing model counts both starts and accesses, not distinct runs.
    remoteEventShare:
      history.runEvents === 0 ? null : model.remoteContestProbability,
  };
  validateCorpPositionFeatures(features);
  return features;
}
