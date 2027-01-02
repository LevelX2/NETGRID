import type { AiDecisionInput } from "@netgrid/shared";
import type { RunCharge, RunEconomyRecorder } from "./agenda-run-economy";
import type { AccessStep, AccessSample } from "./agenda-access-observation";
import type { CorpAccessPayment } from "../../runtime/corp-score-protection-assessment";
import {
  publicBreakerRepair,
  publicDirectCentralRuns,
  publicOffServerTargets,
  readCorpCentralAccessStocks,
} from "./corp-central-defense-facts-adapter";
import { corpServerAgendaExposure } from "./corp-server-protection-reserve";

type Exposure = { expectedPoints: number; maximumPoints: number };
type Route = {
  entry: string;
  access: string;
  clicks: number;
  count: number;
  exposure: Exposure;
  // Only a central pile can offer further cards after a successful attack.
  cumulative?: (count: number) => Exposure | undefined;
  overload?: ReturnType<typeof publicDirectCentralRuns>[number];
};

// Absent for an active use. Zero means the source starts in maintenance.
type RunStart = Route & { repairAfterClicks?: number };

export type AccessAttack = {
  route: RunStart;
  cost: number;
  pointExposure: number;
  consumed: readonly string[];
  actionsLost?: number;
  lastRunOnly?: true;
  breakerUses?: ReadonlyMap<string, boolean>;
  pay?: CorpAccessPayment;
  charge?: RunCharge;
};

// Quote protection once per physical entry, including an empty server
// through which a public ability can reach a different, valuable pile.
export type VacantSites = string | readonly string[];
export function agendaAccessEntries(
  input: AiDecisionInput,
  vacantSite?: VacantSites,
) {
  const include = (id: string) =>
    typeof vacantSite === "string" ? vacantSite === id : vacantSite?.includes(id);
  const view = input.playerView;
  const rig = view.opponent.rig!;
  const stocks = readCorpCentralAccessStocks(input);
  if (!stocks) return { reason: "missing_central_access_stock" };
  const entries = [];
  for (const server of view.servers) {
    const routes: Route[] = [];
    const central = (
      id: "hq" | "rd",
      clicks: number,
      base: number,
      overload?: Route["overload"],
    ) => {
      const stock = stocks[id];
      const count = stock.ordinary + (base - 1);
      const exposure = stock.exposure(count);
      if (!exposure) return false;
      if (exposure.maximumPoints || include(id))
        routes.push({
          entry: server.id,
          access: id,
          clicks,
          count,
          exposure,
          cumulative: stock.exposure,
          ...(overload !== undefined ? { overload } : {}),
        });
      return true;
    };
    const id = server.id;
    if (id === "hq" || id === "rd") {
      if (!central(id, 1, 1))
        return { reason: `missing_agenda_exposure:${id}` };
      for (const run of publicDirectCentralRuns(rig, id)) {
        if (
          !central(
            id,
            run.clicks,
            run.accessCount,
            run.entersMaintenance ? run : undefined,
          )
        )
          return { reason: `missing_agenda_exposure:${id}` };
      }
    } else {
      const exposure = corpServerAgendaExposure(input, id);
      if (!exposure) return { reason: `missing_agenda_exposure:${id}` };
      if (exposure.maximumPoints || include(id))
        routes.push({ entry: id, access: id, clicks: 1, count: 1, exposure });
    }
    if (id === "archives" || id === "hq" || id === "rd") {
      for (const target of publicOffServerTargets(rig, id))
        if (!central(target, 1, 1))
          return { reason: `missing_agenda_exposure:${target}` };
    }
    if (routes.length) entries.push({ server, routes });
  }
  return { entries };
}

// A different pre-run bill can change the best breaker and the chance
// of access. Share a quote only across starts with the same cash left.
export function agendaRunStarts(routes: Route[], clicks: number) {
  const groups = new Map<number, RunStart[]>();
  const add = (price: number, route: RunStart) => {
    const group = groups.get(price);
    if (group) group.push(route);
    else groups.set(price, [route]);
  };
  for (const route of routes) {
    const { overload } = route;
    if (route.clicks > clicks) continue;
    if (!overload?.inMaintenance) add(0, route);
    if (!overload || !route.exposure.maximumPoints) continue;
    const { inMaintenance, repair, needsQuote } = overload;
    const first = inMaintenance ? 0 : route.clicks;
    if (first + route.clicks > clicks) continue;
    if (repair && first + route.clicks + repair.clicks > clicks) continue;
    if (!repair || needsQuote) return;
    add(repair.credits, {
      ...route,
      clicks: route.clicks + repair.clicks,
      repairAfterClicks: first,
    });
  }
  return groups;
}

// Neumaier summation keeps the low bits across repeated central accesses.
// Moving an unchanged agenda from HQ to a remote can reverse the order of
// the same gains. A rounding difference must not promote the score plan.
export function addExposure(sum: number, error: number, gain: number) {
  const next = sum + gain;
  const lost = sum >= gain ? (sum - next) + gain : (gain - next) + sum;
  return { sum: next, error: error + lost };
}

export function boundAgendaAccess(
  attacks: AccessAttack[],
  clicks: number,
  cash: number,
  rig: NonNullable<AiDecisionInput["playerView"]["opponent"]["rig"]>,
  sample?: AccessSample,
  economy?: RunEconomyRecorder,
) {
  const path: AccessStep[] | undefined = sample ? [] : undefined;
  let maximum = 0;
  let exposure = 0;
  let visited = 0;
  let missingRepair = false;
  const spent = new Set<number>();
  const unavailable = new Set<string>();
  const ordered = attacks.some(
    (attack) => attack.pay || attack.actionsLost || attack.lastRunOnly,
  );
  const piles = new Map<
    string,
    { count: number; maximum: number; exposure: number }
  >();
  function visit(
    index: number,
    slots: number,
    credits: number,
    points: number,
    sum: number,
    error: number,
    pools?: ReturnType<CorpAccessPayment>,
    disabled?: ReadonlySet<string>,
  ): boolean {
    if (++visited > 4096) return false;
    const conditional = sum + error;
    if (sample && path) {
      if (points > maximum) sample.maximum = path.slice();
      if (conditional > exposure) sample.exposure = path.slice();
    }
    maximum = Math.max(maximum, points);
    exposure = Math.max(exposure, conditional);
    if (!slots) return true;
    for (let i = index; i < attacks.length; i++) {
      const {
        route,
        cost,
        pointExposure,
        consumed,
        pay,
        breakerUses,
        actionsLost,
        lastRunOnly,
      } = attacks[i]!;
      const { access, overload, cumulative } = route;
      if (route.clicks > slots || cost > credits) continue;
      if (consumed.some((id) => unavailable.has(id))) continue;
      if (
        overload &&
        (route.repairAfterClicks !== undefined) !==
          (overload.inMaintenance || spent.has(overload.slot))
      )
        continue;
      const previous = piles.get(access);
      if (previous && !cumulative) continue;
      const count = (previous?.count ?? 0) + route.count;
      const value = previous ? cumulative!(count) : route.exposure;
      if (!value) return false;
      const gain = value.maximumPoints;
      const expected = Math.min(
        gain,
        (previous?.exposure ?? 0) + pointExposure,
      );
      if (
        previous &&
        gain === previous.maximum &&
        expected === previous.exposure
      )
        continue;
      let remaining = slots - route.clicks;
      let cashLeft = credits - cost;
      let after = disabled;
      if (breakerUses) {
        const next = new Set(disabled);
        for (const [source, overloads] of breakerUses) {
          if (next.delete(source)) {
            const repair = publicBreakerRepair(rig, source);
            if (!repair) {
              missingRepair = true;
              return false;
            }
            remaining -= repair.clicks;
            cashLeft -= repair.credits;
          }
          if (overloads) next.add(source);
        }
        if (remaining < 0 || cashLeft < 0) continue;
        after = next;
      }
      const paid = pay?.(cashLeft, pools);
      if (pay && !paid) continue;
      piles.set(access, { count, maximum: gain, exposure: expected });
      const firstUse = overload && !spent.has(overload.slot);
      if (firstUse) spent.add(overload.slot);
      for (const id of consumed) unavailable.add(id);
      const maximumGain = gain - (previous?.maximum ?? 0);
      const exposureGain = expected - (previous?.exposure ?? 0);
      const next = addExposure(sum, error, exposureGain);
      if (sample && path) {
        sample.reached.add(access);
        const rd = sample.directRd;
        if (rd) {
          if (
            path.length ||
            route.entry !== "rd" ||
            access !== "rd" ||
            !cumulative
          )
            rd.single = false;
          else rd.depth = Math.max(rd.depth, route.count);
        }
        path.push({
          entry: route.entry,
          target: access,
          depth: cumulative ? route.count : null,
          maximumGain,
          exposureGain,
        });
      }
      const balance = paid ? paid.traceEligibleCredits : cashLeft;
      const lost = Math.min(remaining, actionsLost ?? 0);
      if (economy) {
        economy.push(
          attacks[i]!,
          credits,
          balance,
          slots - remaining,
          lost,
          pools,
          paid,
          after,
        );
        // A run lock closes the attack search, not the turn.
        economy.observe(
          clicks,
          cash,
          balance,
          remaining - lost,
          points + maximumGain,
          next.sum + next.error,
        );
      }
      if (
        !visit(
          // A first use can unlock a paid route to an earlier pile.
          ordered || (firstUse && !overload.inMaintenance)
            ? 0
            : cumulative
              ? i
              : i + 1,
          // The run has already begun. Only remaining actions can be
          // lost, so an otherwise costly encounter can be left until last.
          // A run ban closes only this search for more attacks.
          lastRunOnly ? 0 : remaining - lost,
          balance,
          points + maximumGain,
          next.sum,
          next.error,
          paid ?? pools,
          after,
        )
      )
        return false;
      economy?.pop();
      path?.pop();
      if (firstUse) spent.delete(overload.slot);
      for (const id of consumed) unavailable.delete(id);
      if (previous) piles.set(access, previous);
      else piles.delete(access);
    }
    return true;
  }
  if (!visit(0, clicks, cash, 0, 0, 0))
    return missingRepair ? { reason: "cross_run_breaker_repair" } : undefined;
  return { maximum, exposure };
}
