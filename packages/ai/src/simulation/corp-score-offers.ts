import { STRATEGIC_SCORE_REMOTE_PROJECT_ID } from "../corp/scoring-remote/scoring-remote-types";
import {
  destination,
  offerStep,
  supportParent,
  type CorpOfferDomain,
  type OfferRow,
} from "./corp-plan-offer-contract";

type Claim = CorpOfferDomain["discovered"][number];

export function scoreReserve(p: Claim) {
  return {
    credits: p.protection?.credits ?? null,
    clicks: p.protection?.clicks ?? null,
    beforeNextTurn: p.creditsUntilNextTurn,
  };
}

export function scoreOffers(d: CorpOfferDomain) {
  if (d.discovered.length !== d.scoreCuts.length)
    throw Error("corp_offers:score_observation");
  const rows: OfferRow[] = [];
  function add(
    p: Claim,
    actionId: string | null,
    cut: CorpOfferDomain["scoreCuts"][number],
    late: boolean,
  ) {
    const { project, agenda, fort, protection } = p;
    const retained = d.reconciled.find(
      (q) =>
        q.project === project &&
        q.fort === fort &&
        q.agenda === agenda &&
        (actionId === null || q.actions.includes(actionId)),
    );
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
        stage: late ? "score_reconciliation" : "score_discovery",
        outcome:
          (cut && cut !== "same_project") || !retained
            ? "removed"
            : !retained.feasible
              ? "unresolved"
              : "retained",
        reason:
          cut ??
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
    for (const id of p.actions.length ? p.actions : [null])
      add(p, id, d.scoreCuts[i]!, false);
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
        add(p, id, null, true);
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
              milestone,
              band: sites.band,
              retained: s.retained,
              placement: s.placement,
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
            outcome: selected ? "retained" : "removed",
            reason:
              !selected && s.server === sites.target
                ? "lease_consumer_selection"
                : !selected &&
                    (s.placement === "occupied" ||
                      s.placement === "uncertified")
                  ? s.placement
                  : sites.policy,
          },
        };
      },
    );
  });
}
