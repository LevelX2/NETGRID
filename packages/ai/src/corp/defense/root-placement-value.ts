import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpTurnForecast } from "@netgrid/engine";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import {
  corpReservedScoreServerIds,
  corpScoreProjectReservesSlotAfterCampaign,
} from "../../runtime/corp-scoreline/score-hand-support";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { creditDiversionProfile } from "../economy/credit-diversion-investment";
import { readCampaignIncome } from "../economy/campaign-income-facts";
import { corpUnsuccessfulRunIncomeProfile } from "../economy/unsuccessful-run-income";
import { campaignTrashEffort } from "../economy/deferred-start-campaign";
import {
  campaignIceProtection,
  type FortBreachCost,
} from "./corp-server-protection-reserve";
import { assessBoundCorpRunnerWindowRisk } from "./corp-agenda-window-risk";
import { successfulRunIncome } from "./run-payment-review";
import { supportImpact } from "./optional-root-rez";

// Price the investment at risk and the current visible path separately.
// The Runner can always decline to pay. An ICE reserve is never revenue.
export function assessRootPlacement(
  input: AiDecisionInput,
  action: LegalAction,
  forecast: CorpTurnForecast,
  projects: readonly CorpScoreProjectSignal[],
  step: ReturnType<CorpTurnForecast["start"]>,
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
  // Bind activation and defense to the selected final branch. Only the
  // installation payment belongs to the first step, not later income.
  const install = forecast.start(action.actionId);
  if (!install.known || install.terminal || !step.known || step.terminal)
    return;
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
  let funded: FortBreachCost | undefined;
  const protectedBy = campaignIceProtection(projected, site, 0, (path) => {
    funded = path;
  });
  const effort = campaignTrashEffort(
    projected,
    site.id,
    card.trashCost,
    protectedBy,
  );
  const reward = successfulRunIncome(v.opponent.rig);
  const trash = card.trashCost;
  function trashCost(path: FortBreachCost) {
    const payable = path.cashLeft >= trash;
    return {
      ...path,
      payable,
      // A credit awarded on successful run end cannot pay for trash now.
      netCostIfTrashed:
        payable && reward !== null ? path.cashSpent + trash - reward : null,
    };
  }
  const exposed = effort.breakCredits === 0 && effort.fundingClicks === 0;
  const removal = {
    successfulRunEndIncome: reward,
    ...(exposed && (site.ice.length === 0 || site.ice.every((c) => !c.rezzed))
      ? {
          withoutRez: trashCost({
            rez: 0,
            preparationClicks: 0,
            income: 0,
            cashSpent: 0,
            cashLeft: v.opponent.credits,
          }),
        }
      : {}),
    ...(funded ? { funded: trashCost(funded) } : {}),
  };
  const window = step.runnerWindow;
  const hand = window?.complete ? window.projectedView.own.gripOrHq : undefined;
  const reservations = corpReservedScoreServerIds(
    input,
    projects.filter(
      (p) =>
        (!hand ||
          !p.agendaInstanceId ||
          hand.some((c) => c.instanceId === p.agendaInstanceId)) &&
        corpScoreProjectReservesSlotAfterCampaign(input, p),
    ),
  );
  const reserved = target !== "new_remote" && reservations.has(site.id);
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
  let afterActivation: FortBreachCost | undefined;
  if (exact && impact?.length && site.ice.some((c) => !c.rezzed)) {
    const activeSite = activated.view.servers.find((s) => s.id === site.id)!;
    campaignIceProtection(
      {
        ...projected,
        playerView: { ...activated.view, legalActions: [], publicEvents: [] },
      },
      activeSite,
      0,
      (path) => {
        afterActivation = path;
      },
    );
  }
  const risk =
    impact?.length && exact
      ? assessBoundCorpRunnerWindowRisk(input, activated.runnerWindow, 0)
      : undefined;
  const supportRisk =
    risk?.knowledge === "known"
      ? {
          maximum: risk.maximumAccessiblePoints,
          freeAfterDefense:
            step.view.own.credits - rez!.credits - risk.jointRezCredits,
          exposure: risk.conditionalPointExposure,
          terminal: risk.terminalAccessPossible,
        }
      : undefined;
  // A concrete future use, conditional on survival and a fresh legal
  // installation. An asset in the slot is lost before the next ICE payment.
  // Never sum the same discount across targets or count an unused refund.
  const uses =
    supportRisk &&
    impact?.length &&
    hand &&
    input.profileId === "corp-maestro-v0.1-hard"
      ? v.servers.flatMap((fort) => {
          if (
            !reservations.has(fort.id) ||
            !fort.ice.length ||
            fort.root.some((c) => c.type === "asset" || c.type === "agenda")
          )
            return [];
          const agendas = hand.filter(
            (c) =>
              c.known &&
              c.type === "agenda" &&
              projects.some(
                (p) =>
                  p.agendaInstanceId === c.instanceId &&
                  p.serverId === fort.id &&
                  p.phase === "install_agenda" &&
                  p.actionIds?.some((id) =>
                    input.legalActions.some(
                      (a) =>
                        a.actionId === id &&
                        a.type === "install_card" &&
                        a.source === c.instanceId &&
                        a.payload?.serverId === fort.id &&
                        !a.payload.rootReplacement,
                    ),
                  ),
              ),
          );
          if (!agendas.length) return [];
          const retained = site.id !== fort.id;
          const changes = impact
            .filter((i) => !i.active && i.after.rez < i.before.rez)
            .map((i) => ({
              ice: i.ice,
              server: i.site,
              rez: retained ? i.after.rez : i.before.rez,
            }));
          return changes.length
            ? [
                {
                  fort: fort.id,
                  retained,
                  agendas: agendas.map((c) => c.instanceId),
                  changes,
                },
              ]
            : [];
        })
      : [];
  return {
    ...(uses.length ? { uses } : {}),
    action: action.actionId,
    source: card.instanceId,
    server: site.id,
    reserved,
    effort,
    removal: {
      ...removal,
      ...(afterActivation
        ? { afterActivation: trashCost(afterActivation) }
        : {}),
    },
    spent: v.own.credits - install.view.own.credits,
    activationVisits: rez ? 1 : 0,
    ...(creditDiversionProfile(card) ? { investment: true as const } : {}),
    ...(exact ? { activation: rez!.credits, impact, supportRisk, income } : {}),
  };
}
