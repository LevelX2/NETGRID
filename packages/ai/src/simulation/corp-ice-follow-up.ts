import type { CorpTurnForecast } from "@netgrid/engine";
import {
  isRemoteServerId,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import type { CorpIceFollowUp } from "../plans/corp-protection-order";
import { protectedInTime } from "./corp-agenda-last-click";
import { fixedIncome } from "./corp-funding-paths";
import {
  assessDrawWindow,
  remainingAgendaInHq,
  type DrawProject,
} from "./corp-draw-runner-window";
import type { IcePreview } from "./corp-ice-destination";

export type LastClickPrice = {
  income: "gain_credit" | "play_operation";
  gain: number;
  keep: number;
  install: number;
  margin: number;
};

// Compare only a new, directly selected income action against the actual
// offer behind the installed ICE. Neither price comes from the earlier turn line.
export function compareIceFollowUp(
  input: AiDecisionInput,
  forecast: CorpTurnForecast,
  preview: IcePreview,
  agenda: LegalAction,
  maximum: DrawProject["maximum"],
  record: (price: LastClickPrice) => void,
): CorpIceFollowUp | undefined {
  const v = input.playerView,
    site = agenda.payload?.serverId;
  if (
    v.own.clicks !== 1 ||
    v.own.installRezOnlyCredits ||
    v.own.corpEndTurnCreditObligation?.creditsDue ||
    agenda.type !== "install_card" ||
    agenda.payload?.placement !== "root" ||
    typeof site !== "string" ||
    !isRemoteServerId(site) ||
    !v.servers.some((s) => s.id === site) ||
    !v.own.gripOrHq.some(
      (c) => c.instanceId === agenda.source && c.type === "agenda",
    )
  )
    return;
  if (forecast.version !== v.stateVersion)
    throw Error("corp_ice_destination:follow_up_version");
  const probe: import("../plans/corp-agenda-probe").CorpAgendaProbe = {
    strategy: {},
  };
  const decision = preview(probe);
  const plan = probe.resolution,
    binding = probe.strategy?.binding;
  if (
    !binding ||
    plan?.kind !== "plan" ||
    plan.continuation ||
    probe.retained ||
    decision.selectionKind !== "direct" ||
    decision.actionId !== plan.actionId ||
    plan.stateVersion !== v.stateVersion
  )
    return;
  const income = input.legalActions.find((a) => a.actionId === plan.actionId);
  if (
    !income ||
    (income.type !== "gain_credit" && income.type !== "play_operation") ||
    (income.type === "play_operation" &&
      !v.own.gripOrHq.some(
        (c) => c.instanceId === income.source && fixedIncome(c),
      ))
  )
    return;
  const saved = forecast.start(income.actionId),
    installed = forecast.start(agenda.actionId);
  if (
    !saved.known ||
    !installed.known ||
    saved.terminal ||
    installed.terminal ||
    saved.view.own.clicks !== 0 ||
    installed.view.own.clicks !== 0 ||
    saved.view.own.credits <= v.own.credits
  )
    return;
  const project: DrawProject = {
    input,
    agenda: agenda.source,
    target: site,
    maximum,
  };
  const money = remainingAgendaInHq(project, saved.runnerWindow, 0).linear;
  const fort = assessDrawWindow(project, installed.runnerWindow, 0);
  if (
    money.status !== "known" ||
    fort.status === "open" ||
    fort.linear.status !== "known" ||
    money.reserve !== fort.linear.reserve ||
    fort.scoring.status !== "known" ||
    !protectedInTime({ price: fort.linear, protection: fort.scoring }, maximum)
  )
    return;
  const margin = fort.linear.total - money.total;
  if (!Number.isFinite(margin))
    throw Error("corp_ice_destination:invalid_follow_up_price");
  record({
    income: income.type,
    gain: saved.view.own.credits - v.own.credits,
    keep: money.total,
    install: fort.linear.total,
    margin,
  });
  if (
    margin <= 0 ||
    fort.linear.attack.maximum > money.attack.maximum ||
    fort.linear.attack.exposure > money.attack.exposure ||
    (fort.linear.attack.terminal && !money.attack.terminal)
  )
    return;
  return {
    mode: "ice_follow_up",
    released: binding.previous,
    decision: input.decisionId,
    version: v.stateVersion,
    income: income.actionId,
    action: agenda.actionId,
    agenda: agenda.source,
  };
}
