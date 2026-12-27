import type { CampaignCheck } from "../corp/economy/campaign-review";
import { exactInstallProjectionMatchesSignal } from "../corp/defense/defense-current-route-quotes";
import type { LegalAction } from "@netgrid/shared";
import type { PlanSchedulerContext } from "./plan-scheduler";
import type { CorpPlanDomain } from "./corp-tactical-plan-contracts";
import type { CorpStrategicRole } from "./corp-strategic-offers";

export type InstallationReview = {
  action: string;
  provider: CorpStrategicRole;
  stage: "owner" | "route" | "search" | "comparison" | "offered" | "protected";
  reason: string;
};

// Evidence for the private simulator only. A matching need, the current
// price check and the possible later rez are deliberately separate.
export function observeIceInstall(
  context: PlanSchedulerContext,
  action: LegalAction,
) {
  const { input } = context;
  const site = action.payload?.serverId;
  if (
    input.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "ice" ||
    typeof site !== "string" ||
    !input.legalActions.includes(action) ||
    action.expiresAtStateVersion !== input.playerView.stateVersion
  )
    throw Error("corp_position:ice_review_binding");
  const needs = (context.domain as CorpPlanDomain).defenseNeeds;
  const routes = needs.flatMap((s) => {
    if (
      s.kind !== "generic" ||
      s.phase !== "install_ice" ||
      !s.actionIds?.includes(action.actionId) ||
      !s.installRoute
    )
      return [];
    const route = s.installRoute;
    const p = route.projection;
    if (
      p.actionId !== action.actionId ||
      p.sourceCardInstanceId !== action.source ||
      p.targetServerId !== site ||
      site !== s.serverId
    )
      throw Error("corp_position:ice_review_signal");
    const costs = (items: typeof p.selectedRezCosts) =>
      items.map((item) => ({
        source: item.iceInstanceId,
        credits: item.credits,
        agendaPoints: item.agendaPoints ?? 0,
      }));
    return [
      {
        disposition: route.disposition,
        progress: route.progressKind ?? null,
        install: p.installCredits,
        installClicks: p.installClicks,
        funded: p.funded,
        preservesReserves: p.preservesReserves,
        reserve: p.after.totalScoreReserveCredits,
        clickReserve: p.after.hardClickReserve,
        complete: !p.after.rezSearchIncomplete,
        gap: p.after.minimumAdditionalCreditsToSatisfy ?? null,
        centralGap: s.centralPair?.gap ?? null,
        selected: costs(p.selectedRezCosts),
        minimum: p.after.minimumSatisfyingRezCosts
          ? costs(p.after.minimumSatisfyingRezCosts)
          : null,
        current: exactInstallProjectionMatchesSignal(context, s, p),
      },
    ];
  });
  return {
    index: input.actionNumber,
    version: input.playerView.stateVersion,
    action: action.actionId,
    source: action.source,
    site,
    credits: input.playerView.own.credits,
    clicks: input.playerView.own.clicks,
    routes,
  };
}

export function inspectInstallation(
  context: PlanSchedulerContext,
  action: LegalAction,
  provider: CorpStrategicRole,
  campaigns: readonly CampaignCheck[] | undefined,
): InstallationReview {
  const d = context.domain as CorpPlanDomain;
  const id = action.actionId;
  const site = action.payload?.serverId;
  const result = (
    reason: string,
    stage: InstallationReview["stage"] = "owner",
  ): InstallationReview => ({ action: id, provider, stage, reason });
  if (
    typeof site !== "string" ||
    action.type !== "install_card" ||
    !context.input.legalActions.includes(action) ||
    action.expiresAtStateVersion !== context.input.playerView.stateVersion
  )
    throw Error("corp_position:installation_binding");
  const current = context.actionCandidates.find((c) => c.actionId === id);
  if (!current) throw Error("corp_position:installation_semantics");
  const disposition = context.actionDispositions?.find(
    (x) => x.actionId === id,
  );
  const route = () => result("owner_signal_without_current_route", "route");
  if (provider === "score") {
    const score = d.scoreProjects.find(
      (p) =>
        p.agendaInstanceId === action.source &&
        p.serverId === site &&
        p.actionIds?.includes(id),
    );
    if (score?.feasible) return route();
    return result(
      score?.routeAssessment ??
        disposition?.evidenceCode ??
        "score_project_absent",
    );
  }
  if (provider === "defense" && action.payload?.placement === "ice") {
    const remote = d.remoteProjects.find((p) => p.serverId === site);
    if (site === "new_remote" && !remote) {
      if (d.remoteProjects.some((p) => !p.cadence.open))
        return result("remote_investment_used");
      if (d.remoteProjects.some((p) => p.scoreLeaseId))
        return result("score_site_leased");
      return result("new_remote_without_project");
    }
    if (remote && !remote.cadence.open) return result("remote_investment_used");
    if (
      d.defenseNeeds.some((s) =>
        s.kind === "generic" ? s.actionIds?.includes(id) : s.actionId === id,
      )
    )
      return route();
    return result(disposition?.evidenceCode ?? "no_current_defense_need");
  }
  if (provider === "economy") {
    if (d.economyNeeds.some((s) => s.actionIds.includes(id))) return route();
    if (!campaigns) throw Error("corp_position:missing_campaign_review");
    const rows = campaigns.filter((check) => check.action === id);
    if (!rows.length) return result("no_current_campaign");
    const [check] = rows;
    if (
      rows.length !== 1 || !check || check.phase !== "install" ||
      check.version !== context.input.playerView.stateVersion ||
      check.site !== site || check.source !== action.source ||
      check.definition !== current.sourceDefinitionId
    )
      throw Error("corp_position:campaign_binding");
    return result(check.result === "campaign_admitted"
      ? "campaign_filtered_after_admission"
      : check.result);
  }
  if (provider === "hand") {
    const hand = d.handManagement.find((p) => p.actionIds.includes(id));
    if (hand) return route();
    const { own } = context.input.playerView;
    if (own.gripOrHq.length <= own.maxHandSize)
      return result("no_overflow_or_parent_need");
    return result(disposition?.evidenceCode ?? "no_hand_conversion_need");
  }
  return result(disposition?.evidenceCode ?? "owner_without_current_need");
}
