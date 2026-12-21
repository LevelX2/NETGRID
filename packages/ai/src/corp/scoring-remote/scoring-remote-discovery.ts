import { isRemoteServerId } from "@netgrid/shared";
import { type AiDecisionInput } from "@netgrid/shared";
import { type CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { type CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { assessCorpRemoteMaturityFromVisibleServer } from "../../runtime/corp-remote-maturity-assessment";
import { runnerRunPathCreditBudgetWithVisiblePools } from "../../visible-run-analysis";
import { buildCorpScoringRemoteProjectSignals } from "./scoring-remote-signals";
import { type CorpRemoteOccupancyClaim } from "./scoring-remote-types";
export function buildCorpScoringRemoteDiscovery({
  input,
  previous,
  scoreProjects,
  ambushes,
  availableRemoteRezCredits,
  alternativeSite,
  earlyFort,
  observeSites,
}: {
  alternativeSite?: string;
  earlyFort?: true;
  observeSites?: (
    value: import("./scoring-remote-types").CorpRemoteSiteObservation,
  ) => void;
  input: AiDecisionInput;
  previous: ResidentPlanPortfolio | undefined;
  scoreProjects: readonly CorpScoreProjectSignal[];
  ambushes: CorpPlanDomain["ambushes"];
  availableRemoteRezCredits: number;
}): CorpCorePlanDomain["remoteProjects"] {
  const remoteOccupancyClaims: CorpRemoteOccupancyClaim[] = [
    ...scoreProjects.flatMap((project) =>
      project.feasible && project.serverId && project.serverId !== "new_remote"
        ? [
            {
              serverId: project.serverId,
              owner: "score" as const,
              ownerId: project.projectId,
            },
          ]
        : [],
    ),
    ...ambushes.flatMap((ambush) =>
      ambush.serverId && ambush.serverId !== "new_remote"
        ? [
            {
              serverId: ambush.serverId,
              owner: "ambush" as const,
              ownerId: ambush.ambushId,
            },
          ]
        : [],
    ),
  ];
  const { playerView } = input;
  return buildCorpScoringRemoteProjectSignals({
    input,
    ...(previous ? { previous } : {}),
    scoreProjects,
    remoteOccupancyClaims,
    ...(alternativeSite ? { alternativeSite } : {}),
    ...(earlyFort ? { earlyFort } : {}),
    ...(observeSites ? { observeSites } : {}),
    assessMaturityForServer: (serverId, targetBand) => {
      const server =
        serverId === "new_remote"
          ? { ice: [], root: [] }
          : playerView.servers.find(
              (entry) => entry.id === serverId && isRemoteServerId(entry.id),
            );
      if (!server) return undefined;

      const runnerRig = playerView.opponent.rig ?? [];
      const runnerCreditBudget = runnerRunPathCreditBudgetWithVisiblePools(
        playerView.opponent.credits,
        runnerRig,
      );
      const { traceRulesProfile } = playerView;
      return assessCorpRemoteMaturityFromVisibleServer({
        observedAtStateVersion: playerView.stateVersion,
        targetServerId: serverId,
        targetBand,
        serverIce: server.ice,
        serverRoot: server.root,
        ...("corpRemoteRezPlanning" in server && server.corpRemoteRezPlanning
          ? { rezPlanning: server.corpRemoteRezPlanning }
          : {}),
        runnerRig,
        runnerCreditBudget,
        availableCorpRezCredits: availableRemoteRezCredits,
        visibleCorpBidCapacity: playerView.own.credits,
        ...(traceRulesProfile !== undefined ? { traceRulesProfile } : {}),
      });
    },
  });
}
