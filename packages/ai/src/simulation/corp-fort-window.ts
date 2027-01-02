import { remoteCapacity } from "../corp/scoring-remote/scoring-remote-sites";
import {
  isRemoteServerId,
  type AiDecisionInput,
  type PlayerView,
} from "@netgrid/shared";
import {
  assessAccessAfterSaving,
  assessCorpAgendaWindowRisk,
  type AgendaRezLedger,
  type AgendaRiskNotes,
} from "../corp/defense/corp-agenda-window-risk";
import {
  visibleInstalledRoot,
  visibleInstalledServerCards,
} from "../runtime/visible-server-cards";

type Site = PlayerView["servers"][number];
export type FortPlacement = {
  source: string;
  server: string;
};

// The native endpoint assigns the real id. A new_remote request has to
// identify the first card at that site, even when it was an asset. An
// existing layer must come from this same site in the current view.
function atSite(
  view: PlayerView,
  site: Site,
  installs: readonly FortPlacement[],
) {
  const prior = view.servers.find((s) => s.id === site.id);
  const old = prior ? visibleInstalledServerCards(prior) : [];
  const cards = visibleInstalledServerCards(site);
  const added = installs.filter((i) =>
    cards.some((c) => c.instanceId === i.source),
  );
  if (!prior && added[0]?.server !== "new_remote") return;
  if (
    added.some(
      (i, k) =>
        i.server !== (!prior && k === 0 ? "new_remote" : site.id) ||
        !view.own.gripOrHq.some((c) => c.known && c.instanceId === i.source),
    )
  )
    return;
  if (
    cards.some(
      (c) =>
        !c.known ||
        (!old.some((o) => o.instanceId === c.instanceId) &&
          !added.some((i) => i.source === c.instanceId)),
    )
  )
    return;
  return {
    site: site.id,
    ice: site.ice.map((c) => c.instanceId),
    root: visibleInstalledRoot(site).map((c) => ({
      source: c.instanceId,
      active: !!c.rezzed,
    })),
    added: site.ice.some((c) => added.some((i) => i.source === c.instanceId)),
  };
}

export function iceForts(view: Pick<PlayerView, "servers">) {
  return view.servers.filter((s) => isRemoteServerId(s.id) && s.ice.length);
}

export const openFort = (
  reason: string,
): {
  status: "open";
  reason: string;
  total?: never;
  optionLowerBound?: number;
} => ({ status: "open", reason });

// The ordinary point-exposure calculation omits HQ when it holds no
// agendas. Include the price of any claimed HQ cover in this SAME quote.
// A second empty remote is an alternative, never a second paid objective.
export function fortWindow(
  input: AiDecisionInput,
  current: AiDecisionInput,
  site: Site,
  installs: readonly FortPlacement[],
  eligible?: ReadonlySet<string>,
) {
  const bound = atSite(input.playerView, site, installs);
  if (!bound) return openFort("unbound_site");
  const v = current.playerView;
  const capacity = remoteCapacity(v, site);
  if (capacity === "unknown") return openFort("placement_unknown");
  const binding = { ...bound, capacity };
  const targets = v.servers.some((s) => s.id === "hq" && s.ice.length)
    ? [site.id, "hq"]
    : site.id;
  const ledger: AgendaRezLedger = new WeakMap();
  const notes: AgendaRiskNotes = new WeakMap();
  if (input.profileId === "corp-maestro-v0.1-hard") notes.vacantPairs = [];
  const risk = assessCorpAgendaWindowRisk(
    current,
    0,
    eligible,
    notes,
    ledger,
    targets,
  );
  if (risk.knowledge === "unknown") {
    const bill = notes.get(risk);
    if (bill?.kind !== "joint_budget") {
      // No unpriced defense can free a slot that would need an overwrite.
      if (capacity !== "vacant")
        return {
          status: "unavailable" as const,
          reason: "occupied" as const,
          binding,
        };
      return openFort(risk.reason);
    }
    return {
      status: "unavailable" as const,
      reason: "joint_defense_and_score_budget_unfunded" as const,
      binding,
      jointRez: bill.rez,
      shortfall: bill.shortfall,
      payments: bill.items,
    };
  }
  const costs = ledger.get(risk);
  if (!costs) return openFort("joint_payment_unknown");
  const pair = notes.vacantPairs?.find(p => p.target === site.id);
  const receipt = {
    ...(pair ? { pair } : {}),
    jointRez: risk.jointRezCredits,
    funds: v.own.credits - risk.jointRezCredits,
    payments: Array.from(costs, ([source, credits]) => ({ source, credits })),
  };
  const access = (id: string) =>
    risk.servers.find((s) => s.serverId === id)?.accessProbability.numerator;
  if (access(site.id) === undefined) return openFort("site_protection");
  if (capacity !== "vacant" || access(site.id) !== 0) {
    return {
      status: "unavailable" as const,
      reason:
        capacity !== "vacant" ? ("occupied" as const) : ("no_stop" as const),
      binding,
      ...receipt,
    };
  }
  return {
    status: "protected" as const,
    ...binding,
    ...receipt,
    hqCovered: access("hq") === 0,
    // Required only for a use that depends on a second Runner window.
    afterSaving: () => {
      const bound = assessAccessAfterSaving(current, risk, ledger, targets)
        ?.servers.find((s) => s.serverId === site.id)?.accessProbability;
      return bound && bound.numerator / bound.denominator;
    },
  };
}
