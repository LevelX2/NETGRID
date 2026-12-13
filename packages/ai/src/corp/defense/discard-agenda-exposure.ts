import type { AiDecisionInput } from "@netgrid/shared";

import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { corpPlannedHqAccessCount } from "./corp-central-defense-facts-adapter";
import { scoreProtectionRunnerFacts } from "./score-protection-runner-facts";

/** Compare alternative first attacks after cleanup. A forecast is never
 * a certificate of a terminal Archives access. */
export function prepareDiscardAgendaExposure(
  input: AiDecisionInput,
  discardedCount: number,
  hqPoints: number | undefined,
  archivePoints: number | undefined,
) {
  const view = input.playerView;
  const accesses = corpPlannedHqAccessCount(input);
  if (
    view.timingPoint !== "corp_discard.select_cards" ||
    view.activeSide !== "corp" ||
    hqPoints === undefined ||
    archivePoints === undefined ||
    !view.opponent.rig ||
    view.opponent.rig.some((card) => !card.known) ||
    view.runnerNextTurnBasicClicks === undefined ||
    !Number.isSafeInteger(view.runnerNextTurnBasicClicks) ||
    view.runnerNextTurnBasicClicks <= 0 ||
    view.runnerNextTurnCreditClicks === undefined ||
    !Number.isSafeInteger(view.runnerNextTurnCreditClicks) ||
    view.runnerNextTurnCreditClicks < 0 ||
    accesses === undefined
  )
    return undefined;

  const runner = scoreProtectionRunnerFacts(input);
  function accessProbability(id: "hq" | "archives") {
    const server = view.servers.find((s) => s.id === id);
    if (!server) return undefined;
    const result = assessBestFundedCorpScoreProtection({
      ...runner,
      serverIce: server.ice,
      serverRoot: server.root,
      targetServerId: id,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits:
        view.own.credits - (view.own.installRezOnlyCredits ?? 0),
      availableCorpClicks: 0,
      availableCorpAgendaPoints: view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (result.knowledge !== "known" || result.rezSearchIncomplete)
      return undefined;
    const probability = result.protection.runnerAccessSuccessProbability;
    return probability.numerator / probability.denominator;
  }

  const archives = accessProbability("archives");
  if (archives === undefined || archives === 0) return undefined;
  const hq = accessProbability("hq");
  if (hq === undefined) return undefined;
  const size = view.own.gripOrHq.length - discardedCount;
  return (moved: number) => ({
    hq:
      size > 0
        ? (hq * (hqPoints - moved) * Math.min(accesses, size)) / size
        : 0,
    archives: archives * (archivePoints + moved),
  });
}
