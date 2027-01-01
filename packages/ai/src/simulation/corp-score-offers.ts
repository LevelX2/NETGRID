import { STRATEGIC_SCORE_REMOTE_PROJECT_ID } from "../corp/scoring-remote/scoring-remote-types";
import {
  destination,
  offerStep,
  supportParent,
  type CorpOfferDomain,
  type OfferRow,
  type OfferTrace,
} from "./corp-plan-offer-contract";

type Claim = CorpOfferDomain["reconciled"][number];
type Selection = CorpOfferDomain["discovered"][number]["selection"];

function installAt(d: CorpOfferDomain, p: Claim, id: string | null) {
  if (!id || !p.agenda || !p.fort) return null;
  const s = d.resources.steps.find((step) => step.actionId === id);
  if (!s?.installation) return null;
  if (
    s.source !== p.agenda ||
    s.fort !== p.fort ||
    s.version !== d.resources.allocation.version
  )
    throw Error("corp_offers:installation_binding");
  return s.installation;
}

function scoreOutcome(
  retained: Claim | undefined,
  cut: Selection["cut"],
): OfferTrace["outcome"] {
  if (!retained || (cut && cut !== "same_project")) return "removed";
  if (retained.feasible) return "retained";
  switch (retained.disposition) {
    case "corp_score_protection_required":
    case "corp_recently_compromised_score_remote_requires_reprotection":
      return retained.protection?.knowledge === "known" &&
        !retained.protection.funded
        ? "waiting"
        : "unresolved";
    case "corp_score_protection_funding_gap":
      return retained.fundingGap !== null && retained.fundingGap > 0
        ? "waiting"
        : "unresolved";
    case "corp_last_click_score_install_deferred":
      return "waiting";
    case "corp_resident_score_parent_dominates_sibling_route":
      return "removed";
    default:
      return "unresolved";
  }
}

export function scoreReserve(p: Claim) {
  return {
    credits: p.protection?.credits ?? null,
    clicks: p.protection?.clicks ?? null,
    beforeNextTurn: p.creditsUntilNextTurn,
  };
}

export function scoreOffers(d: CorpOfferDomain) {
  const rows: OfferRow[] = [];
  function add(p: Claim, actionId: string | null, origin: number | null) {
    const { project, agenda, fort, protection } = p;
    const selection = origin === null ? null : d.discovered[origin]!.selection;
    const cut = selection?.cut ?? null;
    const target = !selection
      ? p
      : selection.reconciled === null
        ? undefined
        : d.reconciled[selection.reconciled];
    const retained =
      target &&
      target.project === project &&
      target.fort === fort &&
      target.agenda === agenda &&
      (actionId === null || target.actions.includes(actionId))
        ? target
        : undefined;
    const unknown =
      p.installStatus === "unknown" || protection?.knowledge === "unknown";
    const gap = p.milestone?.remaining ?? p.fundingGap;
    const protectedNow =
      protection?.knowledge === "known" ? protection.funded : null;
    rows.push({
      binding: {
        project,
        agenda,
        fort,
        actionId,
        need: protection?.id ?? null,
        parent: null,
      },
      facts: {
        purpose: {
          module: "corp.score_agenda",
          installation: installAt(d, p, actionId),
          milestone: p.phase,
          points: p.points,
          closeout: p.closeout,
          deadlinePressure: p.pressure,
          protected: protectedNow,
          feasible: p.feasible,
        },
        beneficiary: null,
        destination: destination(fort),
        deckGoals: [
          "protected_score",
          "installment_score",
          "banked_score",
          "accelerated_score",
        ],
        deadline: p.deadline ?? (p.closeout ? "current_turn" : null),
        step: offerStep(d, actionId),
        budget: {
          conversion: {
            credits: p.scoreCredits,
            advanceClicks: p.advanceClicks,
            sameTurn: p.sameTurn,
          },
          rezCredits: null,
          creditGap: gap,
          clickGap: null,
          reserve: scoreReserve(p),
          afterDefense: null,
        },
        risk: unknown
          ? "unquoted"
          : protectedNow === false
            ? "access"
            : "conversion",
        conditions: [
          ...(unknown ? ["obtain_quote" as const] : []),
          ...(protectedNow === false ? ["protect" as const] : []),
          ...(gap !== null && gap > 0 ? ["finance" as const] : []),
          ...(!actionId ? ["find_step" as const] : []),
          "revalidate",
        ],
      },
      trace: {
        stage: origin === null ? "score_reconciliation" : "score_discovery",
        ...(origin === null ? {} : { scoreOrigin: origin }),
        outcome: scoreOutcome(retained, cut),
        ...(cut === "same_project" ? { consolidation: cut } : {}),
        reason:
          (cut === "same_project" && retained && !retained.feasible
            ? retained.disposition
            : cut) ??
          retained?.disposition ??
          (!retained
            ? "step_replaced"
            : retained.feasible
              ? "project_kept"
              : "prerequisite_open"),
      },
    });
  }
  d.discovered.forEach((p, i) => {
    for (const id of p.actions.length ? p.actions : [null]) add(p, id, i);
  });
  // Reconciliation can also introduce a distinct continuation or custody.
  for (const p of d.reconciled)
    for (const id of p.actions.length ? p.actions : [null]) {
      if (
        !rows.some(
          (r) =>
            r.binding.project === p.project &&
            r.binding.actionId === id &&
            r.binding.fort === p.fort &&
            r.binding.agenda === p.agenda &&
            r.facts.purpose.milestone === p.phase,
        )
      )
        add(p, id, null);
    }
  return rows;
}

export function remoteOffers(d: CorpOfferDomain): OfferRow[] {
  const sites = d.sites;
  if (sites.gate !== "open") return [];
  return sites.sites.flatMap((s) => {
    const m = s.maturity;
    if (m && m.observedAtStateVersion !== d.resources.allocation.version)
      throw Error("corp_offers:site_binding");
    const known = m?.knowledge === "known" ? m : null;
    const milestone = s.leaseProjects.length
      ? "lease"
      : !known
        ? "assess"
        : known.fundedTargetReached
          ? "ready"
          : known.rezSearchIncomplete
            ? "assess"
            : known.stagedTargetReached
              ? "fund_rez"
              : "protect";
    return (s.leaseProjects.length ? s.leaseProjects : [null]).map(
      (project): OfferRow => {
        const lease = project
          ? d.reconciled.find(
              (p) => p.project === project && p.fort === s.server,
            )
          : null;
        const pending =
          project !== null && s.competingProjects?.includes(project);
        const selected = s.server === sites.target && project === sites.lease;
        return {
          binding: {
            project: STRATEGIC_SCORE_REMOTE_PROJECT_ID,
            fort: s.server,
            actionId: null,
            ...(project ? { leaseProject: project } : {}),
            agenda: lease?.agenda ?? null,
            need: selected ? sites.need : null,
            parent:
              project && lease?.protection
                ? supportParent(
                    "corp.score_agenda",
                    project,
                    lease.protection.id,
                  )
                : null,
          },
          facts: {
            purpose: {
              module: "corp.establish_scoring_remote",
              installations: lease
                ? lease.actions.flatMap((id) => {
                    const window = installAt(d, lease, id);
                    return window ? [window] : [];
                  })
                : [],
              milestone,
              band: sites.band,
              retained: s.retained,
              placement: s.placement,
              capacity: s.capacity,
              cadenceOpen: sites.cadenceOpen,
              access: known?.fundedPath.accessStatus ?? null,
            },
            beneficiary: project ? "corp.score_agenda" : null,
            destination: destination(s.server),
            deckGoals: ["protected_score"],
            deadline: lease?.deadline ?? null,
            step: null,
            budget: {
              conversion: null,
              rezCredits: null,
              creditGap: known?.minimumRezFundingGap ?? null,
              clickGap: null,
              reserve: lease ? scoreReserve(lease) : null,
              afterDefense: null,
            },
            risk: !known ? "unquoted" : "slot",
            conditions:
              milestone === "assess"
                ? ["obtain_quote", "confirm_slot"]
                : milestone === "fund_rez"
                  ? ["finance", "find_step"]
                  : milestone === "protect"
                    ? ["protect", "find_step"]
                    : ["revalidate"],
          },
          trace: {
            stage: "remote_site",
            outcome: pending ? "waiting" : selected ? "retained" : "removed",
            reason: pending
              ? "competing_score_projects"
              : !selected && s.server === sites.target
                ? "lease_consumer_selection"
                : !selected &&
                    (s.placement === "occupied" ||
                      s.placement === "uncertified")
                  ? s.placement
                  : selected
                    ? sites.policy
                    : sites.policy === "retained"
                      ? "existing_site_binding"
                      : s.placement === "lease"
                        ? "score_site_comparison"
                        : sites.policy === "lease" ||
                            sites.policy === "competing"
                          ? "leased_site_first"
                          : "reusable_site_first",
          },
        };
      },
    );
  });
}
