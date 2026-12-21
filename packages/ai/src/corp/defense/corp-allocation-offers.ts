import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { readScoreInstallTiming } from "../../plans/corp-score-install-timing";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { candidateIsVisibleCorpIceInstall } from "../../runtime/visible-action-facts";
import type { KnownCorpFundedIceInstallRouteProjection } from "../../runtime/corp-funded-score-protection";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import type { corpScoreProtectionInstallRouteScan } from "./corp-score-protection-routes";
import { corpGlobalDefenseInstallRouteAssessment } from "./corp-defense-domain-signals";
import { CORP_DEFENSE_DOMAIN_SIGNAL_FACTS } from "./defense-discovery-support";

type Scan = ReturnType<typeof corpScoreProtectionInstallRouteScan>;
type Projection = KnownCorpFundedIceInstallRouteProjection;

function independentStop(p: Projection) {
  return (
    !p.after.rezSearchIncomplete &&
    p.after.totalSelectedAgendaPointCost === 0 &&
    p.selectedRezCosts.length === 1 &&
    p.selectedRezCosts[0]!.iceInstanceId === p.sourceCardInstanceId
  );
}

function cost(input: AiDecisionInput, p: Projection, fort: string) {
  const action = input.legalActions.find((a) => a.actionId === p.actionId);
  if (
    !action ||
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "ice" ||
    action.source !== p.sourceCardInstanceId ||
    action.payload.serverId !== fort ||
    p.targetServerId !== fort ||
    action.timingPoint !== input.playerView.timingPoint ||
    action.expiresAtStateVersion !== input.playerView.stateVersion
  )
    throw Error("corp_allocation:ice_binding");
  const access = p.after.protection.runnerAccessSuccessProbability;
  return {
    installCredits: p.installCredits,
    installClicks: p.installClicks,
    rezCredits: p.selectedRezCosts.reduce((n, r) => n + r.credits, 0),
    creditsLeft: p.creditsAfterDefense,
    clicksLeft: p.clicksAfterDefense,
    accessAfter: {
      numerator: access.numerator,
      denominator: access.denominator,
    },
  };
}

// Private observation before the first protection request. Query Defense
// directly here: its later portfolio already depends on the chosen project.
// Individual projections do not certify scarcity, priority or a free choice.
export function observeCorpAllocationOffers(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  allocation: CorpCentralDefenseAllocation | undefined,
  scans: readonly { scan: Scan }[],
  observeCenter: (
    actionId: string,
    fort: string,
    route: ReturnType<typeof corpGlobalDefenseInstallRouteAssessment>,
  ) => void,
) {
  const version = input.playerView.stateVersion;
  const scores = scans.flatMap(({ scan }) =>
    scan.productiveRoutes.flatMap(({ project, projection: p }) => {
      if (
        p.effect !== "satisfied" ||
        !p.funded ||
        !p.preservesReserves ||
        !project.agendaInstanceId ||
        !project.serverId ||
        !(
          project.serverId === "new_remote" ||
          isRemoteServerId(project.serverId)
        )
      )
        return [];
      const need = project.protectionNeed;
      if (
        !need ||
        need.observedAtStateVersion !== version ||
        need.parentProjectId !== project.projectId ||
        need.targetServerId !== project.serverId
      )
        throw Error("corp_allocation:project_binding");
      return [
        {
          ice: p.sourceCardInstanceId,
          action: p.actionId,
          independent: independentStop(p),
          project: project.projectId,
          need: need.needId,
          fort: project.serverId,
          facts: {
            ...cost(input, p, project.serverId),
            timing: readScoreInstallTiming(input, project)?.timing ?? null,
            newFort: project.serverId === "new_remote",
            reserveCredits: need.baseline.totalScoreReserveCredits,
            reserveClicks: need.scoreReserve.hardClickReserve,
            advanceClicks:
              project.conversion?.remainingAdvancementClicks ?? null,
            scoreCredits: project.conversion?.remainingScoreCredits ?? null,
            closeout: project.sameTurnCloseout,
          },
        },
      ];
    }),
  );
  const centers = candidates
    .map((candidate) => {
      const ice = candidate.sourceCardInstanceId;
      if (!ice || !candidateIsVisibleCorpIceInstall(input, candidate))
        return null;
      const fort = candidateTargetIds(candidate).find(
        (id) => id === "hq" || id === "rd",
      );
      if (fort !== "hq" && fort !== "rd") return null;
      const binding = { ice, action: candidate.actionId, fort } as const;
      const excluded = (reason: string) => ({
        ...binding,
        reason,
        independent: false,
        facts: null,
      });
      const paired = scores.some((s) => s.ice === ice);
      if (allocation?.status !== "known") {
        observeCenter(candidate.actionId, fort, {
          knowledge: "unknown",
          evidenceCode: "unknown_central",
        });
        return paired ? excluded("unknown_central") : null;
      }
      const risk = allocation.evidence[fort];
      const route = corpGlobalDefenseInstallRouteAssessment(
        input,
        candidate,
        fort,
        allocation,
        CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
      );
      observeCenter(candidate.actionId, fort, route);
      if (!paired) return null;
      if (
        route.knowledge === "unknown" ||
        route.disposition === "effect_missing"
      )
        return excluded(route.evidenceCode);
      const p = route.projection;
      if (p.actionId !== binding.action || p.sourceCardInstanceId !== ice)
        throw Error("corp_allocation:central_binding");
      if (risk.threat === "none") return excluded("no_threat");
      if (
        route.disposition === "funding_only" ||
        !p.funded ||
        !p.preservesReserves
      )
        return excluded("funding");
      if (p.effect === "no_progress") return excluded("no_progress");
      const loss = risk.expectedAgendaLoss;
      return {
        ...binding,
        reason: null,
        independent: independentStop(p),
        facts: {
          ...cost(input, p, fort),
          fort,
          threat: risk.threat,
          depth: risk.installedIceCount,
          multiaccess: risk.isMultiaccess,
          recentRunsOrAccesses: risk.recentRunOrAccessEvents,
          successfulTurns: risk.recentSuccessfulAccessRunnerTurns,
          expectedAgendaLoss: {
            numerator: loss.numerator,
            denominator: loss.denominator,
          },
          effect: p.effect,
        },
      } as const;
    })
    .filter((c) => c !== null);
  return { version, index: input.actionNumber, scores, centers };
}

export type CorpAllocationOffers = ReturnType<
  typeof observeCorpAllocationOffers
>;
