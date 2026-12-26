import { planInstanceIdForProposal } from "../plans/plan-instance";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";
import { matchesExecutedHead } from "./corp-ice-competition";

type Frame = CorpStrategyBatch["windows"][number];
type Head = NonNullable<Frame["observation"]>["heads"][number];
type Domain = NonNullable<Frame["domain"]>;
type Binding = NonNullable<
  Domain["search"]["strategicChoice"]
>["bindings"][number];

const owner = "corp.score_agenda";

// The alternatives describe one reduction. Do not construct a new
// union of incompatible receipts when reading a private capture.
function boundOrigins(d: Domain) {
  const sources = d.reconciled.map((): readonly number[] => []);
  for (const [i, p] of d.discovered.entries()) {
    const { cut, via, reconciled: index } = p.selection;
    if (index === null) {
      if (via.length) throw Error("corp_explanation:score_selection");
      continue;
    }
    const route = d.reconciled[index];
    const known = sources[index];
    if (
      !route ||
      !known ||
      p.project !== route.project ||
      p.agenda !== route.agenda ||
      p.fort !== route.fort ||
      !via.length ||
      (cut === null && (via.length !== 1 || via[0] !== i)) ||
      (known.length
        ? known.length !== via.length || known.some((v, k) => v !== via[k])
        : new Set(via).size !== via.length ||
          via.some((v) => d.discovered[v]?.selection.reconciled !== index))
    )
      throw Error("corp_explanation:score_selection");
    sources[index] = via;
  }
  return sources;
}

// A project may move between forts. Resolve the actual parent in the final
// portfolio first, then follow the recorded reduction for this agenda/site.
// A supporter's own card and site need not be the agenda and its destination.
export function explainScoreRoutes(frame: Frame, applied: CorpAgendaWindow) {
  const d = frame.domain;
  const sources = d ? boundOrigins(d) : [];
  const routes =
    d?.reconciled.map((p, index) => {
      return {
        project: p.project,
        agenda: p.agenda,
        fort: p.fort,
        phase: p.phase,
        actions: p.actions,
        feasible: p.feasible,
        closeout: p.closeout,
        disposition: p.disposition,
        origins: sources[index]!,
      };
    }) ?? [];
  function link(h: Head, binding: Binding | undefined) {
    if (!d || h.beneficiary !== owner) return null;
    const parents = d.final.filter(
      (p) =>
        planInstanceIdForProposal({ moduleId: owner, dedupeKey: p.project }) ===
        h.root,
    );
    const parent = parents[0];
    const support = h.plan !== h.root;
    if (
      parents.length !== 1 ||
      !parent ||
      (support ? !h.need : h.executor !== owner) ||
      (h.stage === "submitted" &&
        !frame.observation?.admission?.plans.some(
          (entry) =>
            entry.plan === h.plan &&
            entry.module === h.executor &&
            entry.need === h.need &&
            entry.heads.includes(h.action),
        )) ||
      (h.beforeScoreTrial &&
        (h.beforeScoreTrial.project !== parent.project ||
          h.beforeScoreTrial.agenda !== parent.agenda ||
          h.beforeScoreTrial.fort !== parent.fort)) ||
      (binding &&
        ((binding.additionalScore === true) !==
          (h.stage === "additional" && !support) ||
          (binding.additionalScore === true) !== !!h.beforeScoreTrial ||
          binding.plan !== h.plan ||
          binding.root !== h.root ||
          binding.need !== h.need ||
          binding.action !== h.action ||
          binding.invocation !== h.invocation))
    )
      throw Error("corp_explanation:score_parent");
    const direct = !support && parent.phase === "install_agenda";
    if (
      direct &&
      (!parent.actions.includes(h.action) ||
        !frame.observation?.legal.some(
          (a) =>
            a.action === h.action &&
            a.type === "install_card" &&
            a.source === parent.agenda &&
            a.site === parent.fort,
        ))
    )
      throw Error("corp_explanation:score_install");
    const route = routes.findIndex(
      (p) =>
        p.project === parent.project &&
        p.agenda === parent.agenda &&
        p.fort === parent.fort &&
        p.phase === parent.phase &&
        (support || p.actions.includes(h.action)),
    );
    // A later owner can introduce a distinct step. Never attribute it
    // to the first proposal with the same project ID.
    const origins =
      route < 0
        ? []
        : routes[route]!.origins.filter(
            (i) => support || d.discovered[i]!.actions.includes(h.action),
          );
    const resolution = applied.resolution;
    const executed =
      (h.stage === "submitted" || h.stage === "additional") &&
      resolution.kind === "plan" &&
      resolution.candidateId === h.candidate &&
      applied.actionId === h.action;
    if (executed) {
      const winner = frame.comparison!.winner;
      if (
        !matchesExecutedHead(winner, applied) ||
        winner.rootPlan !== h.root ||
        winner.plan !== h.plan ||
        winner.rootKey !== parent.project ||
        winner.module !== h.executor ||
        winner.need !== h.need
      )
        throw Error("corp_explanation:score_execution");
    }
    return {
      project: parent.project,
      route: route < 0 ? null : route,
      origins,
      support,
      additional: binding?.additionalScore === true,
      executed,
    };
  }
  return { routes, link };
}
