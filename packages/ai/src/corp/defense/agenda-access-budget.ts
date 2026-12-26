import type { AiDecisionInput } from "@netgrid/shared";
import {
  publicDirectCentralRuns,
  publicOffServerTargets,
  readCorpCentralAccessStocks,
} from "./corp-central-defense-facts-adapter";
import { corpServerAgendaExposure } from "./corp-server-protection-reserve";

type Exposure = { expectedPoints: number; maximumPoints: number };
type Route = {
  access: string;
  clicks: number;
  count: number;
  exposure: Exposure;
  // Only a central pile can offer further cards after a successful attack.
  cumulative?: (count: number) => Exposure | undefined;
  overload?: number;
};

export type AccessAttack = {
  route: Route;
  cost: number;
  pointExposure: number;
};

// Quote protection once per physical entry, including an empty server
// through which a public ability can reach a different, valuable pile.
export function agendaAccessEntries(
  input: AiDecisionInput,
  vacantSite?: string,
) {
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
      overload?: number,
    ) => {
      const stock = stocks[id];
      const count = stock.ordinary + (base - 1);
      const exposure = stock.exposure(count);
      if (!exposure) return false;
      if (exposure.maximumPoints || id === vacantSite)
        routes.push({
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
            run.entersMaintenance ? run.slot : undefined,
          )
        )
          return { reason: `missing_agenda_exposure:${id}` };
      }
    } else {
      const exposure = corpServerAgendaExposure(input, id);
      if (!exposure) return { reason: `missing_agenda_exposure:${id}` };
      if (exposure.maximumPoints || id === vacantSite)
        routes.push({ access: id, clicks: 1, count: 1, exposure });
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

// Costs are additive for this fixed preparation. Enumerate multisets,
// not permutations. Distinct ways into HQ still share a single HQ. An
// overload slot spent at HQ is unavailable for an additional R&D attack.
export function boundAgendaAccess(
  attacks: AccessAttack[],
  clicks: number,
  cash: number,
) {
  let maximum = 0;
  let exposure = 0;
  let visited = 0;
  const spent = new Set<number>();
  const piles = new Map<
    string,
    { count: number; maximum: number; exposure: number }
  >();
  function visit(
    index: number,
    slots: number,
    credits: number,
    points: number,
    conditional: number,
  ): boolean {
    if (++visited > 4096) return false;
    maximum = Math.max(maximum, points);
    exposure = Math.max(exposure, conditional);
    for (let i = index; i < attacks.length; i++) {
      const { route, cost, pointExposure } = attacks[i]!;
      const { access, overload, cumulative } = route;
      if (
        route.clicks > slots ||
        cost > credits ||
        (overload !== undefined && spent.has(overload))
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
      piles.set(access, { count, maximum: gain, exposure: expected });
      if (overload !== undefined) spent.add(overload);
      if (
        !visit(
          cumulative && overload === undefined ? i : i + 1,
          slots - route.clicks,
          credits - cost,
          points + (gain - (previous?.maximum ?? 0)),
          conditional + (expected - (previous?.exposure ?? 0)),
        )
      )
        return false;
      if (overload !== undefined) spent.delete(overload);
      if (previous) piles.set(access, previous);
      else piles.delete(access);
    }
    return true;
  }
  if (!visit(0, clicks, cash, 0, 0)) return;
  return { maximum, exposure };
}
