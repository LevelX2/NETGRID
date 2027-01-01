import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import { scoreProtectionRunnerFacts } from "./score-protection-runner-facts";

/** Only a surcharge, never a stop or uncertain disruption. Bound the
 * Runner's expense even against the full defense at each affected entrance.
 * Require two such runs out of the same regular cash without replenishing
 * temporary pools. This proves an opportunity, not survival or a win. */
export function openTerminalTax(
  input: AiDecisionInput,
  agenda: string,
  endCredits: number,
) {
  const v = input.playerView;
  if (
    input.profileId !== "corp-maestro-v0.1-hard" ||
    v.activeSide !== "corp" ||
    v.run ||
    !v.own.stackOrRdCount ||
    v.own.installRezOnlyCredits ||
    v.own.corpEndTurnCreditObligation?.creditsDue ||
    v.own.corpCreditGainDebt ||
    (v.runnerNextTurnBasicClicks ?? 0) < 2 ||
    (v.specialZones?.setAside?.length ?? 0) > 0 ||
    v.opponent.rig?.some(
      (c) =>
        !c.definitionId ||
        planningCardByDefinitionId(c.definitionId)?.engine
          .encounterCompletionIceCounters?.sourceStrain !== undefined,
    )
  )
    return;
  const port = corpServerProtectionClaims(input, agenda, {
    centralOnly: true,
    terminalOnly: true,
    includeMaterialTax: true,
  });
  if (
    port.unknownServerIds.length ||
    !port.claims.length ||
    port.claims.some((c) => c.effect !== "tax")
  )
    return;
  // Reserve two real run clicks. Use only remaining public preparation
  // once and quote both attacks without recurring or run-only pools.
  const spare = Math.min(
    v.runnerNextTurnBasicClicks! - 2,
    (v.runnerNextTurnCreditClicks ?? 0) - 1,
  );
  if (spare < 0) return;
  const { runnerPreparationCreditClicks: income, ...facts } =
    scoreProtectionRunnerFacts(input, spare);
  if (income === undefined) return;
  const runner = { ...facts, runnerCredits: facts.runnerCredits + income };
  if (runner.runnerPublicPreparedBreakers?.length) return;
  const prices: number[] = [];
  for (const claim of port.claims) {
    const server = v.servers.find((s) => s.id === claim.serverId);
    if (!server) return;
    const result = assessBestFundedCorpScoreProtection({
      ...runner,
      runnerCreditPoolHorizon: "depleted",
      runnerRunOnlyCredits: 0,
      serverIce: server.ice,
      serverRoot: visibleInstalledRoot(server),
      targetServerId: server.id,
      observedAtStateVersion: v.stateVersion,
      availableCorpCredits: v.own.credits,
      availableCorpClicks: 0,
      availableCorpAgendaPoints: v.own.agendaPoints,
      requireCompleteRezAssessment: true,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (
      result.knowledge !== "known" ||
      result.rezSearchIncomplete ||
      result.totalSelectedAgendaPointCost ||
      result.protection.spentBreakerIds?.length ||
      result.protection.runnerActionsLost ||
      result.protection.possibleOverloadStop ||
      result.protection.runnerAccessSuccessProbability.numerator !==
        result.protection.runnerAccessSuccessProbability.denominator
    )
      return;
    const price =
      runner.runnerCredits -
      result.protection.runnerCreditsRemainingOnBestAccessPath;
    if (price < 0 || !Number.isSafeInteger(price)) return;
    prices.push(price);
  }
  const perRun = Math.max(...prices);
  if (perRun * 2 > runner.runnerCredits) return;
  return {
    creditsAfterScore: endCredits,
    claims: port.claims.length,
    perRun,
    runnerCredits: runner.runnerCredits,
  };
}
