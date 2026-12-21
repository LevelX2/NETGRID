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
  function add(
    stage: "central_scan" | "protection_scan" | "defense_service",
    actionId: string | null,
    fort: string,
    budget: Shield | null,
    project: string | null,
    need: string | null,
    phase: Service["phase"],
    gap: number | null,
    detail: string,
    selection?: Resources["scans"][number]["selection"],
  ) {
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
    const service = r.services.find(
      (s) =>
        s.fort === fort &&
        s.project === project &&
        s.need === need &&
        (actionId === null ? !s.actions.length : s.actions.includes(actionId)),
    );
    const dropped = d.exclusions.find((e) => e.actionId === actionId);
    const chosen = r.selected.some(
      (s) =>
        s.project === project && s.need === need && s.actionId === actionId,
    );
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
    const cut = selection && selection !== "examined" ? selection : null;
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
      trace: {
        stage,
        ...(failure ? { quoteFailure: failure } : {}),
        outcome: service
          ? "retained"
          : cut ||
              (stage === "central_scan" && dropped) ||
              detail === "effect_missing"
            ? "removed"
            : failure
              ? "uncertified"
              : !b || (stage === "central_scan" && detail === "productive")
                ? "unresolved"
                : "removed",
        reason:
          service?.kind ??
          cut ??
          (stage === "central_scan" ? dropped?.reason : undefined) ??
          (budget?.knowledge === "unknown"
            ? budget.reason
            : stage === "protection_scan" && b?.effect === "no_progress"
              ? "no_progress"
              : stage === "central_scan" && detail === "productive"
                ? "central_selection_unconfirmed"
                : stage === "protection_scan" &&
                    b?.funded &&
                    b.effect === "satisfied"
                  ? chosen
                    ? "support_replaced"
                    : "not_in_productive_routes"
                  : detail),
      },
    });
  }
  for (const c of r.initialCenters) {
    const a = c.assessment;
    add(
      "central_scan",
      c.actionId,
      c.fort,
      a.budget ?? null,
      null,
      null,
      "install_ice",
      a.rezGap ?? null,
      a.reason ?? a.status,
    );
  }
  for (const scan of r.scans)
    for (const route of scan.routes) {
      const ice = d.legalIce.find((i) => i.actionId === route.actionId);
      if (!ice) throw Error("corp_offers:missing_ice");
      add(
        "protection_scan",
        route.actionId,
        ice.fort,
        route.budget,
        scan.project,
        scan.need,
        "install_ice",
        null,
        scan.status,
        scan.selection,
      );
    }
  // Other services (e.g. drawing ICE or protecting the passive remote)
  // become visible only once the owner has emitted the actual service.
  for (const s of r.services)
    for (const id of s.actions.length ? s.actions : [null]) {
      if (
        !rows.some(
          (row) =>
            row.binding.actionId === id &&
            row.binding.fort === s.fort &&
            row.binding.project === s.project &&
            row.binding.need === s.need &&
            row.facts.purpose.milestone === s.phase,
        )
      )
        add(
          "defense_service",
          id,
          s.fort,
          s.budget,
          s.project,
          s.need,
          s.phase,
          s.gap,
          s.kind,
        );
    }
  return rows;
}
