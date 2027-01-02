import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { placementDeadline } from "./score-placement-deadline";
import { readCorpAgendaInstallTiming } from "../../actions/corp-agenda-install-score-horizon";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { isRemoteServerId } from "@netgrid/shared";
import type { CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import { readCorpAgendaInstallRiskProjection } from "../defense/agenda-install-risk-projection";

// The public install quote cannot select a discard. Maestro can ask its
// private forecast to resolve the actual hand at the end of this line.
// This never certifies protection or gives an unfinished line a price.
function pendingDiscard(input: AiDecisionInput, action: LegalAction) {
  const projection = readCorpAgendaInstallRiskProjection(input, action);
  if (!projection.complete || "installation" in projection || projection.runnerWindow.complete) return false;
  const hand = projection.projectedView.own;
  return (
    projection.runnerWindow.reason === "pending_resolution" &&
    hand.gripOrHq.length > hand.maxHandSize
  );
}

/** Quote only the installation. Score retains its negative protection
 * decision. The completed position must expose the actual Runner access. */
export function exposedAgendaInstall(
  input: AiDecisionInput,
  domain: Pick<CorpCorePlanDomain, "scoreProjects" | "deferredInstallSites">,
  action: LegalAction,
) {
  const site = action.payload?.serverId;
  if (
    input.profileId !== "corp-maestro-v0.1-hard" ||
    action.type !== "install_card" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    typeof site !== "string" ||
    (site !== "new_remote" && !isRemoteServerId(site)) ||
    !input.legalActions.includes(action) ||
    !input.playerView.own.gripOrHq.some(
      (c) => c.instanceId === action.source && c.known && c.type === "agenda",
    )
  )
    return;
  const projects =
    site === "new_remote" && domain.deferredInstallSites
      ? [...domain.scoreProjects, ...domain.deferredInstallSites]
      : domain.scoreProjects;
  const project = projects.find(
    (p) =>
      p.phase === "install_agenda" &&
      p.agendaInstanceId === action.source &&
      p.serverId === site &&
      p.actionIds?.includes(action.actionId) &&
      !p.feasible &&
      !p.sameTurnCloseout &&
      (p.routeAssessment === "corp_score_protection_required" ||
        p.routeAssessment === "corp_last_click_score_install_deferred" ||
        (p.routeAssessment === "corp_score_protection_assessment_unknown" &&
          p.protectionNeed?.agendaInstallProtection?.actionId ===
            action.actionId &&
          pendingDiscard(input, action))),
  );
  if (!project?.conversion) return;
  const hand = input.playerView.own.gripOrHq;
  const agenda = hand.find((c) => c.instanceId === action.source)!;
  const timing = readCorpAgendaInstallTiming(input, action);
  const schedule =
    timing &&
    placementDeadline(
      input,
      agenda,
      hand,
      timing.advancementRequirement,
      actionClickCost(action),
      input.playerView.own.credits - actionCreditCost(action),
      input.playerView.own.clicks,
    );
  return {
    ...(schedule ? { schedule } : {}),
    protected: false as const,
    points: project.agendaPoints,
    requires: project.conversion.remainingAdvancementClicks,
    developmentCredits: project.conversion.remainingScoreCredits,
    reason: project.routeAssessment,
  };
}
