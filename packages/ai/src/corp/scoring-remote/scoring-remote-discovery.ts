import { isRemoteServerId } from "@netgrid/shared";
import { type AiDecisionInput } from "@netgrid/shared";
import { decisionDerivedValue } from "../../decision-derived-cache";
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
      // Hand offers are mutually exclusive. Only the installed source occupies a site.
      ambush.phase !== "install" &&
      ambush.serverId &&
      ambush.serverId !== "new_remote" &&
      input.playerView.servers.some(
        (s) =>
          s.id === ambush.serverId &&
          s.root.some((c) => c.instanceId === ambush.sourceInstanceId),
      )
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
  // Alternate planning contexts on the same input share the visible board.
  // A projected board has its own input, even at the same state version.
  const facts = decisionDerivedValue(
    input,
    buildCorpScoringRemoteDiscovery,
    () => ({
      runnerBudget: undefined as
        | ReturnType<typeof runnerRunPathCreditBudgetWithVisiblePools>
        | undefined,
      assessments: new Map<
        string,
        ReturnType<typeof assessCorpRemoteMaturityFromVisibleServer>
      >(),
    }),
  );
  return buildCorpScoringRemoteProjectSignals({
    input,
    ...(previous ? { previous } : {}),
    scoreProjects,
    remoteOccupancyClaims,
    ...(alternativeSite ? { alternativeSite } : {}),
    ...(earlyFort ? { earlyFort } : {}),
    ...(observeSites ? { observeSites } : {}),
    assessMaturityForServer: (serverId, targetBand) => {
      const key = `${serverId}:${targetBand}:${availableRemoteRezCredits}`;
      const known = facts.assessments.get(key);
      if (known) return known;
      const server =
        serverId === "new_remote"
          ? { ice: [], root: [] }
          : playerView.servers.find(
              (entry) => entry.id === serverId && isRemoteServerId(entry.id),
            );
      if (!server) return undefined;

      const runnerRig = playerView.opponent.rig ?? [];
      facts.runnerBudget ??= runnerRunPathCreditBudgetWithVisiblePools(
        playerView.opponent.credits,
        runnerRig,
      );
      const { traceRulesProfile } = playerView;
      const maturity = assessCorpRemoteMaturityFromVisibleServer({
        observedAtStateVersion: playerView.stateVersion,
        targetServerId: serverId,
        targetBand,
        serverIce: server.ice,
        serverRoot: server.root,
        ...("corpRemoteRezPlanning" in server && server.corpRemoteRezPlanning
          ? { rezPlanning: server.corpRemoteRezPlanning }
          : {}),
        runnerRig,
        runnerCreditBudget: facts.runnerBudget,
        availableCorpRezCredits: availableRemoteRezCredits,
        visibleCorpBidCapacity: playerView.own.credits,
        ...(traceRulesProfile !== undefined ? { traceRulesProfile } : {}),
      });
      facts.assessments.set(key, maturity);
      return maturity;
    },
  });
}
