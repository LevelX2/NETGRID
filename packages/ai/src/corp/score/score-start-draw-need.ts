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

export function searchForOpeningAgenda(
  input: AiDecisionInput,
  reserve: number,
) {
  if (
    hasCurrentAgenda(input) ||
    !runnerHasNoVisibleBreakerPreparation(input) ||
    !hasFinancedOpeningStop(input, reserve)
  )
    return false;
  const remaining = readCorpCentralAgendaPointTotal(input, "rd");
  return remaining !== undefined && remaining > 0;
}

// Only a previously certified empty fort can be reused. Do not promise
// income from the agenda we hope to find.
export function searchAfterScore(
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

export function searchForStagedScore(
  input: AiDecisionInput,
  reserve: number,
  allocation: CorpCentralDefenseAllocation | undefined,
) {
  if (input.playerView.own.clicks < 3 || !hasAgendaSearchMaterial(input))
    return;
  return vacantContractSearchTarget(input, reserve, allocation);
}

export function searchForFastAdvance(input: AiDecisionInput) {
  return corpFastAdvanceRace(input) && hasAgendaSearchMaterial(input);
}

export function hasAgendaSearchMaterial(input: AiDecisionInput) {
  if (hasCurrentAgenda(input)) return false;
  const remaining = readCorpCentralAgendaPointTotal(input, "rd");
  return remaining !== undefined && remaining > 0;
}

/** Score owns the concrete agenda-search purpose; Hand owns draw capacity. */
export function corpStartDrawAgendaSearchServerId(
  input: AiDecisionInput,
): string | undefined {
  return agendaSearchServers(input)[0]?.id;
}

export function cheapestAgendaSearchStop(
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

function hasCurrentAgenda(input: AiDecisionInput) {
  return (
    input.playerView.own.gripOrHq.some(
      (card) => card.known && card.type === "agenda",
    ) ||
    input.playerView.servers.some(
      (server) =>
        isRemoteServerId(server.id) &&
        server.root.some((card) => card.known && card.type === "agenda"),
    )
  );
}
function agendaSearchServers(input: AiDecisionInput) {
  if (hasCurrentAgenda(input)) return [];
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
