import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import { matchesExecutedHead } from "./corp-ice-competition";
import { corpScorePriorityByBasis } from "../corp/score/corp-score-priority";

type Frame = CorpStrategyBatch["windows"][number];
type Domain = NonNullable<Frame["domain"]>;
type Head = Domain["search"]["heads"][number];
const unknown = { category: "unproven", reason: "missing_evidence" } as const;

function scoreCause(d: Domain, h: Head, version: number) {
  const projects = d.final.filter((p) => p.project === h.rootKey);
  const p = projects.length === 1 ? projects[0] : undefined;
  const u = p?.urgency;
  if (!p || !u) return unknown;
  if (
    u.version !== version ||
    u.priority !== h.priority ||
    corpScorePriorityByBasis[u.basis] !== h.priority ||
    (h.module === h.root && !p.actions.includes(h.actionId)) ||
    (h.module === "corp.defend_servers" &&
      !d.resources.services.some(
        (s) =>
          s.project === p.project &&
          s.need === h.need &&
          s.actions.includes(h.actionId),
      )) ||
    u.causes.some(
      (c) =>
        c.version !== version ||
        c.project !== p.project ||
        !p.actions.includes(c.action),
    )
  )
    throw Error("corp_priority:score_binding");
  const source = { project: p.project, fort: p.fort, agenda: p.agenda };
  switch (u.basis) {
    case "win":
      return { ...source, category: "win", reason: u.basis } as const;
    case "advance_before_draw_rescue":
    case "last_draw_survival":
    case "terminal_protection":
    case "prevent_steal":
      return { ...source, category: "loss", reason: u.basis } as const;
    case "closeout":
    case "pressure": {
      if (u.basis === "closeout" && !p.pressure)
        return { ...source, category: "urgency", reason: u.basis } as const;
      const causes =
        h.module === h.root
          ? u.causes.filter((c) => c.action === h.actionId)
          : u.causes;
      if (!p.pressure || causes.length !== 1) return unknown;
      const { action, reason } = causes[0]!;
      const category =
        reason === "last_draw_window" ||
        reason === "current_turn_only" ||
        reason === "forced_discard"
          ? ("deadline" as const)
          : ("urgency" as const);
      // A regular same-turn score may also be the last possible score.
      if (category === "urgency" && u.basis === "closeout")
        return { ...source, category, reason: u.basis } as const;
      return { ...source, category, reason, origin: action };
    }
    case "ordinary":
      return unknown;
    default:
      return { ...source, category: "urgency", reason: u.basis } as const;
  }
}

function defenseCause(d: Domain, h: Head, version: number) {
  const services = d.resources.services.filter(
    (s) =>
      s.kind === "generic" &&
      (h.module === "corp.economy"
        ? s.id === h.need
        : d.band.eligible.includes(s.id) && s.actions.includes(h.actionId)),
  );
  const first = services.length === 1 ? services[0] : undefined;
  const prep = first?.urgency?.preparation;
  const targets = prep
    ? d.resources.services.filter(
        (s) =>
          s.kind === "generic" &&
          s.phase === "install_ice" &&
          s.fort === first?.fort &&
          d.band.eligible.includes(s.id) &&
          s.actions.includes(prep.install) &&
          d.resources.steps.some(
            (a) =>
              a.version === version &&
              a.actionId === prep.install &&
              a.source === prep.ice &&
              a.fort === s.fort &&
              a.placement === "ice",
          ),
      )
    : services;
  const s = targets.length === 1 ? targets[0] : undefined;
  const u = s?.urgency;
  if (!s || !u) return unknown;
  if (u.priority !== h.priority) throw Error("corp_priority:defense_binding");
  const source = {
    service: s.id,
    fort: s.fort,
    phase: s.phase,
    ...(prep ? { install: prep.install } : {}),
  };
  const interrupt = d.binding.interruption;
  if (interrupt?.candidate === h.candidate) {
    if (
      h.priority !== "P3" ||
      interrupt.service !== s.id ||
      interrupt.fort !== s.fort
    )
      throw Error("corp_priority:interruption_binding");
    return {
      ...source,
      category: "deadline",
      reason: "second_central",
      credits: interrupt.credits,
      clicks: interrupt.clicks,
    } as const;
  }
  if (u.terminal || u.pressure === "terminal")
    return {
      ...source,
      category: "loss",
      reason: u.terminal ? "block_steal" : "terminal_central",
    } as const;
  if (u.horizon) {
    const { observedAtStateVersion, currentDeckCount, requiredDrawCount } =
      u.horizon;
    if (observedAtStateVersion !== version)
      throw Error("corp_priority:horizon_binding");
    return {
      ...source,
      category: currentDeckCount < requiredDrawCount ? "deadline" : "urgency",
      reason: "archive_horizon",
      currentDeckCount,
      requiredDrawCount,
    } as const;
  }
  const reason = u.support
    ? "install_support"
    : u.tax
      ? "scoreline_tax"
      : (u.pressure ?? (u.urgent ? "urgent_defense" : null));
  return reason
    ? ({ ...source, category: "urgency", reason } as const)
    : unknown;
}

function economyCause(d: Domain, h: Head, version: number) {
  const rows = d.resources.admittedIncome.filter(
    (n) => n.id === h.rootKey && !n.parent && n.actions.includes(h.actionId),
  );
  const n = rows.length === 1 ? rows[0] : undefined;
  if (!n) return unknown;
  if (n.obligation) {
    const payment = d.resources.payment;
    if (
      !payment ||
      payment.version !== version ||
      n.obligation.stateVersion !== version ||
      n.kind !== "reserve" ||
      h.priority !== "P1" ||
      n.deadline !== "current_turn" ||
      payment.due !== n.obligation.creditsDue ||
      n.target !== payment.due ||
      payment.due <= payment.free ||
      n.gap !== payment.due - payment.free
    )
      throw Error("corp_priority:obligation_binding");
    return {
      category: "loss",
      reason: "end_turn_payment",
      due: payment.due,
      free: payment.free,
    } as const;
  }
  if (h.priority === "P3") {
    if (
      n.kind === "resolve_reserve_withdrawal" ||
      n.kind === "resolve_automatic_run_income" ||
      n.kind === "resolve_normal_advance_reward" ||
      n.kind === "resolve_start_rez_choice"
    )
      return { category: "urgency", reason: n.kind } as const;
    if (n.campaign?.cadence === "immediate_on_rez" && n.phase === "rez")
      return { category: "urgency", reason: "immediate_on_rez" } as const;
  }
  return unknown;
}

// Follow the beneficiary even if another module supplies the first action.
// A priority class, a payment horizon or an urgency flag alone proves no expiry.
export function priorityCause(d: Domain, h: Head, version: number) {
  const supported = (owner: string | null) =>
    owner === "corp.score_agenda" ||
    owner === "corp.defend_servers" ||
    owner === "corp.economy";
  if (h.tactical) {
    const t = h.tactical;
    if (
      !h.root ||
      !h.rootKey ||
      t.key !== h.rootKey ||
      t.owner !== h.root ||
      t.action !== h.actionId ||
      t.version !== version ||
      t.priority !== h.priority ||
      (h.plan === h.rootPlan ? h.parent !== null : h.parent !== h.rootPlan) ||
      (t.reason === "flatline" &&
        (h.parent !== h.rootPlan ||
          t.need !== h.need ||
          t.module !== h.module)) ||
      planInstanceIdForProposal({ moduleId: h.root, dedupeKey: h.rootKey }) !==
        h.rootPlan ||
      !d.resources.steps.some(
        (s) => s.actionId === t.action && s.version === version,
      )
    )
      throw Error("corp_priority:tactical_binding");
    if (t.reason === "flatline")
      return {
        category: "win",
        reason: t.reason,
        guarantee: t.guarantee,
        route: t.route,
      } as const;
    if (
      t.reason === "virus_draw" ||
      t.reason === "restore_draw" ||
      t.reason === "empty_rd"
    )
      return { category: "loss", reason: t.reason } as const;
    return { category: "urgency", reason: t.reason } as const;
  }
  if (!supported(h.root) || !supported(h.module)) return unknown;
  const executor = d.admission.plans.find((p) => p.plan === h.plan);
  if (
    !executor ||
    executor.module !== h.module ||
    executor.parent !== h.parent ||
    executor.need !== h.need ||
    !executor.heads.includes(h.actionId) ||
    (h.plan === h.rootPlan ? h.parent !== null : h.parent !== h.rootPlan) ||
    !d.admission.plans.some(
      (p) =>
        p.plan === h.rootPlan && p.module === h.root && p.key === h.rootKey,
    ) ||
    !d.resources.steps.some(
      (s) => s.actionId === h.actionId && s.version === version,
    ) ||
    (h.module === "corp.economy" &&
      h.root !== h.module &&
      !d.resources.admittedIncome.some(
        (n) =>
          n.id === executor.key &&
          n.parent &&
          n.parent.module === h.root &&
          n.parent.plan === h.rootPlan &&
          n.parent.need === h.need &&
          n.actions.includes(h.actionId),
      ))
  )
    throw Error("corp_priority:root_binding");
  switch (h.root) {
    case "corp.score_agenda":
      return scoreCause(d, h, version);
    case "corp.defend_servers":
      return defenseCause(d, h, version);
    case "corp.economy":
      return economyCause(d, h, version);
    default:
      return unknown;
  }
}

export function explainPriorities(w: Frame, applied: CorpAgendaWindow) {
  const d = w.domain;
  return w
    .observation!.heads.filter(
      (h) =>
        (h.stage === "submitted" || h.stage === "additional") &&
        ["P1", "P2", "P3"].includes(h.priority),
    )
    .map((h) => {
      const row = d?.search.heads.find((s) => s.candidate === h.candidate);
      if (
        row &&
        (row.actionId !== h.action ||
          row.rootPlan !== h.root ||
          row.root !== h.beneficiary ||
          row.plan !== h.plan ||
          row.module !== h.executor ||
          row.need !== h.need ||
          row.priority !== h.priority)
      )
        throw Error("corp_priority:head_binding");
      return {
        candidate: h.candidate,
        action: h.action,
        priority: h.priority,
        beneficiary: h.beneficiary,
        executor: h.executor,
        root: h.root,
        need: h.need,
        executed:
          !!row &&
          applied.selection === "direct" &&
          matchesExecutedHead(row, applied),
        cause: d && row ? priorityCause(d, row, applied.stateVersion) : unknown,
      };
    });
}
