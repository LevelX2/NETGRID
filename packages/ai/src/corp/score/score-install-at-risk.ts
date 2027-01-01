import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { placementDeadline } from "./score-placement-deadline";
import { readCorpAgendaInstallTiming } from "../../actions/corp-agenda-install-score-horizon";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { isRemoteServerId } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";

/** Quote only the installation. Score retains its negative protection
 * decision. The completed position must expose the actual Runner access. */
export function exposedAgendaInstall(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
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
  const project = projects.find(
    (p) =>
      p.phase === "install_agenda" &&
      p.agendaInstanceId === action.source &&
      p.serverId === site &&
      p.actionIds?.includes(action.actionId) &&
      !p.feasible &&
      !p.sameTurnCloseout &&
      (p.routeAssessment === "corp_score_protection_required" ||
        p.routeAssessment === "corp_last_click_score_install_deferred"),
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
