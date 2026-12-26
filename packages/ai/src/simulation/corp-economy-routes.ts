import type { CorpAgendaWindow } from "./corp-agenda-recorder";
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

export function explainInvestments(w: Frame, applied: CorpAgendaWindow) {
  const r = w.domain?.resources;
  if (!r) return [];
  const seen = new Set<string>();
  const offers = w.planOffers!;
  return r.campaigns.map((check) => {
    const { action, version, site, phase, setup, installation } = check;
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
      (check.result === "campaign_price_unavailable"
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
      [check.payback, check.beforeReplacement].some(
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
    const original =
      offers.trace[proposal]!.stage === "economy_demand"
        ? r.income
        : r.admittedIncome;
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
