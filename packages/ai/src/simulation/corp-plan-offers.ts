import type { CorpOfferDomain, OfferRow } from "./corp-plan-offer-contract";
import { destination, offerStep } from "./corp-plan-offer-contract";
import { scoreOffers, remoteOffers } from "./corp-score-offers";
import { defenseOffers } from "./corp-defense-offers";

function economyOffers(d: CorpOfferDomain) {
  const r = d.resources,
    rows: OfferRow[] = [];
  type Income = (typeof r.income)[number];
  function add(n: Income, actionId: string | null, late: boolean) {
    const { parent } = n;
    if (
      (n.kind === "parent_funding") !== !!parent ||
      (parent && !(parent.module && parent.plan && parent.need))
    )
      throw Error("corp_offers:funding_parent");
    const assessed = r.assessed.find(
      (a) =>
        a.id === n.id &&
        a.parent === (parent?.plan ?? null) &&
        a.need === (parent?.need ?? null),
    );
    const kept = r.admittedIncome.some(
      (a) =>
        a.id === n.id &&
        a.kind === n.kind &&
        a.parent?.plan === parent?.plan &&
        a.parent?.need === parent?.need &&
        (actionId === null ? !a.actions.length : a.actions.includes(actionId)),
    );
    const step = offerStep(d, actionId);
    const routeCut =
      assessed && actionId && !assessed.actions.includes(actionId);
    // A surviving demand with no head is distinct from a rejected income
    // source. Verify the original request even for an empty later route.
    const original = r.income.find(
      (a) =>
        a.id === n.id &&
        a.kind === n.kind &&
        a.parent?.plan === parent?.plan &&
        a.parent?.need === parent?.need,
    );
    const shortfall =
      assessed?.status === "uncovered" &&
      !assessed.head &&
      assessed.progress &&
      assessed.progress.projectedCredits < assessed.progress.targetCredits;
    const blocked =
      shortfall && original
        ? !original.actions.length
          ? "no_funding_candidate"
          : assessed.missedDeadline
            ? "score_funding_deadline_unreachable"
            : null
        : null;
    rows.push({
      binding: {
        project: n.id,
        need: parent?.need ?? n.id,
        agenda: n.agenda,
        fort: n.fort,
        actionId,
        parent,
      },
      facts: {
        purpose: {
          module: "corp.economy",
          milestone: n.kind,
          phase: n.phase,
          netGain: n.gain,
          target: n.target,
          restricted: n.restricted,
        },
        beneficiary: parent?.module ?? null,
        destination: destination(n.fort),
        deckGoals: ["fund_setup"],
        deadline: n.deadline,
        step,
        budget: {
          conversion: null,
          rezCredits: null,
          creditGap: n.gap,
          clickGap: null,
          reserve: null,
          afterDefense: null,
        },
        risk: n.gain === null ? "funding" : "income",
        conditions: [
          ...(!step ? ["find_step" as const] : []),
          ...(n.gain === null ? ["confirm_progress" as const] : []),
          "revalidate",
        ],
      },
      trace: {
        stage: late ? "economy_route" : "economy_demand",
        outcome: n.competingDraw
          ? "removed"
          : kept
            ? actionId
              ? "retained"
              : blocked
                ? "waiting"
                : "unresolved"
            : routeCut
              ? "removed"
              : "unresolved",
        reason: n.competingDraw
          ? "protection_draw_no_competing_payout"
          : blocked
            ? blocked
            : !kept && routeCut
              ? "funding_route_selection"
              : !kept
                ? "demand_not_carried"
                : (assessed?.status ?? n.kind),
      },
    });
  }
  for (const n of r.income)
    for (const id of n.actions.length ? n.actions : [null]) add(n, id, false);
  for (const n of r.admittedIncome)
    for (const id of n.actions.length ? n.actions : [null]) {
      if (
        !rows.some(
          (row) =>
            row.binding.project === n.id &&
            row.binding.actionId === id &&
            row.binding.parent?.plan === n.parent?.plan &&
            row.binding.parent?.need === n.parent?.need &&
            row.facts.purpose.milestone === n.kind,
        )
      )
        add(n, id, true);
    }
  return rows;
}

// Resource groups express possible competing uses, never mutual exclusion.
// In particular an identical head may serve multiple independent needs.
function competingUses(d: CorpOfferDomain, rows: OfferRow[]) {
  const resources = new Map<string, number[]>();
  function claim(kind: string, key: string | null, index: number) {
    if (!key) return;
    const id = kind + ":" + key;
    const existing = resources.get(id);
    if (existing) existing.push(index);
    else resources.set(id, [index]);
  }
  rows.forEach(({ facts, binding }, i) => {
    const { step, budget } = facts;
    const witness = d.resources.steps.find(
      (s) => s.actionId === binding.actionId,
    );
    claim("action", binding.actionId, i);
    if (witness?.placement === "ice") claim("ice", witness.source, i);
    claim("agenda", binding.agenda, i);
    claim("site", binding.fort, i);
    if (
      step?.cost?.clicks ||
      budget.conversion?.sameTurn?.clicks ||
      budget.conversion?.advanceClicks ||
      budget.reserve?.clicks
    )
      claim("click", "turn", i);
    if (
      step?.cost?.credits ||
      budget.conversion?.sameTurn?.credits ||
      budget.reserve?.beforeNextTurn ||
      budget.rezCredits ||
      budget.reserve?.credits ||
      budget.conversion?.credits
    )
      claim("credit", "budget", i);
  });
  return [...resources].flatMap(([key, offers]) =>
    offers.length > 1 ? [{ key, offers }] : [],
  );
}

// No deduplication by action or by module. The index is local to this
// private window and carries no preference. Never feed trace to a scorer.
export function corpPlanOffers(
  d: CorpOfferDomain,
  version: number,
  index: number,
) {
  if (
    d.resources.allocation.version !== version ||
    d.resources.allocation.index !== index
  )
    throw Error("corp_offers:window_binding");
  const rows = [
    ...scoreOffers(d),
    ...remoteOffers(d),
    ...defenseOffers(d),
    ...economyOffers(d),
  ];
  return {
    schema: "corp-plan-offers-v2" as const,
    version,
    index,
    offers: rows.map((r) => r.facts),
    bindings: rows.map((r) => r.binding),
    trace: rows.map((r) => r.trace),
    competingUses: competingUses(d, rows),
  };
}
