import { corpScoreProtectionIsSatisfied } from "../corp/score/score-protection-needs";
import type { AiDecisionInput } from "@netgrid/shared";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";

// Bind the exact agenda and site. The scorer receives just the price and
// the Engine horizon, never the action, plan, identity or future draws.
export function readScoreInstallTiming(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
) {
  if (
    project.phase !== "install_agenda" ||
    !project.agendaInstanceId ||
    !project.serverId
  )
    return;
  const installs = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === project.agendaInstanceId &&
      a.payload?.serverId === project.serverId &&
      project.actionIds?.includes(a.actionId),
  );
  if (installs.length !== 1) return;
  const install = installs[0]!;
  const h = readCorpAgendaInstallTiming(input, install);
  if (!h) return;
  return {
    agenda: project.agendaInstanceId,
    install: install.actionId,
    timing: {
      agendaClicks: actionClickCost(install),
      agendaCredits: actionCreditCost(install),
      advancesRequired: h.advancementRequirement,
      maximumNow: h.maximumCurrentTurnAdvances,
      guaranteedNext: h.nextCorpTurnFlexibleClicks,
    },
  };
}

// Use the actual beneficiary's score reserve, including the conditional
// balance and the exact installed protection. A staged ICE promises only
// the install. Charge no speculative rez or future income against it.
export function protectedScoreWindowBeforeStaging(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  actionId: string,
  staging: { installClicks: number; installCredits: number },
) {
  const need = project.protectionNeed;
  const entry = need?.agendaInstallProtection;
  const quote = entry?.assessment;
  if (
    !project.feasible ||
    project.terminalScore ||
    !need ||
    entry?.actionId !== actionId ||
    quote?.knowledge !== "known" ||
    quote.rezSearchIncomplete ||
    quote.protection.runnerAccessSuccessProbability.numerator !== 0 ||
    !corpScoreProtectionIsSatisfied(input, project)
  )
    return;
  const horizon = readScoreInstallTiming(input, project);
  if (!horizon || horizon.install !== actionId) return;
  const floor = need.scoreReserve.creditBreakdown.find(
    (part) => part.reserveId === "post_score_floor:" + horizon.agenda,
  )?.credits;
  if (!floor || floor <= 0) return;
  const { own } = input.playerView;
  const t = horizon.timing;
  const required =
    t.agendaCredits +
    quote.totalScoreReserveCredits +
    quote.totalSelectedRezCost;
  const clicks = own.clicks - staging.installClicks - t.agendaClicks;
  const afterInstall = own.credits - staging.installCredits;
  // The immediate switch would use every remaining standard action through
  // next turn. No spare click to repair the lost reserve in that window.
  if (
    clicks < 0 ||
    clicks + t.guaranteedNext !== t.advancesRequired ||
    t.maximumNow + t.guaranteedNext < t.advancesRequired ||
    required > own.credits ||
    afterInstall >= required
  )
    return;
  return {
    fundedProject: project.projectId,
    fundedNeed: need.needId,
    floor,
    required,
    afterInstall,
    shortfall: required - afterInstall,
  };
}
