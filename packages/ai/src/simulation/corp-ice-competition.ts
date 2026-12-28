import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";

type Domain = Required<Omit<CorpStrategyProbe, "independentActions">> & Pick<CorpStrategyProbe, "independentActions">;
type Route = Domain["defense"][number];
type Head = Domain["search"]["heads"][number];

// Same physical card, two different destinations. Filter capabilities,
// funding and actual search competition separately. No inferred credit cost.
function executable(route: Route) {
  return (
    route.funded &&
    route.preserves &&
    route.effect !== "no_progress" &&
    route.disposition !== "funding_only"
  );
}

function bound(head: Head, route: Route) {
  return (
    head.module === "corp.defend_servers" &&
    head.actionId === route.actionId &&
    (route.purpose === "central"
      ? head.need === null && head.parent === null
      : head.need === route.need &&
        head.parent === head.rootPlan &&
        head.root === "corp.score_agenda" &&
        head.rootKey === route.project)
  );
}

export function matchesExecutedHead(head: Head, window: CorpAgendaWindow) {
  const resolution = window.resolution;
  return (
    resolution.kind === "plan" &&
    resolution.stateVersion === window.stateVersion &&
    head.candidate === resolution.candidateId &&
    head.plan === resolution.planId &&
    head.step === resolution.stepId &&
    head.actionId === resolution.actionId &&
    (window.selection !== "direct" || window.actionId === resolution.actionId)
  );
}

export function inspectIceCompetition(
  domain: Domain,
  window: CorpAgendaWindow,
) {
  const { defense, central, search } = domain;
  const resolution = window.resolution;
  if (resolution.kind !== "plan")
    throw Error("corp_strategy:missing_resolution");
  const winner = search.heads.find(
    (h) => h.candidate === resolution.candidateId,
  );
  if (!winner || !matchesExecutedHead(winner, window))
    throw Error("corp_strategy:unbound_winner");
  // The protected agenda can still be blocked at the moment when its
  // prerequisite is executable. Record that first step before looking for
  // surviving central routes. This is not a forecast of the next position.
  const protectionEntries = defense
    .filter((r) => r.purpose === "score")
    .map((route) => {
      const project = domain.final.find(
        (p) =>
          p.project === route.project &&
          p.fort === route.fort &&
          p.protection?.id === route.need,
      );
      const protectionFirst =
        !!project?.agenda &&
        !project.feasible &&
        project.phase === "install_agenda" &&
        project.disposition === "corp_score_protection_required" &&
        project.protection?.funded === false;
      const centralOffers = domain.legalIce
        .filter(
          (a) => a.ice === route.ice && (a.fort === "hq" || a.fort === "rd"),
        )
        .map((a) => ({
          fort: a.fort,
          projected: defense.some(
            (r) => r.purpose === "central" && r.actionId === a.actionId,
          ),
          filters: domain.exclusions
            .filter((e) => e.actionId === a.actionId)
            .map((e) => e.reason),
        }));
      return {
        actionId: route.actionId,
        project: route.project,
        need: route.need,
        agenda: project?.agenda ?? null,
        agendaAdmitted: !!project?.agenda && project.feasible,
        protectionFirst,
        fundedStep: executable(route) && route.effect === "satisfied",
        selected: window.selection === "direct" && bound(winner, route),
        centralOffers,
      };
    });
  const pairs = defense
    .filter((r) => r.purpose === "central")
    .flatMap((z) =>
      defense
        .filter(
          (w) => w.purpose === "score" && w.ice === z.ice && w.fort !== z.fort,
        )
        .map((w) => {
          const entry = protectionEntries.find(
            (p) =>
              p.actionId === w.actionId &&
              p.project === w.project &&
              p.need === w.need,
          );
          const zHeads = search.heads.filter((h) => bound(h, z));
          const wHeads = search.heads.filter((h) => bound(h, w));
          const chosen =
            window.selection !== "direct"
              ? "randomized"
              : zHeads.includes(winner)
                ? "central"
                : wHeads.includes(winner)
                  ? "score"
                  : "other";
          const reason = () => {
            if (
              central.status !== "known" ||
              (z.fort !== "hq" && z.fort !== "rd") ||
              central[z.fort].threat === "none"
            )
              return "central_need_unproven";
            if (!entry || (!entry.agendaAdmitted && !entry.protectionFirst))
              return "score_need_unproven";
            if (!executable(z) || !entry.fundedStep)
              return "funding_or_progress";
            // A spare route makes scarcity uncertain until the joint budget is proven.
            if (
              defense.some(
                (r) =>
                  r.ice !== z.ice &&
                  executable(r) &&
                  ((r.purpose === "central" && r.fort === z.fort) ||
                    (r.purpose === "score" &&
                      r.project === w.project &&
                      r.need === w.need)),
              )
            )
              return "alternative_ice";
            if (!zHeads.length || !wHeads.length) return "missing_head";
            if (resolution.continuation || window.retained) return "committed";
            if (window.selection !== "direct") return "randomized";
            if (["P0", "P1", "P2", "P3"].includes(winner.priority))
              return "higher_priority";
            if (
              !zHeads.some((h) => h.searched) ||
              !wHeads.some((h) => h.searched)
            )
              return "not_in_search";
            if (chosen === "other") return "third_winner";
            if (
              search.selected !== winner.candidate ||
              !zHeads.some(
                (h) => h.priority === winner.priority && h.equalToWinner,
              ) ||
              !wHeads.some(
                (h) => h.priority === winner.priority && h.equalToWinner,
              )
            )
              return "different_priority";
            return entry.protectionFirst ? "protection_first" : "comparable";
          };
          return {
            ice: z.ice,
            central: z.fort,
            remote: w.fort,
            project: w.project,
            centralAction: z.actionId,
            remoteAction: w.actionId,
            need: w.need,
            chosen,
            reason: reason(),
          };
        }),
    );
  return { winner, protectionEntries, pairs };
}

export function requireCorpDomain(probe: CorpStrategyProbe): Domain {
  const {
    sites,
    discovered,
    band,
    admission,
    resources,
    central,
    direct,
    reconciled,
    final,
    defense,
    search,
    legalIce,
    protection,
    exclusions,
    binding,
  } = probe;
  if (
    !sites ||
    !discovered ||
    !band ||
    !admission ||
    !resources ||
    !central ||
    !direct ||
    !reconciled ||
    !final ||
    !defense ||
    !search ||
    !legalIce ||
    !protection ||
    !exclusions ||
    !binding
  )
    throw Error("corp_strategy:incomplete_domain");
  return {
    sites,
    discovered,
    band,
    admission,
    resources,
    central,
    direct,
    reconciled,
    final,
    defense,
    search,
    legalIce,
    protection,
    exclusions,
    binding,
  };
}
