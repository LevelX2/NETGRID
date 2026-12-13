import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import type { CorpAgendaWindow } from "./corp-agenda-recorder";

type Domain = Required<CorpStrategyProbe>;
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
  if (
    !winner ||
    winner.plan !== resolution.planId ||
    winner.step !== resolution.stepId ||
    winner.actionId !== resolution.actionId ||
    (window.selection === "direct" && window.actionId !== resolution.actionId)
  )
    throw Error("corp_strategy:unbound_winner");
  const pairs = defense
    .filter((r) => r.purpose === "central")
    .flatMap((z) =>
      defense
        .filter(
          (w) => w.purpose === "score" && w.ice === z.ice && w.fort !== z.fort,
        )
        .map((w) => {
          const project = domain.final.find(
            (p) =>
              p.project === w.project &&
              p.fort === w.fort &&
              p.protection?.id === w.need,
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
            if (!project?.feasible || !project.agenda)
              return "score_need_unproven";
            if (!executable(z) || !executable(w)) return "funding_or_progress";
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
            return "comparable";
          };
          return {
            ice: z.ice,
            central: z.fort,
            remote: w.fort,
            project: w.project,
            centralAction: z.actionId,
            remoteAction: w.actionId,
            chosen,
            reason: reason(),
          };
        }),
    );
  return { winner, pairs };
}

export function requireCorpDomain(probe: CorpStrategyProbe): Domain {
  const {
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
