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
  if (!project || !actionId || parent || need !== project || p.module !== owner)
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
      return {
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
