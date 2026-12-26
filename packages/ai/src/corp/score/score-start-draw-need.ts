import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import { corpRemoteHasEngineQuotedFundableScoreFriction } from "./corp-score-defense-continuity";
import { readCorpCentralAgendaPointTotal } from "../defense/corp-central-defense-facts-adapter";
import { reusableScoreFort, termBudget } from "../../corp-deck-playbook";
import { corpFastAdvanceRace } from "../defense/visible-free-break";
import type { CorpCentralDefenseAllocation } from "../defense/corp-central-defense-allocation";
import {
  hasFinancedOpeningStop,
  vacantContractSearchTarget,
} from "../defense/financed-score-ice";
import { vacantFortStopCost } from "../defense/corp-server-protection-reserve";

export function runnerHasNoVisibleBreakerPreparation(input: AiDecisionInput) {
  const rig = input.playerView.opponent.rig;
  return (
    !!rig &&
    !input.playerView.specialZones?.setAside?.some(
      (c) => c.known && c.subtypes?.includes("icebreaker"),
    ) &&
    rig.every((c) => c.known && !c.subtypes?.includes("icebreaker")) &&
    visibleRunnerHeapBreakerPreparations(input).length === 0
  );
}

// A funded vacant fort can justify a draw independently of the inferred
// R&D population. All other purposes require known remaining points.
export function scoreAgendaSearchNeed(
  input: AiDecisionInput,
  central: number,
  allocation: CorpCentralDefenseAllocation | undefined,
  inHq: boolean,
) {
  const block = currentAgendaBlock(input, inHq);
  if (block) return { kind: block } as const;
  const window = cheapestAgendaSearchStop(input, central);
  if (window)
    return {
      kind: "funded_fort",
      window,
      reuse:
        window.rez === 0 && searchAfterScore(input, window.serverId, central),
    } as const;
  if (input.playerView.own.clicks < 3)
    return { kind: "no_two_click_fort" } as const;
  const remaining = readCorpCentralAgendaPointTotal(input, "rd");
  if (remaining === undefined) return { kind: "unknown_rd" } as const;
  if (remaining <= 0) return { kind: "no_rd_points" } as const;
  if (
    runnerHasNoVisibleBreakerPreparation(input) &&
    hasFinancedOpeningStop(input, central)
  )
    return { kind: "opening" } as const;
  const site = vacantContractSearchTarget(input, central, allocation);
  if (site !== undefined) return { kind: "staged", site } as const;
  return {
    kind: corpFastAdvanceRace(input) ? "race" : "check_transfer",
  } as const;
}

// Only a previously certified empty fort can be reused. Do not promise
// income from the agenda we hope to find.
function searchAfterScore(
  input: AiDecisionInput,
  serverId: string,
  central: number,
) {
  const { own } = input.playerView;
  if (own.clicks < 3 || !reusableScoreFort(input, serverId)) return false;
  const budget = termBudget(input, own.credits);
  if (!budget.covered || budget.creditsAfter < central) return false;
  const remaining = readCorpCentralAgendaPointTotal(input, "rd");
  return remaining !== undefined && remaining > 0;
}

/** Score owns the concrete agenda-search purpose; Hand owns draw capacity. */
export function corpStartDrawAgendaSearchServerId(
  input: AiDecisionInput,
): string | undefined {
  if (currentAgendaBlock(input, hasCurrentHqAgenda(input))) return;
  return agendaSearchServers(input)[0]?.id;
}

function cheapestAgendaSearchStop(
  input: AiDecisionInput,
  centralReserve: number,
) {
  return agendaSearchServers(input)
    .flatMap((server) => {
      const rez = vacantFortStopCost(input, server, centralReserve);
      return rez === undefined ? [] : [{ serverId: server.id, rez }];
    })
    .sort((a, b) => a.rez - b.rez)[0];
}

// The optional start draw uses the hand in its own choice window.
export function hasCurrentHqAgenda(input: AiDecisionInput) {
  return input.playerView.own.gripOrHq.some(
    (card) => card.known && card.type === "agenda",
  );
}

function currentAgendaBlock(input: AiDecisionInput, inHq: boolean) {
  const installed = input.playerView.servers.some(
    (server) =>
      isRemoteServerId(server.id) &&
      server.root.some((card) => card.known && card.type === "agenda"),
  );
  if (inHq)
    return installed ? ("hq_and_remote" as const) : ("hq_agenda" as const);
  if (installed) return "remote_agenda" as const;
}

function agendaSearchServers(input: AiDecisionInput) {
  return input.playerView.servers.filter(
    (server) =>
      isRemoteServerId(server.id) &&
      (server.root.length === 0 || reusableScoreFort(input, server.id)) &&
      (server.ice.some(
        (ice) =>
          ice.rezzed === true &&
          (ice.effectiveRunQuote?.subroutines.length ?? 0) > 0,
      ) ||
        corpRemoteHasEngineQuotedFundableScoreFriction(input, server.id, 0)),
  );
}
