import {
  destination,
  offerStep,
  supportParent,
  type CorpOfferDomain,
  type OfferRow,
} from "./corp-plan-offer-contract";
import { scoreReserve } from "./corp-score-offers";

type Resources = CorpOfferDomain["resources"];
type Shield = Resources["scans"][number]["routes"][number]["budget"];
type Service = Resources["services"][number];

export function defenseOffers(d: CorpOfferDomain) {
  const r = d.resources,
    rows: OfferRow[] = [];
  function retained(
    stage: "central_scan" | "protection_scan" | "defense_service",
    service: Service,
  ): OfferRow["trace"] {
    return {
      stage,
      outcome: "retained",
      reason: service.kind,
      defenseService: r.services.indexOf(service),
    };
  }

  // A later preparation can have the same card, site and even milestone.
  // It cannot make an earlier protection assessment productive.
  function centralTrace(
    c: Resources["initialCenters"][number],
  ): OfferRow["trace"] {
    const stage = "central_scan";
    const a = c.assessment;
    if (a.status === "unknown")
      return a.quoteFailure
        ? {
            stage,
            outcome: "uncertified",
            reason: a.reason,
            quoteFailure: a.quoteFailure,
          }
        : { stage, outcome: "unresolved", reason: a.reason };
    if (a.status === "effect_missing")
      return { stage, outcome: "removed", reason: a.reason };
    const service = r.services.find(
      (s) =>
        s.kind === "generic" &&
        s.phase === "install_ice" &&
        s.budget &&
        s.fort === c.fort &&
        s.project === null &&
        s.need === null &&
        s.actions.includes(c.actionId),
    );
    if (service) return retained(stage, service);
    const dropped = d.exclusions.find((e) => e.actionId === c.actionId);
    if (dropped) return { stage, outcome: "removed", reason: dropped.reason };
    return a.status === "productive"
      ? {
          stage,
          outcome: "unresolved",
          reason: "central_selection_unconfirmed",
        }
      : { stage, outcome: "removed", reason: a.status };
  }

  function protectionTrace(
    scan: Resources["scans"][number],
    { actionId, budget }: Resources["scans"][number]["routes"][number],
    fort: string,
  ): OfferRow["trace"] {
    const stage = "protection_scan";
    const { project, need } = scan;
    if (scan.selection !== "examined")
      return { stage, outcome: "removed", reason: scan.selection };
    if (budget.knowledge === "unknown")
      return {
        stage,
        outcome: budget.quoteFailure ? "uncertified" : "unresolved",
        reason: budget.reason,
      };
    if (budget.effect === "no_progress")
      return { stage, outcome: "removed", reason: "no_progress" };
    const service = r.services.find(
      (s) =>
        s.kind === "score_protection_install" &&
        s.fort === fort &&
        s.project === project &&
        s.need === need &&
        s.actions.includes(actionId),
    );
    if (service) return retained(stage, service);
    if (budget.funded && budget.effect === "satisfied") {
      const chosen = r.selected.some(
        (s) =>
          s.kind === "score_protection_install" &&
          s.project === project &&
          s.need === need &&
          s.actionId === actionId &&
          s.fort === fort,
      );
      return {
        stage,
        outcome: "removed",
        reason: chosen ? "support_replaced" : "not_in_productive_routes",
      };
    }
    return { stage, outcome: "removed", reason: scan.status };
  }

  function add(
    trace: OfferRow["trace"],
    actionId: string | null,
    fort: string,
    budget: Shield | null,
    project: string | null,
    need: string | null,
    phase: Service["phase"],
    gap: number | null,
  ) {
    const { stage, defenseService } = trace;
    const service =
      defenseService === undefined ? undefined : r.services[defenseService];
    const source = r.steps.find((s) => s.actionId === actionId);
    if (
      stage !== "defense_service" &&
      (!source ||
        source.placement !== "ice" ||
        source.fort !== fort ||
        !d.legalIce.some(
          (i) =>
            i.actionId === actionId &&
            i.ice === source.source &&
            i.fort === fort,
        ))
    )
      throw Error("corp_offers:ice_binding");
    const score = project
      ? d.reconciled.find(
          (p) =>
            p.project === project &&
            p.fort === fort &&
            p.protection?.id === need,
        )
      : null;
    if (stage === "protection_scan" && !score)
      throw Error("corp_offers:protection_binding");
    const b = budget?.knowledge === "known" ? budget : null;
    const central = fort === "hq" || fort === "rd" ? d.central[fort] : null;
    const beneficiary = !project
      ? null
      : stage === "protection_scan" || service?.kind !== "generic"
        ? "corp.score_agenda"
        : "corp.establish_scoring_remote";
    if (
      !!project !== !!need ||
      (beneficiary === "corp.establish_scoring_remote" &&
        (d.sites.gate !== "open" ||
          d.sites.target !== fort ||
          d.sites.need !== need))
    )
      throw Error("corp_offers:service_binding");
    const step = offerStep(d, actionId);
    const failure =
      budget?.knowledge === "unknown" ? budget.quoteFailure : null;
    rows.push({
      binding: {
        project,
        need,
        actionId,
        fort,
        agenda: score?.agenda ?? null,
        parent:
          project && need && beneficiary
            ? supportParent(beneficiary, project, need)
            : null,
      },
      facts: {
        purpose: {
          module: "corp.defend_servers",
          milestone: phase,
          effect: b?.effect ?? null,
          funded: b?.funded ?? null,
          accessAfter: b?.accessAfter ?? null,
          threat: central?.threat ?? null,
        },
        destination: destination(fort),
        beneficiary,
        deckGoals:
          fort === "hq" || fort === "rd"
            ? ["central_protection"]
            : ["protected_score"],
        deadline: score?.deadline ?? null,
        step:
          b && step
            ? {
                type: step.type,
                cost: { credits: b.installCredits, clicks: b.installClicks },
              }
            : step,
        budget: {
          conversion: null,
          rezCredits: b?.rezCredits ?? null,
          creditGap: b?.creditGap ?? gap,
          clickGap: b?.clickGap ?? null,
          reserve: score ? scoreReserve(score) : null,
          afterDefense: b
            ? {
                credits: b.creditsLeft,
                clicks: b.clicksLeft,
                preservesCredits: b.preservesCredits,
                preservesClicks: b.preservesClicks,
              }
            : null,
        },
        risk: !b ? "unquoted" : !b.funded ? "funding" : "access",
        conditions: [
          ...(!b ? ["obtain_quote" as const] : []),
          ...(!step ? ["find_step" as const] : []),
          ...(b && !b.funded ? ["finance" as const] : []),
          ...(!b || b.effect === "no_progress"
            ? ["confirm_progress" as const]
            : []),
          "revalidate",
        ],
      },
      trace: failure ? { ...trace, quoteFailure: failure } : trace,
    });
  }
  for (const c of r.initialCenters) {
    const a = c.assessment;
    if (
      c.version !== r.allocation.version ||
      !d.legalIce.some(
        (i) =>
          i.actionId === c.actionId && i.ice === c.source && i.fort === c.fort,
      )
    )
      throw Error("corp_offers:central_binding");
    add(
      centralTrace(c),
      c.actionId,
      c.fort,
      a.budget ?? null,
      null,
      null,
      "install_ice",
      a.rezGap ?? null,
    );
  }
  for (const scan of r.scans)
    for (const route of scan.routes) {
      const ice = d.legalIce.find((i) => i.actionId === route.actionId);
      if (!ice) throw Error("corp_offers:missing_ice");
      add(
        protectionTrace(scan, route, ice.fort),
        route.actionId,
        ice.fort,
        route.budget,
        scan.project,
        scan.need,
        "install_ice",
        null,
      );
    }
  // Other services (e.g. drawing ICE or protecting the passive remote)
  // become visible only once the owner has emitted the actual service.
  for (const [index, s] of r.services.entries())
    for (const id of s.actions.length ? s.actions : [null]) {
      if (
        !rows.some(
          (row) =>
            row.binding.actionId === id && row.trace.defenseService === index,
        )
      )
        add(
          retained("defense_service", s),
          id,
          s.fort,
          s.budget,
          s.project,
          s.need,
          s.phase,
          s.gap,
        );
    }
  return rows;
}
