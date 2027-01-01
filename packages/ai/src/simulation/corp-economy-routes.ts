import { ordinaryCampaignProtection } from "../corp/economy/deferred-start-campaign";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import type { CampaignCheck } from "../corp/economy/campaign-review";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import { matchesExecutedHead } from "./corp-ice-competition";

type Frame = CorpStrategyBatch["windows"][number];
const owner = "corp.economy";

// Bind only a self-contained economic project. The same action can also
// be requested as funding by an unrelated parent.
function economicOrder(w: Frame, applied: CorpAgendaWindow, proposal: number) {
  const d = w.domain!;
  const offers = w.planOffers!;
  const { actionId, project, parent, need } = offers.bindings[proposal]!;
  const p = offers.offers[proposal]!.purpose;
  const stage = offers.trace[proposal]!.stage;
  if (
    !project ||
    !actionId ||
    parent ||
    need !== project ||
    p.module !== owner ||
    (stage !== "economy_demand" && stage !== "economy_route")
  )
    throw Error("corp_explanation:economy_order");

  const heads = d.search.heads.filter(
    (h) =>
      h.module === owner &&
      h.root === owner &&
      h.rootKey === project &&
      h.actionId === actionId &&
      h.parent === null &&
      h.need === null,
  );
  return {
    proposal,
    heads: heads.map((h) => {
      const plan = d.admission.plans.find((a) => a.plan === h.plan);
      if (
        h.rootPlan !== h.plan ||
        plan?.module !== owner ||
        plan.key !== project ||
        plan.parent !== null ||
        !plan.heads.includes(actionId) ||
        !w.observation!.heads.some(
          (a) =>
            a.stage === "submitted" &&
            a.action === actionId &&
            a.candidate === h.candidate &&
            a.plan === h.plan &&
            a.root === h.rootPlan &&
            a.executor === owner &&
            a.need === null,
        )
      )
        throw Error("corp_explanation:economy_admission");
      const funding = h.fundingOrder;
      if (
        funding &&
        (funding.funding !== project ||
          funding.balance !== w.features.corpCredits + funding.gain ||
          funding.gain <= 0 ||
          (p.milestone !== "develop_liquidity" && funding.kind !== "income"))
      )
        throw Error("corp_explanation:economy_receipt");
      return {
        ...(funding ? { funding } : {}),
        candidate: h.candidate,
        searched: h.searched,
        executed:
          applied.selection === "direct" && matchesExecutedHead(h, applied),
      };
    }),
  };
}

// A deferred campaign pays only for the current step. The conditional
// return also deducts the future activation, exactly once.
function deferredInvestmentBound(check: CampaignCheck, clicks: number) {
  const { deferredStart: future, installation, result } = check;
  if (!future) return true;
  if (installation && !("rezCredits" in installation)) return false;
  const rez = installation ? installation.rezCredits : 0;
  return (
    !!check.need && !!ordinaryCampaignProtection(future.trashEffort) &&
    check.income.cadence === "automatic_start_of_turn" &&
    (result === "campaign_grouped" || result === "campaign_score_reserve" ||
      result === "campaign_agenda_custody_reserve" ||
      result === "campaign_admitted") &&
    future.futureRezCredits === rez &&
    Number.isSafeInteger(future.futureRezFundingGap) &&
    future.futureRezFundingGap >= 0 && future.futureRezFundingGap <= rez &&
    (installation?.status !== "unpayable" || future.futureRezFundingGap > 0) &&
    future.conditionalNetCredits > 0 &&
    future.conditionalNetCredits === future.conditionalCredits - check.actionCost - clicks - rez
  );
}

export function explainInvestments(w: Frame, applied: CorpAgendaWindow) {
  const r = w.domain?.resources;
  if (!r) return [];
  const seen = new Set<string>();
  const offers = w.planOffers!;
  return r.campaigns.map((check) => {
    const { action, version, site, phase, setup, installation, deferredStart } = check;
    const legal = w.observation!.legal.find((a) => a.action === action);
    const step = r.steps.find((s) => s.actionId === action);
    // Only the recorded main-action window supplies this receipt. An
    // activation in a separate choice would require its option binding.
    if (
      seen.has(action) ||
      check.option !== undefined ||
      version !== applied.stateVersion ||
      check.credits !== w.features.corpCredits ||
      !legal ||
      legal.source !== check.source ||
      legal.site !== site ||
      legal.type !== (phase === "install" ? "install_card" : "rez_card") ||
      step?.version !== version ||
      step.source !== check.source ||
      step.definition !== check.definition ||
      step.fort !== site ||
      step.type !== legal.type ||
      step.placement !== null ||
      step.cost?.credits !== check.actionCost ||
      (phase === "install") !== !!installation ||
      ((check.result === "campaign_price_unavailable" ||
        (deferredStart && installation?.status === "unpayable"))
        ? !installation || installation.status === "payable" || !!setup
        : !setup ||
          setup.clicks !== step.cost.clicks ||
          (installation &&
            (installation.status !== "payable" ||
              setup.remainingGeneral !==
                installation.generalCreditsAfterSetup)) ||
          setup.credits !==
            check.actionCost +
              (installation?.status === "payable"
                ? installation.rezCredits
                : 0)) ||
      !deferredInvestmentBound(check, step.cost.clicks) ||
      // The deferred route can supersede an immediate reserve refusal.
      (check.reserveComparison !== undefined) !==
        (check.result === "campaign_consumes_rez_reserve" ||
          check.result === "campaign_loses_central_protection" ||
          (!!deferredStart && !!setup && setup.remainingGeneral < setup.centralReserve)) ||
      [check.payback, check.beforeReplacement, check.reserveComparison].some(
        (q) =>
          q && (q.serverId !== site || q.setupCreditCost !== setup?.credits),
      )
    )
      throw Error("corp_explanation:investment_binding");
    seen.add(action);

    const links = offers.bindings.flatMap((b, j) => {
      const p = offers.offers[j]!.purpose;
      return b.actionId === action &&
        p.module === owner &&
        p.milestone === "develop_campaign" &&
        p.phase === phase
        ? [j]
        : [];
    });
    const link = links[0];
    const admitted = check.result === "campaign_admitted";
    if (
      links.length > 1 ||
      (admitted && (!check.score?.preservesMilestone || !check.need)) ||
      (link !== undefined &&
        (!admitted || offers.bindings[link]!.project !== check.need)) ||
      (link === undefined &&
        admitted &&
        r.income.some((n) => n.id === check.need && n.actions.includes(action)))
    )
      throw Error("corp_explanation:investment_offer");
    const order = link === undefined ? null : economicOrder(w, applied, link);
    return { check, card: legal.card, cost: step.cost, order };
  });
}

export function explainIncome(w: Frame, applied: CorpAgendaWindow) {
  const r = w.domain?.resources;
  if (!r) return [];
  const offers = w.planOffers!;
  return offers.offers.flatMap(({ purpose: p, step }, proposal) => {
    if (p.module !== owner || p.netGain === null) return [];
    const { actionId, project } = offers.bindings[proposal]!;
    if (actionId === null) return [];
    const legal = w.observation!.legal.find((a) => a.action === actionId);
    const action = r.steps.find((s) => s.actionId === actionId);
    const stage = offers.trace[proposal]!.stage;
    if (stage !== "economy_route" && stage !== "economy_demand")
      throw Error("corp_explanation:income_binding");
    const original = stage === "economy_demand" ? r.income : r.admittedIncome;
    const source = original.find(
      (n) =>
        n.id === project &&
        n.kind === p.milestone &&
        n.actions.includes(actionId),
    );
    if (
      !source ||
      source.parent ||
      source.gain !== p.netGain ||
      source.target !== p.target ||
      source.gap !== offers.offers[proposal]!.budget.creditGap ||
      !legal ||
      !step ||
      step.type !== legal.type ||
      !action ||
      action.source !== legal.source ||
      action.type !== legal.type ||
      action.version !== applied.stateVersion ||
      step.cost?.credits !== action.cost?.credits ||
      step.cost?.clicks !== action.cost?.clicks
    )
      throw Error("corp_explanation:income_binding");
    const order = economicOrder(w, applied, proposal);
    if (source.kind === "develop_liquidity") {
      for (const { funding } of order.heads) {
        if (!funding) continue;
        if (
          source.residual
            ? funding.kind !== "remaining_capacity"
            : funding.kind !== "liquidity" ||
              funding.target !== source.target ||
              funding.remaining !==
                Math.max(0, funding.target - funding.balance)
        )
          throw Error("corp_explanation:economy_receipt");
      }
    }
    const appliedPlan =
      applied.resolution.kind === "plan" ? applied.resolution.planId : null;
    const otherOrder =
      applied.selection === "direct" &&
      applied.actionId === actionId &&
      appliedPlan !== null &&
      w.domain!.admission.plans.some(
        (a) =>
          a.plan === appliedPlan && (a.key !== project || a.module !== owner),
      );
    return [
      {
        action: actionId,
        cost: step.cost,
        gain: p.netGain,
        residual: source.residual,
        order,
        otherOrder,
      },
    ];
  });
}

/** A failed standalone conversion can still provide funding for another need. */
export function explainIncomeChecks(w: Frame, applied: CorpAgendaWindow) {
  const r = w.domain?.resources;
  if (!r) return { payment: null, refusals: [], conditional: [] };
  const payment = r.payment;
  if (
    payment &&
    (payment.version !== applied.stateVersion ||
      payment.free + payment.restricted !== w.features.corpCredits ||
      payment.due <= 0 ||
      payment.free < 0 ||
      payment.restricted < 0)
  )
    throw Error("corp_explanation:payment_balance");
  const seen = new Set<string>();
  const refusals = r.refusals.map((check) => {
    const { action, source, kind, version } = check;
    const legal = w.observation!.legal.find((a) => a.action === action);
    const step = r.steps.find((s) => s.actionId === action);
    if (
      seen.has(action) ||
      version !== applied.stateVersion ||
      !legal ||
      legal.source !== source ||
      legal.type !== kind ||
      !step?.conversion ||
      step.version !== version ||
      step.type !== kind ||
      step.source !== source ||
      r.income.some(
        (n) =>
          (n.kind === "convert_immediate_operation" ||
            n.kind === "convert_visible_card_payout") &&
          n.actions.includes(action),
      )
    )
      throw Error("corp_explanation:conversion_binding");
    seen.add(action);
    return {
      ...check,
      cost: step.cost,
      quote: step.conversion,
      executedElsewhere:
        applied.selection === "direct" && applied.actionId === action,
    };
  });
  const offers = w.planOffers!;
  const conditional = offers.offers.flatMap(
    ({ purpose, step: offered }, index) => {
      if (purpose.module !== owner || purpose.milestone !== "develop_campaign")
        return [];
      const { actionId: action, project } = offers.bindings[index]!;
      if (
        action === null ||
        r.campaigns.some((c) => c.need === project && c.action === action)
      )
        return [];
      const stage = offers.trace[index]!.stage;
      if (stage !== "economy_route" && stage !== "economy_demand")
        throw Error("corp_explanation:campaign_binding");
      const sources = stage === "economy_demand" ? r.income : r.admittedIncome;
      const source = sources.find(
        (n) => n.id === project && n.kind === purpose.milestone,
      );
      const campaign = source?.campaign;
      const step = r.steps.find((s) => s.actionId === action);
      const legal = w.observation!.legal.find((a) => a.action === action);
      if (
        !source ||
        !campaign ||
        !source.actions.includes(action) ||
        !source.phase ||
        source.phase !== purpose.phase ||
        !legal ||
        !step ||
        !offered ||
        offered.type !== step.type ||
        offered.cost?.credits !== step.cost?.credits ||
        offered.cost?.clicks !== step.cost?.clicks ||
        step.source !== legal.source ||
        step.source !== campaign.source ||
        step.definition !== campaign.definition ||
        step.version !== applied.stateVersion ||
        step.type !== legal.type ||
        step.type !==
          (
            {
              install: "install_card",
              rez: "rez_card",
              advance: "advance_card",
              load: "activated_card_ability",
            } as const
          )[source.phase] ||
        step.fort !== legal.site ||
        (campaign.cadence === "ice_sale_preparation") !== !!campaign.sale
      )
        throw Error("corp_explanation:campaign_binding");
      return [{ action, phase: source.phase, ...campaign }];
    },
  );
  return {
    payment: payment && {
      ...payment,
      gap: Math.max(0, payment.due - payment.free),
    },
    refusals,
    conditional,
  };
}
