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
