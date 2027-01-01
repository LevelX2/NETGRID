import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { hasCorpActionRiskProjection, readCorpActionRiskProjection } from "./corp-action-risk-projection";
import { assessBoundCorpRunnerWindowRisk } from "./corp-agenda-window-risk";
import {
  readExactCurrentInstalledCorpIceRezQuote,
  type CorpExactIceRezRouteProjection,
} from "../../runtime/corp-exact-ice-rez-route";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { boundInstalledPostRezIce } from "../../actions/installed-post-rez-ice";
import { campaignTrashEffort } from "../economy/deferred-start-campaign";
import { campaignIceProtection } from "./corp-server-protection-reserve";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";

import type { DefenseComparison } from "../../simulation/corp-funded-window";

type View = AiDecisionInput["playerView"];
type Server = View["servers"][number];

// Only a passive, global ICE modifier can wait for an approach without
// losing a start-of-turn trigger, income or a separate on-rez decision.
function passive(card: VisibleCard) {
  if (!card.known || !card.definitionId || card.type !== "asset") return;
  const engine = planningCardByDefinitionId(card.definitionId)?.engine;
  if (
    !engine ||
    engine.variableRez ||
    engine.rezTargetBinding ||
    Object.values(engine.lifecycle ?? {}).some((e) =>
      Array.isArray(e) ? e.length : !!e,
    ) ||
    !engine.modifiers?.length ||
    !engine.modifiers.every(
      (m) =>
        m.sourceZone === "corp_root" &&
        m.activeWhile === "rezzed" &&
        ((m.kind === "ice_strength" && m.operation === "increase") ||
          (m.kind === "rez_cost" && m.operation === "reduce")) &&
        m.appliesTo.cardType === "ice",
    )
  )
    return;
  return engine.modifiers;
}

export function assessInstalledIceLayer(
  input: AiDecisionInput,
  site: Server,
  ice: VisibleCard,
) {
  const v = input.playerView;
  if (ice.maintenance || ice.rezzed || !v.opponent.rig) return;
  const cost = readExactCurrentInstalledCorpIceRezQuote({
    input,
    sourceCard: ice,
    targetServerId: site.id,
  });
  const bound = boundInstalledPostRezIce(ice, site, v);
  if (
    !cost ||
    cost.quote.mandatoryAdditionalCosts.agendaPoints ||
    cost.quote.costKind !== "fixed" ||
    !bound?.effectiveRunQuote
  )
    return;
  return layerPrice(v, bound, cost.totalRezCredits);
}

function layerPrice(v: View, bound: VisibleCard, rez: number) {
  if (!v.opponent.rig || !bound.effectiveRunQuote || bound.maintenance) return;
  // Isolated visible run now. The turn-wide access bound below additionally
  // includes preparation and shared payments across different servers.
  const breach = assessCorpScoreProtection({
    serverIce: [bound],
    runnerRig: v.opponent.rig,
    runnerCredits: v.opponent.credits,
    runnerCreditPoolHorizon: "next_runner_turn",
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  const payment =
    breach.knowledge !== "known"
      ? null
      : breach.runnerAccessSuccessProbability.numerator === 0
        ? { blocked: true as const }
        : breach.runnerAccessSuccessProbability.numerator ===
            breach.runnerAccessSuccessProbability.denominator
          ? {
              blocked: false as const,
              cash:
                v.opponent.credits -
                breach.runnerCreditsRemainingOnBestAccessPath,
            }
          : null;
  return {
    rez,
    strength: bound.effectiveRunQuote.encounterStrength,
    payment,
  };
}

export function supportImpact(
  input: AiDecisionInput,
  before: View,
  after: View,
  card: VisibleCard,
) {
  if (!passive(card) || !before.opponent.rig || !after.opponent.rig) return;
  const current = { ...input, playerView: before, legalActions: [] };
  const next = { ...input, playerView: after, legalActions: [] };
  const changes = [];
  for (const site of before.servers) {
    const destination = after.servers.find((s) => s.id === site.id);
    if (!destination || site.ice.length !== destination.ice.length) return;
    for (const [i, ice] of site.ice.entries()) {
      const projected = destination.ice[i]!;
      if (
        projected.instanceId !== ice.instanceId ||
        projected.definitionId !== ice.definitionId ||
        ice.rezzed !== projected.rezzed
      )
        return;
      const a = ice.rezzed
          ? layerPrice(before, ice, 0)
          : assessInstalledIceLayer(current, site, ice),
        b = projected.rezzed
          ? layerPrice(after, projected, 0)
          : assessInstalledIceLayer(next, destination, projected);
      if (!a || !b) return;
      if (a.rez !== b.rez || a.strength !== b.strength)
        changes.push({
          site: site.id,
          ice: ice.instanceId,
          ...(ice.rezzed ? { active: true as const } : {}),
          before: a,
          after: b,
        });
    }
  }
  return changes;
}

function closingWindow(
  input: AiDecisionInput,
  action: LegalAction,
  compareDefense?: DefenseComparison,
) {
  if (!hasCorpActionRiskProjection(input, action)) return;
  const q = readCorpActionRiskProjection(input, action);
  if (!q.complete || !q.runnerWindow.complete) return;
  const choice = compareDefense?.(input, q.runnerWindow);
  const risk =
    choice?.risk ?? assessBoundCorpRunnerWindowRisk(input, q.runnerWindow, 0);
  if (risk.knowledge !== "known") return;
  const view = q.runnerWindow.projectedView;
  return {
    view: { ...view, legalActions: [], publicEvents: [] },
    price: {
      ...(choice?.comparison ? { defenseBudget: choice.comparison } : {}),
      cash: view.own.credits,
      reserve: risk.jointRezCredits,
      maximum: risk.maximumAccessiblePoints,
      exposure: risk.conditionalPointExposure,
      terminal: risk.terminalAccessPossible,
      servers: risk.servers,
    },
  };
}

// Compare all voluntary root activations at the closing window with
// the actual legal turn exit. Only Defense can release its own route.
export function reviewClosingRezs(
  input: AiDecisionInput,
  compareDefense?: DefenseComparison,
) {
  const v = input.playerView;
  if (
    v.own.clicks !== 0 ||
    v.run ||
    v.pendingChoice ||
    v.timingPoint !== "corp_action.main" ||
    v.own.corpEndTurnCreditObligation?.creditsDue ||
    v.own.installRezOnlyCredits ||
    v.own.corpCreditGainDebt
  )
    return;
  const exit = input.legalActions.find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  const offers = input.legalActions.filter(
    (a) => a.type === "rez_card" && a.payload?.rootRez === true,
  );
  if (!exit || !offers.length) return;
  const wait = closingWindow(input, exit, compareDefense);
  const reviews = offers.map((action) => {
    const site = v.servers.find((s) => s.id === action.payload?.serverId);
    const card = site?.root.find(
      (c) => c.instanceId === action.source && c.known && !c.rezzed,
    );
    const rez = closingWindow(input, action, compareDefense);
    const active = rez?.view.servers
      .find((s) => s.id === site?.id)
      ?.root.find((c) => c.instanceId === action.source);
    const key = { action: action.actionId };
    if (
      !site ||
      !card ||
      !rez ||
      !wait ||
      !active?.rezzed ||
      active.definitionId !== card.definitionId
    )
      return { ...key, reason: "open" as const };
    const impact = supportImpact(input, wait.view, rez.view, card);
    const cost = wait.price.cash - rez.price.cash;
    const trash =
      card.trashCost === undefined
        ? undefined
        : campaignTrashEffort(
            input,
            site.id,
            card.trashCost,
            campaignIceProtection(input, site, Math.max(0, cost)),
          );
    // Compare three branches. A direct run can buy the same passive
    // effect at approach, before any of the covered layers is used.
    // A prior trash removes the effect in both branches, but only the
    // up-front purchase spends cash. Never assume another asset or a
    // later payment can repair a shortfall.
    const comparable =
      wait.price.cash === v.own.credits &&
      rez.view.opponent.credits === wait.view.opponent.credits;
    const equivalent =
      wait.price.terminal === rez.price.terminal &&
      wait.price.maximum === rez.price.maximum &&
      wait.price.exposure === rez.price.exposure &&
      JSON.stringify(wait.price.servers) === JSON.stringify(rez.price.servers);
    const reactive =
      impact?.length &&
      wait.price.terminal === rez.price.terminal &&
      rez.price.maximum <= wait.price.maximum &&
      rez.price.exposure <= wait.price.exposure &&
      rez.price.reserve + cost <= wait.price.cash &&
      impact.every(
        (x) =>
          (x.active ||
            x.after.rez > rez.price.cash ||
            // A one-credit wall can become free. Equal combined
            // cost also preserves the stronger encounter on approach.
            (x.before.rez - x.after.rez >= cost && cost > 0) ||
            // A free layer absorbs no discount. Its separate payment
            // quote must show that delaying will not lose a stop or tax.
            (x.before.rez === 0 &&
              x.after.rez === 0 &&
              x.before.payment?.blocked === false &&
              x.after.payment?.blocked === false &&
              x.before.payment.cash === x.after.payment.cash)) &&
          x.after.strength !== undefined &&
          x.before.strength !== undefined &&
          x.after.strength >= x.before.strength &&
          x.before.payment &&
          x.after.payment,
      )
        ? {
            reserve: rez.price.reserve + cost,
            exposureOnApproach: rez.price.exposure,
            cashIfRemoved: wait.price.cash,
            cashIfUsed: rez.price.cash,
          }
        : undefined;
    const exposed =
      trash?.route === "readily_paid_trash" &&
      trash.fundingClicks === 0 &&
      trash.trashCredits <= cost;
    const defer =
      !!impact?.length &&
      comparable &&
      (equivalent || !!reactive) &&
      exposed &&
      cost > 0 &&
      !action.targetRequirements.length &&
      !action.choiceRequirements?.length &&
      action.costs.length === 1 &&
      action.costs[0]?.credits === cost &&
      Object.keys(action.costs[0]).length === 1 &&
      !action.corpRezStateCostQuote &&
      // A layer which cannot be bought even after the discount cannot
      // force an early purchase. A newly affordable layer still needs
      // an approach policy that can actually prepare it.
      impact.every(
        (x) =>
          x.after.rez > rez.price.cash ||
          Math.max(x.before.rez, x.after.rez) + cost <= wait.price.cash,
      );
    return {
      ...key,
      price: rez.price,
      cost,
      impact,
      ...(defer && reactive ? { reactive } : {}),
      trash,
      reason: defer ? ("wait_for_approach" as const) : ("compare_now" as const),
    };
  });
  return { exit: exit.actionId, wait: wait?.price, reviews };
}

export function canDeferSupport(
  signal: CorpGenericDefenseSignal,
  review: ReturnType<typeof reviewClosingRezs>,
) {
  return (
    !signal.urgent &&
    signal.phase === "rez_response" &&
    !signal.parentNeedId &&
    !signal.immediateInstallSupport &&
    !signal.blocksCurrentTerminalSteal &&
    signal.actionIds?.length === 1 &&
    review?.reviews.some(
      (r) =>
        r.reason === "wait_for_approach" && r.action === signal.actionIds![0],
    )
  );
}

// A purely passive modifier cannot affect ICE already passed. This is
// the last access window, including a direct run on the support itself.
export function noRemainingIceTarget(
  input: AiDecisionInput,
  card: VisibleCard,
) {
  const v = input.playerView;
  return (
    (input.profileId === "corp-maestro-v0.1-hard" ||
      input.profileId === "corp-ai-v0.9-hard") &&
    v.run?.position?.kind === "server" &&
    !!passive(card)
  );
}

// A current exact ICE route has already passed the Defense reserve test.
// Prefer a matching passive discount only when even the full price of
// both actions is payable. The next decision reads a new native ICE quote.
export function prepareDiscount(
  input: AiDecisionInput,
  route: CorpExactIceRezRouteProjection,
  actionId: string,
) {
  const v = input.playerView,
    run = v.run;
  if (
    (input.profileId !== "corp-maestro-v0.1-hard" &&
      input.profileId !== "corp-ai-v0.9-hard") ||
    v.timingPoint !== "run.approach_ice" ||
    !run ||
    run.position?.kind !== "ice" ||
    run.position.serverId !== route.targetServerId ||
    run.attackedServerId !== route.targetServerId ||
    route.iceRezPayment ||
    route.stateCostOpportunity ||
    route.continuationRezCredits ||
    route.immediateCorpCreditGain ||
    route.quote.mandatoryAdditionalCosts.agendaPoints ||
    v.own.installRezOnlyCredits ||
    v.own.corpEndTurnCreditObligation?.creditsDue
  )
    return false;
  const ice = v.servers.find((s) => s.id === run.attackedServerId)?.ice[
    run.position.iceIndex
  ];
  const a = input.legalActions.find(
    (a) => a.actionId === actionId && a.type === "rez_card",
  );
  const source = v.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === a?.source && !c.rezzed);
  const cost = a?.costs[0]?.credits;
  if (
    !ice ||
    ice.instanceId !== route.sourceCardInstanceId ||
    !a ||
    !source ||
    !cost ||
    a.costs.length !== 1 ||
    Object.keys(a.costs[0]!).length !== 1 ||
    a.targetRequirements.length ||
    a.choiceRequirements?.length ||
    a.corpRezStateCostQuote ||
    cost + route.totalRezCredits > v.own.credits ||
    route.totalRezCredits < cost
  )
    return false;
  return !!passive(source)?.some(
    (m) =>
      m.kind === "rez_cost" &&
      m.operation === "reduce" &&
      m.amount > cost &&
      m.appliesTo.cardType === "ice" &&
      m.appliesTo.subtype &&
      ice.subtypes?.includes(m.appliesTo.subtype),
  );
}
