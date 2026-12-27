import assert from "node:assert/strict";
import { firstScoreReview } from "./corp-score-review.mts";
import { reserveGap } from "./corp-economy-report.mts";
import { scoreBeforeRemote } from "./corp-remote-report.mts";
import type { CorpDecisionExplanation as Window } from "../../packages/ai/src/simulation";

// These records describe one actual command. A project ID or a shared money
// click alone cannot identify the plan that received the command.
function installations(w: Window) {
  const o = w.observation;
  const hq = new Set(o.hqAgendas.map((c) => c.source));
  return o.legal
    .filter((a) => a.type === "install_card" && hq.has(a.source))
    .map((a) => {
      const paths = w.proposals.flatMap((p) => {
        if (
          p.stage !== "score_discovery" ||
          p.purpose.module !== "corp.score_agenda" ||
          p.purpose.milestone !== "install_agenda" ||
          p.binding.actionId !== a.action
        )
          return [];
        const origin = p.scoreOrigin!;
        const score = w.score[origin]!;
        assert(
          score.agenda === a.source &&
            score.fort === a.site &&
            score.actions.includes(a.action),
          "series:install_origin",
        );
        const owner = o.ownerDecisions.find(
          (x) => x.scoreOrigin === origin && x.action === a.action,
        );
        const { first: initial, check } = firstScoreReview(w, p);
        const first =
          owner && !owner.retained
            ? owner.reason
            : !initial.feasible
              ? initial.disposition
              : null;
        const pair =
          check?.pair == null ? undefined : o.windowPairs[check.pair];
        const quote = p.purpose.installation;
        const gap = p.budget.creditGap;
        const complete =
          score.installStatus === "known" &&
          score.protection?.knowledge !== "unknown" &&
          pair?.wait.knowledge === "known" &&
          pair.install.knowledge === "known" &&
          !!quote &&
          quote.outcome !== "revalidate" &&
          p.outcome !== "unresolved";
        const cut = score.selection.cut;
        return [
          {
            origin,
            project: score.project,
            first,
            disposition: score.disposition,
            timing: quote,
            points: score.points,
            gap,
            complete,
            purpose: check?.purpose ?? null,
            comparison: check?.pair ?? null,
            wait: pair?.wait.knowledge ?? null,
            install: pair?.install.knowledge ?? null,
            installStatus: score.installStatus,
            protection: score.protection,
            cut,
            via: score.selection.via,
            outcome: p.outcome,
            reason: p.reason,
            admitted: p.outcome === "retained",
            feasible: score.feasible,
          },
        ];
      });
      const offers = w.candidates.filter((c) => c.action === a.action);
      const executed = w.execution.action === a.action;
      const exclusion =
        o.admission?.excluded.filter((x) => x.actionId === a.action) ?? [];
      const reentered =
        paths.some((p) => p.first !== null) &&
        (paths.some((p) => p.admitted) ||
          offers.some((c) => c.outcome === "presented"));
      const route = w.scoreRoutes.some(
        (r) =>
          r.phase === "install_agenda" &&
          r.feasible &&
          r.actions.includes(a.action),
      );
      const ready = o.admission?.plans.some(
        (p) =>
          p.viability === "ready" &&
          (p.enumerated.includes(a.action) ||
            p.specialized.includes(a.action) ||
            p.heads.includes(a.action)),
      );
      const available =
        route || !!ready || offers.some((c) => c.outcome === "presented");
      return {
        ...a,
        paths,
        offers,
        exclusion,
        executed,
        reentered,
        available,
        safeguards: o.safekeeping.filter((x) => x.action === a.action),
        selectedBy: offers
          .filter((c) => c.score?.executed)
          .flatMap((c) => c.score!.origins),
        final: executed
          ? "executed"
          : available
            ? "not_selected"
            : exclusion.length
              ? "excluded"
              : "open",
      };
    });
}
type Installs = ReturnType<typeof installations>;
function scoring(installs: Installs) {
  const objections = installs.flatMap((a) =>
    a.paths.filter((p) => p.first !== null),
  );
  const gaps = objections.filter((p) => p.gap !== null && p.gap > 0);
  const bounded = objections.filter(
    (p) => p.complete && !(p.gap !== null && p.gap > 0),
  );
  return {
    opportunity: installs.length > 0,
    affected: bounded.length > 0,
    objection: objections.length > 0,
    open:
      installs.some((a) => !a.paths.length || a.final === "open") ||
      objections.some((p) => !p.complete),
    fundingGap: gaps.length > 0,
    reentered: installs.some((a) => a.reentered),
    executedAfterObjection: installs.some((a) => a.reentered && a.executed),
    excluded: installs.some(
      (a) => a.final === "excluded" && a.paths.some((p) => p.first !== null),
    ),
    reasons: [...new Set(objections.map((p) => p.first!))],
  };
}

function priority(w: Window, installs: Installs) {
  const p = w.priorities.find((x) => x.priority === "P3" && x.executed);
  const clash =
    !!p &&
    p.cause.category === "urgency" &&
    installs.length > 0 &&
    !installs.some((a) => a.executed);
  // A route that vanished before scoring is not an alternative to P3.
  // If both survive, only a new run before admission could establish cause.
  const duel = clash && installs.some((a) => a.available);
  const uncertain = clash && installs.some((a) => a.final === "open");
  return {
    opportunity: clash,
    affected: duel,
    open: duel || uncertain,
    duel,
    finding: !clash
      ? "outside"
      : duel
        ? "requires_pre_admission_trial"
        : uncertain
          ? "unknown"
          : "already_excluded",
    priority: p ?? null,
    creditUse: w.creditUse,
  };
}

function exposure(w: Window, installs: Installs) {
  const { windowPairs, windowChecks } = w.observation;
  const comparisons = windowChecks.map((check) => {
    if (check.pair === null) return { check, wait: null, install: null };
    const pair = windowPairs[check.pair]!;
    assert(
      pair &&
        pair.action === check.action &&
        pair.version === w.version &&
        pair.project === check.project,
      "series:window_pair",
    );
    return { check, wait: pair.wait, install: pair.install };
  });
  const x = w.agendaExposure;
  // summarizeAgendaWindows has already reconciled physical copies, maximum
  // and expectation paths. Never add mutually exclusive projections.
  const known = comparisons
    .flatMap((c) => [c.wait, c.install])
    .filter((s) => s !== null && s.knowledge === "known");
  const opportunity = comparisons.length > 0 || installs.length > 0;
  return {
    opportunity,
    affected: known.some((s) => s.maximum > 0 || s.exposure > 0 || s.terminal),
    open:
      opportunity &&
      (!x ||
        x.open ||
        comparisons.some((c) => !c.wait) ||
        installs.some((a) => !windowChecks.some((c) => c.action === a.action))),
    points: x?.identifiedPoints ?? null,
    copies: x?.agendas ?? [],
    rd: x?.rd ?? null,
    terminal: x?.terminal ?? null,
    comparisons,
  };
}

function search(w: Window, installs: Installs) {
  const o = w.observation;
  const actual = o.ownerDecisions.filter(
    (x) => x.assessment?.purpose === "agenda_search",
  );
  const gate = actual.find(
    (x) =>
      x.assessment?.stage === "need" &&
      ["hq_agenda", "hq_and_remote"].includes(x.reason),
  );
  const trial = o.withoutHqVeto;
  assert(
    trial && (gate ? trial.length > 0 : trial.length === 0),
    "series:search_trial",
  );
  const routes = trial.filter(
    (x) => x.retained && x.assessment?.stage === "route",
  );
  const admitted = trial.filter(
    (x) => x.retained && x.assessment?.stage === "admission",
  );
  for (const a of admitted)
    assert(
      o.legal.some((x) => x.action === a.action) &&
        routes.some((r) => r.subject === a.subject && r.action === a.action),
      "series:search_route",
    );
  const unknown =
    trial.some((t) => t.assessment?.knowledge === "unknown") ||
    routes.some(
      (r) =>
        !trial.some(
          (t) =>
            t.assessment?.stage === "admission" &&
            t.action === r.action &&
            t.subject === r.subject,
        ),
    );
  // An engine timing quote only proves a shortage on the ordinary path.
  // A second agenda, an accelerated project or a missing quote prevents proof.
  const horizon = o.hqAgendas.map((c) => {
    const tests = installs.filter((a) => a.source === c.source);
    const quicker =
      tests.some((a) => a.paths.some((p) => p.feasible && p.admitted)) ||
      w.scoreRoutes.some((r) => r.agenda === c.source && r.feasible);
    const short =
      tests.length > 0 &&
      tests.every(
        (a) =>
          a.timing &&
          a.timing.advancementRequirement >
            a.timing.maximumCurrentTurnAdvances +
              a.timing.nextCorpTurnFlexibleClicks,
      );
    return {
      ...c,
      short,
      quicker,
      missing: !tests.length || tests.some((a) => !a.timing),
    };
  });
  const slow =
    horizon.length > 0 && horizon.every((h) => h.short && !h.quicker);
  const canSearch = admitted.length > 0;
  return {
    opportunity: !!gate,
    affected: !!gate && slow && canSearch,
    open: !!gate && (unknown || (canSearch && horizon.some((h) => h.missing))),
    actual,
    trial,
    horizon,
    slow,
    canSearch,
  };
}

// Preserve the first veto and both net figures. A positive earlier estimate
// cannot by itself rule out a later site or funding veto.
function income(w: Window) {
  const { payment, refusals, conditional } = w.incomeChecks;
  const campaigns = w.investments.map(({ check: c, order }) => {
    const reserve =
      c.result === "campaign_consumes_rez_reserve" ||
      c.result === "campaign_loses_central_protection" ||
      c.result === "campaign_score_reserve";
    const risk =
      c.result === "campaign_net_loss" || c.result === "campaign_break_even";
    const quote = c.reserveComparison ?? c.payback;
    const gap = reserveGap(c);
    const potential = reserve
      ? quote?.projectedNetCredits
      : risk
        ? quote?.unadjustedProjectedNetCredits
        : undefined;
    const executed = c.action === w.execution.action;
    const candidate =
      !executed &&
      (reserve || risk) &&
      potential !== undefined &&
      potential > 0;
    const pending =
      !executed &&
      (reserve || risk
        ? potential === undefined || potential > 0
        : c.result.includes("unknown") || c.result.includes("unproven"));
    return {
      check: c,
      order,
      executed,
      candidate,
      gap,
      reserve,
      risk,
      pending,
      net: quote?.projectedNetCredits ?? null,
      netBeforeRisk: quote?.unadjustedProjectedNetCredits ?? null,
    };
  });
  const available = w.income.filter((x) => x.gain > 0);
  return {
    opportunity: !!(
      available.length ||
      campaigns.some((c) => c.check.setup) ||
      conditional.length ||
      refusals.length
    ),
    affected: campaigns.some((c) => c.candidate),
    open:
      campaigns.some((c) => c.pending) ||
      refusals.some((f) => !f.executedElsewhere && f.quote.net === null),
    reserve: campaigns.some((c) => c.reserve),
    risk: campaigns.some((c) => c.risk),
    available,
    campaigns,
    payment,
    conditional,
    refusals,
    creditUse: w.creditUse,
  };
}

function forts(w: Window, later: () => Window[]) {
  const d = w.defense;
  const routes =
    d?.routes.flatMap((r) => {
      const { site, action } = r.command;
      if (!site || site === "hq" || site === "rd" || site === "archives")
        return [];
      const executed = w.execution.action === action;
      const alternatives = r.orders.flatMap((order) => {
        const offer = w.proposals[order.proposal]!;
        assert(
          offer.binding.actionId === action && offer.binding.fort === site,
          "series:fort_order",
        );
        const heads = w.candidates.filter((c) =>
          order.heads.some((h) => h.candidate === c.candidate),
        );
        // The global status may belong to a different purpose of the same ICE.
        assert(
          offer.purpose.module === "corp.defend_servers",
          "series:fort_owner",
        );
        const funded = offer.purpose.funded;
        const progress = offer.purpose.effect;
        const displaced =
          scoreBeforeRemote(w, r, order)?.scoreAction === w.execution.action;
        const competing =
          displaced || heads.some((c) => c.outcome === "presented");
        return [
          { order, offer, heads, funded, progress, competing, displaced },
        ];
      });
      const lost = !executed && alternatives.some((a) => a.competing);
      // Do not match successive new_remote offers as if they were one fort.
      const subsequent =
        lost && site !== "new_remote"
          ? later().find((z) =>
              z.proposals.some(
                (p) =>
                  p.stage === "score_discovery" &&
                  p.binding.fort === site &&
                  p.purpose.milestone === "install_agenda" &&
                  p.reason === "corp_score_protection_required",
              ),
            )?.index
          : null;
      const uncertain =
        !executed &&
        (r.assessment === null ||
          r.assessment.status === "unknown" ||
          (lost &&
            alternatives.some((a) => a.competing && a.funded !== false)) ||
          alternatives.some(
            (a) =>
              a.heads.length > 0 &&
              a.heads.every((c) => c.outcome === "follow_up_only"),
          ));
      return [{ ...r, alternatives, executed, lost, subsequent, uncertain }];
    }) ?? [];
  return {
    opportunity: routes.length > 0,
    affected: routes.some(
      (r) =>
        r.lost &&
        r.subsequent != null &&
        r.alternatives.some(
          (a) => a.competing && a.funded && a.progress === "progress",
        ),
    ),
    open: routes.some((r) => r.uncertain),
    routes,
    installation: d?.installation,
    choice: d?.band.decision,
    sites: w.proposals.filter((p) => p.stage === "remote_site"),
    objections: d?.excluded.filter((x) => "remote" in x && x.remote),
    executed: w.execution.action,
  };
}
export function reviewDecision(w: Window, windows: Window[]) {
  const installs = installations(w);
  return {
    index: w.index,
    turn: w.turn,
    version: w.version,
    execution: w.execution,
    installs,
    gaps: w.agendaGaps,
    score: scoring(installs),
    priority: priority(w, installs),
    income: income(w),
    exposure: exposure(w, installs),
    search: search(w, installs),
    fort: forts(w, () => windows.filter((z) => z.index > w.index)),
  };
}
export type Diagnosis = ReturnType<typeof reviewDecision>;
