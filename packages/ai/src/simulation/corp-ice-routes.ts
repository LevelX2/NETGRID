import { STRATEGIC_SCORE_REMOTE_PROJECT_ID } from "../corp/scoring-remote/scoring-remote-types";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import { iceCommands, explainIceInstallation } from "./corp-ice-installation";
import { matchesExecutedHead } from "./corp-ice-competition";
import { supportParent } from "./corp-plan-offer-contract";

type Frame = CorpStrategyBatch["windows"][number];
type Domain = NonNullable<Frame["domain"]>;
type Order = Domain["resources"]["services"][number];

type Head = Domain["search"]["heads"][number];

// The specialized planner can add another legal action to an existing
// executor. Require both the original route and the actual submission.
function specializedHead(w: Frame, h: Head) {
  const { admission, band } = w.domain!;
  const plans = admission.plans.filter((p) => p.plan === h.plan);
  const plan = plans[0];
  return (
    plans.length === 1 &&
    plan?.module === h.module &&
    plan.parent === h.parent &&
    plan.need === h.need &&
    plan.enumerated.some((a) => band.actions.includes(a)) &&
    !plan.enumerated.includes(h.actionId) &&
    plan.specialized.includes(h.actionId) &&
    plan.heads.includes(h.actionId) &&
    w.observation?.heads.some(
      (o) =>
        o.stage === "submitted" &&
        o.candidate === h.candidate &&
        o.action === h.actionId &&
        o.plan === h.plan &&
        o.executor === h.module &&
        o.beneficiary === h.root &&
        o.root === h.rootPlan &&
        o.need === h.need &&
        o.priority === h.priority,
    )
  );
}

// One service can have several heads. Match the request, not just the
// physical action, and only use the search that actually supplied the plan.
function bindOrder(w: Frame, action: string, order: Order, index: number) {
  const { band, search } = w.domain!;
  const offers = w.planOffers!;
  const links = offers.trace.flatMap((p, i) =>
    p.defenseService === index && offers.bindings[i]?.actionId === action
      ? [i]
      : [],
  );
  const proposal = links[0]!;
  const p = offers.trace[proposal],
    binding = offers.bindings[proposal];
  const purpose = offers.offers[proposal]?.purpose;
  const parent =
    order.project && order.need
      ? supportParent(
          order.kind === "generic"
            ? "corp.establish_scoring_remote"
            : "corp.score_agenda",
          order.project,
          order.need,
        )
      : null;
  if (
    links.length !== 1 ||
    p?.outcome !== "retained" ||
    p.reason !== order.kind ||
    !(
      p.stage === "defense_service" ||
      (p.stage === "central_scan" &&
        order.kind === "generic" &&
        order.phase === "install_ice" &&
        order.budget) ||
      (p.stage === "protection_scan" &&
        order.kind === "score_protection_install")
    ) ||
    purpose?.module !== "corp.defend_servers" ||
    purpose.milestone !== order.phase ||
    binding?.fort !== order.fort ||
    binding.project !== order.project ||
    binding.need !== order.need ||
    binding.parent?.plan !== parent?.plan ||
    binding.parent?.module !== parent?.module ||
    binding.parent?.need !== parent?.need
  )
    throw Error("corp_explanation:ice_order");
  const eligible = band.eligible.includes(order.id);
  const retained = band.services.includes(order.id);
  const enumerated = band.actions.includes(action);
  const materialized = retained && enumerated;
  const heads = search.heads.filter(
    (h) =>
      // The same ICE command can serve a central allocation or a separate
      // staging request. Only the retained service supplied this band.
      (!enumerated || retained) &&
      h.module === "corp.defend_servers" &&
      h.actionId === action &&
      h.need === order.need &&
      (parent
        ? h.parent === parent.plan &&
          h.rootPlan === parent.plan &&
          h.root === parent.module &&
          h.rootKey === order.project
        : h.parent === null && h.root === h.module && h.rootPlan === h.plan),
  );
  // Retaining a service does not mean every action was enumerated.
  // A draw can survive first and the same plan can add the install later.
  const specialized = heads.length > 0 && !materialized;
  if (
    (retained && !eligible) ||
    (specialized && !heads.every((h) => specializedHead(w, h)))
  )
    throw Error("corp_explanation:ice_admission");
  return {
    id: order.id,
    proposal,
    eligible,
    retained,
    materialized,
    ...(specialized ? { specialized: true as const } : {}),
    heads: heads.map((h) => ({
      candidate: h.candidate,
      priority: h.priority,
      searched: h.searched,
      rejected: search.exclusions.filter((e) => e.candidate === h.candidate),
      recommended: w.comparison!.winner.candidate === h.candidate,
    })),
  };
}

export function explainIceRoutes(w: Frame, applied: CorpAgendaWindow) {
  const d = w.domain;
  if (!d || !w.planOffers || !w.comparison)
    throw Error("corp_explanation:ice_frame");
  const commands = iceCommands(w);
  const installation = explainIceInstallation(w, applied, commands);
  const r = d.resources;
  const actions = new Set(commands.map((a) => a.action));
  for (const list of [r.installations, r.initialCenters, d.exclusions]) {
    const ids = new Set<string>();
    for (const a of list) {
      if (!actions.has(a.actionId) || ids.has(a.actionId))
        throw Error("corp_explanation:ice_assessment");
      ids.add(a.actionId);
    }
  }

  for (const [j, p] of w.planOffers.trace.entries()) {
    const id = w.planOffers.bindings[j]?.actionId;
    if (
      p.defenseService !== undefined &&
      id &&
      actions.has(id) &&
      !r.services[p.defenseService]?.actions.includes(id)
    )
      throw Error("corp_explanation:ice_order");
  }
  const order = d.band.placement;
  if (order) {
    const eligible = r.services.filter((s) => d.band.eligible.includes(s.id));
    const ranked = new Set<string>();
    for (const { action, exact } of order.ranked) {
      const bound = eligible.some(
        (s) =>
          s.kind === "generic" &&
          s.actions.includes(action) &&
          (order.basis === "support"
            ? !exact && s.phase !== "install_ice"
            : exact?.service === s.id &&
              s.phase === "install_ice" &&
              s.budget?.knowledge === "known"),
      );
      if (!bound || ranked.has(action))
        throw Error("corp_explanation:ice_ranking");
      ranked.add(action);
    }
    if (order.basis === "central_pair") {
      const sites = order.selected.map(
        (id) => ranked.has(id) && commands.find((c) => c.action === id)?.site,
      );
      if (sites.length !== 2 || sites[0] !== "hq" || sites[1] !== "rd")
        throw Error("corp_explanation:ice_ranking");
    } else if (
      (order.basis === "exact" || order.basis === "support") &&
      (order.selected.length !== 1 ||
        order.ranked[0]?.action !== order.selected[0])
    )
      throw Error("corp_explanation:ice_ranking");
  }
  const winner = w.comparison.winner;
  const seen = new Set<string>();
  const routes = commands.map((command) => {
    const { action, site, source, cost } = command;
    function review(rows: typeof r.installations) {
      const row = rows.find((a) => a.actionId === action);
      if (!row) return null;
      if (
        row.source !== source ||
        row.fort !== site ||
        row.version !== applied.stateVersion
      )
        throw Error("corp_explanation:ice_assessment");
      return row.assessment;
    }
    const initial = review(r.initialCenters);
    const assessment = review(r.installations);
    const services = r.services.filter((s) => s.actions.includes(action));
    const orders = services.map((s) => {
      if (s.fort !== site) throw Error("corp_explanation:ice_order");
      return bindOrder(w, action, s, r.services.indexOf(s));
    });
    const issue = d.exclusions.find((e) => e.actionId === action);
    if (issue?.reason === "no_install_projection") {
      const remote = issue.remote;
      const sites = d.sites;
      const requested =
        sites.gate === "open" &&
        sites.target === site &&
        sites.capability === "improve_remote_protection_path";
      if (
        requested !== !!remote ||
        (remote &&
          (sites.gate !== "open" ||
            remote.source !== source ||
            remote.need.observedAtStateVersion !== applied.stateVersion ||
            remote.need.targetServerId !== site ||
            remote.need.needId !== sites.need ||
            remote.need.capability !== sites.capability ||
            remote.need.parentProjectId !== STRATEGIC_SCORE_REMOTE_PROJECT_ID))
      )
        throw Error("corp_explanation:ice_remote_need");
      const v = issue.staging;
      const budget = v.status === "skipped" ? null : v.budget;
      const staged = services.filter(
        (s) =>
          s.kind === "generic" &&
          s.phase === "install_defense_support" &&
          !s.budget,
      );

      if (
        (v.status === "declined" &&
          (v.reason === "unknown_remote_path" ||
          v.reason === "no_path_improvement"
            ? remote?.parent !== "remote"
            : (v.reason === "no_site_objective" ||
                v.reason === "no_remote_pressure") &&
              remote?.parent === "remote")) ||
        (v.status === "offered" &&
          remote &&
          (remote.parent === "remote"
            ? staged[0]?.project !== remote.need.parentProjectId ||
              staged[0]?.need !== remote.need.needId
            : !!staged[0]?.project || !!staged[0]?.need))
      )
        throw Error("corp_explanation:ice_remote_need");

      if (
        (assessment?.status !== "unknown" &&
          assessment?.status !== "effect_missing") ||
        (v.status === "offered"
          ? staged.length !== 1 || staged[0]!.id !== v.service
          : staged.length !== 0) ||
        (budget &&
          (!cost ||
            cost.credits !== budget.install ||
            cost.clicks + budget.clicksLeft !== w.features.clicks ||
            budget.install + budget.remaining !== w.features.corpCredits ||
            budget.gap !== Math.max(0, budget.rez - budget.remaining)))
      )
        throw Error("corp_explanation:ice_staging");
    }
    for (const h of d.search.heads) {
      if (h.module !== "corp.defend_servers" || h.actionId !== action) continue;
      if (
        seen.has(h.candidate) ||
        orders.filter((o) => o.heads.some((t) => t.candidate === h.candidate))
          .length !== 1 ||
        (h.candidate === winner.candidate &&
          (!matchesExecutedHead(h, applied) ||
            h.rootPlan !== winner.rootPlan ||
            h.need !== winner.need ||
            h.rootKey !== winner.rootKey))
      )
        throw Error("corp_explanation:ice_head");
      seen.add(h.candidate);
    }
    return { command, initial, assessment, orders };
  });
  if (
    winner.module === "corp.defend_servers" &&
    actions.has(winner.actionId) &&
    !seen.has(winner.candidate)
  )
    throw Error("corp_explanation:ice_head");
  return { routes, installation };
}
