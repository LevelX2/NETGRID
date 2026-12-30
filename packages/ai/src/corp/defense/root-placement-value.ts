import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpTurnForecast } from "@netgrid/engine";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import {
  corpReservedScoreServerIds,
  corpScoreProjectReservesSlotAfterCampaign,
} from "../../runtime/corp-scoreline/score-hand-support";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { readCampaignIncome } from "../economy/campaign-income-facts";
import { corpUnsuccessfulRunIncomeProfile } from "../economy/unsuccessful-run-income";
import { campaignTrashEffort } from "../economy/deferred-start-campaign";
import { campaignIceProtection } from "./corp-server-protection-reserve";
import { assessBoundCorpRunnerWindowRisk } from "./corp-agenda-window-risk";
import { supportImpact } from "./optional-root-rez";

// Price the investment at risk and the current visible path separately.
// The Runner can always decline to pay. An ICE reserve is never revenue.
export function assessRootPlacement(
  input: AiDecisionInput,
  action: LegalAction,
  forecast: CorpTurnForecast,
  projects: readonly CorpScoreProjectSignal[],
) {
  const v = input.playerView;
  if (action.type !== "install_card" || action.payload?.placement !== "root")
    return;
  const card = v.own.gripOrHq.find((c) => c.instanceId === action.source);
  if (
    !card?.known ||
    !card.definitionId ||
    card.type !== "asset" ||
    card.trashCost === undefined
  )
    return;
  const step = forecast.start(action.actionId);
  if (!step.known || step.terminal) return;
  const target = action.payload.serverId;
  const site = step.view.servers.find(
    (s) =>
      (target === "new_remote"
        ? !v.servers.some((b) => b.id === s.id)
        : s.id === target) &&
      s.root.some(
        (c) =>
          c.instanceId === action.source &&
          c.definitionId === card.definitionId &&
          c.rezzed === false,
      ),
  );
  if (!site) return;
  const projected = {
    ...input,
    playerView: { ...step.view, legalActions: [], publicEvents: [] },
    legalActions: [],
  };
  const protectedBy = campaignIceProtection(projected, site, 0);
  const effort = campaignTrashEffort(
    projected,
    site.id,
    card.trashCost,
    protectedBy,
  );
  const reserved =
    target !== "new_remote" &&
    corpReservedScoreServerIds(
      input,
      projects.filter((p) =>
        corpScoreProjectReservesSlotAfterCampaign(input, p),
      ),
    ).has(site.id);
  const hint = AI_HINTS_BY_CARD.get(card.definitionId);
  const income =
    hint &&
    readCampaignIncome(
      input,
      card,
      hint,
      corpUnsuccessfulRunIncomeProfile(card.definitionId),
      false,
    );
  const routes = step.continuations.filter(
    (a) =>
      a.type === "rez_card" &&
      a.source === card.instanceId &&
      a.server === site.id &&
      !a.clicks,
  );
  const rez = routes.length === 1 ? routes[0] : undefined;
  const activated = rez?.project();
  const exact =
    activated?.known &&
    !activated.terminal &&
    activated.view.own.credits === step.view.own.credits - rez!.credits &&
    activated.view.servers
      .find((s) => s.id === site.id)
      ?.root.some((c) => c.instanceId === card.instanceId && c.rezzed);
  const impact = exact
    ? supportImpact(
        input,
        projected.playerView,
        { ...activated.view, legalActions: [], publicEvents: [] },
        card,
      )
    : undefined;
  const risk =
    impact?.length && exact
      ? assessBoundCorpRunnerWindowRisk(input, activated.runnerWindow, 0)
      : undefined;
  const supportRisk =
    risk?.knowledge === "known"
      ? {
          maximum: risk.maximumAccessiblePoints,
          exposure: risk.conditionalPointExposure,
          terminal: risk.terminalAccessPossible,
        }
      : undefined;
  return {
    action: action.actionId,
    source: card.instanceId,
    server: site.id,
    reserved,
    effort,
    spent: v.own.credits - step.view.own.credits,
    activationVisits: rez ? 1 : 0,
    ...(exact ? { activation: rez!.credits, impact, supportRisk, income } : {}),
  };
}
